// Release helpers: all decisions use stored observations, not client-provided outcomes.
export function eligibleRetestGroups(run){
 const r=run?.result?.retest,plan=run?.config?.retestPlan;
 if(run?.status!=='completed'||!r||!plan||r.sourceRunId!==plan.sourceRunId||!Array.isArray(r.rows)||!Array.isArray(r.outcomes)||!Array.isArray(plan.cases))return [];
 return (r.outcomes||[]).filter(o=>{
  const rows=r.rows.filter(x=>x.key===o.key),cases=plan.cases.filter(x=>x.key===o.key);
  const identity=x=>JSON.stringify([x.id,x.url,x.device,x.selector||'',x.resource||'',x.mode]);
  const ids=rows.map(identity).sort(),expected=cases.map(identity).sort();
  return o.outcome==='verified_pass'&&o.expected>0&&o.tested===o.expected&&rows.length===o.expected&&plan.totalByKey?.[o.key]===o.expected&&JSON.stringify(ids)===JSON.stringify(expected)&&rows.every(x=>x.status==='PASS'&&x.before?.screenshot&&x.after?.screenshot);
 });
}
export function lifecycleStats(history=[],current=[]){
 const recent=new Map();for(const h of [...history].filter(x=>x.status==='completed').sort((a,b)=>String(b.updated_at).localeCompare(String(a.updated_at))))if(h.outcome?.key&&!recent.has(h.outcome.key))recent.set(h.outcome.key,h.outcome);
 const website=[...recent.values()].filter(o=>{try{return JSON.parse(o.key)[1]!=='Môi trường kiểm thử'}catch{return false}}),verified=website.filter(o=>o.outcome==='verified_pass').length;
 const recurring=current.filter(x=>['reopened_failure','reappeared_review'].includes(x.state));
 const websiteRecurring=recurring.filter(x=>website.some(o=>o.key===x.key));
 return {groups:website.length,verified,remaining:website.filter(o=>['persisting','review'].includes(o.outcome)).length,unconfirmed:website.filter(o=>o.outcome==='unconfirmed').length,rate:website.length?Math.round(verified/website.length*10000)/100:null,environment:recent.size-website.length,reopenedFailure:websiteRecurring.filter(x=>x.state==='reopened_failure').length,reappearedReview:websiteRecurring.filter(x=>x.state==='reappeared_review').length};
}
const v=x=>x==null?'—':String(x);
export function evidenceFields(row){
 const a=row.before?.element||{},b=row.after?.element||{},pairs=[];
 const add=(label,before,after)=>{if(before!=null||after!=null)pairs.push({label,before:v(before),after:v(after)});};
 add('Trạng thái đối tượng',a.state,b.state);add('HTTP status',a.httpStatus,b.httpStatus);add('URL quan sát',a.url,b.url);add('Lý do',a.reason,b.reason);
 if(row.id==='SEO-004'){add('Số canonical',row.before?.details?.count??(/^\d+ canonical$/.test(a.state||'')?Number(a.state.split(' ')[0]):null),row.after?.details?.count);add('Canonical href',row.before?.details?.hrefs?.join(' · ')||a.url||(row.before?.details?.count===0||a.state==='0 canonical'?'(không có)':null),row.after?.details?.hrefs?.join(' · ')||(row.after?.details?.count===0?'(không có)':null));}
 for(const key of ['scrollWidth','clientWidth','scrollHeight','clientHeight','overflowX','overflowY','textOverflow','lineClamp','position','zIndex','pointerEvents'])add(key,a.css?.[key],b.css?.[key]);
 add('Phần tử che / hit-test',a.obstruction?.selector||a.obstruction?.tag,b.hitTag);
 return pairs;
}
export function regressionScript(row){
 const plan=JSON.parse(row.plan_json);if(!plan?.cases?.length||plan.keys?.length!==1||plan.keys[0]!==row.group_key||plan.sourceRunId!==row.source_run_id)throw Error('Regression plan không hợp lệ.');
 const payload=JSON.stringify(JSON.stringify({target:row.target_url,plan}));
 return `// Auto Web Testing v0.4 — lưu tại scripts/ rồi review trước khi chạy.\n// $env:AWT_REGRESSION_HOSTS="domain-duoc-cap-phep"; node --test scripts/regression-<id>.test.mjs\nimport test from 'node:test';\nimport assert from 'node:assert/strict';\nimport {mkdir,writeFile} from 'node:fs/promises';\nimport {resolve} from 'node:path';\nimport {chromium} from 'playwright';\nimport {validateTarget,splitHosts} from '../packages/core/policy.mjs';\nimport {runTargeted} from '../packages/core/targeted-retest.mjs';\nconst data=JSON.parse(${payload});\ntest('AWT regression — stored observation',async()=>{\n const target=validateTarget(data.target,splitHosts(process.env.AWT_REGRESSION_HOSTS));\n const dir=resolve('reports','regression-'+new Date().toISOString().replace(/[:.]/g,'-')); await mkdir(dir,{recursive:true});\n const browser=await chromium.launch({headless:true});\n try{const result=await runTargeted({browser,target,config:{retestPlan:data.plan},assetHosts:splitHosts(process.env.AWT_ASSET_HOSTS),saveScreenshot:async(buf,m)=>{const file=m.index+'-'+m.device+'.png';await writeFile(resolve(dir,file),buf);return file;}});\n await writeFile(resolve(dir,'report.json'),JSON.stringify(result,null,2));\n assert.equal(result.partial,false,'Retest chưa hoàn thành');\n assert.ok(result.retest.outcomes.length&&result.retest.outcomes.every(x=>x.outcome==='verified_pass'),JSON.stringify(result.retest.outcomes));\n }finally{await browser.close();}\n});\n`;
}
