# Auto Web Testing 1.0.0-rc.1

Bản vá dựa trên main `3bb484c` (v0.5.0), giữ cấu hình Cloudflare, RBAC, lịch sử, knowledge base, D1/R2/Queue. Không có dependencies mới. Migration 0008 chỉ tạo 2 bảng mới và index. Đây là release candidate, chưa nghiệm thu Cloudflare thật.

## Cập nhật

1. Từ main sạch: `git checkout main`, `git pull origin main`, `git checkout -b develop/v1.0` (nếu nhánh đã có thì checkout nhánh đó). Giải nén ZIP vào thư mục dự án và ghi đè các file trùng tên. Không ghi đè wrangler.jsonc hoặc .dev.vars.
2. Dừng dev, chạy `pnpm run db:local`, `pnpm test`, `pnpm run build`, `pnpm run check:worker`, `pnpm run dev`. Chọn project và một lượt quét hoàn thành. Menu mới AI & Quality Gate.

## AI Fix Center

Chọn tối đa 5 nhóm lỗi, tải gói xử lý cho AI coding agent (không cần API) hoặc Admin xác nhận gửi dữ liệu tới nhà cung cấp AI đang cấu hình. Thêm `AI_PROVIDER` (`gemini` hoặc `openai`), `AI_API_KEY` và `AI_MODEL` vào .dev.vars nếu muốn gọi API. Model phải là ID API mà tài khoản có quyền gọi, hỗ trợ JSON output. Gemini dùng REST generateContent, OpenAI dùng Chat Completions. Không tự dùng tên hiển thị trong ChatGPT. Chi phí tính theo API riêng. Không đưa key lên Git. Dữ liệu gửi gồm mẫu URL, selector, actual/expected và rule hint; URL được bỏ query/hash/credentials, không gửi ảnh, source hoặc KB note; selector/text vẫn có thể chứa thông tin nhạy cảm, chỉ gửi khi được phép. Không tự sửa source hoặc ghi PASS. Duyệt đề xuất, áp dụng trong repo website rồi retest. Tối đa 5 lần/lượt quét, 20 lần/24 giờ toàn Worker, tối đa 4000 output tokens/lần, 45s timeout, không retry tự động. Có lịch sử kết quả D1 và export JSON. `store:false` áp dụng cho OpenAI; chính sách xử lý/lưu giữ dữ liệu của từng nhà cung cấp vẫn áp dụng.

## Lighthouse thực

Mở trang công khai đã quét trong Chrome DevTools > Lighthouse, chọn Navigation + Desktop/Mobile, chạy audit và xuất JSON. Hoặc chạy local với Chrome đã cài: `pnpm dlx lighthouse "https://vinhquang.chungg02.workers.dev/" --preset=desktop --output=json --output-path=./lighthouse-vq-desktop.json`. Bỏ preset desktop cho mặc định mobile. Nhập JSON trong AI & Quality Gate của lượt quét đã hoàn thành, URL ban đầu, URL cuối cùng và thiết bị phải khớp lượt quét. Hiển thị Performance, Accessibility, Best Practices, SEO, LCP, CLS, TBT, FCP, Speed Index. Chỉ lưu summary, ghi rõ nguồn nhập và thời điểm đo; không phải phép đo đã xác minh bởi Worker. Không dùng điểm nhập tay thay đổi gate. Giữ JSON gốc riêng nếu cần toàn bộ audits.

## Visual Regression

Bật Visual Regression trong cấu hình quét. Chạy baseline đã duyệt rồi chạy lại cùng cấu hình. Chọn lượt mới ở Dashboard, chọn baseline và cặp URL/thiết bị. Mỗi ảnh viewport lưu riêng R2 (kể cả khi không có lỗi); so sánh trên trình duyệt, ngưỡng chênh kênh RGBA >16/255, vùng đỏ là pixel khác. Chỉ ghép cùng project, URL, URL cuối, viewport và giao thức. So sánh tối đa 2 triệu pixel/ảnh, ảnh tối đa 4 MiB. Nội dung động, thời điểm tải/font/cookie có thể làm ảnh khác; không tự kết luận lỗi. Chưa có mask, baseline tự động, hoặc lưu kết quả diff. Hai ảnh gốc lưu R2.

## Quality Gate / CI

Gate dựa trên kết quả test xác định, không phụ thuộc AI/điểm Lighthouse nhập tay/visual diff. Có FAIL => BLOCKED. REVIEW website/môi trường, thiếu mẫu, discovery/link audit chưa đầy đủ, thực thi dưới 80%, PASS trên lượt thực thi dưới 95% => REVIEW. READY_IN_SCOPE chỉ xác nhận mẫu đã kiểm tra, không chứng nhận toàn site. Tỷ lệ phủ URL vẫn hiển thị riêng. Có thể tải JSON gate.

CLI: `pnpm run test:web --url https://vinhquang.chungg02.workers.dev --max-pages 3 --devices "desktop,mobile" --advanced --visual`
Sau đó `pnpm run quality:gate "reports/<thư-mục-thực-tế>/report.json"` (exit 0 ready in scope, 1 blocked, 2 review/lỗi đọc). Workflow `.github/workflows/awt-quality-gate.yml` chỉ chạy thủ công; thiết lập repository variables `AWT_TARGET_URL` và `AWT_CI_ALLOWED_HOSTS` cho domain được phép kiểm thử. Không upload ảnh/report, không tự deploy. Workflow dùng pnpm 10 và lockfile có sẵn trong repo; nếu repo sử dụng phiên bản khác hãy đồng bộ pnpm với lockfile.

## Production sau nghiệm thu

Kiểm tra đăng nhập admin, quét Vinh Quang, import Lighthouse, AI (nếu có API), visual baseline + retest và chạy gate. Sau đó commit/push nhánh develop/v1.0. Backup D1, kiểm tra queue không còn job, chạy `pnpm run db:remote`, `pnpm run deploy`. AI secrets nếu muốn bật: `pnpm exec wrangler secret put AI_PROVIDER`, `pnpm exec wrangler secret put AI_API_KEY` và `pnpm exec wrangler secret put AI_MODEL` (các lệnh này cập nhật deployment Worker; chỉ chạy khi sẵn sàng). Không cần AI secret để dùng các chức năng khác. Merge main và tag 1.0.0 chỉ khi đã nghiệm thu; đổi phiên bản RC khi phát hành.

## Kiểm chứng của bản vá

Node unit/integration fixture và SQLite đã chạy; provider AI giả lập, Lighthouse JSON fixture, pixel diff fixture. Chưa có API key, Cloudflare runtime, dependencies đầy đủ hoặc lượt Lighthouse thật trong môi trường tạo bản vá. Cần chạy build/worker dry-run và kiểm thử thật trên máy của bạn. Không có tự động sửa source, không có Lighthouse chạy trực tiếp trong Worker, không có tự deploy CI.
