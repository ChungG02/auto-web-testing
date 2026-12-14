# Test Case registry v0.1

Định nghĩa thực thi: `packages/core/rules.mjs`. Mỗi rule có ID, nhóm, severity mặc định, expected/actual và đề xuất xử lý. Kết quả luôn ghi theo URL + viewport. Không dùng số lượng rule làm chỉ số bao phủ toàn bộ website.

| ID | Điều kiện đánh giá |
|---|---|
| LINK-001 | HTTP 2xx ở trang đích |
| SEO-001 | title không rỗng |
| SEO-002 | meta description không rỗng |
| SEO-003 | ít nhất một H1 |
| I18N-001 | HTML lang không rỗng |
| UI-001 | ảnh trong viewport không lỗi; REVIEW nếu chưa tải hoặc bị chặn |
| RES-001 | chiều ngang document không vượt viewport quá 2 px |
| A11Y-001 | ảnh hiển thị có thuộc tính alt (ảnh trang trí có thể alt rỗng) |
| ERR-001 | không pageerror trong cửa sổ quan sát |
| ERR-002 | không HTTP 4xx/5xx tài nguyên; REVIEW nếu request failed không có HTTP |
| ERR-003 | ghi nhận request bị policy chặn để đánh giá cấu hình |
| PERF-001 | DCL <= 3000ms theo ngưỡng nội bộ; REVIEW nếu vượt hoặc không đo được |
| SYS-001 | ghi nhận lỗi môi trường khi không hoàn tất lượt kiểm tra |

Khi bổ sung rule: thêm ID không trùng, điều kiện và fix có căn cứ, ít nhất 1 test lỗi và 1 test thành công, bằng chứng nếu phù hợp, kiểm tra false positive, tài liệu Markdown.
