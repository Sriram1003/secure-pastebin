CREATE TABLE IF NOT EXISTS pastes (
  id text PRIMARY KEY CHECK (id ~ '^[A-Za-z0-9_-]{22}$'),
  content text NOT NULL CHECK (octet_length(content) BETWEEN 1 AND 100000),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  expires_at timestamptz,
  remaining_views integer CHECK (remaining_views IS NULL OR remaining_views >= 0)
);
CREATE INDEX IF NOT EXISTS pastes_expiration_idx ON pastes (expires_at) WHERE expires_at IS NOT NULL;
