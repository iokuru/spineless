package usage

import (
	"testing"
	"time"

	"github.com/iokuru/spineless/api/internal/api/gen"
)

func TestValidateEvent(t *testing.T) {
	now := time.Now().UTC()
	valid := gen.UsageEventInput{
		ClientEventId:   "evt-1",
		Source:          gen.Extension,
		AppOrDomain:     "tiktok.com",
		StartedAt:       now.Add(-5 * time.Minute),
		EndedAt:         now,
		DurationSeconds: 300,
		ScrollMeters:    42.5,
	}
	if err := ValidateEvent(valid); err != nil {
		t.Fatalf("expected valid event, got %v", err)
	}

	badDuration := valid
	badDuration.DurationSeconds = 0
	if err := ValidateEvent(badDuration); err == nil {
		t.Fatal("expected error for zero duration")
	}

	badMeters := valid
	badMeters.ScrollMeters = -1
	if err := ValidateEvent(badMeters); err == nil {
		t.Fatal("expected error for negative meters")
	}

	badTime := valid
	badTime.EndedAt = valid.StartedAt.Add(-time.Second)
	if err := ValidateEvent(badTime); err == nil {
		t.Fatal("expected error for endedAt before startedAt")
	}

	badSource := valid
	badSource.Source = "unknown"
	if err := ValidateEvent(badSource); err == nil {
		t.Fatal("expected error for invalid source")
	}
}

func TestIsDoomTarget(t *testing.T) {
	apps := []string{"com.zhiliaoapp.musically", "com.instagram.android"}
	domains := []string{"tiktok.com", "youtube.com"}

	if !IsDoomTarget("www.tiktok.com", apps, domains) {
		t.Fatal("expected www.tiktok.com to match tiktok.com")
	}
	if !IsDoomTarget("m.youtube.com", apps, domains) {
		t.Fatal("expected subdomain m.youtube.com to match youtube.com")
	}
	if !IsDoomTarget("com.instagram.android", apps, domains) {
		t.Fatal("expected instagram package to match")
	}
	if IsDoomTarget("docs.google.com", apps, domains) {
		t.Fatal("did not expect docs.google.com to match doom domains")
	}
}
