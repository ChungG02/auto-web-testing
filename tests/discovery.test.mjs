import test from 'node:test';
import assert from 'node:assert/strict';
import {parseSitemap,discoverSitemaps,classifyPage,nextPage} from '../packages/core/discovery.mjs';
import {runScan} from '../packages/core/engine.mjs';
import {markdownReport} from '../packages/core/report.mjs';
const root='https://test.example/';
const urls=(...values)=>`<urlset>${values.map(v=>`<url><loc>${v}</loc></url>`).join('')}</urlset>`;
const index=(...values)=>`<sitemapindex>${values.map(v=>`<sitemap><loc>${v}</loc></sitemap>`).join('')}</sitemapindex>`;
const res=(body,status=200)=>new Response(body,{status});
test('parse namespace, ignore image extension, decode XML',()=>{
 const p=parseSitemap(`<?xml version="1.0"?><s:urlset xmlns:s="http://www.sitemaps.org/schemas/sitemap/0.9"><s:url><image:image><image:loc>https://else.test/photo.jpg</image:loc></image:image><s:loc>${root}a&amp;b</s:loc></s:url></s:urlset>`);
 assert.deepEqual(p,{kind:'pages',locations:[root+'a&b']});
});
test('reject DTD, html, incomplete XML',()=>{for(const s of ['<!DOCTYPE urlset [<!ENTITY a "x">]><urlset></urlset>','<html></html>','<urlset>'])assert.equal(parseSitemap(s),null)});
test('sitemap index same origin, deduplication, no action/query/file URLs',async()=>{
 const calls=[];const out=await discoverSitemaps(root,{fetcher:async(url,opts)=>{calls.push(url);assert.equal(opts.redirect,'manual');return url.endsWith('/sitemap.xml')?res(index(root+'child.xml',root+'child.xml','https://evil.test/sitemap.xml',root+'api/private.xml',root+'child.xml?x=1')):res(urls(root+'products/a',root+'products/a',root+'logout',root+'a?q=1',root+'photo.jpg','https://evil.test/a'));}});
 assert.deepEqual(calls,[root+'sitemap.xml',root+'child.xml']);assert.deepEqual(out.urls,[root+'products/a']);assert.equal(out.parsed,2);
});
test('404 fallback and failure do not stop discovery',async()=>{const calls=[];const r=await discoverSitemaps(root,{fetcher:async u=>{calls.push(u);return calls.length===1?res('',404):res(urls(root+'contact'));}});assert.deepEqual(calls,[root+'sitemap.xml',root+'sitemap_index.xml']);assert.deepEqual(r.urls,[root+'contact']);});
test('never follow redirect to other host',async()=>{let n=0;const r=await discoverSitemaps(root,{fetcher:async()=>{n++;return new Response(null,{status:302,headers:{Location:'https://evil.test/sitemap.xml'}})}});assert.equal(n,1);assert.equal(r.parsed,0);});
test('bounded sitemap count and URL count',async()=>{const r=await discoverSitemaps(root,{fetcher:async u=>res(u.endsWith('/sitemap.xml')?index(...Array.from({length:20},(_,i)=>root+`s${i}.xml`)):urls(...Array.from({length:510},(_,i)=>root+`page${i}`)))});assert(r.files<=6);assert.equal(r.urls.length,500);assert.equal(r.capped,true);});
test('oversized response is rejected',async()=>{const r=await discoverSitemaps(root,{fetcher:async()=>res('x'.repeat(1024*1024+1))});assert.equal(r.parsed,0);});
test('route classifier and representative sampling',()=>{assert.equal(classifyPage(root),'home');assert.equal(classifyPage(root+'en/products/a'),'product-detail');assert.equal(classifyPage(root+'pages/dich-vu-bao-duong/'),'service-detail');assert.equal(classifyPage(root+'pages/dich-vu/'),'service-list');assert.equal(classifyPage(root+'pages/lien-he'),'contact');assert.equal(classifyPage(root+'unrecognized'),'unknown');const q=[root+'products/a',root+'products/b',root+'news/a'];assert.equal(nextPage(q,new Set(['product-detail'])),root+'news/a');assert.equal(nextPage(q,new Set(['product-detail','article-detail'])),root+'products/a');});
test('engine integrates sitemap and report, preserves page cap, fixture isolated',async()=>{
 let current;const visits=[];const page={on(){},goto:async url=>{current=url;visits.push(url);return {status:()=>200}},url:()=>current,waitForTimeout:async()=>{},evaluate:async()=>({title:'Title',description:'Desc',h1:1,lang:'vi',overflow:0,offenders:[],broken:[],pendingImages:0,missingAlt:[],dcl:10,links:[root+'contact']})};
 const browser={newContext:async()=>({route:async()=>{},newPage:async()=>page,close:async()=>{}})};
 const result=await runScan({browser,target:root,config:{maxPages:2,devices:['desktop']},sitemapFetcher:async()=>res(urls(root+'products/a',root+'products/b')),saveScreenshot:async()=>null});
 assert.deepEqual(visits,[root,root+'products/a']);assert.equal(result.discovery.discovered,4);assert.equal(result.discovery.scanned,2);assert.equal(result.discovery.remaining,2);assert.equal(result.discovery.sampledPages[1].type,'product-detail');assert.deepEqual(result.discovery.sampledPages[1].sources,['sitemap']);assert.match(markdownReport({id:'id',project:'P',target_url:root,status:'completed',result}),/Khám phá website/);
});
