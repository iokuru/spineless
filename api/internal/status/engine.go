package status

import (
	"time"
)

type Mood string

const (
	MoodLockedIn         Mood = "locked_in"
	MoodMid              Mood = "mid"
	MoodCooked           Mood = "cooked"
	MoodTerminallyOnline Mood = "terminally_online"
)

type TimeOfDay string

const (
	TimeMorning TimeOfDay = "morning"
	TimeDay     TimeOfDay = "day"
	TimeDusk    TimeOfDay = "dusk"
	TimeNight   TimeOfDay = "night"
)

type Thresholds struct {
	MidSessionMinutes       int
	CookedMinutes           int
	TerminallyOnlineMinutes int
	LateNightStartHour      int
	LateNightEndHour        int
}

func DefaultThresholds() Thresholds {
	return Thresholds{
		MidSessionMinutes:       30,
		CookedMinutes:           120,
		TerminallyOnlineMinutes: 240,
		LateNightStartHour:      2,
		LateNightEndHour:        5,
	}
}

type Input struct {
	DoomMinutesToday      int
	DailyBudgetMinutes    int
	LongestSessionMinutes int
	LateNightActive       bool
}

func EvaluateMood(in Input, cfg Thresholds) Mood {
	if in.DoomMinutesToday >= cfg.TerminallyOnlineMinutes || in.LateNightActive {
		return MoodTerminallyOnline
	}
	if in.DoomMinutesToday >= cfg.CookedMinutes {
		return MoodCooked
	}
	if in.DoomMinutesToday > in.DailyBudgetMinutes || in.LongestSessionMinutes >= cfg.MidSessionMinutes {
		return MoodMid
	}
	return MoodLockedIn
}

func LoadLocation(tz string) *time.Location {
	if tz == "" {
		return time.UTC
	}
	loc, err := time.LoadLocation(tz)
	if err != nil {
		return time.UTC
	}
	return loc
}

func ComputeTimeOfDay(localTime time.Time) TimeOfDay {
	h := localTime.Hour()
	switch {
	case h >= 6 && h < 12:
		return TimeMorning
	case h >= 12 && h < 18:
		return TimeDay
	case h >= 18 && h < 21:
		return TimeDusk
	default:
		return TimeNight
	}
}

func IsOwlWindow(localTime time.Time, cfg Thresholds) bool {
	h := localTime.Hour()
	return h >= cfg.LateNightStartHour && h < cfg.LateNightEndHour
}

// LateNightMinutes calculates how many minutes of [startedAt, endedAt) fall inside
// the late-night window (02:00 to 05:00 local time), handling timezone offsets and day rollovers.
func LateNightMinutes(startedAt, endedAt time.Time, loc *time.Location, cfg Thresholds) int {
	if !endedAt.After(startedAt) {
		return 0
	}
	cur := startedAt.In(loc).Truncate(time.Minute)
	end := endedAt.In(loc)
	minutes := 0
	for cur.Before(end) {
		if IsOwlWindow(cur, cfg) {
			minutes++
		}
		cur = cur.Add(time.Minute)
	}
	return minutes
}

func LocalDateString(t time.Time, loc *time.Location) string {
	return t.In(loc).Format("2006-01-02")
}
