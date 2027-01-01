-- Contact form storage. Exact platform shape (owner-accounts.md): the owner's
-- Studio inbox reads production's table; rows in another shape never reach it.
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT,
  payload TEXT,
  created_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_contact_created ON shipsite_contact_messages (created_at);
