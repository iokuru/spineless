-- name: GetUserByID :one
SELECT * FROM users WHERE id = $1;

-- name: GetUserByHandle :one
SELECT * FROM users WHERE LOWER(handle) = LOWER($1);

-- name: GetUserByGoogleSub :one
SELECT * FROM users WHERE google_sub = $1;

-- name: GetDemoUser :one
SELECT * FROM users WHERE is_demo = TRUE ORDER BY created_at ASC LIMIT 1;

-- name: CreateUser :one
INSERT INTO users (
  google_sub, email, handle, display_name, is_demo, aura_balance
) VALUES (
  $1, $2, $3, $4, $5, $6
) RETURNING *;

-- name: UpdateUserProfile :one
UPDATE users
SET
  display_name = COALESCE(sqlc.narg('display_name'), display_name),
  daily_budget_minutes = COALESCE(sqlc.narg('daily_budget_minutes'), daily_budget_minutes),
  doom_apps = COALESCE(sqlc.narg('doom_apps'), doom_apps),
  doom_domains = COALESCE(sqlc.narg('doom_domains'), doom_domains),
  slang_intensity = COALESCE(sqlc.narg('slang_intensity'), slang_intensity),
  timezone = COALESCE(sqlc.narg('timezone'), timezone),
  onboarding_complete = COALESCE(sqlc.narg('onboarding_complete'), onboarding_complete),
  notifications_enabled = COALESCE(sqlc.narg('notifications_enabled'), notifications_enabled),
  updated_at = NOW()
WHERE id = $1
RETURNING *;

-- name: UpdateUserAuraAndStreak :one
UPDATE users
SET
  aura_balance = $2,
  streak_days = $3,
  updated_at = NOW()
WHERE id = $1
RETURNING *;

-- name: EquipUserCosmetic :one
UPDATE users
SET
  equipped_cosmetic = $2,
  updated_at = NOW()
WHERE id = $1
RETURNING *;

-- name: RegisterDevice :one
INSERT INTO devices (user_id, device_name, platform, push_token)
VALUES ($1, $2, $3, $4)
RETURNING *;

-- name: ListDevicesByUser :many
SELECT * FROM devices WHERE user_id = $1 ORDER BY last_seen_at DESC;

-- name: CreateSession :one
INSERT INTO sessions (user_id, refresh_token_hash, expires_at)
VALUES ($1, $2, $3)
RETURNING *;

-- name: GetSessionByTokenHash :one
SELECT * FROM sessions
WHERE refresh_token_hash = $1 AND revoked_at IS NULL AND expires_at > NOW();

-- name: RevokeSession :exec
UPDATE sessions SET revoked_at = NOW() WHERE refresh_token_hash = $1;

-- name: CreatePairCode :one
INSERT INTO pair_codes (code, user_id, expires_at)
VALUES ($1, $2, $3)
RETURNING *;

-- name: ClaimPairCode :one
UPDATE pair_codes
SET claimed_at = NOW()
WHERE code = $1 AND claimed_at IS NULL AND expires_at > NOW()
RETURNING *;
