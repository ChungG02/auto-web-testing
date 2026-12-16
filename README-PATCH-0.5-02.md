# Auto Web Testing v0.5.0 — Team Management, RBAC & Release

Base: `ChungG02/auto-web-testing`, `develop/v0.5`, commit `4ce0424c5ceecae965ad1518ae656b80ee3da9c2`.

## Cập nhật Local

1. Giải nén bản vá vào thư mục gốc repository, cho phép ghi đè file trùng. Bản vá không chứa `.dev.vars`, `wrangler.jsonc`, lockfile, database, ảnh hay lịch sử thực tế. Không thay đổi dependency. Giữ `nodejs_compat` trong Wrangler.
2. Dừng Wrangler Dev. `pnpm db:local` áp dụng `0007_team_access.sql` (và 0006 nếu chưa chạy).
3. Chạy `pnpm test` (155 test kỳ vọng); `pnpm test:dom`; `pnpm test:browser`; `pnpm build`; `pnpm check:worker`.
4. `pnpm dev`, vào `http://localhost:8787`. Đăng nhập trên form bằng `ADMIN_USER` (mặc định it) và `ADMIN_PASSWORD` Local trong `.dev.vars` như trước. HTTP Basic không còn được chấp nhận cho API. Không đưa secret vào source hoặc ảnh chụp.
5. Tạo hai tài khoản thử, Developer và Viewer, tại Thành viên & Audit. Mật khẩu 16–128 ký tự, nên dùng mật khẩu ngẫu nhiên riêng. Cấp quyền vào dự án A, không cấp dự án B (có thể tạo B bằng cùng URL với tên khác để kiểm tra tách phạm vi). Dùng cửa sổ ẩn danh hoặc hồ sơ trình duyệt riêng để đăng nhập từng vai trò.

## Nghiệm thu toàn luồng Local (bắt buộc trước deploy)

- Admin: xem lịch sử cũ, tạo/chỉnh sửa dự án, tạo thành viên, cấp/thu hồi quyền; tạo scan, Retest, lưu Knowledge Base, tải báo cáo/ảnh. Kiểm tra audit sau các thao tác.
- Developer A: chỉ thấy dự án A; chạy scan, retest, lưu tiến độ, Regression, Knowledge Base; phân công nhóm lỗi cho thành viên Developer đang hoạt động thuộc A. Không quản lý tài khoản, cấu hình dự án hoặc Audit Log.
- Viewer A: chỉ xem dữ liệu/báo cáo của A; không tạo scan, thay đổi trạng thái, phân công, Regression hoặc Knowledge Base.
- Kiểm thử trực tiếp API trong DevTools bằng tài khoản thử nghiệm (không dùng Production). `fetch('/api/runs/<id-B>')`, đường dẫn `/leader.md`, `/evidence/0-desktop.png`, Regression và Knowledge Base của B phải trả 404; thay `<id-B>` bằng ID thật. `fetch('/api/runs', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({projectId:'<id-B>'})})` với Developer A phải trả 404; Viewer POST phải trả 403. Cookie không cần đọc/đưa vào câu lệnh.
- Thu hồi quyền truy cập A rồi tải lại, API A trả 404. Vô hiệu hóa hoặc đổi mật khẩu tài khoản thì phiên cũ trả 401. Đăng xuất phải xóa phiên. Thử sai mật khẩu có giới hạn 10 lần/tên đăng nhập và 30 lần/IP trong cửa sổ 5 phút; chỉ thử với tài khoản test để không khóa admin.
- Xác nhận các phiên tạo bằng mật khẩu thành viên hoạt động trên Wrangler Dev; scrypt cần runtime Node compatibility và đủ ngân sách CPU. Không hạ tham số băm để xử lý lỗi runtime.
- Tải `Báo cáo dự án` trong menu Dự án, đối chiếu tổng lượt chạy và phạm vi. Mỗi dòng là dự án được cấp quyền; không trung bình điểm giữa các dự án.

## Thiết kế & giới hạn

- Admin có quyền toàn hệ thống, Developer có quyền xử lý/kiểm thử trong dự án được cấp quyền, Viewer chỉ đọc. Thành viên không được tự thay đổi URL website cũ ngoài cấu hình Admin đã lưu; host allowlist và Queue limit vẫn được giữ. Phân công theo run_id + group_key, không tự chuyển trạng thái qua lần chạy mới.
- Session ngẫu nhiên 256-bit, token chỉ lưu dưới dạng SHA-256, cookie HttpOnly/SameSite=Strict, Secure trên HTTPS, hạn 8 giờ. Không lưu token vào localStorage. Origin + JSON cho các thao tác ghi. Mật khẩu thành viên dùng scrypt N=16384,r=8,p=5 và salt ngẫu nhiên. Tài khoản bootstrap từ ADMIN_USER/ADMIN_PASSWORD được giữ để khôi phục quản trị; xoay secret làm mất hiệu lực session bootstrap cũ. Không có tự đăng ký, MFA, SSO, tự đổi mật khẩu hoặc email reset; Admin quản lý mật khẩu.
- Middleware có danh sách endpoint rõ ràng; mặc định từ chối API chưa đăng ký. Kiểm tra quyền với dữ liệu theo source run trước khi tải báo cáo, ảnh R2, Regression và Knowledge Base. Các trang HTML/JS tĩnh chứa giao diện login, không chứa dữ liệu kiểm thử.
- Audit Log lưu các thao tác ghi thành công, actor, đường dẫn/tài nguyên, mã HTTP, thời gian. Không lưu password/token/body. Audit đối với thao tác ghi thông thường được ghi sau khi handler hoàn thành (best effort, không phải nhật ký bất biến/transactional); không phải hệ thống giám sát an ninh đầy đủ.
- Migration bổ sung 6 bảng, không ghi đè sáu bảng hiện có hoặc R2. Tài khoản, phiên, giới hạn đăng nhập, thành viên, phân công và audit được lưu riêng.
- 155/155 Node tests PASS (136 regression + 19 mới). Test mới dùng SQLite adapter và chạy trực tiếp access middleware/handler với HTTP context giả lập. Cú pháp JSX 10/10 PASS qua TypeScript parser. Chưa chạy Astro build, Hono HTTP thực tế, D1/Queue/R2/Browser Run toàn luồng hoặc deploy trong môi trường đóng gói.

## Phát hành

Chỉ sau khi Local đạt checklist: commit và push develop/v0.5. Sao lưu D1, ngừng tạo tác vụ mới và đợi Queue hiện tại hoàn thành. Chạy `pnpm db:remote` rồi `pnpm deploy`. Xác nhận Admin login, Developer/Viewer, phân quyền chéo, dữ liệu cũ và một lượt quét/Retest thật trên Production trước khi merge main/tag v0.5.0. Không rollback sang bản Basic Authentication sau khi bắt đầu cấp tài khoản cho Team, vì bản cũ không thực thi RBAC; nếu cần rollback, hạn chế truy cập Worker trước và đánh giá lại quyền. Không xóa Migration/bảng mới để rollback code.
