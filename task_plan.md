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
- [x] **Plan 3 hoàn thành (Branch `feature/memoha-events-reminders`):** Sự kiện, ngày âm/dương, occurrence, worker/email reminder theo `docs/superpowers/plans/2026-10-27-memoha-events-reminders.md`.
  - [x] **Task 1: Quy tắc lịch âm/dương & Occurrence:** Đã cài đặt và pin `@baostudio/viet-lunar` (UTC+7), tạo golden fixture `tests/fixtures/lunar-golden.json`, logic xử lý 30 -> 29 âm khi thiếu, tháng nhuận lùi về tháng thường, 29/2 -> 28/2 năm thường. Unit test: 10/10 PASS. Commit `4316b19`.
  - [x] **Task 2: Sự kiện, người tham gia & Completion:** Migration `V004__events.sql`, `dbo.SchedulesEvents`, `dbo.EventParticipants`, `dbo.EventCompletions`, RLS `dbo.TenantAccess`, API CRUD `/api/events`, `/api/events/[id]/complete`, UI tạo/xem sự kiện có cảnh báo TABOO, tích hợp Timeline. DB test: 3/3 PASS. Commit `0f8f568`.
  - [x] **Task 3: Planner & Trạng thái Reminder:** Migration `V005__reminders.sql` (`dbo.ReminderDeliveries` offset 14/7/1), `syncReminders`, `calculateDueAtUtc` (08:00 VN = 01:00 UTC), API routes `/api/reminders`, `/api/settings/reminders`. DB test: 6/6 PASS. Commit `6daad8b`.
  - [x] **Task 4: Worker gửi email reminder:** Atomic claim/lease, retry bounded, `UNKNOWN` khi SMTP timeout hoặc lưu SENT thất bại, worker loop 60 giây + graceful shutdown, `npm run worker`; V006 khóa page-level, V007 worker identity tối thiểu, V008 procedure giới hạn quyền runtime. SQL Server + Mailpit đã khởi động; 7/7 worker DB tests PASS (có gửi SMTP thật vào Mailpit), planner 7/7 PASS, full suite 75/75 PASS, typecheck/build PASS. Đã xác nhận email đến Mailpit và row chuyển SENT.
  - [x] **Task 5: Giao diện lịch, timeline và email preference:** Màn sự kiện có preference email, trạng thái PENDING/SENT/SKIPPED, hoàn tất event vào timeline; E2E mobile bao gồm ngày 29/2, lịch âm nhuận, hai người liên quan và thao tác bàn phím. Full DB suite 75/75, E2E 1/1, typecheck/build PASS. **Plan 3 hoàn tất ở commit `6c1d5a5` + commit Task 5 kế tiếp.**
- [x] **Plan 4 hoàn thành:** V009 quà riêng tư và catalog thủ công; `app_catalog` identity; gợi ý chỉ dùng LIKE khi consent bật và loại TABOO trước fallback; redirect affiliate chỉ từ catalog active, URL validate lại và đếm tổng atomic. Click/recommend DB 4/4; gift E2E 1/1; full DB 84/84; full E2E 8/8; typecheck/build PASS. CTA "Liên kết tiếp thị", `rel=sponsored nofollow noreferrer`, redirect `Referrer-Policy: no-referrer`.
- [x] **Plan 5 hoàn thành:** Consent/settings, Quick Blur, export JSON/CSV theo owner, xóa hồ sơ/tài khoản. Migration V010; full DB 91/91, E2E 11/11, typecheck/build PASS. Xóa giữ trạng thái DELETION_PENDING khi purge lỗi và retry được.
- [x] **Plan 6 hoàn thành phần triển khai và xác minh local:** Task 1 production image/Compose/health; Task 2 `cfba230`; Task 3 backup/restore `c068e37`; Task 4 a11y/performance `e5e37c4`; Task 5 beta gate/runbook/draft policy hoàn tất. Public beta vẫn bị chặn tới khi có bằng chứng PASS cho G-01…G-08.
  - [x] **Task 2: Release/migration an toàn:** app services dùng chung immutable image digest; `deploy/release.sh` pull → backup bắt buộc khi `SCHEMA_CHANGE=true` → migrate một lần → rollout → health smoke; smoke lỗi thì khôi phục image cũ, không down migration. Production migration từ chối login khác `app_migrator`. Ops tests 2/2, full DB suite 97/97, typecheck/build/config PASS.
  - [x] **Task 3: Backup/restore:** `deploy/backup.sh` + systemd timer, S3 SSE-KMS/checksum/14-day lifecycle/SNS failure metadata, restore vào DB tạm; 2/2 ops tests PASS. SQL Server local backup/restore thực tế PASS, kiểm tra 19 bảng/10 migration rows; chưa chạy AWS S3/KMS/SNS thật.
  - [x] **Task 4: A11y/performance evidence:** E2E a11y 3/3; DB/unit full suite 102/102; Playwright full E2E 14/14; perf/gate/log/cleanup-guard tests 9/9. Với 20 session và 100 mẫu/API, p95 dashboard 586 ms, relatives 490 ms, events 551 ms, timeline 484 ms; LCP p75 32 ms (5 mẫu, Chromium headless 390×844). Sửa N+1 sự kiện (5 truy vấn cho 2 event → một JOIN) và màu text yếu. Chỉ local evidence; chưa có tải/thiết bị/mạng production. Commit `7669fdf`.
  - [x] **Task 5: Beta gates G-01…G-08:** Draft privacy/terms, incident runbook, gate checker; production public signup default false và direct Better Auth signup bị 403. `npm run beta:check` chặn đủ G-01…G-08; giữ OPEN cho pháp lý, AWS/host, sender, affiliate, Google và review SQL ngoài local.

