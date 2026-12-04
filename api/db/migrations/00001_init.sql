-- +goose Up
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  google_sub TEXT UNIQUE,
  email TEXT NOT NULL DEFAULT '',
  handle TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  daily_budget_minutes INTEGER NOT NULL DEFAULT 60 CHECK (daily_budget_minutes BETWEEN 5 AND 720),
  doom_apps TEXT[] NOT NULL DEFAULT ARRAY['com.zhiliaoapp.musically', 'com.instagram.android', 'com.google.android.youtube', 'com.reddit.frontpage'],
  doom_domains TEXT[] NOT NULL DEFAULT ARRAY['tiktok.com', 'instagram.com', 'youtube.com', 'reddit.com', 'x.com'],
  slang_intensity TEXT NOT NULL DEFAULT 'cooked' CHECK (slang_intensity IN ('normal', 'cooked', 'fully_brainrot')),
  timezone TEXT NOT NULL DEFAULT 'UTC',
  equipped_cosmetic TEXT,
  onboarding_complete BOOLEAN NOT NULL DEFAULT FALSE,
  notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  streak_days INTEGER NOT NULL DEFAULT 0,
  aura_balance INTEGER NOT NULL DEFAULT 500,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  refresh_token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sessions_user_id ON sessions(user_id);

CREATE TABLE devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_name TEXT NOT NULL,
  platform TEXT NOT NULL,
  push_token TEXT NOT NULL DEFAULT '',
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_devices_user_id ON devices(user_id);

CREATE TABLE usage_events (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id UUID REFERENCES devices(id) ON DELETE SET NULL,
  client_event_id TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('android', 'extension', 'screenshot', 'manual')),
  app_or_domain TEXT NOT NULL,
  started_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ NOT NULL,
  duration_seconds INTEGER NOT NULL CHECK (duration_seconds > 0 AND duration_seconds <= 86400),
  scroll_meters DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (scroll_meters >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id, started_at),
  UNIQUE (user_id, client_event_id, started_at)
) PARTITION BY RANGE (started_at);

CREATE INDEX idx_usage_events_user_started ON usage_events(user_id, started_at DESC);

-- +goose StatementBegin
DO $$
DECLARE
  m_start DATE := DATE '2025-01-01';
  m_end DATE;
  part_name TEXT;
BEGIN
  WHILE m_start < DATE '2028-01-01' LOOP
    m_end := (m_start + INTERVAL '1 month')::DATE;
    part_name := 'usage_events_' || to_char(m_start, 'YYYY_MM');
    EXECUTE format(
      'CREATE TABLE IF NOT EXISTS %I PARTITION OF usage_events FOR VALUES FROM (%L) TO (%L)',
      part_name,
      m_start::TIMESTAMPTZ,
      m_end::TIMESTAMPTZ
    );
    m_start := m_end;
  END LOOP;
END $$;
-- +goose StatementEnd

CREATE TABLE usage_events_default PARTITION OF usage_events DEFAULT;

CREATE TABLE daily_stats (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  stat_date DATE NOT NULL,
  doom_minutes INTEGER NOT NULL DEFAULT 0,
  scroll_meters DOUBLE PRECISION NOT NULL DEFAULT 0,
  longest_session_minutes INTEGER NOT NULL DEFAULT 0,
  late_night_minutes INTEGER NOT NULL DEFAULT 0,
  mood TEXT NOT NULL DEFAULT 'locked_in' CHECK (mood IN ('locked_in', 'mid', 'cooked', 'terminally_online')),
  aura_delta INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, stat_date)
);

CREATE TABLE aura_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  delta INTEGER NOT NULL,
  reason TEXT NOT NULL,
  balance_after INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_aura_ledger_user_created ON aura_ledger(user_id, created_at DESC);

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION forbid_aura_ledger_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'aura_ledger is append-only';
END;
$$ LANGUAGE plpgsql;
-- +goose StatementEnd

CREATE TRIGGER trg_aura_ledger_append_only
  BEFORE UPDATE OR DELETE ON aura_ledger
  FOR EACH ROW EXECUTE FUNCTION forbid_aura_ledger_mutation();

CREATE TABLE cosmetics (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slot TEXT NOT NULL
);

CREATE TABLE user_cosmetics (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  cosmetic_id TEXT NOT NULL REFERENCES cosmetics(id) ON DELETE CASCADE,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, cosmetic_id)
);

CREATE TABLE achievements (
  id TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  reward_cosmetic TEXT REFERENCES cosmetics(id)
);

CREATE TABLE user_achievements (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  achievement_id TEXT NOT NULL REFERENCES achievements(id) ON DELETE CASCADE,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, achievement_id)
);

CREATE TABLE friendships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  addressee_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (requester_id, addressee_id),
  CHECK (requester_id <> addressee_id)
);

CREATE TABLE emotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('water', 'bonk', 'grass', 'skull')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_emotes_to_user ON emotes(to_user_id, created_at DESC);

CREATE TABLE receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  week_start DATE NOT NULL,
  week_end DATE NOT NULL,
  total_doom_minutes INTEGER NOT NULL,
  total_scroll_meters DOUBLE PRECISION NOT NULL,
  top_offender TEXT NOT NULL,
  peak_hour INTEGER NOT NULL,
  aura_net INTEGER NOT NULL,
  verdict TEXT NOT NULL,
  roast_lines TEXT[] NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, week_start)
);

CREATE TABLE chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'cactus')),
  content TEXT NOT NULL,
  plain_english TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_chat_messages_user_created ON chat_messages(user_id, created_at ASC);

-- +goose Down
DROP TABLE IF EXISTS chat_messages;
DROP TABLE IF EXISTS receipts;
DROP TABLE IF EXISTS emotes;
DROP TABLE IF EXISTS friendships;
DROP TABLE IF EXISTS user_achievements;
DROP TABLE IF EXISTS achievements;
DROP TABLE IF EXISTS user_cosmetics;
DROP TABLE IF EXISTS cosmetics;
DROP TRIGGER IF EXISTS trg_aura_ledger_append_only ON aura_ledger;
DROP FUNCTION IF EXISTS forbid_aura_ledger_mutation();
DROP TABLE IF EXISTS aura_ledger;
DROP TABLE IF EXISTS daily_stats;
DROP TABLE IF EXISTS usage_events;
DROP TABLE IF EXISTS devices;
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS users;
