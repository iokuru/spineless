package api

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/riverqueue/river"

	"github.com/iokuru/spineless/api/internal/api/gen"
	"github.com/iokuru/spineless/api/internal/aura"
	"github.com/iokuru/spineless/api/internal/auth"
	"github.com/iokuru/spineless/api/internal/chat"
	"github.com/iokuru/spineless/api/internal/db"
	"github.com/iokuru/spineless/api/internal/jobs"
	"github.com/iokuru/spineless/api/internal/lexicon"
	"github.com/iokuru/spineless/api/internal/receipts"
	"github.com/iokuru/spineless/api/internal/social"
	"github.com/iokuru/spineless/api/internal/status"
	"github.com/iokuru/spineless/api/internal/usage"
)

type Handler struct {
	pool             *pgxpool.Pool
	queries          *db.Queries
	lex              *lexicon.Lexicon
	tokens           *auth.TokenManager
	google           *auth.GoogleVerifier
	usageSvc         *usage.Service
	screenshotParser *usage.ScreenshotParser
	chatSvc          *chat.Service
	receiptSvc       *receipts.Service
	riverClient      *river.Client[pgx.Tx]
	lb               *social.Leaderboard
	notifier         *jobs.Notifier
	demoMode         bool
}

func NewHandler(
	pool *pgxpool.Pool,
	lex *lexicon.Lexicon,
	tokens *auth.TokenManager,
	google *auth.GoogleVerifier,
	usageSvc *usage.Service,
	screenshotParser *usage.ScreenshotParser,
	chatSvc *chat.Service,
	receiptSvc *receipts.Service,
	riverClient *river.Client[pgx.Tx],
	lb *social.Leaderboard,
	notifier *jobs.Notifier,
	demoMode bool,
) *Handler {
	return &Handler{
		pool:             pool,
		queries:          db.New(pool),
		lex:              lex,
		tokens:           tokens,
		google:           google,
		usageSvc:         usageSvc,
		screenshotParser: screenshotParser,
		chatSvc:          chatSvc,
		receiptSvc:       receiptSvc,
		riverClient:      riverClient,
		lb:               lb,
		notifier:         notifier,
		demoMode:         demoMode,
	}
}

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, code int, msg string) {
	writeJSON(w, code, gen.ErrorResponse{Error: msg})
}

func (h *Handler) requireUser(w http.ResponseWriter, r *http.Request) (db.User, bool) {
	uid, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return db.User{}, false
	}
	user, err := h.queries.GetUserByID(r.Context(), auth.ToPGUUID(uid))
	if err != nil {
		writeError(w, http.StatusUnauthorized, "user not found")
		return db.User{}, false
	}
	return user, true
}

func (h *Handler) toUserProfile(ctx context.Context, u db.User) gen.UserProfile {
	snap, err := h.usageSvc.BuildStatusSnapshot(ctx, h.queries, u)
	mood := gen.MoodLockedIn
	if err == nil {
		mood = snap.Mood
	}
	var eqCos *string
	if u.EquippedCosmetic.Valid {
		v := u.EquippedCosmetic.String
		eqCos = &v
	}
	email := u.Email
	return gen.UserProfile{
		Id:                   auth.FromPGUUID(u.ID).String(),
		Handle:               u.Handle,
		DisplayName:          u.DisplayName,
		Email:                &email,
		DailyBudgetMinutes:   int(u.DailyBudgetMinutes),
		DoomApps:             u.DoomApps,
		DoomDomains:          u.DoomDomains,
		SlangIntensity:       gen.SlangIntensity(u.SlangIntensity),
		Timezone:             u.Timezone,
		EquippedCosmetic:     eqCos,
		OnboardingComplete:   u.OnboardingComplete,
		NotificationsEnabled: u.NotificationsEnabled,
		StreakDays:           int(u.StreakDays),
		AuraBalance:          int(u.AuraBalance),
		Mood:                 mood,
	}
}

func (h *Handler) issueAuthResponse(ctx context.Context, user db.User) (gen.AuthResponse, error) {
	uid := auth.FromPGUUID(user.ID)
	access, err := h.tokens.IssueAccessToken(uid, user.Handle)
	if err != nil {
		return gen.AuthResponse{}, err
	}
	rawRefresh, hash, err := auth.NewRefreshToken()
	if err != nil {
		return gen.AuthResponse{}, err
	}
	_, err = h.queries.CreateSession(ctx, db.CreateSessionParams{
		UserID:           user.ID,
		RefreshTokenHash: hash,
		ExpiresAt:        pgtype.Timestamptz{Time: time.Now().UTC().Add(30 * 24 * time.Hour), Valid: true},
	})
	if err != nil {
		return gen.AuthResponse{}, err
	}
	return gen.AuthResponse{
		AccessToken:  access,
		RefreshToken: rawRefresh,
		User:         h.toUserProfile(ctx, user),
	}, nil
}

