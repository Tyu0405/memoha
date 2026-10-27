# Kế hoạch công việc Memoha

## Mục tiêu chính (Goal)

Xây dựng MVP Memoha local theo SRS v3.7/TDD v1.2: web CRM cá nhân riêng tư cho người dùng từ 16 tuổi, xác thực email/mật khẩu và Google, quản lý quan hệ/sự kiện/nhắc lịch/quà thủ công. UI theo tinh thần Digital Memory Garden, responsive, ấm áp, có vi tương tác và tôn trọng `prefers-reduced-motion`.

## Tiến độ hiện tại (Status)

- [x] Viết 6 plan triển khai độc lập theo phụ thuộc trong `docs/superpowers/plans/README.md`.
- [x] Tạo app Next.js 16 / Node 24 local, SQL Server 2022 Developer + Mailpit, migration runner T-SQL và V001 Better Auth.
- [x] Cập nhật SRS v3.7/TDD v1.2: ReminderDeliveries là trạng thái/hàng đợi duy nhất cho email nhắc; timezone MVP cố định `Asia/Ho_Chi_Minh`; ngày 29/2 dương lặp vào 28/2 năm thường; thêm EventCompletions và tag phân loại LIKE/TABOO.
- [x] V002: UserSettings/ConsentRecords, SQL roles/grants, RLS fail-closed và `withUserContext`; local provisioning tách login auth/runtime; sửa lỗi ownership bypass sau review.
- [x] Task 1 và Task 2 đã được review; Task 2 re-review xác nhận finding ownership đã xử lý.
- [ ] **Task 3 đang triển khai, chưa commit:** Better Auth email/password, xác minh/quên/reset, `requireUser`, màn auth và Playwright. Subagent đã báo 5/5 integration test xanh trên SQL/Mailpit; chưa có report cuối, commit hoặc kết quả Playwright cuối trong ledger. Trước khi tiếp tục, đọc `git status`/`git diff` và giữ nguyên phần đang làm.
- [ ] Task 4 của plan nền: cổng tuổi 16+, consent và Google OAuth.
- [ ] Plan 2: hồ sơ, thẻ LIKE/TABOO, Quick Note, dashboard warmth, timeline.
- [ ] Plan 3: sự kiện, ngày âm/dương, occurrence, worker/email reminder.
- [ ] Plan 4: quà cá nhân, catalog admin nhập link affiliate, gợi ý, redirect/click count.
- [ ] Plan 5: privacy settings, Quick Blur, export và xóa account.
- [ ] Plan 6: Compose production, backup/restore, accessibility/performance và đóng G-01…G-08 trước beta.

## Các file liên quan

- Tài liệu chuẩn: `docs/MEMOHA-SRS-V3.7.md`, `docs/MEMOHA-TDD-V1.2.md`.
- Kế hoạch: `docs/superpowers/plans/README.md` và 6 plan cùng thư mục.
- Ledger/reports (ignored, không commit): `.superpowers/sdd/2026-10-27-memoha-foundation-auth/progress.md`, `task-1-report.md`, `task-1-review.md`, `task-2-report.md`, `task-2-review.md`, `task-2-rereview1.md`, `task-3-brief.md`.
- Nền đã commit: `migrations/V001__auth_and_migration_metadata.sql`, `migrations/V002__identity_and_rls.sql`, `scripts/migrate.ts`, `scripts/provision-local-db.ts`, `src/server/db/pools.ts`, `src/server/db/tenant.ts`, `tests/db/migrations.test.ts`, `tests/db/tenant.test.ts`.
- Task 3 đang sửa (theo `git status`): `package.json`, `package-lock.json`, `.env.local.example`, `.gitignore`, `next-env.d.ts`, `next.config.ts`, `src/app/globals.css`; file mới `playwright.config.ts`, `src/app/(auth)/**`, `src/app/api/auth/[...all]/route.ts`, `src/server/auth/**`, `tests/auth/**`, `tests/e2e/auth.spec.ts`.
- `AGENTS.md` hiện là file Next.js tự sinh trong working tree; kiểm tra trước khi commit để xác nhận nó còn được Next tái tạo.
- Hai file context này: `task_plan.md`, `findings.md` ở root.

## Bước tiếp theo (Next Steps)

1. Tiếp tục Task 3 trên worktree hiện tại `C:\Users\Admin\.codex\worktrees\memoha-implementation\pcm-web`; đọc lại `git status`/`git diff`, hoàn thiện Playwright và các kiểm tra liên quan, yêu cầu subagent bổ sung report/commit; không tạo lại auth code đang có.
2. Review Task 3 theo brief tại `.superpowers/sdd/2026-10-27-memoha-foundation-auth/task-3-brief.md`; xử lý mọi finding rồi cập nhật ledger. Sau đó mới giao Task 4 theo TDD, giữ 16+ và consent server-side.
3. Tiếp tục lần lượt các plan 2–6, mỗi task theo TDD → commit → review; ưu tiên UI theo token trong SRS/TDD và bổ sung motion có chủ đích, keyboard/focus, responsive ≥360 px và giảm chuyển động.

## Trạng thái Git lúc ghi file

- Worktree: `C:\Users\Admin\.codex\worktrees\memoha-implementation\pcm-web`, detached HEAD `e62237f` (`docs: align auth plan with local test harness`).
- Thay đổi chưa commit lúc rà soát: 7 file tracked, 256 insertions / 8 deletions theo `git diff --stat`; file mới gồm `AGENTS.md`, `playwright.config.ts`, các thư mục auth/API/tests và hai file context này. Untracked files chưa xuất hiện trong `git diff --stat`.
- `.env.local` chứa secret local, bị ignore; không đưa secret vào Git hoặc tài liệu.
