# AWT-003 – Link audit, clipping và chất lượng kiểm thử

Bằng chứng Module 02: 4/12 HTTP request, 1 HTTP 200, 3 không có HTTP status; cùng 3 URL đích lặp trên 3 trang nguồn. UI-002 có span khoảng 1×1 px; UI-003 chưa lưu vật che. Điểm nội bộ 100 nhưng chỉ 87/104 lượt PASS và 3/2918 URL được mở.

Giải pháp Module 03+04: nhóm theo đối tượng, phân loại timeout môi trường (không kết luận broken link), audit có concurrency và ngân sách theo trang, lọc sr-only, bổ sung CSS/vật che; hiển thị PASS/total, phạm vi và quality gate riêng. Lưu workflow thủ công tách khỏi kết quả kiểm thử.

Regression: `tests/issue-management.test.mjs`, `scripts/issue-management-smoke.mjs`. Kiểm tra riêng `pnpm db:local`, lưu/đọc workflow, refresh và retest. Các dữ liệu cũ giữ nguyên, không tự xác nhận lỗi đã sửa.
