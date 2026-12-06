package chat

import (
	"testing"

	"github.com/iokuru/spineless/api/internal/api/gen"
	"github.com/iokuru/spineless/api/internal/db"
	"github.com/iokuru/spineless/api/internal/lexicon"
)

func TestEnforceSlangLimit(t *testing.T) {
	lex, err := lexicon.Load("")
	if err != nil {
		t.Fatalf("load lexicon: %v", err)
	}
	over := "You are locked in, cooked, delulu, no cap, sigma, npc today."
	trimmed := EnforceSlangLimit(over, lex, 3)
	if count := lex.CountSlangTerms(trimmed); count > 3 {
		t.Fatalf("expected at most 3 slang terms, got %d in %q", count, trimmed)
	}
}

func TestBuildSystemPrompt(t *testing.T) {
	lex, err := lexicon.Load("")
	if err != nil {
		t.Fatalf("load lexicon: %v", err)
	}
	prompt := BuildSystemPrompt(
		db.User{SlangIntensity: "cooked"},
		gen.StatusSnapshot{
			Mood:               gen.MoodCooked,
			DoomMinutesToday:   140,
			DailyBudgetMinutes: 60,
			ScrollMetersToday:  310,
			StreakDays:         0,
			AuraBalance:        420,
		},
		lex,
	)
	if prompt == "" {
		t.Fatal("expected non-empty prompt")
	}
}

func TestScriptedReplyVariesByTopic(t *testing.T) {
	lex, err := lexicon.Load("")
	if err != nil {
		t.Fatalf("load lexicon: %v", err)
	}
	svc := NewService(nil, lex, "")
	user := db.User{SlangIntensity: "normal"}
	snap := gen.StatusSnapshot{
		Mood:               gen.MoodLockedIn,
		DoomMinutesToday:   35,
		DailyBudgetMinutes: 60,
		ScrollMetersToday:  64,
		StreakDays:         2,
		AuraBalance:        680,
	}

	habitReply := svc.scriptedReply(user, snap, "How do I stop doomscrolling and phone addiction?")
	sleepReply := svc.scriptedReply(user, snap, "Tips for late-night sleep habits")
	statusReply := svc.scriptedReply(user, snap, "How am I looking today?")

	if habitReply == sleepReply || sleepReply == statusReply || habitReply == statusReply {
		t.Fatalf("expected distinct replies per topic, got %q / %q / %q", habitReply, sleepReply, statusReply)
	}
}
