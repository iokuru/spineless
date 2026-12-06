-- +goose Up
INSERT INTO cosmetics (id, name, slot) VALUES
  ('rain_umbrella', 'Monsoon Umbrella', 'umbrella'),
  ('sun_hat', 'Straw Sun Hat', 'head'),
  ('knit_beanie', 'Cozy Knit Beanie', 'head'),
  ('party_crown', 'Festive Gold Crown', 'head')
ON CONFLICT (id) DO NOTHING;

-- +goose Down
DELETE FROM cosmetics WHERE id IN ('rain_umbrella', 'sun_hat', 'knit_beanie', 'party_crown');
