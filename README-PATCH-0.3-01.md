# Auto Web Testing v0.3.0-dev.1 — Patch đợt 01

Áp dụng trên `develop/v0.3` base `1bdf9b4`. Giải nén tại gốc dự án, ghi đè file trùng. Không đổi wrangler.jsonc, secret, migrations, D1/R2/Queue. Không cài thêm dependency; Playwright có sẵn. Không ghi đè lockfile.

1. `pnpm test` (76 PASS), `pnpm test:dom`, `node scripts/advanced-browser-smoke.mjs`, `pnpm test:browser`, `pnpm build`, `pnpm check:worker`.
2. `pnpm test:web --url https://vinhquang.chungg02.workers.dev --max-pages 3 --devices "desktop,tablet,mobile" --max-discovery-urls 5000 --advanced`
3. `pnpm dev`, đăng nhập, chọn Advanced Browser Testing, kiểm tra rule, screenshot, báo cáo, lịch sử và retest. CLI không tự ghi D1.
4. Sau khi nghiệm thu, `git add` các file patch, commit `feat(v0.3): advanced browser testing and responsive sampling`, push `develop/v0.3`. Chưa deploy.

Kết quả môi trường tạo patch: 76/76 unit test; Chromium DOM fixture trước/sau PASS; cú pháp JS và 2 JSX PASS. Browser smoke toàn luồng bị `ERR_BLOCKED_BY_ADMINISTRATOR` khi điều hướng fixture.example trong môi trường tạo patch. Astro build, Wrangler dry run, Cloudflare Browser Run và lượt quét website thật chưa xác nhận tại môi trường tạo patch. Nếu routeWebSocket/setOffline không được Browser Run hỗ trợ, tương tác click được SKIP. Xem docs/architecture/v0.3-01-advanced-browser.md để biết phạm vi và giới hạn.
