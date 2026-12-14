# Auto Web Testing Platform — v0.1.0

Công cụ độc lập dùng chung cho Team IT. Vinh Quang Motors là website đầu tiên được cấu hình. Dashboard dùng Astro + React, Hono trên Cloudflare Workers, Browser Run + Playwright, D1, R2 và Queues. D1 dùng SQL trực tiếp để giữ phạm vi v0.1 nhỏ; CSS dashboard được viết riêng. Các lớp Drizzle và Tailwind sẽ cân nhắc đưa vào khi mở rộng.

## 1. Chuẩn bị (Windows / PowerShell)

Yêu cầu Node.js >= 22.12, pnpm, tài khoản Cloudflare có quyền tạo Worker/D1/R2/Queues và Browser Run được bật. Không dùng tài nguyên của website Vinh Quang.

Giải nén và mở thư mục `auto-web-testing-v0.1` trong VS Code:

```powershell
pnpm install
pnpm test
pnpm build
pnpm exec wrangler login
pnpm exec wrangler whoami
```

Sau khi cài thành công, giữ lại `pnpm-lock.yaml` trong Git. Các dependency hiện được khai báo theo khoảng phiên bản; gói bàn giao không có lockfile vì môi trường đóng gói không truy cập được npm registry.

## 2. Tạo tài nguyên Cloudflare (chỉ một lần)

```powershell
pnpm exec wrangler d1 create auto-web-testing-db
pnpm exec wrangler r2 bucket create auto-web-testing-media
pnpm exec wrangler queues create auto-web-testing-queue
pnpm exec wrangler queues create auto-web-testing-dlq
```

Nếu tài nguyên đã tồn tại, không tạo mới hay xóa dữ liệu; kiểm tra bằng `pnpm exec wrangler d1 list`, `pnpm exec wrangler r2 bucket list`, `pnpm exec wrangler queues list`.

Sao chép `database_id` trả về từ D1 vào `wrangler.jsonc`, thay đúng chuỗi `REPLACE_WITH_D1_ID`. Các tên resource còn lại đã khai báo. Không sử dụng D1 ID của Vinh Quang. Kiểm tra Browser Run đã bật trong Cloudflare Dashboard và kiểm tra hạn mức/chi phí tài khoản trước khi quét.

## 3. Kiểm tra cục bộ (khuyến nghị trước deploy)

```powershell
pnpm exec playwright install chromium
pnpm test:dom
pnpm test:browser
pnpm db:local
Copy-Item .dev.vars.example .dev.vars
```

Sửa `ADMIN_PASSWORD` trong `.dev.vars` thành mật khẩu ASCII riêng, ngẫu nhiên, dài ít nhất 16 ký tự (không commit). Sau đó chạy:

```powershell
pnpm dev
```

