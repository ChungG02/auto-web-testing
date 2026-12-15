import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {inspectRetestElement} from '../packages/core/targeted-retest.mjs';
import {readPageSnapshot} from '../packages/core/engine.mjs';
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 await page.setContent('<h1>Title</h1><h3 id="h">Heading</h3><form id="form"><input required><button type="button">Action</button></form><a id="a" href="#missing">Jump</a>');
 const href=await page.locator('#a').evaluate(e=>e.href);
 const heading={id:'SEO-005',selector:'#h',tag:'h3'},form={id:'FUNC-002',selector:'#form',tag:'form'},fragment={id:'FUNC-001',selector:'#a',tag:'a',resource:href};
 for(const input of [heading,form,fragment])assert.equal((await page.evaluate(inspectRetestElement,input)).status,'REVIEW');
 assert.equal((await page.evaluate(readPageSnapshot)).universal.canonicalDetails.count,0);
 await page.evaluate(()=>{document.querySelector('h1').insertAdjacentHTML('afterend','<h2>Parent</h2>');document.querySelector('#form button').type='submit';document.querySelector('#a').insertAdjacentHTML('afterend','<p id="missing">Target</p>');document.head.insertAdjacentHTML('beforeend','<link rel="canonical" href="https://example.com/">');});
 for(const input of [heading,form,fragment])assert.equal((await page.evaluate(inspectRetestElement,input)).status,'PASS');
 assert.deepEqual((await page.evaluate(readPageSnapshot)).universal.canonicalDetails,{count:1,hrefs:['https://example.com/']});
 console.log('RETEST RELEASE DOM SMOKE PASS (8 assertions)');
}finally{await browser.close();}
