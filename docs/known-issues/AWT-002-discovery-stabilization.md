# AWT-002 — Discovery cap, môi trường kiểm thử và CLI Local

## Hiện tượng ghi nhận ở Vinh Quang
Module 01 phát hiện 500 URL (chạm giới hạn), kiểm thử 3 trang x 2 thiết bị. 5 ERR-003 do tài nguyên bên ngoài bị giới hạn; 4 PERF-001 cần review. PowerShell chuyển `--devices desktop,mobile` thành `desktop mobile` làm scanConfig báo thiết bị không hợp lệ. Markdown Local mô tả ảnh như ảnh trên Dashboard.

## Hướng xử lý trong Module 01.1
Giới hạn discovery tách maxPages, đọc sitemap tuần tự theo batch và ngân sách tài nguyên; giữ allowlist. Tách nhóm môi trường khỏi website, không biến REVIEW thành PASS. Chuẩn hóa CLI trước validate mảng thiết bị. Link ảnh Local tương đối, Cloudflare giữ khóa bằng chứng.

## Regression
`tests/stabilization.test.mjs` kiểm tra CLI, các mức giới hạn URL, sitemap lớn/budget, số lượt mở browser mô phỏng, nhóm môi trường và link báo cáo cũ/mới. `tests/core.test.mjs` giữ các ca trước và cập nhật kỳ vọng cấu hình mới.
