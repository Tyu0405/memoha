# Phát hiện và quyết định Memoha

## Quyết định kỹ thuật (Decisions)

- **Stack:** Node.js 24 LTS, Next.js 16 App Router, TypeScript strict, Tailwind CSS, SQL Server 2022; Docker Compose cho local/triển khai ban đầu.
- **Auth:** Better Auth 1.7.14 với adapter Kysely MS SQL/Tedious; `argon2` cho Argon2id; `nodemailer` SMTP. CRM dùng `mssql`; không dùng ORM schema sync, T-SQL versioned migrations là nguồn schema duy nhất.
- **Turbopack Build:** Thêm `serverExternalPackages: ["mssql", "tedious", "argon2"]` vào `next.config.ts` để Turbopack không trace các phụ thuộc native Node/PowerShell tĩnh trong `@azure/identity`/`tedious`.
- **Schema:** V001 tạo bảng Better Auth; ID user/FK là UUID chuỗi `varchar(36)`, nội dung tiếng Việt `nvarchar`; `account_status`/`app_role` do server quản lý. V003 tạo `dbo.Relatives`, `dbo.RelativeTags`, `dbo.InteractionNotes`, RLS fail-closed qua `dbo.TenantAccess(user_id)`.
- **DB security:** `app_auth` và `app_runtime` login riêng; T-SQL RLS filter/block fail-closed qua `SESSION_CONTEXT`; API vẫn phải kiểm tra actor và owner. `withUserContext()` dùng transaction ghim connection, xóa context trước commit/rollback.
- **Cổng tuổi 16+ & Consent:** Attestation HMAC-SHA256 với nonce và TTL 10 phút; server chặn `/sign-up/email` nếu không có attestation hợp lệ; consent lưu vào `dbo.ConsentRecords` qua `withUserContext`; `dbo.UserSettings` khởi tạo với các tùy chọn email/personalization mặc định tắt; chuyển `account_status='ACTIVE'` khi chấp thuận điều khoản bắt buộc.
- **Google OAuth:** Cấu hình social provider Google; tắt implicit linking; Google-only user không được cấp token đặt lại mật khẩu và bị xóa verification token nếu gọi request-password-reset.
- **Giới hạn driver:** `mssql` không có API công khai để discard connection transaction an toàn ở mọi lỗi; hiện đóng CRM pool riêng sau mỗi lần `withUserContext`, không reuse giữa request. Cần benchmark và xác minh G-07 trước beta; chỉ đổi sang pool dùng chung nếu có test chứng minh loại bỏ connection nhiễm context.
- **Quick Note & Warmth Reminder:**
  - Quick Note cập nhật `last_contact_at` bằng `MAX(old, new)` trong cùng transaction với việc tạo note; chặn ngày tương lai (`occurredAtUtc > now`).
  - Gợi ý hỏi thăm (`shouldSuggestWarmth`) chỉ kích hoạt cho nhóm 'Bạn thân' khi quá 30 ngày từ lần liên lạc gần nhất (hoặc chưa từng có tương tác). Nút "Để sau" ẩn trong phiên (client state), không tạo bảng snooze dư thừa (tuân thủ YAGNI / Ponytail).
- **Thẻ LIKE / TABOO:**
  - Thẻ TABOO không xuất hiện trong email hoặc app log (bảo mật riêng tư).
  - Chuẩn hóa text (`normalizeTag`) loại bỏ dấu câu thừa, chuẩn hóa khoảng trắng và lowercase để phục vụ đối sánh chính xác trong Plan 4 (Gifts).
- **Timeline & Keyset Pagination:**
  - Phân trang keyset theo cặp `(occurred_at_utc, interaction_id)` giảm dần.
  - Cursor được serialize bằng delimiter dạng pipe `|` (`${isoDate}|${id}`) mã hóa `base64url` để tránh xung đột với dấu hai chấm `:` trong chuỗi thời gian ISO 8601.
  - Trả về `nextCursor: null` khi đã tới trang cuối.
- **Quy tắc lịch âm/dương & Occurrence (Plan 3):**
  - Pin thư viện `@baostudio/viet-lunar` chuẩn thiên văn UTC+7 (Hà Nội).
  - Ngày 29/2 dương lịch lặp vào 28/2 năm thường (`fallback: 'SOLAR_FEB_29'`).
  - Ngày âm 30 nếu rơi vào tháng thiếu lùi về ngày 29 (`fallback: 'LUNAR_DAY_30'`).
  - Tháng nhuận âm lịch nếu năm tiếp theo không có tháng nhuận đó sẽ tự động fallback về tháng thường cùng số (`fallback: 'LUNAR_LEAP_MONTH'`).
  - Input ngày âm hoặc dương không tồn tại về mặt lịch pháp (ví dụ 31/02 dương hay 31 âm) bị từ chối validation, không tự động sửa sai.
