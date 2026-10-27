# Phát hiện và quyết định Memoha

## Quyết định kỹ thuật (Decisions)

- **Stack:** Node.js 24 LTS, Next.js 16 App Router, TypeScript strict, Tailwind CSS, SQL Server 2022; Docker Compose cho local/triển khai ban đầu.
- **Auth:** Better Auth 1.7.14 với adapter Kysely MS SQL/Tedious; `argon2` cho Argon2id; `nodemailer` SMTP. CRM dùng `mssql`; không dùng ORM schema sync, T-SQL versioned migrations là nguồn schema duy nhất.
- **Turbopack Build:** Thêm `serverExternalPackages: ["mssql", "tedious", "argon2"]` vào `next.config.ts` để Turbopack không trace các phụ thuộc native Node/PowerShell tĩnh trong `@azure/identity`/`tedious`.
- **Schema:** V001 tạo bảng Better Auth; ID user/FK là UUID chuỗi `varchar(36)`, nội dung tiếng Việt `nvarchar`; `account_status`/`app_role` do server quản lý.
- **DB security:** `app_auth` và `app_runtime` login riêng; T-SQL RLS filter/block fail-closed qua `SESSION_CONTEXT`; API vẫn phải kiểm tra actor và owner. `withUserContext()` dùng transaction ghim connection, xóa context trước commit/rollback.
- **Cổng tuổi 16+ & Consent:** Attestation HMAC-SHA256 với nonce và TTL 10 phút; server chặn `/sign-up/email` nếu không có attestation hợp lệ; consent lưu vào `dbo.ConsentRecords` qua `withUserContext`; `dbo.UserSettings` khởi tạo với các tùy chọn email/personalization mặc định tắt; chuyển `account_status='ACTIVE'` khi chấp thuận điều khoản bắt buộc.
- **Google OAuth:** Cấu hình social provider Google; tắt implicit linking; Google-only user không được cấp token đặt lại mật khẩu và bị xóa verification token nếu gọi request-password-reset.
- **Giới hạn driver:** `mssql` không có API công khai để discard connection transaction an toàn ở mọi lỗi; hiện đóng CRM pool riêng sau mỗi lần `withUserContext`, không reuse giữa request. Cần benchmark và xác minh G-07 trước beta; chỉ đổi sang pool dùng chung nếu có test chứng minh loại bỏ connection nhiễm context.
- **MVP:** beta 16+, tài khoản riêng tư, mật khẩu 6–64 ký tự, không thêm kiểm tra độ mạnh; email phải xác minh, reset token 30 phút/one-time và reset thu hồi phiên; cổng tuổi/consent chặn server-side.
- **Lịch/email:** giờ Việt Nam cố định `Asia/Ho_Chi_Minh`; reminder 14/7/1 ngày lúc 08:00; `ReminderDeliveries` là queue và trạng thái duy nhất cho email nhắc; timeout provider không rõ kết quả thành `UNKNOWN`, không retry tự động.
- **Gifts:** admin nhập affiliate URL thủ công, link gốc tùy chọn; TABOO loại sản phẩm trước cả fallback; không AI/Shopee API trong MVP.
- **TDD/workflow:** `node:test` cho DB/unit; Playwright cho browser; mỗi task TDD, commit riêng và review độc lập trước task sau.
- **UI:** Digital Memory Garden, nền vanilla `#FAF8F5`, charcoal `#2C3531`, deep sage `#3A4F40`, sage light `#EBF2ED`, terracotta `#8A4635`, peach light `#FDF1EE`; responsive 360 px+, tương phản chữ thường ≥4.5:1, chữ lớn/UI ≥3:1, keyboard/focus rõ. Animation phục vụ trải nghiệm và tôn trọng `prefers-reduced-motion`.

## Phát hiện & Lưu ý (Notes/Issues)

- Task 2 review tìm được lỗi provisioning: identity runtime sở hữu `dbo.verification` có thể đọc/xóa bảng auth dù có DENY. Đã thêm từ chối ownership object/schema/role và regression tests; reviewer xác nhận addressed tại `scripts/provision-local-db.ts:44-47`.
- G-07 vẫn **OPEN**: chưa kiểm host beta, SQL Server parallel plan/mitigation hoặc hiệu năng pool-per-transaction.
- Task 1 phát hiện advisory high GHSA-xcx6-jx8p-x3h5 trong nhánh gián tiếp `mssql → tedious → @azure/identity → @azure/msal-node`. SQL username/password local không đi qua auth-code flow bị ảnh hưởng; đánh giá/nâng dependency trước beta, không chạy `npm audit fix --force` mù.
- Better Auth email verification mặc định có thể chấp nhận replay/idempotent. Task 3 đã thêm marker tiêu thụ atomically và test replay/concurrency để đáp ứng yêu cầu one-time.
- Turbopack panic `powershell.exe could not be resolved` đã được fix triệt để bằng `serverExternalPackages` trong `next.config.ts`.
- Môi trường đã được gom về duy nhất `d:\pcm-web`, unlinked worktree Codex cũ.
- `.env.local` chứa password local đã sinh, bị ignore. Không stage/ghi các giá trị secret vào report hoặc log.

## Kết quả kiểm thử (Test Results)

| Phần | Kết quả hiện tại | Trạng thái |
|---|---|---|
| Task 1: migration V001 | 5/5 DB tests; typecheck, build, migration rerun PASS. | **PASS** |
| Task 2: RLS/provisioning | 14/14 tenant tests; ownership checks PASS. | **PASS** |
| Task 3: Better Auth email/password | 8/8 auth integration tests PASS (single-use token, rate-limit, session revocation, unverified denial); Turbopack production build PASS. | **PASS** |
| Task 4: Cổng tuổi 16+, consent & Google OAuth | 4/4 onboarding DB tests PASS; Playwright E2E: **5/5 PASS**; Full suite: **31/31 PASS**; Typecheck PASS; Turbopack production build PASS (10/10 routes). | **PASS** |

## Git hiện tại

- Repository / Workspace: `d:\pcm-web`, branch `feature/memoha-foundation-auth`.
- Hoàn tất toàn bộ **Plan 1 (Foundation & Auth)**.
