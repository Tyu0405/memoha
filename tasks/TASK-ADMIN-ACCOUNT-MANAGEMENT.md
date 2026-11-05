# ADMIN-ACCOUNTS · Quản lý tài khoản người dùng

**Linear:** NHA-23
**Owner (implementation):** Developer
**Deliverable:** Màn hình Admin account management với API/contract, thiết kế responsive và hành động bảo vệ dữ liệu.

## Goal
Cho Admin tìm, lọc, xem chi tiết, khóa/mở khóa và yêu cầu xóa tài khoản trong Memoha. Tái sử dụng shell, Tailwind và auth hiện có.

## Acceptance criteria
- Header “Quản lý người dùng”; stat tổng user, user mới tuần này, tài khoản bị khóa được tính từ dữ liệu thật.
- Search tên/email; filter trạng thái Tất cả/Hoạt động/Đã khóa; filter vai trò User/Admin.
- Bảng: avatar/ tên/email, ngày tham gia DD/MM/YYYY, role badge, status, menu ba chấm.
- Có phân trang; giữ search/filter khi đổi trang; empty/loading/error states.
- Menu có Xem chi tiết, Khóa/Mở khóa tài khoản, Xóa tài khoản.
- Drawer bên phải hiển thị profile, login gần nhất/lịch sử đăng nhập có sẵn, tổng sự kiện và người thân; dữ liệu thiếu phải thể hiện rõ.
- Khóa và xóa có modal xác nhận; người dùng có thể hủy; thao tác thành công/lỗi có phản hồi.
- Admin API và route được bảo vệ server-side; không nhận role/status do client tự gán.
- Xóa đi qua `DELETION_PENDING`/purge contract đã duyệt; không hard-delete trực tiếp hoặc thao tác lên tài khoản thật trong lúc QA.
- Responsive, hover row, keyboard/a11y.

## Handoff sequence
1. BA: chốt semantics/AC cho trạng thái, thống kê tuần, login history, khóa, xóa và bảo vệ Admin cuối cùng.
2. UI/UX: thiết kế bảng, toolbar, menu, drawer, confirm modal và mobile/a11y theo Memoha UI.
3. SA: xác nhận nguồn dữ liệu, least-privilege Admin access, API/SQL contract, audit và lifecycle.
4. Developer: triển khai theo spec/design/contract; đọc tài liệu Next.js trong node_modules trước khi sửa code theo AGENTS.md.
5. Security + QA: review server RBAC, tenant/privacy, destructive actions; kiểm tra UI/API và cung cấp evidence.

## Known context
- `dbo.[user]`: role `USER`/`CATALOG_ADMIN`; status gồm `ACTIVE`, `DELETION_PENDING`, `DISABLED` và onboarding states.
- User-driven account deletion đã có trạng thái `DELETION_PENDING` và purge procedure; Admin flow phải reuse hoặc explicitly extend this contract.
- `app_role` không nhận input từ client; user profile cho phép sửa display name, email/role/createdAt read-only.
- Worktree đang có nhiều thay đổi chưa commit; chỉ thêm/sửa đúng các file của feature này và không làm sạch/reset các thay đổi khác.
