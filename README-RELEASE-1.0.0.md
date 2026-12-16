# Auto Web Testing — v1.0.0 | Source final

Base: `ChungG02/auto-web-testing`, `develop/v1.0`, commit `3911b30426c1b7b8b0a6f524a46ea55f285142ec`.

## Phạm vi bản chốt

- Đồng bộ phiên bản `1.0.0` trong package, API health, Dashboard, màn hình đăng nhập, scan engine và targeted retest.
- Giữ toàn bộ chức năng RC1 và Gemini patch. Cập nhật README chính và cấu hình mẫu; không thay đổi logic AI, RBAC, Quality Gate hay migration.
- Không có dependency hoặc migration mới so với RC1. Không ghi đè `wrangler.jsonc`, `.dev.vars`, lockfile, database, R2, Queue hoặc secrets.
- Lịch sử report vẫn giữ phiên bản được ghi khi tạo. Biểu đồ xu hướng giữ nguyên điều kiện so sánh cùng version; lượt RC1 không được gộp vào chuỗi v1.0.0.

## Cập nhật source

Trên nhánh `develop/v1.0` đã chứa Gemini patch, giải nén ZIP vào gốc repository, ghi đè file trùng. Kiểm tra `git status` và commit các file của bản vá. Không đưa `.dev.vars` hoặc báo cáo nội bộ lên Git.

```powershell
pnpm test
pnpm run build
pnpm run check:worker
git add package.json packages/core/engine.mjs packages/core/targeted-retest.mjs worker/index.mjs src/components/Dashboard.jsx src/components/TeamShell.jsx README.md README-RELEASE-1.0.0.md .dev.vars.example
git commit -m "chore(release): finalize Auto Web Testing v1.0.0"
git push origin develop/v1.0
```

Source v1.0.0 được chốt để bàn giao phát triển; nghiệm thu thực tế, merge và tag release có thể thực hiện sau. Không coi việc đổi số phiên bản là bằng chứng đã kiểm thử Production.

## Nghiệm thu sau (không bắt buộc làm ngay khi cập nhật source)

- [ ] Local migration 0008 đã áp dụng; unit tests, build và Worker dry-run thành công.
- [ ] Đăng nhập, dữ liệu dự án/lịch sử và quét website hoạt động.
- [ ] AI Fix Center xuất gói lỗi; Gemini thật trả phân tích hợp lệ với key/model đã cấu hình; lịch sử AI được lưu.
- [ ] Lighthouse JSON thực tế nhập đúng URL/thiết bị; visual baseline và lần quét tiếp theo so sánh được.
- [ ] Quality Gate, Retest và báo cáo hoạt động; kiểm tra quyền truy cập các dữ liệu theo dự án.
- [ ] Sao lưu D1, Queue không còn tác vụ; `pnpm run db:remote` nếu cần, `pnpm run deploy`; kiểm tra lại Production.

Sau nghiệm thu, merge `develop/v1.0` vào `main` và tạo tag `v1.0.0` nếu chưa tồn tại. Bản chốt source không tự chạy migration remote, deploy, merge hay tạo tag.

## Kết quả xác minh source

Kết quả unit test của bản chốt được ghi bên dưới. Các test AI/Lighthouse/Visual dùng fixture; không xác nhận dịch vụ Gemini thật, build Astro, Hono/Cloudflare runtime hoặc phép đo Lighthouse thực tế nếu chưa chạy các bước nghiệm thu trên máy.

- Node.js 22.16.0: 171/171 tests PASS, 0 FAIL, 0 SKIP.
- `node --check`: engine.mjs, targeted-retest.mjs, worker/index.mjs đều đạt.
- Các file runtime/test trước chỉnh sửa khớp GitHub commit gốc; patch chỉ đổi version trong sáu file runtime/package.
- Chưa chạy Astro build/Worker dry-run (môi trường đóng gói thiếu dependencies), không thay đổi Production.
