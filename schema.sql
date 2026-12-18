-- SwitchPool Non-Custodial Conditional Reverse-RFP Database Schema (Zero-PII public aggregates)

CREATE TABLE IF NOT EXISTS pools (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  vendor TEXT NOT NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  hike_summary TEXT NOT NULL,
  hike_pct REAL NOT NULL,
  cliff_at TEXT NOT NULL,
  closes_at TEXT NOT NULL,
  threshold_arr_usd INTEGER NOT NULL,
  threshold_count INTEGER NOT NULL,
  switch_cost_note TEXT NOT NULL,
  source_urls_json TEXT NOT NULL,
  rivals_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pledges (
  id TEXT PRIMARY KEY,
  pool_id TEXT NOT NULL,
  plan_tier TEXT NOT NULL,
  seat_count INTEGER NOT NULL DEFAULT 1,
  annual_spend_usd REAL NOT NULL,
  renewal_window TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'US',
  verify_level TEXT NOT NULL DEFAULT 'self_declared',
  weight REAL NOT NULL DEFAULT 0.35,
  receipt_sha256 TEXT,
  ref_code TEXT UNIQUE NOT NULL,
  referred_by TEXT,
  delete_token_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (pool_id) REFERENCES pools(id)
);

-- Isolated optional notification contact (never returned by public or rival APIs; wiped on withdraw)
CREATE TABLE IF NOT EXISTS pledge_contacts (
  pledge_id TEXT PRIMARY KEY,
  notify_email TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (pledge_id) REFERENCES pledges(id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_pledges_receipt_unique
  ON pledges(pool_id, receipt_sha256) WHERE receipt_sha256 IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_pledges_pool ON pledges(pool_id);

-- Sealed Reverse-RFP bids from rival vendors (blind until accepted)
CREATE TABLE IF NOT EXISTS bids (
  id TEXT PRIMARY KEY,
  pool_id TEXT NOT NULL,
  rival_name TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  discount_pct REAL NOT NULL,
  free_migration INTEGER NOT NULL DEFAULT 0,
  offer_summary TEXT NOT NULL,
  authorized_offer_url TEXT NOT NULL,
  consolation_perk TEXT,
  partner_rail TEXT NOT NULL,
  commission_terms TEXT,
  cohort_min_arr_usd INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'SEALED',
  created_at TEXT NOT NULL,
  FOREIGN KEY (pool_id) REFERENCES pools(id)
);
CREATE INDEX IF NOT EXISTS idx_bids_pool ON bids(pool_id);

CREATE TABLE IF NOT EXISTS click_events (
  id TEXT PRIMARY KEY,
  pool_slug TEXT NOT NULL,
  target_rival TEXT NOT NULL,
  ref_code TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS radar_events (
  id TEXT PRIMARY KEY,
  vendor TEXT NOT NULL,
  category TEXT NOT NULL,
  change_type TEXT NOT NULL,
  before_price TEXT NOT NULL,
  after_price TEXT NOT NULL,
  hike_pct REAL,
  effective_date TEXT,
  friction_grade TEXT NOT NULL,
  score REAL NOT NULL,
  source_url TEXT NOT NULL,
  evidence_note TEXT NOT NULL,
  detected_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_radar_score ON radar_events(score DESC);
