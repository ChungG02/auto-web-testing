# Auto Web Testing v0.2.0 — Module 05 + 06

Bản vá cho commit `6fa4a9f74bda91b488a4eb9e0658e85936fce343` trên `develop/v0.2`. Giải nén vào thư mục gốc hiện tại, cho phép ghi đè file trùng; giữ nguyên lockfile, wrangler.jsonc, secret và toàn bộ tài nguyên. Không tạo dự án mới.

1. `pnpm db:local` (migration 0003 Knowledge Base; 0002 nếu chưa chạy).
2. `pnpm test` (66 tests), `pnpm test:dom`, `node scripts/issue-detail-smoke.mjs`, `node scripts/universal-smoke.mjs`, `node scripts/issue-management-smoke.mjs`, `pnpm test:browser`, `pnpm build`, `pnpm check:worker`.
3. Chạy CLI trên Vinh Quang và một website thứ hai được phép. Mở `report-leader.md`, `report-leader.html` (Ctrl+P lưu PDF), `report-developer.md`, `report.json`, `report.md`.
4. `pnpm dev`: kiểm tra login, run mới, workflow, retest, báo cáo và Knowledge Base. Lưu bài học, refresh, tải Markdown. CLI không ghi D1; cần run từ Dashboard để kiểm tra tính năng lưu.
5. Chỉ sau khi Local đạt: commit/push develop; sao lưu D1, dừng tạo scan mới và đợi queue kết thúc; `pnpm db:remote`, `pnpm deploy`; kiểm thử online. Merge main và tag v0.2.0 sau nghiệm thu, không làm trước.

Xem `docs/architecture/v0.2-05-06-release.md` để biết các giới hạn, hướng dẫn và checklist đầy đủ; `docs/test-cases/v0.2-release.md` là test case nghiệm thu. `docs/known-issues/AWT-004-release-network-budget.md` ghi lại các cải tiến mạng từ báo cáo thực tế.

Kiểm thử tại môi trường tạo patch: 66/66 Node tests PASS; cú pháp JavaScript và 5 JSX PASS; SQLite migration/upsert và bảo toàn dữ liệu PASS; tạo thử 3 báo cáo trên JSON Module 03+04. Không có dependencies/runtime Cloudflare để xác nhận build hoặc chạy React/API toàn luồng; cần kiểm tra ở máy người dùng. Chưa deploy, chưa commit từ môi trường tạo bản vá.
