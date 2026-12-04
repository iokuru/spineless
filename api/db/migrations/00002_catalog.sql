-- +goose Up
INSERT INTO cosmetics (id, name, slot) VALUES
  ('cowboy_hat', 'Desert Cowboy Hat', 'head'),
  ('earbuds', 'Wired Earbuds', 'head'),
  ('flower_crown', 'Bloom Crown', 'head'),
  ('tumbler_pot', 'Forty Ounce Tumbler Pot', 'pot')
ON CONFLICT (id) DO NOTHING;

INSERT INTO achievements (id, description, reward_cosmetic) VALUES
  ('first_touch_grass', 'Finish a full day under your doom budget.', 'cowboy_hat'),
  ('streak_three', 'Stay locked in for three consecutive days.', 'earbuds'),
  ('streak_seven', 'Stay locked in for seven consecutive days.', 'flower_crown'),
  ('night_owl_survivor', 'Go seven days with zero scrolling between 2 AM and 5 AM.', 'tumbler_pot'),
  ('kilometer_club', 'Accumulate one thousand meters of tracked scroll distance.', NULL),
  ('receipt_collector', 'Generate your first weekly Receipts report.', NULL)
ON CONFLICT (id) DO NOTHING;

-- +goose Down
DELETE FROM achievements;
DELETE FROM cosmetics;
