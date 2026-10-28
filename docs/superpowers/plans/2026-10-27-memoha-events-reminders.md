# Memoha Events and Reminders Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tạo sự kiện dương/âm và gửi email nhắc lúc 08:00 giờ Việt Nam theo mốc 14/7/1 ngày, có trạng thái rõ và chống job trùng.

**Architecture:** Module lịch thuần tính occurrence; module sự kiện lưu dữ liệu cùng người tham gia; `ReminderDeliveries` vừa là ledger vừa là hàng đợi duy nhất của email nhắc. Worker Node riêng claim theo lease, kiểm lại lựa chọn email và gửi sau commit; không đưa ghi chú/TABOO vào payload hoặc email.

**Tech Stack:** Next.js 16/TypeScript, SQL Server 2022, `mssql`, thư viện lịch âm TS được pin sau golden test, SMTP local Mailpit, Vitest và Playwright.

**Spec:** [SRS v3.6](../../MEMOHA-SRS-V3.6.md) FR-08–13/NFR-06; [TDD v1.1](../../MEMOHA-TDD-V1.1.md) §§2.2, 4.3, 6–7; [quyết định plan](README.md).

## Global Constraints

- `recurrence_type`: ONE_TIME, SOLAR_ANNUAL, LUNAR_ANNUAL. Âm lịch lưu day/month/is_leap_month; giờ nhắc **08:00 Asia/Ho_Chi_Minh**.
- Offset duy nhất **14, 7, 1 ngày**; unique `(event_id, occurrence_date, offset_days)`; email dịch vụ mặc định tắt.
- Ngày âm 30 trong tháng đích 29 ngày dùng ngày cuối tháng; tháng nhuận không có ở năm đích dùng tháng thường cùng số. Plan đề xuất 29/2 dương ở năm thường là 28/2 và bỏ `timezone_id` trong MVP; sửa SRS/TDD trước khi code.
- Provider timeout không rõ đã gửi thì `UNKNOWN` và không retry tự động; không hứa exactly-once qua SMTP. Lỗi xác định chưa nhận mới retry giới hạn.
- Email chỉ có tên/ngày sự kiện và link Memoha/quản lý thông báo; không chứa note, TABOO hay affiliate khi thiếu consent riêng.

## Review Focus

- Âm lịch tháng nhuận/thiếu và năm thường sau ngày 29/2: occurrence phải đúng, không âm thầm đổi sai ngày (Task 1).
- Event A gắn relative B của tài khoản khác: DB/API từ chối dù ID hợp lệ (Task 2).
- Sửa/xóa sự kiện sau khi tạo job: job chưa gửi được tính lại/hủy, job SENT giữ lịch sử; không gửi ngày cũ (Task 3).
- Hai worker claim đồng thời hoặc worker crash sau provider timeout: không gửi tự động hai lần cho cùng logical reminder (Task 4).
- Tắt email ngay trước lúc gửi: worker chuyển SKIPPED và không gọi SMTP (Task 4).

---

## File map

- `src/features/calendar/types.ts`, `src/features/calendar/occurrence.ts`, `tests/unit/calendar.test.ts`, `tests/fixtures/lunar-golden.json`: chuyển ngày và ngày lặp, thư viện được pin trong lockfile.
- `migrations/V004__events.sql`, `src/features/events/repository.ts`, `src/features/events/service.ts`, `src/app/api/events/route.ts`, `src/app/api/events/[id]/route.ts`, `src/app/api/events/[id]/complete/route.ts`, `tests/db/events.test.ts`: event, participants, EventCompletions; `InteractionNotes.event_id` FK được thêm tại đây.
- `migrations/V005__reminders.sql`, `migrations/V006__reminder_worker_locks.sql`, `migrations/V007__reminder_worker_identity.sql`, `migrations/V008__reminder_runtime_procedure.sql`, `src/features/reminders/planner.ts`, `src/features/reminders/repository.ts`, `src/app/api/reminders/route.ts`, `src/app/api/settings/reminders/route.ts`, `tests/db/reminder-planner.test.ts`: delivery queue, preference, status, khóa claim và quyền worker/runtime.
- `src/worker/main.ts`, `src/worker/claim.ts`, `src/worker/send-reminder.ts`, `tests/db/reminder-worker.test.ts`, `tests/unit/reminder-email.test.ts`: worker/SMTP; `package.json` có `worker` script.
- `src/app/(app)/events/page.tsx`, `src/app/(app)/events/new/page.tsx`, `src/app/(app)/timeline/page.tsx`, `tests/e2e/events.spec.ts`: UI lịch, timeline và trạng thái email.
- `docs/MEMOHA-SRS-V3.7.md`, `docs/MEMOHA-TDD-V1.2.md`: được tạo ở plan 1 Task 1; xem lại quy tắc trước khi code lịch.

