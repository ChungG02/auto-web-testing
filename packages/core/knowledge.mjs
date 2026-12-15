// Human-authored knowledge, not an automatic assertion of a fix.
export const KB_STATES=['proposed','applied','verified_manual'];
export function validateKnowledge(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Dữ liệu không hợp lệ.');
 const {key,state}=input;if(typeof key!=='string'||!key||key.length>8192||!KB_STATES.includes(state))throw Error('Nhóm hoặc trạng thái không hợp lệ.');
 const result={key,state};for(const [name,max] of [['cause',2000],['resolution',4000],['regression',4000]]){const value=input[name];if(typeof value!=='string'||!value.trim()||value.length>max)throw Error(`${name}: cần nội dung từ 1 đến ${max} ký tự.`);result[name]=value.trim();}
 return result;
}
const esc=v=>String(v??'—').replace(/[\\`*_[\]<>|!]/g,c=>({'<':'&lt;','>':'&gt;'}[c]??'\\'+c));
export function knowledgeMarkdown(row){return ['# Knowledge Base — '+esc(row.issue_id),'',`- ID: ${esc(row.id)}`,`- Dự án: ${esc(row.project)}`,`- Đối tượng: ${esc(row.target)}`,`- Lần kiểm thử nguồn: ${esc(row.run_id)}`,`- Kết quả quan sát nguồn: ${esc(row.observed_status)}`,`- Trạng thái ghi nhận thủ công: ${esc(row.state)}`,`- Cập nhật: ${esc(row.updated_at)}`,'','## Nguyên nhân / giả thuyết',esc(row.cause),'','## Cách xử lý',esc(row.resolution),'','## Regression Test Case (thao tác và kết quả mong đợi)',esc(row.regression),'','Ghi nhận do Developer nhập; không phải xác nhận PASS tự động. Lưu file này vào docs/known-issues và chuyển regression thành test thực thi khi phù hợp.',''].join('\n');}
