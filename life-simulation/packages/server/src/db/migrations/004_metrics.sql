-- T18: anonymous counts for the owner (no user ids, names, emails or IPs): what kind of thing
-- happened, with an optional number (e.g. how many people started a room), and when.
CREATE TABLE metric_events (
  id bigserial PRIMARY KEY,
  type text NOT NULL,
  value integer,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX metric_events_type ON metric_events (type);
