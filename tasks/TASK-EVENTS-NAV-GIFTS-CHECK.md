# TASK-EVENTS-NAV-GIFTS-CHECK — Sự kiện/dịp lễ sau Home và Người Thương

## Yêu cầu và thời điểm

- Chủ dự án yêu cầu kiểm tra **sau khi cập nhật hai màn Home và Người Thương**: tab “Sự kiện/dịp lễ” để quản lý sự kiện; trong sự kiện thấy người thân được tặng quà, món quà nào và dịp nào.
- Phụ thuộc: HOME-04 (liên kết quà–sự kiện chính xác) và RELGRP-04 (màn Người Thương/nhóm) hoàn tất, sau đó mới nghiệm thu task này.
- Không thay đổi dữ liệu thật hoặc xóa quà/sự kiện khi kiểm tra.

## Bằng chứng hiện trạng ngày 01/11/2026

- `src/app/(app)/events/page.tsx` và `/events/new` vẫn tồn tại; trang `/events` hiện hiển thị tiêu đề/dịp, người tham gia và trạng thái nhắc lịch.
- `src/components/app-shell.tsx` hiện không có link `/events` trong sidebar hoặc dock. `git show HEAD:src/components/app-shell.tsx` cho thấy bản trước từng có `['/events', 'Sự kiện']` trong `userLinks`.
- Trang `/events` hiện chưa hiển thị quà liên kết. Migration quà hiện chưa có FK trực tiếp đến sự kiện; HOME-04 đang được đặc tả để thêm liên kết chính xác. Chưa có bằng chứng rằng bản trước từng hiển thị món quà trong trang sự kiện.

## Backlog sau hai màn

| ID | Owner | Đầu ra | Definition of done | Phụ thuộc |
|---|---|---|---|---|
| EVT-01 | BA | Phần bổ sung ngắn vào spec Sự kiện | AC kiểm được cho dịp, người tham gia, quà liên kết và người nhận; trạng thái không có quà và Privacy Shield; không suy từ quà cũ chưa liên kết. | HOME-04, RELGRP-04 |
| EVT-02 | UI/UX | Phần bổ sung ngắn vào design Sự kiện | Xác định vị trí tab trên desktop/mobile và trình bày dữ liệu theo AC; giữ đường tới Cài đặt và các hành động hiện có. | EVT-01 |
| EVT-03 | Developer | Điều hướng `/events` và màn sự kiện đọc dữ liệu liên kết thật | Tab “Sự kiện/dịp lễ” thấy và mở được trên desktop/mobile; sự kiện vẫn quản lý được; từng quà hiện đúng eventId, người nhận, tên quà, dịp và trạng thái theo contract HOME-03; không làm mất các chức năng nhắc lịch/hoàn thành hiện có. | EVT-02, HOME-04, RELGRP-04 |
| EVT-04 | QA/Tester | Báo cáo hồi quy sau hai màn và test liên kết | Kiểm tra route/tab desktop/mobile, tạo/xem sự kiện, người tham gia, quà đúng sự kiện/người nhận/dịp, quà cũ chưa liên kết, quyền giữa users, Privacy Shield, empty/error và hồi quy nhắc lịch; kết quả PASS/FAIL có bằng chứng, Critical/High còn mở thì không sign-off. | EVT-03 |

## Rủi ro

- Việc khôi phục tab không đủ nếu quà chưa được gắn eventId. Tránh hiển thị quà của cùng người nhưng sai dịp như thể thuộc sự kiện.
- Mobile dock hiện chỉ lấy 4 mục đầu trong `app-shell.tsx`; thêm tab phải có phương án điều hướng không che nội dung hoặc mất đường tới Cài đặt.
