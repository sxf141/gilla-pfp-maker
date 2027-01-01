-- Metered AI generations: one row per account per allowance period.
-- anonymous_daily_allowance is 0 (contract), so rows only exist for buyers.
CREATE TABLE IF NOT EXISTS usage_meter (
  account_id TEXT NOT NULL,
  period TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  resets_at TEXT,
  PRIMARY KEY (account_id, period)
);
