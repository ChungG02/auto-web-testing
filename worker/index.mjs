import {PROJECT_LIST_SQL,PROJECT_INSERT_SQL,RUN_LIST_SQL,RUN_INSERT_SQL,KNOWLEDGE_LIST_SQL} from '../packages/core/project-sql.mjs';
import {validProjectId,projectInput,projectRunInput,PROJECT_LIMIT} from '../packages/core/projects.mjs';
import {eligibleRetestGroups,lifecycleStats,regressionScript} from '../packages/core/retest-release.mjs';
import {buildRetestPlan,runTargeted,lifecycleFor} from '../packages/core/targeted-retest.mjs';
import {retestMarkdown} from '../packages/core/retest-report.mjs';
import { Hono } from 'hono';
import { launch } from '@cloudflare/playwright';
import { validateTarget, splitHosts, scanConfig, DISCOVERY_LIMITS, DEFAULT_DISCOVERY_LIMIT } from '../packages/core/policy.mjs';
import { runScan } from '../packages/core/engine.mjs';
import { compareRuns } from '../packages/core/rules.mjs';
import {groupIssues,WORKFLOW_STATES,compareIssueGroups} from '../packages/core/issue-management.mjs';
import { markdownReport } from '../packages/core/report.mjs';
import {leaderMarkdown,developerMarkdown,leaderHtml} from '../packages/core/release-report.mjs';
import {matchKnowledge} from '../packages/core/fix-recommendation.mjs';
import {validateKnowledge,knowledgeMarkdown} from '../packages/core/knowledge.mjs';
const app=new Hono();
const now=()=>new Date().toISOString();
const safeId=id=>/^[0-9a-f-]{36}$/.test(id||'');
function eq(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;}
app.use('*',async(c,next)=>{
  c.header('Cache-Control','private, no-store');c.header('X-Content-Type-Options','nosniff');c.header('X-Frame-Options','DENY');c.header('Referrer-Policy','no-referrer');
  if(!c.env.ADMIN_PASSWORD||c.env.ADMIN_PASSWORD.length<16)return c.text('Cấu hình ADMIN_PASSWORD tối thiểu 16 ký tự trước khi dùng.',503);
  let auth='';try{const h=c.req.header('Authorization')||'';if(h.startsWith('Basic '))auth=atob(h.slice(6));}catch{}
  if(!eq(auth,`${c.env.ADMIN_USER||'it'}:${c.env.ADMIN_PASSWORD}`)){c.header('WWW-Authenticate','Basic realm="Auto Web Testing", charset="UTF-8"');return c.text('Yêu cầu đăng nhập.',401);}
  if(!['GET','HEAD'].includes(c.req.method)){
    if(c.req.header('Origin')!==new URL(c.req.url).origin||!c.req.header('Content-Type')?.startsWith('application/json'))return c.json({error:'Origin hoặc Content-Type không hợp lệ.'},403);
  }
  await next();
});
app.get('/api/health',c=>c.json({ok:true,version:'0.5.0-dev.1',discoveryLimits:DISCOVERY_LIMITS,defaultDiscoveryLimit:DEFAULT_DISCOVERY_LIMIT,allowedHosts:splitHosts(c.env.ALLOWED_HOSTS),maxPages:Math.min(5,Math.max(1,Number(c.env.MAX_PAGES)||5))}));
const projectById=(db,id)=>validProjectId(id)?db.prepare('SELECT * FROM projects WHERE id=?').bind(id).first():null;
const projectByScope=(db,name,target)=>db.prepare('SELECT * FROM projects WHERE legacy_name=? AND target_url=?').bind(name,target).first();
const projectView=p=>({...p,config:JSON.parse(p.config_json),config_json:undefined});
async function projectBody(c){const raw=await c.req.text();if(raw.length>8192)throw Error('Body quá lớn.');return JSON.parse(raw);}
app.get('/api/projects',async c=>{
 const {results}=await c.env.DB.prepare(PROJECT_LIST_SQL).all();
 return c.json(results.map(p=>({...projectView(p),latest_summary:p.latest_summary?JSON.parse(p.latest_summary):null})));
});
app.post('/api/projects',async c=>{
 let p;try{p=projectInput(await projectBody(c),splitHosts(c.env.ALLOWED_HOSTS),c.env.MAX_PAGES);}catch(e){return c.json({error:e.message},400);}
 const db=c.env.DB,t=now(),id=crypto.randomUUID().replaceAll('-','');
 const out=await db.prepare(PROJECT_INSERT_SQL).bind(id,p.name,p.name,p.target_url,JSON.stringify(p.config),p.archived,t,t,PROJECT_LIMIT).run();
 if(!out.meta.changes)return c.json({error:'Đã có phạm vi dự án này hoặc đạt giới hạn 200 dự án.'},409);
 return c.json(projectView(await projectById(db,id)),201);
});
app.patch('/api/projects/:id',async c=>{
 const db=c.env.DB,old=await projectById(db,c.req.param('id'));if(!old)return c.notFound();
 let p;try{p=projectInput(await projectBody(c),splitHosts(c.env.ALLOWED_HOSTS),c.env.MAX_PAGES,old);}catch(e){return c.json({error:e.message},400);}
 await db.prepare('UPDATE projects SET name=?,config_json=?,archived=?,updated_at=? WHERE id=?').bind(p.name,JSON.stringify(p.config),p.archived,now(),old.id).run();
 return c.json(projectView(await projectById(db,old.id)));
});
app.get('/api/runs',async c=>{
 const db=c.env.DB,scope=c.req.query('projectId');
 if(scope&&!await projectById(db,scope))return c.notFound();
 const sql=RUN_LIST_SQL;
 const offset=Number(c.req.query('offset')??0);if(!Number.isSafeInteger(offset)||offset<0||offset>100000)return c.json({error:'Offset không hợp lệ.'},400);
 const stmt=db.prepare(sql+(scope?' WHERE p.id=?':'')+' ORDER BY r.created_at DESC,r.id DESC LIMIT 50 OFFSET ?');
 const {results}=await (scope?stmt.bind(scope,offset):stmt.bind(offset)).all();
 return c.json(results.map(r=>{const config=JSON.parse(r.config_json);if(config.retestPlan)config.retestPlan=true;return {...r,summary:r.summary?JSON.parse(r.summary):null,config,config_json:undefined};}));
});
async function getRun(db,id){if(!safeId(id))return null;const r=await db.prepare('SELECT r.*,p.id AS project_id,p.name AS project_name,p.archived AS project_archived FROM runs r LEFT JOIN projects p ON p.legacy_name=r.project AND p.target_url=r.target_url WHERE r.id=?').bind(id).first();return r?{...r,config:JSON.parse(r.config_json),result:r.result_json?JSON.parse(r.result_json):null,config_json:undefined,result_json:undefined,attempt_token:undefined}:null;}
app.get('/api/runs/:id',async c=>{const r=await getRun(c.env.DB,c.req.param('id'));return r?c.json(r):c.json({error:'Không tìm thấy lần kiểm thử.'},404)});
async function createRun(c,input,previous=null,plan=null){
  const db=c.env.DB;let target,config,p;
  try{
    const hosts=splitHosts(c.env.ALLOWED_HOSTS);
    if(input.projectId!==undefined){
      p=await projectById(db,input.projectId);input=projectRunInput(input,p);
    }else{
      const raw=validateTarget(input.url,hosts),legacy=String(input.project||new URL(raw).hostname).trim().slice(0,120)||new URL(raw).hostname;
      p=await projectByScope(db,legacy,raw);if(!p||p.archived)throw Error('Chọn dự án đang hoạt động trước khi kiểm thử.');
    }
    target=validateTarget(p.target_url,hosts);config=scanConfig(input,c.env.MAX_PAGES);if(config.validation?.oldUrl)config.validation.oldUrl=validateTarget(config.validation.oldUrl,hosts);
  }catch(e){return c.json({error:e.message},400);}
  if(plan)config={...config,retestPlan:plan};
  const id=crypto.randomUUID(),t=now();
  // Atomic gate: archive and active queue limit are checked at insertion.
  const added=await db.prepare(RUN_INSERT_SQL).bind(id,JSON.stringify(config),previous,t,t,p.id).run();
  if(!added.meta.changes){const current=await projectById(db,p.id);return current&&!current.archived?c.json({error:'Đã có 5 tác vụ đang chờ hoặc chạy. Hãy xem lịch sử.'},429):c.json({error:'Dự án đã lưu trữ.'},409);}
  try{await c.env.SCAN_QUEUE.send({runId:id});}catch(e){await c.env.DB.prepare("UPDATE runs SET status='failed',error=?,updated_at=? WHERE id=?").bind('Không gửi được tác vụ vào Queue.',now(),id).run();return c.json({error:'Không gửi được tác vụ vào Queue.',id},503);}
  return c.json({id,status:'queued'},202);
}
app.post('/api/runs',async c=>{let input;try{const body=await c.req.text();if(body.length>8192)return c.json({error:'Body quá lớn.'},413);input=JSON.parse(body);if(!input||typeof input!=='object'||Array.isArray(input))throw Error();}catch{return c.json({error:'JSON không hợp lệ.'},400)}return createRun(c,input)});
app.post('/api/runs/:id/retest',async c=>{const old=await getRun(c.env.DB,c.req.param('id'));if(!old)return c.json({error:'Không tìm thấy.'},404);if(['queued','running'].includes(old.status))return c.json({error:'Lần kiểm thử chưa kết thúc.'},409);return createRun(c,{url:old.target_url,project:old.project,...old.config},old.id,old.config.retestPlan||null)});
// All retest plans are derived from stored observations, never from client-supplied URLs or selectors.
async function retestInput(c){const raw=await c.req.text();if(raw.length>49152)throw Error('Body quá lớn.');return JSON.parse(raw);}
function queuePlan(c,source,plan){return createRun(c,{url:source.target_url,project:source.project,maxPages:new Set(plan.cases.map(x=>x.url)).size,devices:[...new Set(plan.cases.map(x=>x.device))],maxDiscoveryUrls:500},source.id,plan);}
app.post('/api/runs/:id/targeted-retest',async c=>{
 const source=await getRun(c.env.DB,c.req.param('id'));if(!source?.result)return c.json({error:'Không có kết quả gốc.'},404);
 let plan;try{const input=await retestInput(c);plan=buildRetestPlan(source,input?.keys,c.env.MAX_PAGES,input?.occurrenceIndex??null);}catch(e){return c.json({error:e.message},400);}return queuePlan(c,source,plan);
});
async function retestHistory(db,r){
 const {results}=await db.prepare("SELECT id,status,updated_at,json_extract(result_json,'$.retest.outcomes') AS outcomes FROM runs WHERE project=? AND target_url=? AND status='completed' AND json_extract(config_json,'$.retestPlan') IS NOT NULL ORDER BY updated_at DESC LIMIT 100").bind(r.project,r.target_url).all();
 return results.flatMap(x=>(JSON.parse(x.outcomes||'[]')).map(outcome=>({...x,outcome})));
}
app.get('/api/runs/:id/lifecycle',async c=>{
 const r=await getRun(c.env.DB,c.req.param('id'));if(!r?.result)return c.json({error:'Không có kết quả.'},404);
 const history=await retestHistory(c.env.DB,r);
 return c.json(lifecycleFor(groupIssues(r.result.results),history,r));
});
// Stats are scoped to the selected project/target and a bounded retest history.
app.get('/api/runs/:id/lifecycle-stats',async c=>{
 const r=await getRun(c.env.DB,c.req.param('id'));if(!r?.result||r.result.retest)return c.notFound();
 const history=await retestHistory(c.env.DB,r);return c.json(lifecycleStats(history,lifecycleFor(groupIssues(r.result.results),history,r)));
});
async function retestKnowledgeContext(db,id){
 const run=await getRun(db,id);if(!run?.result?.retest)return null;
 const source=await getRun(db,run.result.retest.sourceRunId);if(!source||source.project!==run.project||source.target_url!==run.target_url||source.result?.retest)return null;
 const groups=groupIssues(source.result?.results||[]);
 return {run,source,eligible:eligibleRetestGroups(run).map(o=>groups.find(g=>g.key===o.key)).filter(Boolean)};
}
app.get('/api/runs/:id/knowledge-suggestions',async c=>{
 const ctx=await retestKnowledgeContext(c.env.DB,c.req.param('id'));if(!ctx)return c.notFound();
 const {results:notes}=await c.env.DB.prepare('SELECT id,group_key FROM knowledge_base WHERE run_id=?').bind(ctx.source.id).all();
 const {results:links}=await c.env.DB.prepare('SELECT group_key,knowledge_id,regression_id FROM retest_knowledge_links WHERE retest_run_id=?').bind(ctx.run.id).all();
 return c.json(ctx.eligible.map(g=>({key:g.key,id:g.id,target:g.target,environment:g.environment,existing:notes.find(n=>n.group_key===g.key)?.id||null,link:links.find(n=>n.group_key===g.key)||null,regression:g.recommendation.regression})));
});
app.post('/api/runs/:id/knowledge-suggestions',async c=>{
 const ctx=await retestKnowledgeContext(c.env.DB,c.req.param('id'));if(!ctx)return c.notFound();
 const {run,source}=ctx;let input;try{input=await retestInput(c);}catch(e){return c.json({error:e.message},400);}
 const g=ctx.eligible.find(x=>x.key===input?.key);if(!g)return c.json({error:'Nhóm chưa đủ bằng chứng PASS toàn bộ.'},409);
 const db=c.env.DB,t=now(),old=await db.prepare('SELECT id FROM knowledge_base WHERE run_id=? AND group_key=?').bind(source.id,g.key).first();
 let note;if(old){if(input.reuseExisting!==true)return c.json({error:'Đã có bài học; chọn dùng lại để không ghi đè.'},409);}else{try{note=validateKnowledge({...input,state:'applied'});}catch(e){return c.json({error:e.message},400);}}
 const original=run.config.retestPlan,plan={sourceRunId:source.id,keys:[g.key],cases:original.cases.filter(x=>x.key===g.key),totalByKey:{[g.key]:original.totalByKey[g.key]}};
 const statements=[];
 if(note)statements.push(db.prepare('INSERT INTO knowledge_base(id,run_id,group_key,project,issue_id,target,observed_status,state,cause,resolution,regression,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(run_id,group_key) DO NOTHING').bind(crypto.randomUUID(),source.id,g.key,source.project,g.id,g.target,g.status,note.state,note.cause,note.resolution,note.regression,t,t));
 statements.push(db.prepare('INSERT INTO regression_cases(id,source_run_id,project,target_url,group_key,title,plan_json,created_at) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(project,target_url,group_key) DO NOTHING').bind(crypto.randomUUID(),source.id,source.project,source.target_url,g.key,g.id+' · '+g.title,JSON.stringify(plan),t));
 statements.push(db.prepare('INSERT INTO retest_knowledge_links(retest_run_id,group_key,knowledge_id,regression_id,created_at) SELECT ?,?,k.id,r.id,? FROM knowledge_base k JOIN regression_cases r ON r.project=? AND r.target_url=? AND r.group_key=k.group_key WHERE k.run_id=? AND k.group_key=? ON CONFLICT(retest_run_id,group_key) DO NOTHING').bind(run.id,g.key,t,source.project,source.target_url,source.id,g.key));
 await db.batch(statements);
 const link=await db.prepare('SELECT * FROM retest_knowledge_links WHERE retest_run_id=? AND group_key=?').bind(run.id,g.key).first();return link?c.json(link):c.json({error:'Không tạo được liên kết.'},409);
});
app.get('/api/regressions/:id/script',async c=>{
 const id=c.req.param('id');if(!safeId(id))return c.notFound();const row=await c.env.DB.prepare('SELECT * FROM regression_cases WHERE id=?').bind(id).first();if(!row)return c.notFound();
 const source=await getRun(c.env.DB,row.source_run_id);if(!source||source.project!==row.project||source.target_url!==row.target_url)return c.notFound();
 try{buildRetestPlan(source,[row.group_key],c.env.MAX_PAGES);validateTarget(row.target_url,splitHosts(c.env.ALLOWED_HOSTS));return new Response(regressionScript(row),{headers:{'Content-Type':'text/plain; charset=utf-8','Content-Disposition':`attachment; filename="regression-${id}.test.mjs"`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});}catch(e){return c.json({error:e.message},400);}
});
app.get('/api/runs/:id/regressions',async c=>{
 const r=await getRun(c.env.DB,c.req.param('id'));if(!r)return c.notFound();
 const {results}=await c.env.DB.prepare('SELECT id,source_run_id,group_key,title,created_at FROM regression_cases WHERE project=? AND target_url=? ORDER BY created_at DESC LIMIT 100').bind(r.project,r.target_url).all();return c.json(results);
});
app.post('/api/runs/:id/regressions',async c=>{
 const source=await getRun(c.env.DB,c.req.param('id'));if(!source?.result)return c.notFound();
 let plan,input;try{input=await retestInput(c);plan=buildRetestPlan(source,[input?.key],c.env.MAX_PAGES);if(plan.cases.every(x=>x.mode==='unsupported'))throw Error('Nhóm này chưa có quy tắc retest thực thi được.');}catch(e){return c.json({error:e.message},400);}
 const g=groupIssues(source.result.results).find(x=>x.key===input.key);const t=now();
 await c.env.DB.prepare('INSERT INTO regression_cases(id,source_run_id,project,target_url,group_key,title,plan_json,created_at) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(project,target_url,group_key) DO NOTHING').bind(crypto.randomUUID(),source.id,source.project,source.target_url,g.key,g.id+' · '+g.title,JSON.stringify(plan),t).run();
 return c.json(await c.env.DB.prepare('SELECT id,source_run_id,group_key,title,created_at FROM regression_cases WHERE project=? AND target_url=? AND group_key=?').bind(source.project,source.target_url,g.key).first());
});
app.post('/api/regressions/:id/run',async c=>{
 const id=c.req.param('id');if(!safeId(id))return c.notFound();const row=await c.env.DB.prepare('SELECT * FROM regression_cases WHERE id=?').bind(id).first();if(!row)return c.notFound();
 const source=await getRun(c.env.DB,row.source_run_id);if(!source||source.project!==row.project||source.target_url!==row.target_url)return c.notFound();
 let plan;try{buildRetestPlan(source,[row.group_key],c.env.MAX_PAGES);plan=JSON.parse(row.plan_json);if(plan.sourceRunId!==source.id||plan.keys?.length!==1||plan.keys[0]!==row.group_key||!plan.cases?.length||plan.cases.some(x=>x.key!==row.group_key))throw Error('Regression plan không còn hợp lệ.');}catch(e){return c.json({error:e.message},400);}return queuePlan(c,source,plan);
});
app.get('/api/runs/:id/workflow',async c=>{
  const r=await getRun(c.env.DB,c.req.param('id'));if(!r?.result)return c.json({error:'Chưa có kết quả.'},404);
  const {results}=await c.env.DB.prepare('SELECT group_key,state,note,updated_at FROM issue_workflow WHERE run_id=?').bind(r.id).all();
  return c.json(results);
});
app.post('/api/runs/:id/workflow',async c=>{
  const r=await getRun(c.env.DB,c.req.param('id'));if(!r?.result)return c.json({error:'Chưa có kết quả.'},404);
  let input;try{const raw=await c.req.text();if(raw.length>16384)return c.json({error:'Body quá lớn.'},413);input=JSON.parse(raw);}catch{return c.json({error:'JSON không hợp lệ.'},400);}
  if(!input||typeof input.key!=='string'||input.key.length>8192||!WORKFLOW_STATES.includes(input.state)||typeof input.note!=='string'||input.note.length>1000)return c.json({error:'Trạng thái hoặc ghi chú không hợp lệ.'},400);
  if(!groupIssues(r.result.results).some(g=>g.key===input.key))return c.json({error:'Không tìm thấy nhóm vấn đề.'},404);
  const updated_at=now();await c.env.DB.prepare('INSERT INTO issue_workflow(run_id,group_key,state,note,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(run_id,group_key) DO UPDATE SET state=excluded.state,note=excluded.note,updated_at=excluded.updated_at').bind(r.id,input.key,input.state,input.note.trim(),updated_at).run();
  return c.json({group_key:input.key,state:input.state,note:input.note.trim(),updated_at});
});
app.get('/api/runs/:id/report.md',async c=>{const r=await getRun(c.env.DB,c.req.param('id'));if(!r?.result)return c.json({error:'Chưa có báo cáo.'},404);return new Response((r.result.retest?retestMarkdown(r):markdownReport(r)),{headers:{'Content-Type':'text/markdown; charset=utf-8','Content-Disposition':`attachment; filename="awt-${r.id}.md"`,'Cache-Control':'private, no-store'}})});
const mdResponse=(body,name)=>new Response(body,{headers:{'Content-Type':'text/markdown; charset=utf-8','Content-Disposition':`attachment; filename="${name}"`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
app.get('/api/runs/:id/leader.md',async c=>{const r=await getRun(c.env.DB,c.req.param('id'));if(!r?.result)return c.json({error:'Chưa có báo cáo.'},404);return mdResponse(r.result.retest?retestMarkdown(r,{leader:true}):leaderMarkdown(r),`awt-${r.id}-leader.md`)});
// Knowledge reuse is read-only, scoped to the same project and exact target URL.
async function knowledgeForRun(db,r){const {results}=await db.prepare("SELECT k.* FROM knowledge_base k JOIN runs source ON source.id=k.run_id WHERE k.project=? AND source.project=? AND source.target_url=? AND k.run_id<>? AND k.state='verified_manual' ORDER BY k.updated_at DESC LIMIT 100").bind(r.project,r.project,r.target_url,r.id).all();return results;}
app.get('/api/runs/:id/knowledge-matches',async c=>{const r=await getRun(c.env.DB,c.req.param('id'));if(!r?.result)return c.json({error:'Chưa có kết quả.'},404);const rows=await knowledgeForRun(c.env.DB,r);return c.json(Object.fromEntries(groupIssues(r.result.results).map(g=>[g.key,matchKnowledge(g,rows,r.project)]).filter(([,v])=>v.length)));});
app.get('/api/runs/:id/developer.md',async c=>{const r=await getRun(c.env.DB,c.req.param('id'));if(!r?.result)return c.json({error:'Chưa có báo cáo.'},404);const {results}=await c.env.DB.prepare('SELECT group_key,state,note FROM issue_workflow WHERE run_id=?').bind(r.id).all();return mdResponse(r.result.retest?retestMarkdown(r):developerMarkdown(r,results,await knowledgeForRun(c.env.DB,r)),`awt-${r.id}-developer.md`)});
app.get('/api/runs/:id/leader.html',async c=>{const r=await getRun(c.env.DB,c.req.param('id'));if(!r?.result)return c.json({error:'Chưa có báo cáo.'},404);if(r.result.retest)return c.json({error:'Retest riêng sử dụng báo cáo Markdown.'},400);return new Response(leaderHtml(r),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",'X-Content-Type-Options':'nosniff'}})});
app.get('/api/knowledge',async c=>{const db=c.env.DB,scope=c.req.query('projectId');if(scope&&!await projectById(db,scope))return c.notFound();const stmt=db.prepare(KNOWLEDGE_LIST_SQL+(scope?' WHERE p.id=?':'')+' ORDER BY k.updated_at DESC LIMIT 100');const {results}=await (scope?stmt.bind(scope):stmt).all();return c.json(results)});
app.get('/api/knowledge/:id/report.md',async c=>{const id=c.req.param('id');if(!safeId(id))return c.notFound();const row=await c.env.DB.prepare('SELECT * FROM knowledge_base WHERE id=?').bind(id).first();if(!row)return c.notFound();const {results}=await c.env.DB.prepare('SELECT retest_run_id,regression_id,created_at FROM retest_knowledge_links WHERE knowledge_id=? ORDER BY created_at DESC LIMIT 100').bind(id).all();const appendix=results.length?'\n## Liên kết Retest / Regression (trong phạm vi)\n'+results.map(x=>`- Retest: ${x.retest_run_id} · Regression: ${x.regression_id}`).join('\n')+'\n':'';return mdResponse(knowledgeMarkdown(row)+appendix,`AWT-KB-${id}.md`)});
app.post('/api/runs/:id/knowledge',async c=>{
 const r=await getRun(c.env.DB,c.req.param('id'));if(!r?.result)return c.json({error:'Chưa có kết quả.'},404);
 let input;try{const body=await c.req.text();if(body.length>24576)return c.json({error:'Body quá lớn.'},413);input=validateKnowledge(JSON.parse(body));}catch(e){return c.json({error:e.message||'Dữ liệu không hợp lệ.'},400);}
 const g=groupIssues(r.result.results).find(g=>g.key===input.key);if(!g)return c.json({error:'Không tìm thấy nhóm vấn đề.'},404);
 const t=now();await c.env.DB.prepare('INSERT INTO knowledge_base(id,run_id,group_key,project,issue_id,target,observed_status,state,cause,resolution,regression,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(run_id,group_key) DO UPDATE SET state=excluded.state,cause=excluded.cause,resolution=excluded.resolution,regression=excluded.regression,updated_at=excluded.updated_at').bind(crypto.randomUUID(),r.id,g.key,r.project,g.id,g.target,g.status,input.state,input.cause,input.resolution,input.regression,t,t).run();
 return c.json(await c.env.DB.prepare('SELECT * FROM knowledge_base WHERE run_id=? AND group_key=?').bind(r.id,g.key).first());
});
app.get('/api/runs/:id/evidence/:file',async c=>{
  const r=await getRun(c.env.DB,c.req.param('id'));const file=c.req.param('file');if(!r?.result||!/^\d+-[a-z]+\.png$/.test(file))return c.notFound();
  const key=r.result.results.flatMap(p=>[p.screenshot,...(p.checks||[]).map(c=>c.screenshot)]).find(k=>k?.endsWith('/'+file));if(!key||!key.startsWith(`runs/${r.id}/`))return c.notFound();
  const obj=await c.env.EVIDENCE.get(key);if(!obj)return c.notFound();return new Response(obj.body,{headers:{'Content-Type':'image/png','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
});
app.all('/api/*',c=>c.json({error:'API không tồn tại.'},404));
app.all('*',c=>c.env.ASSETS.fetch(c.req.raw));
app.onError((err,c)=>{console.error('AWT request error',err.message);return c.json({error:'Lỗi hệ thống. Kiểm tra Worker logs.'},500)});
async function consumeRun(env,id,attempts){
  const r=await getRun(env.DB,id);if(!r||['completed','partial','failed'].includes(r.status))return;
  const target=validateTarget(r.target_url,splitHosts(env.ALLOWED_HOSTS));
  const token=crypto.randomUUID();
  await env.DB.prepare("UPDATE runs SET status='running',attempt_token=?,updated_at=?,error=NULL WHERE id=? AND status IN ('queued','running')").bind(token,now(),id).run();
  let browser;
  try{
    browser=await launch(env.BROWSER);
    const result=await (r.config.retestPlan?runTargeted:runScan)({browser,target,config:r.config,allowOld:raw=>{try{return !!validateTarget(raw,splitHosts(env.ALLOWED_HOSTS));}catch{return false;}},assetHosts:splitHosts(env.ASSET_HOSTS),saveScreenshot:async(buf,meta)=>{const key=`runs/${id}/${token}/${meta.index}-${meta.device}.png`;await env.EVIDENCE.put(key,buf,{httpMetadata:{contentType:'image/png'}});return key;},onProgress:async()=>{await env.DB.prepare('UPDATE runs SET updated_at=? WHERE id=? AND attempt_token=?').bind(now(),id,token).run();}});
    if(r.previous_id&&!r.config.retestPlan){const old=await getRun(env.DB,r.previous_id);if(old?.result&&!old.result.retest){result.comparison=compareRuns(old.result,result);result.groupComparison=compareIssueGroups(old.result,result);}}
    await env.DB.prepare('UPDATE runs SET status=?,result_json=?,updated_at=?,error=NULL WHERE id=? AND attempt_token=?').bind(result.partial?'partial':'completed',JSON.stringify(result),now(),id,token).run();
  }catch(e){
    console.error('AWT run failed',id,String(e.message||e).slice(0,300));
    if(attempts>=3){await env.DB.prepare("UPDATE runs SET status='failed',error=?,updated_at=? WHERE id=? AND attempt_token=?").bind('Không hoàn thành sau các lần thử. Kiểm tra Browser Run, D1 và R2.',now(),id,token).run();return;}
    await env.DB.prepare("UPDATE runs SET status='queued',error=?,updated_at=? WHERE id=? AND attempt_token=?").bind('Lỗi môi trường, Queue sẽ thử lại.',now(),id,token).run();throw e;
  }finally{if(browser)await browser.close().catch(()=>{});}
}
export default {fetch:app.fetch,async queue(batch,env){for(const message of batch.messages){const id=message.body?.runId;if(!safeId(id)){message.ack();continue;}try{if(batch.queue==='auto-web-testing-dlq'){await env.DB.prepare("UPDATE runs SET status='failed',error=?,updated_at=? WHERE id=? AND status IN ('queued','running')").bind('Tác vụ đã vượt số lần thử lại.',now(),id).run();}else await consumeRun(env,id,message.attempts);message.ack();}catch(e){console.error('AWT queue error',String(e.message||e).slice(0,200));message.retry({delaySeconds:30});}}}};
