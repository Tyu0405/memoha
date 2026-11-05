# EVT-05 — Quản lý sự kiện/dịp lễ và gắn quà

## Mục tiêu và phạm vi

- Dựng `/events` theo ảnh mẫu chủ dự án gửi ngày 02/11/2026: tiêu đề “Sự kiện/dịp lễ”, tìm kiếm, lọc loại dịp, thứ tự ngày, số lượng và empty state; giữ tạo sự kiện, nhắc lịch, hoàn thành, Privacy Shield và dữ liệu thật hiện có.
- Thêm lối vào Sự kiện/dịp lễ trên desktop/mobile, vẫn đến được Cài đặt trên mobile.
- Gắn nhiều món quà vào một sự kiện; mỗi món quà có tối đa một sự kiện tại một thời điểm. Hiển thị đúng món quà, người nhận, dịp và trạng thái trên sự kiện; quà cũ không tự gán.
- Home → Quà Tặng với `eventId` chỉ hiện quà đúng sự kiện và prefill người nhận hợp lệ; ID UUID không phân biệt chữ hoa/thường.
- Không tự thêm chức năng ngoài ảnh và luồng gắn quà. Các đề xuất mở rộng cần chủ dự án chốt riêng.

## Bằng chứng đầu vào

- Ảnh mẫu: `C:\Users\Admin\OpenBot\Shared\Transfers\d3f3f0de-92b5-49b6-ab08-7b02181267c4\image.png`.
- Prototype `https://memory-meetup-mingle.lovable.app/`: Home có nút “Xem tất cả sự kiện”, nhưng `/events` trả 404 tại lần kiểm ngày 01/11/2026. Dùng ảnh mẫu làm chuẩn UI của danh sách.
- `tests/qa/REPORT-EVENTS-NAV-GIFTS.md`: 10/16 PASS, 6 FAIL; EVT-D-01…06. Home AC-02.5/02.6 chỉ PASS với mock.
- Worktree hiện có nhiều thay đổi staged/unstaged/untracked; bảo toàn toàn bộ, không reset/commit/push.

## Sprint backlog

| ID | Owner | Deliverable | Definition of done |
|---|---|---|---|
| EVT-05-BA | BA | `docs/specs/SPEC-EVENTS-GIFTS.md` | AC Given/When/Then cho danh sách và lọc/tìm/sắp xếp, tạo sự kiện, gắn/bỏ gắn quà, người nhận hợp lệ, quà cũ, Privacy Shield, empty/error, dữ liệu cách ly; câu hỏi phạm vi được ghi riêng. |
| EVT-05-UX | UI/UX | `docs/design/DESIGN-EVENTS-GIFTS.md` | Bố cục desktop/mobile theo ảnh, trạng thái có/rỗng/lỗi/tải, thẻ sự kiện và quà, dock vẫn có Cài đặt, tương tác bàn phím và không tràn ngang. |
| EVT-05-SA | SA | `docs/arch/ARCH-EVENTS-GIFTS.md` | Migration cộng dồn, FK/RLS/ownership và contract API cho eventId, quy tắc xóa/bỏ gắn không mất quà, mapping quà–sự kiện nhất quán với AC. |
| EVT-05-DEV | Developer | Code và migration tối thiểu trong `src/**`, `migrations/**` | Dữ liệu thật end-to-end; sửa EVT-D-01…06, bảo toàn tính năng cũ; typecheck/build và test liên quan đạt, không tự đổi scope. |
| EVT-05-QA | QA/Tester | Test và báo cáo trong `tests/qa/**` | Retest 16 luồng, AC mới, Home AC-02.5/02.6 với API thật; xác minh desktop/mobile, RLS, quà cũ, điều hướng, nhắc lịch; 0 Critical/High mở mới sign-off. |

## Phụ thuộc

BA → UI/UX và SA → Developer → QA. Developer chỉ bắt đầu khi contract dữ liệu/API đã được SA chốt.
