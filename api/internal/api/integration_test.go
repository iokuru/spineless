package api_test

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/jackc/pgx/v5/stdlib"
	"github.com/pressly/goose/v3"
	"github.com/testcontainers/testcontainers-go"
	"github.com/testcontainers/testcontainers-go/modules/postgres"
	"github.com/testcontainers/testcontainers-go/wait"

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

func setupTestServer(t *testing.T) (*pgxpool.Pool, http.Handler, func()) {
	t.Helper()
	ctx := context.Background()

	pgContainer, err := postgres.Run(
		ctx,
		"postgres:16-alpine",
		postgres.WithDatabase("spineless_test"),
		postgres.WithUsername("spineless"),
		postgres.WithPassword("spineless"),
		testcontainers.WithWaitStrategy(
			wait.ForLog("database system is ready to accept connections").
				WithOccurrence(2).
				WithStartupTimeout(30*time.Second),
		),
	)
	if err != nil {
		t.Fatalf("start postgres container: %v", err)
	}

	connStr, err := pgContainer.ConnectionString(ctx, "sslmode=disable")
	if err != nil {
		t.Fatalf("get connection string: %v", err)
	}

	pool, err := pgxpool.New(ctx, connStr)
	if err != nil {
		t.Fatalf("connect pgxpool: %v", err)
	}

	sqlDB := stdlib.OpenDBFromPool(pool)
	goose.SetBaseFS(dbassets.Migrations)
	if err := goose.SetDialect("postgres"); err != nil {
		t.Fatalf("set dialect: %v", err)
	}
	if err := goose.Up(sqlDB, "migrations"); err != nil {
		t.Fatalf("run migrations: %v", err)
	}
	_ = sqlDB.Close()

	lex, err := lexicon.Load("")
	if err != nil {
		t.Fatalf("load lexicon: %v", err)
	}

	queries := db.New(pool)
	tokens := auth.NewTokenManager("test-secret", 15*time.Minute)
	lb := social.NewLeaderboard(nil)
	usageSvc := usage.NewService(pool, lex, lb)
	chatSvc := chat.NewService(queries, lex, "")
	receiptSvc := receipts.NewService(queries, lex, "")

	h := api.NewHandler(
		pool,
		lex,
		tokens,
		auth.NewGoogleVerifier(""),
		usageSvc,
		usage.NewScreenshotParser(""),
		chatSvc,
		receiptSvc,
		nil,
		lb,
		jobs.NewNotifier("", nil),
		true,
	)

	r := chi.NewRouter()
	authMw := auth.RequireAuth(tokens)
	publicRoutes := map[string]bool{
		"/healthz":            true,
		"/v1/lexicon":         true,
		"/v1/auth/demo":       true,
		"/v1/auth/refresh":    true,
		"/v1/auth/pair/claim": true,
	}
	r.Use(func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
			if publicRoutes[req.URL.Path] {
				next.ServeHTTP(w, req)
				return
			}
			authMw(next).ServeHTTP(w, req)
		})
	})

	cleanup := func() {
		pool.Close()
		_ = pgContainer.Terminate(context.Background())
	}
	return pool, gen.HandlerFromMux(h, r), cleanup
}