- **Composite FK trong SQL Server & ON DELETE SET NULL:**
  - Khi bảng con có cột `user_id` là `NOT NULL` và tham chiếu composite `(user_id, event_id)` với hành động `ON DELETE SET NULL`, SQL Server sẽ báo lỗi 1761 vì không thể gán giá trị `NULL` cho cột `user_id NOT NULL`.
  - Giải pháp: Khóa ngoại chỉ tham chiếu trên cột `(event_id) REFERENCES dbo.SchedulesEvents(event_id) ON DELETE SET NULL`.
- **Atomic Worker Queue & Khóa Trang (Page Lock) trong SQL Server:**
  - Với bảng hàng đợi `dbo.ReminderDeliveries`, khi các worker đồng thời claim với `WITH (UPDLOCK, READPAST, ROWLOCK)`: ở các bảng ít dữ liệu (hoặc khi test), tất cả bản ghi nằm chung một data page 8KB. SQL Server có thể khóa cấp trang (intent hoặc update page lock), khiến `READPAST` bỏ qua toàn bộ trang và trả về 0 hàng cho worker thứ hai.
  - Giải pháp: Cấu hình `ALTER INDEX ALL ON dbo.ReminderDeliveries SET (ALLOW_PAGE_LOCKS = OFF);` để ngăn chặn hoàn toàn việc khóa trang, đảm bảo các worker đồng thời nhận các tập bản ghi rời rạc.
- **RLS & Background Worker:**
  - Worker chạy nền không qua ngữ cảnh request của user, nhưng các bảng cấu hình như `dbo.UserSettings` có RLS filter predicate `dbo.TenantAccess(user_id)`.
  - Khi `SESSION_CONTEXT(N'user_id')` chưa được thiết lập, truy vấn tới `dbo.UserSettings` sẽ trả về rỗng ngay cả với `sa` hay `app_runtime`. Do đó, worker trước khi kiểm tra trạng thái bật/tắt email của user bắt buộc phải thiết lập `sp_set_session_context @key=N'user_id', @value=@userId`, sau đó dọn dẹp lại context.
- **Bảo mật riêng tư trong Email nhắc nhở (Privacy Constraint):**
  - Email nhắc nhở chỉ chứa thông tin tối thiểu: Tên dịp, ngày diễn ra, tên người liên quan (nếu có), link xem trên app và link quản lý tắt nhắc nhở.
  - Tuyệt đối không đưa ghi chú nội dung (`InteractionNotes`), thẻ kiêng kỵ (`TABOO`) hay liên kết tiếp thị (`affiliate`) vào email.
- **Chuẩn hóa UUID chữ hoa / chữ thường:**
  - SQL Server trả về kiểu `uniqueidentifier` dưới dạng chữ hoa (`UPPERCASE`), trong khi hàm `randomUUID()` của Node.js trả về chữ thường (`lowercase`). Cần chuẩn hóa `.toLowerCase()` khi mapping hoặc so sánh ID để tránh lỗi logic assertion.
