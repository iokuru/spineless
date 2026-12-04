package receipts

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"
	"google.golang.org/genai"

	"github.com/iokuru/spineless/api/internal/api/gen"
	"github.com/iokuru/spineless/api/internal/auth"
	"github.com/iokuru/spineless/api/internal/db"
	"github.com/iokuru/spineless/api/internal/lexicon"
	"github.com/iokuru/spineless/api/internal/status"
)

type Service struct {
	queries    *db.Queries
	lex        *lexicon.Lexicon
	geminiKey  string
	thresholds status.Thresholds
}

func NewService(queries *db.Queries, lex *lexicon.Lexicon, geminiKey string) *Service {
	return &Service{
		queries:    queries,
		lex:        lex,
		geminiKey:  geminiKey,
		thresholds: status.DefaultThresholds(),
	}
}

func (s *Service) GenerateForUser(ctx context.Context, userID uuid.UUID) (gen.Receipt, error) {
	pgUID := auth.ToPGUUID(userID)
	user, err := s.queries.GetUserByID(ctx, pgUID)
	if err != nil {
		return gen.Receipt{}, fmt.Errorf("load user: %w", err)
	}

	loc := status.LoadLocation(user.Timezone)
	nowLocal := time.Now().In(loc)
	today := time.Date(nowLocal.Year(), nowLocal.Month(), nowLocal.Day(), 0, 0, 0, 0, loc)
	weekStart := today.AddDate(0, 0, -6)
	weekEnd := today

	stats, err := s.queries.ListDailyStats(ctx, db.ListDailyStatsParams{
		UserID:   pgUID,
		StatDate: pgtype.Date{Time: weekStart, Valid: true},
	})
	if err != nil {
		return gen.Receipt{}, fmt.Errorf("list daily stats: %w", err)
	}

	totalDoom := 0
	totalMeters := 0.0
	auraNet := 0
	for _, st := range stats {
		totalDoom += int(st.DoomMinutes)
		totalMeters += st.ScrollMeters
		auraNet += int(st.AuraDelta)
	}

	events, err := s.queries.ListUsageEventsBetween(ctx, db.ListUsageEventsBetweenParams{
		UserID:    pgUID,
		StartedAt: pgtype.Timestamptz{Time: weekStart.UTC(), Valid: true},
		StartedAt_2: pgtype.Timestamptz{
			Time:  weekEnd.AddDate(0, 0, 1).UTC(),
			Valid: true,
		},
	})
	if err != nil {
		return gen.Receipt{}, fmt.Errorf("list week events: %w", err)
	}

	appSeconds := map[string]int{}
	hourSeconds := map[int]int{}
	for _, ev := range events {
		appSeconds[ev.AppOrDomain] += int(ev.DurationSeconds)
		h := ev.StartedAt.Time.In(loc).Hour()
		hourSeconds[h] += int(ev.DurationSeconds)
	}

	topOffender := "none"
	topSec := 0
	for app, sec := range appSeconds {
		if sec > topSec {
			topSec = sec
			topOffender = app
		}
	}

	peakHour := 22
	peakSec := 0
	for h, sec := range hourSeconds {
		if sec > peakSec {
			peakSec = sec
			peakHour = h
		}
	}

	avgDaily := totalDoom / 7
	weeklyMood := status.EvaluateMood(status.Input{
		DoomMinutesToday:      avgDaily,
		DailyBudgetMinutes:    int(user.DailyBudgetMinutes),
		LongestSessionMinutes: 0,
		LateNightActive:       false,
	}, s.thresholds)

	verdict := s.lex.ReceiptVerdict(string(weeklyMood), user.SlangIntensity)
	roasts := s.buildRoastLines(ctx, totalDoom, totalMeters, topOffender, peakHour, user.SlangIntensity)

	saved, err := s.queries.UpsertReceipt(ctx, db.UpsertReceiptParams{
		UserID:            pgUID,
		WeekStart:         pgtype.Date{Time: weekStart, Valid: true},
		WeekEnd:           pgtype.Date{Time: weekEnd, Valid: true},
		TotalDoomMinutes:  int32(totalDoom),
		TotalScrollMeters: totalMeters,
		TopOffender:       topOffender,
		PeakHour:          int32(peakHour),
		AuraNet:           int32(auraNet),
		Verdict:           verdict,
		RoastLines:        roasts,
	})
	if err != nil {
		return gen.Receipt{}, fmt.Errorf("upsert receipt: %w", err)
	}

	_, _ = s.queries.UnlockAchievement(ctx, db.UnlockAchievementParams{
		UserID:        pgUID,
		AchievementID: "receipt_collector",
	})

	return ToAPIReceipt(saved), nil
}

func (s *Service) buildRoastLines(
	ctx context.Context,
	totalMin int,
	totalMeters float64,
	topOffender string,
	peakHour int,
	intensity string,
) []string {
	fallback := []string{
		fmt.Sprintf("%d minutes burned across tracked doom apps.", totalMin),
		fmt.Sprintf("%.0f meters scrolled by one thumb.", totalMeters),
		fmt.Sprintf("%s led the charge around %02d:00.", topOffender, peakHour),
	}

	if s.geminiKey == "" {
		return fallback
	}

	client, err := genai.NewClient(ctx, &genai.ClientConfig{
		APIKey:  s.geminiKey,
		Backend: genai.BackendGeminiAPI,
	})
	if err != nil {
		return fallback
	}

	prompt := fmt.Sprintf(
		"Write exactly 3 short one-line thermal receipt roast lines for a weekly screen time summary. "+
			"Stats: %d minutes, %.0f meters scrolled, top offender %s, peak hour %02d:00, slang intensity %s. "+
			"Return 3 plain lines separated by newlines with no numbering or bullets.",
		totalMin, totalMeters, topOffender, peakHour, intensity,
	)
	resp, err := client.Models.GenerateContent(ctx, "gemini-2.5-flash", []*genai.Content{
		{Role: "user", Parts: []*genai.Part{{Text: prompt}}},
	}, nil)
	if err != nil || resp == nil {
		return fallback
	}

	lines := []string{}
	for _, line := range strings.Split(resp.Text(), "\n") {
		clean := strings.TrimSpace(line)
		if clean != "" {
			lines = append(lines, clean)
		}
	}
	if len(lines) < 3 {
		return fallback
	}
	return lines[:3]
}

func ToAPIReceipt(r db.Receipt) gen.Receipt {
	created := time.Now().UTC()
	if r.CreatedAt.Valid {
		created = r.CreatedAt.Time
	}
	return gen.Receipt{
		Id:                auth.FromPGUUID(r.ID).String(),
		WeekStart:         r.WeekStart.Time.Format("2006-01-02"),
		WeekEnd:           r.WeekEnd.Time.Format("2006-01-02"),
		TotalDoomMinutes:  int(r.TotalDoomMinutes),
		TotalScrollMeters: r.TotalScrollMeters,
		TopOffender:       r.TopOffender,
		PeakHour:          int(r.PeakHour),
		AuraNet:           int(r.AuraNet),
		Verdict:           r.Verdict,
		RoastLines:        r.RoastLines,
		CreatedAt:         created,
	}
}
