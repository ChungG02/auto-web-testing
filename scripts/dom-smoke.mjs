import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {readPageSnapshot} from '../packages/core/engine.mjs';
import {evaluateSnapshot,compareRuns,summarize} from '../packages/core/rules.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const dir=resolve(process.env.SMOKE_DIR||'reports/dom-smoke');await mkdir(dir,{recursive:true});
try{const page=await browser.newPage({viewport:{width:390,height:844}});const results=[];
for(const fixed of [false,true]){await page.setContent(`<!doctype html><html ${fixed?'lang="vi"':''}><head>${fixed?'<title>Fixed</title><meta name="description" content="Fixed">':''}<style>body{margin:0}</style></head><body>${fixed?'<h1>Fixed</h1>':'<p>Missing heading</p>'}<div id="wide" style="width:${fixed?'100%':'650px'};height:70px;background:#f8b4b4">Responsive content</div></body></html>`);const snap=await page.evaluate(readPageSnapshot);const checks=evaluateSnapshot(snap,{errors:[],http:[],failed:[],blocked:[]},{desktopOnly:true}).map(x=>({...x,url:'https://fixture.example/',device:'mobile'}));const result={url:'https://fixture.example/',device:'mobile',checks};results.push({results:[result],summary:summarize([result])});await page.screenshot({path:resolve(dir,fixed?'dom-after.png':'dom-before.png')});}
assert.equal(results[0].results[0].checks.find(x=>x.id==='RES-001').status,'FAIL');assert.equal(results[1].results[0].checks.find(x=>x.id==='RES-001').status,'PASS');const comparison=compareRuns(...results);assert.equal(comparison.fixed.length,5);await writeFile(resolve(dir,'dom-result.json'),JSON.stringify({before:results[0],after:results[1],comparison},null,2));console.log('CHROMIUM DOM SMOKE PASS; fixed:',comparison.fixed.length);
}finally{await browser.close()}
