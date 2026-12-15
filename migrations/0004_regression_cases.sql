-- Executable regression plans reference immutable original scan observations.
CREATE TABLE IF NOT EXISTS regression_cases (
 id TEXT PRIMARY KEY,
 source_run_id TEXT NOT NULL REFERENCES runs(id),
 project TEXT NOT NULL,
 target_url TEXT NOT NULL,
 group_key TEXT NOT NULL,
 title TEXT NOT NULL,
 plan_json TEXT NOT NULL,
 created_at TEXT NOT NULL,
 UNIQUE(project,target_url,group_key)
);
CREATE INDEX IF NOT EXISTS idx_regression_scope ON regression_cases(project,target_url,created_at DESC);
