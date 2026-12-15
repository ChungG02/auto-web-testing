# Auto Web Testing v0.4 — Đợt 01

Base: `develop/v0.4` / `8b757d4108f5d6d6aa9ced88348a60a8d25dba20`. Phiên bản `0.4.0-dev.1`.

## Cập nhật
Giải nén tại thư mục gốc dự án, ghi đè file trùng. Không thay wrangler.jsonc, secret, binding, dependencies hay dữ liệu cũ. Dừng dev trước khi chạy `pnpm db:local` (migration `0004_regression_cases.sql` chỉ thêm bảng).

```powershell
pnpm db:local
pnpm test
pnpm test:dom
node scripts/targeted-retest-smoke.mjs
node scripts/advanced-browser-smoke.mjs
node scripts/website-validation-smoke.mjs
node scripts/issue-management-smoke.mjs
node scripts/issue-detail-smoke.mjs
node scripts/universal-smoke.mjs
pnpm test:browser
pnpm build
pnpm check:worker
pnpm dev
```

Unit test dự kiến 115 PASS; smoke mới in `TARGETED RETEST DOM SMOKE PASS (8 assertions)`. Các lệnh pnpm/Cloudflare và React/API toàn luồng chưa được chạy trong môi trường đóng gói.

## Nghiệm thu nhanh trên Local
1. Chọn một lượt quét đầy đủ có kết quả trong Dashboard. Nếu chưa có, tạo lượt mới Vinh Quang với 3–5 trang, thiết bị Desktop/Mobile. CLI report không tự nhập D1.
2. Danh sách lỗi → mở SEO-004 hoặc UI-002 → Retest nhóm này. Chọn một số nhóm hoặc chọn một lượt ảnh hưởng riêng nếu vượt giới hạn. Xác nhận Queue tạo run mới, giữ run gốc. Mở kết quả và ảnh trước/sau; kiểm tra trạng thái, tải Markdown. Nhóm chỉ PASS khi đủ mọi đối tượng gốc và mọi phép kiểm tra đều PASS.
3. Lưu Regression Test từ nhóm có hỗ trợ → Test Case → chọn đúng dự án/URL → Chạy Regression. Lưu không phải là xác nhận đã sửa; test có thể REVIEW/SKIP/FAIL.
4. Tạo lượt quét đầy đủ mới sau retest. Mở lại nhóm và xem trạng thái tự động; nhóm có kết quả PASS đã xác nhận trước đó và xuất hiện trong lượt mới có tín hiệu tái diễn. Để kiểm tra tái diễn có kiểm soát, dùng website fixture/staging được cấp phép: tạo thiếu title, quét, bổ sung title, retest PASS, bỏ title trên fixture, quét lại. Không tạo lỗi cố ý trên Production.
5. Kiểm tra ERR-004 nếu có lý do ORB/DNS/TLS/timeout. Kiểm tra báo cáo cũ và Knowledge Base vẫn mở được. Không chạy migration remote/deploy trong đợt này.

## Giới hạn và định nghĩa
- Tối đa 5 nhóm, 9 cặp URL/thiết bị, 30 đối tượng, giới hạn MAX_PAGES; HTTP link độc lập tối đa 12 request và 24 giây ngân sách tích lũy. Nếu một nhóm quá lớn, chọn một lượt ảnh hưởng, không suy diễn kết quả cho cả nhóm.
- Retest hỗ trợ các rule trang SEO/lang/viewport/HTTP, một số DOM clipping/obstruction/ảnh/alt/overflow, HTTP link đúng URL đích, tài nguyên đúng URL có request hoàn thành. Chưa hỗ trợ xác nhận riêng animation, carousel, form, global validation, PERF-001 đo lặp, v.v. (SKIP). Không click, không gửi form; không nới allowlist. HTTP 2xx không chứng minh nội dung tương đương.
- Selector cần tồn tại duy nhất và khớp tag/text khi có; không tìm thấy, viewport/URL cuối khác hoặc thiếu ảnh sau thì không PASS. Selector có thể không đủ để chứng minh danh tính ngữ nghĩa. Ảnh viewport ghi nhận cùng lượt, UI động có thể đổi vị trí. Ảnh cũ có thể không tồn tại; không dựng ảnh giả.
- Retest là lượt riêng, không tính vào biểu đồ chất lượng website. Đánh giá tự động xuyên lượt dựa trên nhóm cùng dự án/URL từ tối đa 100 retest completed gần nhất. Tái diễn là tín hiệu cùng nhóm đối tượng, không khẳng định nguyên nhân gốc hoặc cùng thiết bị. Trạng thái thủ công vẫn lưu riêng từng run. Regression Test là kế hoạch thực thi có cấu trúc, không phải mã Playwright tùy ý hoặc tự sinh test source; xuất file và tự động hóa KB thuộc đợt 02.

## Bằng chứng đóng gói
- 115/115 Node Unit Test (101 regression cũ + 14 mới).
- Chromium thật qua Python Playwright dùng chính hàm inspectRetestElement từ source: 8/8 assertions.
- SQLite migration với dữ liệu runs/issue_workflow/knowledge_base có sẵn: giữ nguyên dữ liệu, ràng buộc duy nhất regression theo scope hoạt động.
- Kiểm tra cú pháp JSX bốn component bằng TypeScript, Node syntax cho module và Worker. Chưa chạy Astro Build, Wrangler Dry Run, browser smoke Node toàn luồng hoặc API thật. Không sửa GitHub, không deploy.