- **SMTP accepted nhưng DB không ghi được:** Nếu ghi cả `SENT` lẫn `UNKNOWN` đều thất bại do DB mất kết nối, row có thể vẫn `PROCESSING` và được reclaim khi lease hết hạn; SMTP không bảo đảm exactly-once. Trước beta cần quyết định provider có idempotency hoặc chấp nhận residual duplicate risk.
- **Lệnh test có tham số lọc:** `npm run test:db -- tests/db/reminder-worker.test.ts` nối đường dẫn vào script có glob `tests/**/*.test.ts`, nên Node chạy toàn bộ suite. Dùng trực tiếp `node --env-file-if-exists=.env.local --import tsx --test <file>` để chạy riêng.
- **Môi trường local hiện tại:** Docker Compose đang chạy SQL Server 2022 Developer tại `127.0.0.1:14333` và Mailpit SMTP/UI tại `127.0.0.1:1025`/`127.0.0.1:8025`; V009 đã migrate, `app_catalog` đã provision. Không commit `.env.local`.
- **Gợi ý quà & affiliate redirect (Plan 4):** Recommendation API chỉ trả trường catalog công khai, không chứa tag cá nhân, affiliate URL hay original URL; TABOO được loại trước cả fallback. Redirect chỉ nhận catalog UUID, xác thực HTTPS/allowlist tại lúc mở, update click count atomic với điều kiện item active và URL không đổi; `Referrer-Policy: no-referrer` giảm rò nguồn truy cập. Click count là số tổng, không lưu danh tính.
- **Privacy choices (Plan 5 Task 1):** Nhắc dịch vụ, cá nhân hóa affiliate và email affiliate có cột/cờ độc lập; mỗi đổi lựa chọn thêm ConsentRecords với policy version/status, không lưu evidence dư thừa. API lấy user ID từ session; `setServiceReminders` được dùng lại để thay đổi nhắc lịch đồng thời đồng bộ/hủy queue.
- **Quick Blur (Plan 5 Task 2):** Trạng thái bật/tắt lưu `sessionStorage` của tab và được khôi phục bằng script trước hydration để tránh nội dung lộ thoáng qua khi reload; CSS chỉ làm mờ các phần tử `memoha-sensitive`. Đây là bảo vệ hiển thị, không phải đăng xuất, khóa phiên hay mã hóa.
- **Export dữ liệu (Plan 5 Task 3):** JSON chỉ lấy trường profile công khai từ auth DB (id/tên/email/ảnh/ngày tạo), không xuất Better Auth hash/token/session/verification; dữ liệu CRM lọc owner trong RLS transaction, reminder lấy qua stored procedure. CSV dùng allowlist, quote/escape delimiter và trung hòa giá trị đầu dòng `=,+,-,@`; endpoint no-store, giới hạn 10.000 dòng mỗi bảng và 10 MB.
- **Xóa hồ sơ/tài khoản (Plan 5 Task 4):** `dbo.DeleteRelative` dọn interaction/gift/participant/tag trước relative, giữ nguyên event dùng chung và completion; `dbo.RequestAndDeleteAccount` ghi `DELETION_PENDING` ngoài transaction trước purge, rollback purge để retry nếu lỗi, xóa queue/CRM/auth và session gần cuối. `app_runtime` chỉ được EXECUTE procedure, vẫn DENY DML trực tiếp lên auth. Route retry dựa trên session Better Auth còn tồn tại khi purge pending. UI không tuyên bố xóa backup ngay; retention phải được công bố sau khi G-01/G-02 được duyệt.
- **Production Compose (Plan 6 Task 1):** Web/worker/migration dùng cùng Node 24 standalone image; SQL Server 2022 Express chạy x86-64 trong private bridge, dữ liệu bind vào `${DATA_DIR}/mssql` (host cần trỏ tới EBS), không publish 1433. Caddy là service duy nhất mở 80/443; URL/password/client credentials đọc từ Compose secret files, không để giá trị bí mật trong environment hoặc image context. `/api/health` chỉ trả `{status}` và 503 `degraded` nếu SQL auth/CRM không truy cập được.
- **Dependency advisory khi đóng gói:** `npm audit --omit=dev` hiện báo HIGH cho `@azure/msal-node@6.0.1`, kéo bởi `@azure/identity@4.14.0` trong `tedious@20.3.8`; identity hiện khóa `^6.0.0`, advisory fix yêu cầu phiên bản mới hơn. `npm audit fix` không cập nhật được; không ép major do tương thích chưa được xác minh. Memoha dùng SQL username/password, không dùng Azure/MSAL auth. Theo dõi và xử lý ở upstream hoặc nâng driver có xác minh trước public beta.

## Phát hiện & Lưu ý (Notes/Issues)

