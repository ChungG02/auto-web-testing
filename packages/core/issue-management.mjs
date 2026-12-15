// Derived from immutable scan results. Workflow states never change test outcomes.
import {enrichRecommendation} from './fix-recommendation.mjs';
import {issueCategory,isEnvironmentIssue} from './rules.mjs';
export const WORKFLOW_STATES=['open','in_progress','resolved','ignored'];
export const WORKFLOW_LABELS={open:'Mở',in_progress:'Đang xử lý',resolved:'Đã xử lý (thủ công)',ignored:'Chấp nhận / bỏ qua'};
const rank={Critical:0,High:1,Medium:2,Low:3};
const pct=(n,d)=>d?Math.round(n/d*10000)/100:null;
const host=url=>{try{return new URL(url).hostname}catch{return 'Không xác định'}};
const statusRank={FAIL:0,REVIEW:1};
const hints={
 'SEO-004':{cause:'Canonical thiếu, trùng hoặc chưa tuyệt đối; kiểm tra domain chuẩn trước khi sửa.',code:'<link rel="canonical" href="https://example.com/duong-dan-chuan" />'},
 'UI-002':{cause:'Nội dung vượt kích thước vùng chứa. Xác minh ellipsis/line-clamp có chủ đích.',code:'/* Nếu cần hiển thị toàn bộ nội dung */\n.content { min-width: 0; overflow-wrap: anywhere; white-space: normal; }'},
 'UI-003':{cause:'Điểm kiểm tra chạm phần tử khác. Xem selector của vật che và bố cục sticky/overlay.',code:'/* Chỉ dùng với lớp phủ trang trí không tương tác */\n.decorative-overlay { pointer-events: none; }'},
 'A11Y-002':{cause:'Điều khiển có thể chưa có tên truy cập. Xác minh accessibility tree.',code:'<button type="button" aria-label="Mở menu">…</button>'},
 'RES-001':{cause:'Phần tử vượt chiều ngang viewport.',code:'.flex-child { min-width: 0; }\n.table-wrapper { max-width: 100%; overflow-x: auto; }'},
 'RES-002':{cause:'Thiếu cấu hình viewport phù hợp.',code:'<meta name="viewport" content="width=device-width, initial-scale=1" />'},
 'SEO-001':{cause:'Thiếu title trong DOM.',code:'<title>Tiêu đề riêng của trang</title>'},
 'SEO-002':{cause:'Thiếu mô tả trong DOM.',code:'<meta name="description" content="Mô tả riêng của trang" />'},
 'UI-001':{cause:'Ảnh có dấu hiệu chưa tải được; xác minh HTTP và chính sách trước khi sửa.',code:'<img src="/media/anh-hop-le.webp" alt="Mô tả ảnh" />'},
 'A11Y-001':{cause:'Ảnh thiếu thuộc tính alt.',code:'<img src="/media/anh.webp" alt="Mô tả ảnh có ý nghĩa" />'},
};
function baseRecommendation(c,e){
 if(c.id==='LINK-002'){
  if(e?.state==='FAIL'&&[404,410].includes(e.httpStatus))return {cause:`Đích trả HTTP ${e.httpStatus}.`,action:'Kiểm tra route và href; khôi phục trang hoặc chuyển hướng đến nội dung tương đương.',code:'<a href="/duong-dan-hop-le">Nội dung liên kết</a>'};
  return {cause:e?.reason||'Chưa xác nhận HTTP thành công.',action:'Kiểm tra lại URL và response trong phạm vi cho phép; không sửa href chỉ vì timeout hoặc hết ngân sách.'};
 }
 if(isEnvironmentIssue(c)||e?.source==='environment')return {cause:e?.reason||'Giới hạn môi trường kiểm thử.',action:'Xác minh cấu hình và phạm vi được phép trước khi thay đổi website.'};
 return {...(hints[c.id]||{cause:'Quan sát theo quy tắc; chưa xác nhận nguyên nhân gốc.'}),action:e?.fix||c.fix};
}
export function recommendation(c,e){
 const environment=isEnvironmentIssue(c)||e?.source==='environment'||(c.id==='LINK-002'&&e?.httpStatus==null&&e?.state==='REVIEW');
 return enrichRecommendation(c,e,baseRecommendation(c,e),environment);
}
export function groupIssues(results=[]){
 const groups=new Map();
 for(const p of results)for(const c of p.checks||[]){
  if(!['FAIL','REVIEW'].includes(c.status))continue;
  const url=c.url||p.url,device=c.device||p.device;
  const elements=c.elements?.length?c.elements:[null];
  for(const e of elements){
   const environment=isEnvironmentIssue(c)||e?.source==='environment'||(c.id==='LINK-002'&&e?.httpStatus==null&&e?.state==='REVIEW');
   const category=environment?'Môi trường kiểm thử':issueCategory(c);
   // A linked destination may affect many pages; resource blocks are grouped by host, not asserted root cause.
   const target=c.id==='ERR-003'&&e?.url?host(e.url):c.id==='LINK-002'&&e?.url?e.url:e?.selector?`${url} · ${e.selector}`:e?.url?e.url:url;
   const key=JSON.stringify([c.id,category,target]);
   const status=c.id==='LINK-002'&&['FAIL','REVIEW'].includes(e?.state)?e.state:c.status;
   let g=groups.get(key);if(!g){g={key,id:c.id,title:c.title,category,target,status,severity:c.severity,environment,occurrences:[],recommendation:recommendation(c,e)};groups.set(key,g);}
   if(statusRank[status]<statusRank[g.status]){g.status=status;g.recommendation=recommendation(c,e);}
   const occurrence=g.occurrences.find(o=>o.url===url&&o.device===device&&o.status===status);
   if(occurrence){if(e)occurrence.elements.push(e);}else g.occurrences.push({...c,url,device,status,category,source:environment?'environment':c.source,rawActual:c.actual,actual:c.id==='LINK-002'&&e?`${e.url} · ${e.httpStatus==null?'Không có HTTP status':'HTTP '+e.httpStatus} · ${e.reason||e.state}`:c.actual,elements:e?[e]:[],evidenceError:c.evidenceError||p.evidenceError});
  }
 }
 return [...groups.values()].map(g=>({...g,pages:new Set(g.occurrences.map(x=>x.url)).size,devices:[...new Set(g.occurrences.map(x=>x.device))],elementCount:g.occurrences.reduce((n,x)=>n+x.elements.length,0)})).sort((a,b)=>statusRank[a.status]-statusRank[b.status]||Number(a.environment)-Number(b.environment)||(rank[a.severity]??9)-(rank[b.severity]??9)||a.key.localeCompare(b.key));
}
export function qualityMetrics(result={}){
 const checks=(result.results||[]).flatMap(p=>p.checks||[]),counts={PASS:0,FAIL:0,REVIEW:0,SKIP:0};const categories={};
 for(const c of checks){if(!(c.status in counts))continue;counts[c.status]++;const cat=issueCategory(c);const a=categories[cat]??={PASS:0,FAIL:0,REVIEW:0,SKIP:0};a[c.status]++;}
 const total=Object.values(counts).reduce((a,b)=>a+b,0),groups=groupIssues(result.results||[]),fails=groups.filter(g=>g.status==='FAIL'&&!g.environment).length,reviews=groups.filter(g=>g.status==='REVIEW'&&!g.environment).length,environment=groups.filter(g=>g.environment).length;
 const discovered=result.discovery?.discovered??0,scanned=result.discovery?.scanned??new Set((result.results||[]).map(p=>p.url)).size;
 return {counts,total,passRate:pct(counts.PASS,total),confirmedScore:pct(counts.PASS,counts.PASS+counts.FAIL),coverage:discovered?Math.round(scanned/discovered*100000)/1000:null,scanned,discovered,groups:groups.length,fails,reviews,environment,gate:fails?'BLOCKED':!total||!counts.PASS||!discovered||result.partial||reviews||environment||counts.SKIP||scanned<discovered||result.discovery?.capped||result.discovery?.sitemap?.remainingSitemaps||result.discovery?.sitemap?.reasons?.length||result.linkAudit?.skippedOccurrences||result.linkAudit?.unanswered?'REVIEW':'PASS_IN_SCOPE',categories:Object.entries(categories).map(([name,c])=>({name,...c,total:Object.values(c).reduce((a,b)=>a+b,0),passRate:pct(c.PASS,Object.values(c).reduce((a,b)=>a+b,0))}))};
}
// Compare only like-for-like evidence. Absence from a sampled scan is not a fix.
export function compareIssueGroups(previous,current){
 const old=groupIssues(previous.results),next=groupIssues(current.results),newKeys=new Map(next.map(g=>[g.key,g]));
 const checks=current.results.flatMap(p=>p.checks||[]);
 const rows=old.map(g=>{const match=newKeys.get(g.key);if(match)return {key:g.key,id:g.id,target:g.target,outcome:match.status==='FAIL'?'persisting':'review'};
 let confirmed=false;
 if(g.occurrences.some(o=>o.advanced))confirmed=false;
 else if(g.id==='LINK-002')confirmed=checks.some(c=>c.id==='LINK-002'&&c.auditedLinks?.some(a=>a.url===g.target&&a.state==='PASS'));
 else if(g.occurrences.every(o=>!o.elements.length))confirmed=g.occurrences.every(o=>checks.some(c=>c.id===o.id&&c.url===o.url&&c.device===o.device&&c.status==='PASS'));
 return {key:g.key,id:g.id,target:g.target,outcome:confirmed?'verified_pass':'unconfirmed'};});
 for(const g of next)if(!old.some(o=>o.key===g.key))rows.push({key:g.key,id:g.id,target:g.target,outcome:g.status==='FAIL'?'new_failure':'new_review'});
 return rows;
}
