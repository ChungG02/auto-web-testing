import {VALIDATION_RULES} from './website-validation.mjs';
import {ADVANCED_RULES} from './advanced-browser.mjs';
import {UNIVERSAL_RULES,universalChecks} from './universal.mjs';
// Rules are deterministic and intentionally bounded. REVIEW is never counted as PASS.
export const RULES={
 ...UNIVERSAL_RULES,
 ...ADVANCED_RULES,
 ...VALIDATION_RULES,
 'LINK-001':{category:'Liên kết',title:'Trang không trả về HTTP thành công',severity:'High',fix:'Kiểm tra route, trạng thái deploy, redirect hoặc nội dung bị xóa. Sửa đường dẫn hoặc cấu hình chuyển hướng đúng đích.'},
 'SEO-001':{category:'SEO',title:'Thiếu tiêu đề trang',severity:'Medium',fix:'Bổ sung thẻ <title> riêng, mô tả đúng nội dung của trang.'},
 'SEO-002':{category:'SEO',title:'Thiếu meta description',severity:'Medium',fix:'Bổ sung meta description trong layout hoặc trường SEO của CMS.'},
 'SEO-003':{category:'SEO',title:'Thiếu tiêu đề H1',severity:'Medium',fix:'Bổ sung tiêu đề chính H1 phù hợp nội dung; không chỉ dùng CSS để giả lập tiêu đề.'},
 'I18N-001':{category:'Đa ngôn ngữ',title:'Thiếu thuộc tính ngôn ngữ HTML',severity:'Medium',fix:'Đặt lang của thẻ html theo locale đang hiển thị.'},
 'UI-001':{category:'Giao diện',title:'Hình ảnh trong viewport không tải được',severity:'High',fix:'Kiểm tra src, đường dẫn media, quyền truy cập và trạng thái HTTP của ảnh.'},
 'RES-001':{category:'Responsive',title:'Trang tràn chiều ngang',severity:'High',fix:'Kiểm tra phần tử vượt viewport, min-width, bảng và flex/grid. Bọc bảng trong vùng overflow-x-auto khi phù hợp.'},
 'A11Y-001':{category:'Accessibility',title:'Ảnh hiển thị thiếu thuộc tính alt',severity:'Medium',fix:'Thêm alt mô tả ảnh có ý nghĩa; ảnh trang trí dùng alt="".'},
 'ERR-001':{category:'Độ ổn định',title:'JavaScript phát sinh lỗi chưa xử lý',severity:'Medium',fix:'Kiểm tra stack/message, dữ liệu đầu vào và xử lý exception. Xác định mức ảnh hưởng đến tính năng.'},
 'ERR-002':{category:'Độ ổn định',title:'Tài nguyên trả về HTTP 4xx/5xx',severity:'Medium',fix:'Kiểm tra URL tài nguyên, cấu hình CDN/API và response HTTP. Đối chiếu xem lỗi có ảnh hưởng người dùng.'},
 'ERR-004':{category:'Độ ổn định',title:'Request thất bại ở tầng mạng',severity:'Medium',fix:'Kiểm tra kết nối, DNS, TLS hoặc timeout của tài nguyên; chạy lại để xác nhận.'},
 'ERR-003':{category:'Môi trường kiểm thử',title:'Request bị giới hạn bởi cấu hình kiểm thử',severity:'Low',fix:'Xác minh domain tài nguyên thuộc dự án, bổ sung host tin cậy nếu cần. Không nới quyền cho domain tùy ý.'},
 'PERF-001':{category:'Hiệu năng',title:'DOMContentLoaded vượt ngưỡng tham khảo',severity:'Medium',fix:'Đối chiếu nhiều lần đo; kiểm tra tài nguyên chặn render, script và thời gian phản hồi. Đây không phải điểm Lighthouse.'},
 'SYS-001':{category:'Môi trường kiểm thử',title:'Không hoàn thành lượt kiểm tra',severity:'Medium',fix:'Kiểm tra kết nối, timeout, redirect, quyền truy cập và giới hạn Browser Run; chạy lại trước khi kết luận.'}
};
export function record(id,status,actual,expected,extra={}) {
  const r=RULES[id]; if(!r)throw Error('Unknown rule');
  return {id,...r,status,actual:String(actual).slice(0,1200),expected,...(status==='SKIP'?{skipReason:'UNSPECIFIED'}:{}),...extra};
}
export function evaluateSnapshot(s, logs, {desktopOnly=false}={}) {
  const out=[]; const check=(id,fail,actual,expected,extra)=>out.push(record(id,fail?'FAIL':'PASS',actual,expected,extra));
  if(desktopOnly){
    check('SEO-001',!s.title,s.title||'Không có title','Có title không rỗng');
    check('SEO-002',!s.description,s.description||'Không có meta description','Có mô tả không rỗng');
    check('SEO-003',s.h1===0,`${s.h1} H1`,'Có ít nhất 1 H1');
    check('I18N-001',!s.lang,s.lang||'Không có lang','Có lang trên html');
  }
  const blocked=logs.blocked||[];
  const isBlocked=url=>logs.blockedUrls?.has(url)||blocked.includes(url);
  const compact=value=>String(value??'').slice(0,1200);
  const imageDetail=i=>{
    const n=logs.resourceByUrl?.get(i.src), state=isBlocked(i.src)?'Blocked':(['Timeout','Network failed'].includes(n?.state)?n.state:(i.state||'Failed'));
    const fix=state==='Blocked'?'Xác minh tài nguyên được phép trong ASSET_HOSTS; không sửa website chỉ vì request bị công cụ chặn.':['Timeout','Network failed'].includes(state)?'Đối chiếu lỗi mạng/timeout và chạy lại trước khi kết luận ảnh hỏng.':state==='Pending'||state==='Lazy pending'?'Kiểm tra lazy loading, kích thước ảnh và đo lại sau khi ảnh tải; chưa kết luận ảnh hỏng.':n?.status===404?'Kiểm tra src/currentSrc, đường dẫn media và file gốc trả về 404.':n?.status>=500?'Kiểm tra dịch vụ media/CDN trả về lỗi máy chủ.':'Kiểm tra URL ảnh, định dạng, HTTP response và khả năng giải mã ảnh.';
    return {kind:'image',url:compact(i.src),selector:compact(i.selector),box:i.box,loading:i.loading,state,httpStatus:n?.status??null,durationMs:i.durationMs??null,reason:n?.reason?compact(n.reason):null,fix};
  };
  const imageDetails=[...s.broken,...(s.pendingDetails||[])].slice(0,10).map(imageDetail);
  const imageFail=s.broken.some(i=>!isBlocked(i.src)&&!['Blocked','Timeout','Network failed'].includes(logs.resourceByUrl?.get(i.src)?.state));
  const imgStatus=imageFail?'FAIL':s.broken.length||s.pendingImages?'REVIEW':'PASS';
  const imageEnvironment=imgStatus==='REVIEW'&&imageDetails.length>0&&imageDetails.length===s.broken.length+s.pendingImages&&imageDetails.every(i=>i.state==='Blocked');
  out.push(record('UI-001',imgStatus,s.broken.length||s.pendingImages?`${s.broken.length} ảnh không giải mã/tải được; ${s.pendingImages} ảnh chưa tải xong`:'Không phát hiện ảnh lỗi trong viewport','Ảnh trong viewport tải thành công',{title:imgStatus==='REVIEW'?'Hình ảnh trong viewport cần đánh giá':RULES['UI-001'].title,selector:imageDetails[0]?.selector,elements:imageDetails,...(imageEnvironment?{source:'environment',category:'Môi trường kiểm thử'}:{}),fix:imageDetails.length?'Đối chiếu trạng thái từng ảnh bên dưới và áp dụng hướng xử lý tương ứng.':RULES['UI-001'].fix}));
  check('RES-001',s.overflow>2,`Vượt ${s.overflow} px${s.offenders.length?' | '+s.offenders.join(', '):''}`,'Không tràn chiều ngang trang quá 2 px',{selector:s.offenders[0],elements:(s.offenderDetails||[]).map(i=>({kind:'element',selector:compact(i.selector),box:i.box,state:'Overflow',fix:RULES['RES-001'].fix}))});
  check('A11Y-001',s.missingAlt.length>0,s.missingAlt.length?s.missingAlt.join('\n'):'Không phát hiện ảnh thiếu alt trong viewport','Ảnh có thuộc tính alt',{selector:s.missingAlt[0],elements:(s.altDetails||[]).map(i=>({...imageDetail(i),state:'Missing alt',fix:RULES['A11Y-001'].fix}))});
  check('ERR-001',logs.errors.length>0,logs.errors.join('\n')||'Không ghi nhận pageerror trong cửa sổ quan sát','Không phát sinh pageerror');
  const resourceDetails=(filter,fix)=>(logs.network||[]).filter(filter).slice(0,10).map(n=>({kind:'resource',url:compact(n.url),state:n.state,httpStatus:n.status??null,resourceType:n.resourceType,reason:n.reason?compact(n.reason):null,fix}));
  out.push(record('ERR-002',logs.http.length?'FAIL':'PASS',logs.http.join('\n')||'Không ghi nhận HTTP 4xx/5xx từ tài nguyên được phép','Tài nguyên được phép không trả về HTTP 4xx/5xx',{elements:resourceDetails(n=>n.status>=400,RULES['ERR-002'].fix)}));
  if(blocked.length)out.push(record('ERR-003','REVIEW',blocked.join('\n'),'Tài nguyên cần thiết được phép tải',{elements:resourceDetails(n=>n.state==='Blocked',RULES['ERR-003'].fix),source:'environment'}));
  if(logs.failed.length)out.push(record('ERR-004','REVIEW',logs.failed.join('\n'),'Không có request thất bại ở tầng mạng',{elements:resourceDetails(n=>['Timeout','Network failed'].includes(n.state),RULES['ERR-004'].fix)}));
  out.push(record('PERF-001',s.dcl==null||s.dcl>3000?'REVIEW':'PASS',s.dcl==null?'Không đo được':`${s.dcl} ms`,'DOMContentLoaded ≤ 3000 ms (ngưỡng nội bộ)'));
  return [...out,...universalChecks(s.universal,record,desktopOnly)];
}
export const isEnvironmentIssue=c=>c.source==='environment'||['ERR-003','SYS-001'].includes(c.id);
export const issueCategory=c=>isEnvironmentIssue(c)?'Môi trường kiểm thử':c.category;
export function issueBreakdown(checks){
 const issues=checks.filter(c=>c.status==='FAIL'||c.status==='REVIEW');
 return {websiteFailures:issues.filter(c=>c.status==='FAIL'&&!isEnvironmentIssue(c)).length,websiteReviews:issues.filter(c=>c.status==='REVIEW'&&!isEnvironmentIssue(c)).length,environment:issues.filter(isEnvironmentIssue).length};
}
export const issueKey=(r)=>JSON.stringify([r.id,r.url,r.device]);
export function summarize(results) {
  const checks=results.flatMap(p=>p.checks), counts={PASS:0,FAIL:0,REVIEW:0,SKIP:0};
  for(const c of checks)counts[c.status]++;
  const n=counts.PASS+counts.FAIL;
  const issues=checks.filter(x=>x.status==='FAIL'||x.status==='REVIEW');
  const categories={}, severity={Critical:0,High:0,Medium:0,Low:0};
  for(const i of issues){categories[issueCategory(i)]=(categories[issueCategory(i)]||0)+1;if(i.status==='FAIL')severity[i.severity]++;}
  return {counts,...issueBreakdown(checks),score:n?Math.round(counts.PASS/n*100):null,issues:issues.length,categories,severity,pages:new Set(results.map(x=>x.url)).size,visits:results.length};
}
export function compareRuns(previous,current){
  const old=previous.results.flatMap(p=>p.checks).filter(x=>x.status==='FAIL');
  const newChecks=new Map(current.results.flatMap(p=>p.checks).map(x=>[issueKey(x),x]));
  const oldKeys=new Set(old.map(issueKey));
  const outcome=x=>{const c=newChecks.get(issueKey(x));if(x.id!=='LINK-002')return c?.status;const oldBad=(x.auditedLinks||[]).filter(a=>a.state==='FAIL');if(!oldBad.length)return undefined;const now=new Map((c?.auditedLinks||[]).map(a=>[a.url,a.state]));if(oldBad.some(a=>now.get(a.url)==='FAIL'))return 'FAIL';return oldBad.every(a=>now.get(a.url)==='PASS')?'PASS':undefined;};
  return {fixed:old.filter(x=>outcome(x)==='PASS').map(issueKey),persisting:old.filter(x=>outcome(x)==='FAIL').map(issueKey),unconfirmed:old.filter(x=>!['PASS','FAIL'].includes(outcome(x))).map(issueKey),newFailures:[...newChecks.values()].filter(x=>x.status==='FAIL'&&!oldKeys.has(issueKey(x))).map(issueKey)};
}
