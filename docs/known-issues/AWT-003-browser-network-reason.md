# AWT-003 — ERR-004 gợi ý nguyên nhân chưa sát mã lỗi Chromium

Quan sát trong Issue Detail v0.3.0: tài nguyên isuzu.svg có `net::ERR_BLOCKED_BY_ORB` nhưng hướng xử lý chung là DNS/TLS/timeout. Đây là dấu hiệu trình duyệt chặn phản hồi; chưa khẳng định lỗi DNS, MIME hay HTTP status cụ thể.

Cải tiến v0.4: `enrichRecommendation` phân nhánh ORB, DNS, TLS, timeout, blocked client theo mã quan sát; lỗi chưa biết giữ giả thuyết thấp. Với ORB, kiểm tra HTTP status, Content-Type và nội dung thực tế, không tắt bảo mật. Retest chỉ xác nhận khi request gốc có phản hồi 2xx và hoàn thành tại cùng trang/thiết bị, không dựa vào việc lỗi biến mất khỏi log.

Regression: `tests/targeted-retest.test.mjs` xác minh khuyến nghị theo mã lỗi, request không xuất hiện -> unconfirmed, request đích hoàn thành -> PASS trong phạm vi. Xác nhận thực tế trên website vẫn cần bằng chứng riêng.
