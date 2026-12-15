# Auto Web Testing — v0.3.0-dev.2

Base: `develop/v0.3`, commit `2dc8545bade563e88403806d94eeed6ea9bfdf9c`.

Giải nén vào thư mục gốc dự án, ghi đè file trùng. Không cần cài thêm dependencies, migration hoặc sửa Wrangler config. Không thay đổi .dev.vars, D1/R2/Queue. Chưa deploy.

## Kiểm thử

```powershell
pnpm test
pnpm test:dom
node scripts/advanced-browser-smoke.mjs
node scripts/website-validation-smoke.mjs
pnpm test:browser
pnpm build
pnpm check:worker
```

Kỳ vọng 88 unit tests PASS. Môi trường đóng gói đã chạy 88 unit tests, 2 Chromium DOM smoke (trang mẫu), node syntax và parse JSX. Build Astro, Wrangler dry run, Browser Smoke toàn luồng và Cloudflare runtime cần chạy tại máy dự án.

```powershell
pnpm test:web --url https://vinhquang.chungg02.workers.dev --max-pages 5 --devices "desktop,tablet,mobile" --max-discovery-urls 5000 --advanced --validation --content-profile emdash --content-types "page,article,product,service,taxonomy"
```

Giới hạn trang 5 giúp ưu tiên home, contact, product-detail, article-detail, service-detail nếu có trong discovery. Chọn 3 trang nếu cần chạy nhanh. Số trang thực tế phụ thuộc sitemap và URL phân loại được.

Thêm `--locales "vi,en"` **chỉ nếu** đó là locale mong đợi của website; để trống nếu không xác định. Thêm `--old-url "https://actual-old-domain.example"` sau khi thay bằng URL thật và có quyền kiểm thử. CLI coi URL cũ truyền rõ ràng là được phép; trên Worker cả hai hostname phải thuộc ALLOWED_HOSTS. Không nới allowlist toàn bộ.

Dashboard: `pnpm dev`, Kiểm thử mới, bật Advanced Browser Testing và Advanced Website Validation; nhập nhóm nội dung, profile và locale thực tế. Hai chế độ độc lập, mặc định tắt. Retest giữ config. Kết quả CLI không tự lưu D1.

## Phạm vi

- I18N-003 kiểm tra khai báo hreflang/mã locale; I18N-004 lấy mẫu URL từ link đổi ngôn ngữ nhận diện được và alternate, đọc HTTP và lang HTML. Không click switcher, không đánh giá độ đúng bản dịch/hreflang đối ứng. Tối đa 4 HTTP request gồm redirect.
- CONTENT-001 kiểm tra H1/nội dung chính, ảnh sản phẩm với profile EmDash. CONTENT-002 thống kê nhóm URL đã khám phá, không xác nhận schema/trường/bản ghi thực tế trong CMS hoặc số bài theo locale.
- MIG-001: sitemap cũ tối đa 500 URL, đối chiếu pathname với discovery mới, ưu tiên URL không xuất hiện, tối đa 8 GET gồm redirect cùng origin. HTTP 404/410 là REVIEW cần đối chiếu mapping, không kết luận đã mất nội dung. Không nhận mapping slug tùy chỉnh và không phát hiện soft-404.
- Hover reset pointer trước khi lấy baseline. Carousel nhận diện Swiper/Splide/Slick khi có nút HTML an toàn; không click div/điều khiển tùy ý. Form kiểm tra native validity trường required kể cả ngoài viewport; không nhập/gửi. Không áp dụng mọi framework hoặc nghiệp vụ.
- Tỷ lệ thực thi = (PASS+FAIL+REVIEW)/tổng; không coi SKIP là PASS. Các SKIP cũ không có reason code vẫn UNSPECIFIED.

Sau khi kiểm tra report.json, report-developer.md và Dashboard, commit riêng vào develop/v0.3. Chưa deploy hoặc merge main.
