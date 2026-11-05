# ĐẶC TẢ NGHIỆP VỤ (SPECIFICATION)
## Mã tài liệu: SPEC-HOME-REDESIGN
### Tái thiết kế Màn hình Dashboard Home (/home) Memoha theo mẫu Lovable
### Phiên bản: 1.5 (Đồng bộ quy tắc sinh avatar BR-AVATAR-01 thống nhất toàn hệ thống theo intent thiết kế; chuẩn hóa điều kiện Warmth BR-WARMTH-01 theo systemCode = 'CLOSE_FRIEND' bất biến từ ARCH-RELATIONSHIP-GROUPS.md)

- **Mã Ticket PM**: `TASK-HOME-REDESIGN` (HOME-01)
- **Trạng thái**: Đã phê duyệt chính thức (Approved Baseline) toàn bộ 4 quyết định bởi Chủ dự án (PO) ngày 01/11/2026
- **Tác giả**: BA (agent-e556ab3f-0200-412c-b820-4c0ddba59638)
- **Đối tượng bàn giao**: PM, UI/UX Designer, SA, Developer, QA Tester
- **Tài liệu tham chiếu**:
  - Ticket: `tasks/TASK-HOME-REDESIGN.md`
  - Kiến trúc hệ thống SA: `docs/arch/ARCH-HOME-REDESIGN.md`
  - Mẫu UI tham chiếu: `https://memory-meetup-calendar.lovable.app/`
  - Đặc tả hệ thống chuẩn: `docs/MEMOHA-SRS-V3.7.md`, `docs/MEMOHA-TDD-V1.2.md`
  - Giao thức Agent: `AGENTS.md`, `rule.md`

---

## 1. TỔNG QUAN VÀ BỐN QUYẾT ĐỊNH ĐÃ ĐƯỢC CHỦ DỰ ÁN (PO) PHÊ DUYỆT

### 1.1 Toàn bộ 4 quyết định của Chủ dự án (PO) đã chốt
Theo cập nhật chính thức từ PO trong ticket `TASK-HOME-REDESIGN` ngày 01/11/2026:
1. **DECISION-01 (ĐÃ CHỐT)**: Với sự kiện có 1 người tham gia, nút "Lên lịch hẹn" điều hướng người dùng sang trang tạo sự kiện `/events/new?participantId={relativeId}` để chọn sẵn người liên quan trong form. Không tự ý gán cứng `type=MEETING`; loại sự kiện để người dùng chủ động lựa chọn.
2. **DECISION-02 (ĐÃ CHỐT)**: Quà tặng và Sự kiện **bắt buộc phải có liên kết chính xác (Exact Linkage)** qua `eventId`. SA đã thiết kế migration tối thiểu bổ sung cột `event_id` trong bảng `UserGifts` và khóa ngoại `FK_UserGifts_Events` (theo `ARCH-HOME-REDESIGN.md`).
   - Sử dụng route hiện có `/gifts?eventId={eventId}&relativeId={participantId}` (khi có 1 người nhận) hoặc `/gifts?eventId={eventId}` (khi có nhiều người nhận) để mở trang Quà và kích hoạt form thêm quà với sự kiện được gán sẵn. Tuyệt đối **không mở route ảo `/gifts/new`**.
   - Đối với quà và sự kiện cũ chưa liên kết: Hiển thị trung thực nhãn trạng thái là **"Chưa liên kết quà"** (Neutral Unlinked State), không tự ý suy diễn là chưa có quà.
3. **DECISION-03 (ĐÃ CHỐT)**: Nhãn nút trong danh sách "Gợi ý kết nối" là **"Ghi nhanh"** (thay cho chữ "Nhắn [Tên]" của mẫu Lovable). Nhấp vào mở modal Quick Note với người thân được chọn sẵn; hệ thống không có chức năng gửi tin nhắn tự động ra bên ngoài.
4. **DECISION-04 (ĐÃ CHỐT)**: Đối với sự kiện có **nhiều người tham gia** (`participants.length > 1`, ví dụ "Tết cùng gia đình" có Ba, Mẹ, Em):
   - Nút "Lên lịch hẹn": Mở form tạo sự kiện `/events/new` **không chọn sẵn người** (không truyền query `participantId`), người dùng tự chọn người cần hẹn trong form.
   - Nút "Ghi chú quà": Mở form quà gắn sự kiện `/gifts?eventId={eventId}` và người dùng **tự chọn người nhận trong số những người tham gia** của sự kiện đó; **tuyệt đối không lấy người đầu tiên làm mặc định**.

---

## 2. BẢNG ĐỐI CHIẾU MẪU LOVABLE VS HỆ THỐNG THỰC TẾ MEMOHA

