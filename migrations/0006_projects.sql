-- Registry links the immutable legacy scope (project, target_url) to a stable ID.
-- No historical rows or R2 keys are rewritten. Name is display-only.
CREATE TABLE IF NOT EXISTS projects (
 id TEXT PRIMARY KEY CHECK(length(id)=32),
 legacy_name TEXT NOT NULL,
 name TEXT NOT NULL,
 target_url TEXT NOT NULL,
 config_json TEXT NOT NULL,
 archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1)),
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 UNIQUE(legacy_name,target_url)
);
CREATE INDEX IF NOT EXISTS idx_runs_project_scope ON runs(project,target_url,created_at DESC,id DESC);
INSERT OR IGNORE INTO projects(id,legacy_name,name,target_url,config_json,created_at,updated_at)
SELECT lower(hex(randomblob(16))), r.project,r.project,r.target_url,
 COALESCE((SELECT s.config_json FROM runs s WHERE s.project=r.project AND s.target_url=r.target_url
 AND json_extract(s.config_json,'$.retestPlan') IS NULL ORDER BY s.created_at DESC,s.id DESC LIMIT 1),
 '{"maxPages":3,"devices":["desktop","mobile"],"maxDiscoveryUrls":500}'),
 MIN(r.created_at),MAX(r.updated_at)
FROM runs r GROUP BY r.project,r.target_url;
-- A rollback to an earlier Worker can still append a previously unknown legacy scope.
CREATE TRIGGER IF NOT EXISTS awt_register_legacy_scope AFTER INSERT ON runs
BEGIN
 INSERT OR IGNORE INTO projects(id,legacy_name,name,target_url,config_json,created_at,updated_at)
 VALUES(lower(hex(randomblob(16))),NEW.project,NEW.project,NEW.target_url,
 CASE WHEN json_extract(NEW.config_json,'$.retestPlan') IS NULL THEN NEW.config_json
 ELSE '{"maxPages":3,"devices":["desktop","mobile"],"maxDiscoveryUrls":500}' END,
 NEW.created_at,NEW.updated_at);
END;
