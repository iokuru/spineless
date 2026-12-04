package usage

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/iokuru/spineless/api/internal/api/gen"
	"github.com/iokuru/spineless/api/internal/aura"
	"github.com/iokuru/spineless/api/internal/auth"
	"github.com/iokuru/spineless/api/internal/db"
	"github.com/iokuru/spineless/api/internal/lexicon"
	"github.com/iokuru/spineless/api/internal/status"
)

type LeaderboardUpdater interface {
	UpdateScore(ctx context.Context, userID string, score int)
}

type Service struct {
	pool        *pgxpool.Pool
	queries     *db.Queries
	lex         *lexicon.Lexicon
	thresholds  status.Thresholds
	leaderboard LeaderboardUpdater
}

func NewService(pool *pgxpool.Pool, lex *lexicon.Lexicon, lb LeaderboardUpdater) *Service {
	var q *db.Queries
	if pool != nil {
		q = db.New(pool)
	}
	return &Service{
		pool:        pool,
		queries:     q,
		lex:         lex,
		thresholds:  status.DefaultThresholds(),
		leaderboard: lb,
	}
}

func ValidateEvent(ev gen.UsageEventInput) error {
	if strings.TrimSpace(ev.ClientEventId) == "" {
		return fmt.Errorf("clientEventId is required")
	}
	if strings.TrimSpace(ev.AppOrDomain) == "" {
		return fmt.Errorf("appOrDomain is required")
	}
	if !ev.Source.Valid() {
		return fmt.Errorf("invalid source: %s", ev.Source)
	}
	if ev.DurationSeconds < 1 || ev.DurationSeconds > 86400 {
		return fmt.Errorf("durationSeconds must be between 1 and 86400")
	}
	if ev.ScrollMeters < 0 {
		return fmt.Errorf("scrollMeters cannot be negative")
	}
	if ev.EndedAt.Before(ev.StartedAt) {
		return fmt.Errorf("endedAt cannot precede startedAt")
	}
	return nil
}

func NormalizeAppOrDomain(raw string) string {
	s := strings.ToLower(strings.TrimSpace(raw))
	s = strings.TrimPrefix(s, "www.")
	return s
}

func IsDoomTarget(appOrDomain string, doomApps, doomDomains []string) bool {
	target := NormalizeAppOrDomain(appOrDomain)
	for _, a := range doomApps {
		if NormalizeAppOrDomain(a) == target {
			return true
		}
	}
	for _, d := range doomDomains {
		norm := NormalizeAppOrDomain(d)
		if target == norm || strings.HasSuffix(target, "."+norm) {
			return true
		}
	}
	return false
}

type IngestResult struct {
	Accepted        int
	Duplicates      int
	AuraDelta       int
	NewAchievements []string
	Status          gen.StatusSnapshot
}

