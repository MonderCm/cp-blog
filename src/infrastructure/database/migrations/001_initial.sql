PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY NOT NULL,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS favorite_contests (
  platform TEXT NOT NULL,
  contest_id TEXT NOT NULL,
  name TEXT NOT NULL,
  starts_at TEXT NOT NULL,
  duration_seconds INTEGER NOT NULL CHECK (duration_seconds >= 0),
  url TEXT NOT NULL,
  rated INTEGER CHECK (rated IN (0, 1) OR rated IS NULL),
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (platform, contest_id)
);

CREATE INDEX IF NOT EXISTS favorite_contests_starts_at_idx
  ON favorite_contests (starts_at);

CREATE TABLE IF NOT EXISTS cache_entries (
  cache_key TEXT PRIMARY KEY NOT NULL,
  platform TEXT,
  payload_json TEXT NOT NULL,
  synced_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  schema_version INTEGER NOT NULL CHECK (schema_version > 0)
);

CREATE INDEX IF NOT EXISTS cache_entries_expires_at_idx
  ON cache_entries (expires_at);

CREATE TABLE IF NOT EXISTS rating_points (
  platform TEXT NOT NULL,
  handle TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  rating INTEGER NOT NULL,
  contest_id TEXT NOT NULL DEFAULT '',
  contest_name TEXT,
  rank INTEGER,
  PRIMARY KEY (platform, handle, occurred_at, contest_id)
);

CREATE INDEX IF NOT EXISTS rating_points_identity_time_idx
  ON rating_points (platform, handle, occurred_at DESC);

CREATE TABLE IF NOT EXISTS submissions (
  platform TEXT NOT NULL,
  handle TEXT NOT NULL,
  submission_id TEXT NOT NULL,
  problem_id TEXT NOT NULL,
  problem_name TEXT NOT NULL,
  problem_url TEXT NOT NULL,
  contest_id TEXT,
  submitted_at TEXT NOT NULL,
  verdict TEXT NOT NULL,
  raw_verdict TEXT NOT NULL,
  language TEXT NOT NULL,
  score INTEGER,
  difficulty INTEGER,
  tags_json TEXT NOT NULL DEFAULT '[]',
  PRIMARY KEY (platform, handle, submission_id)
);

CREATE INDEX IF NOT EXISTS submissions_identity_time_idx
  ON submissions (platform, handle, submitted_at DESC);
