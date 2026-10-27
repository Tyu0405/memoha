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
- [x] **Task 4 hoàn thành:** Cổng tuổi 16+ server-side HMAC attestation, consent records route & `UserSettings` initialization (toggles mặc định tắt), Google OAuth config, Google-only reset prevention, màn `/onboarding`. DB/Unit test 31/31 PASS; Playwright E2E 5/5 PASS; Typecheck PASS; Production build PASS. Hoàn tất toàn bộ **Plan 1 (Foundation & Auth)**!
- [ ] **Plan 2 chuẩn bị triển khai:** Hồ sơ quan hệ, thẻ LIKE/TABOO, Quick Note, Warmth Dashboard, Timeline theo `docs/superpowers/plans/2026-10-27-memoha-relationships.md`.
- [ ] Plan 3: sự kiện, ngày âm/dương, occurrence, worker/email reminder.
- [ ] Plan 4: quà cá nhân, catalog admin nhập link affiliate, gợi ý, redirect/click count.
- [ ] Plan 5: privacy settings, Quick Blur, export và xóa account.
- [ ] Plan 6: Compose production, backup/restore, accessibility/performance và đóng G-01…G-08 trước beta.

## Các file liên quan

- Tài liệu chuẩn: `docs/MEMOHA-SRS-V3.7.md`, `docs/MEMOHA-TDD-V1.2.md`.
- Kế hoạch: `docs/superpowers/plans/README.md` và 6 plan cùng thư mục.
- Auth & Onboarding: `src/server/auth/age-attestation.ts`, `src/app/api/onboarding/**`, `src/app/(auth)/onboarding/page.tsx`, `src/server/auth/auth.ts`, `src/server/auth/require-user.ts`, `tests/auth/**`, `tests/e2e/auth.spec.ts`.
- Hai file context: `task_plan.md`, `findings.md` ở root.

## Bước tiếp theo (Next Steps)

1. Commit Task 4 với message `feat: gate onboarding by age and consent`.
2. Hợp nhất `feature/memoha-foundation-auth` vào `main`.
3. Bắt đầu **Plan 2 (Relationships & Notes)** theo quy trình TDD:
   - Viết migration V003 cho các bảng quan hệ: `Relationship`, `RelationshipTag`, `Note`.
   - Viết test RLS và tenant isolation cho relationships.
   - Triển khai UI Digital Memory Garden: danh sách quan hệ, độ ấm (warmth indicator), ghi chú nhanh.