func (h *Handler) GetHealth(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, gen.HealthResponse{
		Status:   "ok",
		DemoMode: h.demoMode,
	})
}

func (h *Handler) GetLexicon(w http.ResponseWriter, _ *http.Request) {
	raw, err := h.lex.RawJSON()
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to serialize lexicon")
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(raw)
}

func (h *Handler) AuthDemo(w http.ResponseWriter, r *http.Request) {
	if !h.demoMode {
		writeError(w, http.StatusForbidden, "demo mode disabled")
		return
	}
	user, err := auth.EnsureDemoSeeded(r.Context(), h.queries)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to load demo account")
		return
	}
	resp, err := h.issueAuthResponse(r.Context(), user)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to create session")
		return
	}
	writeJSON(w, http.StatusOK, resp)
}

func (h *Handler) AuthGoogle(w http.ResponseWriter, r *http.Request) {
	var req gen.GoogleAuthRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	ident, err := h.google.Verify(r.Context(), req.IdToken)
	if err != nil {
		writeError(w, http.StatusUnauthorized, "invalid google token")
		return
	}
	user, err := h.queries.GetUserByGoogleSub(r.Context(), pgtype.Text{String: ident.Sub, Valid: true})
	if errors.Is(err, pgx.ErrNoRows) {
		handle := strings.Split(ident.Email, "@")[0]
		if handle == "" {
			handle = "cactus_" + ident.Sub[:6]
		}
		handle = strings.ToLower(strings.ReplaceAll(handle, ".", "_"))
		user, err = h.queries.CreateUser(r.Context(), db.CreateUserParams{
			GoogleSub:   pgtype.Text{String: ident.Sub, Valid: true},
			Email:       ident.Email,
			Handle:      handle + "_" + uuid.NewString()[:4],
			DisplayName: ident.Name,
			IsDemo:      false,
			AuraBalance: 500,
		})
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "account error")
		return
	}
	if req.DeviceName != nil && *req.DeviceName != "" {
		platform := "web"
		if req.Platform != nil && *req.Platform != "" {
			platform = *req.Platform
		}
		_, _ = h.queries.RegisterDevice(r.Context(), db.RegisterDeviceParams{
			UserID:     user.ID,
			DeviceName: *req.DeviceName,
			Platform:   platform,
		})
	}
	resp, err := h.issueAuthResponse(r.Context(), user)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "session error")
		return
	}
	writeJSON(w, http.StatusOK, resp)
}

func (h *Handler) AuthRefresh(w http.ResponseWriter, r *http.Request) {
	var req gen.RefreshRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	hash := auth.HashRefreshToken(req.RefreshToken)
	sess, err := h.queries.GetSessionByTokenHash(r.Context(), hash)
	if err != nil {
		writeError(w, http.StatusUnauthorized, "invalid refresh token")
		return
	}
	_ = h.queries.RevokeSession(r.Context(), hash)
	user, err := h.queries.GetUserByID(r.Context(), sess.UserID)
	if err != nil {
		writeError(w, http.StatusUnauthorized, "user not found")
		return
	}
	resp, err := h.issueAuthResponse(r.Context(), user)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "session error")
		return
	}
	writeJSON(w, http.StatusOK, resp)
}

func (h *Handler) AuthLogout(w http.ResponseWriter, r *http.Request) {
	var req gen.RefreshRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err == nil && req.RefreshToken != "" {
		_ = h.queries.RevokeSession(r.Context(), auth.HashRefreshToken(req.RefreshToken))
	}
	w.WriteHeader(http.StatusNoContent)
}

func generatePairCode() (string, error) {
	const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
	buf := make([]byte, 6)
	if _, err := rand.Read(buf); err != nil {
		return "", err
	}
	out := make([]byte, 6)
	for i, b := range buf {
		out[i] = alphabet[int(b)%len(alphabet)]
	}
	return string(out), nil
}

