import {validationConfig} from './website-validation.mjs';
export const splitHosts = (s='') => String(s).split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
export function normalizeUrl(raw, {allowHttp=false}={}) {
  if(typeof raw!=='string' || raw.length>2048) throw new Error('URL không hợp lệ.');
  let u; try { u=new URL(raw.trim()); } catch { throw new Error('URL không hợp lệ.'); }
  if((u.protocol!=='https:' && !(allowHttp&&u.protocol==='http:')) || u.username || u.password || (!allowHttp&&u.port)) throw new Error('Chỉ chấp nhận HTTPS, không credentials hoặc cổng tùy chỉnh.');
  u.hash=''; u.search='';
  return u.href;
}
export function isExcluded(url) {
  const p=decodeURIComponentSafe(new URL(url).pathname).toLowerCase();
  return /(?:^|\/)(?:admin|wp-admin|wp-login\.php|login|logout|sign-in|sign-out|cart|checkout|account|api|delete|remove|unsubscribe)(?:\/|$)/.test(p) || /\.(?:pdf|zip|docx?|xlsx?|png|jpe?g|webp|gif|svg|mp4|xml|json|ico|css|js)$/i.test(p);
}
function decodeURIComponentSafe(s){try{return decodeURIComponent(s)}catch{return s}}
export function validateTarget(raw, hosts, opts={}) {
  const url=normalizeUrl(raw,opts), u=new URL(url);
  if(!hosts.includes(u.hostname.toLowerCase())) throw new Error('Domain chưa được cấp phép trong ALLOWED_HOSTS.');
  if(isExcluded(url)) throw new Error('URL thuộc nhóm trang không được phép kiểm thử tự động.');
  return url;
}
export function discoverLinks(rawLinks, target, opts={}) {
  const origin=new URL(target).origin, out=new Set();
  for(const raw of rawLinks||[]) {
    try {const u=new URL(raw,target); if(u.search||u.origin!==origin) continue; const url=normalizeUrl(u.href,opts); if(!isExcluded(url)) out.add(url);} catch {}
  }
  return [...out];
}
export function canRequest(raw, method, target, assets=[], isNavigation=false) {
  if(!['GET','HEAD'].includes(method)) return false;
  try {const u=new URL(raw), origin=new URL(target).origin; if(['data:','blob:','about:'].includes(u.protocol)) return !isNavigation;
    if(u.username||u.password) return false;
    if(u.origin===origin) return !isNavigation || (!u.search && !isExcluded(u.href));
    return !isNavigation && u.protocol==='https:' && !u.port && assets.includes(u.hostname.toLowerCase());
  } catch {return false;}
}
export const DISCOVERY_LIMITS = Object.freeze([500,2000,5000,10000]);
export const DEFAULT_DISCOVERY_LIMIT = 500;
export function validateDiscoveryLimit(raw=DEFAULT_DISCOVERY_LIMIT) {
  const value=Number(raw);
  if(!DISCOVERY_LIMITS.includes(value)) throw new Error('Giới hạn khám phá phải là 500, 2000, 5000 hoặc 10000 URL.');
  return value;
}
// CLI-only normalization; API still requires an array of valid device names.
export function parseDeviceArgs(args) {
  const i=args.indexOf('--devices');
  if(i<0) return ['desktop','mobile'];
  const values=[];
  for(let j=i+1;j<args.length&&!args[j].startsWith('--');j++) values.push(args[j]);
  return values.join(' ').split(/[,\s]+/).filter(Boolean);
}
export function scanConfig(input,max=5) {
  const limit=Math.min(5,Math.max(1,Number(max)||5));
  const pages=Number(input.maxPages??3);
  if(!Number.isInteger(pages)||pages<1||pages>limit) throw new Error(`Số trang phải từ 1 đến ${limit}.`);
  const devices=input.devices??['desktop','mobile'];
  if(!Array.isArray(devices)||!devices.length||devices.some(x=>!['desktop','mobile','tablet'].includes(x))) throw new Error('Thiết bị không hợp lệ.');
  if(input.advanced!==undefined&&typeof input.advanced!=='boolean')throw new Error('advanced phải là boolean.');
  if(input.visual!==undefined&&typeof input.visual!=='boolean')throw new Error('visual phải là boolean.');
  const validation=validationConfig(input.validation);
  return {...(input.visual===true?{visual:true}:{}),...(validation?{validation}:{}),...(input.advanced===true?{advanced:true}:{}),maxPages:pages,devices:[...new Set(devices)],maxDiscoveryUrls:validateDiscoveryLimit(input.maxDiscoveryUrls)};
}
export const VIEWPORTS={desktop:{width:1440,height:900},tablet:{width:768,height:1024},mobile:{width:390,height:844}};