| Thành phần giao diện | Mẫu Lovable (Visual Prototype) | Dữ liệu/Hệ thống Memoha thật theo ARCH | Xử lý nghiệp vụ chuẩn hóa đã duyệt |
|---|---|---|---|
| **Lời chào** | Cố định: "Chào buổi tối, Hoàng 🌿" | Phiên người dùng (`user.name` hoặc session Better Auth), giờ client | Động theo 4 khung giờ. Nếu `name` có giá trị: lấy đúng `name`. Nếu `name` rỗng: hiển thị "Chào buổi [giờ], bạn 🌿". |
| **Ngày tháng** | Cố định: "Chủ Nhật, 1 tháng 11, 2026" | Ngày hiện tại của client theo múi giờ `Asia/Ho_Chi_Minh` | Hiển thị thứ, ngày tháng năm hiện tại tiếng Việt chính xác. |
| **Lưới thẻ sự kiện** | 4 thẻ cứng; nhãn "Đã mua quà", "Đang lên kế hoạch", "Chưa có kế hoạch"; nút "Lên lịch hẹn", "Ghi chú quà" | Bảng `SchedulesEvents`, `EventParticipants`, liên kết chính xác với `UserGifts` qua `eventId`. | Hiển thị tối đa 6 sự kiện gần nhất (`isActive = true`). Tính `daysLeft` theo ngày lịch `Asia/Ho_Chi_Minh`. Nhãn trạng thái quà trung thực theo dữ liệu thật. |
| **Lên lịch hẹn (CTA)** | Nút bấm chết (No-op) | Route `/events/new` | - 1 người tham gia: Mở `/events/new?participantId={id}` chọn sẵn người.<br>- Nhiều người: Mở `/events/new` không chọn sẵn ai, user tự chọn. |
| **Ghi chú quà (CTA)** | Nút bấm chết (No-op) | Route hiện có `/gifts` hỗ trợ query param `eventId` và `relativeId` | - 1 người: Mở `/gifts?eventId={id}&relativeId={id}` gán sẵn người nhận.<br>- Nhiều người: Mở `/gifts?eventId={id}`, user tự chọn người nhận trong danh sách participants. |
| **Trạng thái quà trên thẻ** | Nhãn cố định: "Đã mua quà", "Chưa có quà" | `gift.eventId === event.eventId`. Độ ưu tiên: `GIVEN > READY > ORDERED > IDEA` | - `GIVEN`: "Đã tặng quà"<br>- `READY`: "Quà đã sẵn sàng"<br>- `ORDERED`: "Đã đặt quà"<br>- `IDEA`: "Có ý tưởng quà"<br>- Không có quà liên kết: "Chưa liên kết quà". |
| **Lịch tháng trực quan** | Lịch tháng 11/2026 tĩnh, chấm ngày có sự kiện | Thư viện `occurrence.ts` tính ngày dương & âm | Render lịch tháng động theo tháng hiện tại của client, chấm tròn tại các ngày có occurrence của sự kiện. Nhấp ngày lọc danh sách sự kiện bên cạnh. |
| **Gợi ý kết nối (Warmth)** | 3 người: Minh Anh (42 ngày), Tuấn (67 ngày), Bà Ngoại (21 ngày); nút "Nhắn [Tên]" | Bảng `Relatives`, điều kiện BR-WARMTH-01: nhóm có mã hệ thống bất biến `systemCode = 'CLOSE_FRIEND'` và (`diff > 30 ngày` hoặc `lastContactAt = null`) | **Loại bỏ Bà Ngoại 21 ngày của mẫu (lỗi minh họa vi phạm rule >30 ngày).** Chỉ hiển thị người thân > 30 ngày. Nút đổi nhãn thành **"Ghi nhanh"**, nhấp mở Quick Note. |
| **Thẻ thống kê** | Cố định: 4 Người thương, 128 Kỷ ức, 4 Món quà | `relatives.length`, endpoint đếm `/api/timeline/count`, số quà có status 'GIVEN' | Hiển thị 100% số lượng thật: `relatives.length`, tổng kỷ ức từ `/api/timeline/count`, số quà đã trao. Bằng 0 hiển thị là 0. Cấm tuyệt đối số giả 128/24. |
| **Lời nhắc ("Nhắc nhẹ")** | Dòng text mẫu gán cứng mẹ và thiệp | Sự kiện kế tiếp gần nhất & trạng thái quà liên kết chính xác (cùng selector với thẻ sự kiện) | Hiển thị câu nhắc ngữ cảnh tự động cho sự kiện có `daysLeft` nhỏ nhất (<= 14 ngày). |
| **Privacy Shield** | Nút bấm trên Header | Class `sensitive-content memoha-sensitive`, cookie `memoha.quick-blur=1` | Làm mờ toàn bộ tên người thân, ghi chú cá nhân, avatar viết tắt và nội dung nhạy cảm. |
| **Quick Note** | Nút nổi (FAB) | `POST /api/interactions` lưu tương tác đã diễn ra | Mở modal nhập nhanh trong 15s, validation bắt buộc, toast thông báo và cập nhật số kỷ ức. |

---

## 3. CÁC QUY TẮC NGHIỆP VỤ BẮT BUỘC (BUSINESS RULES)

- **BR-AUTH-01 (Xác thực người dùng)**:
  - Chỉ người dùng có phiên hợp lệ và trạng thái `account_status = 'ACTIVE'` mới được truy cập `/home`.
  - Nếu chưa đăng nhập hoặc hết hạn phiên, chuyển hướng 302 về `/login`.
- **BR-TIME-01 (Xác định khung giờ lời chào)**:
  - Giờ được lấy theo múi giờ client của trình duyệt:
    - Từ 04:00:00 đến 10:59:59: Lời chào là "Chào buổi sáng"
    - Từ 11:00:00 đến 13:59:59: Lời chào là "Chào buổi trưa"
    - Từ 14:00:00 đến 17:59:59: Lời chào là "Chào buổi chiều"
    - Từ 18:00:00 đến 03:59:59: Lời chào là "Chào buổi tối"
- **BR-NAME-01 (Quy tắc hiển thị tên người dùng)**:
  - Lấy từ `displayName` trong `/api/dashboard` hoặc session Better Auth.
  - Nếu trường `name` của người dùng có dữ liệu không rỗng: Hiển thị `{lời_chào}, {user.name} 🌿`.
  - Nếu trường `name` rỗng hoặc null: Hiển thị duy nhất chuỗi `{lời_chào}, bạn 🌿`. Không sử dụng email hay bất kỳ định dạng nào khác.
- **BR-DATE-01 (Quy tắc định dạng ngày tháng)**:
  - Định dạng hiển thị ngày trên tiêu đề: `{Thứ trong tuần}, {ngày} tháng {tháng}, {năm}` theo locale `vi-VN` (Ví dụ: "Chủ Nhật, 1 tháng 11, 2026").
  - Định dạng ngày trên thẻ sự kiện: `DD/MM/YYYY` (Ví dụ: "03/11/2026").
- **BR-EVENT-01 (Tính ngày sự kiện và đếm ngược theo ngày lịch Việt Nam)**:
  - Chỉ lấy sự kiện có `isActive = true`.
  - Ngày diễn ra tiếp theo (`occurrenceDate`) được tính toán qua thuật toán `nextOccurrence(event.date, now)` trả về chuỗi `YYYY-MM-DD`.
  - **Quy tắc tính khoảng cách ngày lịch (Calendar Days Difference theo `Asia/Ho_Chi_Minh`)**:
    - Lấy ngày lịch hiện tại tại Việt Nam dưới định dạng `YYYY-MM-DD` (ví dụ `nowVn = "2026-11-01"`).
    - Tách năm, tháng, ngày của `occurrenceDate` và `nowVn` thành các số nguyên (Y, M, D).
    - Tính số ngày lịch: `daysLeft = Math.max(0, Math.round((Date.UTC(Y_occ, M_occ - 1, D_occ) - Date.UTC(Y_now, M_now - 1, D_now)) / 86400000))`.
    - **Cấm tuyệt đối** dùng `new Date(occurrenceDate).getTime() - now.getTime()` kèm `Math.ceil` vì sẽ gây lệch ±1 ngày do chênh lệch múi giờ UTC và giờ địa phương.
  - Sắp xếp sự kiện theo `occurrenceDate` tăng dần (gần nhất lên đầu). Lấy tối đa 6 sự kiện.