func (h *Handler) CreatePairCode(w http.ResponseWriter, r *http.Request) {
	user, ok := h.requireUser(w, r)
	if !ok {
		return
	}
	code, err := generatePairCode()
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to generate code")
		return
	}
	exp := time.Now().UTC().Add(10 * time.Minute)
	_, err = h.queries.CreatePairCode(r.Context(), db.CreatePairCodeParams{
		Code:      code,
		UserID:    user.ID,
		ExpiresAt: pgtype.Timestamptz{Time: exp, Valid: true},
	})
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to save pairing code")
		return
	}
	writeJSON(w, http.StatusOK, gen.PairCodeResponse{
		Code:      code,
		ExpiresAt: exp,
	})
}

func (h *Handler) ClaimPairCode(w http.ResponseWriter, r *http.Request) {
	var req gen.ClaimPairRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	clean := strings.ToUpper(strings.TrimSpace(req.Code))
	if len(clean) != 6 {
		writeError(w, http.StatusBadRequest, "invalid pairing code")
		return
	}
	pc, err := h.queries.ClaimPairCode(r.Context(), clean)
	if err != nil {
		writeError(w, http.StatusBadRequest, "pairing code invalid or expired")
		return
	}
	user, err := h.queries.GetUserByID(r.Context(), pc.UserID)
	if err != nil {
		writeError(w, http.StatusNotFound, "user not found")
		return
	}
	if req.DeviceName != nil && *req.DeviceName != "" {
		platform := "android"
		if req.Platform != nil && *req.Platform != "" {
			platform = *req.Platform
		}
		_, _ = h.queries.RegisterDevice(r.Context(), db.RegisterDeviceParams{
			UserID:     user.ID,
			DeviceName: *req.DeviceName,
			Platform:   platform,
		})
	}
	resp, err := h.issueAuthResponse(r.Context(), user)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "session error")
		return
	}
	writeJSON(w, http.StatusOK, resp)
}

func (h *Handler) GetMe(w http.ResponseWriter, r *http.Request) {
	user, ok := h.requireUser(w, r)
	if !ok {
		return
	}
	writeJSON(w, http.StatusOK, h.toUserProfile(r.Context(), user))
}

func (h *Handler) UpdateMe(w http.ResponseWriter, r *http.Request) {
	user, ok := h.requireUser(w, r)
	if !ok {
		return
	}
	var req gen.UpdateMeRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	params := db.UpdateUserProfileParams{ID: user.ID}
	if req.DisplayName != nil {
		params.DisplayName = pgtype.Text{String: *req.DisplayName, Valid: true}
	}
	if req.DailyBudgetMinutes != nil {
		if *req.DailyBudgetMinutes < 5 || *req.DailyBudgetMinutes > 720 {
			writeError(w, http.StatusBadRequest, "dailyBudgetMinutes out of range")
			return
		}
		params.DailyBudgetMinutes = pgtype.Int4{Int32: int32(*req.DailyBudgetMinutes), Valid: true}
	}
	if req.DoomApps != nil {
		params.DoomApps = *req.DoomApps
	}
	if req.DoomDomains != nil {
		params.DoomDomains = *req.DoomDomains
	}
	if req.SlangIntensity != nil {
		if !req.SlangIntensity.Valid() {
			writeError(w, http.StatusBadRequest, "invalid slangIntensity")
			return
		}
		params.SlangIntensity = pgtype.Text{String: string(*req.SlangIntensity), Valid: true}
	}
	if req.Timezone != nil {
		params.Timezone = pgtype.Text{String: *req.Timezone, Valid: true}
	}
	if req.OnboardingComplete != nil {
		params.OnboardingComplete = pgtype.Bool{Bool: *req.OnboardingComplete, Valid: true}
	}
	if req.NotificationsEnabled != nil {
		params.NotificationsEnabled = pgtype.Bool{Bool: *req.NotificationsEnabled, Valid: true}
	}

	updated, err := h.queries.UpdateUserProfile(r.Context(), params)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "update failed")
		return
	}
	writeJSON(w, http.StatusOK, h.toUserProfile(r.Context(), updated))
}

func (h *Handler) RegisterDevice(w http.ResponseWriter, r *http.Request) {
	user, ok := h.requireUser(w, r)
	if !ok {
		return
	}
	var req gen.RegisterDeviceRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	push := ""
	if req.PushToken != nil {
		push = *req.PushToken
	}
	dev, err := h.queries.RegisterDevice(r.Context(), db.RegisterDeviceParams{
		UserID:     user.ID,
		DeviceName: req.DeviceName,
		Platform:   req.Platform,
		PushToken:  push,
	})
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to register device")
		return
	}
	writeJSON(w, http.StatusOK, gen.Device{
		Id:         auth.FromPGUUID(dev.ID).String(),
		DeviceName: dev.DeviceName,
		Platform:   dev.Platform,
		LastSeenAt: dev.LastSeenAt.Time,
	})
}