### Task 1: Chốt quy tắc lịch và module occurrence

**Files:** Tạo calendar files/fixture; sửa tài liệu bằng phiên bản kế tiếp và `package-lock.json` sau khi chọn thư viện.

**Interfaces:** Produces `nextOccurrence(event: EventDate, after: Date): { date: string; fallback: 'NONE' | 'LUNAR_DAY_30' | 'LUNAR_LEAP_MONTH' | 'SOLAR_FEB_29' } | null`; `EventDate` có `recurrenceType`, ngày dương một lần hoặc month/day dương/âm và cờ leap. `date` là ISO date tại Việt Nam.

- [ ] **Step 1: Xác nhận SRS v3.7/TDD v1.2** đã ghi 29/2→28/2, timezone cố định, một send-state ReminderDeliveries và EventCompletions; nếu thiếu thì hoàn tất diff tài liệu trước khi code.
- [ ] **Step 2: Viết test đỏ** `calendar.test.ts`: assert golden fixture ngày dương↔âm UTC+7; ngày âm 30→29 khi thiếu; leap month→same numbered ordinary month; 29/2→28/2 năm thường; input không tồn tại bị từ chối, không tự sửa.
- [ ] **Step 3: Chạy** `npm test -- tests/unit/calendar.test.ts`; **expected:** FAIL.
- [ ] **Step 4: Chọn và pin thư viện TS** chỉ khi qua bộ golden ngày Việt Nam, leap month, month 29/30 và license phù hợp; implement `nextOccurrence` bằng thư viện đó, lưu cách xác minh trong `docs/calendar-validation.md`.
- [ ] **Step 5: Chạy** test trên và `npm run typecheck`; **expected:** PASS; commit với message `feat: define Vietnamese event occurrence rules`.

### Task 2: Sự kiện, người tham gia và completion

**Files:** Tạo V004, events module/routes, `tests/db/events.test.ts`, trang tạo/list sự kiện cơ bản.

**Interfaces:** Consumes `nextOccurrence`, `requireUser`, `withUserContext`. Produces `createEvent(tx, userId: string, input: EventInput): Promise<Event>`; `setParticipants(tx, userId: string, eventId: string, relativeIds: string[]): Promise<void>`; `completeOccurrence(tx, userId: string, eventId: string, occurrenceDate: string): Promise<void>`.

- [ ] **Step 1: Viết test đỏ**: 0..n participants cùng owner được; relative B gắn vào event A bị DB/API từ chối; completion chỉ cho occurrence của event đó và không đẩy `last_contact_at`; timeline hiển thị completed occurrence và note, không hiện event tương lai/chưa xác nhận.
- [ ] **Step 2: Chạy** `npm run test:db -- tests/db/events.test.ts`; **expected:** FAIL.
- [ ] **Step 3: Implement** SchedulesEvents, EventParticipants composite owner FK, EventCompletions unique `(event_id,occurrence_date)`, RLS, routes; thêm nullable event FK của InteractionNotes theo participant cùng chủ; UI hiển thị TABOO hiện tại chỉ cho chủ khi chọn người tham gia. Sinh nhật hồ sơ hiện trên lịch; email nhắc chỉ khi người dùng chủ động tạo event sinh nhật từ hồ sơ.
- [ ] **Step 4: Chạy** `npm run db:migrate`, test DB và `npm run typecheck`; **expected:** PASS.
- [ ] **Step 5: Commit** với message `feat: add private events and participants`.

### Task 3: Planner và trạng thái reminder

**Files:** Tạo V005, reminders module/routes, `tests/db/reminder-planner.test.ts`; sửa event service để enqueue/cancel cùng transaction.

