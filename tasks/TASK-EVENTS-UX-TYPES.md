# EVT-06 — Tối ưu màn Sự kiện và quản lý loại dịp

## Phạm vi đã được chủ dự án yêu cầu

- Xóa hoàn toàn banner hồng “Nhắc qua email đang tắt/bật” trên `/events`; cài đặt nhắc email vẫn truy cập được ở `/settings`.
- Đặt tab Quà tặng ngay dưới tab Sự kiện/Dịp lễ trong sidebar và dock mobile; giữ các lối điều hướng đang hoạt động.
- Đặt cấu hình gửi Gmail và số ngày nhắc trước trong tab Cài đặt; xác định rõ kiểm tra giá trị, lưu an toàn thông tin xác thực và không làm hỏng luồng nhắc hiện tại.
- Thêm quản lý thông tin tài khoản tại `/settings`, chỉ cho chỉnh sửa các trường đã có contract; gom bố cục Cài đặt thành các nhóm rõ ràng, dễ đọc trên desktop/mobile, có trạng thái lưu, lỗi và hủy.
- Biến các dòng sự kiện thành card bo góc; chỉ dùng affordance hover/focus cho vùng thật sự có hành động. Hover `translateY(-4px)`, shadow, transition khoảng 300 ms.
- Danh sách card hiện theo thứ tự với trượt lên/fade, lệch khoảng 100 ms khi vào trang hoặc đổi lọc thời gian. Tôn trọng `prefers-reduced-motion`; không làm chậm thao tác hay giữ card vô hình.
- Nút “+ Thêm sự kiện” có trạng thái chuyển trang ngắn, không spinner vô hạn. Form tạo mới mở dưới dạng drawer trượt từ phải trên nền danh sách có backdrop blur; giữ `/events/new` hoạt động khi mở trực tiếp hoặc từ liên kết cũ.
- Form có floating label gắn nhãn thật, accordion ngày theo kiểu lặp và trạng thái tag người liên quan (+/✓) có phản hồi chuyển động; bàn phím, focus, đóng Escape và hoàn nguyên focus phải hoạt động.
- Popup “Loại dịp lễ” trở thành nơi tạo/xem/đổi tên/xóa loại dịp tùy chỉnh. Bảo toàn loại mặc định, sự kiện cũ, quyền tenant và luồng tạo/lọc sự kiện; chặn xóa loại đang được sử dụng.
- Không thêm dependency nếu CSS/React và component hiện có đủ; không sửa migration đã áp dụng; bảo toàn worktree hiện tại, không reset/commit/push.

## Quyết định PO ngày 02/11/2026

- Gmail hệ thống: Admin cấu hình một tài khoản gửi chung trong Cài đặt; người dùng thường chỉnh ngày nhắc và xem trạng thái. Không đưa mật khẩu/khóa ra client hoặc log.
- Thông tin tài khoản đợt này chỉ sửa tên hiển thị; email, vai trò và ngày tạo chỉ xem.
- Không cho xóa loại dịp tùy chỉnh đang có sự kiện; yêu cầu chuyển các sự kiện sang loại khác trước để giữ nguyên phân loại.

## Bằng chứng hiện trạng

- EVT-05 đã được QA sign-off: 39/39 test và 35/35 AC PASS. Tài liệu: `docs/specs/SPEC-EVENTS-GIFTS.md`, `docs/design/DESIGN-EVENTS-GIFTS.md`, `docs/arch/ARCH-EVENTS-GIFTS.md`.
- `src/app/(app)/events/page.tsx` còn banner `.event-reminders`, danh sách `ul.occasion-list`, popup loại dịp tĩnh và link `/events/new`.
- `src/app/(app)/events/new/page.tsx` là form trên trang riêng; `/settings` đã có công tắc “Nhắc lịch qua email”.
- `migrations/V004__events.sql` lưu `event_type nvarchar(64)`; `EventType` hiện gồm 5 code mặc định. Migration V012 đã có cho gift links; version tiếp theo phải cộng dồn.

## Backlog và cổng bàn giao

| ID | Owner | Deliverable | Definition of done |
|---|---|---|---|
| EVT-06-BA | BA | `docs/specs/SPEC-EVENTS-UX-TYPES.md` | AC rõ cho từng tương tác, CRUD loại dịp, trùng/rỗng/đang dùng, direct URL, dữ liệu cũ, reduced motion; xác định hành động card khi click và không mâu thuẫn với yêu cầu xóa banner. |
| EVT-06-UX | UI/UX | `docs/design/DESIGN-EVENTS-UX-TYPES.md` | Spec desktop/mobile cho card, drawer, popup CRUD, focus trap, floating label, accordion, tag, transition/reduced motion; trạng thái loading/error/empty và lối về Cài đặt. |
| EVT-06-SA | SA | `docs/arch/ARCH-EVENTS-UX-TYPES.md` | Contract schema/API tenant-safe cho loại tùy chỉnh; quy tắc xóa/đổi tên khi đang dùng, migration cộng dồn và bảo toàn event_type cũ; không làm hỏng API hiện có. |
| EVT-06-DEV | Developer | `src/**`, migration mới nếu cần | Thực hiện đúng spec/design/arch; direct `/events/new`, tạo/filter event, quà/nhắc lịch/Privacy Shield còn hoạt động; typecheck/build + test focused PASS. |
| EVT-06-QA | QA/Tester | Test/báo cáo trong `tests/qa/**` | Test functional/boundary/negative/API/security/a11y/mobile/reduced motion; retest EVT-05 trọng yếu; 0 Critical/High mở mới sign-off. |

## Phụ thuộc

BA → UI/UX và SA → Developer → QA. Không tự thay đổi phạm vi ngoài danh sách trên.
