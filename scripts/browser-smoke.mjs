import { mkdir,writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { runScan } from '../packages/core/engine.mjs';
import { compareRuns } from '../packages/core/rules.mjs';
import { markdownReport } from '../packages/core/report.mjs';
// The optional environment path allows an existing Playwright installation in CI.
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
let fixed=false;
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aKf0AAAAASUVORK5CYII=','base64');
const target='https://fixture.example/';
async function fixtureHandler(route){
 const path=new URL(route.request().url()).pathname;
 if(path==='/missing'||path==='/bad.png'&&!fixed)return route.fulfill({status:404,contentType:'text/html',body:'<h1>404</h1>'});
 if(path==='/bad.png')return route.fulfill({status:200,contentType:'image/png',body:png});
 if(path==='/healthy')return route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html lang="vi"><head><title>Healthy</title><meta name="description" content="Healthy"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><h1>Healthy</h1></body></html>'});
 return route.fulfill({status:200,contentType:'text/html',body:`<!doctype html><html ${fixed?'lang="vi"':''}><head><meta name="viewport" content="width=device-width, initial-scale=1">${fixed?'<title>Fixed</title><meta name="description" content="Fixed">':''}</head><body>${fixed?'<h1>Fixed</h1>':'<p>Broken</p>'}<div id="wide" style="width:${fixed?'100%':'650px'};height:30px;background:#f8b4b4">Fixture content</div><img id="bad" src="/bad.png" width="100" height="80" ${fixed?'alt="demo"':''}><a href="/healthy">Healthy</a><a href="/missing">Missing</a>${fixed?'':'<script>throw Error("fixture error")</script>'}</body></html>`});
}
let browser;const dir=resolve(process.env.SMOKE_DIR||'reports/smoke');await mkdir(dir,{recursive:true});
try{browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
const scan=async tag=>runScan({browser,target,fixtureHandler,config:{maxPages:3,devices:['desktop','mobile']},saveScreenshot:async(buf,m)=>{const name=`${tag}-${m.index}-${m.device}.png`;await writeFile(resolve(dir,name),buf);return name;}});
const a=await scan('before');if(a.summary.pages!==3)console.log(JSON.stringify(a,null,2));assert.equal(a.summary.pages,3);assert.equal(a.summary.visits,6);assert.equal(a.partial,false);const issues=a.results.flatMap(p=>p.checks);for(const id of ['UI-001','RES-001','SEO-001','SEO-002','SEO-003','I18N-001','ERR-001','LINK-001','A11Y-001'])assert(issues.some(c=>c.id===id&&c.status==='FAIL'),`Missing ${id}`);assert(a.results.some(p=>p.screenshot));
fixed=true;const b=await scan('after');const comparison=compareRuns(a,b);b.comparison=comparison;assert(comparison.fixed.length>=7,JSON.stringify(comparison));assert(comparison.persisting.length>=2);assert.equal(comparison.unconfirmed.length,0);assert.equal(b.partial,false);
for(const [tag,result] of [['before',a],['after',b]]){const run={id:'fixture-'+tag,project:'Fixture (local)',target_url:target,status:'completed',result};await writeFile(resolve(dir,tag+'.json'),JSON.stringify(run,null,2));await writeFile(resolve(dir,tag+'.md'),markdownReport(run));}
console.log('REAL CHROMIUM FIXTURE PASS');console.log(JSON.stringify({before:a.summary,after:b.summary,comparison:{fixed:comparison.fixed.length,persisting:comparison.persisting.length,unconfirmed:comparison.unconfirmed.length,newFailures:comparison.newFailures.length}},null,2));
}finally{if(browser)await browser.close()}