**Interfaces:** Produces `syncReminders(tx, userId: string, eventId: string, now: Date): Promise<void>`; `getReminderStatus(tx, userId: string, eventId: string): Promise<ReminderStatus[]>`; `setServiceReminders(tx, userId: string, enabled: boolean): Promise<void>`.

- [ ] **Step 1: Viết test đỏ**: bật email tạo đúng 14/7/1 mốc còn tương lai, 08:00 VN thành UTC đúng; chạy `syncReminders` hai lần vẫn một row mỗi key; tắt email chuyển unsent sang SKIPPED; sửa event hủy pending cũ và tạo pending mới, không sửa SENT; A không xem trạng thái B.
- [ ] **Step 2: Chạy** `npm run test:db -- tests/db/reminder-planner.test.ts`; **expected:** FAIL.
- [ ] **Step 3: Implement** ReminderDeliveries là queue duy nhất với CHECK status/offset, unique key, index claim; tạo/hủy trong transaction event; không tạo email đã quá mốc; setting default false; worker-only DB grants trên queue.
- [ ] **Step 4: Chạy** migration/test DB/typecheck; **expected:** PASS.
- [ ] **Step 5: Commit** với message `feat: plan deduplicated event reminders`.

### Task 4: Worker gửi email

**Files:** Tạo worker files và DB/email tests; tạo V006 queue locks, V007 worker role, V008 runtime procedure; cập nhật `package.json`, `.env.local.example`.

**Interfaces:** Produces `claimDueReminders(now: Date, limit: number): Promise<ReminderJob[]>`; `sendReminder(job: ReminderJob): Promise<'SENT' | 'FAILED' | 'UNKNOWN' | 'SKIPPED'>`; `runReminderCycle(now: Date): Promise<void>`.

- [x] **Step 1: Viết test đỏ**: hai worker claim đồng thời nhận hai tập row không giao nhau; mất lease được reclaim chỉ khi chưa vào trạng thái provider UNKNOWN; setting false trước send thành SKIPPED; SMTP thành công SENT; lỗi xác định retry bounded; timeout UNKNOWN không retry; email không chứa note/TABOO/affiliate mặc định.
- [ ] **Step 2: Chạy** `npm run test:db -- tests/db/reminder-worker.test.ts` và `npm test -- tests/unit/reminder-email.test.ts`; **expected:** FAIL.
- [x] **Step 3: Implement** claim bằng UPDATE/locking trong transaction, lease/attempt/backoff; xác minh setting mới nhất trước gửi; SMTP sau commit; xử lý UNKNOWN; V006 tắt page locks và V007 tạo worker identity tối thiểu; V008 giới hạn runtime qua procedure có kiểm SESSION_CONTEXT; worker loop mỗi phút có shutdown sạch và log metadata tối thiểu.
- [x] **Step 4: Chạy** test trên, Mailpit local nhận email thật và DB lưu row SENT; integration test 7/7 PASS.
- [x] **Step 5: Commit** với message `feat: send reminders from leased queue`.

### Task 5: Giao diện lịch, timeline và email preference

**Files:** Tạo/cập nhật event pages, timeline page, `tests/e2e/events.spec.ts`.

**Interfaces:** Consumes event/reminder routes của Tasks 2–4; không thêm API mới.

- [x] **Step 1: Viết e2e đỏ**: tạo event 2 người, chọn âm lịch/leap flag, thấy fallback copy; bật/tắt email và thấy trạng thái PENDING/SKIPPED/SENT; hoàn tất event mới hiện timeline; keyboard/mobile dùng được.
- [x] **Step 2: Chạy** `npm run test:e2e -- tests/e2e/events.spec.ts`; FAIL ban đầu khi thiếu preference/status UI và khi event form không nhận relatives do sai response property.
- [x] **Step 3: Implement** form/mobile timeline + preference trạng thái; các trạng thái được nêu bằng chữ, không chỉ phân biệt bằng màu.
- [x] **Step 4: Chạy** E2E 1/1, `npm test` 75/75, `npm run typecheck`, `npm run build`; PASS.
- [x] **Step 5: Commit** với message `feat: show event calendar and reminder status`.

## Self-review / handoff

FR-08–13 có task/test; UX timeline nhận event sau completion. G-04/G-05 còn cần provider thật và golden dataset được review; không dùng kết quả SMTP local để tuyên bố đạt beta. Tiếp tục [plan quà](2026-10-27-memoha-gifts.md).
