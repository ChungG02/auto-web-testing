// SQL shared by Worker and SQLite regression tests. All inputs are bound parameters.
export const PROJECT_LIST_SQL=`SELECT p.*,
 (SELECT COUNT(*) FROM runs r WHERE r.project=p.legacy_name AND r.target_url=p.target_url) AS run_count,
 latest.id AS latest_run_id,latest.status AS latest_status,latest.created_at AS latest_created_at,
 json_extract(latest.result_json,'$.summary') AS latest_summary
 FROM projects p LEFT JOIN runs latest ON latest.id=(SELECT r.id FROM runs r WHERE r.project=p.legacy_name AND r.target_url=p.target_url AND json_extract(r.config_json,'$.retestPlan') IS NULL ORDER BY r.created_at DESC,r.id DESC LIMIT 1)
 ORDER BY p.archived,p.updated_at DESC,p.id`;
export const PROJECT_INSERT_SQL=`INSERT INTO projects(id,legacy_name,name,target_url,config_json,archived,created_at,updated_at)
 SELECT ?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM projects)<?
 ON CONFLICT(legacy_name,target_url) DO NOTHING`;
export const RUN_LIST_SQL=`SELECT r.id,r.project,r.target_url,r.status,r.previous_id,r.created_at,r.updated_at,r.error,r.config_json,json_extract(r.result_json,'$.version') AS version,json_extract(r.result_json,'$.summary') AS summary,p.id AS project_id,p.name AS project_name FROM runs r JOIN projects p ON p.legacy_name=r.project AND p.target_url=r.target_url`;
export const RUN_INSERT_SQL=`INSERT INTO runs(id,project,target_url,config_json,status,previous_id,created_at,updated_at)
 SELECT ?,legacy_name,target_url,?,'queued',?,?,? FROM projects WHERE id=? AND archived=0
 AND (SELECT COUNT(*) FROM runs WHERE status IN ('queued','running'))<5`;
export const KNOWLEDGE_LIST_SQL=`SELECT k.*,(SELECT COUNT(*) FROM retest_knowledge_links l WHERE l.knowledge_id=k.id) AS retest_links FROM knowledge_base k JOIN runs r ON r.id=k.run_id JOIN projects p ON p.legacy_name=r.project AND p.target_url=r.target_url`;
