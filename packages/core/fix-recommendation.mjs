// Evidence-based, deterministic suggestions. No generated code is executed.
const bounded=(x,n=500)=>String(x??'').slice(0,n);
const templates={
 'SEO-003':'<h1>Tiêu đề chính của trang</h1>',
 'SEO-005':'<h1>Tiêu đề chính</h1>\n<h2>Mục nội dung</h2>\n<h3>Chi tiết</h3>',
 'SEO-006':'<!-- Chỉ dùng cho trang được phép index -->\n<meta name="robots" content="index,follow" />',
 'I18N-001':'<html lang="vi">', 'I18N-002':'<html lang="vi">',
 'I18N-003':'<!-- Thay bằng URL và locale thực tế; khai báo đối ứng -->\n<link rel="alternate" hreflang="vi" href="https://example.com/" />\n<link rel="alternate" hreflang="en" href="https://example.com/en/" />',
 'I18N-004':'<!-- Ví dụ trang tiếng Anh -->\n<html lang="en">',
 'FUNC-001':'<a href="#contact">Liên hệ</a>\n<section id="contact">…</section>',
 'FUNC-002':'<button type="submit">Gửi</button>',
 'FUNC-003':'<!-- Cập nhật aria-expanded đồng bộ với trạng thái menu -->\n<button type="button" aria-expanded="false" aria-controls="menu">Menu</button>',
 'FUNC-005':'<label>Email <input type="email" name="email" required /></label>',
 'RES-003':'.container { max-width: 100%; min-width: 0; }\nimg { max-width: 100%; height: auto; }',
 'CONTENT-001':'<main><h1>Tiêu đề nội dung</h1><p>Nội dung thực tế</p></main>',
 'MIG-001':'# Ví dụ redirect sau khi mapping được duyệt\n/old-path /new-path 301',
};
const retest={
 'UI-002':'Đối chiếu nội dung cần hiển thị với thiết kế; kiểm tra cùng selector tại viewport cũ. Nếu ellipsis có chủ đích và không mất thông tin thiết yếu, ghi nhận chấp nhận thủ công.',
 'UI-003':'Tại cùng viewport và vị trí cuộn, xác nhận phần tử nhận thao tác; kiểm tra hit-test và phần tử che. Không click nút gây thay đổi dữ liệu.',
 'LINK-002':'Kiểm tra lại đúng URL đích, không chỉ trang nguồn. Kỳ vọng HTTP 2xx hoặc redirect hợp lệ đến nội dung tương đương.',
 'MIG-001':'Đối chiếu mapping cũ/mới đã duyệt; kiểm tra đúng đường dẫn cũ trên origin mới và nội dung đích, không chỉ HTTP 200.',
 'I18N-003':'Đối chiếu danh sách locale mong đợi và các khai báo hreflang, kể cả URL đối ứng.',
 'I18N-004':'Kiểm tra lại chính URL locale đích: HTTP thành công, lang phù hợp và xác nhận nội dung bằng review.',
 'CONTENT-001':'Kiểm tra lại cùng loại trang, trường công khai bị thiếu; đối chiếu yêu cầu CMS riêng nếu cần.',
 'CONTENT-002':'Khám phá lại với cùng cấu hình; xác nhận nhóm URL yêu cầu và phạm vi Discovery trước khi kết luận.',
 'PERF-001':'Đo lại ít nhất ba lần cùng thiết bị và điều kiện; so sánh trung vị với ngưỡng 3000 ms nội bộ.',
 'FUNC-005':'Kiểm tra cùng trường required để trống, native validity phải từ chối; không gửi form thật.',
 'FUNC-006':'Kiểm tra cùng điều khiển carousel trong cô lập mạng, quan sát active slide trước và sau click.',
};
export function enrichRecommendation(c,e,base,environment=false){
 const observed=[];const add=(label,value)=>{if(value!==null&&value!==undefined&&value!=='')observed.push({label,value:bounded(value)});};
 add('Quan sát',c.actual);add('Trạng thái đối tượng',e?.state);add('HTTP',e?.httpStatus);add('Selector',e?.selector);add('Lý do',e?.reason);
 let cause=base.cause,action=base.action,code=base.code??templates[c.id],confidence='low';
 const css=e?.css;
 if(environment){confidence=e?.state==='Blocked'?'high':'medium';cause=e?.reason||base.cause;action=base.action;code=undefined;}
 else if(c.id==='ERR-004'){
  const error=String(e?.reason||c.actual||'');confidence='medium';code=undefined;
  if(/ERR_BLOCKED_BY_ORB/i.test(error)){cause='Chromium chặn phản hồi theo cơ chế Opaque Response Blocking; chưa xác định nguyên nhân gốc.';action='Đối chiếu HTTP status, Content-Type và nội dung thực tế của tài nguyên; kiểm tra URL có trả HTML lỗi thay vì ảnh/SVG. Không tắt bảo mật trình duyệt.';}
  else if(/ERR_NAME_NOT_RESOLVED|ERR_DNS/i.test(error)){cause='Trình duyệt ghi nhận lỗi phân giải tên miền.';action='Kiểm tra DNS của host tài nguyên, cấu hình tên miền và phân giải tại môi trường kiểm thử.';}
  else if(/ERR_CERT|ERR_SSL|ERR_TLS/i.test(error)){cause='Trình duyệt ghi nhận lỗi TLS/chứng chỉ.';action='Kiểm tra chứng chỉ, chuỗi CA, tên miền và thời hạn; không bỏ qua xác thực TLS.';}
  else if(/TIMED_OUT|TIMEOUT/i.test(error)){cause='Request vượt thời gian chờ quan sát.';action='Đo lại cùng điều kiện; kiểm tra kết nối, CDN và thời gian phản hồi trước khi kết luận.';}
  else if(/ERR_BLOCKED_BY_CLIENT|ERR_BLOCKED_BY_ADMINISTRATOR/i.test(error)){cause='Request bị trình duyệt hoặc chính sách môi trường chặn.';action='Đối chiếu chính sách và phạm vi được phép; không nới quyền tùy ý.';}
  else{confidence='low';cause='Request không hoàn thành; nguyên nhân mạng chưa được xác định.';}
 }
 else if(c.id==='UI-002'&&css){const dx=Number(css.scrollWidth)-Number(css.clientWidth),dy=Number(css.scrollHeight)-Number(css.clientHeight);if(Number.isFinite(dx)&&Number.isFinite(dy)){add('Nội dung vượt vùng chứa',`${Math.max(0,dx)} px ngang / ${Math.max(0,dy)} px dọc`);confidence=dx>0||dy>0?'medium':'low';}if(css.textOverflow==='ellipsis'||(css.lineClamp&&css.lineClamp!=='none'&&css.lineClamp!=='0')){cause='Có dấu hiệu rút gọn nội dung bằng CSS; có thể là thiết kế chủ đích.';action='Đối chiếu thiết kế và thông tin cần hiển thị. Chỉ sửa khi nội dung thiết yếu bị mất.';code=undefined;}add('CSS',JSON.stringify(css));}
 else if(c.id==='UI-003'&&e?.obstruction){confidence='medium';add('Phần tử che',JSON.stringify(e.obstruction));cause='Hit-test ghi nhận phần tử khác tại điểm kiểm tra; chưa xác nhận mọi cách tương tác bị chặn.';action='Đối chiếu selector, stacking context và vùng cuộn. Không tắt pointer-events của điều khiển cần tương tác.';code=undefined;}
 else if(c.id==='PERF-001'){const n=Number(String(c.actual).match(/^(\d+) ms$/)?.[1]);if(Number.isFinite(n)){add('Vượt ngưỡng nội bộ',`${Math.max(0,n-3000)} ms`);confidence='medium';cause='Thời gian DOMContentLoaded vượt ngưỡng trong một lần đo; chưa xác định nút thắt.';}code=undefined;}
 else if(c.id==='SEO-004'&&e?.state==='0 canonical'){confidence='high';cause='Không tìm thấy thẻ canonical trong DOM tại thời điểm kiểm tra.';}
 else if([404,410].includes(e?.httpStatus)|| (c.id==='LINK-001'&&/^HTTP (404|410)\b/.test(c.actual))){confidence='high';cause=`Đường dẫn trả về ${e?.httpStatus?'HTTP '+e.httpStatus:bounded(c.actual)}; cần đối chiếu route hoặc mapping trước khi sửa.`;}
 else if(c.status==='FAIL'&&['SEO-001','SEO-002','SEO-003','I18N-001','A11Y-001'].includes(c.id)){confidence='high';}
 else if(e?.state||e?.httpStatus||e?.reason){confidence='medium';}
 return {cause,action,...(code?{code}:{}),confidence,evidence:observed,regression:{steps:environment?'Xác minh cấu hình, chạy lại cùng điều kiện được cấp phép; không nới quyền tùy ý.':retest[c.id]||`Chạy lại ${c.id} trên cùng URL, thiết bị và đối tượng; đối chiếu bằng chứng.`,expected:environment?'Có đủ bằng chứng kiểm thử; không coi request bị chặn là lỗi website.':bounded(c.expected||'Xác nhận đối tượng đạt yêu cầu và lưu bằng chứng.',1000)},source:'rule-based'};
}
// Candidates are additionally scoped by the server to the exact project and target URL.
export function matchKnowledge(group,rows=[],project){
 if(!group||group.environment||!project)return [];
 return rows.filter(x=>x.project===project&&x.state==='verified_manual'&&x.group_key===group.key&&x.issue_id===group.id&&x.target===group.target&&x.observed_status===group.status).sort((a,b)=>String(b.updated_at).localeCompare(String(a.updated_at))).slice(0,3).map(x=>({id:x.id,run_id:x.run_id,updated_at:x.updated_at,cause:bounded(x.cause,2000),resolution:bounded(x.resolution,4000),regression:bounded(x.regression,4000)}));
}
export const CONFIDENCE_LABELS={high:'Cao — dấu hiệu trực tiếp',medium:'Trung bình — cần đối chiếu',low:'Thấp — giả thuyết'};
