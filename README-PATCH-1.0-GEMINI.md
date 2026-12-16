# Auto Web Testing v1.0 RC1 – Gemini provider patch

Base: develop/v1.0 commit `0cdc07553ae4423169545f8804eee217e0b130b8`.

Giải nén bản vá vào gốc repo, ghi đè file trùng. Không có migration mới, không có dependencies mới; không ghi đè `.dev.vars`, `wrangler.jsonc` hoặc database. Giữ nguyên phiên bản RC1.

- `AI_PROVIDER=gemini`, `AI_API_KEY` là Gemini API key, `AI_MODEL` là model ID Gemini thực tế hỗ trợ generateContent JSON output. Không cần đổi ba secret nếu đã cấu hình đúng. OpenAI vẫn được hỗ trợ với `AI_PROVIDER=openai` (mặc định khi biến provider không tồn tại; cấu hình Gemini bị chặn nếu thiếu provider).
- Gemini gọi trực tiếp Google REST API qua header x-goog-api-key; không đặt key vào URL, không tự fallback sang OpenAI. Chỉ nhận JSON hoàn chỉnh, đúng nhóm lỗi; từ chối kết quả thiếu, bị chặn hoặc vượt giới hạn. Giữ giới hạn 5 nhóm/lượt gọi, 5 lần/lượt quét, 20 lần/24 giờ, 4000 output tokens, timeout 45 giây. Dashboard hiển thị provider/model và yêu cầu xác nhận đúng provider.
- Kết quả: 171/171 Node tests PASS, gồm 6 test mới (mock provider + middleware/SQLite). JSX syntax PASS. Chưa gọi Gemini thật, chưa kiểm chứng quyền sử dụng model, chưa chạy Wrangler/Cloudflare runtime hay Astro build trong môi trường tạo bản vá.

## Chạy local

```powershell
pnpm test
pnpm run build
pnpm run check:worker
pnpm run dev
```

Chọn một lượt quét thông thường đã completed có nhóm FAIL/REVIEW. Mở AI & Quality Gate, chọn một nhóm lỗi, kiểm tra AI: Gemini và model ID, xác nhận gửi dữ liệu rồi phân tích. Kiểm tra kết quả và lịch sử D1. Nếu lỗi 400/404: kiểm tra model ID/khả năng JSON; 401/403: kiểm tra key/quyền; 429: quota/rate limit. Không retry tự động. Nếu AI trả không đầy đủ, chọn ít nhóm hơn; không coi kết quả lỗi là PASS.

## Deploy

Nếu 0008_intelligent_review.sql chưa áp dụng trên remote, chạy `pnpm run db:remote` sau khi backup D1 và Queue rỗng. Nếu đã áp dụng, không cần migration lại cho bản vá này. Chạy `pnpm run deploy` sau khi local thành công. Không cần put secret lại nếu ba giá trị đã đúng. Có thể kiểm tra tên secret bằng `pnpm exec wrangler secret list` (không hiển thị giá trị).

Không sử dụng nút AI của bản RC1 cũ với Gemini key; bản cũ gọi OpenAI cố định. Nếu đã gửi request AI bằng bản cũ sau khi thay key, nên thu hồi và tạo lại Gemini key; cập nhật cả local và production. Không commit key lên Git.
