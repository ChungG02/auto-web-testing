CREATE TABLE IF NOT EXISTS ai_review_batches (
 id TEXT PRIMARY KEY, run_id TEXT NOT NULL REFERENCES runs(id), actor_id TEXT NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('pending','completed','failed')), selection_json TEXT NOT NULL,
 response_json TEXT, error TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ai_review_run ON ai_review_batches(run_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_review_time ON ai_review_batches(created_at);
CREATE TABLE IF NOT EXISTS lighthouse_imports (
 run_id TEXT NOT NULL REFERENCES runs(id), url TEXT NOT NULL, device TEXT NOT NULL CHECK(device IN ('desktop','mobile')),
 summary_json TEXT NOT NULL, imported_by TEXT NOT NULL, imported_at TEXT NOT NULL, PRIMARY KEY(run_id,url,device)
);
