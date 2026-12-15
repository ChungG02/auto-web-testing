# AWT-005 — Hover baseline, lấy mẫu và SKIP

## Hiện tượng
Báo cáo v0.3-dev.1 Vinh Quang: 39 SKIP (36 từ advanced), 3 desktop hover before=true/after=true, carousel và form không có mẫu phù hợp. Phép thử không đủ để kết luận lỗi website.

## Hướng khắc phục
- Reset con trỏ và xác nhận hover=false trước khi đo; nếu không có baseline hợp lệ thì SKIP STATE_UNAVAILABLE.
- Mở rộng nhận diện nút carousel theo class Swiper/Splide/Slick, chỉ click button an toàn, không gửi form.
- Kiểm tra trường required hiển thị ngoài viewport, ưu tiên contact trong chế độ validation.
- Phân loại SKIP: NO_SAMPLE, NOT_APPLICABLE, BUDGET_EXHAUSTED, ISOLATION_UNAVAILABLE, STATE_UNAVAILABLE, ACTION_INCOMPLETE, NO_OBSERVED_EFFECT, NO_RUNNING_ANIMATION, NOT_CONFIGURED; bản ghi cũ có thể UNSPECIFIED.

## Regression
`tests/website-validation.test.mjs`, `scripts/website-validation-smoke.mjs`, `tests/advanced-browser.test.mjs`.

## Giới hạn
Không khẳng định mọi carousel, hover, form hoặc switcher được kiểm thử. Lấy mẫu migration dựa trên pathname, cần xác nhận mapping khi đổi slug.
