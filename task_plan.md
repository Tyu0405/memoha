# Kế hoạch công việc Memoha

## Mục tiêu chính (Goal)

Xây dựng MVP Memoha local theo SRS v3.7/TDD v1.2: web CRM cá nhân riêng tư cho người dùng từ 16 tuổi, xác thực email/mật khẩu và Google, quản lý quan hệ/sự kiện/nhắc lịch/quà thủ công. UI theo tinh thần Digital Memory Garden, responsive, ấm áp, có vi tương tác và tôn trọng `prefers-reduced-motion`.

## Tiến độ hiện tại (Status)

- [x] Viết 6 plan triển khai độc lập theo phụ thuộc trong `docs/superpowers/plans/README.md`.
- [x] Tạo app Next.js 16 / Node 24 local, SQL Server 2022 Developer + Mailpit, migration runner T-SQL và V001 Better Auth.
- [x] Cập nhật SRS v3.7/TDD v1.2: ReminderDeliveries là trạng thái/hàng đợi duy nhất cho email nhắc; timezone MVP cố định `Asia/Ho_Chi_Minh`; ngày 29/2 dương lặp vào 28/2 năm thường; thêm EventCompletions và tag phân loại LIKE/TABOO.
- [x] V002: UserSettings/ConsentRecords, SQL roles/grants, RLS fail-closed và `withUserContext`; local provisioning tách login auth/runtime; sửa lỗi ownership bypass sau review.
- [x] Task 1 và Task 2 đã được review; Task 2 re-review xác nhận finding ownership đã xử lý.
- [x] Task 3: Better Auth email/password, xác minh/quên/reset, `requireUser`, màn auth (login, signup, forgot, reset).
- [x] **Plan 1 hoàn thành:** Cổng tuổi 16+ server-side HMAC attestation, consent records route & `UserSettings` initialization (toggles mặc định tắt), Google OAuth config, Google-only reset prevention, màn `/onboarding`. Đã hợp nhất vào `main`.
- [x] **Plan 2 hoàn thành:** Hồ sơ quan hệ (Relatives), thẻ LIKE/TABOO (RelativeTags), Quick Note (InteractionNotes), Warmth Dashboard (gợi ý bạn thân > 30 ngày), Timeline phân trang keyset theo `(occurred_at_utc, interaction_id)`. Toàn bộ 43/43 DB & Unit test PASS, 6/6 Playwright E2E PASS, Typecheck PASS, Turbopack production build PASS. Đã hợp nhất vào `main`.
- [ ] **Plan 3 chuẩn bị triển khai:** Sự kiện, ngày âm/dương, occurrence, worker/email reminder theo `docs/superpowers/plans/2026-10-27-memoha-events-reminders.md`.
- [ ] Plan 4: quà cá nhân, catalog admin nhập link affiliate, gợi ý, redirect/click count.
- [ ] Plan 5: privacy settings, Quick Blur, export và xóa account.
- [ ] Plan 6: Compose production, backup/restore, accessibility/performance và đóng G-01…G-08 trước beta.

## Các file liên quan

- Tài liệu chuẩn: `docs/MEMOHA-SRS-V3.7.md`, `docs/MEMOHA-TDD-V1.2.md`.
- Kế hoạch: `docs/superpowers/plans/README.md` và 6 plan cùng thư mục.
- Auth & Onboarding: `src/server/auth/age-attestation.ts`, `src/app/api/onboarding/**`, `src/app/(auth)/onboarding/page.tsx`, `src/server/auth/auth.ts`, `src/server/auth/require-user.ts`, `tests/auth/**`, `tests/e2e/auth.spec.ts`.
- Relationships, Tags, Interactions, Dashboard & Timeline: `migrations/V003__relationships.sql`, `src/features/relationships/**`, `src/features/interactions/**`, `src/features/dashboard/**`, `src/features/timeline/**`, `src/app/(app)/**`, `src/app/api/**`, `tests/db/{relationships,tags,interactions,timeline}.test.ts`, `tests/unit/warmth.test.ts`, `tests/e2e/relationships.spec.ts`.
- Hai file context: `task_plan.md`, `findings.md` ở root.

## Bước tiếp theo (Next Steps)

1. Tạo feature branch `feature/memoha-events-reminders` từ `main`.
2. Bắt đầu **Plan 3 (Events & Reminders)** theo TDD:
   - Task 1: Migration V004 cho các bảng `Events`, `EventOccurrences`, `EventCompletions`, `ReminderDeliveries`.
   - Task 2: Xử lý sự kiện định kỳ (hàng năm, hàng tháng, ngày sinh âm lịch và 29/2 dương lịch lặp vào 28/2 năm thường).
   - Task 3: Worker quét nhắc lịch định kỳ (`ReminderDeliveries`), timezone `Asia/Ho_Chi_Minh`, gửi mail qua SMTP local Mailpit.
   - Task 4: UI quản lý sự kiện và màn nhắc nhở.
