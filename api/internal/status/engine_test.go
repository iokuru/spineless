package status

import (
	"testing"
	"time"
)

func TestEvaluateMoodBoundaries(t *testing.T) {
	cfg := DefaultThresholds()

	cases := []struct {
		name string
		in   Input
		want Mood
	}{
		{
			name: "zero usage is locked in",
			in:   Input{DoomMinutesToday: 0, DailyBudgetMinutes: 60, LongestSessionMinutes: 0},
			want: MoodLockedIn,
		},
		{
			name: "exactly at budget is locked in",
			in:   Input{DoomMinutesToday: 60, DailyBudgetMinutes: 60, LongestSessionMinutes: 29},
			want: MoodLockedIn,
		},
		{
			name: "one minute over budget is mid",
			in:   Input{DoomMinutesToday: 61, DailyBudgetMinutes: 60, LongestSessionMinutes: 20},
			want: MoodMid,
		},
		{
			name: "thirty minute single session triggers mid under budget",
			in:   Input{DoomMinutesToday: 30, DailyBudgetMinutes: 60, LongestSessionMinutes: 30},
			want: MoodMid,
		},
		{
			name: "119 minutes stays mid",
			in:   Input{DoomMinutesToday: 119, DailyBudgetMinutes: 60, LongestSessionMinutes: 25},
			want: MoodMid,
		},
		{
			name: "120 minutes becomes cooked",
			in:   Input{DoomMinutesToday: 120, DailyBudgetMinutes: 60, LongestSessionMinutes: 25},
			want: MoodCooked,
		},
		{
			name: "239 minutes stays cooked",
			in:   Input{DoomMinutesToday: 239, DailyBudgetMinutes: 60, LongestSessionMinutes: 40},
			want: MoodCooked,
		},
		{
			name: "240 minutes becomes terminally online",
			in:   Input{DoomMinutesToday: 240, DailyBudgetMinutes: 60, LongestSessionMinutes: 15},
			want: MoodTerminallyOnline,
		},
		{
			name: "late night scroll forces terminally online even with 5 minutes",
			in:   Input{DoomMinutesToday: 5, DailyBudgetMinutes: 60, LongestSessionMinutes: 5, LateNightActive: true},
			want: MoodTerminallyOnline,
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got := EvaluateMood(tc.in, cfg)
			if got != tc.want {
				t.Fatalf("got %s, want %s", got, tc.want)
			}
		})
	}
}

func TestLateNightMinutesTimezoneEdges(t *testing.T) {
	cfg := DefaultThresholds()
	ny, err := time.LoadLocation("America/New_York")
	if err != nil {
		t.Fatalf("load timezone: %v", err)
	}

	// 01:50 to 02:10 NY time -> 10 minutes inside 02:00..05:00
	start := time.Date(2026, 6, 1, 1, 50, 0, 0, ny)
	end := time.Date(2026, 6, 1, 2, 10, 0, 0, ny)
	if got := LateNightMinutes(start.UTC(), end.UTC(), ny, cfg); got != 10 {
		t.Fatalf("expected 10 late night minutes, got %d", got)
	}

	// 04:55 to 05:15 NY time -> 5 minutes inside 02:00..05:00
	start2 := time.Date(2026, 6, 1, 4, 55, 0, 0, ny)
	end2 := time.Date(2026, 6, 1, 5, 15, 0, 0, ny)
	if got := LateNightMinutes(start2.UTC(), end2.UTC(), ny, cfg); got != 5 {
		t.Fatalf("expected 5 late night minutes, got %d", got)
	}

	// 05:00 to 06:00 NY time -> 0 late night minutes
	start3 := time.Date(2026, 6, 1, 5, 0, 0, 0, ny)
	end3 := time.Date(2026, 6, 1, 6, 0, 0, 0, ny)
	if got := LateNightMinutes(start3.UTC(), end3.UTC(), ny, cfg); got != 0 {
		t.Fatalf("expected 0 late night minutes, got %d", got)
	}
}

func TestComputeTimeOfDayAndOwl(t *testing.T) {
	cfg := DefaultThresholds()
	if got := ComputeTimeOfDay(time.Date(2026, 6, 1, 8, 0, 0, 0, time.UTC)); got != TimeMorning {
		t.Fatalf("expected morning, got %s", got)
	}
	if got := ComputeTimeOfDay(time.Date(2026, 6, 1, 14, 0, 0, 0, time.UTC)); got != TimeDay {
		t.Fatalf("expected day, got %s", got)
	}
	if got := ComputeTimeOfDay(time.Date(2026, 6, 1, 19, 0, 0, 0, time.UTC)); got != TimeDusk {
		t.Fatalf("expected dusk, got %s", got)
	}
	if got := ComputeTimeOfDay(time.Date(2026, 6, 1, 3, 0, 0, 0, time.UTC)); got != TimeNight {
		t.Fatalf("expected night, got %s", got)
	}
	if !IsOwlWindow(time.Date(2026, 6, 1, 2, 0, 0, 0, time.UTC), cfg) {
		t.Fatal("expected 02:00 to be in owl window")
	}
	if IsOwlWindow(time.Date(2026, 6, 1, 5, 0, 0, 0, time.UTC), cfg) {
		t.Fatal("expected 05:00 to be outside owl window")
	}
}
