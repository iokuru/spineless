-- name: UsageEventExists :one
SELECT EXISTS(
  SELECT 1 FROM usage_events WHERE user_id = $1 AND client_event_id = $2
);

-- name: InsertUsageEvent :one
INSERT INTO usage_events (
  user_id, device_id, client_event_id, source, app_or_domain,
  started_at, ended_at, duration_seconds, scroll_meters
) VALUES (
  $1, $2, $3, $4, $5, $6, $7, $8, $9
) RETURNING *;

-- name: GetDailyStat :one
SELECT * FROM daily_stats WHERE user_id = $1 AND stat_date = $2;

-- name: UpsertDailyStat :one
INSERT INTO daily_stats (
  user_id, stat_date, doom_minutes, scroll_meters,
  longest_session_minutes, late_night_minutes, mood, aura_delta
) VALUES (
  $1, $2, $3, $4, $5, $6, $7, $8
)
ON CONFLICT (user_id, stat_date) DO UPDATE SET
  doom_minutes = EXCLUDED.doom_minutes,
  scroll_meters = EXCLUDED.scroll_meters,
  longest_session_minutes = EXCLUDED.longest_session_minutes,
  late_night_minutes = EXCLUDED.late_night_minutes,
  mood = EXCLUDED.mood,
  aura_delta = EXCLUDED.aura_delta,
  updated_at = NOW()
RETURNING *;

-- name: ListDailyStats :many
SELECT * FROM daily_stats
WHERE user_id = $1 AND stat_date >= $2
ORDER BY stat_date ASC;

-- name: ListTopAppsSince :many
SELECT
  app_or_domain,
  CAST(COALESCE(SUM(duration_seconds), 0) / 60 AS INTEGER) AS minutes,
  CAST(COALESCE(SUM(scroll_meters), 0) AS DOUBLE PRECISION) AS scroll_meters
FROM usage_events
WHERE user_id = $1 AND started_at >= $2
GROUP BY app_or_domain
ORDER BY minutes DESC, scroll_meters DESC
LIMIT 12;

-- name: GetTotalScrollMeters :one
SELECT CAST(COALESCE(SUM(scroll_meters), 0) AS DOUBLE PRECISION) AS total_meters
FROM usage_events
WHERE user_id = $1;

-- name: ListUsageEventsBetween :many
SELECT * FROM usage_events
WHERE user_id = $1 AND started_at >= $2 AND started_at < $3
ORDER BY started_at ASC;
