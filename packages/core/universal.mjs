import {discoverLinks,canRequest} from './policy.mjs';
export const LINK_BUDGET=12;
export const LINK_TIME_MS=24000;
export const LINK_TIMEOUT_MS=4500;
export const LINK_RULES={
 'LINK-002':{category:'Liên kết',title:'Kiểm tra HTTP của liên kết nội bộ',severity:'High',fix:'Sửa href, khôi phục trang đích hoặc chuyển hướng tới nội dung phù hợp. Với REVIEW, kiểm tra lại trước khi sửa.'},
};
export const UNIVERSAL_RULES={...LINK_RULES,
 'SEO-004':{category:'SEO',title:'Canonical cần đánh giá',severity:'Medium',fix:'Đặt một canonical URL tuyệt đối, đúng trang chuẩn; kiểm tra chiến lược canonical trước khi thay đổi.'},
 'SEO-005':{category:'SEO',title:'Cấu trúc heading cần đánh giá',severity:'Low',fix:'Dùng cấp heading theo cấu trúc nội dung; không đổi cấp chỉ để tạo kiểu chữ.'},
 'SEO-006':{category:'SEO',title:'Meta robots yêu cầu không lập chỉ mục',severity:'Medium',fix:'Kiểm tra mục tiêu index của trang; bỏ noindex chỉ khi trang cần xuất hiện trên công cụ tìm kiếm.'},
 'RES-002':{category:'Responsive',title:'Thiếu viewport phù hợp thiết bị',severity:'High',fix:'Bổ sung meta viewport width=device-width, initial-scale=1; kiểm tra layout mobile.'},
 'UI-002':{category:'Giao diện',title:'Nội dung có dấu hiệu bị cắt',severity:'Medium',fix:'Kiểm tra chiều cao, overflow, line-clamp và ellipsis; chỉ sửa khi nội dung cần thiết bị mất.'},
 'UI-003':{category:'Giao diện',title:'Điểm giữa điều khiển có thể bị che khuất',severity:'Medium',fix:'Kiểm tra overlay, z-index, sticky header và pointer-events; xác nhận tương tác thực tế.'},
 'A11Y-002':{category:'Accessibility',title:'Điều khiển có thể thiếu tên truy cập',severity:'Medium',fix:'Bổ sung nhãn hiển thị, label liên kết, aria-label hoặc aria-labelledby phù hợp; xác nhận bằng accessibility tree.'},
 'FUNC-001':{category:'Chức năng',title:'Liên kết fragment chưa tìm thấy đích',severity:'Medium',fix:'Kiểm tra href fragment, id đích và cơ chế điều hướng JavaScript; xác nhận thao tác trên trang.'},
 'FUNC-002':{category:'Chức năng',title:'Form thiếu dấu hiệu nút gửi',severity:'Medium',fix:'Kiểm tra button submit hoặc cơ chế JavaScript gửi form. Không gửi dữ liệu thử trên production.'},
 'I18N-002':{category:'Đa ngôn ngữ',title:'Thuộc tính lang không hợp lệ',severity:'Medium',fix:'Sử dụng mã ngôn ngữ BCP 47 phù hợp với nội dung, ví dụ vi hoặc en-US.'},
};
// URL is the fallback. Structured metadata is a hint, not CMS verification.
export function classifyWithDom(urlType, hints=[]){
 const map={Product:'product-detail',Article:'article-detail',NewsArticle:'article-detail',BlogPosting:'article-detail',Service:'service-detail',AboutPage:'about',ContactPage:'contact',CollectionPage:'unknown'};
 const types=[...new Set(hints.map(x=>map[x]).filter(x=>x&&x!=='unknown'))];
 return {type:urlType==='unknown'&&types.length===1?types[0]:urlType,urlType,domTypes:types,source:urlType==='unknown'&&types.length===1?'structured-data':types.includes(urlType)?'url+structured-data':'url',conflict:types.length>1||(urlType!=='unknown'&&types.length>0&&!types.includes(urlType))};
}
export function universalChecks(u, record, primary){
 if(!u)return [];
 const out=[];
 const add=(id,items,expected,scanned, extra={})=>{const list=items||[];out.push(record(id,list.length?'REVIEW':scanned?'PASS':'SKIP',list.length?`${list.length} dấu hiệu (mẫu tối đa 10)`:scanned?'Không ghi nhận dấu hiệu trong mẫu':'Không có phần tử phù hợp',expected,{...(!list.length&&!scanned?{skipReason:'NO_SAMPLE'}:{}),...extra,elements:list.slice(0,10).map(x=>({...x,fix:UNIVERSAL_RULES[id].fix}))}));};
 if(primary){
  add('SEO-004',u.canonicalIssues,'Một canonical tuyệt đối hợp lệ',true,u.canonicalDetails?{details:u.canonicalDetails}:{});
  add('SEO-005',u.headingIssues,'Cấu trúc heading nhất quán',u.headingCount>0);
  add('SEO-006',u.robotsIssues,'Không có chỉ thị noindex ngoài dự kiến',true);
  add('I18N-002',u.langIssues,'Mã lang hợp lệ nếu được khai báo',u.hasLang);
  add('FUNC-001',u.fragmentIssues,'Fragment nội bộ có đích DOM',u.fragmentCount>0);
  add('FUNC-002',u.formIssues,'Form có dấu hiệu điều khiển gửi',u.formCount>0);
 }
 add('RES-002',u.viewportIssues,'Meta viewport width=device-width',true);
 add('UI-002',u.clipped,'Không phát hiện nội dung bị cắt trong mẫu',u.textCount>0);
 add('UI-003',u.covered,'Điểm giữa điều khiển không bị che trong mẫu',u.controlCount>0);
 add('A11Y-002',u.unnamed,'Điều khiển có dấu hiệu tên truy cập',u.controlCount>0);
 return out;
}
// Same-origin only. GET with manual redirects, bounded globally, never submit forms.
export async function probeLinks({links,target,base=target,fetcher=globalThis.fetch,cache=new Map(),budget={left:LINK_BUDGET},allowHttp=false,deadline=Date.now()+LINK_TIME_MS,concurrency=1,maxNew=LINK_BUDGET,maxRequests=LINK_BUDGET,retryTransient=false}){
 const candidates=discoverLinks(links.map(raw=>{try{return new URL(raw,base).href}catch{return raw}}),target,{allowHttp}).filter(x=>x!==base&&x!==target);
 const fresh=candidates.filter(url=>!cache.has(url)).slice(0,maxNew);let cursor=0,requests=0;
 async function probe(url){
  let current=url,row={kind:'resource',url,state:'REVIEW',httpStatus:null},attempted=false,retried=false;const seen=new Set();
  for(let hop=0;hop<4;hop++){
   if(budget.left<=0||requests>=maxRequests||Date.now()>=deadline||!canRequest(current,'GET',target,[],true)){row.reason='Giới hạn request hoặc redirect';row.source='environment';break;}
   budget.left--;requests++;attempted=true;row.httpStatus=null;
   try{
    const res=await fetcher(current,{method:'GET',redirect:'manual',signal:AbortSignal.timeout(Math.max(1,Math.min(LINK_TIMEOUT_MS,deadline-Date.now()))),headers:{Accept:'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1'}});
    await res.body?.cancel();row.httpStatus=res.status;row.finalUrl=current;
    if([301,302,303,307,308].includes(res.status)){
     const loc=res.headers.get('location');if(!loc){row.reason='Redirect thiếu Location';break;}
     const next=new URL(loc,current).href;if(!canRequest(next,'GET',target,[],true)){row.reason='Redirect ngoài phạm vi';row.source='environment';break;}
     if(retryTransient&&(next===current||seen.has(next))){row.reason='Vòng lặp redirect';break;}seen.add(current);current=next;row.reason='Giới hạn redirect';continue;
    }
    row.state=[404,410].includes(res.status)?'FAIL':res.status>=200&&res.status<300?'PASS':'REVIEW';row.reason=`HTTP ${res.status}`;delete row.source;
    if(retryTransient&&[502,503,504].includes(res.status)&&!retried&&budget.left>0&&requests<maxRequests&&deadline-Date.now()>750){retried=true;hop--;continue;}break;
   }catch(e){row.reason='Không nhận được phản hồi trong giới hạn';row.source='environment';
    if(retryTransient&&!retried&&budget.left>0&&requests<maxRequests&&deadline-Date.now()>750){retried=true;hop--;continue;}break;}
  }
  if(attempted)cache.set(url,{...row,retried});
 }
 const workers=Array.from({length:Math.min(3,Math.max(1,concurrency),fresh.length)},async()=>{while(cursor<fresh.length&&budget.left>0&&requests<maxRequests&&Date.now()<deadline){const url=fresh[cursor++];await probe(url);}});
 await Promise.all(workers);
 const rows=candidates.filter(url=>cache.has(url)).map(url=>cache.get(url));return {rows,skipped:candidates.length-rows.length,total:candidates.length};
}
export function linkCheck(record,{rows,skipped,total}){
 const bad=rows.filter(x=>x.state!=='PASS');const status=bad.some(x=>x.state==='FAIL')?'FAIL':bad.length?'REVIEW':rows.length?'PASS':'SKIP';
 return record('LINK-002',status,`${rows.length}/${total} liên kết được kiểm tra; ${skipped} ngoài ngân sách; ${bad.length} bất thường`,'Liên kết được lấy mẫu trả về HTTP 2xx',{...(status==='SKIP'?{skipReason:total?'BUDGET_EXHAUSTED':'NO_SAMPLE'}:{}),...(bad.length&&bad.every(x=>x.source==='environment')?{source:'environment'}:{}),elements:bad.slice(0,10).map(x=>({...x,fix:x.source==='environment'?'Kiểm tra lại trong phạm vi cho phép; không sửa href chỉ vì chưa nhận được phản hồi.':UNIVERSAL_RULES['LINK-002'].fix})),coverage:{checked:rows.length,total,skipped},auditedLinks:rows.map(x=>({url:x.url,state:x.state,httpStatus:x.httpStatus,reason:x.reason,source:x.source,retried:x.retried}))});
}
