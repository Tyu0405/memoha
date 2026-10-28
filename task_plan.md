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
- [x] **Plan 2 hoàn thành:** Hồ sơ quan hệ (Relatives), thẻ LIKE/TABOO (RelativeTags), Quick Note (InteractionNotes), Warmth Dashboard (gợi ý bạn thân > 30 ngày), Timeline phân trang keyset theo `(occurred_at_utc, interaction_id)`. Toàn bộ 43/43 DB & Unit test PASS, 6/6 Playwright E2E PASS, Typecheck PASS, Turbopack production build PASS. Đã hợp nhất vào `main` tại commit `4ef576d`.
- [/] **Plan 3 đang triển khai (Branch `feature/memoha-events-reminders`):** Sự kiện, ngày âm/dương, occurrence, worker/email reminder theo `docs/superpowers/plans/2026-10-27-memoha-events-reminders.md`.
  - [x] **Task 1: Quy tắc lịch âm/dương & Occurrence:** Đã cài đặt và pin `@baostudio/viet-lunar` (UTC+7), tạo golden fixture `tests/fixtures/lunar-golden.json`, logic xử lý 30 -> 29 âm khi thiếu, tháng nhuận lùi về tháng thường, 29/2 -> 28/2 năm thường. Unit test: 10/10 PASS. Commit `4316b19`.
  - [x] **Task 2: Sự kiện, người tham gia & Completion:** Migration `V004__events.sql`, `dbo.SchedulesEvents`, `dbo.EventParticipants`, `dbo.EventCompletions`, RLS `dbo.TenantAccess`, API CRUD `/api/events`, `/api/events/[id]/complete`, UI tạo/xem sự kiện có cảnh báo TABOO, tích hợp Timeline. DB test: 3/3 PASS. Commit `0f8f568`.
  - [x] **Task 3: Planner & Trạng thái Reminder:** Migration `V005__reminders.sql` (`dbo.ReminderDeliveries` offset 14/7/1), `syncReminders`, `calculateDueAtUtc` (08:00 VN = 01:00 UTC), API routes `/api/reminders`, `/api/settings/reminders`. DB test: 6/6 PASS. Commit `6daad8b`.
  - [x] **Task 4: Worker gửi email reminder:** Atomic claim/lease, retry bounded, `UNKNOWN` khi SMTP timeout hoặc lưu SENT thất bại, worker loop 60 giây + graceful shutdown, `npm run worker`; V006 khóa page-level, V007 worker identity tối thiểu, V008 procedure giới hạn quyền runtime. SQL Server + Mailpit đã khởi động; 7/7 worker DB tests PASS (có gửi SMTP thật vào Mailpit), planner 7/7 PASS, full suite 75/75 PASS, typecheck/build PASS. Đã xác nhận email đến Mailpit và row chuyển SENT.
  - [x] **Task 5: Giao diện lịch, timeline và email preference:** Màn sự kiện có preference email, trạng thái PENDING/SENT/SKIPPED, hoàn tất event vào timeline; E2E mobile bao gồm ngày 29/2, lịch âm nhuận, hai người liên quan và thao tác bàn phím. Full DB suite 75/75, E2E 1/1, typecheck/build PASS. **Plan 3 hoàn tất ở commit `6c1d5a5` + commit Task 5 kế tiếp.**
- [x] **Plan 4 hoàn thành:** V009 quà riêng tư và catalog thủ công; `app_catalog` identity; gợi ý chỉ dùng LIKE khi consent bật và loại TABOO trước fallback; redirect affiliate chỉ từ catalog active, URL validate lại và đếm tổng atomic. Click/recommend DB 4/4; gift E2E 1/1; full DB 84/84; full E2E 8/8; typecheck/build PASS. CTA “Liên kết tiếp thị”, `rel=sponsored nofollow noreferrer`, redirect `Referrer-Policy: no-referrer`.
- [x] **Plan 5 hoàn thành:** Consent/settings, Quick Blur, export JSON/CSV theo owner, xóa hồ sơ/tài khoản. Migration V010; full DB 91/91, E2E 11/11, typecheck/build PASS. Xóa giữ trạng thái DELETION_PENDING khi purge lỗi và retry được.
- [x] **Plan 6 hoàn thành phần triển khai và xác minh local:** Task 1 production image/Compose/health; Task 2 `cfba230`; Task 3 backup/restore `c068e37`; Task 4 a11y/performance `e5e37c4`; Task 5 beta gate/runbook/draft policy hoàn tất. Public beta vẫn bị chặn tới khi có bằng chứng PASS cho G-01…G-08.
  - [x] **Task 2: Release/migration an toàn:** app services dùng chung immutable image digest; `deploy/release.sh` pull → backup bắt buộc khi `SCHEMA_CHANGE=true` → migrate một lần → rollout → health smoke; smoke lỗi thì khôi phục image cũ, không down migration. Production migration từ chối login khác `app_migrator`. Ops tests 2/2, full DB suite 97/97, typecheck/build/config PASS.
  - [x] **Task 3: Backup/restore:** `deploy/backup.sh` + systemd timer, S3 SSE-KMS/checksum/14-day lifecycle/SNS failure metadata, restore vào DB tạm; 2/2 ops tests PASS. SQL Server local backup/restore thực tế PASS, kiểm tra 19 bảng/10 migration rows; chưa chạy AWS S3/KMS/SNS thật.
  - [x] **Task 4: A11y/performance evidence:** E2E a11y 3/3; DB/unit full suite 102/102; Playwright full E2E 14/14; perf/gate/log/cleanup-guard tests 9/9. Với 20 session và 100 mẫu/API, p95 dashboard 586 ms, relatives 490 ms, events 551 ms, timeline 484 ms; LCP p75 32 ms (5 mẫu, Chromium headless 390×844). Sửa N+1 sự kiện (5 truy vấn cho 2 event → một JOIN) và màu text yếu. Chỉ local evidence; chưa có tải/thiết bị/mạng production. Commit `7669fdf`.
  - [x] **Task 5: Beta gates G-01…G-08:** Draft privacy/terms, incident runbook, gate checker; production public signup default false và direct Better Auth signup bị 403. `npm run beta:check` chặn đủ G-01…G-08; giữ OPEN cho pháp lý, AWS/host, sender, affiliate, Google và review SQL ngoài local.

