-- Manual triage is per scan; original test observations remain immutable.
CREATE TABLE IF NOT EXISTS issue_workflow (
  run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
  group_key TEXT NOT NULL,
  state TEXT NOT NULL CHECK(state IN ('open','in_progress','resolved','ignored')),
  note TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL,
  PRIMARY KEY(run_id, group_key)
);
