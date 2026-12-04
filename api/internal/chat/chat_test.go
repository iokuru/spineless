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