- **SQL Server Batch Compilation & DDL:** Khi thêm bảng mới và bổ sung predicate vào Security Policy trong cùng migration batch, phải dùng dynamic SQL `EXEC(N'ALTER SECURITY POLICY ...')` để tránh lỗi `Cannot find object` do trình biên dịch batch kiểm tra schema trước runtime.
- **Better Auth Credential Account ID:** Đối với provider `credential`, Better Auth ánh xạ `dbo.account.accountId` bằng chính `userId` (không phải email).
- **Playwright Test Pollution & Rate Limit:** Bảng `dbo.rateLimit` của Better Auth ghi nhận số lần sign-in theo IP (`127.0.0.1`). Khi chạy toàn bộ test suite E2E, cần xóa bảng `dbo.rateLimit` trong `beforeAll` để tránh lỗi 429 "Bạn đã thử quá nhiều lần".
- **RLS & Foreign Key Deletion:** Không thể xóa trực tiếp bảng cha `dbo.[user]` từ SA nếu các bảng con có RLS (`dbo.UserSettings`, `dbo.Relatives`...) đang chứa dữ liệu của user mà `SESSION_CONTEXT` chưa được set. Cleanup test phải dọn bảng con trước (qua `withUserContext`) rồi mới xóa tài khoản auth.
- **Accessibility (a11y):** Các thẻ `<label>` phải liên kết tường minh với `<textarea>` hoặc `<select>` qua `htmlFor` / `id` để trợ năng đọc đúng và Playwright locator `getByRole('textbox', { name: ... })` định danh chính xác.

## Kết quả kiểm thử (Test Results)

| Phần | Kết quả hiện tại | Trạng thái |
|---|---|---|
| Task 1: migration V001 | 5/5 DB tests; typecheck, build, migration rerun PASS. | **PASS** |
| Task 2: RLS/provisioning | 14/14 tenant tests; ownership checks PASS. | **PASS** |
| Task 3: Better Auth email/password | 8/8 auth integration tests PASS (single-use token, rate-limit, session revocation, unverified denial); Turbopack production build PASS. | **PASS** |
| Task 4: Cổng tuổi 16+, consent & Google OAuth | 4/4 onboarding DB tests PASS; Playwright E2E: **5/5 PASS**; Full suite: **31/31 PASS**; Typecheck PASS; Turbopack production build PASS. | **PASS** |
| **Plan 2 (Task 1–4): Relatives, Tags, Interactions, Dashboard & Timeline** | **43/43 DB & Unit tests PASS**; **6/6 Playwright E2E PASS**; Typecheck PASS; Turbopack production build PASS (16/16 routes). | **PASS** |
| Plan 3 Task 1: Âm/dương occurrence & fallback rules | 10/10 calendar unit tests PASS (30->29 âm, tháng nhuận, 29/2 năm thường). | **PASS** |
| Plan 3 Task 2: Events, participants & completion | 3/3 events DB tests PASS; RLS predicate PASS. | **PASS** |
| Plan 3 Task 3: Reminder planner & sync | Planner DB test 7/7 PASS với SQL Server 2022; 08:00 VN = 01:00 UTC; runtime gọi stored procedure có kiểm SESSION_CONTEXT, không đọc trực tiếp queue. | **PASS** |
| Plan 3 Task 4: Reminder worker & email queue | Worker DB 7/7 PASS; cạnh tranh claim, lease reclaim, retry/UNKNOWN, disabled preference và SMTP thật tới Mailpit đều được kiểm chứng; full suite 75/75, typecheck/build PASS. Worker loop 60 giây và shutdown sạch. | **PASS** |
| Plan 3 Task 5: Event/reminder UI | Playwright 1/1 PASS trên viewport 390px; tạo 29/2, bật/tắt email, trạng thái PENDING/SENT/SKIPPED, keyboard Enter, lunar leap event với 2 người và completion vào timeline. Full DB suite 75/75, typecheck/build PASS. | **PASS** |
| Plan 4 Task 1: Gift plans/history | 2/2 DB tests PASS; required recipient, 4 statuses, no cost columns/payload, owner isolation, GIVEN reaction/date, catalog deletion preserves snapshot. Full suite 77/77, V009 local migration, typecheck/build PASS. | **PASS** |
| Plan 4 Task 2: Admin catalog/link allowlist | Catalog DB 1/1; app_catalog can manage CatalogGifts and is denied Relatives/Tags/UserGifts; tenant identity test 16/16; URL validation 1/1; full suite 80/80; typecheck/build PASS. | **PASS** |
| Plan 4 Task 3–4: Recommendation & redirect | Recommendation/click DB 4/4; concurrent redirects increment exactly twice; URL đổi sang host không allowlist bị từ chối; gift E2E 1/1 kiểm payload, save, redirect, no-referrer và aggregate count. Full DB 84/84; full E2E 8/8; typecheck/build PASS. | **PASS** |
| Plan 5 Task 1: Privacy choices | Privacy DB 2/2; defaults off, independent update/withdrawal, consent history/version, follow-up recommendation after withdrawal and tenant isolation PASS. Gift E2E checks settings UI toggle independence; full DB 86/86, typecheck/build PASS. | **PASS** |
| Plan 5 Task 2: Quick Blur | E2E verifies keyboard Enter, blur on dashboard/profile/timeline, cross-route navigation and same-tab reload persistence; full E2E 9/9, typecheck/build PASS. | **PASS** |
| Plan 5 Task 3: Data export | Export DB 3/3 covers owner boundary, JSON sections/profile, reminders, secret exclusion, Unicode and CSV formula protection; export E2E 1/1 checks no-store JSON/selected CSV; full DB 89/89 and E2E 10/10, typecheck/build PASS. | **PASS** |
| Plan 5 Task 4: Delete profile/account | Delete DB 2/2 covers linked event note, private children, shared event retention, cross-user denial, app_runtime direct-DML denial, failed purge → PENDING and authenticated retry → DELETED. Full DB 91/91; full E2E 11/11; typecheck/build PASS; V010 migrated locally. | **PASS** |
| Plan 6 Task 1: Production container/Compose | Compose security test/checker verifies proxy 80/443 only, private SQL/app, secret file references and amd64; health endpoint safe JSON; `docker build .`, SQL image build, config and typecheck PASS; full DB 94/94. Local override config uses Developer and loopback SQL only. | **PASS local checks** |
| Plan 6 Task 2: Release/migration | Release test verifies migration failure leaves current image unchanged and failed health smoke restores prior digest without down migration. Production `scripts/migrate.ts` accepts only `app_migrator`. Compose uses one image digest for migrate/web/worker. Tests 2/2, full DB 97/97, typecheck/build and Compose checker PASS. Real registry-backed rollout not run. | **PASS local checks** |
| Plan 6 Task 3: Backup/restore | Shell tests 2/2 cover KMS/checksum upload, fail-closed SQL backup, checksum mismatch, SNS metadata alert and temporary restore DB. A real local SQL Server `COPY_ONLY,CHECKSUM` backup restored successfully to a disposable DB; checks found 19 tables and 10 migration rows, then DB/files were removed. S3/KMS/SNS/IAM/EBS setup and restore remain unverified externally. | **PASS local; AWS OPEN** |