func (s *Service) IngestBatch(ctx context.Context, userID uuid.UUID, events []gen.UsageEventInput) (IngestResult, error) {
	if len(events) == 0 || len(events) > 500 {
		return IngestResult{}, fmt.Errorf("events batch must contain 1 to 500 items")
	}
	for i, ev := range events {
		if err := ValidateEvent(ev); err != nil {
			return IngestResult{}, fmt.Errorf("event %d: %w", i, err)
		}
	}

	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return IngestResult{}, fmt.Errorf("begin tx: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	q := s.queries.WithTx(tx)
	pgUID := auth.ToPGUUID(userID)
	user, err := q.GetUserByID(ctx, pgUID)
	if err != nil {
		return IngestResult{}, fmt.Errorf("load user: %w", err)
	}

	loc := status.LoadLocation(user.Timezone)
	res := IngestResult{}
	totalAuraDelta := 0

	for _, ev := range events {
		exists, err := q.UsageEventExists(ctx, db.UsageEventExistsParams{
			UserID:        pgUID,
			ClientEventID: ev.ClientEventId,
		})
		if err != nil {
			return IngestResult{}, fmt.Errorf("check duplicate: %w", err)
		}
		if exists {
			res.Duplicates++
			continue
		}

		var devID pgtype.UUID
		if ev.DeviceId != nil && *ev.DeviceId != "" {
			if parsed, err := uuid.Parse(*ev.DeviceId); err == nil {
				devID = auth.ToPGUUID(parsed)
			}
		}

		normApp := NormalizeAppOrDomain(ev.AppOrDomain)
		_, err = q.InsertUsageEvent(ctx, db.InsertUsageEventParams{
			UserID:          pgUID,
			DeviceID:        devID,
			ClientEventID:   ev.ClientEventId,
			Source:          string(ev.Source),
			AppOrDomain:     normApp,
			StartedAt:       pgtype.Timestamptz{Time: ev.StartedAt.UTC(), Valid: true},
			EndedAt:         pgtype.Timestamptz{Time: ev.EndedAt.UTC(), Valid: true},
			DurationSeconds: int32(ev.DurationSeconds),
			ScrollMeters:    ev.ScrollMeters,
		})
		if err != nil {
			return IngestResult{}, fmt.Errorf("insert usage event: %w", err)
		}
		res.Accepted++

		if !IsDoomTarget(normApp, user.DoomApps, user.DoomDomains) {
			continue
		}

		localDayStr := status.LocalDateString(ev.StartedAt, loc)
		dayDate, _ := time.Parse("2006-01-02", localDayStr)
		pgDate := pgtype.Date{Time: dayDate, Valid: true}

		stat, err := q.GetDailyStat(ctx, db.GetDailyStatParams{UserID: pgUID, StatDate: pgDate})
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			return IngestResult{}, fmt.Errorf("get daily stat: %w", err)
		}

		prevMood := status.Mood(stat.Mood)
		if prevMood == "" {
			prevMood = status.MoodLockedIn
		}

		addMin := (ev.DurationSeconds + 59) / 60
		if addMin < 1 {
			addMin = 1
		}
		lateAdd := status.LateNightMinutes(ev.StartedAt, ev.EndedAt, loc, s.thresholds)

		newDoomMin := int(stat.DoomMinutes) + addMin
		newLongest := int(stat.LongestSessionMinutes)
		if addMin > newLongest {
			newLongest = addMin
		}
		newLate := int(stat.LateNightMinutes) + lateAdd
		newMeters := stat.ScrollMeters + ev.ScrollMeters

		nextMood := status.EvaluateMood(status.Input{
			DoomMinutesToday:      newDoomMin,
			DailyBudgetMinutes:    int(user.DailyBudgetMinutes),
			LongestSessionMinutes: newLongest,
			LateNightActive:       newLate > 0,
		}, s.thresholds)

		td := aura.EvaluateTransition(prevMood, nextMood, lateAdd)
		statAuraDelta := int(stat.AuraDelta) + td.Delta
		if td.Delta != 0 {
			nextBalance := aura.ApplyDelta(int(user.AuraBalance), td.Delta)
			user.AuraBalance = int32(nextBalance)
			totalAuraDelta += td.Delta
			_, err = q.AppendAuraEntry(ctx, db.AppendAuraEntryParams{
				UserID:       pgUID,
				Delta:        int32(td.Delta),
				Reason:       td.Reason,
				BalanceAfter: user.AuraBalance,
			})
			if err != nil {
				return IngestResult{}, fmt.Errorf("append aura ledger: %w", err)
			}
		}

		_, err = q.UpsertDailyStat(ctx, db.UpsertDailyStatParams{
			UserID:                pgUID,
			StatDate:              pgDate,
			DoomMinutes:           int32(newDoomMin),
			ScrollMeters:          newMeters,
			LongestSessionMinutes: int32(newLongest),
			LateNightMinutes:      int32(newLate),
			Mood:                  string(nextMood),
			AuraDelta:             int32(statAuraDelta),
		})
		if err != nil {
			return IngestResult{}, fmt.Errorf("upsert daily stat: %w", err)
		}
	}

	if totalAuraDelta != 0 {
		user, err = q.UpdateUserAuraAndStreak(ctx, db.UpdateUserAuraAndStreakParams{
			ID:          pgUID,
			AuraBalance: user.AuraBalance,
			StreakDays:  user.StreakDays,
		})
		if err != nil {
			return IngestResult{}, fmt.Errorf("update user aura: %w", err)
		}
	}

	newAch, err := s.evaluateAndUnlockAchievements(ctx, q, user)
	if err != nil {
		return IngestResult{}, err
	}
	res.NewAchievements = newAch
	res.AuraDelta = totalAuraDelta

	snap, err := s.BuildStatusSnapshot(ctx, q, user)
	if err != nil {
		return IngestResult{}, err
	}
	res.Status = snap

	if err := tx.Commit(ctx); err != nil {
		return IngestResult{}, fmt.Errorf("commit tx: %w", err)
	}

	if s.leaderboard != nil && totalAuraDelta != 0 {
		s.leaderboard.UpdateScore(ctx, userID.String(), int(user.AuraBalance))
	}

	return res, nil
}

