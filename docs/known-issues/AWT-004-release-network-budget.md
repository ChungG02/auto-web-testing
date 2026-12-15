# AWT-004 — Discovery và Link Audit có thể hết ngân sách thời gian

## Quan sát (Vinh Quang, Module 03+04)
- 2.041 URL phát hiện thay vì 2.918 ở lượt trước. Báo cáo ghi `read-failed, time-limit`; sitemap-posts-2 không đọc được và một sitemap còn trong queue. Không suy diễn rằng website mất bài.
- 12 URL link audit đã thử, 3 có HTTP status, 9 không có status, 0 retry. Không kết luận broken link chỉ vì timeout.

## Cải tiến v0.2.0
Tăng ngân sách thời gian có giới hạn, retry lỗi mạng/502/503/504 theo quota, giữ byte/request/origin cap, báo khám phá chưa đầy đủ nếu file con lỗi. Timeout là giới hạn/REVIEW, không phải lỗi link xác định.

## Regression
`tests/release.test.mjs`: retry thành công, retry cap, 429/redirect không theo, byte cap, timeout giữ REVIEW và hướng xử lý không sửa href. Kiểm thử thực tế lại bằng CLI; không kỳ vọng mọi request sẽ trả về 200 hoặc discovery luôn đạt 2.918.
