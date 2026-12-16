import {AI_LIMITS,issueSelection,requestAI,aiStatus} from '../packages/core/ai-review.mjs';
import {releaseGate} from '../packages/core/release-gate.mjs';
import {validateLighthouse} from '../packages/core/lighthouse-import.mjs';
const now=()=>new Date().toISOString();
async function readBody(c,max=16000){const raw=await c.req.text();if(raw.length>max)throw Error('Dữ liệu vượt giới hạn.');return JSON.parse(raw);}
export function installIntelligentRoutes(app,getRun,{fetcher=globalThis.fetch}={}){
 // Access is checked by the v0.5 explicit route manifest before these handlers.
 app.get('/api/runs/:id/intelligence',async c=>{
  const run=await getRun(c.env.DB,c.req.param('id'));if(!run?.result||run.result.retest)return c.notFound();
  const db=c.env.DB;const {results:batches}=await db.prepare('SELECT id,state,response_json,error,created_at,updated_at FROM ai_review_batches WHERE run_id=? ORDER BY created_at DESC LIMIT 5').bind(run.id).all();
  const {results:lh}=await db.prepare('SELECT summary_json,imported_at FROM lighthouse_imports WHERE run_id=? ORDER BY url,device LIMIT 30').bind(run.id).all();
  return c.json({gate:releaseGate(run),...aiStatus(c.env),batches:batches.map(b=>({id:b.id,state:b.state,response:b.response_json?JSON.parse(b.response_json):null,error:b.error,createdAt:b.created_at,updatedAt:b.updated_at})),lighthouse:lh.map(x=>({...JSON.parse(x.summary_json),importedAt:x.imported_at}))});
 });
 app.post('/api/runs/:id/ai-review',async c=>{
  const actor=c.get('teamUser');if(actor.role!=='admin')return c.json({error:'Chỉ Admin được gửi dữ liệu tới AI.'},403);
  const config=aiStatus(c.env);if(!config.aiConfigured)return c.json({error:config.aiConfigError},409);
  const db=c.env.DB,run=await getRun(db,c.req.param('id'));if(!run?.result)return c.notFound();
  let selection;try{const input=await readBody(c);if(input?.consent!==true||input.provider!==config.aiProvider)throw Error('Cần xác nhận đúng nhà cung cấp AI hiện tại. Tải lại màn hình nếu cấu hình đã thay đổi.');selection=issueSelection(run,input.indices);}catch(e){return c.json({error:e.message},400);}
  const id=crypto.randomUUID(),time=now(),day=new Date(Date.now()-86400000).toISOString(),stale=new Date(Date.now()-120000).toISOString();
  // Bound costs globally and per run. Failed calls count too; no automatic retry.
  await db.prepare("UPDATE ai_review_batches SET state='failed',error='Phiên phân tích hết hạn.',updated_at=? WHERE state='pending' AND created_at<?").bind(time,stale).run();
  const reserved=await db.prepare("INSERT INTO ai_review_batches(id,run_id,actor_id,state,selection_json,created_at,updated_at) SELECT ?,?,?,'pending',?,?,? WHERE (SELECT COUNT(*) FROM ai_review_batches WHERE run_id=?)<? AND (SELECT COUNT(*) FROM ai_review_batches WHERE created_at>=?)<? AND NOT EXISTS(SELECT 1 FROM ai_review_batches WHERE state='pending')").bind(id,run.id,actor.id,JSON.stringify(selection.map(x=>x.index)),time,time,run.id,AI_LIMITS.perRun,day,AI_LIMITS.perDay).run();
  if(!reserved.meta.changes)return c.json({error:'AI đang bận hoặc đã đạt giới hạn 5 lần/lượt quét, 20 lần/24 giờ.'},429);
  try{const response=await requestAI(c.env,selection,fetcher);await db.prepare("UPDATE ai_review_batches SET state='completed',response_json=?,updated_at=? WHERE id=? AND state='pending'").bind(JSON.stringify(response),now(),id).run();return c.json({id,response});}
  catch(e){const message=/^Nhà cung cấp AI trả HTTP \d{3}\.$/.test(e.message)?e.message:'AI không hoàn thành hoặc phản hồi không hợp lệ. Có thể dùng gói dữ liệu để phân tích thủ công.';await db.prepare("UPDATE ai_review_batches SET state='failed',error=?,updated_at=? WHERE id=? AND state='pending'").bind(message,now(),id).run();return c.json({error:message},502);}
 });
 app.post('/api/runs/:id/lighthouse',async c=>{
  const db=c.env.DB,run=await getRun(db,c.req.param('id'));if(!run?.result)return c.notFound();let data;try{data=validateLighthouse(await readBody(c),run);}catch(e){return c.json({error:e.message},400);}
  await db.prepare('INSERT INTO lighthouse_imports(run_id,url,device,summary_json,imported_by,imported_at) VALUES(?,?,?,?,?,?) ON CONFLICT(run_id,url,device) DO UPDATE SET summary_json=excluded.summary_json,imported_by=excluded.imported_by,imported_at=excluded.imported_at').bind(run.id,data.requestedUrl,data.device,JSON.stringify(data),c.get('teamUser').id,now()).run();return c.json({ok:true});
 });
}
