import assert from 'node:assert/strict';
import {readPageSnapshot} from '../packages/core/engine.mjs';
import {evaluateSnapshot} from '../packages/core/rules.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const logs={errors:[],http:[],failed:[],blocked:[]};
 for(const fixed of [false,true]){
  await page.setContent(`<!doctype html><html lang="vi"><head><title>Fixture</title><meta name="description" content="Demo">${fixed?'<meta name="viewport" content="width=device-width"><link rel="canonical" href="https://fixture.example/">':'<meta name="robots" content="noindex">'}<script type="application/ld+json">{"@type":"Product"}</script><style>body{margin:0}.clip{width:70px;white-space:nowrap;overflow:${fixed?'visible':'hidden'}}.wrap{position:relative;width:100px;height:40px}.overlay{position:absolute;inset:0;background:#ccc}</style></head><body><h1>Fixture</h1><h${fixed?2:4}>Heading</h${fixed?2:4}><p class="clip">Text deliberately long for clipping</p><div class="wrap"><button id="cta">CTA</button>${fixed?'':'<div class="overlay"></div>'}</div><form>${fixed?'<label for="name">Name</label>':''}<input id="name" type="text">${fixed?'<button type="submit">Send</button>':''}</form></body></html>`);
  const s=await page.evaluate(readPageSnapshot);assert(s.universal.structuredTypes.includes('Product'));
  const checks=evaluateSnapshot(s,logs,{desktopOnly:true});
  for(const id of ['SEO-004','SEO-005','SEO-006','RES-002','UI-002','UI-003','A11Y-002','FUNC-002'])assert.equal(checks.find(c=>c.id===id).status,fixed?'PASS':'REVIEW',id);
 }
 console.log('UNIVERSAL DOM SMOKE PASS (8 rules before/after, structured data)');
}finally{await browser.close()}