func (h *Handler) IngestUsageEvents(w http.ResponseWriter, r *http.Request) {
	user, ok := h.requireUser(w, r)
	if !ok {
		return
	}
	var req gen.IngestUsageRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	res, err := h.usageSvc.IngestBatch(r.Context(), auth.FromPGUUID(user.ID), req.Events)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	if res.NewAchievements == nil {
		res.NewAchievements = []string{}
	}
	writeJSON(w, http.StatusOK, gen.IngestUsageResponse{
		Accepted:        res.Accepted,
		Duplicates:      res.Duplicates,
		AuraDelta:       res.AuraDelta,
		Status:          res.Status,
		NewAchievements: res.NewAchievements,
	})
}

func (h *Handler) ParseUsageScreenshot(w http.ResponseWriter, r *http.Request) {
	user, ok := h.requireUser(w, r)
	if !ok {
		return
	}
	var req gen.ScreenshotUploadRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	parsed, usedFallback, err := h.screenshotParser.Parse(r.Context(), req)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	events := usage.ParsedAppsToEvents(parsed)
	accepted := 0
	var snap gen.StatusSnapshot
	if len(events) > 0 {
		res, err := h.usageSvc.IngestBatch(r.Context(), auth.FromPGUUID(user.ID), events)
		if err != nil {
			writeError(w, http.StatusInternalServerError, err.Error())
			return
		}
		accepted = res.Accepted
		snap = res.Status
	} else {
		snap, _ = h.usageSvc.BuildStatusSnapshot(r.Context(), h.queries, user)
	}
	writeJSON(w, http.StatusOK, gen.ScreenshotParseResponse{
		ParsedApps:   parsed,
		Accepted:     accepted,
		UsedFallback: usedFallback,
		Status:       snap,
	})
}

func (h *Handler) GetStatus(w http.ResponseWriter, r *http.Request) {
	user, ok := h.requireUser(w, r)
	if !ok {
		return
	}
	uidStr := auth.FromPGUUID(user.ID).String()
	checks := h.lb.CheckDashboardRateLimit(r.Context(), uidStr)
	if checks > 0 && checks%3 == 0 {
		pen := aura.DashboardCheckPenalty(checks)
		if pen != 0 {
			nextBal := aura.ApplyDelta(int(user.AuraBalance), pen)
			user, _ = h.queries.UpdateUserAuraAndStreak(r.Context(), db.UpdateUserAuraAndStreakParams{
				ID:          user.ID,
				AuraBalance: int32(nextBal),
				StreakDays:  user.StreakDays,
			})
			_, _ = h.queries.AppendAuraEntry(r.Context(), db.AppendAuraEntryParams{
				UserID:       user.ID,
				Delta:        int32(pen),
				Reason:       "repeated_dashboard_check",
				BalanceAfter: user.AuraBalance,
			})
			h.lb.UpdateScore(r.Context(), uidStr, int(user.AuraBalance))
		}
	}
	snap, err := h.usageSvc.BuildStatusSnapshot(r.Context(), h.queries, user)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "status error")
		return
	}
	writeJSON(w, http.StatusOK, snap)
}

