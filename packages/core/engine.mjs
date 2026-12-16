import {VISUAL_PROTOCOL} from './visual-review.mjs';
import {validationSnapshot,inspectValidation,checkLocales,compareLegacy,contentInventory,chooseValidationPage,executionMetrics,VALIDATION_LIMITS} from './website-validation.mjs';
import {runAdvanced,ADVANCED_LIMITS} from './advanced-browser.mjs';
import {qualityMetrics} from './issue-management.mjs';
import {classifyWithDom,probeLinks,linkCheck,LINK_BUDGET,LINK_TIME_MS} from './universal.mjs';
import { VIEWPORTS, discoverLinks, canRequest, validateDiscoveryLimit } from './policy.mjs';
import { record, evaluateSnapshot, summarize } from './rules.mjs';
import { discoverSitemaps, classifyPage, nextPage } from './discovery.mjs';
// Executed inside Chromium; keep it self-contained for Playwright serialization.
export function readPageSnapshot() {
  const esc=s=>CSS.escape(s);
  const selector=e=>{if(e.id&&document.querySelectorAll('#'+esc(e.id)).length===1)return '#'+esc(e.id);const p=[];let x=e;while(x&&x.nodeType===1){let s=x.tagName.toLowerCase();if(x.parentElement){const peers=[...x.parentElement.children].filter(a=>a.tagName===x.tagName);if(peers.length>1)s+=`:nth-of-type(${peers.indexOf(x)+1})`;}p.unshift(s);x=x.parentElement;}return p.join(' > ');};
  const visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth;};
  const box=e=>{const r=e.getBoundingClientRect(),x=Math.max(0,r.left),y=Math.max(0,r.top),right=Math.min(innerWidth,r.right),bottom=Math.min(innerHeight,r.bottom);return right>x&&bottom>y?{x:x/innerWidth,y:y/innerHeight,width:(right-x)/innerWidth,height:(bottom-y)/innerHeight}:null;};
  const describe=e=>({selector:selector(e),box:box(e),tag:e.tagName.toLowerCase()});
  const imgs=[...document.images].filter(visible);
  const imageInfo=i=>{const src=i.currentSrc||i.src||'',timing=performance.getEntriesByName(src,'resource').at(-1);return {...describe(i),src,alt:i.getAttribute('alt'),loading:i.loading||'eager',state:i.complete?(i.naturalWidth?'Loaded':'Failed'):(i.loading==='lazy'?'Lazy pending':'Pending'),durationMs:timing?Math.round(timing.duration):null};};
  const width=document.documentElement.clientWidth;
  const overflow=Math.max(0,Math.max(document.documentElement.scrollWidth,document.body?.scrollWidth||0)-width);
  const offenderElements=overflow>2?[...document.querySelectorAll('body *')].slice(0,5000).filter(e=>{const r=e.getBoundingClientRect();return visible(e)&&r.right>width+2;}).slice(0,8):[];
  const offenders=offenderElements.map(selector);
  // Bounded heuristic observations; do not click, scroll or modify the page.
  const item=(e,state,extra={})=>({...describe(e),kind:'element',state,...extra});
  const controls=[...document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,[role=button]')].slice(0,600).filter(e=>visible(e)&&!e.disabled&&!e.closest('[inert],[aria-hidden=true]'));
  const visuallyHidden=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return !!e.closest('[hidden],[aria-hidden=true],.sr-only,.visually-hidden')||s.opacity==='0'||((r.width<=2&&r.height<=2)&&(s.position==='absolute'||s.position==='fixed')&&(['hidden','clip'].includes(s.overflow)||s.clip!=='auto'||s.clipPath!=='none'));};
  const textNodes=[...document.querySelectorAll('p,h1,h2,h3,h4,h5,h6,button,a,label,span,div')].slice(0,2000).filter(e=>visible(e)&&!visuallyHidden(e)&&e.childElementCount===0&&e.textContent.trim());
  const clipped=textNodes.filter(e=>{const s=getComputedStyle(e);return (['hidden','clip'].includes(s.overflowX)&&e.scrollWidth>e.clientWidth+3)||(['hidden','clip'].includes(s.overflowY)&&e.scrollHeight>e.clientHeight+3);}).slice(0,10).map(e=>{const s=getComputedStyle(e);return item(e,'Possible clipping',{css:{overflowX:s.overflowX,overflowY:s.overflowY,lineClamp:s.webkitLineClamp,textOverflow:s.textOverflow,whiteSpace:s.whiteSpace,scrollWidth:e.scrollWidth,clientWidth:e.clientWidth,scrollHeight:e.scrollHeight,clientHeight:e.clientHeight},textSample:e.textContent.trim().slice(0,160)});});
  const covered=controls.flatMap(e=>{if(visuallyHidden(e))return [];const r=e.getBoundingClientRect(),x=(Math.max(0,r.left)+Math.min(innerWidth,r.right))/2,y=(Math.max(0,r.top)+Math.min(innerHeight,r.bottom))/2;const hit=document.elementFromPoint(x,y);if(!hit||e.contains(hit)||hit.contains(e)||getComputedStyle(e).pointerEvents==='none')return [];const css=v=>{const s=getComputedStyle(v);return {position:s.position,zIndex:s.zIndex,pointerEvents:s.pointerEvents};};return [item(e,'Possible obstruction',{css:css(e),obstruction:{...describe(hit),css:css(hit)},point:{x:Math.round(x),y:Math.round(y)}})];}).slice(0,10);
  const named=e=>{const label=e.getAttribute('aria-label')?.trim();const refs=(e.getAttribute('aria-labelledby')||'').split(/\s+/).filter(Boolean).map(id=>document.getElementById(id)?.textContent?.trim()).filter(Boolean);return !!(label||refs.length||[...(e.labels||[])].some(l=>l.textContent.trim())||e.getAttribute('title')?.trim()||e.getAttribute('alt')?.trim()||e.querySelector('img[alt]:not([alt=""])')||(!e.matches('input,select,textarea')&&e.textContent.trim())||e.matches('input[type=submit],input[type=reset]')||(e.matches('input[type=button]')&&e.value.trim()));};
  const unnamed=controls.filter(e=>!named(e)).slice(0,10).map(e=>item(e,'Possible missing accessible name'));
  const canon=[...document.querySelectorAll('link[rel~=canonical i]')];
  const canonicalValid=e=>{try{const raw=e.getAttribute('href')||'';const u=new URL(raw);return /^https?:\/\//i.test(raw)&&!u.username&&!u.password;}catch{return false;}};
  const canonicalIssues=canon.length!==1?[{kind:'metadata',state:`${canon.length} canonical`}]:!canonicalValid(canon[0])?[{kind:'metadata',state:'Canonical không tuyệt đối',url:canon[0].getAttribute('href')||''}]:[];
  const headings=[...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].slice(0,500).filter(e=>!e.closest('[hidden],[aria-hidden=true]')&&getComputedStyle(e).display!=='none');
  const headingIssues=[];let last=0;for(const e of headings){const n=Number(e.tagName[1]);if(last&&n>last+1&&headingIssues.length<10)headingIssues.push(item(e,`H${last} → H${n}`));last=n;}
  const robotsIssues=[...document.querySelectorAll('meta[name=robots i],meta[name=googlebot i]')].filter(e=>/(?:^|[\s,])(noindex|none)(?:$|[\s,])/i.test(e.content)).slice(0,10).map(e=>({kind:'metadata',state:'noindex',selector:selector(e)}));
  const viewportIssues=/width\s*=\s*device-width/i.test(document.querySelector('meta[name=viewport i]')?.content||'')?[]:[{kind:'metadata',state:'Thiếu width=device-width'}];
  const anchors=[...document.querySelectorAll('a[href]')].slice(0,1500);const fragments=anchors.filter(e=>{try{const u=new URL(e.href),here=new URL(location.href);return u.origin===here.origin&&u.pathname===here.pathname&&u.search===here.search&&u.hash.length>1;}catch{return false;}});
  const fragmentIssues=fragments.filter(e=>{try{const id=decodeURIComponent(new URL(e.href).hash.slice(1));return !document.getElementById(id)&&!document.getElementsByName(id).length;}catch{return true;}}).slice(0,10).map(e=>item(e,'Fragment target not found',{url:e.href}));
  const forms=[...document.forms].slice(0,100).filter(e=>visible(e));const formIssues=forms.filter(e=>![...e.elements].some(c=>c.type==='submit'||c.type==='image')).slice(0,10).map(e=>item(e,'No native submit control'));
  const lang=document.documentElement.lang.trim();let validLang=true;if(lang)try{Intl.getCanonicalLocales(lang)}catch{validLang=false;}
  const structuredTypes=new Set();const walk=(v,depth=0)=>{if(!v||typeof v!=='object'||depth>6)return;if(Array.isArray(v)){v.slice(0,100).forEach(x=>walk(x,depth+1));return;}for(const t of [v['@type']].flat())if(typeof t==='string')structuredTypes.add(t.split('/').at(-1));if(v['@graph'])walk(v['@graph'],depth+1);if(v.mainEntity)walk(v.mainEntity,depth+1);};
  for(const e of [...document.querySelectorAll('script[type="application/ld+json"]')].slice(0,20)){if(e.textContent.length<=100000)try{walk(JSON.parse(e.textContent))}catch{}}
  const universal={clipped,covered,unnamed,canonicalDetails:{count:canon.length,hrefs:canon.slice(0,10).map(e=>(e.getAttribute('href')||'').slice(0,2048))},canonicalIssues,headingIssues,robotsIssues,viewportIssues,fragmentIssues,formIssues,langIssues:validLang?[]:[{kind:'metadata',state:'Invalid lang'}],hasLang:!!lang,headingCount:headings.length,textCount:textNodes.length,controlCount:controls.length,fragmentCount:fragments.length,formCount:forms.length,structuredTypes:[...structuredTypes]};
  const nav=performance.getEntriesByType('navigation')[0];
  return { universal,title:document.title.trim().slice(0,300),description:(document.querySelector('meta[name="description"]')?.content||'').trim().slice(0,300),h1:document.querySelectorAll('h1').length,lang:document.documentElement.lang.trim(),overflow,offenders,
    broken:imgs.filter(i=>i.complete&&!i.naturalWidth&&(i.currentSrc||i.getAttribute('src'))).slice(0,10).map(imageInfo),pendingImages:imgs.filter(i=>!i.complete).length,pendingDetails:imgs.filter(i=>!i.complete).slice(0,10).map(imageInfo),offenderDetails:offenderElements.map(describe),missingAlt:imgs.filter(i=>!i.hasAttribute('alt')).slice(0,10).map(selector),altDetails:imgs.filter(i=>!i.hasAttribute('alt')).slice(0,10).map(imageInfo),viewport:{width:innerWidth,height:innerHeight},dcl:nav?.domContentLoadedEventEnd>0?Math.round(nav.domContentLoadedEventEnd):null,
    links:[...document.querySelectorAll('a[href]')].slice(0,1500).map(a=>a.href)};
}
const truncate=s=>String(s).slice(0,400);
const safeError=e=>String(e?.message||e).replace(/\bhttps?:\/\/[^\s]+/g,x=>x.split('?')[0]).slice(0,300);
export async function runScan({browser,target,config,assetHosts=[],saveScreenshot=async()=>null,allowHttp=false,onProgress=async()=>{},fixtureHandler=null,sitemapFetcher=null,linkFetcher=null,allowOld=null,validationFetcher=null}) {
  const maxDiscoveryUrls=validateDiscoveryLimit(config.maxDiscoveryUrls);
  const pending=[target],visited=new Set(),results=[],visitedTypes=new Set(); const found=new Set([target]); const primary=config.devices[0];
  const linkCache=new Map(),linkBudget={left:LINK_BUDGET};let linkChecked=0,linkSkipped=0,linkTimeRemaining=LINK_TIME_MS;const classifications=new Map();
  const vcfg=config.validation,localeBudget={left:VALIDATION_LIMITS.localeRequests};
  const sources=new Map([[target,new Set(['target'])]]); let discoveryCapped=false;
  const addFound=(link,source)=>{if(!found.has(link)){if(found.size>=maxDiscoveryUrls){discoveryCapped=true;return;}found.add(link);pending.push(link);}if(!sources.has(link))sources.set(link,new Set());sources.get(link).add(source);};
  const sitemap=fixtureHandler&&!sitemapFetcher ? {urls:[],files:0,parsed:0,capped:false,notes:[]} : await discoverSitemaps(target,{fetcher:sitemapFetcher||globalThis.fetch,allowHttp,maxDiscoveryUrls});
  for(const link of sitemap.urls)addFound(link,'sitemap');
  while(pending.length&&visited.size<config.maxPages){
    const url=visited.size===0?pending.shift():(vcfg&&chooseValidationPage(pending,visitedTypes)||nextPage(pending,visitedTypes));if(visited.has(url))continue;visited.add(url);visitedTypes.add(classifyPage(url));
    for(const device of config.devices){
      const result={url,device,pageType:classifyPage(url),checks:[],screenshot:null,finalUrl:null,elapsedMs:0};const start=Date.now();
      const logs={errors:[],http:[],failed:[],blocked:[],network:[]};
      // Full URL keys are used for matching, independent of display caps.
      const blockedRequests=new WeakSet(), blockedUrls=new Set(), network=new Map();
      const add=(key,val)=>{if(logs[key].length<10&&!logs[key].includes(val))logs[key].push(val)};
      const note=(req,fields)=>{const url=req.url();if(network.has(url)||network.size<2000)network.set(url,{url,resourceType:req.resourceType(),...network.get(url),...fields});};
      let context,page,advancedPhase=false,wsGuard=false;
      try{
        context=await browser.newContext({viewport:VIEWPORTS[device],serviceWorkers:'block',acceptDownloads:false});
        if(config.advanced===true&&typeof context.routeWebSocket==='function'){try{await context.routeWebSocket('**/*',ws=>ws.close());wsGuard=true;}catch{}}
        await context.route('**/*',async route=>{
          if(advancedPhase)return route.abort('blockedbyclient');
          const req=route.request();const nav=req.isNavigationRequest();
          if(!canRequest(req.url(),req.method(),target,assetHosts,nav)){blockedRequests.add(req);blockedUrls.add(req.url());note(req,{state:'Blocked',reason:'Chính sách kiểm thử'});add('blocked',truncate(req.url()));return route.abort('blockedbyclient');}
          return fixtureHandler ? fixtureHandler(route) : route.continue();
        });
        // Public unauthenticated context; the opt-in advanced phase is isolated from network.
        page=await context.newPage();
        page.on('pageerror',e=>add('errors',truncate(e.message)));
        page.on('response',res=>{const req=res.request();note(req,{status:res.status(),state:'Response'});if(res.status()>=400&&req.resourceType()!=='document')add('http',`${res.status()} ${truncate(res.url())}`)});
        page.on('requestfailed',req=>{const error=req.failure()?.errorText||'failed';if(blockedRequests.has(req)||blockedUrls.has(req.url()))return;const state=/BLOCKED_BY_CLIENT|BLOCKED_BY_ADMINISTRATOR/.test(error)?'Blocked':/TIMED_OUT|TIMEOUT/i.test(error)?'Timeout':'Network failed';note(req,{state,reason:truncate(error)});if(state==='Blocked'){blockedUrls.add(req.url());add('blocked',truncate(req.url()));}else add('failed',`${truncate(req.url())} (${truncate(error)})`);});
        const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:20000});
        result.finalUrl=page.url();
        if(!canRequest(result.finalUrl,'GET',target,assetHosts,true))throw new Error('Điều hướng ra ngoài phạm vi được phép.');
        if(!response)throw new Error('Không có HTTP response.');
        const status=response.status();
        result.checks.push(record('LINK-001',status>=200&&status<300?'PASS':'FAIL',`HTTP ${status} → ${result.finalUrl}`,'HTTP 2xx tại trang đích'));
        if(status>=200&&status<300){
          // A bounded observation window, not networkidle (many sites keep sockets open).
          await page.waitForTimeout(700);
          let s=await page.evaluate(readPageSnapshot);
          // Give visible pending images a bounded extra window, without waiting for idle sockets.
          if(s.pendingImages){await page.waitForTimeout(1200);s=await page.evaluate(readPageSnapshot);}
          logs.blockedUrls=blockedUrls;
          logs.network=[...network.values()].filter(n=>n.status>=400||['Blocked','Timeout','Network failed'].includes(n.state));
          logs.resourceByUrl=network;
          result.viewport=s.viewport;
          // Dedicated pre-interaction screenshot, even when all rules pass. Never replace issue evidence.
          if(config.visual===true){try{const png=await page.screenshot({timeout:7000,scale:'css',animations:'disabled'});if(png.byteLength>4*1024*1024)throw Error('Ảnh visual vượt 4 MiB.');result.visualScreenshot=await saveScreenshot(png,{url,device,index:20000+results.length});result.visualProtocol=VISUAL_PROTOCOL;}catch(e){result.visualError=safeError(e);}}
          result.checks.push(...evaluateSnapshot(s,logs,{desktopOnly:device===primary}));
          if(s.universal){const classification=classifyWithDom(result.pageType,s.universal.structuredTypes);result.pageType=classification.type;result.classification=classification;if(device===primary){classifications.set(url,classification);visitedTypes.add(classification.type);
            if(!fixtureHandler||linkFetcher){if(result.checks.some(x=>['FAIL','REVIEW'].includes(x.status))){try{result.screenshot=await saveScreenshot(await page.screenshot({timeout:7000,scale:'css'}),{url,device,index:results.length});}catch(e){result.evidenceError=safeError(e);}}const linkStart=Date.now();const links=await probeLinks({links:s.links,target,base:url,fetcher:linkFetcher||globalThis.fetch,cache:linkCache,budget:linkBudget,allowHttp,deadline:linkStart+Math.ceil(linkTimeRemaining/Math.max(1,config.maxPages-visited.size+1)),concurrency:3,maxNew:Math.max(1,Math.ceil(linkBudget.left/Math.max(1,config.maxPages-visited.size+1))-(visited.size<config.maxPages?1:0)),maxRequests:Math.ceil(linkBudget.left/Math.max(1,config.maxPages-visited.size+1)),retryTransient:true});linkTimeRemaining=Math.max(0,linkTimeRemaining-(Date.now()-linkStart));result.checks.push(linkCheck(record,links));linkChecked+=links.rows.length;linkSkipped+=links.skipped;}
          }}
          if(vcfg&&device===primary){
            const v=inspectValidation(await page.evaluate(validationSnapshot),{config:vcfg,target,url:result.finalUrl,pageType:result.pageType,record});
            result.checks.push(...v.checks,await checkLocales(v.candidates,{target,record,fetcher:validationFetcher||globalThis.fetch,budget:localeBudget,deadline:Date.now()+Math.min(8000,VALIDATION_LIMITS.totalMs)}));
            result.validation={declaredSwitcher:v.declaredSwitcher,candidates:v.candidates.length};
          }
          for(const link of discoverLinks(s.links,target,{allowHttp})){
            addFound(link,'internal-link');
          }
        }
        if(!result.screenshot&&!result.evidenceError&&result.checks.some(x=>['FAIL','REVIEW'].includes(x.status))){
          try {result.screenshot=await saveScreenshot(await page.screenshot({timeout:7000,scale:'css'}),{url,device,index:results.length});}
          catch(e){result.evidenceError=safeError(e);}
        }
        if(config.advanced===true&&status>=200&&status<300){
          advancedPhase=true;let offline=false;try{await context.setOffline(true);offline=true;}catch{}
          // Do not open popups during advanced testing.
          context.on('page',p=>{if(p!==page)p.close().catch(()=>{});});
          let seq=0;try{const advanced=await runAdvanced({page,device,target,canRequest,record,allowActions:offline&&wsGuard,capture:async(id,timeout)=>saveScreenshot(await page.screenshot({timeout,scale:'css'}),{url,device,index:10000+results.length*100+(seq++)})});result.advanced={actions:advanced.actions,limits:ADVANCED_LIMITS,networkIsolated:offline&&wsGuard};result.checks.push(...advanced.checks.map(c=>({...c,advanced:true})));}catch(e){result.checks.push({...record('SYS-001','REVIEW','Advanced: '+safeError(e),'Hoàn thành kiểm thử nâng cao'),advanced:true});}
        }
      }catch(e){
        result.checks.push(record('SYS-001','REVIEW',safeError(e),'Hoàn thành lượt kiểm tra'));
        if(page&&canRequest(page.url(),'GET',target,assetHosts,true)){try{result.screenshot=await saveScreenshot(await page.screenshot({timeout:3000}),{url,device,index:results.length});}catch(err){result.evidenceError=safeError(err);}}
      }finally{
        if(context)await context.close().catch(()=>{});
      }
      result.elapsedMs=Date.now()-start;
      result.checks=result.checks.map(c=>({...c,url,device,screenshot:c.validation?result.screenshot:c.advanced?c.screenshot??null:result.screenshot,viewport:c.advanced?c.viewport??result.viewport:result.viewport}));results.push(result);
      await onProgress({pages:visited.size,visits:results.length,discovered:found.size});
    }
  }
  let validation;
  if(vcfg){const counts=contentInventory([...found]),missing=vcfg.expectedTypes.filter(t=>!counts[t]);const primaryResult=results.find(p=>p.device===primary&&p.url===target)||results[0];
    const append=(id,status,actual,expected,extra={})=>primaryResult?.checks.push(record(id,status,actual,expected,{...extra,url:target,device:primary,validation:true,advanced:true,screenshot:null}));
    append('CONTENT-002',!vcfg.expectedTypes.length?'SKIP':missing.length?'REVIEW':'PASS',missing.length?'Chưa phát hiện nhóm: '+missing.join(', '):vcfg.expectedTypes.length?'Đã phát hiện nhóm yêu cầu':'Chưa cấu hình nhóm nội dung mong đợi','Có dấu hiệu nhóm URL theo cấu hình (không xác nhận CMS)',{sampled:[counts],...(!vcfg.expectedTypes.length?{skipReason:'NOT_CONFIGURED'}:{})});
    validation={profile:vcfg.profile,inventory:counts,expectedTypes:vcfg.expectedTypes,localeRequests:VALIDATION_LIMITS.localeRequests-localeBudget.left};
    if(vcfg.oldUrl){try{validation.migration=await compareLegacy({oldUrl:vcfg.oldUrl,target,newUrls:[...found],allowOld,fetcher:validationFetcher||globalThis.fetch});const m=validation.migration,bad=m.sampled.filter(x=>x.state==='REVIEW');append('MIG-001',!m.sampled.length?'SKIP':bad.length||m.oldIncomplete?'REVIEW':'PASS',`${m.sampled.length}/${m.discovered} URL cũ được thử; ${bad.length} cần đánh giá; ${m.notInDiscovery} không có trong discovery mới`,'URL cùng pathname hoặc redirect trong phạm vi trả HTTP 2xx (mẫu)',{sampled:m.sampled,...((bad.length&&bad.every(x=>!x.httpStatus)||!bad.length&&m.oldIncomplete)?{source:'environment'}:{}),elements:bad.map(x=>({kind:'resource',url:x.newUrl,httpStatus:x.httpStatus,state:x.state,reason:x.reason,...(!x.httpStatus?{source:'environment'}:{})})),...(!m.sampled.length?{skipReason:'NO_SAMPLE'}:{})});}catch(e){append('MIG-001','REVIEW',safeError(e),'So sánh URL cũ được cấp phép',{source:'environment'});}}else append('MIG-001','SKIP','Không cấu hình website cũ','Có URL cũ được phép',{skipReason:'NOT_CONFIGURED'});
  }
  const summary=summarize(results);
  const partial=results.some(p=>p.checks.some(c=>c.id==='SYS-001'||c.evidenceError)||p.evidenceError);
  const output={version:'1.0.0-rc.1',...(validation?{validation}:{}),target,config:{...config,maxDiscoveryUrls},results,summary,partial,linkAudit:{requestLimit:LINK_BUDGET,requests:LINK_BUDGET-linkBudget.left,unique:linkCache.size,httpResponses:[...linkCache.values()].filter(x=>x.httpStatus!=null).length,unanswered:[...linkCache.values()].filter(x=>x.httpStatus==null).length,retried:[...linkCache.values()].filter(x=>x.retried).length,checkedOccurrences:linkChecked,skippedOccurrences:linkSkipped},discovery:{method:sitemap.parsed?'sitemap+internal-links':'internal-links-bfs',discovered:found.size,scanned:visited.size,maxUrls:maxDiscoveryUrls,remaining:pending.length,capped:discoveryCapped||sitemap.capped,sitemap:{files:sitemap.files,parsed:sitemap.parsed,requests:sitemap.requests,retries:sitemap.retries,urls:sitemap.urls.length,notes:sitemap.notes,limits:sitemap.limits,bytes:sitemap.bytes,remainingSitemaps:sitemap.remainingSitemaps,reasons:sitemap.reasons},sampledPages:[...visited].map(url=>({url,type:classifications.get(url)?.type||classifyPage(url),classification:classifications.get(url),sources:[...sources.get(url)]}))},limitations:['Chỉ quét URL công khai cùng origin; sitemap XML đọc theo batch trong một lượt có giới hạn URL, số file, dung lượng và thời gian; không theo redirect sitemap; thử lại có giới hạn; phân loại theo URL và gợi ý structured data, ưu tiên nhóm trang khác nhau. URL phát hiện không đồng nghĩa URL đã kiểm tra.','Kiểm tra ảnh ở viewport ban đầu; chế độ nâng cao lấy mẫu cuộn/breakpoint, không đánh giá toàn bộ ảnh lazy-load.',config.advanced?'Kiểm thử nâng cao lấy mẫu giới hạn: CTA trial (không click thật), form native validity (không nhập/gửi), menu/carousel có ngữ nghĩa rõ ràng trong chế độ cô lập mạng, animation/hover và 3 vị trí cuộn tại breakpoint bổ sung. Không kiểm thử nghiệp vụ, CMS, click chuyển locale hoặc toàn bộ hành vi.':'Kiểm tra form, fragment, clipping và tên truy cập bằng heuristic; không click hoặc gửi form, không kiểm thử nghiệp vụ hoặc CMS; không kiểm tra chuyển đổi locale/animation.','Kiểm tra HTTP liên kết nội bộ bằng GET có giới hạn 12 request/lượt (gồm retry/redirect), tối đa 3 đồng thời và ngân sách thời gian 24 giây, không theo redirect ngoài origin; không kiểm tra toàn bộ liên kết, không xác nhận soft-404.','Điểm nội bộ dựa trên PASS / (PASS + FAIL), không phải Lighthouse. REVIEW và SKIP không được tính là PASS.','Ảnh viewport gốc có lớp khoanh vùng theo tọa độ DOM tại thời điểm quan sát (nếu có); phần tử động có thể dịch chuyển. Chưa có trace.']};
  output.execution=executionMetrics(results);if(vcfg)output.limitations.push("Website Validation chỉ kiểm tra dữ liệu HTML công khai, locale đích qua GET và nhóm URL suy đoán; không xác nhận nội dung dịch, click language switcher, CMS hoặc mapping cũ/mới đầy đủ. Sitemap cũ giới hạn 500 URL, kiểm tra tối đa 8 request.");output.summary.quality=qualityMetrics(output);return output;
}
