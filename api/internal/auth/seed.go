package auth

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/iokuru/spineless/api/internal/db"
	"github.com/iokuru/spineless/api/internal/status"
)

func ToPGUUID(id uuid.UUID) pgtype.UUID {
	return pgtype.UUID{Bytes: id, Valid: true}
}

func FromPGUUID(id pgtype.UUID) uuid.UUID {
	return uuid.UUID(id.Bytes)
}

func EnsureDemoSeeded(ctx context.Context, q db.Querier) (db.User, error) {
	existing, err := q.GetDemoUser(ctx)
	if err == nil {
		return existing, nil
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		return db.User{}, fmt.Errorf("check demo user: %w", err)
	}

	demo, err := q.CreateUser(ctx, db.CreateUserParams{
		GoogleSub:   pgtype.Text{Valid: false},
		Email:       "demo@spineless.app",
		Handle:      "cactus_enjoyer",
		DisplayName: "Alex",
		IsDemo:      true,
		AuraBalance: 680,
	})
	if err != nil {
		return db.User{}, fmt.Errorf("create demo user: %w", err)
	}

	onboard := true
	budget := int32(60)
	tz := "Asia/Kolkata"
	demo, err = q.UpdateUserProfile(ctx, db.UpdateUserProfileParams{
		ID:                 demo.ID,
		DailyBudgetMinutes: pgtype.Int4{Int32: budget, Valid: true},
		Timezone:           pgtype.Text{String: tz, Valid: true},
		OnboardingComplete: pgtype.Bool{Bool: onboard, Valid: true},
	})
	if err != nil {
		return db.User{}, err
	}

	demo, err = q.UpdateUserAuraAndStreak(ctx, db.UpdateUserAuraAndStreakParams{
		ID:          demo.ID,
		AuraBalance: 680,
		StreakDays:  2,
	})
	if err != nil {
		return db.User{}, err
	}

	demo, err = q.EquipUserCosmetic(ctx, db.EquipUserCosmeticParams{
		ID:               demo.ID,
		EquippedCosmetic: pgtype.Text{String: "santa_hat", Valid: true},
	})
	if err != nil {
		return db.User{}, err
	}

	_ = q.UnlockCosmetic(ctx, db.UnlockCosmeticParams{UserID: demo.ID, CosmeticID: "cowboy_hat"})
	_ = q.UnlockCosmetic(ctx, db.UnlockCosmeticParams{UserID: demo.ID, CosmeticID: "santa_hat"})
	_ = q.UnlockCosmetic(ctx, db.UnlockCosmeticParams{UserID: demo.ID, CosmeticID: "rain_umbrella"})
	_ = q.UnlockCosmetic(ctx, db.UnlockCosmeticParams{UserID: demo.ID, CosmeticID: "sun_hat"})
	_ = q.UnlockCosmetic(ctx, db.UnlockCosmeticParams{UserID: demo.ID, CosmeticID: "knit_beanie"})
	_ = q.UnlockCosmetic(ctx, db.UnlockCosmeticParams{UserID: demo.ID, CosmeticID: "party_crown"})
	_, _ = q.UnlockAchievement(ctx, db.UnlockAchievementParams{UserID: demo.ID, AchievementID: "first_touch_grass"})
	_, _ = q.UnlockAchievement(ctx, db.UnlockAchievementParams{UserID: demo.ID, AchievementID: "receipt_collector"})

	nowLocal := time.Now().In(status.LoadLocation(tz))
	today := time.Date(nowLocal.Year(), nowLocal.Month(), nowLocal.Day(), 0, 0, 0, 0, time.UTC)

	seedDays := []struct {
		offsetDays int
		doomMin    int32
		meters     float64
		longest    int32
		lateMin    int32
		mood       string
		auraDelta  int32
		app        string
	}{
		{-6, 145, 290.5, 42, 0, "cooked", -25, "instagram.com"},
		{-5, 88, 175.0, 31, 0, "mid", -15, "youtube.com"},
		{-4, 42, 84.0, 18, 0, "locked_in", 50, "reddit.com"},
		{-3, 210, 412.2, 55, 22, "terminally_online", -35, "instagram.com"},
		{-2, 48, 92.4, 21, 0, "locked_in", 60, "discord.com"},
		{-1, 39, 76.8, 17, 0, "locked_in", 70, "youtube.com"},
		{0, 35, 64.0, 15, 0, "locked_in", 0, "instagram.com"},
	}

	for i, d := range seedDays {
		dayDate := today.AddDate(0, 0, d.offsetDays)
		_, _ = q.UpsertDailyStat(ctx, db.UpsertDailyStatParams{
			UserID:                demo.ID,
			StatDate:              pgtype.Date{Time: dayDate, Valid: true},
			DoomMinutes:           d.doomMin,
			ScrollMeters:          d.meters,
			LongestSessionMinutes: d.longest,
			LateNightMinutes:      d.lateMin,
			Mood:                  d.mood,
			AuraDelta:             d.auraDelta,
		})
		start := dayDate.Add(14 * time.Hour)
		end := start.Add(time.Duration(d.doomMin) * time.Minute)
		_, _ = q.InsertUsageEvent(ctx, db.InsertUsageEventParams{
			UserID:          demo.ID,
			DeviceID:        pgtype.UUID{Valid: false},
			ClientEventID:   fmt.Sprintf("seed-event-%d", i),
			Source:          "extension",
			AppOrDomain:     d.app,
			StartedAt:       pgtype.Timestamptz{Time: start, Valid: true},
			EndedAt:         pgtype.Timestamptz{Time: end, Valid: true},
			DurationSeconds: d.doomMin * 60,
			ScrollMeters:    d.meters,
		})
	}

	ledgerRows := []struct {
		delta   int32
		reason  string
		balance int32
	}{
		{50, "locked_in_day", 620},
		{-35, "late_night_scroll", 585},
		{60, "locked_in_streak", 645},
		{70, "locked_in_streak", 715},
		{-35, "late_night_scroll", 680},
	}
	for _, row := range ledgerRows {
		_, _ = q.AppendAuraEntry(ctx, db.AppendAuraEntryParams{
			UserID:       demo.ID,
			Delta:        row.delta,
			Reason:       row.reason,
			BalanceAfter: row.balance,
		})
	}

	weekStart := today.AddDate(0, 0, -7)
	weekEnd := today.AddDate(0, 0, -1)
	_, _ = q.UpsertReceipt(ctx, db.UpsertReceiptParams{
		UserID:            demo.ID,
		WeekStart:         pgtype.Date{Time: weekStart, Valid: true},
		WeekEnd:           pgtype.Date{Time: weekEnd, Valid: true},
		TotalDoomMinutes:  607,
		TotalScrollMeters: 1194.9,
		TopOffender:       "instagram.com",
		PeakHour:          23,
		AuraNet:           105,
		Verdict:           "MID WEEK. THUMB WORKED OVERTIME.",
		RoastLines: []string{
			"607 minutes spent scrolling vertical feeds.",
			"1,195 meters covered without leaving the couch.",
			"instagram.com led the damage at peak hour 23:00.",
		},
	})

	_, _ = q.InsertChatMessage(ctx, db.InsertChatMessageParams{
		UserID:       demo.ID,
		Role:         "user",
		Content:      "How am I looking today?",
		PlainEnglish: pgtype.Text{Valid: false},
	})
	_, _ = q.InsertChatMessage(ctx, db.InsertChatMessageParams{
		UserID:       demo.ID,
		Role:         "cactus",
		Content:      "Locked in at 35m today. Sunglasses stay on if you dodge the 2 AM feed.",
		PlainEnglish: pgtype.Text{String: "You stayed under budget at 35 minutes today. Keep avoiding late-night scrolling.", Valid: true},
	})

	friends := []struct {
		handle   string
		name     string
		aura     int32
		streak   int32
		cosmetic string
		status   string
		mood     string
		doomMin  int32
	}{
		{"locked_in_maya", "Maya", 920, 6, "flower_crown", "accepted", "locked_in", 22},
		{"desert_zen", "Sam", 780, 4, "earbuds", "accepted", "locked_in", 41},
		{"scroll_gremlin", "Jordan", 310, 0, "", "pending", "cooked", 158},
	}

	for _, f := range friends {
		u, err := q.CreateUser(ctx, db.CreateUserParams{
			GoogleSub:   pgtype.Text{Valid: false},
			Email:       f.handle + "@spineless.app",
			Handle:      f.handle,
			DisplayName: f.name,
			IsDemo:      false,
			AuraBalance: f.aura,
		})
		if err != nil {
			continue
		}
		_, _ = q.UpdateUserAuraAndStreak(ctx, db.UpdateUserAuraAndStreakParams{
			ID:          u.ID,
			AuraBalance: f.aura,
			StreakDays:  f.streak,
		})
		if f.cosmetic != "" {
			_, _ = q.EquipUserCosmetic(ctx, db.EquipUserCosmeticParams{
				ID:               u.ID,
				EquippedCosmetic: pgtype.Text{String: f.cosmetic, Valid: true},
			})
		}
		_, _ = q.UpsertDailyStat(ctx, db.UpsertDailyStatParams{
			UserID:                u.ID,
			StatDate:              pgtype.Date{Time: today, Valid: true},
			DoomMinutes:           f.doomMin,
			ScrollMeters:          float64(f.doomMin) * 2.1,
			LongestSessionMinutes: 20,
			LateNightMinutes:      0,
			Mood:                  f.mood,
			AuraDelta:             0,
		})
		if f.status == "accepted" {
			_, _ = q.CreateFriendship(ctx, db.CreateFriendshipParams{
				RequesterID: demo.ID,
				AddresseeID: u.ID,
				Status:      "accepted",
			})
			_, _ = q.InsertEmote(ctx, db.InsertEmoteParams{
				FromUserID: u.ID,
				ToUserID:   demo.ID,
				Kind:       "water",
			})
		} else {
			_, _ = q.CreateFriendship(ctx, db.CreateFriendshipParams{
				RequesterID: u.ID,
				AddresseeID: demo.ID,
				Status:      "pending",
			})
		}
	}

	return demo, nil
}
