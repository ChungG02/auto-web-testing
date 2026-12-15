import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {inspectRetestElement} from '../packages/core/targeted-retest.mjs';
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 await page.setContent('<style>#text{display:block;width:70px;overflow:hidden;white-space:nowrap}#btn{position:absolute;left:20px;top:90px;width:100px;height:36px}#overlay{position:absolute;left:20px;top:90px;width:100px;height:36px;background:red;z-index:3}</style><span id="text">A long piece of text for clipping validation</span><button id="btn">Menu</button><div id="overlay"></div><img id="img" width="40" height="40">');
 const run=(id,selector,extra={})=>page.evaluate(inspectRetestElement,{id,selector,...extra});
 assert.equal((await run('UI-002','#text',{tag:'span'})).status,'REVIEW');
 assert.equal((await run('UI-003','#btn',{tag:'button'})).status,'REVIEW');
 assert.equal((await run('A11Y-001','#img')).status,'FAIL');
 await page.evaluate(()=>{document.querySelector('#text').style.width='800px';document.querySelector('#overlay').style.display='none';document.querySelector('#img').setAttribute('alt','Example');});
 assert.equal((await run('UI-002','#text',{tag:'span'})).status,'PASS');
 assert.equal((await run('UI-003','#btn',{tag:'button'})).status,'PASS');
 assert.equal((await run('A11Y-001','#img')).status,'PASS');
 assert.equal((await run('UI-002','#missing')).status,'SKIP');
 assert.equal((await run('UI-002','#text',{tag:'p'})).status,'SKIP');
 console.log('TARGETED RETEST DOM SMOKE PASS (8 assertions)');
}finally{await browser.close();}
