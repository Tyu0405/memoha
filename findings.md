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

## Git hiện tại

- Repository / Workspace: `d:\pcm-web`, branch `main`.
- Đã hoàn tất và merge cả **Plan 1 (Foundation & Auth)** và **Plan 2 (Relationships, Tags, Quick Notes & Timeline)**.