- **BR-EVENT-PARTICIPANT-01 (Quy tắc hiển thị & Hành vi CTA theo số lượng người tham gia - DECISION-01 & DECISION-04)**:
  - **Trường hợp 1: Sự kiện có đúng 1 người tham gia (`participants.length === 1`)**:
    - Avatar hiển thị ký tự viết tắt (Initials) theo quy tắc `BR-AVATAR-01` (1 ký tự nếu tên 1 từ, 2 ký tự nếu tên từ 2 từ trở lên); tiêu đề phụ hiển thị họ tên đầy đủ của người đó.
    - Nút "Lên lịch hẹn": Điều hướng tới `/events/new?participantId={participants[0].relativeId}` (form chọn sẵn người này).
    - Nút "Ghi chú quà": Điều hướng tới `/gifts?eventId={eventId}&relativeId={participants[0].relativeId}` (form gán sẵn người nhận này).
  - **Trường hợp 2: Sự kiện có từ 2 người tham gia trở lên (`participants.length > 1`)**:
    - Avatar hiển thị ký tự viết tắt (Initials) của người đầu tiên (`participants[0]`) theo quy tắc `BR-AVATAR-01` kèm huy hiệu đếm `+{count - 1}` nhỏ; tiêu đề phụ hiển thị `{participants[0].fullName} và {count - 1} người khác`.
    - Nút "Lên lịch hẹn": Điều hướng tới `/events/new` (**không truyền tham số `participantId`**); form mở ra ở trạng thái chưa chọn ai, người dùng tự chọn người cần hẹn.
    - Nút "Ghi chú quà": Điều hướng tới `/gifts?eventId={eventId}` (**không truyền tham số `relativeId`**); form quà trên trang `/gifts` mở ra danh sách người nhận gồm đúng các thành viên tham gia sự kiện này ở trạng thái chưa chọn ai, yêu cầu người dùng tự chọn người nhận, **tuyệt đối không chọn mặc định người đầu tiên**.
  - **Trường hợp 3: Sự kiện không có người tham gia (`participants.length === 0`)**:
    - Avatar hiển thị biểu tượng lịch; tiêu đề phụ hiển thị loại sự kiện.
    - Nút "Lên lịch hẹn" dẫn tới `/events/new`.
    - Nút "Ghi chú quà" dẫn tới `/gifts?eventId={eventId}`.
- **BR-GIFT-LINK-01 (Quy tắc trạng thái quà chính xác & Độ ưu tiên selector)**:
  - Lấy toàn bộ quà tặng của người dùng từ `/api/gifts` có trường `eventId === event.eventId`.
  - Nếu có nhiều quà liên kết với cùng một sự kiện, trạng thái tổng thể hiển thị trên thẻ và trên khung "Nhắc nhẹ" tuân theo thứ tự ưu tiên giảm dần:
    1. **`GIVEN`**: Hiển thị huy hiệu xanh lá đậm **"Đã tặng quà"** (ít nhất 1 món quà đã được trao).
    2. **`READY`**: Hiển thị huy hiệu xanh lá nhạt **"Quà đã sẵn sàng"** (quà đã chuẩn bị xong, chờ trao).
    3. **`ORDERED`**: Hiển thị huy hiệu xanh ngọc **"Đã đặt quà"** (quà đang đặt mua/chờ giao).
    4. **`IDEA`**: Hiển thị huy hiệu vàng ấm **"Có ý tưởng quà"** (đã lưu ý tưởng quà).
  - Nếu không có bất kỳ món quà nào có `gift.eventId === event.eventId`:
    - Hiển thị huy hiệu màu xám trung tính **"Chưa liên kết quà"** (Trung thực về mặt dữ liệu, không nói là chưa có quà).
- **BR-WARMTH-01 (Điều kiện gợi ý kết nối chuẩn - Đồng bộ ARCH-RELATIONSHIP-GROUPS)**:
  - Một người thân chỉ được đưa vào danh sách "Gợi ý kết nối" (Warmth) khi thỏa mãn đồng thời:
    1. Thuộc nhóm quan hệ có mã hệ thống bất biến `systemCode = 'CLOSE_FRIEND'` (được khởi tạo từ nhóm mặc định ban đầu; việc người dùng đổi tên nhóm thành "Tri kỷ" hay tên khác vẫn giữ nguyên tính đủ điều kiện Warmth; các nhóm tự tạo `systemCode = null` không nhận Warmth; nếu nhóm mặc định `CLOSE_FRIEND` bị xóa khi rỗng theo GRP-DECISION-02 thì tài khoản không còn nhóm CLOSE_FRIEND và không sinh gợi ý Warmth).
    2. Thời gian kể từ lần liên lạc cuối lớn hơn 30 ngày (`now - lastContactAt > 30 ngày`) HOẶC chưa từng có mốc liên lạc nào (`lastContactAt = null`).
  - Người có `now - lastContactAt <= 30 ngày` TUYỆT ĐỐI KHÔNG xuất hiện trong danh sách này.
  - Sắp xếp theo số ngày chưa liên lạc giảm dần. Lấy tối đa 3 người thân.
- **BR-AVATAR-01 (Quy tắc sinh Avatar ký tự viết tắt - Initials - Thống nhất toàn hệ thống)**:
  - Lấy ký tự viết tắt in hoa từ tên người thân (Initials) theo chuẩn thiết kế đã duyệt trên ảnh giao diện:
    - Nếu tên có từ 2 từ trở lên (`parts.length >= 2`): Lấy chữ cái đầu của từ đầu tiên và chữ cái đầu của từ cuối cùng viết hoa (Ví dụ: "Cô Hạnh" -> "CH"; "Minh Anh" -> "MA"; "Bà Ngoại" -> "BN"; "Mẹ Lan" -> "ML").
    - Nếu tên chỉ có 1 từ (`parts.length === 1`): Lấy đúng 1 chữ cái đầu tiên của từ đó viết hoa (Ví dụ: "Ba" -> "B"; "Mẹ" -> "M"; "Linh" -> "L"; "Tuấn" -> "T").
- **BR-STATS-01 (Tính toàn vẹn số liệu thống kê)**:
  - Thẻ 1 (Người thương): Bằng đúng `relatives.length`.
  - Thẻ 2 (Kỷ ức đã lưu): Lấy từ trường `count` của endpoint `GET /api/timeline/count` (đếm chính xác `InteractionNotes` + `EventCompletions` của user hiện hành).
  - Thẻ 3 (Món quà đã trao): Bằng đúng số lượng quà có `status = 'GIVEN'` trong danh sách `/api/gifts`.
  - Nếu giá trị là 0, hiển thị số "0". Cấm tuyệt đối hiển thị số giả (128 hoặc 24).
