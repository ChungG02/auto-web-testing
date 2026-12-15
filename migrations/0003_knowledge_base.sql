-- Curated knowledge records; source runs and workflow states remain unchanged.
CREATE TABLE IF NOT EXISTS knowledge_base (
 id TEXT PRIMARY KEY,
 run_id TEXT NOT NULL REFERENCES runs(id),
 group_key TEXT NOT NULL,
 project TEXT NOT NULL,
 issue_id TEXT NOT NULL,
 target TEXT NOT NULL,
 observed_status TEXT NOT NULL CHECK(observed_status IN ('FAIL','REVIEW')),
 state TEXT NOT NULL CHECK(state IN ('proposed','applied','verified_manual')),
 cause TEXT NOT NULL,
 resolution TEXT NOT NULL,
 regression TEXT NOT NULL,
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 UNIQUE(run_id,group_key)
);
CREATE INDEX IF NOT EXISTS idx_kb_updated ON knowledge_base(updated_at DESC);
