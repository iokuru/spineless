-- +goose Up
CREATE TABLE pair_codes (
  code TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  claimed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO cosmetics (id, name, slot) VALUES
  ('santa_hat', 'Festive Santa Hat', 'head')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE users
  ALTER COLUMN doom_apps SET DEFAULT ARRAY[
    'com.instagram.android',
    'com.google.android.youtube',
    'com.reddit.frontpage',
    'com.discord',
    'com.snapchat.android',
    'com.twitter.android',
    'com.jio.media.ondemand'
  ],
  ALTER COLUMN doom_domains SET DEFAULT ARRAY[
    'instagram.com',
    'youtube.com',
    'reddit.com',
    'discord.com',
    'snapchat.com',
    'x.com',
    'jiocinema.com'
  ],
  ALTER COLUMN timezone SET DEFAULT 'Asia/Kolkata';

-- +goose Down
DROP TABLE IF EXISTS pair_codes;
DELETE FROM cosmetics WHERE id = 'santa_hat';