## Tiến độ UI Editorial Garden (28/10/2026) — ĐÃ HOÀN THÀNH ✅

- [x] Task 1: font, token, shell, page gates — commit `d19db90`, fix/review `dad901a`.
- [x] Task 2: auth/onboarding — commit `352deb2`, review approved.
- [x] Task 3: dashboard/Quick Note — commit `2010bc5`, review approved.
- [x] Task 4: relationships/profile — commit `cad9f6f`, review approved.
- [x] Task 5: events/event form/timeline — commit `0bb3b36`; focused 8/8, full E2E 26/26, typecheck exit 0; review approved.
- [x] Task 6: gift screens/catalog admin — commit `2bb122b`; focused gift+a11y 8/8, full E2E 27/27, typecheck exit 0.
- [x] Task 7: settings/export/delete/Quick Blur — commit `7b1b94b`; focused account+quick-blur 4/4, a11y 6/6, full E2E 27/27, typecheck exit 0.
- [x] Task 8: full visual/regression verification — design lint 0 FAIL / 8 WARN justified, full E2E 27/27 (1.4m), typecheck exit 0. No separate commit needed.

## Các file liên quan

- Đặc tả: `docs/MEMOHA-SRS-V3.7.md`, `docs/MEMOHA-TDD-V1.2.md`.
- Thiết kế UI: `docs/superpowers/specs/2026-10-28-memoha-editorial-garden-design.md`; kế hoạch: `docs/superpowers/plans/2026-10-28-memoha-editorial-garden.md`.
- UI đã commit/review Task 1–7: `src/app/globals.css`, `src/components/app-shell.tsx`, `src/server/auth/require-page-user.ts`, `src/app/(auth)/**`, `src/app/(app)/page.tsx`, `src/app/(app)/relationships/**`, `src/app/(app)/events/**`, `src/app/(app)/timeline/page.tsx`, `src/app/(app)/gift-ideas/**`, `src/app/(app)/gifts/**`, `src/app/(admin)/catalog/**`, `src/app/(app)/settings/page.tsx`, `src/components/privacy/quick-blur.tsx`.
- Kiểm thử E2E: `tests/e2e/**` (a11y, account, auth, dashboard, events, gifts, quick-blur, relationships).
- Tài liệu ngữ cảnh ở root: `task_plan.md`, `findings.md`. Artifact SDD/log: `.superpowers/sdd/2026-10-28-memoha-editorial-garden/`.

## Bước tiếp theo (Next Steps)

1. ~~**Final whole-branch review:**~~ **ĐÃ XONG (28/10/2026):** review package `4ef576d..7b1b94b` (25 commit), fresh reviewer trả về 0 Critical / 1 Important / 6 Minor.
   - Important đã sửa: `src/features/events/validation.ts` + `POST /api/events` trả 400 cho recurrence ngoài phạm vi, ngày không tồn tại, title/eventType quá dài. Test `tests/unit/event-validation.test.ts` RED→GREEN 7/7.
   - Phát hiện thêm khi xác minh: **production build FAILED ở HEAD** do `/` bị prerender rồi gọi `getAuth()` trước `await headers()`; đã sửa `require-page-user.ts` (dynamic render). Build hiện exit 0.
   - Phát hiện thêm: 4 ops test hardcode đường dẫn WSL `/mnt/<drive>/`, fail trên Git Bash; đã sửa `bashPath` theo platform.
   - Xác minh sau sửa: typecheck 0, DB/unit/ops **109/109 PASS**, production build PASS, Playwright E2E **27/27 PASS**.
   - 6 Minor đã ghi ledger để xử lý ở giai đoạn beta.
2. **Finishing branch (CHƯA LÀM):** Sử dụng `finishing-a-development-branch` skill để quyết định merge strategy (squash/rebase/merge commit). Chỉ bắt đầu sau khi 3 commit dưới đây được tạo.
3. Thay đổi người dùng chưa commit (giữ nguyên): `src/app/(auth)/auth-form.tsx` (+10/-1), các E2E spec có hunk `toHaveURL` pre-existing.

## Việc chưa hoàn thành (handoff 28/10/2026)