func TestPostgresEndToEndFlow(t *testing.T) {
	pool, router, cleanup := setupTestServer(t)
	defer cleanup()

	// 1. Demo login
	req := httptest.NewRequest(http.MethodPost, "/v1/auth/demo", nil)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("demo login failed: %d %s", rec.Code, rec.Body.String())
	}
	var authResp gen.AuthResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &authResp); err != nil {
		t.Fatalf("decode auth response: %v", err)
	}
	if authResp.User.Mood != gen.MoodLockedIn {
		t.Fatalf("expected initial demo mood locked_in, got %s", authResp.User.Mood)
	}

	// Verify append-only trigger on seeded rows.
	if _, err := pool.Exec(context.Background(), "UPDATE aura_ledger SET delta = 999"); err == nil {
		t.Fatal("expected aura_ledger UPDATE to fail")
	}

	// 2. Ingest usage event + duplicate idempotency check
	now := time.Now().UTC()
	payload, _ := json.Marshal(gen.IngestUsageRequest{
		Events: []gen.UsageEventInput{
			{
				ClientEventId:   "e2e-evt-1",
				Source:          gen.Extension,
				AppOrDomain:     "instagram.com",
				StartedAt:       now.Add(-95 * time.Minute),
				EndedAt:         now,
				DurationSeconds: 95 * 60,
				ScrollMeters:    220,
			},
		},
	})

	ingestReq := httptest.NewRequest(http.MethodPost, "/v1/usage/events", bytes.NewReader(payload))
	ingestReq.Header.Set("Authorization", "Bearer "+authResp.AccessToken)
	ingestRec := httptest.NewRecorder()
	router.ServeHTTP(ingestRec, ingestReq)
	if ingestRec.Code != http.StatusOK {
		t.Fatalf("ingest failed: %d %s", ingestRec.Code, ingestRec.Body.String())
	}
	var ingestResp gen.IngestUsageResponse
	_ = json.Unmarshal(ingestRec.Body.Bytes(), &ingestResp)
	if ingestResp.Accepted != 1 || ingestResp.Duplicates != 0 {
		t.Fatalf("unexpected ingest counts: %+v", ingestResp)
	}
	if ingestResp.Status.Mood != gen.MoodCooked && ingestResp.Status.Mood != gen.MoodTerminallyOnline {
		t.Fatalf("expected mood shift after 95m tiktok, got %s", ingestResp.Status.Mood)
	}

	// Re-send same event -> duplicate skipped
	dupReq := httptest.NewRequest(http.MethodPost, "/v1/usage/events", bytes.NewReader(payload))
	dupReq.Header.Set("Authorization", "Bearer "+authResp.AccessToken)
	dupRec := httptest.NewRecorder()
	router.ServeHTTP(dupRec, dupReq)
	var dupResp gen.IngestUsageResponse
	_ = json.Unmarshal(dupRec.Body.Bytes(), &dupResp)
	if dupResp.Accepted != 0 || dupResp.Duplicates != 1 {
		t.Fatalf("expected duplicate rejection, got %+v", dupResp)
	}

	// 3. Chat SSE streaming fallback
	chatPayload, _ := json.Marshal(gen.SendChatRequest{Content: "am i cooked?"})
	chatReq := httptest.NewRequest(http.MethodPost, "/v1/chat/messages", bytes.NewReader(chatPayload))
	chatReq.Header.Set("Authorization", "Bearer "+authResp.AccessToken)
	chatRec := httptest.NewRecorder()
	router.ServeHTTP(chatRec, chatReq)
	if chatRec.Code != http.StatusOK {
		t.Fatalf("chat failed: %d", chatRec.Code)
	}
	bodyStr := chatRec.Body.String()
	if !strings.Contains(bodyStr, "event: delta") || !strings.Contains(bodyStr, "event: done") {
		t.Fatalf("expected SSE delta and done events, got: %s", bodyStr)
	}

	// 4. Generate weekly receipt
	recReq := httptest.NewRequest(http.MethodPost, "/v1/receipts/generate", nil)
	recReq.Header.Set("Authorization", "Bearer "+authResp.AccessToken)
	recRec := httptest.NewRecorder()
	router.ServeHTTP(recRec, recReq)
	if recRec.Code != http.StatusOK {
		t.Fatalf("receipt generate failed: %d %s", recRec.Code, recRec.Body.String())
	}

	// 5. Leaderboard
	lbReq := httptest.NewRequest(http.MethodGet, "/v1/leaderboard", nil)
	lbReq.Header.Set("Authorization", "Bearer "+authResp.AccessToken)
	lbRec := httptest.NewRecorder()
	router.ServeHTTP(lbRec, lbReq)
	if lbRec.Code != http.StatusOK {
		t.Fatalf("leaderboard failed: %d", lbRec.Code)
	}
	var lbResp gen.LeaderboardResponse
	_ = json.Unmarshal(lbRec.Body.Bytes(), &lbResp)
	if len(lbResp.Entries) < 2 {
		t.Fatalf("expected seeded friends on leaderboard, got %d", len(lbResp.Entries))
	}

	// 6. Cross-device pairing code
	pairReq := httptest.NewRequest(http.MethodPost, "/v1/auth/pair", nil)
	pairReq.Header.Set("Authorization", "Bearer "+authResp.AccessToken)
	pairRec := httptest.NewRecorder()
	router.ServeHTTP(pairRec, pairReq)
	if pairRec.Code != http.StatusOK {
		t.Fatalf("create pair code failed: %d %s", pairRec.Code, pairRec.Body.String())
	}
	var pairCodeResp gen.PairCodeResponse
	_ = json.Unmarshal(pairRec.Body.Bytes(), &pairCodeResp)

	claimBody, _ := json.Marshal(gen.ClaimPairRequest{Code: pairCodeResp.Code})
	claimReq := httptest.NewRequest(http.MethodPost, "/v1/auth/pair/claim", bytes.NewReader(claimBody))
	claimRec := httptest.NewRecorder()
	router.ServeHTTP(claimRec, claimReq)
	if claimRec.Code != http.StatusOK {
		t.Fatalf("claim pair code failed: %d %s", claimRec.Code, claimRec.Body.String())
	}
	var claimedAuth gen.AuthResponse
	_ = json.Unmarshal(claimRec.Body.Bytes(), &claimedAuth)
	if claimedAuth.User.Id != authResp.User.Id {
		t.Fatalf("expected paired device to share user id %s, got %s", authResp.User.Id, claimedAuth.User.Id)
	}
}
