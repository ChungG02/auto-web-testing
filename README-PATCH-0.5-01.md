# Auto Web Testing v0.5 – Đợt 01: Multi-project Management

Base GitHub: `ChungG02/auto-web-testing`, `develop/v0.5`, commit `84eb82890ae0399bca5e01cbb79be14cb6401595` (trùng main khi đối chiếu). Phiên bản `0.5.0-dev.1`.

## Nội dung
- Danh mục dự án độc lập với lịch sử; tạo dự án chưa từng quét, đổi tên hiển thị, lưu cấu hình, lưu trữ/khôi phục. Giới hạn tạo mới 200 dự án. Dữ liệu lịch sử được giữ toàn bộ.
- Mỗi dự án có một URL gốc cố định; cấu hình mặc định gồm số trang, thiết bị, giới hạn discovery, Advanced Browser Testing, Website Validation, locale, Content Model và URL cũ. Có thể chỉnh riêng cấu hình lượt chạy mà không thay đổi mặc định.
- Dashboard dự án: số lượt chạy, trạng thái và điểm của lượt quét đầy đủ gần nhất (không dùng targeted retest làm điểm toàn website). Không trộn điểm các dự án.
- Lọc lịch sử theo project ID tại server trước khi phân trang 50 bản ghi; các màn hình vấn đề, báo cáo, test case và Knowledge Base theo lượt chạy đã chọn. Xu hướng cùng project + URL + engine + config.
- Dùng phạm vi gốc `(project, target_url)` làm khóa nghiệp vụ không đổi cho lịch sử, Retest, Regression, Knowledge Base. `projects.id` là ID quản lý ổn định; `name` là tên hiển thị. Báo cáo lịch sử vẫn giữ tên gốc.
- Giữ Basic Auth dùng chung, không cấp quyền người dùng riêng, không phải bảo mật phân quyền giữa dự án. RBAC, tài khoản, session, phân công và audit log thuộc đợt 02.

## Cập nhật Local (Windows PowerShell)
1. Đảm bảo checkout `develop/v0.5` và không có thay đổi chưa commit. Giải nén ZIP trực tiếp vào thư mục gốc dự án (ghi đè file trùng). Không ghi đè `wrangler.jsonc`, `.dev.vars`, D1/R2 hay lockfile.
2. Dừng Wrangler Dev, chạy `pnpm db:local`. Migration mới `0006_projects.sql` tạo bảng, index và trigger. Tự động tạo một project cho mỗi cặp `(project,target_url)` cũ; lấy cấu hình lượt quét thường gần nhất (fallback nếu chỉ có Retest). Không cập nhật/xóa bản ghi lịch sử. Trigger đăng ký phạm vi mới nếu rollback về Worker cũ và vẫn tạo scan. URL hoặc tên gốc khác nhau không tự gộp.
3. Chạy `pnpm test` (136 test mong đợi, Node 22.12+; Node SQLite có thể in ExperimentalWarning), `pnpm test:dom`, `pnpm test:browser`, `pnpm build`, `pnpm check:worker`.
4. Chạy `pnpm dev`, mở localhost:8787. Dùng thông tin đăng nhập hiện tại. Không có thay đổi xác thực.

## Nghiệm thu
- Dự án Vinh Quang được backfill nếu D1 Local có lịch sử. Nếu D1 trống, tạo dự án trước. Xem lịch sử, mở ảnh cũ, xuất báo cáo, mở Regression Library/Knowledge Base.
- Tạo dự án thứ hai với URL HTTPS của website đã được phép kiểm thử. Chỉ bổ sung hostname được phê duyệt vào ALLOWED_HOSTS trong cấu hình của bạn; bản vá không tự cấp phép domain, không sửa ASSET_HOSTS. Có thể dùng cùng URL với tên khác để test riêng phạm vi.
- Lưu cấu hình khác nhau cho hai dự án. Refresh, mở Kiểm thử mới và kiểm tra cấu hình tải đúng; thay đổi tạm số trang rồi tạo lượt chạy, kiểm tra mặc định không đổi.
- Chạy kiểm thử hai dự án, lọc lịch sử và Knowledge Base; kiểm tra trạng thái, ảnh, Retest/Regression đúng phạm vi.
- Đổi tên hiển thị dự án có lịch sử: ID và lịch sử không đổi. Lưu trữ, xác nhận không tạo được lượt scan/Retest mới (tác vụ đã xếp hàng vẫn hoàn thành); lịch sử còn nguyên. Khôi phục, chạy lại.
- Kiểm tra từ chối domain ngoài ALLOWED_HOSTS, URL admin và cấu hình vượt giới hạn; không gửi form thật.
- Nếu thấy hai project cũ cùng tên nhưng URL khác, hoặc hai tên cũ dùng cùng URL, đó là các phạm vi độc lập được giữ lại để không nhập nhầm lịch sử.

## Kiểm thử tại môi trường tạo bản vá
- 124 test v0.4 và 12 test mới: 136/136 PASS (Node v22.16.0).
- SQLite in-memory chạy 0001–0006: backfill, idempotent, bảo toàn runs, issue_workflow, knowledge_base, regression_cases, retest_knowledge_links; SQL truy vấn đúng phạm vi, atomic queue limit, archive guard, rollback trigger.
- Cú pháp JSX 4 component sửa/thêm được parser TypeScript xác nhận. Cú pháp JS Worker hợp lệ.
- Chưa chạy Astro Build, Wrangler/D1 thật, Browser Run hay thao tác React trên trình duyệt: môi trường không có dependencies dự án và Cloudflare Runtime. Kiểm tra theo checklist Local trước khi commit.

## Commit sau nghiệm thu
```
git status
git add .
git commit -m "feat(v0.5): project registry, saved scan profiles and scoped history"
git push origin develop/v0.5
```

Không chạy `pnpm db:remote`, không deploy và không merge main ở đợt này. Production giữ v0.4.0. Không xóa database hay lịch sử. Trước khi triển khai bản cuối v0.5, sao lưu D1, để Queue hoàn tất và kiểm tra Migration Remote riêng.
