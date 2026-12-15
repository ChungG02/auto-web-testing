import { discoverLinks, isExcluded, validateDiscoveryLimit } from './policy.mjs';

const MAX_BYTES = 2 * 1024 * 1024, MAX_TOTAL_BYTES = 8 * 1024 * 1024, MAX_TOTAL_MS = 24000;
const MAX_RETRIES = 2, FILE_TIMEOUT_MS = 6000;
const MAX_XML_ENTRIES = 50000, BATCH_SIZE = 250;
const fileBudget = limit => ({500:6,2000:12,5000:18,10000:24})[limit];
const decodeXml = s => s.replace(/&(amp|lt|gt|quot|apos|#\d{1,7}|#x[0-9a-f]{1,6});/gi, (all, v) => {
  const named = {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};
  if (v in named) return named[v];
  if (!v.startsWith('#')) return all;
  const n = v[1]?.toLowerCase() === 'x' ? parseInt(v.slice(2), 16) : Number(v.slice(1));
  return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : all;
});

// Restricted sitemap reader, not a general XML parser. Never expand entities or DTDs.
export function parseSitemap(xml) {
  if (typeof xml !== 'string' || /<!DOCTYPE|<!ENTITY/i.test(xml)) return null;
  const body = xml.replace(/^\uFEFF/, '').replace(/<!--[\s\S]*?-->/g, '').trim();
  const root = body.match(/^(?:<\?xml[^?]*\?>\s*)?<(?:[\w.-]+:)?(urlset|sitemapindex)\b[^>]*>/i);
  if (!root || !new RegExp(`</(?:[\\w.-]+:)?${root[1]}\\s*>$`, 'i').test(body)) return null;
  const kind = root[1].toLowerCase() === 'urlset' ? 'pages' : 'index';
  const entry = kind === 'pages' ? 'url' : 'sitemap';
  const re = new RegExp(`<(?:[\\w.-]+:)?${entry}\\b[^>]*>([\\s\\S]*?)</(?:[\\w.-]+:)?${entry}\\s*>`, 'gi');
  const locations = [];
  // Only the standard loc child is read; image/video extension loc entries are ignored.
  for (const match of body.matchAll(re)) {
    const inner = match[1].replace(/<(?:[\w.-]+:)?(?:image|video)\b[^>]*>[\s\S]*?<\/(?:[\w.-]+:)?(?:image|video)\s*>/gi, '');
    const loc = inner.match(/<(?:[\w.-]+:)?loc\b[^>]*>\s*([^<]+?)\s*<\/(?:[\w.-]+:)?loc\s*>/i);
    if (loc && loc[1].length <= 4096) locations.push(decodeXml(loc[1].trim()));
    if (locations.length > MAX_XML_ENTRIES) break;
  }
  return {kind, locations};
}

function sitemapUrl(raw, target) {
  try {
    const u = new URL(raw, target);
    if (u.origin !== new URL(target).origin || u.username || u.password || u.search || u.hash || u.href.length > 2048) return null;
    if (!/\.xml$/i.test(u.pathname) || isExcluded(u.href.replace(/\.xml$/i, ''))) return null;
    return u.href;
  } catch { return null; }
}

async function readBounded(response, budget, onBytes) {
  if (Number(response.headers.get('content-length')) > budget || !response.body) {
    await response.body?.cancel(); throw Error('size');
  }
  const reader = response.body.getReader(), decoder = new TextDecoder(); let size = 0, text = '';
  try {
    while (true) {
      const {done, value} = await reader.read(); if (done) break;
      size += value.byteLength; onBytes(value.byteLength); if (size > budget) throw Error('size');
      text += decoder.decode(value, {stream:true});
    }
    return text + decoder.decode();
  } catch (error) { await reader.cancel().catch(()=>{}); throw error; }
  finally { reader.releaseLock(); }
}

