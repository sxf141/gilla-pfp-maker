-- Sign-in sessions (Google bridge pair). Deferred until the platform binds
-- the tenant bridge; the table exists so /api/ai/generate and /api/pay/plan
-- can answer their contract shapes from day one.
CREATE TABLE IF NOT EXISTS sessions (
  account_id TEXT PRIMARY KEY,
  google_sub TEXT,
  email TEXT,
  session_token TEXT,
  expires_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions (session_token);
CREATE INDEX IF NOT EXISTS idx_sessions_google_sub ON sessions (google_sub);
