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
  const nav=performance.getEntriesByType('navigation')[0];
  return { title:document.title.trim().slice(0,300),description:(document.querySelector('meta[name="description"]')?.content||'').trim().slice(0,300),h1:document.querySelectorAll('h1').length,lang:document.documentElement.lang.trim(),overflow,offenders,
    broken:imgs.filter(i=>i.complete&&!i.naturalWidth&&(i.currentSrc||i.getAttribute('src'))).slice(0,10).map(imageInfo),pendingImages:imgs.filter(i=>!i.complete).length,pendingDetails:imgs.filter(i=>!i.complete).slice(0,10).map(imageInfo),offenderDetails:offenderElements.map(describe),missingAlt:imgs.filter(i=>!i.hasAttribute('alt')).slice(0,10).map(selector),altDetails:imgs.filter(i=>!i.hasAttribute('alt')).slice(0,10).map(imageInfo),viewport:{width:innerWidth,height:innerHeight},dcl:nav?.domContentLoadedEventEnd>0?Math.round(nav.domContentLoadedEventEnd):null,
    links:[...document.querySelectorAll('a[href]')].slice(0,1500).map(a=>a.href)};
}
const truncate=s=>String(s).slice(0,400);
const safeError=e=>String(e?.message||e).replace(/\bhttps?:\/\/[^\s]+/g,x=>x.split('?')[0]).slice(0,300);
export async function runScan({browser,target,config,assetHosts=[],saveScreenshot=async()=>null,allowHttp=false,onProgress=async()=>{},fixtureHandler=null,sitemapFetcher=null}) {
  const maxDiscoveryUrls=validateDiscoveryLimit(config.maxDiscoveryUrls);
  const pending=[target],visited=new Set(),results=[],visitedTypes=new Set(); const found=new Set([target]); const primary=config.devices[0];
  const sources=new Map([[target,new Set(['target'])]]); let discoveryCapped=false;
  const addFound=(link,source)=>{if(!found.has(link)){if(found.size>=maxDiscoveryUrls){discoveryCapped=true;return;}found.add(link);pending.push(link);}if(!sources.has(link))sources.set(link,new Set());sources.get(link).add(source);};
  const sitemap=fixtureHandler&&!sitemapFetcher ? {urls:[],files:0,parsed:0,capped:false,notes:[]} : await discoverSitemaps(target,{fetcher:sitemapFetcher||globalThis.fetch,allowHttp,maxDiscoveryUrls});
  for(const link of sitemap.urls)addFound(link,'sitemap');
  while(pending.length&&visited.size<config.maxPages){
    const url=visited.size===0?pending.shift():nextPage(pending,visitedTypes);if(visited.has(url))continue;visited.add(url);visitedTypes.add(classifyPage(url));
    for(const device of config.devices){
      const result={url,device,pageType:classifyPage(url),checks:[],screenshot:null,finalUrl:null,elapsedMs:0};const start=Date.now();
      const logs={errors:[],http:[],failed:[],blocked:[],network:[]};
      // Full URL keys are used for matching, independent of display caps.
      const blockedRequests=new WeakSet(), blockedUrls=new Set(), network=new Map();
      const add=(key,val)=>{if(logs[key].length<10&&!logs[key].includes(val))logs[key].push(val)};
      const note=(req,fields)=>{const url=req.url();if(network.has(url)||network.size<2000)network.set(url,{url,resourceType:req.resourceType(),...network.get(url),...fields});};
      let context,page;
      try{
        context=await browser.newContext({viewport:VIEWPORTS[device],serviceWorkers:'block',acceptDownloads:false});
        await context.route('**/*',async route=>{
          const req=route.request();const nav=req.isNavigationRequest();
          if(!canRequest(req.url(),req.method(),target,assetHosts,nav)){blockedRequests.add(req);blockedUrls.add(req.url());note(req,{state:'Blocked',reason:'Chính sách kiểm thử'});add('blocked',truncate(req.url()));return route.abort('blockedbyclient');}
          return fixtureHandler ? fixtureHandler(route) : route.continue();
        });
        // No form submissions, arbitrary clicks, or authenticated sessions.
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
          result.checks.push(...evaluateSnapshot(s,logs,{desktopOnly:device===primary}));
          for(const link of discoverLinks(s.links,target,{allowHttp})){
            addFound(link,'internal-link');
          }
        }
        if(result.checks.some(x=>x.status!=='PASS')){
          try {result.screenshot=await saveScreenshot(await page.screenshot({timeout:7000,scale:'css'}),{url,device,index:results.length});}
          catch(e){result.evidenceError=safeError(e);}
        }
      }catch(e){
        result.checks.push(record('SYS-001','REVIEW',safeError(e),'Hoàn thành lượt kiểm tra'));
        if(page&&canRequest(page.url(),'GET',target,assetHosts,true)){try{result.screenshot=await saveScreenshot(await page.screenshot({timeout:3000}),{url,device,index:results.length});}catch(err){result.evidenceError=safeError(err);}}
      }finally{
        if(context)await context.close().catch(()=>{});
      }
      result.elapsedMs=Date.now()-start;
      result.checks=result.checks.map(c=>({...c,url,device,screenshot:result.screenshot,viewport:result.viewport}));results.push(result);
      await onProgress({pages:visited.size,visits:results.length,discovered:found.size});
    }
  }
  const summary=summarize(results);
  const partial=results.some(p=>p.checks.some(c=>c.id==='SYS-001')||p.evidenceError);
  return {version:'0.2.0-dev.2',target,config:{...config,maxDiscoveryUrls},results,summary,partial,discovery:{method:sitemap.parsed?'sitemap+internal-links':'internal-links-bfs',discovered:found.size,scanned:visited.size,maxUrls:maxDiscoveryUrls,remaining:pending.length,capped:discoveryCapped||sitemap.capped,sitemap:{files:sitemap.files,parsed:sitemap.parsed,urls:sitemap.urls.length,notes:sitemap.notes,limits:sitemap.limits,bytes:sitemap.bytes,remainingSitemaps:sitemap.remainingSitemaps,reasons:sitemap.reasons},sampledPages:[...visited].map(url=>({url,type:classifyPage(url),sources:[...sources.get(url)]}))},limitations:['Chỉ quét URL công khai cùng origin; sitemap XML đọc theo batch trong một lượt có giới hạn URL, số file, dung lượng và thời gian; không theo redirect sitemap; phân loại trang theo URL và ưu tiên nhóm trang khác nhau. URL phát hiện không đồng nghĩa URL đã kiểm tra.','Chỉ quan sát hình ảnh trong viewport ban đầu, không đánh giá toàn bộ hình ảnh lazy-load.','Không tự gửi form, không kiểm thử nghiệp vụ hoặc CMS; không kiểm tra chuyển đổi locale/animation.','Điểm nội bộ dựa trên PASS / (PASS + FAIL), không phải Lighthouse. REVIEW không được tính là PASS.','Ảnh viewport gốc có lớp khoanh vùng theo tọa độ DOM tại thời điểm quan sát (nếu có); phần tử động có thể dịch chuyển. Chưa có trace.']};
}
