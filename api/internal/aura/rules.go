package aura

import (
	"github.com/iokuru/spineless/api/internal/status"
)

const MaxAuraBar = 1000

func ApplyDelta(balance int, delta int) int {
	next := balance + delta
	if next < 0 {
		return 0
	}
	return next
}

func moodSeverity(m status.Mood) int {
	switch m {
	case status.MoodLockedIn:
		return 0
	case status.MoodMid:
		return 1
	case status.MoodCooked:
		return 2
	case status.MoodTerminallyOnline:
		return 3
	default:
		return 0
	}
}

type TransitionDelta struct {
	Delta  int
	Reason string
}

func EvaluateTransition(prevMood, nextMood status.Mood, lateNightAdded int) TransitionDelta {
	if lateNightAdded > 0 {
		return TransitionDelta{Delta: -35, Reason: "late_night_scroll"}
	}
	if moodSeverity(nextMood) > moodSeverity(prevMood) {
		switch nextMood {
		case status.MoodMid:
			return TransitionDelta{Delta: -15, Reason: "budget_exceeded"}
		case status.MoodCooked:
			return TransitionDelta{Delta: -25, Reason: "mood_cooked"}
		case status.MoodTerminallyOnline:
			return TransitionDelta{Delta: -40, Reason: "mood_terminally_online"}
		}
	}
	return TransitionDelta{}
}

func DailyLockInReward(streakDays int) int {
	bonus := streakDays
	if bonus > 10 {
		bonus = 10
	}
	if bonus < 0 {
		bonus = 0
	}
	return 50 + bonus*10
}

func DashboardCheckPenalty(checksInWindow int) int {
	if checksInWindow >= 3 {
		return -5
	}
	return 0
}

type AchievementInput struct {
	LockedInDays           int
	StreakDays             int
	ConsecutiveCleanNights int
	TotalScrollMeters      float64
	ReceiptsCount          int
	AlreadyUnlocked        map[string]bool
}

func RewardCosmeticForAchievement(achievementID string) string {
	switch achievementID {
	case "first_touch_grass":
		return "cowboy_hat"
	case "streak_three":
		return "earbuds"
	case "streak_seven":
		return "flower_crown"
	case "night_owl_survivor":
		return "tumbler_pot"
	default:
		return ""
	}
}

func EvaluateAchievements(in AchievementInput) []string {
	checks := []struct {
		id  string
		met bool
	}{
		{"first_touch_grass", in.LockedInDays >= 1},
		{"streak_three", in.StreakDays >= 3},
		{"streak_seven", in.StreakDays >= 7},
		{"night_owl_survivor", in.ConsecutiveCleanNights >= 7},
		{"kilometer_club", in.TotalScrollMeters >= 1000},
		{"receipt_collector", in.ReceiptsCount >= 1},
	}

	var unlocked []string
	for _, c := range checks {
		if c.met && !in.AlreadyUnlocked[c.id] {
			unlocked = append(unlocked, c.id)
		}
	}
	return unlocked
}
