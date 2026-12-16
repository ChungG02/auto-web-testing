# Auto Web Testing Platform — v1.0.0

Công cụ độc lập của Team IT để kiểm thử website trước bàn giao. Stack: Astro + React, Hono, Cloudflare Workers, Browser Run + Playwright, D1, R2 và Queues. Source v1.0.0 đã chốt phạm vi phát triển; nghiệm thu thực tế trên môi trường Local/Production thực hiện riêng.

## Chức năng

- v0.1: nền tảng kiểm thử URL, Queue, bằng chứng ảnh, lịch sử và báo cáo.
- v0.2: khám phá URL, lấy mẫu trang/thiết bị, Universal Testing, gom nhóm vấn đề.
- v0.3: kiểm thử trình duyệt nâng cao, responsive, animation, i18n, SEO, kiểm tra nội dung và đối chiếu URL cũ; gợi ý sửa theo quy tắc.
- v0.4: Targeted Retest, Regression, báo cáo Leader/Developer và Knowledge Base.
- v0.5: quản lý nhiều dự án, đăng nhập bằng session, tài khoản Admin/Developer/Viewer, quyền dự án, phân công lỗi, Audit Log.
- v1.0: AI Fix Center (Gemini/OpenAI), xuất gói lỗi cho AI coding agent, nhập Lighthouse JSON thực tế, Visual Regression và Quality Gate; workflow GitHub Actions chạy thủ công.

## Cập nhật Local (Windows / PowerShell)

Yêu cầu Node.js >= 22.12, pnpm phù hợp lockfile, Chrome/Chromium nếu chạy kiểm thử trình duyệt Local. Dùng tài nguyên Cloudflare hiện có; không tạo lại Worker, D1, R2, Queue hoặc sửa database ID.

```powershell
pnpm install --frozen-lockfile
pnpm run db:local
pnpm test
pnpm run build
pnpm run check:worker
pnpm run dev
```

