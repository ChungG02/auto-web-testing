import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {readPageSnapshot} from '../packages/core/engine.mjs';
import {evaluateSnapshot} from '../packages/core/rules.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const dir=resolve(process.env.SMOKE_DIR||'reports/issue-detail-smoke');await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 await page.setContent('<html lang="vi"><body style="margin:0"><h1>Fixture</h1><img id="broken-image" src="data:image/png;base64,broken" style="display:block;width:180px;height:100px;margin-left:30px" alt="fixture"><div id="wide" style="width:650px;height:40px;background:#fee2e2">Wide</div></body></html>');
 const snap=await page.evaluate(readPageSnapshot);const checks=evaluateSnapshot(snap,{errors:[],http:[],failed:[],blocked:[]});
 const c=checks.find(x=>x.id==='UI-001');assert.equal(c.status,'FAIL');assert.equal(c.elements[0].selector,'#broken-image');assert.equal(c.elements[0].box.x,30/390);assert.equal(c.elements[0].box.width,180/390);assert.equal(checks.find(x=>x.id==='RES-001').elements[0].selector,'#wide');
 const screenshot=await page.screenshot({path:resolve(dir,'fixture-original.png')});
 const css=await readFile(new URL('../src/styles/dashboard.css',import.meta.url),'utf8');const b=c.elements[0].box;
 // Static markup using the actual Dashboard CSS, not a mounted React application.
 const markup=`<style>${css}</style><div class="content"><section class="panel"><form class="scan-form"><div class="form-row"><label>Số trang tối đa<input type="number" value="3"></label><fieldset class="device-fieldset"><legend>Thiết bị</legend><div class="device-options">${['Desktop','Tablet','Mobile'].map((x,i)=>`<label class="check"><input type="checkbox" ${i===1?'':'checked'}><span>${x}</span></label>`).join('')}</div></fieldset></div></form></section><section class="panel"><h2>Fixture evidence</h2><div class="evidence-stage" style="max-width:390px"><img src="data:image/png;base64,${screenshot.toString('base64')}"><button class="evidence-mark mark-fail" style="left:${b.x*100}%;top:${b.y*100}%;width:${b.width*100}%;height:${b.height*100}%"><span>1</span></button></div></section></div>`;
 for(const width of [1440,768,390]){await page.setViewportSize({width,height:900});await page.setContent(markup);await page.locator('.evidence-stage img').evaluate(i=>i.decode());const geometry=await page.evaluate(()=>{const r=e=>e.getBoundingClientRect();const pairs=[...document.querySelectorAll('.check')].map(x=>{const a=r(x.querySelector('input')),b=r(x.querySelector('span'));return Math.abs((a.top+a.height/2)-(b.top+b.height/2))});const i=r(document.querySelector('.evidence-stage img')),m=r(document.querySelector('.evidence-mark'));return {pairs,x:(m.left-i.left)/i.width,y:(m.top-i.top)/i.height,w:m.width/i.width,overflow:document.documentElement.scrollWidth>innerWidth};});assert(geometry.pairs.every(x=>x<=1));assert(Math.abs(geometry.x-b.x)<.002);assert(Math.abs(geometry.y-b.y)<.002);assert(Math.abs(geometry.w-b.width)<.002);assert.equal(geometry.overflow,false);await page.screenshot({path:resolve(dir,`layout-${width}.png`)});}
 await writeFile(resolve(dir,'elements.json'),JSON.stringify(c,null,2));console.log('ISSUE DETAIL DOM + CSS SMOKE PASS (1440, 768, 390)');
}finally{await browser.close();}