## Các file liên quan

- Tài liệu chuẩn: `docs/MEMOHA-SRS-V3.7.md`, `docs/MEMOHA-TDD-V1.2.md`.
- Kế hoạch: `docs/superpowers/plans/README.md` và 6 plan cùng thư mục.
- Auth & Onboarding: `src/server/auth/age-attestation.ts`, `src/app/api/onboarding/**`, `src/app/(auth)/onboarding/page.tsx`, `src/server/auth/auth.ts`, `src/server/auth/require-user.ts`, `tests/auth/**`, `tests/e2e/auth.spec.ts`.
- Relationships, Tags, Interactions, Dashboard & Timeline: `migrations/V003__relationships.sql`, `src/features/relationships/**`, `src/features/interactions/**`, `src/features/dashboard/**`, `src/features/timeline/**`, `src/app/(app)/**`, `src/app/api/**`, `tests/db/{relationships,tags,interactions,timeline}.test.ts`, `tests/unit/warmth.test.ts`, `tests/e2e/relationships.spec.ts`.
- Events, Reminders & Worker (Plan 3): `migrations/V004__events.sql`, `migrations/V005__reminders.sql`, `src/features/calendar/**`, `src/features/events/**`, `src/features/reminders/**`, `src/worker/**`, `src/app/(app)/events/**`, `tests/fixtures/lunar-golden.json`, `tests/unit/calendar.test.ts`, `tests/unit/reminder-email.test.ts`, `tests/unit/send-reminder.test.ts`, `tests/unit/worker-cycle.test.ts`, `tests/db/events.test.ts`, `tests/db/reminder-planner.test.ts`, `tests/db/reminder-worker.test.ts`, `tests/e2e/events.spec.ts`.
- Gifts & catalog (Plan 4): `migrations/V009__gifts_catalog.sql`, `src/features/{gifts,catalog,recommendations}/**`, `/gifts`, `/catalog`, `/gift-ideas`, `/go/[catalogItemId]`, DB/E2E tests.
- Privacy choices (Plan 5 Task 1): `src/features/privacy/settings.ts`, `/api/settings/privacy`, `/settings`, `tests/db/privacy-settings.test.ts`.
- Quick Blur (Plan 5 Task 2): `src/components/privacy/quick-blur.tsx`, `src/app/layout.tsx`, `src/app/globals.css`, `tests/e2e/quick-blur.spec.ts`; sensitive markers in dashboard, relationships, timeline, gifts and event screens.
- Account export (Plan 5 Task 3): `src/features/account/export.ts`, `src/features/account/export-types.ts`, `/api/account/export`, settings export controls, `tests/db/account-export.test.ts`, `tests/e2e/account.spec.ts`.
- Production/operations (Plan 6): `Dockerfile`, `Dockerfile.db`, `compose.prod.yml`, `compose.prod.local-smoke.yml`, `Caddyfile`, `docker/`, `/api/health`, `scripts/check-compose.mjs`, `tests/ops/`, `deploy/`, `docs/runbooks/`, `docs/reports/`.
- Hai file context: `task_plan.md`, `findings.md` ở root.

## Bước tiếp theo (Next Steps)

1. Commit Task 5 sau khi rà soát diff; giữ public signup đóng.
2. Trước public beta, hoàn tất tư vấn G-01/G-02 và AWS S3/KMS/SNS/IAM/EBS restore drill.
3. Thu thập production evidence G-03…G-08 (SQL/SMTP/inbox, lịch, affiliate, RLS/CU, Google OAuth) rồi chạy `npm run beta:check` lại.