func (h *Handler) GetStats(w http.ResponseWriter, r *http.Request, params gen.GetStatsParams) {
	user, ok := h.requireUser(w, r)
	if !ok {
		return
	}
	days := 7
	if params.Days != nil && *params.Days >= 1 && *params.Days <= 90 {
		days = *params.Days
	}
	loc := status.LoadLocation(user.Timezone)
	nowLocal := time.Now().In(loc)
	since := time.Date(nowLocal.Year(), nowLocal.Month(), nowLocal.Day(), 0, 0, 0, 0, loc).AddDate(0, 0, -(days - 1))

	rows, err := h.queries.ListDailyStats(r.Context(), db.ListDailyStatsParams{
		UserID:   user.ID,
		StatDate: pgtype.Date{Time: since, Valid: true},
	})
	if err != nil {
		writeError(w, http.StatusInternalServerError, "stats query failed")
		return
	}
	topRows, err := h.queries.ListTopAppsSince(r.Context(), db.ListTopAppsSinceParams{
		UserID:    user.ID,
		StartedAt: pgtype.Timestamptz{Time: since.UTC(), Valid: true},
	})
	if err != nil {
		writeError(w, http.StatusInternalServerError, "top apps query failed")
		return
	}

	outDays := make([]gen.DailyStat, 0, len(rows))
	totalMin := 0
	totalMeters := 0.0
	for _, row := range rows {
		outDays = append(outDays, gen.DailyStat{
			Date:             row.StatDate.Time.Format("2006-01-02"),
			DoomMinutes:      int(row.DoomMinutes),
			ScrollMeters:     row.ScrollMeters,
			Mood:             gen.Mood(row.Mood),
			AuraDelta:        int(row.AuraDelta),
			LateNightMinutes: int(row.LateNightMinutes),
		})
		totalMin += int(row.DoomMinutes)
		totalMeters += row.ScrollMeters
	}

	topApps := make([]gen.AppBreakdown, 0, len(topRows))
	for _, t := range topRows {
		topApps = append(topApps, gen.AppBreakdown{
			AppOrDomain:  t.AppOrDomain,
			Minutes:      int(t.Minutes),
			ScrollMeters: t.ScrollMeters,
		})
	}

	avg := 0
	if len(outDays) > 0 {
		avg = totalMin / len(outDays)
	}
	writeJSON(w, http.StatusOK, gen.StatsResponse{
		Days:               outDays,
		TopApps:            topApps,
		TotalDoomMinutes:   totalMin,
		TotalScrollMeters:  totalMeters,
		AverageDoomMinutes: avg,
	})
}

func (h *Handler) GetAuraLedger(w http.ResponseWriter, r *http.Request, params gen.GetAuraLedgerParams) {
	user, ok := h.requireUser(w, r)
	if !ok {
		return
	}
	limit := int32(50)
	if params.Limit != nil && *params.Limit >= 1 && *params.Limit <= 200 {
		limit = int32(*params.Limit)
	}
	rows, err := h.queries.ListAuraLedger(r.Context(), db.ListAuraLedgerParams{
		UserID: user.ID,
		Limit:  limit,
	})
	if err != nil {
		writeError(w, http.StatusInternalServerError, "ledger query failed")
		return
	}
	entries := make([]gen.AuraEntry, 0, len(rows))
	for _, row := range rows {
		entries = append(entries, gen.AuraEntry{
			Id:           auth.FromPGUUID(row.ID).String(),
			Delta:        int(row.Delta),
			Reason:       row.Reason,
			BalanceAfter: int(row.BalanceAfter),
			CreatedAt:    row.CreatedAt.Time,
		})
	}
	writeJSON(w, http.StatusOK, gen.AuraLedgerResponse{
		Balance: int(user.AuraBalance),
		Entries: entries,
	})
}

func (h *Handler) ListChatMessages(w http.ResponseWriter, r *http.Request) {
	user, ok := h.requireUser(w, r)
	if !ok {
		return
	}
	rows, err := h.queries.ListChatMessages(r.Context(), user.ID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "chat query failed")
		return
	}
	msgs := make([]gen.ChatMessage, 0, len(rows))
	for _, row := range rows {
		msgs = append(msgs, chat.ToAPIMessage(row))
	}
	writeJSON(w, http.StatusOK, gen.ChatHistoryResponse{Messages: msgs})
}

func (h *Handler) SendChatMessage(w http.ResponseWriter, r *http.Request) {
	user, ok := h.requireUser(w, r)
	if !ok {
		return
	}
	var req gen.SendChatRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || strings.TrimSpace(req.Content) == "" {
		writeError(w, http.StatusBadRequest, "content is required")
		return
	}
	snap, err := h.usageSvc.BuildStatusSnapshot(r.Context(), h.queries, user)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "status error")
		return
	}

	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")
	rc := http.NewResponseController(w)

	msg, err := h.chatSvc.StreamReply(r.Context(), user, snap, req.Content, func(chunk string) error {
		payload, _ := json.Marshal(map[string]string{"chunk": chunk})
		_, wErr := fmt.Fprintf(w, "event: delta\ndata: %s\n\n", payload)
		_ = rc.Flush()
		return wErr
	})
	if err != nil {
		errPayload, _ := json.Marshal(map[string]string{"error": err.Error()})
		_, _ = fmt.Fprintf(w, "event: error\ndata: %s\n\n", errPayload)
		_ = rc.Flush()
		return
	}

	donePayload, _ := json.Marshal(msg)
	_, _ = fmt.Fprintf(w, "event: done\ndata: %s\n\n", donePayload)
	_ = rc.Flush()
}