- **BR-PRIVACY-01 (Nguyên tắc bảo vệ dữ liệu Privacy Shield)**:
  - Khi cookie `memoha.quick-blur=1`:
    - Áp dụng class CSS `sensitive-content memoha-sensitive` để làm mờ (filter: blur(6px)):
      - Tên người dùng trong Lời chào.
      - Chữ viết tắt trong avatar thẻ sự kiện và gợi ý kết nối.
      - Tên người thân tham gia sự kiện.
      - Tiêu đề sự kiện nếu có chứa tên người thân.
      - Tên người thân trong danh sách Gợi ý kết nối.
      - Nội dung Lời nhắc ngữ cảnh ("Nhắc nhẹ").
      - Tên người thân trong ô chọn dropdown của modal Quick Note.
    - Không làm mờ: Số ngày đếm ngược, số liệu thống kê chung, nhãn nút hành động và cấu trúc layout.

---

## 4. DANH SÁCH USER STORIES & ACCEPTANCE CRITERIA ĐƠN TRỊ (GHERKIN)

Tất cả tiêu chí nghiệm thu dưới đây là **đơn trị tuyệt đối** (đúng 1 kết quả đầu ra xác định), khớp 100% với 4 quyết định PO và kiến trúc SA:

---

### US-01: Lời chào cá nhân hóa & Thông tin ngày hiện tại (Greeting & Date)

> **Là một** người dùng đã đăng nhập Memoha,  
> **Tôi muốn** nhìn thấy lời chào theo đúng khung giờ cùng tên hiển thị của tôi và ngày tháng tiếng Việt chuẩn xác,  
> **Để** tôi nắm được mốc thời gian hiện tại và có cảm giác an yên khi bước vào khu vườn ký ức của mình.

#### Acceptance Criteria

```gherkin
Scenario: AC-01.1 - Hiển thị lời chào buổi chiều khi người dùng có tên hợp lệ
  Given người dùng đã đăng nhập với tài khoản có trường name là "Hoàng"
  And đồng hồ trình duyệt hiện tại là 15:30 ngày Chủ Nhật, 01/11/2026
  When người dùng truy cập màn hình "/home"
  Then tiêu đề chính level 1 hiển thị chính xác chuỗi "Chào buổi chiều, Hoàng 🌿"
  And dòng thông tin ngày tháng hiển thị chính xác chuỗi "Chủ Nhật, 1 tháng 11, 2026"
  And dòng phụ đề hiển thị chính xác chuỗi "Một góc yên bình để gom góp điều nhỏ cho người bạn thương."

Scenario: AC-01.2 - Fallback lời chào chuẩn xác khi người dùng chưa có tên
  Given người dùng đăng nhập bằng tài khoản có trường name là chuỗi rỗng "" hoặc null
  And đồng hồ trình duyệt hiện tại là 08:15 sáng ngày Thứ Hai, 02/11/2026
  When người dùng truy cập màn hình "/home"
  Then tiêu đề chính level 1 hiển thị chính xác chuỗi "Chào buổi sáng, bạn 🌿"
  And không xuất hiện chữ "null", "undefined" hay khoảng trắng kép

Scenario: AC-01.3 - Cập nhật lời chào chính xác theo các khung giờ trong ngày
  Given người dùng có tên là "An"
  When đồng hồ trình duyệt lần lượt ở các mốc thời gian:
    | Thời gian | Kết quả tiêu đề hiển thị         |
    | 07:00     | "Chào buổi sáng, An 🌿"         |
    | 12:30     | "Chào buổi trưa, An 🌿"          |
    | 16:45     | "Chào buổi chiều, An 🌿"        |
    | 20:00     | "Chào buổi tối, An 🌿"          |
  Then tiêu đề hiển thị đúng chính xác chuỗi tương ứng cho từng mốc giờ

Scenario: AC-01.4 - Làm mờ tên người dùng khi Privacy Shield kích hoạt
  Given người dùng có tên là "Hoàng"
  And Privacy Shield đang ở trạng thái BẬT (cookie memoha.quick-blur=1)
  When người dùng xem khối Lời chào trên "/home"
  Then phần văn bản "Hoàng" nằm trong thẻ span có class "sensitive-content memoha-sensitive" và bị làm mờ bằng CSS blur
  And phần văn bản "Chào buổi chiều," và biểu tượng "🌿" không có class làm mờ và hiển thị rõ ràng
```

---

### US-02: Lưới thẻ sự kiện sắp tới & Hành vi CTA chuẩn hóa (Event Cards & Validated CTAs)

> **Là một** người dùng có nhiều mối quan hệ quan trọng,  
> **Tôi muốn** theo dõi danh sách các sự kiện sắp diễn ra kèm đếm ngược ngày lịch Việt Nam, trạng thái quà chính xác và các nút điều hướng hợp lệ cho cả sự kiện 1 người và nhiều người,  
> **Để** tôi chủ động chuẩn bị quà cáp và lịch hẹn gặp mặt mà không gặp lỗi trang hay dữ liệu sai lệch.

#### Acceptance Criteria

