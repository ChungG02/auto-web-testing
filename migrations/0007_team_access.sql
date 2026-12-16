-- Additive migration: no changes to existing history or evidence.
CREATE TABLE IF NOT EXISTS team_users (
 id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, display_name TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('admin','developer','viewer')),
 password_hash TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 auth_version INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS team_sessions (
 token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, auth_version INTEGER NOT NULL,
 expires_at INTEGER NOT NULL, root_tag TEXT
);
CREATE INDEX IF NOT EXISTS idx_team_sessions_user ON team_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_team_sessions_exp ON team_sessions(expires_at);
CREATE TABLE IF NOT EXISTS team_login_limits (
 bucket TEXT PRIMARY KEY, window_start INTEGER NOT NULL, attempts INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS project_members (
 project_id TEXT NOT NULL REFERENCES projects(id), user_id TEXT NOT NULL REFERENCES team_users(id),
 created_at TEXT NOT NULL, PRIMARY KEY(project_id,user_id)
);
CREATE INDEX IF NOT EXISTS idx_project_members_user ON project_members(user_id,project_id);
CREATE TABLE IF NOT EXISTS issue_assignments (
 run_id TEXT NOT NULL REFERENCES runs(id), group_key TEXT NOT NULL,
 user_id TEXT NOT NULL REFERENCES team_users(id), assigned_by TEXT NOT NULL,
 updated_at TEXT NOT NULL, PRIMARY KEY(run_id,group_key)
);
CREATE TABLE IF NOT EXISTS audit_logs (
 id TEXT PRIMARY KEY, actor_id TEXT NOT NULL, actor_name TEXT NOT NULL,
 action TEXT NOT NULL, resource TEXT NOT NULL, status INTEGER NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC,id DESC);
