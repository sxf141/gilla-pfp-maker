-- Payment orders (Waffo checkout), prompt and result metadata for paid
-- cloud generations. Guest and account purchases both key here by account_id.
CREATE TABLE IF NOT EXISTS pay_orders (
  id TEXT PRIMARY KEY,
  account_id TEXT,
  plan TEXT NOT NULL,
  status TEXT NOT NULL,
  provider_order_id TEXT,
  prompt_meta TEXT,
  result_meta TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pay_orders_account ON pay_orders (account_id, created_at);
CREATE INDEX IF NOT EXISTS idx_pay_orders_provider ON pay_orders (provider_order_id);
