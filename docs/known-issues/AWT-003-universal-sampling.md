# AWT-003 — Giới hạn kiểm thử liên kết và dấu hiệu DOM

- Vấn đề: kiểm tra HTTP của trang đã mở không đủ để nhận diện broken link ở URL chưa được chọn. Một số dấu hiệu như clipping, overlay, noindex hoặc thiếu tên có thể là thiết kế có chủ đích.
- Giải pháp: LINK-002 kiểm tra HTTP theo mẫu độc lập với Browser Run, cache toàn lượt, giới hạn request/timeout, redirect thủ công. Heuristic DOM được ghi REVIEW; SKIP không phải lỗi. Không kết luận đã fix nếu liên kết hỏng chưa được kiểm tra lại.
- Regression: tests/universal.test.mjs; scripts/universal-smoke.mjs. Các trường hợp 404/410, 503, mạng lỗi, redirect, cache, budget, retest, structured data, SKIP và kết hợp engine được kiểm tra.
