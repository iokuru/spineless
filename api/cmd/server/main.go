package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/getsentry/sentry-go"
	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/jackc/pgx/v5/stdlib"
	"github.com/pressly/goose/v3"
	"github.com/redis/go-redis/v9"
	"github.com/riverqueue/river"
	"go.opentelemetry.io/contrib/instrumentation/net/http/otelhttp"
	"go.opentelemetry.io/otel"
	"go.opentelemetry.io/otel/exporters/otlp/otlptrace/otlptracehttp"
	"go.opentelemetry.io/otel/sdk/trace"

	dbassets "github.com/iokuru/spineless/api/db"
	"github.com/iokuru/spineless/api/internal/api"
	"github.com/iokuru/spineless/api/internal/api/gen"
	"github.com/iokuru/spineless/api/internal/auth"
	"github.com/iokuru/spineless/api/internal/chat"
	"github.com/iokuru/spineless/api/internal/db"
	"github.com/iokuru/spineless/api/internal/jobs"
	"github.com/iokuru/spineless/api/internal/lexicon"
	"github.com/iokuru/spineless/api/internal/receipts"
	"github.com/iokuru/spineless/api/internal/social"
	"github.com/iokuru/spineless/api/internal/usage"
)

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func runMigrations(pool *pgxpool.Pool) error {
	sqlDB := stdlib.OpenDBFromPool(pool)
	defer func() { _ = sqlDB.Close() }()
	goose.SetBaseFS(dbassets.Migrations)
	if err := goose.SetDialect("postgres"); err != nil {
		return err
	}
	return goose.Up(sqlDB, "migrations")
}

func initTelemetry(ctx context.Context, log *slog.Logger) func(context.Context) error {
	if dsn := os.Getenv("SENTRY_DSN"); dsn != "" {
		if err := sentry.Init(sentry.ClientOptions{Dsn: dsn}); err != nil {
			log.Warn("sentry init failed", "err", err)
		}
	}
	ep := os.Getenv("OTEL_EXPORTER_OTLP_ENDPOINT")
	if ep == "" {
		return func(context.Context) error { return nil }
	}
	exp, err := otlptracehttp.New(ctx, otlptracehttp.WithEndpointURL(ep))
	if err != nil {
		log.Warn("otel exporter init failed", "err", err)
		return func(context.Context) error { return nil }
	}
	tp := trace.NewTracerProvider(trace.WithBatcher(exp))
	otel.SetTracerProvider(tp)
	return tp.Shutdown
}

func buildRouter(h *api.Handler, tokens *auth.TokenManager, corsOrigin string) http.Handler {
	r := chi.NewRouter()
	r.Use(middleware.Recoverer)
	r.Use(cors.Handler(cors.Options{
		AllowedOrigins:   []string{corsOrigin, "http://localhost:5173", "http://127.0.0.1:5173", "chrome-extension://*"},
		AllowedMethods:   []string{"GET", "POST", "PATCH", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Accept", "Authorization", "Content-Type"},
		AllowCredentials: true,
		MaxAge:           300,
	}))

	authMw := auth.RequireAuth(tokens)
	publicRoutes := map[string]bool{
		"/healthz":            true,
		"/v1/lexicon":         true,
		"/v1/auth/demo":       true,
		"/v1/auth/google":     true,
		"/v1/auth/refresh":    true,
		"/v1/auth/logout":     true,
		"/v1/auth/pair/claim": true,
	}

	r.Use(func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
			if publicRoutes[req.URL.Path] || req.Method == http.MethodOptions {
				next.ServeHTTP(w, req)
				return
			}
			authMw(next).ServeHTTP(w, req)
		})
	})

	return otelhttp.NewHandler(gen.HandlerFromMux(h, r), "spineless-api")
}

func main() {
	log := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	shutdownOtel := initTelemetry(ctx, log)
	defer func() { _ = shutdownOtel(context.Background()) }()
	defer sentry.Flush(2 * time.Second)

	dbURL := envOr("DATABASE_URL", "postgres://spineless:spineless@localhost:5432/spineless?sslmode=disable")
	pool, err := pgxpool.New(ctx, dbURL)
	if err != nil {
		log.Error("connect postgres failed", "err", err)
		os.Exit(1)
	}
	defer pool.Close()

	if err := runMigrations(pool); err != nil {
		log.Error("postgres migrations failed", "err", err)
		os.Exit(1)
	}

	demoMode := envOr("DEMO_MODE", "true") == "true"
	if demoMode {
		if _, err := auth.EnsureDemoSeeded(ctx, db.New(pool)); err != nil {
			log.Error("demo seed failed", "err", err)
			os.Exit(1)
		}
	}

	lex, err := lexicon.Load("")
	if err != nil {
		log.Error("load lexicon failed", "err", err)
		os.Exit(1)
	}

	var rdb *redis.Client
	if opt, err := redis.ParseURL(envOr("REDIS_URL", "redis://localhost:6379/0")); err == nil {
		client := redis.NewClient(opt)
		if err := client.Ping(ctx).Err(); err == nil {
			rdb = client
			defer func() { _ = rdb.Close() }()
		}
	}

	geminiKey := os.Getenv("GEMINI_API_KEY")
	lb := social.NewLeaderboard(rdb)
	queries := db.New(pool)
	usageSvc := usage.NewService(pool, lex, lb)
	screenshotParser := usage.NewScreenshotParser(geminiKey)
	chatSvc := chat.NewService(queries, lex, geminiKey)
	receiptSvc := receipts.NewService(queries, lex, geminiKey)
	notifier := jobs.NewNotifier(os.Getenv("FCM_CREDENTIALS_JSON"), log)

	var riverClient *river.Client[pgx.Tx]
	riverClient, err = jobs.StartRiver(ctx, pool, receiptSvc, log)
	if err != nil {
		log.Error("river startup failed", "err", err)
		os.Exit(1)
	}
	defer func() { _ = riverClient.Stop(context.Background()) }()

	tokens := auth.NewTokenManager(envOr("JWT_SECRET", "spineless-local-dev-secret-change-in-prod"), 15*time.Minute)
	googleVerifier := auth.NewGoogleVerifier(os.Getenv("GOOGLE_CLIENT_ID"))

	h := api.NewHandler(
		pool,
		lex,
		tokens,
		googleVerifier,
		usageSvc,
		screenshotParser,
		chatSvc,
		receiptSvc,
		riverClient,
		lb,
		notifier,
		demoMode,
	)

	srv := &http.Server{
		Addr:              ":" + envOr("PORT", "8080"),
		Handler:           buildRouter(h, tokens, envOr("CORS_ORIGIN", "http://localhost:5173")),
		ReadHeaderTimeout: 10 * time.Second,
	}

	go func() {
		log.Info("api listening", "addr", srv.Addr, "demo_mode", demoMode)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Error("server error", "err", err)
			stop()
		}
	}()

	<-ctx.Done()
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	_ = srv.Shutdown(shutdownCtx)
}
