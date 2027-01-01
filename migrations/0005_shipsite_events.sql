-- First-party analytics store for the kit's SiteEvents ingest
-- (POST /api/_site/events). Platform-fixed shape: id "evt_" + 16 lowercase
-- hex, name ^[a-z][a-z0-9_]{1,39}$, props a small JSON object, sid only when
-- the visit runs in session mode after consent, empty otherwise. The 90-day
-- cleanup is a separate, owner-consented operation — not part of setup.
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT,
  props TEXT,
  occurred_at TEXT NOT NULL,
  sid TEXT
);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred ON shipsite_events (occurred_at);