func (h *Handler) ExplainChatMessage(w http.ResponseWriter, r *http.Request) {
	user, ok := h.requireUser(w, r)
	if !ok {
		return
	}
	var req gen.ExplainChatRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request")
		return
	}
	snap, _ := h.usageSvc.BuildStatusSnapshot(r.Context(), h.queries, user)
	msg, err := h.chatSvc.ExplainMessage(r.Context(), auth.FromPGUUID(user.ID), req.MessageId, snap)
	if err != nil {
		writeError(w, http.StatusNotFound, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, msg)
}

func (h *Handler) ListReceipts(w http.ResponseWriter, r *http.Request) {
	user, ok := h.requireUser(w, r)
	if !ok {
		return
	}
	rows, err := h.queries.ListReceipts(r.Context(), user.ID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "receipts query failed")
		return
	}
	out := make([]gen.Receipt, 0, len(rows))
	for _, row := range rows {
		out = append(out, receipts.ToAPIReceipt(row))
	}
	writeJSON(w, http.StatusOK, gen.ReceiptsListResponse{Receipts: out})
}

func (h *Handler) GenerateReceipt(w http.ResponseWriter, r *http.Request) {
	user, ok := h.requireUser(w, r)
	if !ok {
		return
	}
	uid := auth.FromPGUUID(user.ID)
	if h.riverClient != nil {
		_, _ = h.riverClient.Insert(r.Context(), jobs.GenerateReceiptArgs{UserID: uid.String()}, nil)
	}
	rec, err := h.receiptSvc.GenerateForUser(r.Context(), uid)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, rec)
}

func (h *Handler) GetMuseum(w http.ResponseWriter, r *http.Request) {
	user, ok := h.requireUser(w, r)
	if !ok {
		return
	}
	allAch, err := h.queries.ListAllAchievements(r.Context())
	if err != nil {
		writeError(w, http.StatusInternalServerError, "museum query failed")
		return
	}
	userAchRows, err := h.queries.ListUserAchievements(r.Context(), user.ID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "user achievements query failed")
		return
	}
	unlockedAch := map[string]time.Time{}
	for _, row := range userAchRows {
		unlockedAch[row.AchievementID] = row.UnlockedAt.Time
	}

	achItems := make([]gen.AchievementItem, 0, len(allAch))
	for _, a := range allAch {
		unlockedAt, isUnlocked := unlockedAch[a.ID]
		var unlockedPtr *time.Time
		var unlockLine *string
		if isUnlocked {
			t := unlockedAt
			unlockedPtr = &t
			line := h.lex.AchievementUnlockLine(a.ID, user.SlangIntensity)
			unlockLine = &line
		}
		var rew *string
		if a.RewardCosmetic.Valid {
			v := a.RewardCosmetic.String
			rew = &v
		}
		achItems = append(achItems, gen.AchievementItem{
			Id:             a.ID,
			Name:           h.lex.AchievementName(a.ID, user.SlangIntensity),
			Description:    a.Description,
			Unlocked:       isUnlocked,
			UnlockedAt:     unlockedPtr,
			UnlockLine:     unlockLine,
			RewardCosmetic: rew,
		})
	}

	allCos, err := h.queries.ListAllCosmetics(r.Context())
	if err != nil {
		writeError(w, http.StatusInternalServerError, "cosmetics query failed")
		return
	}
	userCosRows, err := h.queries.ListUserCosmetics(r.Context(), user.ID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "user cosmetics query failed")
		return
	}
	unlockedCos := map[string]bool{}
	for _, row := range userCosRows {
		unlockedCos[row.CosmeticID] = true
	}

	cosItems := make([]gen.CosmeticItem, 0, len(allCos))
	for _, c := range allCos {
		cosItems = append(cosItems, gen.CosmeticItem{
			Id:       c.ID,
			Name:     c.Name,
			Slot:     c.Slot,
			Unlocked: unlockedCos[c.ID],
			Equipped: user.EquippedCosmetic.Valid && user.EquippedCosmetic.String == c.ID,
		})
	}

	writeJSON(w, http.StatusOK, gen.MuseumResponse{
		Achievements: achItems,
		Cosmetics:    cosItems,
	})
}

