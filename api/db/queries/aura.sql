-- name: AppendAuraEntry :one
INSERT INTO aura_ledger (user_id, delta, reason, balance_after)
VALUES ($1, $2, $3, $4)
RETURNING *;

-- name: ListAuraLedger :many
SELECT * FROM aura_ledger
WHERE user_id = $1
ORDER BY created_at DESC
LIMIT $2;

-- name: ListAllCosmetics :many
SELECT * FROM cosmetics ORDER BY id ASC;

-- name: ListUserCosmetics :many
SELECT cosmetic_id, unlocked_at FROM user_cosmetics WHERE user_id = $1;

-- name: UnlockCosmetic :exec
INSERT INTO user_cosmetics (user_id, cosmetic_id)
VALUES ($1, $2)
ON CONFLICT DO NOTHING;

-- name: ListAllAchievements :many
SELECT * FROM achievements ORDER BY id ASC;

-- name: ListUserAchievements :many
SELECT achievement_id, unlocked_at FROM user_achievements WHERE user_id = $1;

-- name: UnlockAchievement :one
INSERT INTO user_achievements (user_id, achievement_id)
VALUES ($1, $2)
ON CONFLICT DO NOTHING
RETURNING *;