export async function discoverSitemaps(target, {fetcher=globalThis.fetch, allowHttp=false,maxDiscoveryUrls=500}={}) {
  const limit=validateDiscoveryLimit(maxDiscoveryUrls), maxFiles=fileBudget(limit);
  const origin = new URL(target).origin;
  const queue = [`${origin}/sitemap.xml`], seen = new Set(), pages = new Set();
  const notes = []; let files = 0, parsed = 0, capped = false, bytes=0, requests=0, retries=0; const reasons=new Set();
  const deadline = Date.now() + MAX_TOTAL_MS;
  while (queue.length && files < maxFiles && Date.now() < deadline && bytes < MAX_TOTAL_BYTES && pages.size < limit) {
    const url = queue.shift(); if (seen.has(url)) continue; seen.add(url); files++;
    try {
      let sitemap, responseStatus, retryCount=0;
      for(;;){
        let transient=false;
        try {
          requests++;
          const signal = AbortSignal.timeout(Math.max(1, Math.min(FILE_TIMEOUT_MS, deadline-Date.now())));
          const response = await fetcher(url, {method:'GET',redirect:'manual',signal,headers:{Accept:'application/xml,text/xml;q=0.9,*/*;q=0.1'}});
          responseStatus=response.status;
          if (!response.ok) {
            await response.body?.cancel();
            transient=[502,503,504].includes(response.status);
            if (!transient) break;
          } else {
            sitemap = parseSitemap(await readBounded(response,Math.min(MAX_BYTES,MAX_TOTAL_BYTES-bytes),n=>{bytes+=n;}));
            break;
          }
        } catch(error) {
          responseStatus=undefined;
          if(error?.message==='size')throw error;
          transient=true;
        }
        if(transient&&retryCount===0&&retries<MAX_RETRIES&&deadline-Date.now()>=1000&&bytes<MAX_TOTAL_BYTES){retryCount++;retries++;continue;}
        if(responseStatus==null)throw Error('read-failed');
        break;
      }
      if(responseStatus!=null&&(responseStatus<200||responseStatus>=300)){
        notes.push({url,status:`HTTP ${responseStatus}`,retries:retryCount});
        if(files===1&&responseStatus===404)queue.push(`${origin}/sitemap_index.xml`);
        else {reasons.add('http-status');capped=true;}
        continue;
      }
      if (!sitemap) {notes.push({url,status:'XML không hỗ trợ hoặc không hợp lệ'});reasons.add('invalid-xml');capped=true;continue;}
      parsed++; notes.push({url,status:sitemap.kind==='index'?'Sitemap index':'URL set',retries:retryCount});
      if (sitemap.locations.length > MAX_XML_ENTRIES) { capped=true;reasons.add('xml-entry-limit'); }
      if (sitemap.kind==='index') {
        for (const loc of sitemap.locations) {
          const next = sitemapUrl(loc,target);
          if (next && !seen.has(next) && !queue.includes(next)) {
            if (queue.length >= maxFiles) {capped=true;reasons.add('sitemap-file-limit');break;} queue.push(next);
          }
        }
      } else {
        // Bounded batches in this invocation; no persistent queue or extra browser visits.
        for(let offset=0;offset<sitemap.locations.length;offset+=BATCH_SIZE){
          if(Date.now()>=deadline){capped=true;reasons.add('time-limit');break;}
          for(const page of discoverLinks(sitemap.locations.slice(offset,offset+BATCH_SIZE),target,{allowHttp})){
            if(pages.size>=limit&&!pages.has(page)){capped=true;reasons.add('url-limit');break;}
            pages.add(page);
          }
          if(pages.size>=limit){capped=true;reasons.add('url-limit');break;}
        }
      }
    } catch (error) {notes.push({url,status:'Không đọc được trong giới hạn thời gian/kích thước'});reasons.add('read-failed');capped=true;if(error?.message==='size'){capped=true;reasons.add('byte-limit');}if(Date.now()>=deadline){capped=true;reasons.add('time-limit');}}
  }
  if(queue.length){if(files>=maxFiles)reasons.add('sitemap-file-limit');if(Date.now()>=deadline)reasons.add('time-limit');if(bytes>=MAX_TOTAL_BYTES)reasons.add('byte-limit');if(pages.size>=limit)reasons.add('url-limit');}
  return {urls:[...pages], files, parsed, requests, retries, capped:capped||queue.length>0, notes, limits:{urls:limit,files:maxFiles,bytes:MAX_TOTAL_BYTES,perFileBytes:MAX_BYTES,ms:MAX_TOTAL_MS,batchSize:BATCH_SIZE,retryLimit:MAX_RETRIES,fileTimeoutMs:FILE_TIMEOUT_MS,requestLimit:maxFiles+MAX_RETRIES},bytes,remainingSitemaps:queue.length,reasons:[...reasons]};
}

// URL heuristics, not a CMS schema or a guarantee of page content.
export function classifyPage(raw) {
  let parts; try {parts=new URL(raw).pathname.toLowerCase().split('/').filter(Boolean).map(x=>decodeURIComponent(x));}catch{return 'unknown';}
  if (/^(vi|en|zh|ko|ja|fr|de|es|pt|ru|th|id)(-[a-z]{2})?$/.test(parts[0]||'')) parts.shift();
  if (!parts.length) return 'home';
  if (parts[0]==='pages') parts.shift();
  const [first, second] = parts, last=parts.at(-1);
  if (/^(contact|lien-he|dat-lich|booking)$/.test(last||'')) return 'contact';
  if (/^(about|about-us|gioi-thieu)$/.test(last||'')) return 'about';
  if (/^(products?|san-pham|phu-tung)$/.test(first||'')) return second?'product-detail':'product-list';
  if (/^(services?|dich-vu)$/.test(first||'')) return second?'service-detail':'service-list';
  if (/^(posts?|articles?|blog|news|tin-tuc|bai-viet)$/.test(first||'')) return second?'article-detail':'article-list';
  if (parts.length===1 && /^dich-vu-/.test(first||'')) return 'service-detail';
  return 'unknown';
}

export function nextPage(pending, visitedTypes) {
  // Prefer one representative of each recognized page type, then original queue order.
  const i = pending.findIndex(url => {const type=classifyPage(url);return type!=='unknown'&&!visitedTypes.has(type);});
  return pending.splice(i<0?0:i,1)[0];
}
