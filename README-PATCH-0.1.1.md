# Auto Web Testing — Patch v0.1.1

Bản vá trên source v0.1.0, không phải dự án mới. Giải nén vào thư mục gốc `D:\PAT\auto-web-testing-v0.1`, cho phép ghi đè các file trùng. Không ghi đè `wrangler.jsonc`, `.dev.vars`, `package.json`, lockfile hay migrations. Giữ nguyên tên Worker, D1, R2, Queue, Secret và lịch sử. Không cần cài thêm dependency. Phiên bản Dashboard/API/scan được cập nhật 0.1.1; package.json giữ nguyên để bảo toàn script của dự án.

## Thay đổi
- Chi tiết vấn đề: hiển thị screenshot gốc và khoanh vùng DOM trên Dashboard, đánh số, chọn từng phần tử, bật/tắt khoanh vùng, mở ảnh gốc. URL, selector, HTTP status, trạng thái và thời gian tải (nếu có), hướng xử lý tương ứng.
- UI-001 / RES-001 / A11Y-001 hỗ trợ tọa độ; lỗi mạng và HTTP hiển thị tài nguyên, không vẽ khung giả. Vấn đề SEO và hiệu năng không có phần tử thì dùng ảnh gốc.
- Tách HTTP lỗi thực tế khỏi request bị chặn và request thất bại mạng/timeout; lưu khóa đầy đủ để không phụ thuộc giới hạn hiển thị log.
- Căn nhãn thiết bị và checkbox, đồng bộ chiều cao hàng nhập liệu.
- Báo cáo Markdown bổ sung chi tiết từng phần tử; kết quả cũ tương thích nhưng không thể bổ sung tọa độ chưa từng lưu.

## Cách kiểm tra trước deploy (PowerShell)
```powershell
pnpm test
pnpm test:dom
node scripts/issue-detail-smoke.mjs
pnpm test:browser
pnpm build
pnpm check:worker
pnpm exec wrangler dev
```
Mở localhost:8787, kiểm tra màn hình Kiểm thử mới. Script issue-detail-smoke kiểm tra DOM thực và CSS ở 1440/768/390 px bằng markup kiểm tra tĩnh, không phải React end-to-end.

## Deploy khi các lệnh trên đạt
Dừng Wrangler local. Giữ `wrangler.jsonc` đang dùng; nếu đã xác minh các host tài nguyên thuộc Vinh Quang thì có thể đặt `ASSET_HOSTS` thành `cdn.jsdelivr.net,upload.wikimedia.org,maps.google.com`. Điều hướng iframe bên ngoài origin vẫn bị giới hạn. Không thay đổi allowlist bảo mật tùy ý.
```powershell
pnpm deploy
```
Tạo lần kiểm thử mới trên Vinh Quang cùng phạm vi 3 trang và Desktop + Mobile. Xem chi tiết vấn đề có tọa độ, mở ảnh gốc, chọn/ẩn/hiện khoanh vùng, xuất Markdown. Nếu không còn vấn đề hình ảnh thì dùng fixture để xác nhận chức năng, không tạo lỗi trên website đang hoạt động.

## Kết quả xác minh tại môi trường tạo bản vá
- Unit Test 16/16 PASS.
- DOM smoke PASS (5 phép kiểm tra đã sửa).
- JSX syntax PASS (TypeScript transpile).
- Issue Detail DOM + CSS smoke PASS ở 1440, 768, 390.
- Browser smoke toàn luồng bị môi trường chặn navigation tới fixture.example (`ERR_BLOCKED_BY_ADMINISTRATOR`); cần chạy trên máy người dùng.
- Chưa xác nhận Astro build, Wrangler Dry Run và Cloudflare deployment của bản vá. Không thực hiện deploy từ môi trường tạo bản vá.

## Giới hạn
Dữ liệu là quan sát có giới hạn trong viewport ban đầu. Ảnh lazy-load ngoài viewport không thuộc phạm vi; phần tử động có thể dịch chuyển giữa lấy tọa độ và chụp ảnh. HTTP status, thời gian tải chỉ hiển thị nếu thu thập được. Khoanh vùng là lớp hiển thị trên ảnh gốc, không chỉnh sửa PNG trong R2. Hướng xử lý theo quy tắc, không khẳng định nguyên nhân gốc nếu chưa có source website.