### Xác minh gửi email local

- SQL Server 2022 Developer và Mailpit chạy bằng `compose.local.yml`; SMTP local `127.0.0.1:1025`, Mailpit UI `http://127.0.0.1:8025`.
- `tests/db/reminder-worker.test.ts`: test `real SMTP send is received by Mailpit and persisted as SENT` PASS; nội dung được nhận tại Mailpit, DB có `SENT`, `sent_at_utc` và provider message id.
- Đã chạy `npm run worker` trên một reminder thử nghiệm thực tế; xác nhận subject tới Mailpit và row `SENT`; user/event thử nghiệm đã xóa sau xác minh.
- Bằng chứng này xác nhận đường SMTP→Mailpit local, chưa chứng minh sender production, DNS/SPF/DKIM hay deliverability tới inbox công khai (G-04 vẫn OPEN).
- V008 thu quyền DML trực tiếp `memoha_runtime` trên `ReminderDeliveries`; procedure `dbo.ManageReminderDeliveries` kiểm user_id với `SESSION_CONTEXT` cho GET/SYNC/CANCEL; test chứng minh runtime/worker không được phép trái vai trò.
- E2E sự kiện phát hiện `/api/relatives` trả `{ items }` trong khi form tạo event/timeline đọc `data.relatives`; hai caller đã chuyển sang `data.items`.
- Timeline event completion không gắn tới relative giả bằng UUID zero nữa; tên dịp được hiển thị như nội dung sự kiện, trong khi tương tác cá nhân vẫn là liên kết hồ sơ.
- SMTP local được xác minh lại trong lượt này: SQL Server Developer và Mailpit đang healthy; `tests/db/reminder-worker.test.ts` **7/7 PASS**, gồm gửi SMTP thật, thư được Mailpit nhận, reminder row cập nhật `SENT`. Không xác minh SMTP production, DNS/SPF/DKIM hoặc deliverability hộp thư công khai.
- Release script chỉ sao lưu trước migration nếu operator đặt `SCHEMA_CHANGE=true`; lúc đó script fail-closed khi chưa có `deploy/backup.sh` (được tạo ở Task 3). Bắt buộc chạy backup thành công trước khi release migration đổi schema.
- `app_migrator` cần được bootstrap ngoài runner với quyền DDL cần thiết trước khi production migration đầu tiên; runner đã chặn nhầm login nhưng chưa provision principal production.
- Backup staging cần đặt trên volume EBS được mã hóa; sample production env đặt tại `/srv/memoha/data/backup-staging`. S3 bucket cần Block Public Access, versioning, SSE-KMS và áp `deploy/s3-lifecycle.json`; systemd timer chạy hàng ngày 02:00 UTC, nhưng chỉ có AWS restore drill mới chứng minh RPO/RTO production.

