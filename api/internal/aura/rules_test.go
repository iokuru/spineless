package aura

import (
	"testing"

	"github.com/iokuru/spineless/api/internal/status"
)

func TestApplyDeltaClampsAtZero(t *testing.T) {
	if got := ApplyDelta(20, -50); got != 0 {
		t.Fatalf("expected 0 floor, got %d", got)
	}
	if got := ApplyDelta(500, 60); got != 560 {
		t.Fatalf("expected 560, got %d", got)
	}
}

func TestEvaluateTransition(t *testing.T) {
	late := EvaluateTransition(status.MoodLockedIn, status.MoodTerminallyOnline, 5)
	if late.Delta != -35 || late.Reason != "late_night_scroll" {
		t.Fatalf("unexpected late night delta: %+v", late)
	}

	mid := EvaluateTransition(status.MoodLockedIn, status.MoodMid, 0)
	if mid.Delta != -15 {
		t.Fatalf("expected -15 for mid transition, got %d", mid.Delta)
	}

	same := EvaluateTransition(status.MoodCooked, status.MoodCooked, 0)
	if same.Delta != 0 {
		t.Fatalf("expected 0 when mood unchanged, got %d", same.Delta)
	}
}

func TestDailyLockInRewardAndCheckPenalty(t *testing.T) {
	if got := DailyLockInReward(0); got != 50 {
		t.Fatalf("expected 50, got %d", got)
	}
	if got := DailyLockInReward(15); got != 150 {
		t.Fatalf("expected capped 150, got %d", got)
	}
	if got := DashboardCheckPenalty(2); got != 0 {
		t.Fatalf("expected 0 below threshold, got %d", got)
	}
	if got := DashboardCheckPenalty(3); got != -5 {
		t.Fatalf("expected -5 at threshold, got %d", got)
	}
}

func TestEvaluateAchievements(t *testing.T) {
	unlocked := EvaluateAchievements(AchievementInput{
		LockedInDays:           1,
		StreakDays:             3,
		ConsecutiveCleanNights: 7,
		TotalScrollMeters:      1000,
		ReceiptsCount:          1,
		AlreadyUnlocked:        map[string]bool{"first_touch_grass": true},
	})
	if len(unlocked) != 4 {
		t.Fatalf("expected 4 new achievements, got %v", unlocked)
	}
	if RewardCosmeticForAchievement("streak_three") != "earbuds" {
		t.Fatal("expected earbuds reward for streak_three")
	}
}
