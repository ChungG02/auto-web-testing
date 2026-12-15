-- Explicitly curated links; original runs, notes and regression plans remain immutable here.
CREATE TABLE IF NOT EXISTS retest_knowledge_links (
 retest_run_id TEXT NOT NULL REFERENCES runs(id),
 group_key TEXT NOT NULL,
 knowledge_id TEXT NOT NULL REFERENCES knowledge_base(id),
 regression_id TEXT NOT NULL REFERENCES regression_cases(id),
 created_at TEXT NOT NULL,
 PRIMARY KEY(retest_run_id,group_key)
);
CREATE INDEX IF NOT EXISTS idx_retest_knowledge_kb ON retest_knowledge_links(knowledge_id);