```gherkin
Scenario: AC-02.1 - Tính đếm ngược chuẩn theo ngày lịch Việt Nam và hiển thị sự kiện
  Given ngày lịch hiện tại tại Việt Nam (Asia/Ho_Chi_Minh) là 01/11/2026
  And người dùng có 3 sự kiện kích hoạt với occurrenceDate:
    | Tiêu đề                      | Người tham gia | occurrenceDate |
    | Sinh nhật Mẹ                 | Mẹ Lan         | 2026-11-03     |
    | Cà phê cùng Linh             | Linh           | 2026-11-14     |
    | Ngày Nhà giáo — thăm cô Hạnh | Cô Hạnh        | 2026-11-20     |
  When người dùng xem mục "Sắp tới" trên "/home"
  Then danh sách hiển thị đúng 3 thẻ sự kiện theo thứ tự 03/11/2026, 14/11/2026, 20/11/2026
  And thẻ đầu tiên hiển thị:
    - Avatar viết tắt: "ML"
    - Huy hiệu đếm ngược: "còn 2 ngày" (tính theo đúng ngày lịch: 03 - 01 = 2)
    - Dòng ngày: "03/11/2026"
    - Tiêu đề: "Sinh nhật Mẹ"
    - Tên người tham gia: "Mẹ Lan"

Scenario: AC-02.2 - Hiển thị 5 trạng thái quà chính xác không nói quá
  Given người dùng có các sự kiện với trạng thái quà liên kết:
    | Event ID | Tiêu đề          | Món quà liên kết (status) | Kết quả huy hiệu quà hiển thị |
    | evt-01   | Sinh nhật Mẹ     | 1 quà status = 'GIVEN'    | "Đã tặng quà"                 |
    | evt-02   | Thăm Thầy Cũ     | 1 quà status = 'READY'    | "Quà đã sẵn sàng"             |
    | evt-03   | Đám cưới bạn     | 1 quà status = 'ORDERED'  | "Đã đặt quà"                  |
    | evt-04   | Kỷ niệm ngày cưới| 1 quà status = 'IDEA'     | "Có ý tưởng quà"              |
    | evt-05   | Cà phê cuối tuần | Không có quà liên kết     | "Chưa liên kết quà"           |
  When người dùng xem các thẻ sự kiện trên "/home"
  Then mỗi thẻ sự kiện hiển thị chính xác huy hiệu tương ứng trong bảng trên

Scenario: AC-02.3 - Điều hướng nút "Xem tất cả sự kiện →"
  Given người dùng đang ở khối "Sắp tới" trên "/home"
  When người dùng nhấp vào nút hoặc link "Xem tất cả sự kiện →"
  Then hệ thống điều hướng trình duyệt đến đúng URL "/events"

Scenario: AC-02.4 - Nút "Lên lịch hẹn" với sự kiện 1 người tham gia [DECISION-01 ĐÃ CHỐT]
  Given thẻ sự kiện "Sinh nhật Mẹ" có đúng 1 người tham gia là "Mẹ Lan" (relativeId: "rel-001")
  When người dùng nhấp vào nút "Lên lịch hẹn" trên thẻ sự kiện
  Then hệ thống điều hướng trình duyệt đến đúng URL "/events/new?participantId=rel-001"
  And trang tạo sự kiện hiển thị với ô người tham gia được chọn sẵn là "Mẹ Lan"
  And trường loại sự kiện (type) giữ nguyên trạng thái mặc định của form, không bị ép thành "MEETING"

Scenario: AC-02.5 - Nút "Ghi chú quà" với sự kiện 1 người tham gia [DECISION-02 ĐÃ CHỐT]
  Given thẻ sự kiện "Sinh nhật Mẹ" có eventId là "evt-001" và đúng 1 người tham gia là "rel-001"
  When người dùng nhấp vào nút "Ghi chú quà" trên thẻ sự kiện
  Then hệ thống điều hướng trình duyệt đến đúng URL "/gifts?eventId=evt-001&relativeId=rel-001"
  And trang Quà tặng mở ra và kích hoạt form thêm quà với eventId "evt-001" và relativeId "rel-001" được gán sẵn
  And hệ thống TUYỆT ĐỐI KHÔNG điều hướng đến route không tồn tại "/gifts/new"

Scenario: AC-02.6 - Xử lý CTA khi sự kiện có nhiều người tham gia [DECISION-04 ĐÃ CHỐT]
  Given sự kiện "Tết cùng gia đình" (eventId: "evt-tet") có 3 người tham gia: "Ba" (rel-ba), "Mẹ" (rel-me), "Em" (rel-em)
  When người dùng xem thẻ sự kiện "Tết cùng gia đình" trên "/home"
  Then Avatar hiển thị chữ viết tắt của Ba kèm badge "+2"
  And dòng người tham gia hiển thị "Ba và 2 người khác"
  When người dùng nhấn nút "Lên lịch hẹn" trên thẻ này
  Then hệ thống điều hướng đến URL "/events/new" (KHÔNG có query parameter participantId)
  And form tạo sự kiện hiển thị ở trạng thái chưa chọn người, cho phép người dùng tự chọn người liên quan
  When người dùng quay lại và nhấn nút "Ghi chú quà" trên thẻ này
  Then hệ thống điều hướng đến URL "/gifts?eventId=evt-tet" (KHÔNG có query parameter relativeId)
  And form quà trên trang "/gifts" hiển thị danh sách người nhận gồm đúng 3 lựa chọn (Ba, Mẹ, Em) ở trạng thái chưa chọn mặc định ai, yêu cầu người dùng tự chọn người nhận quà

Scenario: AC-02.7 - Trạng thái Đang tải dữ liệu sự kiện (Loading State)
  Given request gọi đến endpoint "/api/events" đang ở trạng thái pending
  When người dùng mở trang "/home"
  Then vùng danh sách sự kiện hiển thị 3 khung thẻ rỗng placeholder (Skeleton) có hiệu ứng chuyển động animate-pulse
  And không hiển thị bất kỳ văn bản thông báo lỗi nào

Scenario: AC-02.8 - Trạng thái Chưa có sự kiện nào (Empty State)
  Given người dùng không có bất kỳ sự kiện nào đang kích hoạt (danh sách rỗng)
  When người dùng mở trang "/home"
  Then hiển thị văn bản thông báo: "Chưa có sự kiện nào sắp tới trong khu vườn của bạn."
  And hiển thị một nút duy nhất mang nhãn "+ Thêm sự kiện đầu tiên"
  When nhấp vào nút này, trình duyệt điều hướng đến URL "/events/new"

Scenario: AC-02.9 - Trạng thái Lỗi tải sự kiện (Error State)
  Given endpoint "/api/events" phản hồi mã lỗi HTTP 500
  When người dùng mở trang "/home"
  Then vùng sự kiện hiển thị thông báo: "Không thể tải danh sách sự kiện. Vui lòng thử lại."
  And hiển thị nút bấm "Thử lại"
  When người dùng nhấn nút "Thử lại", hệ thống thực hiện lại request gọi "/api/events"
```

---

### US-03: Lịch tháng trực quan (Mini Monthly Calendar Widget)

> **Là một** người dùng,  
> **Tôi muốn** có widget lịch tháng thu nhỏ đặt ở cột phụ bên phải màn hình hiển thị trực quan các ngày có sự kiện,  
> **Để** tôi nắm được toàn cảnh lịch trình trong tháng mà không cần chuyển trang.

#### Acceptance Criteria

