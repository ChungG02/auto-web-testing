import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {runAdvanced} from '../packages/core/advanced-browser.mjs';
import {record} from '../packages/core/rules.mjs';
import {canRequest} from '../packages/core/policy.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const dir=resolve(process.env.SMOKE_DIR||'reports/advanced-smoke');await mkdir(dir,{recursive:true});
const target='https://fixture.example/';
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
try{
 for(const broken of [true,false]){
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',acceptDownloads:false});
  try{
   assert.equal(typeof context.routeWebSocket,'function','Playwright version must support routeWebSocket');
   await context.routeWebSocket('**/*',ws=>ws.close());await context.route('**/*',route=>route.abort());await context.setOffline(true);
   const page=await context.newPage();await page.setContent(`<!doctype html><html><head><style>body{margin:0}header{padding:12px}button{min-height:30px}#panel[hidden]{display:none}#strip{width:${broken?'350px':'100%'};height:40px;background:lightblue}#spin{width:25px;height:25px;background:green;animation:spin 1s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}footer{margin-top:1000px}</style></head><body><header><button id="menu" type="button" aria-controls="panel" aria-expanded="false" onclick="${broken?'void 0':"this.setAttribute('aria-expanded','true');document.querySelector('#panel').hidden=false"}">Menu</button><div id="panel" hidden>Menu content</div></header><section aria-roledescription="carousel"><button type="button" aria-label="Next" id="next" onclick="${broken?'void 0':"document.querySelector('#slide1').removeAttribute('aria-current');document.querySelector('#slide2').setAttribute('aria-current','true')"}">Next</button><div id="slide1" aria-current="true">1</div><div id="slide2">2</div></section><form onsubmit="window.__submitted=true;event.preventDefault()"><input id="email" required type="email"><button type="submit">Send</button></form><div id="strip">Responsive</div><div id="spin"></div><footer>Bottom</footer></body></html>`);
   const r=await runAdvanced({page,device:'mobile',target,canRequest,record,allowActions:true,capture:async(id,timeout)=>{const filename=`${broken?'before':'after'}-${id}.png`;await page.screenshot({path:resolve(dir,filename),timeout});return filename;}});
   const status=id=>r.checks.find(c=>c.id===id)?.status;
   for(const id of ['FUNC-003','FUNC-006','RES-003'])assert.equal(status(id),broken?'REVIEW':'PASS',JSON.stringify(r.checks));
   assert.equal(status('FUNC-005'),'PASS');assert.equal(status('ANIM-001'),'PASS');assert.equal(status('FUNC-004'),'SKIP');assert.equal(r.actions,2);assert.equal(page.viewportSize().width,390);assert.equal(await page.evaluate(()=>!!window.__submitted),false);
   await writeFile(resolve(dir,broken?'before.json':'after.json'),JSON.stringify(r,null,2));
  }finally{await context.close();}
 }
 console.log('ADVANCED BROWSER DOM SMOKE PASS (menu/carousel/overflow before-after, form, animation, isolation)');
}finally{await browser.close();}