func (h *Handler) EquipCosmetic(w http.ResponseWriter, r *http.Request, cosmeticId string) {
	user, ok := h.requireUser(w, r)
	if !ok {
		return
	}
	var equipVal pgtype.Text
	if cosmeticId != "none" {
		userCosRows, err := h.queries.ListUserCosmetics(r.Context(), user.ID)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "cosmetic lookup failed")
			return
		}
		owned := false
		for _, row := range userCosRows {
			if row.CosmeticID == cosmeticId {
				owned = true
				break
			}
		}
		if !owned {
			writeError(w, http.StatusForbidden, "cosmetic not unlocked")
			return
		}
		equipVal = pgtype.Text{String: cosmeticId, Valid: true}
	}

	updated, err := h.queries.EquipUserCosmetic(r.Context(), db.EquipUserCosmeticParams{
		ID:               user.ID,
		EquippedCosmetic: equipVal,
	})
	if err != nil {
		writeError(w, http.StatusInternalServerError, "equip failed")
		return
	}
	writeJSON(w, http.StatusOK, h.toUserProfile(r.Context(), updated))
}

func (h *Handler) ListFriends(w http.ResponseWriter, r *http.Request) {
	user, ok := h.requireUser(w, r)
	if !ok {
		return
	}
	rows, err := h.queries.ListFriendships(r.Context(), user.ID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "friends query failed")
		return
	}
	friends := []gen.FriendProfile{}
	incoming := []gen.FriendProfile{}
	outgoing := []gen.FriendProfile{}

	for _, f := range rows {
		otherID := f.AddresseeID
		isIncoming := false
		if f.AddresseeID == user.ID {
			otherID = f.RequesterID
			isIncoming = true
		}
		other, err := h.queries.GetUserByID(r.Context(), otherID)
		if err != nil {
			continue
		}
		snap, err := h.usageSvc.BuildStatusSnapshot(r.Context(), h.queries, other)
		mood := gen.MoodLockedIn
		if err == nil {
			mood = snap.Mood
		}
		if f.Status == "accepted" {
			friends = append(friends, social.BuildFriendProfile(other, mood, gen.Accepted))
		} else if isIncoming {
			incoming = append(incoming, social.BuildFriendProfile(other, mood, gen.PendingIncoming))
		} else {
			outgoing = append(outgoing, social.BuildFriendProfile(other, mood, gen.PendingOutgoing))
		}
	}

	writeJSON(w, http.StatusOK, gen.FriendsResponse{
		Friends:         friends,
		PendingIncoming: incoming,
		PendingOutgoing: outgoing,
	})
}

func (h *Handler) AddFriend(w http.ResponseWriter, r *http.Request) {
	user, ok := h.requireUser(w, r)
	if !ok {
		return
	}
	var req gen.AddFriendRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	handle := strings.TrimPrefix(strings.TrimSpace(req.Handle), "@")
	target, err := h.queries.GetUserByHandle(r.Context(), handle)
	if err != nil {
		writeError(w, http.StatusNotFound, "handle not found")
		return
	}
	if target.ID == user.ID {
		writeError(w, http.StatusBadRequest, "cannot friend yourself")
		return
	}
	_, err = h.queries.GetFriendshipBetween(r.Context(), db.GetFriendshipBetweenParams{
		RequesterID: user.ID,
		AddresseeID: target.ID,
	})
	if err == nil {
		writeError(w, http.StatusConflict, "friendship already exists")
		return
	}
	_, err = h.queries.CreateFriendship(r.Context(), db.CreateFriendshipParams{
		RequesterID: user.ID,
		AddresseeID: target.ID,
		Status:      "pending",
	})
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to create request")
		return
	}
	snap, _ := h.usageSvc.BuildStatusSnapshot(r.Context(), h.queries, target)
	writeJSON(w, http.StatusOK, social.BuildFriendProfile(target, snap.Mood, gen.PendingOutgoing))
}

