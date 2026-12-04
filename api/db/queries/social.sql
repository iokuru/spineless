-- name: ListFriendships :many
SELECT * FROM friendships
WHERE requester_id = $1 OR addressee_id = $1
ORDER BY created_at DESC;

-- name: GetFriendshipBetween :one
SELECT * FROM friendships
WHERE (requester_id = $1 AND addressee_id = $2)
   OR (requester_id = $2 AND addressee_id = $1)
LIMIT 1;

-- name: CreateFriendship :one
INSERT INTO friendships (requester_id, addressee_id, status)
VALUES ($1, $2, $3)
RETURNING *;

-- name: AcceptFriendship :one
UPDATE friendships
SET status = 'accepted'
WHERE id = $1 AND addressee_id = $2
RETURNING *;

-- name: ListLeaderboardUsers :many
SELECT u.* FROM users u
WHERE u.id = $1
   OR u.id IN (
     SELECT CASE WHEN f.requester_id = $1 THEN f.addressee_id ELSE f.requester_id END
     FROM friendships f
     WHERE f.status = 'accepted' AND (f.requester_id = $1 OR f.addressee_id = $1)
   )
ORDER BY u.aura_balance DESC, u.streak_days DESC, u.handle ASC;

-- name: InsertEmote :one
INSERT INTO emotes (from_user_id, to_user_id, kind)
VALUES ($1, $2, $3)
RETURNING *;

-- name: ListRecentEmotes :many
SELECT e.*, u.handle AS from_handle
FROM emotes e
JOIN users u ON u.id = e.from_user_id
WHERE e.to_user_id = $1 OR e.from_user_id = $1
ORDER BY e.created_at DESC
LIMIT 30;

-- name: UpsertReceipt :one
INSERT INTO receipts (
  user_id, week_start, week_end, total_doom_minutes, total_scroll_meters,
  top_offender, peak_hour, aura_net, verdict, roast_lines
) VALUES (
  $1, $2, $3, $4, $5, $6, $7, $8, $9, $10
)
ON CONFLICT (user_id, week_start) DO UPDATE SET
  week_end = EXCLUDED.week_end,
  total_doom_minutes = EXCLUDED.total_doom_minutes,
  total_scroll_meters = EXCLUDED.total_scroll_meters,
  top_offender = EXCLUDED.top_offender,
  peak_hour = EXCLUDED.peak_hour,
  aura_net = EXCLUDED.aura_net,
  verdict = EXCLUDED.verdict,
  roast_lines = EXCLUDED.roast_lines
RETURNING *;

-- name: ListReceipts :many
SELECT * FROM receipts WHERE user_id = $1 ORDER BY week_start DESC LIMIT 20;

-- name: InsertChatMessage :one
INSERT INTO chat_messages (user_id, role, content, plain_english)
VALUES ($1, $2, $3, $4)
RETURNING *;

-- name: ListChatMessages :many
SELECT * FROM chat_messages WHERE user_id = $1 ORDER BY created_at ASC LIMIT 50;

-- name: GetChatMessageByID :one
SELECT * FROM chat_messages WHERE id = $1 AND user_id = $2;

-- name: UpdateChatPlainEnglish :one
UPDATE chat_messages SET plain_english = $3 WHERE id = $1 AND user_id = $2 RETURNING *;
