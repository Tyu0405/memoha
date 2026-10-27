# Phát hiện và quyết định Memoha

## Quyết định kỹ thuật (Decisions)

- **Stack:** Node.js 24 LTS, Next.js 16 App Router, TypeScript strict, Tailwind CSS, SQL Server 2022; Docker Compose cho local/triển khai ban đầu.
- **Auth:** Better Auth 1.7.14 với adapter Kysely MS SQL/Tedious; `argon2` cho Argon2id; `nodemailer` SMTP. CRM dùng `mssql`; không dùng ORM schema sync, T-SQL versioned migrations là nguồn schema duy nhất.
- **Schema:** V001 tạo bảng Better Auth; ID user/FK là UUID chuỗi `varchar(36)`, nội dung tiếng Việt `nvarchar`; `account_status`/`app_role` do server quản lý.
- **DB security:** `app_auth` và `app_runtime` login riêng; T-SQL RLS filter/block fail-closed qua `SESSION_CONTEXT`; API vẫn phải kiểm tra actor và owner. `withUserContext()` dùng transaction ghim connection, xóa context trước commit/rollback.
- **Giới hạn driver:** `mssql` không có API công khai để discard connection transaction an toàn ở mọi lỗi; hiện đóng CRM pool riêng sau mỗi lần `withUserContext`, không reuse giữa request. Cần benchmark và xác minh G-07 trước beta; chỉ đổi sang pool dùng chung nếu có test chứng minh loại bỏ connection nhiễm context.
- **MVP:** beta 16+, tài khoản riêng tư, mật khẩu 6–64 ký tự, không thêm kiểm tra độ mạnh; email phải xác minh, reset token 30 phút/one-time và reset thu hồi phiên; cổng tuổi/consent chặn server-side.
- **Lịch/email:** giờ Việt Nam cố định `Asia/Ho_Chi_Minh`; reminder 14/7/1 ngày lúc 08:00; `ReminderDeliveries` là queue và trạng thái duy nhất cho email nhắc; timeout provider không rõ kết quả thành `UNKNOWN`, không retry tự động.
- **Gifts:** admin nhập affiliate URL thủ công, link gốc tùy chọn; TABOO loại sản phẩm trước cả fallback; không AI/Shopee API trong MVP.
- **TDD/workflow:** `node:test` cho DB/unit; Playwright cho browser; mỗi task TDD, commit riêng và review độc lập trước task sau.
- **UI:** Digital Memory Garden, nền vanilla `#FAF8F5`, charcoal `#2C3531`, deep sage `#3A4F40`, sage light `#EBF2ED`, terracotta `#8A4635`, peach light `#FDF1EE`; responsive 360 px+, tương phản chữ thường ≥4.5:1, chữ lớn/UI ≥3:1, keyboard/focus rõ. Người dùng muốn UI đẹp với nhiều hiệu ứng; triển khai animation phục vụ trải nghiệm và hỗ trợ `prefers-reduced-motion`.

## Phát hiện & Lưu ý (Notes/Issues)

- Task 2 review tìm được lỗi provisioning: identity runtime sở hữu `dbo.verification` có thể đọc/xóa bảng auth dù có DENY. Đã thêm từ chối ownership object/schema/role và regression tests; reviewer xác nhận addressed tại `scripts/provision-local-db.ts:44-47`.
- G-07 vẫn **OPEN**: chưa kiểm host beta, SQL Server parallel plan/mitigation hoặc hiệu năng pool-per-transaction.
- Task 1 phát hiện advisory high GHSA-xcx6-jx8p-x3h5 trong nhánh gián tiếp `mssql → tedious → @azure/identity → @azure/msal-node`. SQL username/password local không đi qua auth-code flow bị ảnh hưởng; đánh giá/nâng dependency trước beta, không chạy `npm audit fix --force` mù.
- Better Auth email verification mặc định có thể chấp nhận replay/idempotent. Task 3 đang thêm marker tiêu thụ atomically và test replay/concurrency để đáp ứng yêu cầu one-time.
- Task 3 đang dùng `ctx.context.internalAdapter.findVerificationValue` cho account rate limit; API nội bộ có thể đổi theo Better Auth. Reviewer cần đánh giá độ ổn định và phương án test/loại bỏ coupling.
- Task 3 chưa commit tại HEAD `e62237f`; không giả định Playwright/build cuối cùng đã PASS. Tiến độ agent mới nhất: integration test 5/5 xanh trên SQL cô lập + Mailpit; UI/Playwright đang hoàn tất.
- `AGENTS.md` trong working tree là nội dung Next.js tự sinh, yêu cầu đọc docs framework; xác minh sau dev/build xem nên commit hay để generator tạo.
- `docs/superpowers/plans/README.md` hiện còn câu workspace chỉ có tài liệu/chưa có Git; đó là mô tả lúc lập plan, đã lỗi thời sau Task 1–2. Dùng bảng roadmap ở đó, còn trạng thái hiện tại lấy từ `task_plan.md`/Git.
- `.env.local` chứa password local đã sinh, bị ignore. Không stage/ghi các giá trị secret vào report hoặc log.
- Beta chưa sẵn sàng: G-01…G-08, Google OAuth credentials/test thật, email production/deliverability, legal/privacy/retention, affiliate approval, backup/restore và load test còn phải hoàn tất theo plan.
- UI CSS ban đầu của Task 3 còn rất tối giản; hoàn thiện visual system và motion trong các màn chính của plan 2–5, không chỉ form auth.

## Kết quả kiểm thử (Test Results)

| Phần | Kết quả đã có | Lệnh / việc cần tiếp |
|---|---|---|
| Task 1: migration V001 | 5/5 DB tests; typecheck, build, migration rerun, Compose và HTTP homepage PASS. | `npm run test:db -- tests/db/migrations.test.ts`, `npm run typecheck`, `npm run build`. |
| Task 2: RLS/provisioning | Sau fix: tenant 14/14, full suite 19/19, typecheck và provision PASS; scoped re-review xác nhận ownership finding đã addressed. | `npm run test:db -- tests/db/tenant.test.ts`; G-07 vẫn cần kiểm tra host beta. |
| Task 3: auth đang làm | Subagent báo integration 5/5 PASS trên DB cô lập + SMTP Mailpit, gồm verify/reset replay đồng thời, TTL, session revoke, actor roles và HMAC/IP limits. | Chưa nhận report/commit cuối. Chạy `npm run test:db -- tests/auth/email-password.test.ts`, `npm run test:e2e -- tests/e2e/auth.spec.ts`, `npm test`, `npm run typecheck`, `npm run build` sau khi subagent hoàn tất và xác nhận report. |
| TDD RED/GREEN tiếp theo | Mỗi task phải lưu test đỏ trước sửa và test xanh sau sửa trong report/ledger. | Dùng `docker compose --env-file .env.local -f compose.local.yml up -d --wait` nếu SQL/Mailpit chưa chạy; `npm run db:migrate`; `npm run db:provision:local`. |

## Git hiện tại

- Worktree đang hoạt động: `C:\Users\Admin\.codex\worktrees\memoha-implementation\pcm-web`; detached HEAD `e62237f`.
- Commit Task 1: `8875f74`; Task 2: `f8e61d2`; fix finding: `fe3ebe8`; review reports/ledger nằm trong `.superpowers/` và bị ignore.
- Có thay đổi tracked/untracked của Task 3; `task_plan.md` và `findings.md` mới được tạo theo yêu cầu, cần kiểm tra `git status` trước khi commit tiếp.
