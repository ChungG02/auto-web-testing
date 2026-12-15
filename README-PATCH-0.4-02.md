# Auto Web Testing v0.4 — Đợt 02 / Release candidate

Base: `develop/v0.4` / `00334160b1ff3172567d873f3cadd955a9d54c4a`. Source version: `0.4.0`.

## Cập nhật tại máy Developer
Giải nén ZIP vào thư mục gốc dự án (ghi đè file trùng). Dừng Wrangler dev. Không thay đổi wrangler.jsonc, secrets, Worker, D1 ID, R2, Queue hoặc dependencies. Migration 0005 chỉ thêm bảng liên kết.

```powershell
pnpm db:local
pnpm test
pnpm test:dom
node scripts/targeted-retest-smoke.mjs
node scripts/retest-release-smoke.mjs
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

Kỳ vọng: 124 unit test PASS; `RETEST RELEASE DOM SMOKE PASS (8 assertions)`; không tạo thêm binding hoặc thay đổi database cũ.

## Nghiệm thu Dashboard Local
1. Mở lượt quét đầy đủ Vinh Quang có vấn đề SEO-004. Retest riêng. Mở chi tiết: count, href canonical và ảnh trước/sau. Nếu vẫn REVIEW, không có đề xuất ghi bài học; đây là hành vi đúng. Báo cáo cũ chỉ hiển thị giá trị đã lưu; giá trị chưa biết là —.
2. Dùng website staging/fixture được phép để tạo và khắc phục một vấn đề thực tế (ví dụ thiếu canonical hoặc title). Quét trước sửa; sửa trên staging; chọn Retest toàn nhóm. Chỉ khi hoàn thành, đủ đối tượng gốc đều PASS, có khóa ảnh trước/sau thì đề xuất ghi Knowledge Base. Không cố tạo lỗi trên production.
3. Mở Ghi nhận bài học sau Retest, nhập nguyên nhân và cách xử lý đã kiểm tra, xem lại Regression, xác nhận và lưu. Nếu đã có bài học ở lượt gốc, chọn dùng lại; không ghi đè. Refresh: liên kết còn tồn tại. Mở Knowledge Base và Test Case kiểm tra record. Nếu Regression cùng phạm vi/nhóm đã có, hệ thống dùng kế hoạch cũ; liên kết không chứng minh hai kế hoạch hoàn toàn giống nhau. Bài học mới ở trạng thái applied, cần xác nhận thủ công nếu muốn verified_manual (và tái sử dụng trong Fix Recommendation).
4. Test Case → Chạy Regression. Tải .test.mjs và lưu trong scripts/ ở thư mục dự án. Review nội dung/URL/selector trước khi chạy, chỉ dùng website được phép. Ví dụ (thay id bằng tên file thực tế):

```powershell
$env:AWT_REGRESSION_HOSTS="vinhquang.chungg02.workers.dev"
# Nếu cần tài nguyên ngoài origin, chỉ khai báo host tin cậy đã được phê duyệt:
# $env:AWT_ASSET_HOSTS="cdn.jsdelivr.net,upload.wikimedia.org"
node --test scripts/regression-<id>.test.mjs
```

File dùng Node test + Playwright và core runTargeted của dự án; không phải spec độc lập cho @playwright/test. Test sẽ thất bại nếu nhóm không verified_pass hoặc kết quả partial; báo cáo JSON/ảnh trong reports/. Không tự thực thi code người dùng, không gửi form hay đăng nhập, không tự sửa website. Nếu lỗi còn tồn tại, kết quả nonzero là đúng. Không commit dữ liệu riêng tư/ảnh/secret; review file xuất trước khi đưa GitHub.
5. Về Tổng quan của lượt quét đầy đủ: xem thống kê Retest và lỗi tái diễn. Tối đa 100 lượt Retest completed gần nhất theo project + target_url, lấy outcome mới nhất mỗi nhóm. Tách nhóm môi trường. Tỷ lệ = nhóm website có outcome mới nhất verified_pass / nhóm website đã Retest, kể cả nhóm chưa xác nhận ở mẫu số. Recurrence tính trên lượt quét đang chọn; không phải tỷ lệ sửa toàn website hoặc lịch sử vô hạn.
6. Tải Markdown Leader và Developer từ Retest; Developer có bảng bằng chứng chi tiết. Ảnh có thể mở lớn bằng click. Chưa có đồng bộ vị trí cuộn ảnh hoặc pixel diff.

## Phát hành
Sau khi kiểm thử và nghiệm thu Local (bao gồm luồng PASS thực tế, liên kết lưu D1, chạy Regression xuất ra), kiểm tra git status, commit/push vào develop/v0.4. Không đưa .dev.vars, .worker-build, reports hoặc secret vào Git. Trước migration remote: sao lưu D1, chờ Queue rỗng, xác nhận các migration 0001–0004 và cấu hình Production. Chạy `pnpm db:remote` rồi `pnpm deploy`. Xác nhận chạy mới trên Production, lịch sử, ảnh, liên kết KB, Regression, tải báo cáo và API. Sau đó merge main, tạo tag v0.4.0 nếu chưa có. Không reset database hoặc tái tạo Worker.

## Bằng chứng đóng gói / giới hạn
- 124/124 Node unit test (115 cũ + 9 mới) PASS.
- Chromium thật qua Python Playwright sử dụng đúng inspectRetestElement/readPageSnapshot: 8 assertions PASS (heading, fragment, native submit trước/sau, canonical count/href).
- SQLite áp dụng 0005 với dữ liệu bốn bảng cũ, kiểm tra lại dữ liệu và các câu INSERT thực tế của endpoint, thử lặp để xác nhận không tạo bản ghi trùng.
- JSX syntax 4 component và JS syntax PASS. File test xuất ra được kiểm tra cú pháp Node và yêu cầu allowlist.
- Chưa chạy Astro Build, Wrangler Dry Run, toàn luồng Worker/Queue/D1/R2 hoặc file export trên website thật trong môi trường đóng gói. Test Chromium Node smoke cần Playwright đã cài ở máy Developer; kiểm thử trên đây qua Python adapter.
- Không thêm rule mới vào danh mục 37 rule. Mở rộng Retest DOM cho SEO-005, FUNC-001, FUNC-002 với selector gốc duy nhất, tag/text/URL phù hợp; nếu đổi selector/tag hoặc không đủ điều kiện, SKIP. Form chỉ quan sát điều khiển submit native, không gửi dữ liệu. Các quy tắc phức tạp như carousel, animation, đo lặp PERF, i18n/Content Model toàn website vẫn cần quét riêng, không ép PASS.
- Không tự commit, deploy hay migration remote.