func (h *Handler) AcceptFriend(w http.ResponseWriter, r *http.Request, friendId string) {
	user, ok := h.requireUser(w, r)
	if !ok {
		return
	}
	otherUID, err := social.ParseUUID(friendId)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid friendId")
		return
	}
	pgOther := auth.ToPGUUID(otherUID)
	fs, err := h.queries.GetFriendshipBetween(r.Context(), db.GetFriendshipBetweenParams{
		RequesterID: pgOther,
		AddresseeID: user.ID,
	})
	if err != nil {
		writeError(w, http.StatusNotFound, "friend request not found")
		return
	}
	_, err = h.queries.AcceptFriendship(r.Context(), db.AcceptFriendshipParams{
		ID:          fs.ID,
		AddresseeID: user.ID,
	})
	if err != nil {
		writeError(w, http.StatusBadRequest, "cannot accept request")
		return
	}
	other, err := h.queries.GetUserByID(r.Context(), pgOther)
	if err != nil {
		writeError(w, http.StatusNotFound, "friend not found")
		return
	}
	snap, _ := h.usageSvc.BuildStatusSnapshot(r.Context(), h.queries, other)
	writeJSON(w, http.StatusOK, social.BuildFriendProfile(other, snap.Mood, gen.Accepted))
}

func (h *Handler) GetLeaderboard(w http.ResponseWriter, r *http.Request) {
	user, ok := h.requireUser(w, r)
	if !ok {
		return
	}
	users, err := h.queries.ListLeaderboardUsers(r.Context(), user.ID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "leaderboard query failed")
		return
	}
	h.lb.SeedScores(r.Context(), users)

	entries := make([]gen.LeaderboardEntry, 0, len(users))
	for i, u := range users {
		snap, err := h.usageSvc.BuildStatusSnapshot(r.Context(), h.queries, u)
		mood := gen.MoodLockedIn
		if err == nil {
			mood = snap.Mood
		}
		entries = append(entries, gen.LeaderboardEntry{
			Rank:        i + 1,
			UserId:      auth.FromPGUUID(u.ID).String(),
			Handle:      u.Handle,
			DisplayName: u.DisplayName,
			AuraBalance: int(u.AuraBalance),
			StreakDays:  int(u.StreakDays),
			Mood:        mood,
			IsSelf:      u.ID == user.ID,
		})
	}
	writeJSON(w, http.StatusOK, gen.LeaderboardResponse{
		Period:  "weekly",
		Entries: entries,
	})
}

func (h *Handler) ListEmotes(w http.ResponseWriter, r *http.Request) {
	user, ok := h.requireUser(w, r)
	if !ok {
		return
	}
	rows, err := h.queries.ListRecentEmotes(r.Context(), user.ID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "emotes query failed")
		return
	}
	out := make([]gen.EmoteEvent, 0, len(rows))
	for _, row := range rows {
		out = append(out, gen.EmoteEvent{
			Id:         auth.FromPGUUID(row.ID).String(),
			FromUserId: auth.FromPGUUID(row.FromUserID).String(),
			FromHandle: row.FromHandle,
			ToUserId:   auth.FromPGUUID(row.ToUserID).String(),
			Kind:       gen.EmoteKind(row.Kind),
			CreatedAt:  row.CreatedAt.Time,
		})
	}
	writeJSON(w, http.StatusOK, gen.EmotesResponse{Emotes: out})
}

func (h *Handler) SendEmote(w http.ResponseWriter, r *http.Request) {
	user, ok := h.requireUser(w, r)
	if !ok {
		return
	}
	var req gen.SendEmoteRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	if !req.Kind.Valid() {
		writeError(w, http.StatusBadRequest, "invalid emote kind")
		return
	}
	toUID, err := social.ParseUUID(req.ToUserId)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid toUserId")
		return
	}
	target, err := h.queries.GetUserByID(r.Context(), auth.ToPGUUID(toUID))
	if err != nil {
		writeError(w, http.StatusNotFound, "recipient not found")
		return
	}
	em, err := h.queries.InsertEmote(r.Context(), db.InsertEmoteParams{
		FromUserID: user.ID,
		ToUserID:   target.ID,
		Kind:       string(req.Kind),
	})
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to send emote")
		return
	}
	if target.NotificationsEnabled {
		devs, _ := h.queries.ListDevicesByUser(r.Context(), target.ID)
		line := h.lex.NotificationLine("emote_poke", target.SlangIntensity)
		for _, d := range devs {
			h.notifier.SendPush(r.Context(), d.PushToken, "Spineless", line)
		}
	}
	writeJSON(w, http.StatusOK, gen.EmoteEvent{
		Id:         auth.FromPGUUID(em.ID).String(),
		FromUserId: auth.FromPGUUID(em.FromUserID).String(),
		FromHandle: user.Handle,
		ToUserId:   auth.FromPGUUID(em.ToUserID).String(),
		Kind:       gen.EmoteKind(em.Kind),
		CreatedAt:  em.CreatedAt.Time,
	})
}