**Chặn duy nhất:** Mimosa L3 Git gate từ chối `git commit` vì quét toàn dự án thấy 63 high + 22 medium finding có sẵn trong HEAD (credential test fixture trong `tests/e2e/**`, `tests/perf/seed.ts`, `scripts/provision-local-db.ts`, `docker/mssql-entrypoint.sh`, `deploy/backup.sh`, `deploy/restore-drill.sh`, cảnh báo taint `withUserContext`). Không finding nào thuộc diff này; `src/features/events/validation.ts` quét sạch. Gate chạy trong process của ZCode nên biến `MIMOSA_GIT_GATE_MODE` / `MIMOSA_NO_GIT_GATE` đặt từ shell không tới được hook — phải đặt trong môi trường khởi chạy ZCode rồi mở lại app.

Toàn bộ thay đổi đã **stage** trong index. Ba commit cần tạo (theo thứ tự, mỗi nhóm file đã stage riêng):

```bash
# 1. Validation server-side (Important finding của final review)
git commit -m "fix(events): reject invalid recurrence fields on the server"

# 2. Build production (regression phát hiện khi xác minh)
git commit -m "fix(auth): render gated pages dynamically before auth init"
#    chỉ stage: src/server/auth/require-page-user.ts

# 3. Ops test trên Git Bash
git commit -m "fix(ops): resolve drive paths for Git Bash in release/backup tests"
#    chỉ stage: tests/ops/release.test.ts, tests/ops/backup.test.ts
```

Nếu tách 3 commit, chạy `git restore --staged` cho nhóm file không thuộc commit đang tạo. Bằng chứng xác minh cho cả 3: typecheck exit 0, DB/unit/ops 109/109, production build exit 0, Playwright E2E 27/27 (dev server sạch, SQL Server + Mailpit local).

**Chưa làm sau khi commit:** (a) `finishing-a-development-branch` để chọn merge strategy; (b) cập nhật `findings.md`/`task_plan.md` vào git nếu muốn (hiện là thay đổi working tree của người dùng); (c) xử lý 63 finding Mimosa nếu muốn gate hết chặn về sau.

## Cập nhật giao diện theo mẫu Lovable (29/10/2026)

- [x] Tạo landing giới thiệu sản phẩm công khai tại `/` với CTA đăng ký/đăng nhập và mockup dashboard.
- [x] Chuyển dashboard sau đăng nhập sang `/home`; cập nhật chuyển hướng auth, điều hướng user/admin, link quay về và E2E route expectations.
- [x] Đồng bộ shell desktop sidebar/mobile floating nav, palette Garden, cards, auth, user pages và catalog admin; thêm chuyển động nhẹ, tôn trọng `prefers-reduced-motion`.
- [x] Quick Blur dùng cookie phiên và được render trạng thái ngay trên shell để tránh lóe dữ liệu trước hydration.
- [x] Sửa lỗi standalone thiếu `.next/static`: `npm run build` tự chép `static` và `public`; stylesheet local trả HTTP 200, landing và màn auth đã xem lại.
- [x] `npm run build` PASS; landing/login/signup/forgot-password local trả HTTP 200; standalone CSS assets đã được đóng gói.
- [x] SQL local đã chạy, migrations/provision hoàn tất; `/api/health` trả 200 và dev server đang chạy tại `http://127.0.0.1:3000`.
- [ ] Rà trực quan các màn user/admin cần đăng nhập và mobile bằng tài khoản dữ liệu thử nghiệm.

### Next Steps

1. Xác minh auth trên `/login` và dashboard `/home` bằng tài khoản thử nghiệm.
2. Rà trực quan các màn user/admin còn lại tại desktop và mobile; chỉnh lỗi responsive nếu có.
3. Chạy E2E khi DB sẵn sàng; giữ nguyên các thay đổi staged/unstaged đang có.

## Cập nhật local SQL/backend (29/10/2026)

- [x] Đặt `MSSQL_SA_PASSWORD` và mật khẩu URL migration trong `.env.local` (được Git ignore); Compose dùng `--env-file .env.local`.
- [x] Khởi động Docker Desktop, SQL Server và Mailpit; SQL healthy, Mailpit healthy.
- [x] Bảo toàn volume cũ `memoha-local_sql-data`; Compose local chuyển sang volume mới `memoha-local-sql-data-v2` vì mật khẩu SA không thể đổi chỉ bằng env trên database đã tồn tại.
- [x] Tạo database `memoha`, chạy 10 migrations, provision 4 database roles; 5 URL DB đều kết nối được.
- [x] Khởi động Next dev server `http://127.0.0.1:3000`; `/api/health` 200, `/home` chưa đăng nhập chuyển 307 về `/login`.
- [ ] Chưa đăng nhập bằng tài khoản thử nghiệm, seed dữ liệu demo hoặc chạy E2E; cần rà tiếp luồng user/admin.

### Next Steps

1. Rà luồng đăng ký/đăng nhập và tạo dữ liệu demo trong database local mới.
2. Xem trực quan các màn user/admin và responsive sau đăng nhập.
3. Chạy E2E khi tài khoản/dữ liệu thử nghiệm sẵn sàng.
