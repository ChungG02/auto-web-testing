import {groupIssues,qualityMetrics} from './issue-management.mjs';
import {record,summarize,evaluateSnapshot} from './rules.mjs';
import {canRequest,VIEWPORTS} from './policy.mjs';
import {readPageSnapshot} from './engine.mjs';
import {probeLinks} from './universal.mjs';
export const RETEST_LIMITS=Object.freeze({groups:5,visits:9,cases:30,linkRequests:12});
const terminal=s=>['completed','partial'].includes(s);
const pageRules=new Set(['LINK-001','SEO-001','SEO-002','SEO-003','SEO-004','SEO-006','I18N-001','I18N-002','RES-001','RES-002']);
const domRules=new Set(['UI-002','UI-003','A11Y-001','UI-001','RES-001','FUNC-001','FUNC-002','SEO-005']);
const netRules=new Set(['ERR-002','ERR-003','ERR-004']);
const str=(s,n=1200)=>typeof s==='string'?s.slice(0,n):'';
const same=(a,b)=>a===b;
export function buildRetestPlan(run,keys,maxPages=5,occurrenceIndex=null){
 if(!run?.result||!terminal(run.status)||run.config?.retestPlan||run.result.retest)throw Error('Chọn một lượt quét đầy đủ đã kết thúc, không phải lượt retest riêng.');
 if(!Array.isArray(keys)||!keys.length||keys.length>RETEST_LIMITS.groups||keys.some(k=>typeof k!=='string'||k.length>8192)||new Set(keys).size!==keys.length)throw Error('Chọn 1–5 nhóm vấn đề khác nhau.');
 if(occurrenceIndex!==null&&(!Number.isInteger(occurrenceIndex)||occurrenceIndex<0||keys.length!==1))throw Error('Chỉ chọn một lượt ảnh hưởng của một nhóm.');
 const groups=groupIssues(run.result.results),cases=[],totalByKey={};
 for(const key of keys){const g=groups.find(x=>x.key===key);if(!g)throw Error('Không tìm thấy nhóm vấn đề gốc.');
  totalByKey[key]=g.occurrences.reduce((n,o)=>n+Math.max(1,o.elements.length),0);
  if(occurrenceIndex!==null&&occurrenceIndex>=g.occurrences.length)throw Error('Không tìm thấy lượt ảnh hưởng.');
  for(const o of occurrenceIndex===null?g.occurrences:[g.occurrences[occurrenceIndex]]){const p=run.result.results.find(x=>x.url===o.url&&x.device===o.device);
   if(!VIEWPORTS[o.device]||!canRequest(o.url,'GET',run.target_url,[],true))throw Error('URL hoặc thiết bị nguồn ngoài phạm vi.');
   for(const e of o.elements.length?o.elements:[null]){
    let mode='unsupported';
    if(g.id==='LINK-002'&&e?.url&&canRequest(e.url,'GET',run.target_url,[],true)&&e.url!==o.url&&e.url!==run.target_url)mode='link';
    else if(netRules.has(g.id)&&e?.url&&e.url.length<=2048)mode='network';
    else if(domRules.has(g.id)&&e?.selector&&e.selector.length<=2048&&!o.advanced)mode='dom';
    else if(pageRules.has(g.id)&&!o.advanced&&(!e||g.id==='SEO-004'||g.id==='SEO-006'))mode='page';
    cases.push({key,id:g.id,mode,url:o.url,device:o.device,viewport:o.viewport||VIEWPORTS[o.device],finalUrl:p?.finalUrl||o.url,selector:str(e?.selector,2048),resource:str(e?.url,2048),tag:str(e?.tag,40),textSample:str(e?.textSample,160),before:{status:o.status,actual:str(o.actual),element:e||null,screenshot:o.screenshot||p?.screenshot||null,...(o.details?{details:o.details}:{})},expected:str(o.expected)});
   }
  }
 }
 const visits=new Set(cases.map(c=>JSON.stringify([c.url,c.device]))),pages=new Set(cases.map(c=>c.url));
 if(!cases.length||cases.length>RETEST_LIMITS.cases||visits.size>RETEST_LIMITS.visits||pages.size>Math.min(5,Math.max(1,Number(maxPages)||5)))throw Error('Mẫu retest vượt giới hạn (30 đối tượng, 9 lượt trang/thiết bị và giới hạn trang). Hãy chọn ít nhóm hơn.');
 return {sourceRunId:run.id,keys,cases,totalByKey};
}
// Browser-serialized read-only check. Missing/moved/changed identity is not PASS.
export function inspectRetestElement({id,selector,tag,textSample,resource}){
 let matches;try{matches=document.querySelectorAll(selector);}catch{return {status:'SKIP',actual:'Selector không hợp lệ.'};}
 if(matches.length!==1)return {status:'SKIP',actual:'Không tìm thấy duy nhất đối tượng gốc.'};
 const el=matches[0],r=el.getBoundingClientRect(),s=getComputedStyle(el);
 if((tag&&el.tagName.toLowerCase()!==tag)||(textSample&&!el.textContent.trim().startsWith(textSample)))return {status:'SKIP',actual:'Không xác nhận được danh tính phần tử gốc.'};
 if(!r.width||!r.height||r.bottom<=0||r.top>=innerHeight||r.right<=0||r.left>=innerWidth||s.visibility==='hidden'||s.display==='none'||s.opacity==='0'||el.closest('[hidden],[aria-hidden=true]'))return {status:'SKIP',actual:'Đối tượng không hiển thị trong viewport gốc.'};
 const x=(Math.max(0,r.left)+Math.min(innerWidth,r.right))/2,y=(Math.max(0,r.top)+Math.min(innerHeight,r.bottom))/2;
 const box={x:Math.max(0,r.left)/innerWidth,y:Math.max(0,r.top)/innerHeight,width:(Math.min(innerWidth,r.right)-Math.max(0,r.left))/innerWidth,height:(Math.min(innerHeight,r.bottom)-Math.max(0,r.top))/innerHeight};
 const element={selector,tag:el.tagName.toLowerCase(),kind:'element',box};
 if(id==='RES-001'){const overflow=Math.max(0,Math.max(document.documentElement.scrollWidth,document.body?.scrollWidth||0)-document.documentElement.clientWidth);return {status:overflow<=2?'PASS':'REVIEW',actual:`Tràn ngang toàn trang: ${overflow} px; đối tượng gốc còn hiển thị.`,element};}
 if(id==='UI-002'){const css={scrollWidth:el.scrollWidth,clientWidth:el.clientWidth,scrollHeight:el.scrollHeight,clientHeight:el.clientHeight,overflowX:s.overflowX,overflowY:s.overflowY,textOverflow:s.textOverflow,lineClamp:s.webkitLineClamp};const clipped=(['hidden','clip'].includes(s.overflowX)&&el.scrollWidth>el.clientWidth+3)||(['hidden','clip'].includes(s.overflowY)&&el.scrollHeight>el.clientHeight+3);return {status:clipped?'REVIEW':'PASS',actual:clipped?'Vẫn có dấu hiệu clipping tại đối tượng gốc.':'Không còn dấu hiệu clipping theo quy tắc tại đối tượng gốc.',element:{...element,css}};}
 if(id==='UI-003'){const hit=document.elementFromPoint(x,y);if(!hit||s.pointerEvents==='none'||el.disabled)return {status:'SKIP',actual:'Không đủ bằng chứng hit-test.'};const covered=!el.contains(hit)&&!hit.contains(el);return {status:covered?'REVIEW':'PASS',actual:covered?'Điểm giữa vẫn có dấu hiệu bị che.':'Hit-test tại đối tượng gốc không còn dấu hiệu che.',element:{...element,hitTag:hit.tagName.toLowerCase()}};}
 if(id==='FUNC-001'){
  if(el.tagName!=='A'||!resource||el.href!==resource)return {status:'SKIP',actual:'Liên kết fragment gốc không khớp.'};
  try{const u=new URL(el.href),here=new URL(location.href);if(u.origin!==here.origin||u.pathname!==here.pathname||u.search!==here.search||u.hash.length<=1)return {status:'SKIP',actual:'Fragment không cùng trang.'};const target=decodeURIComponent(u.hash.slice(1));const ok=!!document.getElementById(target)||document.getElementsByName(target).length>0;return {status:ok?'PASS':'REVIEW',actual:ok?'Đích fragment tồn tại.':'Đích fragment vẫn thiếu.',element:{...element,url:el.href}};}catch{return {status:'SKIP',actual:'Không xác nhận được fragment.'};}
 }
 if(id==='FUNC-002'){if(el.tagName!=='FORM')return {status:'SKIP',actual:'Form gốc không khớp.'};const ok=[...el.elements].some(c=>c.type==='submit'||c.type==='image');return {status:ok?'PASS':'REVIEW',actual:ok?'Form có điều khiển gửi native.':'Form vẫn thiếu điều khiển gửi native.',element};}
 if(id==='SEO-005'){const headings=[...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].slice(0,500).filter(e=>!e.closest('[hidden],[aria-hidden=true]')&&getComputedStyle(e).display!=='none');const i=headings.indexOf(el);if(i<=0)return {status:'SKIP',actual:'Không xác nhận được heading trước đối tượng gốc.'};const prev=Number(headings[i-1].tagName[1]),cur=Number(el.tagName[1]);return {status:cur<=prev+1?'PASS':'REVIEW',actual:`H${prev} → H${cur}`,element};}
 if(el.tagName!=='IMG'||(resource&&(el.currentSrc||el.src)!==resource))return {status:'SKIP',actual:'Ảnh gốc không còn khớp.'};
 if(id==='A11Y-001')return {status:el.hasAttribute('alt')?'PASS':'FAIL',actual:el.hasAttribute('alt')?'Ảnh gốc có thuộc tính alt.':'Ảnh gốc vẫn thiếu alt.',element};
 if(id==='UI-001')return {status:el.complete&&el.naturalWidth>0?'PASS':'REVIEW',actual:el.complete&&el.naturalWidth>0?'Ảnh gốc đã giải mã thành công.':'Chưa xác nhận ảnh gốc tải thành công.',element};
 return {status:'SKIP',actual:'Quy tắc chưa hỗ trợ xác nhận riêng.'};
}
export function outcomeFor(rows){if(!rows.length||rows.some(x=>x.status==='FAIL'))return rows.some(x=>x.status==='FAIL')?'persisting':'unconfirmed';if(rows.some(x=>x.status==='REVIEW'))return 'review';return rows.every(x=>x.status==='PASS')?'verified_pass':'unconfirmed';}
export function retestOutcomes(plan,rows){return plan.keys.map(key=>{const cases=rows.filter(r=>r.key===key),expected=plan.totalByKey?.[key]??plan.cases.filter(c=>c.key===key).length;const observed=outcomeFor(cases);return {key,id:plan.cases.find(c=>c.key===key)?.id,outcome:cases.length===expected||['persisting','review'].includes(observed)?observed:'unconfirmed',tested:cases.length,expected};});}
// A newer positive finding after a verified retest is a recurrence signal, not a confirmed defect if REVIEW.
export function lifecycleFor(groups,history,run){return groups.map(g=>{const matching=history.filter(h=>h.outcome?.key===g.key&&h.status==='completed').sort((a,b)=>String(b.updated_at).localeCompare(String(a.updated_at)));const last=matching[0];const observedAfter=last?.outcome.outcome==='verified_pass'&&String(run.created_at)>String(last.updated_at);return {key:g.key,state:observedAfter?(g.status==='FAIL'?'reopened_failure':'reappeared_review'):last?.outcome.outcome||'not_retested',lastRunId:last?.id||null,updatedAt:last?.updated_at||null};});}
export async function runTargeted({browser,target,config,assetHosts=[],saveScreenshot=async()=>null,onProgress=async()=>{},fixtureHandler=null,linkFetcher=globalThis.fetch}){
 const plan=config.retestPlan;if(!plan?.cases?.length||plan.cases.length>RETEST_LIMITS.cases||!Array.isArray(plan.keys)||!plan.keys.length||plan.keys.length>RETEST_LIMITS.groups)throw Error('Retest plan không hợp lệ.');
 const pairs=new Map();for(const c of plan.cases){if(!VIEWPORTS[c.device]||!canRequest(c.url,'GET',target,[],true))throw Error('Retest ngoài phạm vi.');const k=JSON.stringify([c.url,c.device]);if(!pairs.has(k))pairs.set(k,[]);pairs.get(k).push(c);}
 if(pairs.size>RETEST_LIMITS.visits)throw Error('Retest vượt ngân sách lượt truy cập.');
 const results=[],rows=[],cache=new Map(),budget={left:RETEST_LIMITS.linkRequests};let linkTime=24000;
 for(const cases of pairs.values()){
  const {url,device}=cases[0],viewport=VIEWPORTS[device],p={url,device,viewport,checks:[],screenshot:null,finalUrl:null};let context,page,snapshot,status,problem;const network=new Map(),blocked=new WeakSet();
  try{context=await browser.newContext({viewport,serviceWorkers:'block',acceptDownloads:false});await context.route('**/*',route=>{const req=route.request();if(!canRequest(req.url(),req.method(),target,assetHosts,req.isNavigationRequest())){blocked.add(req);if(network.size<2000||network.has(req.url()))network.set(req.url(),{state:'Blocked',reason:'Chính sách kiểm thử'});return route.abort('blockedbyclient');}return fixtureHandler?fixtureHandler(route):route.continue();});if(typeof context.routeWebSocket==='function')await context.routeWebSocket('**/*',ws=>ws.close());page=await context.newPage();context.on('page',p=>{if(p!==page)p.close().catch(()=>{});});page.on('requestfinished',req=>{const n=network.get(req.url());if(n?.state==='Response')network.set(req.url(),{...n,finished:true});});page.on('response',res=>{if(network.size<2000||network.has(res.url()))network.set(res.url(),{state:'Response',status:res.status()});});page.on('requestfailed',req=>{if(!blocked.has(req)&&(network.size<2000||network.has(req.url())))network.set(req.url(),{state:'Network failed',reason:str(req.failure()?.errorText)});});const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:20000});p.finalUrl=page.url();status=response?.status();if(!canRequest(p.finalUrl,'GET',target,assetHosts,true))throw Error('Redirect ngoài phạm vi.');if(status>=200&&status<300){await page.waitForTimeout(700);snapshot=await page.evaluate(readPageSnapshot);if(snapshot.pendingImages){await page.waitForTimeout(1200);snapshot=await page.evaluate(readPageSnapshot);}}p.screenshot=await saveScreenshot(await page.screenshot({timeout:7000,scale:'css'}),{url,device,index:results.length});}catch(e){problem=str(e.message,300);p.evidenceError=problem;}
  for(const c of cases){let obs={status:'SKIP',actual:'Quy tắc chưa hỗ trợ xác nhận riêng; cần quét đầy đủ hoặc review.',skipReason:'NOT_APPLICABLE'};
   try{
    if(problem)obs={status:'SKIP',actual:problem,skipReason:'ACTION_INCOMPLETE'};
    else if(c.viewport?.width!==viewport.width||c.viewport?.height!==viewport.height)obs={status:'SKIP',actual:'Viewport gốc khác viewport hiện tại.',skipReason:'STATE_UNAVAILABLE'};
    else if(c.mode==='link'&&(!snapshot||!same(p.finalUrl,c.finalUrl)))obs={status:'SKIP',actual:'Trang nguồn không khớp điều kiện gốc.',skipReason:'STATE_UNAVAILABLE'};
    else if(c.mode==='link'){const started=Date.now();const a=await probeLinks({links:[c.resource],target,base:url,cache,budget,fetcher:linkFetcher,maxNew:1,maxRequests:4,deadline:started+Math.min(8000,linkTime),retryTransient:true});linkTime=Math.max(0,linkTime-(Date.now()-started));const v=a.rows.find(x=>x.url===c.resource);obs=v?{status:v.state,actual:`${v.url} · ${v.reason}`,element:v}:{status:'SKIP',actual:'URL đích chưa được thử.',skipReason:'BUDGET_EXHAUSTED'};}
    else if(c.id==='LINK-001'&&c.mode==='page'&&status){obs={status:status>=200&&status<300&&same(p.finalUrl,c.finalUrl)?'PASS':status>=400?'FAIL':'REVIEW',actual:`HTTP ${status} → ${p.finalUrl}`};}
    else if(!snapshot||!same(p.finalUrl,c.finalUrl))obs={status:'SKIP',actual:'Trang hoặc URL cuối không khớp điều kiện gốc.',skipReason:'STATE_UNAVAILABLE'};
    else if(c.mode==='dom')obs=await page.evaluate(inspectRetestElement,c);
    else if(c.mode==='network'){const n=network.get(c.resource);obs=!n?{status:'SKIP',actual:'Request gốc không xuất hiện; không xác nhận đã sửa.',skipReason:'NO_SAMPLE'}:{status:n.state==='Response'&&n.finished&&n.status>=200&&n.status<300?'PASS':'REVIEW',actual:`${n.state} ${n.status??n.reason??''}`,element:{url:c.resource,state:n.state,httpStatus:n.status??null,reason:n.reason}};}
    else if(c.mode==='page'){const v=evaluateSnapshot(snapshot,{errors:[],http:[],failed:[],blocked:[]},{desktopOnly:true}).find(x=>x.id===c.id);if(v)obs={status:v.status,actual:v.actual,element:v.elements?.[0],...(c.id==='SEO-004'&&snapshot.universal?.canonicalDetails?{details:snapshot.universal.canonicalDetails}:{})};}
   }catch(e){obs={status:'SKIP',actual:str(e.message,300),skipReason:'ACTION_INCOMPLETE'};}
   if(obs.status==='PASS'&&!p.screenshot)obs={status:'SKIP',actual:'Không lưu được ảnh sau kiểm thử; chưa đủ bằng chứng.',skipReason:'ACTION_INCOMPLETE'};
   const row={...c,status:obs.status,actual:obs.actual,after:{screenshot:p.screenshot,element:obs.element||null,actual:obs.actual,...(obs.details?{details:obs.details}:{})},...(obs.status==='SKIP'?{skipReason:obs.skipReason||'STATE_UNAVAILABLE'}:{})};rows.push(row);p.checks.push(record(c.id,obs.status,obs.actual,c.expected,{url,device,viewport,screenshot:p.screenshot,source:obs.element?.source||(obs.element?.state==='Blocked'?'environment':undefined),...(obs.status==='SKIP'?{skipReason:row.skipReason}:{}),elements:obs.element?[obs.element]:[]}));
  }
  if(context)await context.close().catch(()=>{});results.push(p);await onProgress({visits:results.length});
 }
 const partial=results.some(p=>p.evidenceError),out={version:'0.5.0-dev.1',target,config,results,summary:summarize(results),partial,discovery:{method:'targeted-retest',discovered:0,scanned:new Set(results.map(x=>x.url)).size,capped:true},retest:{sourceRunId:plan.sourceRunId,rows,outcomes:retestOutcomes(plan,rows)},limitations:['Retest riêng: chỉ đối tượng được chọn; không đại diện chất lượng toàn website. Không xác nhận nếu thiếu đối tượng, ảnh hoặc điều kiện gốc. Không thực hiện nghiệp vụ hoặc gửi form.']};out.summary.quality=qualityMetrics(out);return out;
}