func (s *Service) evaluateAndUnlockAchievements(ctx context.Context, q db.Querier, user db.User) ([]string, error) {
	unlockedRows, err := q.ListUserAchievements(ctx, user.ID)
	if err != nil {
		return nil, fmt.Errorf("list user achievements: %w", err)
	}
	already := make(map[string]bool, len(unlockedRows))
	for _, r := range unlockedRows {
		already[r.AchievementID] = true
	}

	stats, err := q.ListDailyStats(ctx, db.ListDailyStatsParams{
		UserID:   user.ID,
		StatDate: pgtype.Date{Time: time.Now().UTC().AddDate(0, 0, -30), Valid: true},
	})
	if err != nil {
		return nil, fmt.Errorf("list daily stats: %w", err)
	}
	lockedInDays := 0
	cleanNights := 0
	for _, d := range stats {
		if d.Mood == string(status.MoodLockedIn) {
			lockedInDays++
		}
		if d.LateNightMinutes == 0 {
			cleanNights++
		} else {
			cleanNights = 0
		}
	}

	totalMeters, err := q.GetTotalScrollMeters(ctx, user.ID)
	if err != nil {
		return nil, fmt.Errorf("get total scroll meters: %w", err)
	}
	receipts, err := q.ListReceipts(ctx, user.ID)
	if err != nil {
		return nil, fmt.Errorf("list receipts: %w", err)
	}

	newly := aura.EvaluateAchievements(aura.AchievementInput{
		LockedInDays:           lockedInDays,
		StreakDays:             int(user.StreakDays),
		ConsecutiveCleanNights: cleanNights,
		TotalScrollMeters:      totalMeters,
		ReceiptsCount:          len(receipts),
		AlreadyUnlocked:        already,
	})

	for _, id := range newly {
		_, _ = q.UnlockAchievement(ctx, db.UnlockAchievementParams{
			UserID:        user.ID,
			AchievementID: id,
		})
		if cos := aura.RewardCosmeticForAchievement(id); cos != "" {
			_ = q.UnlockCosmetic(ctx, db.UnlockCosmeticParams{
				UserID:     user.ID,
				CosmeticID: cos,
			})
		}
	}
	return newly, nil
}

func (s *Service) BuildStatusSnapshot(ctx context.Context, q db.Querier, user db.User) (gen.StatusSnapshot, error) {
	loc := status.LoadLocation(user.Timezone)
	nowLocal := time.Now().In(loc)
	dayStr := nowLocal.Format("2006-01-02")
	dayDate, _ := time.Parse("2006-01-02", dayStr)

	stat, err := q.GetDailyStat(ctx, db.GetDailyStatParams{
		UserID:   user.ID,
		StatDate: pgtype.Date{Time: dayDate, Valid: true},
	})
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return gen.StatusSnapshot{}, fmt.Errorf("get today stat: %w", err)
	}

	mood := status.EvaluateMood(status.Input{
		DoomMinutesToday:      int(stat.DoomMinutes),
		DailyBudgetMinutes:    int(user.DailyBudgetMinutes),
		LongestSessionMinutes: int(stat.LongestSessionMinutes),
		LateNightActive:       stat.LateNightMinutes > 0,
	}, s.thresholds)

	var eqCosmetic *string
	if user.EquippedCosmetic.Valid {
		v := user.EquippedCosmetic.String
		eqCosmetic = &v
	}

	return gen.StatusSnapshot{
		Mood:                  gen.Mood(mood),
		Label:                 s.lex.StatusLabel(string(mood), user.SlangIntensity),
		Tagline:               s.lex.StatusTagline(string(mood), user.SlangIntensity),
		PlainEnglish:          s.lex.PlainEnglishStatus(string(mood)),
		DoomMinutesToday:      int(stat.DoomMinutes),
		ScrollMetersToday:     stat.ScrollMeters,
		DailyBudgetMinutes:    int(user.DailyBudgetMinutes),
		LongestSessionMinutes: int(stat.LongestSessionMinutes),
		LateNightActive:       stat.LateNightMinutes > 0,
		AuraBalance:           int(user.AuraBalance),
		AuraMax:               aura.MaxAuraBar,
		StreakDays:            int(user.StreakDays),
		TimeOfDay:             gen.TimeOfDay(status.ComputeTimeOfDay(nowLocal)),
		OwlVisible:            status.IsOwlWindow(nowLocal, s.thresholds) || stat.LateNightMinutes > 0,
		EquippedCosmetic:      eqCosmetic,
		UpdatedAt:             time.Now().UTC(),
	}, nil
}
