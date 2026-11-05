# TASK-HOME-REDESIGN — Đồng bộ home Memoha theo mẫu mới

## Mục tiêu và phạm vi

- Mẫu tham chiếu: https://memory-meetup-calendar.lovable.app/ (đã xem desktop 1185×800 và mobile 375×844 ngày 01/11/2026).
- Đích triển khai: dashboard sau đăng nhập `/home` trong checkout `D:\Project_hoangdn\memoha`; giữ `/` là landing công khai và giữ nguyên điều hướng/luồng đang hoạt động.
- Chỉ triển khai lại home và phần shell cần thiết cho home. Không tự thêm nghiệp vụ, API, schema hoặc sửa các màn khác khi chưa có quyết định phạm vi.
- Bảo toàn mọi thay đổi staged, unstaged, untracked hiện có; không reset, commit, push hoặc cài package trong task này.

## Đối chiếu ban đầu

- Đã có trong app: lời chào, sự kiện sắp tới từ `/api/events`, gợi ý kết nối từ `/api/dashboard`, Quick Note, Privacy Shield, shell desktop/mobile và các ô thống kê.
- Mẫu mới bổ sung/làm rõ: bố cục hai cột desktop, lưới thẻ sự kiện, lịch tháng, trạng thái kế hoạch/quà, CTA theo sự kiện, lời nhắc ngữ cảnh; mobile chuyển về một cột.
- `/home` hiện chưa có lịch tháng và các trạng thái/CTA trên thẻ; lời chào cố định tên “Hoàng” và “buổi sáng”, thống kê “128” và fallback quà “24” là số cứng. Các giá trị này không được trình bày như dữ liệu thật.
- Trên mẫu Lovable, nhấn “Lên lịch hẹn” ở thẻ đầu tiên không tạo thay đổi quan sát được. BA cần xác định hành vi, không suy từ hình ảnh.

## Sprint backlog (theo thứ tự bàn giao)

| ID | Owner | Đầu ra | Definition of done | Phụ thuộc |
|---|---|---|---|---|
| HOME-01 | BA | `docs/specs/SPEC-HOME-REDESIGN.md` | Có user stories và acceptance criteria kiểm chứng được cho từng khối home, trạng thái loading/empty/error, Privacy Shield, CTA và dữ liệu thật; phân biệt rõ phần mẫu minh họa và yêu cầu nghiệp vụ; liệt kê quyết định phạm vi còn thiếu. | Ticket này |
| HOME-02 | UI/UX | `docs/design/DESIGN-HOME-REDESIGN.md` | Đặc tả bố cục desktop/mobile, typography/tokens, hành vi tương tác và các trạng thái; có chỉ dẫn responsive, bàn phím, focus, tương phản và reduced motion; giữ điều hướng hiện có trừ khi BA xác nhận thay đổi. | HOME-01 |
| HOME-03 | SA | `docs/arch/ARCH-HOME-REDESIGN.md` | Map từng dữ liệu hiển thị sang API/model hiện có, chỉ rõ chỗ tái sử dụng và chỗ thiếu; đề xuất thay đổi contract tối thiểu nếu thật sự cần, không tự triển khai schema/API mới. | HOME-01, HOME-02 |
| HOME-04 | Developer | Home chạy tại `/home`, các chỉnh sửa shell và kiểm thử liên quan | UI dùng dữ liệu thật hoặc trạng thái rỗng trung thực; CTA theo AC, không số/tên giả; desktop/mobile đạt spec, Privacy Shield không lộ dữ liệu; `npm run build`, typecheck và smoke phù hợp PASS, có bằng chứng URL/kết quả. | HOME-01–03, quyết định phạm vi nếu có |
| HOME-05 | QA/Tester | Ma trận test + bằng chứng trong `tests/**` hoặc báo cáo kiểm thử | Đối chiếu 100% AC; kiểm functional/boundary/negative, responsive, keyboard/a11y, Privacy Shield, lỗi API và hồi quy; ghi PASS/FAIL có bằng chứng, Critical/High còn mở thì không sign-off. | HOME-04 |

## Gate và rủi ro

### Quyết định chủ dự án đã chốt ngày 01/11/2026

- DECISION-01: Với sự kiện có một người tham gia, “Lên lịch hẹn” mở `/events/new?participantId={id}` và chọn sẵn người đó sau khi kiểm quyền. Với nhiều người, áp dụng DECISION-04. Developer phải bảo đảm form đọc tham số và kiểm quyền.
- DECISION-02: Quà phải liên kết **chính xác** với sự kiện để hiển thị trạng thái trên thẻ. SA thiết kế migration/API tối thiểu, bảo toàn quà và sự kiện cũ; không suy diễn từ `relativeId` hoặc chuỗi `targetOccasion`.
- DECISION-03: Nút trong gợi ý kết nối mang nhãn “Ghi nhanh” và mở Quick Note; không có chức năng gửi tin.
- DECISION-04: Với sự kiện có nhiều người tham gia, “Lên lịch hẹn” mở form tạo sự kiện **không chọn sẵn người**; người dùng tự chọn trong form. “Ghi chú quà” mở form quà gắn sự kiện và người dùng chọn người nhận trong số người tham gia; không lấy người đầu tiên làm mặc định.
- BA đã cập nhật 38 AC trong `SPEC-HOME-REDESIGN.md` v1.5; UI/UX và SA đã bàn giao thiết kế/contract. Developer đang triển khai; QA chưa có bằng chứng chạy.

- Gate 1: Hoàn tất — BA khóa AC theo bốn quyết định PO, gồm CTA quà và trạng thái dựa trên liên kết chính xác.
- Gate 2: Hoàn tất contract — UI/UX và SA bàn giao tài liệu; DECISION-02 cho phép API/schema tối thiểu và migration bảo toàn dữ liệu cũ. Chưa chạy migration.
- Gate 3: Developer và QA báo bằng chứng chạy thật, không dùng số liệu minh họa để nghiệm thu.
- Rủi ro: `/home` và `app-shell.tsx` đang có thay đổi chưa commit; cần so diff trước khi chỉnh để không mất việc đang dở.
