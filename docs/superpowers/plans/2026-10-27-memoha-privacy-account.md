# Memoha Privacy and Account Lifecycle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cho chủ tài khoản quản lý consent, che nhanh giao diện, xuất dữ liệu và xóa tài khoản với trạng thái trung thực.

**Architecture:** ConsentRecords lưu lịch sử, UserSettings giữ giá trị hiện hành và các module quà/reminder đọc giá trị này tại lúc xử lý. Quick Blur chỉ thay đổi hiển thị trên client. Export đọc dữ liệu owner theo transaction, còn xóa dùng stored procedure giới hạn quyền, trạng thái DELETION_PENDING và thứ tự xóa rõ.

**Tech Stack:** Next.js 16/TypeScript, SQL Server 2022/T-SQL, `mssql`, Tailwind, Vitest, Playwright.

**Spec:** [SRS v3.6](../../MEMOHA-SRS-V3.6.md) FR-02–04/NFR-02–03/06–07; [TDD v1.1](../../MEMOHA-TDD-V1.1.md) §§4.3–5, 6, 8.

## Global Constraints

- Affiliate personalization và affiliate email là **hai lựa chọn độc lập**, mặc định tắt và có thể rút; email dịch vụ cũng mặc định tắt.
- Quick Blur che tên, biệt danh, ghi chú trên màn chính; chỉ là UI, không thay xác thực, phân quyền hoặc mã hóa.
- Export JSON đầy đủ dữ liệu người dùng được SRS nêu và CSV cho bảng; không export password hash, token hoặc bí mật nhà cung cấp.
- Xóa hồ sơ gỡ tag/note/gift/participant đúng thứ tự; xóa account chặn truy cập ngay khi DELETION_PENDING; backup chỉ hết dữ liệu sau retention đã công bố.
- Trước beta phải chốt chính sách lưu giữ, nội dung thông báo, nhà cung cấp, luồng dữ liệu và nghĩa vụ pháp lý G-01/G-02; không viết lời hứa “xóa hết mọi bản backup tức thì”.

## Review Focus

- Rút consent khi người dùng đang mở trang quà: request gợi ý tiếp theo không dùng LIKE nữa (Task 1).
- Quick Blur qua điều hướng và reload: nhãn/tên/note ở mọi màn chính được che theo trạng thái phiên, nhưng quyền server không đổi (Task 2).
- Export có Unicode/CSV formula input: file mở được, không biến text thành công thức khi xuất CSV (Task 3).
- Xóa relative là participant của event có linked interaction: event còn, note xử lý đúng FK, không mồ côi (Task 4).
- Xóa account lỗi giữa chừng: vẫn DELETION_PENDING, không báo hoàn tất và có thể retry idempotent; backup được mô tả đúng (Task 4).

---

## File map

- `src/features/privacy/settings.ts`, `src/features/privacy/consent.ts`, `src/app/api/settings/privacy/route.ts`, `src/app/(app)/settings/page.tsx`, `tests/db/privacy-settings.test.ts`: consent và settings.
- `src/components/privacy/quick-blur.tsx`, `src/app/(app)/layout.tsx`, `tests/e2e/quick-blur.spec.ts`: trạng thái che client trên màn chính.
- `src/features/account/export.ts`, `src/app/api/account/export/route.ts`, `tests/db/account-export.test.ts`, `tests/e2e/account.spec.ts`: JSON/CSV theo owner.
- `migrations/V010__account_lifecycle.sql`, `src/features/account/delete.ts`, `src/app/api/account/delete/route.ts`, `tests/db/account-delete.test.ts`: procedure xóa và status.
- `docs/privacy-policy.vi.md`, `docs/terms.vi.md`: bản nội dung pháp lý chỉ phát hành khi được chủ sản phẩm và tư vấn phù hợp duyệt; local dùng placeholder có nhãn draft, không giả vờ đã duyệt.

### Task 1: Consent và cài đặt riêng tư

**Files:** Tạo privacy module/route/page, `tests/db/privacy-settings.test.ts`; dùng bảng UserSettings/ConsentRecords từ plan 1.

**Interfaces:** Produces `setPrivacyChoice(tx, userId: string, choice: 'affiliate_personalization' | 'affiliate_email' | 'service_reminders', enabled: boolean, policyVersion: string): Promise<UserSettings>`; người dùng chỉ đổi choice của mình, ghi consent version/status/time vào lịch sử.

- [ ] **Step 1: Viết test đỏ**: `expect(defaultSettings.affiliatePersonalizationEnabled).toBe(false)` và affiliateEmail/serviceReminders cũng false; bật/rút một choice không đổi hai choice khác; gợi ý mới sau rút không đọc LIKE; A không sửa setting B; consent history giữ policy version, không log evidence.
- [ ] **Step 2: Chạy** `npm run test:db -- tests/db/privacy-settings.test.ts`; **expected:** FAIL.
- [ ] **Step 3: Implement** update setting và ConsentRecords cùng transaction, route server lấy user ID từ `requireUser`, UI mô tả từng mục đích; service reminders dùng `setServiceReminders` plan 3 thay vì viết hai logic.
- [ ] **Step 4: Chạy** test DB, test recommendations/reminders liên quan, typecheck; **expected:** PASS.
- [ ] **Step 5: Commit** với message `feat: manage independent privacy choices`.