```gherkin
Scenario: AC-03.1 - Hiển thị cấu trúc lịch tháng hiện tại chính xác
  Given ngày hiện tại của hệ thống là ngày 01/11/2026 (Asia/Ho_Chi_Minh)
  When widget Lịch tháng hiển thị trên "/home"
  Then tiêu đề lịch hiển thị chính xác chuỗi "Tháng 11, 2026"
  And hàng tiêu đề thứ gồm đúng 7 cột theo thứ tự: "T2", "T3", "T4", "T5", "T6", "T7", "CN"
  And ngày 01/11/2026 nằm đúng ở cột "CN" (Chủ nhật)
  And lưới ngày hiển thị đủ các ngày từ 1 đến 30
  And ô ngày 1 được đánh dấu đường viền active biểu thị "Hôm nay"

Scenario: AC-03.2 - Đánh dấu các ngày có sự kiện trong tháng
  Given người dùng có 2 sự kiện diễn ra vào ngày 03/11/2026 và 20/11/2026
  When xem lịch tháng 11/2026
  Then ô ngày 3 và ô ngày 20 xuất hiện một dấu chấm tròn màu nhận diện bên dưới số ngày
  And các ô ngày còn lại không có dấu chấm tròn

Scenario: AC-03.3 - Điều hướng chuyển tháng trước và tháng sau
  Given widget đang hiển thị "Tháng 11, 2026"
  When người dùng nhấn nút "Tháng sau" (nút icon ChevronRight)
  Then tiêu đề lịch cập nhật thành "Tháng 12, 2026"
  And lưới ngày hiển thị các ngày từ 1 đến 31 của tháng 12/2026
  When người dùng nhấn nút "Tháng trước" (nút icon ChevronLeft)
  Then tiêu đề lịch quay trở lại "Tháng 11, 2026"

Scenario: AC-03.4 - Nhấp chọn ngày trên lịch để lọc sự kiện đơn trị
  Given ngày 03/11/2026 có sự kiện "Sinh nhật Mẹ"
  And ngày 20/11/2026 có sự kiện "Ngày Nhà giáo"
  When người dùng nhấp chuột vào ô ngày 3 trên bảng lịch
  Then ô ngày 3 chuyển sang trạng thái được chọn (background màu hạt phỉ/terracotta)
  And danh sách thẻ sự kiện ở cột chính bên trái chỉ hiển thị duy nhất thẻ "Sinh nhật Mẹ"
  When người dùng nhấp lại vào ô ngày 3 một lần nữa
  Then ô ngày 3 trở về trạng thái bình thường và danh sách sự kiện hiển thị lại toàn bộ sự kiện sắp tới

Scenario: AC-03.5 - Nhấp vào ngày không có sự kiện
  Given ngày 05/11/2026 không có bất kỳ sự kiện nào
  When người dùng nhấp vào ô ngày 5 trên bảng lịch
  Then ô ngày 5 chuyển sang trạng thái được chọn
  And danh sách sự kiện hiển thị thông báo: "Không có sự kiện nào trong ngày 05/11/2026."
```

---

### US-04: Gợi ý kết nối người thân & CTA "Ghi nhanh" [DECISION-03 ĐÃ CHỐT]

> **Là một** người muốn gìn giữ các mối quan hệ bạn bè thân thiết,  
> **Tôi muốn** nhận được danh sách những người bạn thân đã lâu chưa liên lạc theo đúng tiêu chuẩn > 30 ngày và nút "Ghi nhanh",  
> **Để** tôi mở modal ghi chép lại tương tác ngoài đời thực một cách thuận tiện.

#### Acceptance Criteria

```gherkin
Scenario: AC-04.1 - Hiển thị danh sách gợi ý kết nối chuẩn xác theo quy tắc > 30 ngày
  Given ngày hiện tại là 01/11/2026
  And người dùng có các người thân:
    - Minh Anh: thuộc nhóm có systemCode = 'CLOSE_FRIEND' (tên "Bạn thân"), liên lạc lần cuối ngày 20/09/2026 (cách 42 ngày)
    - Tuấn: thuộc nhóm có systemCode = 'CLOSE_FRIEND' (tên "Bạn thân"), liên lạc lần cuối ngày 26/08/2026 (cách 67 ngày)
    - Bà Ngoại: thuộc nhóm có systemCode = 'FAMILY' (tên "Gia đình"), liên lạc lần cuối ngày 11/10/2026 (cách 21 ngày)
    - Hoàng Nam: thuộc nhóm có systemCode = 'CLOSE_FRIEND' (tên "Bạn thân"), liên lạc lần cuối ngày 15/10/2026 (cách 17 ngày)
  When người dùng xem mục "Gợi ý kết nối" trên "/home"
  Then danh sách chỉ hiển thị đúng 2 người là "Tuấn" và "Minh Anh"
  And tuyệt đối KHÔNG hiển thị "Bà Ngoại" (vì khác nhóm quan hệ và 21 ngày <= 30 ngày)
  And tuyệt đối KHÔNG hiển thị "Hoàng Nam" (vì 17 ngày <= 30 ngày)
  And thứ tự hiển thị: "Tuấn" (67 ngày) đứng trước "Minh Anh" (42 ngày)

Scenario: AC-04.2 - Hiển thị avatar và câu gợi ý hành động xác định kèm nút "Ghi nhanh"
  Given người thân "Tuấn" có thời gian chưa liên lạc là 67 ngày (> 60 ngày)
  And người thân "Minh Anh" có thời gian chưa liên lạc là 42 ngày (từ 31 đến 60 ngày)
  When xem chi tiết từng dòng gợi ý
  Then dòng của Tuấn hiển thị: Avatar "T", văn bản "Tuấn · 67 ngày", gợi ý "Gọi điện hỏi thăm", nút mang nhãn "Ghi nhanh"
  And dòng của Minh Anh hiển thị: Avatar "MA", văn bản "Minh Anh · 42 ngày", gợi ý "Hẹn cà phê trò chuyện", nút mang nhãn "Ghi nhanh"

Scenario: AC-04.3 - Nhấp nút "Ghi nhanh" mở Quick Note đơn trị [DECISION-03 ĐÃ CHỐT]
  Given mục gợi ý hiển thị người thân "Minh Anh" (relativeId: "rel-ma-1")
  When người dùng nhấn nút "Ghi nhanh" bên cạnh tên Minh Anh
  Then modal Quick Note lập tức hiển thị trên màn hình
  And ô chọn người thân hiển thị sẵn giá trị "Minh Anh"
  And nút radio hình thức tương tác chọn sẵn là "Gửi tin nhắn"
  And con trỏ tự động focus vào ô nhập văn bản ghi chú
  And hệ thống KHÔNG gửi bất kỳ tin nhắn tự động nào ra bên ngoài

Scenario: AC-04.4 - Trạng thái khi tất cả người thân đều được kết nối đều đặn (Empty State)
  Given người dùng không có người bạn thân nào có thời gian chưa liên lạc vượt quá 30 ngày
  When người dùng xem mục "Gợi ý kết nối"
  Then danh sách hiển thị thông báo: "Tuyệt vời! Bạn đang duy trì kết nối rất tốt với những người bạn thương."
  And không hiển thị bất kỳ dòng người thân hay nút hành động nào

Scenario: AC-04.5 - Bảo vệ tên người thân khi Privacy Shield BẬT
  Given Privacy Shield đang BẬT
  When xem mục "Gợi ý kết nối"
  Then các chuỗi văn bản "Minh Anh", "Tuấn" và ký tự avatar "MA", "T" đều có class "sensitive-content memoha-sensitive" và bị làm mờ
  And phần văn bản "· 42 ngày" và "Ghi nhanh" vẫn hiển thị sắc nét bình thường
```

---

### US-05: Lời nhắc ngữ cảnh thông minh ("Nhắc nhẹ")

