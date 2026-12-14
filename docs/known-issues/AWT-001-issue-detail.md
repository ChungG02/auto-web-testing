# AWT-001 — Thiếu dữ liệu định vị và phân loại request

## Hiện tượng
Kết quả v0.1 trên Vinh Quang có UI-001 ghi nhận 2 ảnh chưa tải xong, nhưng thiếu URL và tọa độ của từng ảnh. ERR-002 có dữ liệu ERR_BLOCKED_BY_CLIENT.Inspector thay vì HTTP response. Nhóm thiết bị có checkbox lệch nhãn.

## Khắc phục trong v0.1.1
- Thu thập selector, URL, trạng thái ảnh, HTTP response nếu quan sát được, thời gian resource timing và tọa độ tương đối trong viewport. Đợi thêm tối đa 1.2 giây nếu có ảnh đang tải sau cửa sổ quan sát 700 ms.
- Lưu khóa URL bị chặn đầy đủ, độc lập với danh sách log rút gọn. Phân biệt HTTP (ERR-002), môi trường bị chặn (ERR-003), request thất bại/timeout (ERR-004).
- Khoanh vùng trên ảnh gốc bằng lớp HTML có thể bật/tắt. Không tự tạo tọa độ cho kết quả cũ hoặc vấn đề không có phần tử DOM.
- Căn checkbox bằng flex và loại bỏ padding/margin input toàn cục.

## Kiểm thử hồi quy
`pnpm test`, `pnpm test:dom`, `node scripts/issue-detail-smoke.mjs`, `pnpm test:browser`.

## Điều kiện nghiệm thu
Checkbox cùng tâm với nhãn ở desktop/tablet/mobile; dữ liệu từng ảnh và khung khoanh vùng tương ứng; không có HTTP status giả cho request bị chặn; báo cáo cũ vẫn đọc được. Chạy mới cùng phạm vi Vinh Quang để đối chiếu.