Chỉ cần cài dependencies nếu chưa có hoặc cần đồng bộ lockfile. Mở URL Wrangler trả về (thường http://localhost:8787). Đăng nhập bằng tài khoản hiện có, hoặc tài khoản quản trị khởi tạo theo `ADMIN_USER` (mặc định `it`) và `ADMIN_PASSWORD` trong `.dev.vars`. Nếu mới cài Local, sao chép `.dev.vars.example` thành `.dev.vars` và đặt mật khẩu riêng dài ít nhất 16 ký tự. Không ghi đè `.dev.vars` đang dùng. Không commit mật khẩu hay API key.

## Quy trình kiểm thử website

1. Admin cấu hình hostname đã được cấp phép trong `ALLOWED_HOSTS` của Worker và tạo dự án; cấu hình thiết bị, số trang, Discovery và các kiểm thử nâng cao phù hợp.
2. Tạo lượt kiểm thử; bắt đầu nhỏ (1–3 trang) trước khi tăng số mẫu. Kiểm tra lịch sử, kết quả và các giới hạn phạm vi.
3. Xem nhóm lỗi, URL, selector, thiết bị, expected/actual, screenshot, severity và đề xuất theo quy tắc. REVIEW không đồng nghĩa lỗi xác định.
4. Vào **AI & Quality Gate** và chọn tối đa 5 nhóm lỗi trong lượt quét thông thường đã hoàn thành. Xuất gói xử lý cho coding agent hoặc dùng AI trực tiếp nếu đã cấu hình.
5. Sửa code ở repository website đích. Chạy Targeted Retest/Regression để xác minh; không tự chuyển trạng thái PASS từ nhận định AI. Ghi lại bài học trong Knowledge Base.
6. So sánh ảnh Visual Regression từ hai lượt có cùng URL, thiết bị, viewport và cấu hình phù hợp; nhập Lighthouse JSON nếu cần; kiểm tra Quality Gate và tải báo cáo Leader/Developer.

## AI Fix Center

AI là tùy chọn; chức năng xuất gói xử lý vẫn hoạt động khi chưa có API key. Cấu hình Local trong `.dev.vars` (giữ giá trị thật riêng):

```dotenv
AI_PROVIDER=gemini
AI_API_KEY=YOUR_API_KEY
AI_MODEL=YOUR_SUPPORTED_MODEL_ID
```

Hoặc dùng `AI_PROVIDER=openai` với key/model OpenAI tương ứng. Chọn model ID thực tế hỗ trợ JSON output. Gemini dùng REST `generateContent`, OpenAI dùng Chat Completions. Không fallback giữa hai nhà cung cấp. Admin phải xác nhận trước khi gửi dữ liệu quan sát; dữ liệu có thể chứa nội dung nhạy cảm trong selector/text, chỉ gửi nếu được phép. Không gửi ảnh hoặc source repository. Không tự sửa code hay deploy. Giới hạn: tối đa 5 nhóm/request, 5 request/lượt quét, 20 request/24 giờ toàn Worker, 4000 output tokens, timeout 45 giây, không retry tự động.

## Lighthouse và Visual Regression

Lighthouse chạy bên ngoài Worker, nhập JSON của đúng URL và thiết bị đã quét. Ví dụ với Chrome trên máy Local:

```powershell
pnpm dlx lighthouse "https://vinhquang.chungg02.workers.dev/" --preset=desktop --output=json --output-path=./reports/lighthouse-vq-desktop.json
```

Tạo thư mục `reports` trước khi chạy nếu chưa tồn tại. Bỏ `--preset=desktop` để chạy mobile. Có thể dùng Chrome DevTools > Lighthouse và xuất JSON. Điểm Lighthouse được lưu dưới dạng summary nhập vào, không phải số đo được Worker xác minh và không thay thế điểm nội bộ.

Visual Regression: bật trong cấu hình quét, chạy baseline đã duyệt rồi chạy lại cùng cấu hình. Chọn cặp ảnh trong **AI & Quality Gate**. Ảnh viewport lưu trên R2, diff tính trên trình duyệt; giới hạn 2 triệu pixel/ảnh và 4 MiB/ảnh. Nội dung động có thể tạo chênh lệch không phải lỗi. Chưa có mask hay tự động duyệt baseline.

## Quality Gate và CLI

```powershell
pnpm exec playwright install chromium
pnpm run test:web --url https://vinhquang.chungg02.workers.dev --max-pages 3 --devices "desktop,mobile" --advanced --visual
pnpm run quality:gate "reports/<thu-muc-thuc-te>/report.json"
```

Thay đường dẫn report theo kết quả CLI. Gate trả `BLOCKED` khi có FAIL; `REVIEW` khi còn vấn đề hoặc thiếu bằng chứng/phạm vi; `READY_IN_SCOPE` chỉ xác nhận mẫu đã kiểm thử. Exit code tương ứng 1, 2, 0. Gate không dùng điểm Lighthouse nhập tay hay AI để tự kết luận PASS. Workflow `.github/workflows/awt-quality-gate.yml` chạy thủ công, cần repository variables `AWT_TARGET_URL` và `AWT_CI_ALLOWED_HOSTS`; chỉ kiểm thử website được phép, không tự deploy.

## Production

Sao lưu D1, đảm bảo Queue hết tác vụ và không tạo lượt mới trong lúc nâng cấp. Giữ `wrangler.jsonc` và secrets hiện có. Kiểm tra 0008 đã áp dụng hay chưa; nếu chưa, áp dụng trước khi deploy.

```powershell
pnpm run db:remote
pnpm run deploy
```

Dùng `pnpm run deploy`, không dùng `pnpm deploy` (lệnh tích hợp của pnpm). Không cần cấu hình lại secrets nếu đã đúng. Nếu cần bật AI trên Production, đặt `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL` qua Wrangler Secrets; `.dev.vars` chỉ dành cho Local. Có thể kiểm tra tên secrets bằng `pnpm exec wrangler secret list`. Theo dõi Worker bằng `pnpm exec wrangler tail auto-web-testing`.

## Nghiệm thu và tài liệu

Xem [hướng dẫn phát hành v1.0.0](README-RELEASE-1.0.0.md), [RC1](README-PATCH-1.0-RC1.md), [Gemini](README-PATCH-1.0-GEMINI.md) và các tài liệu `docs/architecture`, `docs/test-cases`, `docs/known-issues`. Các README-PATCH cũ là lịch sử phát triển, không phải hướng dẫn cập nhật phiên bản hiện tại.