> **Là một** người dùng,  
> **Tôi muốn** nhìn thấy một khung nhắc việc tinh tế ở chân cột phụ nhắc nhở về sự kiện quan trọng kế tiếp dựa trên liên kết quà chính xác,  
> **Để** tôi được nhắc nhở nhẹ nhàng mà không có cảm giác bị hối thúc.

#### Acceptance Criteria

```gherkin
Scenario: AC-05.1 - Lời nhắc khi sự kiện kế tiếp còn <= 14 ngày và đã có quà sẵn sàng/đã đặt
  Given ngày hiện tại là 01/11/2026
  And sự kiện gần nhất là "Sinh nhật Mẹ" (eventId: "evt-01") diễn ra vào ngày 03/11/2026 (còn 2 ngày)
  And sự kiện "evt-01" đã có món quà liên kết chính xác mang trạng thái 'ORDERED'
  When người dùng xem khung "Nhắc nhẹ" trên "/home"
  Then nội dung khung hiển thị chính xác chuỗi:
    "Nhắc nhẹ: Sinh nhật Mẹ còn 2 ngày nữa — bạn đã đặt quà rồi, đừng quên gửi lời chúc nhé."

Scenario: AC-05.2 - Lời nhắc khi sự kiện kế tiếp còn <= 14 ngày và chưa liên kết quà
  Given ngày hiện tại là 01/11/2026
  And sự kiện gần nhất là "Ngày Nhà giáo — thăm cô Hạnh" (eventId: "evt-02") diễn ra vào ngày 06/11/2026 (còn 5 ngày)
  And sự kiện "evt-02" chưa có bất kỳ món quà nào liên kết trực tiếp
  When người dùng xem khung "Nhắc nhẹ" trên "/home"
  Then nội dung khung hiển thị chính xác chuỗi:
    "Nhắc nhẹ: Ngày Nhà giáo — thăm cô Hạnh còn 5 ngày nữa — sự kiện chưa được liên kết quà tặng."
  And chuỗi "liên kết quà tặng" là liên kết dẫn thẳng đến URL "/gifts?eventId=evt-02"

Scenario: AC-05.3 - Lời nhắc khi không có sự kiện nào trong 14 ngày tới
  Given người dùng không có bất kỳ sự kiện nào diễn ra trong khoảng từ 0 đến 14 ngày tới
  When người dùng xem khung "Nhắc nhẹ" trên "/home"
  Then nội dung khung hiển thị chính xác câu truyền cảm hứng:
    "Khu vườn của bạn đang yên bình. Hãy dành chút thời gian thăm hỏi những người bạn thương."
```

---

### US-06: Thẻ thống kê tổng quan trung thực (Honest Dashboard Stats)

> **Là một** người dùng muốn biết tiến trình vun đắp các mối quan hệ của mình,  
> **Tôi muốn** nhìn thấy 3 ô thống kê phản ánh số lượng thực tế: Người thương, Kỷ ức đã lưu, Món quà đã trao,  
> **Để** tôi có được bức tranh chân thực, không bị lừa dối bởi các số liệu ảo.

#### Acceptance Criteria

```gherkin
Scenario: AC-06.1 - Hiển thị số liệu thực tế đầy đủ từ API và liên kết điều hướng
  Given tài khoản người dùng có:
    - 5 người thân trong danh sách
    - Endpoint GET "/api/timeline/count" trả về {"count": 18}
    - 3 món quà có trạng thái 'GIVEN' trong "/api/gifts"
  When người dùng xem khối 3 thẻ thống kê trên "/home"
  Then thẻ thứ nhất hiển thị số "5", nhãn "Người thương", nhấp vào dẫn đến "/relationships"
  And thẻ thứ hai hiển thị số "18", nhãn "Kỷ ức đã lưu", nhấp vào dẫn đến "/timeline"
  And thẻ thứ ba hiển thị số "3", nhãn "Món quà đã trao", nhấp vào dẫn đến "/gifts"

Scenario: AC-06.2 - Hiển thị trung thực số 0 khi người dùng mới chưa có dữ liệu
  Given người dùng mới đăng ký có:
    - 0 người thân
    - Endpoint GET "/api/timeline/count" trả về {"count": 0}
    - 0 món quà
  When người dùng xem khối thống kê trên "/home"
  Then thẻ Người thương hiển thị số "0"
  And thẻ Kỷ ức đã lưu hiển thị số "0" (CẤM hiển thị số cứng 128)
  And thẻ Món quà đã trao hiển thị số "0" (CẤM hiển thị số fallback 24)

Scenario: AC-06.3 - Trạng thái đang tải số liệu thống kê độc lập (Loading State)
  Given dữ liệu timeline count đang được tải từ server
  When khối thống kê render
  Then thẻ Kỷ ức hiển thị ô chữ nhật Skeleton mờ nhẹ thay cho con số
  And không hiển thị nhấp nháy từ số 0 nhảy sang số thật
```

---

### US-07: Ghi chú nhanh (Quick Note FAB & Modal)

> **Là một** người dùng muốn ghi lại ngay điều người thân vừa chia sẻ,  
> **Tôi muốn** có nút nổi "Ghi nhanh" và cửa sổ nhập liệu nhanh trong 15 giây,  
> **Để** tôi lưu lại chi tiết nhỏ mà không cần chuyển sang màn hình khác.

#### Acceptance Criteria

```gherkin
Scenario: AC-07.1 - Mở modal Ghi nhanh từ nút nổi (FAB)
  Given người dùng đang ở trang "/home"
  When người dùng nhấn nút nổi có icon cây bút/chiếc lông vũ ở góc phải dưới màn hình
  Then modal "Ghi nhanh trong 15 giây" xuất hiện ở giữa màn hình
  And một lớp nền mờ (backdrop) màu đen mờ 20% che phủ toàn bộ trang

Scenario: AC-07.2 - Điền và gửi form ghi nhanh thành công
  Given modal Ghi nhanh đang mở
  And người dùng chọn người thân là "Minh Anh"
  And chọn hình thức là "Cà phê"
  And nhập vào ô ghi chú: "Minh Anh kể sắp chuyển sang công ty mới ở Cầu Giấy."
  When người dùng nhấn nút "Lưu lại"
  Then nút "Lưu lại" chuyển sang trạng thái disabled và hiển thị "Đang lưu..."
  And hệ thống gửi request HTTP POST đến "/api/interactions" với body:
    """
    {
      "relativeId": "rel-ma-1",
      "type": "Cà phê",
      "note": "Minh Anh kể sắp chuyển sang công ty mới ở Cầu Giấy."
    }
    """
  And khi server phản hồi thành công mã HTTP 200 hoặc 201:
    - Modal tự động đóng lại
    - Một Toast thông báo xuất hiện ở góc trên bên phải với nội dung "Đã lưu kỷ niệm vào dòng thời gian ✨" trong 3.5 giây
    - Số đếm trên thẻ "Kỷ ức đã lưu" tự động tăng thêm 1 đơn vị
    - Người thân Minh Anh được cập nhật mốc lastContactAt và bị loại khỏi danh sách "Gợi ý kết nối" nếu trước đó có trong danh sách

Scenario: AC-07.3 - Chặn gửi form khi chưa nhập đủ dữ liệu
  Given modal Ghi nhanh đang mở
  When người dùng chưa chọn người thân HOẶC ô nội dung ghi chú bị để trống
  And người dùng nhấn nút "Lưu lại"
  Then form không được gửi đi
  And ô bị thiếu hiển thị viền đỏ và thông báo lỗi tương ứng

Scenario: AC-07.4 - Đóng modal bằng phím ESC hoặc nhấp nút Đóng
  Given modal Ghi nhanh đang mở
  When người dùng nhấn phím ESC trên bàn phím HOẶC nhấn nút icon X ở góc trên modal
  Then modal đóng lại lập tức
  And tiêu điểm (focus) bàn phím quay trở lại nút nổi mở modal
```

