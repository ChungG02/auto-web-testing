import test from 'node:test';
import assert from 'node:assert/strict';
import {parseDeviceArgs,scanConfig} from '../packages/core/policy.mjs';
import {discoverSitemaps} from '../packages/core/discovery.mjs';
import {runScan} from '../packages/core/engine.mjs';
import {record,issueBreakdown,issueCategory,summarize,evaluateSnapshot} from '../packages/core/rules.mjs';
import {markdownReport} from '../packages/core/report.mjs';
const root='https://test.example/';
const urls=values=>`<urlset>${values.map(v=>`<url><loc>${v}</loc></url>`).join('')}</urlset>`;
const index=values=>`<sitemapindex>${values.map(v=>`<sitemap><loc>${v}</loc></sitemap>`).join('')}</sitemapindex>`;
const res=body=>new Response(body);
const makeUrls=(n,start=0)=>Array.from({length:n},(_,i)=>root+'products/p'+(start+i));
test('CLI accepts comma, whitespace and separate arguments (PowerShell)',()=>{
 for(const args of [['desktop,mobile'],['desktop mobile'],['desktop','mobile'],[' desktop,  mobile ']]) assert.deepEqual(scanConfig({devices:parseDeviceArgs(['--devices',...args,'--max-pages','3'])}).devices,['desktop','mobile']);
 assert.deepEqual(parseDeviceArgs([]),['desktop','mobile']);
 assert.throws(()=>scanConfig({devices:parseDeviceArgs(['--devices','--max-pages','3'])}));
 assert.throws(()=>scanConfig({devices:parseDeviceArgs(['--devices','desktop,watch'])}));
});
test('discovery configuration independent of page cap and backward compatible',()=>{
 assert.equal(scanConfig({}).maxDiscoveryUrls,500);
 for(const limit of [500,2000,5000,10000]) assert.equal(scanConfig({maxPages:3,maxDiscoveryUrls:limit}).maxDiscoveryUrls,limit);
 for(const limit of [0,501,10001,1e9,null,'bad']) assert.throws(()=>scanConfig({maxDiscoveryUrls:limit}));
 assert.throws(()=>scanConfig({maxPages:6,maxDiscoveryUrls:10000}));
});
test('read >500 valid URLs across batches, deduplicate and retain safety rules',async()=>{
 const out=await discoverSitemaps(root,{maxDiscoveryUrls:2000,fetcher:async()=>res(urls([...makeUrls(600),...makeUrls(1500),root+'logout','https://else.test/p',root+'a?q=1']))});
 assert.equal(out.urls.length,1500);assert.equal(out.capped,false);assert.equal(out.limits.batchSize,250);
});
test('10k configured cap on a large URL set, reports a limit',async()=>{
 const out=await discoverSitemaps(root,{maxDiscoveryUrls:10000,fetcher:async()=>res(urls(makeUrls(10020)))});
 assert.equal(out.urls.length,10000);assert.equal(out.capped,true);assert(out.reasons.includes('url-limit'));
});
test('large sitemap file count stays bounded, no redirect or off-origin expansion',async()=>{
 const calls=[];const out=await discoverSitemaps(root,{maxDiscoveryUrls:2000,fetcher:async(u,o)=>{calls.push(u);assert.equal(o.redirect,'manual');assert(u.startsWith(root));return res(u.endsWith('/sitemap.xml')?index(['https://else.test/s.xml',...Array.from({length:30},(_,i)=>root+`s${i}.xml`)]):urls([root+'products/'+calls.length]));}});
 assert(calls.length<=12);assert(out.capped);assert(out.reasons.includes('sitemap-file-limit'));
});
test('oversized sitemap body is rejected rather than partially accepted',async()=>{
 const out=await discoverSitemaps(root,{maxDiscoveryUrls:10000,fetcher:async()=>res('x'.repeat(2*1024*1024+1))});
 assert.equal(out.parsed,0);assert.equal(out.urls.length,0);assert(out.reasons.includes('read-failed'));
});
test('aggregate byte budget limits the number of sitemap bodies read',async()=>{
 const large='<!--'+'x'.repeat(1900000)+'-->'+urls([root+'contact']);let calls=0;
 const out=await discoverSitemaps(root,{maxDiscoveryUrls:10000,fetcher:async u=>{calls++;return res(u.endsWith('/sitemap.xml')?index(Array.from({length:15},(_,i)=>root+`s${i}.xml`)):large);}});
 assert(calls<10);assert(out.capped);assert(out.reasons.includes('byte-limit'));
});
test('discovery cap includes target, browser visits remain independently bounded',async()=>{
 let current;const visits=[];const page={on(){},goto:async url=>{current=url;visits.push(url);return {status:()=>200}},url:()=>current,waitForTimeout:async()=>{},evaluate:async()=>({title:'Title',description:'Desc',h1:1,lang:'vi',overflow:0,offenders:[],broken:[],pendingImages:0,missingAlt:[],dcl:10,links:[root+'contact']})};
 const browser={newContext:async()=>({route:async()=>{},newPage:async()=>page,close:async()=>{}})};
 const result=await runScan({browser,target:root,config:{maxPages:2,devices:['desktop','mobile'],maxDiscoveryUrls:2000},sitemapFetcher:async()=>res(urls(makeUrls(2100)))});
 assert.equal(result.discovery.discovered,2000);assert.equal(result.discovery.scanned,2);assert.equal(result.discovery.maxUrls,2000);assert.equal(visits.length,4);assert.equal(result.discovery.remaining,1998);
});
test('separate environment reviews without changing score or raw counts, including legacy records',()=>{
 const checks=[record('SEO-001','PASS','',''),record('PERF-001','REVIEW','',''),{...record('ERR-003','REVIEW','',''),category:'Độ ổn định'},{...record('SYS-001','REVIEW','',''),category:'Môi trường'},record('ERR-002','FAIL','','')];
 const s=summarize([{url:root,checks}]);assert.deepEqual(issueBreakdown(checks),{websiteFailures:1,websiteReviews:1,environment:2});assert.equal(s.score,50);assert.equal(s.counts.REVIEW,3);assert.equal(issueCategory(checks[2]),'Môi trường kiểm thử');assert.equal(s.categories['Môi trường kiểm thử'],2);
});
test('blocked-only image review attributed to environment, mixed image failure retained',()=>{
 const img={src:root+'bad.png',selector:'#a',state:'Failed'},snap={broken:[img],pendingImages:0,overflow:0,offenders:[],missingAlt:[],dcl:10};const logs={errors:[],http:[],failed:[],blocked:[img.src]};
 const a=evaluateSnapshot(snap,logs).find(c=>c.id==='UI-001');assert.equal(a.status,'REVIEW');assert.equal(a.source,'environment');
 const b=evaluateSnapshot({...snap,broken:[img,{...img,src:root+'other.png'}]},logs).find(c=>c.id==='UI-001');assert.equal(b.status,'FAIL');assert.notEqual(b.source,'environment');
});
test('local Markdown relative evidence link, legacy Cloudflare evidence kept and review split',()=>{
 const checks=[{...record('ERR-003','REVIEW','',''),category:'Độ ổn định',url:root,device:'desktop'}];const results=[{url:root,device:'desktop',checks,screenshot:'0-desktop.png'}];const result={results,summary:summarize(results),discovery:{discovered:1},limitations:[]};const run={project:'P',target_url:root,status:'completed',result};
 const local=markdownReport({...run,id:'local'});assert.match(local,/Playwright Local/);assert.match(local,/\[0-desktop\.png\]\(\.\/0-desktop\.png\)/);assert.doesNotMatch(local,/Dashboard có xác thực/);assert.match(local,/giới hạn\/môi trường kiểm thử: 1/);
 results[0].screenshot='runs/id/token/0-desktop.png';const cloud=markdownReport({...run,id:'remote-id'});assert.match(cloud,/Dashboard có xác thực/);assert.doesNotMatch(cloud,/ảnh cùng thư mục báo cáo Local/);
});