### Task 2: Quick Blur

**Files:** Tạo component/layout và `tests/e2e/quick-blur.spec.ts`; cập nhật nơi hiển thị tên, biệt danh, note ở dashboard/relationships/timeline/gifts.

**Interfaces:** Produces `QuickBlurProvider` với `isBlurred` và `toggleBlur()`; thuộc tính `data-private` đánh dấu text cần che, trạng thái lưu trong `sessionStorage` cho tab hiện tại.

- [ ] **Step 1: Viết e2e đỏ**: bật che ở Dashboard làm mờ tên/note; đi sang hồ sơ/timeline vẫn che; tắt thì hiển thị lại; sau reload cùng tab vẫn che; dialog giải thích rõ không khóa phiên; Tab/Enter kích hoạt được.
- [ ] **Step 2: Chạy** `npm run test:e2e -- tests/e2e/quick-blur.spec.ts`; **expected:** FAIL.
- [ ] **Step 3: Implement** CSS blur/overlay nhất quán trên `data-private`, nút header ở mobile/desktop và giải thích ngắn; không ghi trạng thái blur vào server hay coi nó là kiểm soát truy cập.
- [ ] **Step 4: Chạy** e2e, typecheck/build; **expected:** PASS.
- [ ] **Step 5: Commit** với message `feat: add quick blur across private screens`.

### Task 3: Export dữ liệu

**Files:** Tạo export module/route, `tests/db/account-export.test.ts`, cập nhật settings page/account e2e.

**Interfaces:** Produces `exportAccount(tx, userId: string, format: 'json' | 'csv', table?: ExportTable): AsyncIterable<Uint8Array>`; JSON chứa account public profile, settings, consent, relatives/tags/notes/events/participants/completions/reminder status/gifts; CSV yêu cầu một `table` thuộc danh sách này và tải một bảng mỗi lần.

- [ ] **Step 1: Viết test đỏ**: A export không chứa hàng B; JSON có đủ các nhóm nêu trên và Unicode; không chứa password hash/OAuth/verification/session token; CSV escape dấu phẩy, xuống dòng, dấu nháy và tiền tố công thức `=,+,-,@`; download URL không công khai/cache; dữ liệu lớn stream có giới hạn.
- [ ] **Step 2: Chạy** `npm run test:db -- tests/db/account-export.test.ts`; **expected:** FAIL.
- [ ] **Step 3: Implement** owner-filter theo cùng transaction, trang settings có JSON hoặc chọn một bảng CSV; metadata reminder lấy qua procedure chỉ trả row của SESSION_CONTEXT user; set `Cache-Control: no-store`/attachment.
- [ ] **Step 4: Chạy** DB/e2e/typecheck/build; **expected:** PASS.
- [ ] **Step 5: Commit** với message `feat: export account data safely`.

### Task 4: Xóa hồ sơ và tài khoản

**Files:** Tạo V010, delete module/route, `tests/db/account-delete.test.ts`, cập nhật settings/relationship UI và e2e.

**Interfaces:** Produces DB procedures `dbo.DeleteRelative(@user_id varchar(36), @relative_id uniqueidentifier)` và `dbo.RequestAndDeleteAccount(@user_id varchar(36))`; cả hai kiểm `SESSION_CONTEXT(N'user_id')` khớp target, chạy idempotent. Produces `deleteAccount(headers: Headers): Promise<{ status: 'DELETED' | 'PENDING' }>`.

- [ ] **Step 1: Viết test đỏ**: xóa relative loại tag/note/gift/participant, giữ event chung; linked note xử lý FK trước; xóa account chặn truy cập từ khi PENDING, xóa queue/CRM/auth đúng thứ tự; fault injection giữ PENDING và lần gọi lại tiếp tục; request của A không xóa B; UI không báo xong nếu vẫn PENDING.
- [ ] **Step 2: Chạy** `npm run test:db -- tests/db/account-delete.test.ts`; **expected:** FAIL.
- [ ] **Step 3: Implement** procedure có quyền EXECUTE giới hạn, không cấp DML auth/queue cho app_runtime; status PENDING commit trước purge transaction, fail giữ PENDING; route deletion dùng phiên auth dù `requireUser` chặn CRM, retry có xác thực; xóa session sau cùng; UI nêu retention backup theo chính sách đã duyệt.
- [ ] **Step 4: Chạy** migration/test DB/e2e/typecheck/build; **expected:** PASS cả fault injection và retry.
- [ ] **Step 5: Commit** với message `feat: delete private data and accounts safely`.

## Self-review / handoff

FR-02–04 và NFR-03/06/07 có task/test. Bản chính sách chỉ được coi hoàn tất sau G-01/G-02; trạng thái xóa trên backup phụ thuộc retention được công bố. Tiếp tục [plan beta/operations](2026-10-27-memoha-beta-release.md).