---

### US-08: Tương tác toàn diện với Privacy Shield

> **Là một** người dùng quan tâm đến sự riêng tư khi sử dụng máy tính ở nơi đông người,  
> **Tôi muốn** bật tính năng Privacy Shield để làm mờ toàn bộ thông tin định danh cá nhân trên Dashboard,  
> **Để** người khác ngồi cạnh không đọc trộm được thông tin gia đình tôi.

#### Acceptance Criteria

```gherkin
Scenario: AC-08.1 - Bật Privacy Shield làm mờ toàn bộ danh tính trên Dashboard
  Given người dùng đang ở trang "/home" và Privacy Shield đang TẮT
  When người dùng nhấn nút "Privacy Shield" trên thanh Header
  Then nút chuyển sang trạng thái active (icon EyeOff, viền màu primary, có chấm tròn animate-pulse)
  And cookie "memoha.quick-blur=1" được ghi vào trình duyệt
  And thuộc tính "data-privacy-shield" của thẻ container chuyển thành "true"
  And toàn bộ các phần tử sau đây bị làm mờ đồng thời:
    - Tên người dùng trong tiêu đề Lời chào
    - Ký tự avatar và tên người thân trên tất cả thẻ sự kiện
    - Tên người thân trong danh sách Gợi ý kết nối
    - Tên người thân trong Lời nhắc ngữ cảnh
    - Tên người thân trong menu chọn người của Quick Note

Scenario: AC-08.2 - Tắt Privacy Shield khôi phục hiển thị rõ nét
  Given Privacy Shield đang BẬT
  When người dùng nhấn nút "Privacy Shield" một lần nữa
  Then nút trở về trạng thái bình thường (icon Eye)
  And cookie "memoha.quick-blur=0" được cập nhật
  And thuộc tính "data-privacy-shield" chuyển thành "false"
  And toàn bộ các vùng làm mờ trở lại độ sắc nét ban đầu ngay lập tức
```

---

### US-09: Tính thích ứng Responsive & Tiêu chuẩn Truy cập (a11y)

> **Là một** người dùng truy cập Memoha từ cả máy tính để bàn lẫn điện thoại di động,  
> **Tôi muốn** giao diện tự động co giãn theo độ rộng màn hình và thao tác mượt mà qua bàn phím,  
> **Để** trải nghiệm sử dụng luôn thuận tiện trên mọi thiết bị.

#### Acceptance Criteria

```gherkin
Scenario: AC-09.1 - Bố cục 2 cột trên Desktop (Viewport >= 1024px)
  Given độ rộng màn hình là 1185px (theo mẫu Lovable)
  When trang "/home" hiển thị
  Then thanh Sidebar hiển thị cố định ở cạnh trái (chiều rộng 256px)
  And vùng nội dung chính chia thành 2 cột:
    - Cột chính (chiếm khoảng 65%): Lời chào, Danh sách sự kiện sắp tới, Khối 3 thẻ thống kê
    - Cột phụ (chiếm khoảng 35%): Widget Lịch tháng, Gợi ý kết nối, Khung Nhắc nhẹ
  And thanh Dock điều hướng mobile ở đáy màn hình bị ẩn hoàn toàn

Scenario: AC-09.2 - Bố cục 1 cột xếp chồng trên Mobile (Viewport <= 768px)
  Given độ rộng màn hình là 375px (iPhone viewport theo mẫu khảo sát)
  When trang "/home" hiển thị
  Then thanh Sidebar desktop biến mất
  And thanh Dock điều hướng nổi xuất hiện cố định ở đáy màn hình
  And toàn bộ các khối nội dung xếp dọc thành 1 cột theo đúng thứ tự:
    1. Lời chào và ngày tháng
    2. Khung Nhắc nhẹ
    3. Danh sách thẻ sự kiện sắp tới
    4. Khối 3 thẻ thống kê
    5. Gợi ý kết nối
    6. Widget Lịch tháng
  And nút nổi "Ghi nhanh" được đặt ở góc phải dưới, cách đáy màn hình 88px (nằm trên thanh Dock) để không bị che khuất

Scenario: AC-09.3 - Thao tác hoàn toàn bằng bàn phím (Keyboard Accessibility)
  Given người dùng điều hướng trang bằng phím Tab
  When di chuyển qua các thành phần tương tác trên "/home"
  Then tất cả các nút bấm, thẻ thống kê, các ô ngày trên lịch và nút nổi FAB đều có viền outline focus hiển thị rõ ràng
  And phím Enter hoặc Space kích hoạt đúng hành động của phần tử đang được focus
```

---

## 5. MA TRẬN BÀN GIAO TIẾP THEO

- **Bàn giao cho UI/UX Designer (`@agent-designer`)**: Thiết kế giao diện theo đúng các AC đã khóa: nút "Lên lịch hẹn" dẫn `/events/new?participantId=...` (1 người) hoặc `/events/new` (nhiều người), nút "Ghi chú quà" dẫn `/gifts?eventId=...` (người dùng tự chọn người nhận), nút "Ghi nhanh" trong gợi ý kết nối, 5 huy hiệu trạng thái quà chính xác không nói quá.
- **Bàn giao cho SA (`@agent-sa`)**: Căn cứ `ARCH-HOME-REDESIGN.md` đã hoàn thiện để khóa type/contract, migration bổ sung `event_id` trong `UserGifts` và endpoint `GET /api/timeline/count`.
- **Bàn giao cho QA Tester (`@agent-tester`)**: Kiểm thử tự động Playwright đối soát 100% các kịch bản AC-01 đến AC-09.

---
*Tài liệu được cập nhật và kiểm soát bởi BA Memoha.*
