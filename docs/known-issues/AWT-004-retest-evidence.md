# AWT-004 — Bằng chứng SEO trong Retest

## Vấn đề
Ảnh Retest SEO-004 ở v0.4-dev.1 chỉ cho thấy trước/sau cùng có một dấu hiệu; canonical nằm trong HTML nên ảnh giao diện không đủ xác định nguyên nhân.

## Cách xử lý
Đọc count và href canonical từ snapshot DOM; lưu cùng dữ liệu kiểm tra. Retest hiển thị before/after, giữ ảnh như bằng chứng bổ trợ. Với lịch sử cũ, chỉ suy ra số thẻ từ state dạng `0 canonical`, không bịa URL. Không kết luận PASS nếu không đủ đối tượng hoặc điều kiện gốc.

## Regression
`tests/retest-release.test.mjs`: kiểm tra count/href và báo cáo trước/sau; `scripts/retest-release-smoke.mjs`: fixture thiếu canonical rồi thêm canonical hợp lệ. Kiểm tra thêm trên staging với ảnh gốc và ảnh retest. Khi vẫn REVIEW, không tạo đề xuất Knowledge Base tự động.
