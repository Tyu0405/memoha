# Kế hoạch công việc Memoha

## Mục tiêu chính (Goal)

Xây dựng MVP Memoha local theo SRS v3.7/TDD v1.2: web CRM cá nhân riêng tư cho người dùng từ 16 tuổi, xác thực email/mật khẩu và Google, quản lý quan hệ/sự kiện/nhắc lịch/quà thủ công. UI theo tinh thần Digital Memory Garden, responsive, ấm áp, có vi tương tác và tôn trọng `prefers-reduced-motion`.

## Tiến độ hiện tại (Status)

- [x] Viết 6 plan triển khai độc lập theo phụ thuộc trong `docs/superpowers/plans/README.md`.
- [x] Tạo app Next.js 16 / Node 24 local, SQL Server 2022 Developer + Mailpit, migration runner T-SQL và V001 Better Auth.
- [x] Cập nhật SRS v3.7/TDD v1.2: ReminderDeliveries là trạng thái/hàng đợi duy nhất cho email nhắc; timezone MVP cố định `Asia/Ho_Chi_Minh`; ngày 29/2 dương lặp vào 28/2 năm thường; thêm EventCompletions và tag phân loại LIKE/TABOO.
- [x] V002: UserSettings/ConsentRecords, SQL roles/grants, RLS fail-closed và `withUserContext`; local provisioning tách login auth/runtime; sửa lỗi ownership bypass sau review.
- [x] Task 1 và Task 2 đã được review; Task 2 re-review xác nhận finding ownership đã xử lý.
- [x] **Task 3 hoàn thành & đã commit:** Better Auth email/password, xác minh/quên/reset, `requireUser`, màn auth (login, signup, forgot, reset) và Playwright E2E 4/4 PASS; DB/Unit 27/27 PASS; Typecheck PASS; Turbopack production build PASS (`serverExternalPackages: ["mssql", "tedious", "argon2"]`).
- [ ] **Task 4 đang chuẩn bị:** Cổng tuổi 16+, consent records server-side và Google OAuth theo TDD.
- [ ] Plan 2: hồ sơ, thẻ LIKE/TABOO, Quick Note, dashboard warmth, timeline.
- [ ] Plan 3: sự kiện, ngày âm/dương, occurrence, worker/email reminder.
- [ ] Plan 4: quà cá nhân, catalog admin nhập link affiliate, gợi ý, redirect/click count.
- [ ] Plan 5: privacy settings, Quick Blur, export và xóa account.
- [ ] Plan 6: Compose production, backup/restore, accessibility/performance và đóng G-01…G-08 trước beta.

## Các file liên quan

- Tài liệu chuẩn: `docs/MEMOHA-SRS-V3.7.md`, `docs/MEMOHA-TDD-V1.2.md`.
- Kế hoạch: `docs/superpowers/plans/README.md` và 6 plan cùng thư mục.
- Ledger/reports: `.superpowers/sdd/2026-10-27-memoha-foundation-auth/` (progress, reports, reviews).
- Nền đã commit: `migrations/V001__auth_and_migration_metadata.sql`, `migrations/V002__identity_and_rls.sql`, `scripts/migrate.ts`, `scripts/provision-local-db.ts`, `src/server/db/pools.ts`, `src/server/db/tenant.ts`, `tests/db/migrations.test.ts`, `tests/db/tenant.test.ts`.
- Auth đã commit: `next.config.ts`, `playwright.config.ts`, `src/app/(auth)/**`, `src/app/api/auth/[...all]/route.ts`, `src/server/auth/**`, `tests/auth/**`, `tests/e2e/auth.spec.ts`.
- Hai file context: `task_plan.md`, `findings.md` ở root.

## Bước tiếp theo (Next Steps)

1. Tiến hành Task 4 (cổng tuổi 16+, consent records server-side, Google OAuth) theo phương pháp TDD.
2. Viết integration test (RED) cho 16+ gating và consent table trong `tests/auth/consent-age-oauth.test.ts`.
3. Triển khai logic tối giản (GREEN), tích hợp Google OAuth adapter/credentials stubs.
4. Chạy đầy đủ `npm test`, `npm run test:e2e`, `npm run typecheck`, `npm run build` trước khi commit.

## Trạng thái Git hiện tại

- Workspace duy nhất: `d:\pcm-web`, branch `feature/memoha-foundation-auth`.
- Worktree phụ cũ đã unlinked hoàn toàn.
- Working tree clean, mọi test và build đều PASS.
