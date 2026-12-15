# AWT-006 — Hướng sửa quá chung và thiếu lý do SKIP

## Dấu hiệu
Báo cáo Vinh Quang đợt 02 có 3 phần tử UI-002 dùng text-overflow: ellipsis, 2 nhóm UI-003 và 4 lượt SKIP UNSPECIFIED ở FUNC-002. Không nên mặc định bỏ ellipsis hoặc tắt pointer-events của điều khiển tương tác.

## Cách xử lý ở Testing Engine
- Phân biệt nội dung rút gọn có chủ đích với nội dung thiết yếu bị mất; không đưa đoạn CSS ghi đè nếu có ellipsis/line clamp.
- Ghi hit-test và thông tin vật che; không tự khẳng định nguyên nhân gốc hoặc tắt tương tác.
- Gắn NO_SAMPLE cho quy tắc universal không có mẫu; LINK-002 gắn BUDGET_EXHAUSTED khi có ứng viên nhưng không thử được.
- Lưu bài học do Developer xác nhận và tra lại đúng phạm vi; không sửa kết quả lịch sử.

## Regression
`tests/fix-recommendation.test.mjs`: ellipsis, obstruction, canonical, HTTP, timing, locale/migration, KB exact match, report escaping/scope, SKIP. Các test này kiểm tra công cụ, không xác nhận các cảnh báo Vinh Quang đã được sửa trên website.
