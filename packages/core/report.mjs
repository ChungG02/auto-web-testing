const esc=s=>String(s??'').replace(/\r?\n/g,' ').replace(/[|<>`]/g,c=>({'|':'\\|','<':'&lt;','>':'&gt;','`':'\\`'}[c]));
export function markdownReport(run){
  const r=run.result;if(!r)throw Error('Chưa có kết quả');const s=r.summary;
  const lines=['# Báo cáo Auto Web Testing',`**Dự án:** ${esc(run.project)}`,`**URL:** ${esc(run.target_url)}`,`**Mã kiểm thử:** ${esc(run.id)}`,`**Trạng thái:** ${esc(run.status)}`,'','## Tổng quan',`- Điểm kiểm tra nội bộ: ${s.score??'N/A'}/100`,`- Trang đã truy cập: ${s.pages}/${r.discovery.discovered} URL phát hiện; ${s.visits} lượt trang/thiết bị`,`- PASS: ${s.counts.PASS} · FAIL: ${s.counts.FAIL} · REVIEW: ${s.counts.REVIEW}`,'','## Danh sách vấn đề','| Mã | Nhóm | Trạng thái | Mức độ tham khảo | URL | Thiết bị | Thực tế | Hướng xử lý |','|---|---|---|---|---|---|---|---|'];
  for(const p of r.results)for(const c of p.checks)if(c.status!=='PASS')lines.push('| '+[c.id,c.category,c.status,c.severity,c.url,c.device,c.actual,c.fix].map(esc).join(' | ')+' |');
  if(!s.issues)lines.push('| — | — | — | — | — | — | Không ghi nhận vấn đề trong phạm vi chạy | — |');
  const detailed=r.results.flatMap(p=>p.checks.filter(c=>c.status!=='PASS'&&c.elements?.length));
  if(detailed.length){lines.push('','## Chi tiết phần tử / tài nguyên');for(const c of detailed){lines.push('',`### ${esc(c.id)} · ${esc(c.url)} · ${esc(c.device)}`);for(const [i,e] of c.elements.entries())lines.push(`- Mục ${i+1}: ${esc(e.state||'—')} | URL: ${esc(e.url||'—')} | Selector: ${esc(e.selector||'—')} | HTTP: ${esc(e.httpStatus??'Không ghi nhận')} | Thời gian: ${esc(e.durationMs==null?'Không đo được':e.durationMs+' ms')} | Hướng xử lý: ${esc(e.fix||c.fix)}`);}}
  lines.push('','## Bằng chứng');for(const p of r.results)if(p.screenshot)lines.push(`- ${esc(p.url)} · ${esc(p.device)}: ${esc(p.screenshot)} (xem trên Dashboard có xác thực)`);
  if(r.comparison)lines.push('','## So sánh với lần kiểm thử trước',`- Đã xác nhận PASS: ${r.comparison.fixed.length}`,`- Còn lỗi: ${r.comparison.persisting.length}`,`- Lỗi mới: ${r.comparison.newFailures.length}`,`- Chưa xác nhận: ${r.comparison.unconfirmed.length}`);
  lines.push('','## Phạm vi và giới hạn',...r.limitations.map(x=>'- '+esc(x)),'','Điểm này không phải chứng nhận nghiệm thu toàn bộ website.');return lines.join('\n')+'\n';
}
