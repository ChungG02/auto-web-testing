import assert from 'node:assert/strict';
import {readPageSnapshot} from '../packages/core/engine.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
try{const page=await browser.newPage({viewport:{width:390,height:844}});
 for(const fixed of [false,true]){
  await page.setContent(`<style>body{margin:0}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}.clip{width:55px;white-space:nowrap;overflow:${fixed?'visible':'hidden'}}.wrap{position:relative;width:120px;height:50px}.overlay{position:absolute;inset:0;background:#aaa;z-index:2;pointer-events:${fixed?'none':'auto'}}</style><span id="hidden" class="sr-only">Accessible text only</span><p id="clip" class="clip">Long sample text for clipping</p><div class="wrap"><button id="cta">Open menu</button><div id="overlay" class="overlay"></div></div>`);
  const u=(await page.evaluate(readPageSnapshot)).universal;
  assert(!u.clipped.some(e=>e.selector==='#hidden'));
  const clip=u.clipped.find(e=>e.selector==='#clip');const covered=u.covered.find(e=>e.selector==='#cta');
  if(fixed){assert(!clip);assert(!covered);}else{assert(clip.css.scrollWidth>clip.css.clientWidth);assert.equal(covered.obstruction.selector,'#overlay');assert.equal(covered.obstruction.css.zIndex,'2');assert(covered.point.x>=0);}
 }
 console.log('ISSUE MANAGEMENT DOM SMOKE PASS (hidden text, clipping evidence, obstruction evidence, before/after)');
}finally{await browser.close()}