## Plan 6 Task 4–5 (2026-10-28)

### Quyết định / phát hiện mới

- Perf runner tạo đúng **20 session concurrent**, mỗi session gọi lần lượt 4 API; 20×4 request đồng thời (80) là load sai so với tiêu chí plan. Thời gian tính sau khi đọc hết response body, p95 lấy nearest-rank.
- `listEvents()` trước đây chạy 1 query lấy ID rồi 2 query/event; thay bằng một `LEFT JOIN` và group kết quả. Unit regression test từng thấy 5 query cho 2 event; sau sửa là 1 query.
- Cải thiện tương phản text: các chữ xám `#888`/`#717873` bị fail WCAG AA trên nền vanilla/pill; thay bằng màu tối hơn (`#6B726E`, `#5F6863`). Scanner kiểm tra text leaf đang hiển thị trên màn user; chưa phải audit WCAG độc lập.
- Production signup được đặt mặc định `PUBLIC_SIGNUP_ENABLED=false`; middleware Better Auth chặn direct `/sign-up/email` với 403 tới khi người vận hành mở cờ. Cần chạy `npm run beta:check` trước khi bật cờ.
- Privacy/terms chỉ là draft nội bộ; retention, subprocessors, nơi xử lý, contact và điều khoản cần cố vấn/chủ sản phẩm chốt. Không coi là nội dung đã duyệt.
- Seed/cleanup chỉ chấp nhận AUTH/CRM DB trên localhost; seed tạo tài khoản giả và 50 relatives/500 notes/200 events mỗi tài khoản, cleanup xác minh còn 0 user `memoha-perf-*`. Không seed/delete `ReminderDeliveries` trực tiếp vì runtime bị DENY; perf seed không tạo reminder.
- `perf:cleanup` xác thực đủ 20 ID duy nhất và đối chiếu với 20 email `memoha-perf-<UUID>@example.test` từ Auth DB trước khi xóa CRM/Auth; thiếu hoặc lệch bất kỳ account nào thì dừng toàn bộ cleanup.

### Test Results Plan 6

| Phần | Kết quả | Trạng thái |
|---|---|---|
| Plan 6 Task 4: a11y/performance/log | DB+unit full suite **102/102**; Playwright full **14/14**; perf/gate/log/cleanup-guard unit **9/9**; typecheck/build/Compose checker PASS. | **PASS local** |
| API p95, 20 session × 5 vòng | 100 mẫu mỗi endpoint; dashboard 586 ms, relatives 490 ms, events 551 ms, timeline 484 ms; threshold 800 ms; 0 lỗi. | **PASS local** |
| Dashboard LCP mobile | 5 mẫu 84/24/32/28/32 ms; p75 32 ms; Chromium headless, 390×844, production standalone local TLS. Không giả lập mạng/CPU. | **PASS local; cần đo thiết bị/mạng beta** |
| Contrast/log | E2E user screen contrast scanner PASS sau sửa màu; fixture safe không match, fixture unsafe nhận đủ note/TABOO/token/affiliate query. | **PASS scope-limited** |
| Plan 6 Task 5: beta gates | 8 gate đều OPEN; checker exit 1 và liệt kê G-01…G-08. Direct production signup API khi cờ false trả 403. | **Đúng hành vi; public beta BLOCKED** |
| Email production/AWS/legal | SMTP local→Mailpit PASS; SMTP production, AWS restore, legal approval, affiliate host/account, Google OAuth và SQL host evidence chưa có. | **OPEN** |

## Git hiện tại

- Repository / Workspace: `d:\pcm-web`, branch `feature/memoha-events-reminders`.
- Đã merge Plan 1 và Plan 2 vào `main`.
- Các commit đã thực hiện trên branch `feature/memoha-events-reminders`:
  - `4316b19`: `feat: define Vietnamese event occurrence rules` (Task 1)
  - `0f8f568`: `feat: manage events, participants, and completions` (Task 2)
  - `6daad8b`: `feat: plan reminder deliveries and sync event changes` (Task 3)