Mở URL localhost mà Wrangler trả về (thường http://localhost:8787). Login bằng `it` và mật khẩu vừa đặt. Browser Run local phụ thuộc môi trường Wrangler/Chrome. Nếu binding local không khả dụng, ưu tiên test CLI Playwright ở mục 7 và kiểm tra Cloud Mode sau khi deploy. Không dùng secret production ở local.

## 4. Deploy Worker

```powershell
pnpm db:remote
pnpm build
pnpm check:worker
pnpm deploy
pnpm exec wrangler secret put ADMIN_PASSWORD
```

Nhập mật khẩu ASCII ngẫu nhiên dài ít nhất 16 ký tự khi được hỏi. Không chia sẻ mật khẩu hoặc token. Worker sẽ trả 503 cho mọi request cho đến khi secret được cấu hình. URL chính xác do Wrangler trả về, dự kiến `https://auto-web-testing.<workers-subdomain>.workers.dev`. Sử dụng HTTPS, không mở public access. v0.1 có HTTP Basic Auth dùng chung; trước khi cấp cho cả team nên triển khai Cloudflare Access với tài khoản riêng, phân quyền, logging, rate limit và kiểm soát egress.

## 5. Kiểm thử Vinh Quang qua Dashboard

1. Đăng nhập Dashboard.
2. Chọn **Kiểm thử mới**. URL mặc định `https://vinhquang.chungg02.workers.dev`.
3. Lần đầu đặt **1 trang**, Desktop + Mobile. Chọn **Bắt đầu kiểm thử**.
4. Xem trạng thái trong Tổng quan; API polling tự cập nhật. Queue chạy độc lập với tab trình duyệt.
5. Vào **Danh sách lỗi**, mở từng vấn đề. Kiểm tra URL, viewport, expected/actual, selector, screenshot và đề xuất sửa.
6. Sau khi sửa website đích, chọn **Kiểm thử lại**. Chỉ xác nhận đã sửa nếu chính phép kiểm tra cũ thực sự PASS; nếu URL không được crawl lần sau thì ghi nhận chưa xác nhận.
7. Mở **Báo cáo**, tải Markdown hoặc in tổng quan thành PDF bằng trình duyệt.
8. Tăng lên 3–5 trang nếu lần đầu chạy ổn và còn quota.

Kiểm tra logs nếu tác vụ không hoàn thành:

```powershell
pnpm exec wrangler tail auto-web-testing
```

D1 giữ cấu hình/kết quả/lịch sử; R2 giữ PNG theo run ID và attempt ID. Retry của Queue không ghi đè ảnh của attempt khác. Cần bổ sung policy R2 lifecycle (ví dụ 30–90 ngày theo quy định công ty) vì retry có thể để lại ảnh của lần chạy lỗi. Dashboard chỉ lấy 50 lượt mới nhất.

## 6. Bổ sung website công ty

Chỉ thêm domain công khai mà Team IT được phép test vào `vars.ALLOWED_HOSTS` trong `wrangler.jsonc` (host chính xác, phân cách dấu phẩy, không `https://`), ví dụ `vinhquang.chungg02.workers.dev,drbulja.com`. Nếu domain dùng CDN/font tin cậy, thêm host đó vào `ASSET_HOSTS`. Sau đó `pnpm deploy`.

Chỉ quét origin trùng URL đầu vào, giới hạn 5 trang và 3 viewport, loại query/action/admin paths, chặn request khác GET/HEAD ở lớp route, không đăng nhập/submit/click. Đây là biện pháp giảm rủi ro cho môi trường nội bộ, không phải sandbox SSRF hoàn chỉnh: Playwright routing có hạn chế đối với redirect, WebSocket, và DNS. Không dùng cho domain không tin cậy, URL tùy ý trên Internet, domain trỏ tài nguyên riêng, hoặc website chứa dữ liệu nhạy cảm. Không coi kết quả từ tài nguyên bị chặn là bằng chứng xác nhận lỗi; đọc các REVIEW và kiểm tra lại cấu hình. Tính năng egress enforcement, Access và per-user audit là tiêu chí trước khi mở rộng quyền truy cập.

## 7. Chạy Playwright local độc lập (không tốn Browser Run)

```powershell
pnpm exec playwright install chromium
pnpm test:web --url https://vinhquang.chungg02.workers.dev --max-pages 1 --devices desktop,mobile
```

Kết quả nằm trong `reports/` gồm JSON, Markdown, screenshot nếu ghi nhận vấn đề. CLI trả exit code 1 khi có FAIL hoặc lỗi môi trường; đây có thể là kết quả kiểm thử hợp lệ, không nhất thiết là lỗi script. Chỉ nhập domain được phép kiểm thử.

## 8. Phạm vi phiên bản

- Crawler: BFS theo internal link, không sitemap XML ở v0.1. Chỉ các URL trong phạm vi đã chọn được kiểm tra HTTP; không tuyên bố toàn bộ link hợp lệ.
- Engine: title, description, H1, HTML lang, ảnh trong viewport, horizontal overflow, alt, pageerror, HTTP tài nguyên, HTTP page, DCL, request bị chặn, lỗi môi trường. 13 định nghĩa, không phải 13 kiểm tra bắt buộc trên mọi lượt.
- Dashboard: điểm nội bộ, nhóm lỗi, severity, filter, bằng chứng, cách khắc phục theo quy tắc, lịch sử, retest toàn lượt, Markdown, in PDF tổng quan.
- Chưa tích hợp audit Lighthouse, trace Playwright, AI, Visual Diff, chức năng nghiệp vụ, CMS, đổi ngôn ngữ, URL migration, animation, PDF báo cáo đầy đủ hay Quality Gate nghiệm thu. Không tự động sửa code website. Không lấy điểm nội bộ làm chứng nhận chất lượng.
- Phân loại `PASS / FAIL / REVIEW`: REVIEW cần đánh giá, không tính là PASS. Điểm = PASS/(PASS+FAIL), hiển thị N/A nếu không có phép kiểm tra kết luận được. Lỗi HTTP 4xx/5xx của tài nguyên có thể cần xác định tác động thực tế; severity là mặc định theo rule.
- Lưu tài liệu lỗi thực tế tại `docs/known-issues/` và bổ sung test theo `docs/test-cases/README.md`.

## 9. Kiểm chứng bản bàn giao

- 11/11 unit test của core PASS bằng Node.js 22.16.
- Chromium DOM smoke (Playwright đi kèm môi trường): PASS; 5 phép kiểm tra lỗi được xác nhận PASS sau khi sửa fixture (responsive, title, meta, H1, lang). Bằng chứng nằm trong `docs/verification/`.
- Kiểm tra cú pháp JavaScript và JSX bằng Node/TypeScript: PASS. Migration kiểm tra bằng SQLite.
- Full browser fixture navigation bị chặn bởi chính sách môi trường Chromium (`ERR_BLOCKED_BY_ADMINISTRATOR`); cần chạy `pnpm test:browser` tại máy người dùng.
- Không cài được npm dependency do DNS registry (`EAI_AGAIN`), nên chưa xác nhận Astro build, Wrangler dry-run, Cloudflare deployment, Queue/D1/R2 end-to-end hoặc dữ liệu website Vinh Quang. Các bước 1–5 là acceptance checklist tiếp theo.

## Tài liệu chính thức

- https://developers.cloudflare.com/browser-run/playwright/
- https://developers.cloudflare.com/queues/configuration/batching-retries/
- https://developers.cloudflare.com/workers/static-assets/binding/
