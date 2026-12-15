# Auto Web Testing v0.3.0 — đợt 03

Base GitHub: `1411904463002d13767813a5dfe31e24323ab147` (develop/v0.3).
Giải nén vào thư mục gốc dự án hiện tại. Không đổi wrangler.jsonc, secrets, binding, dependencies hoặc migration. Cần D1 đã có 0001–0003 từ v0.2; nếu môi trường local chưa có, dùng `pnpm db:local`.

## Nâng cấp
- Phân tích dựa trên quan sát: HTTP, selector, CSS, phần tử che và số đo. Độ tin cậy cao/trung bình/thấp là mức bằng chứng của dấu hiệu, không phải xác suất sửa thành công. Mẫu code tĩnh chỉ tham khảo, không thực thi hoặc sửa source tự động.
- Knowledge Base: endpoint đọc `/api/runs/:id/knowledge-matches`, chỉ lấy tối đa 100 bản ghi verified_manual của lần trước cùng project và URL đích chính xác; lọc tiếp theo key/rule/target/status, tối đa 3 bài mỗi nhóm, không tái sử dụng với nhóm môi trường. Dữ liệu lịch sử và trạng thái kiểm thử không bị thay đổi. Không có bài học phù hợp thì dùng quy tắc. CLI không tự truy cập D1.
- Issue Detail và Developer Markdown có bằng chứng đại diện, độ tin cậy, Regression Test Case (hướng dẫn + kỳ vọng), bài học nguồn. Đây không phải trình tạo test thực thi tự động cho từng lỗi.
- Leader Markdown/HTML gộp nhóm cùng rule/trang/trạng thái; dùng hướng dẫn dễ hiểu, không đưa selector/CSS vào ưu tiên. Giữ số liệu phạm vi và giới hạn.
- SKIP mới từ Universal Testing có NO_SAMPLE, LINK-002 phân biệt BUDGET_EXHAUSTED; giữ UNSPECIFIED cho dữ liệu lịch sử/ca chưa có mã. Tỷ lệ thực thi áp dụng cả chế độ cơ bản.

## Kiểm tra local (PowerShell)
```powershell
pnpm test
pnpm test:dom
node scripts/advanced-browser-smoke.mjs
node scripts/website-validation-smoke.mjs
node scripts/issue-management-smoke.mjs
node scripts/issue-detail-smoke.mjs
node scripts/universal-smoke.mjs
pnpm test:browser
pnpm build
pnpm check:worker
pnpm test:web --url https://vinhquang.chungg02.workers.dev --max-pages 5 --devices "desktop,tablet,mobile" --max-discovery-urls 5000 --advanced --validation --content-profile emdash --content-types "page,article,product,service,taxonomy"
```
101 Unit Test PASS trong môi trường bàn giao, không chạy pnpm build, Wrangler Dry Run hay Browser Run ở đó do thiếu dependencies/runtime. Đã chạy Chromium fixture đọc hreflang/click carousel, SQLite truy vấn KB theo scope, kiểm tra parse JSX và xuất báo cáo từ JSON đợt 02. Kiểm thử HTTP locale và migration bằng fixture trong tests/website-validation.test.mjs. Không khẳng định kết quả thực tế của site đa ngôn ngữ hoặc URL cũ.

## Nghiệm thu trước khi release
1. Chạy các lệnh trên, kiểm tra báo cáo. Dùng URL website đa ngôn ngữ thực tế có quyền kiểm thử và --locales đúng cấu hình; ví dụ `--locales "vi,en"` chỉ nếu website yêu cầu 2 locale đó. Bổ sung --old-url URL cũ thật khi được cấp phép. Worker yêu cầu cả hai host trong ALLOWED_HOSTS. Không thêm domain tùy ý.
2. Chạy `pnpm dev`, tạo lần kiểm thử mới từ Dashboard. Mở nhóm vấn đề; đối chiếu evidence, confidence, regression. Ghi bài học với trạng thái verified_manual chỉ khi Developer thật sự xác nhận. Tạo lần kiểm thử tiếp theo cùng project/URL, mở nhóm tương ứng còn tồn tại để xác nhận bài học xuất hiện. Không có nhóm tương ứng thì không thể nghiệm thu match thực tế bằng lần đó. Kiểm tra tải Developer MD và Leader MD/HTML. Không biến thao tác lưu KB thành PASS.
3. Nếu tất cả bài test và build PASS, commit lên develop/v0.3; kiểm tra `git status`, loại secrets, reports, .worker-build. Chưa cần migration mới. Kiểm tra remote D1 đã có 0002/0003. Sao lưu theo quy trình Team IT, đợi queue trống, deploy từ đúng commit. Kiểm tra lại Production, Browser Run, workflow, Knowledge Base, báo cáo và lịch sử. Sau khi đạt mới merge main, tag v0.3.0.
4. Không đánh dấu đã nghiệm thu nếu i18n, carousel hoặc URL comparison thực tế chưa có mẫu. Có thể dùng fixture để xác nhận cơ chế; ghi riêng phạm vi website thực tế.

## Không thuộc bản này
AI, tự sửa code, truy cập CMS trực tiếp, submit form, click chuyển ngôn ngữ, đối chiếu bản dịch, mapping URL tùy chỉnh, retest tự động riêng từng lỗi, visual regression, CI/CD; giữ các nội dung này cho roadmap tiếp theo.
