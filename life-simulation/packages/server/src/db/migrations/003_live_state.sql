-- Lives in chapters, rooms and group lives that are still being played. Saved while they are played
-- (every change, at most once a second) so a server restart picks them up where they were.
-- key: "life:<userId>" (a solo life), "group:<code>" (a room living together), "room:<code>" (a room).
CREATE TABLE live_state (
  key text PRIMARY KEY,
  data jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
