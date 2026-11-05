# TÀI LIỆU ĐẶC TẢ YÊU CẦU NGHIỆP VỤ (BUSINESS REQUIREMENTS SPECIFICATION)

## TÍNH NĂNG: QUẢN LÝ SỰ KIỆN / DỊP LỄ VÀ LIÊN KẾT QUÀ TẶNG (EVENTS & GIFTS MANAGEMENT)
- **Mã tài liệu**: `SPEC-EVENTS-GIFTS.md`
- **Ticket nguồn**: `EVT-05` / `EVT-05-BA` (`tasks/TASK-EVENTS-GIFTS-IMPLEMENT.md`)
- **Phiên bản**: v1.0
- **Ngày phát hành**: 02/11/2026
- **Tác giả**: BA Agent (@agent-ba)
- **Đối tượng bàn giao**: UI/UX Designer (@agent-designer), Solution Architect (@agent-sa), Developer (@agent-developer), QA Tester (@agent-tester)
- **Tài liệu & Căn cứ tham chiếu**:
  1. Ảnh mẫu giao diện chính thức từ Chủ dự án: `C:\Users\Admin\OpenBot\Shared\Transfers\d3f3f0de-92b5-49b6-ab08-7b02181267c4\image.png`
  2. Báo cáo kiểm định chất lượng: `tests/qa/REPORT-EVENTS-NAV-GIFTS.md` (Khắc phục 6 defect `EVT-D-01` đến `EVT-D-06`)
  3. Kịch bản kiểm thử tự động Playwright: `tests/qa/events-nav-gifts.spec.ts`
  4. Các tài liệu đặc tả liên quan: `SPEC-HOME-REDESIGN.md` (v1.5), `SPEC-RELATIONSHIP-GROUPS.md` (v1.4)
  5. Dự thảo kiến trúc & Hợp đồng dữ liệu: `docs/arch/ARCH-EVENTS-GIFTS.md`

---

## 1. TỔNG QUAN VÀ MỤC TIÊU NGHIỆP VỤ

### 1.1 Mục tiêu chính (Core Objectives)
1. **Chuẩn hóa màn hình Quản lý Sự kiện/Dịp lễ (`/events`)**: Thiết kế lại giao diện `/events` khớp hoàn toàn với ảnh mẫu do Chủ dự án cung cấp: tiêu đề "Sự kiện/dịp lễ", thanh tìm kiếm, bộ lọc loại dịp lễ, bộ lọc thời gian, số lượng đếm sự kiện, sắp xếp theo ngày diễn ra và trạng thái rỗng (empty state) trực quan.
2. **Liên kết Chặt chẽ Sự kiện ↔ Quà tặng (1-to-N)**:
   - Cho phép một sự kiện gắn nhiều món quà tặng; mỗi món quà chỉ thuộc tối đa một sự kiện tại một thời điểm.
   - Thể hiện rõ ràng danh sách món quà đã gắn kèm người nhận, dịp và trạng thái quà (Ý tưởng, Đã đặt, Sẵn sàng, Đã trao) trực tiếp trên từng thẻ sự kiện.
   - Sự kiện chưa có quà gắn kèm hiển thị rõ trạng thái "Chưa có quà" cùng nút kêu gọi hành động (CTA) "Ghi chú quà".
3. **Toàn vẹn Dữ liệu Quà tặng (Zero Data Loss)**:
   - Thao tác gỡ gắn quà khỏi sự kiện hoặc xóa một sự kiện chỉ hủy liên kết (`eventId = null`), tuyệt đối không xóa món quà trong kho quà của người nhận.
   - Ràng buộc chặt chẽ: Người nhận món quà gắn vào sự kiện bắt buộc phải là một trong những người tham gia của sự kiện đó.
   - Dữ liệu quà cũ chưa liên kết giữ nguyên `eventId = null`, tuyệt đối không tự động gán vào bất kỳ sự kiện nào.
4. **Đồng bộ Scope Điều hướng Home → Quà tặng (`/gifts?eventId=...`)**:
   - Khi truy cập `/gifts` với tham số `eventId`, danh sách quà tặng chỉ hiển thị những món quà ĐÃ GẮN với sự kiện đó.
   - So khớp định danh UUID không phân biệt chữ hoa/chữ thường (Case-insensitive GUID).
   - Form thêm quà chọn sẵn người nhận (prefill) nếu sự kiện chỉ có 1 người tham gia; nếu nhiều người tham gia thì hiển thị danh sách người tham gia ở trạng thái chưa chọn ai để người dùng tự chọn (tuân thủ `DECISION-04`).
5. **Tích hợp Điều hướng Toàn diện & Bảo vệ Riêng tư**:
   - Thêm tab "Sự kiện/dịp lễ" vào thanh điều hướng Sidebar Desktop và thanh Dock Mobile (375px) mà vẫn đảm bảo người dùng truy cập được mục "Cài đặt".
   - Bổ sung lối vào sự kiện hai chiều trên màn hình Người Thương (`/relationships`).
   - Tích hợp Chế độ Bảo vệ Riêng tư (Privacy Shield) làm mờ thông tin nhạy cảm và bảo đảm phân lập dữ liệu tuyệt đối giữa các tài khoản (Tenant Isolation).

---

### 1.2 Các quyết định nghiệp vụ cần Chủ dự án (PO) xem xét / chốt (Product Decisions)

Để đảm bảo không tự ý làm nở phạm vi dự án (scope creep) theo đúng chỉ đạo của Chủ dự án, BA xác lập 3 quyết định dưới đây kèm theo **Phương án tối thiểu đề xuất (Baseline)** sẵn sàng triển khai ngay:

| Mã quyết định | Nội dung câu hỏi | Phương án tối thiểu đề xuất (Baseline - Khuyến nghị) | Phương án mở rộng (Cần PO phê duyệt thêm scope) | Trạng thái |
|---|---|---|---|---|
| **EVT-DECISION-01** | Phạm vi hành vi của nút `🏷️ Loại dịp lễ` trên thanh tiêu đề | **Modal danh mục tĩnh (Read-only Modal)**: Nhấp nút mở modal hiển thị danh sách và mô tả 5 loại dịp lễ mặc định hiện có trong hệ thống (`Sinh nhật`, `Kỷ niệm`, `Cuộc hẹn`, `Ngày lễ`, `Khác`). Không phát triển tính năng CRUD loại dịp trong sprint này để tránh nở scope. | Phát triển tính năng CRUD tùy biến loại dịp lễ (tương tự như Quản lý Nhóm quan hệ). Đòi hỏi tạo bảng mới `EventTypes` và sửa đổi migration CSDL. | `[PENDING PO REVIEW]` (Mặc định áp dụng Baseline) |
| **EVT-DECISION-02** | Ý nghĩa nghiệp vụ của ô điều khiển thứ hai `------------- ----` trên thanh lọc | **Bộ lọc Mốc thời gian (Time Horizon Filter)**: Là dropdown lọc sự kiện theo thời gian diễn ra: `Tất cả thời gian` (Mặc định), `Sắp tới (30 ngày)`, `Trong tháng này`. Phù hợp nhất với ngữ cảnh nhắc nhở ngày đặc biệt. | Bộ lọc theo trạng thái hoàn thành: `Chưa diễn ra` vs `Đã diễn ra`. | `[PENDING PO REVIEW]` (Mặc định áp dụng Baseline) |
| **EVT-DECISION-03** | Thao tác Bỏ gắn quà (Unlink Gift) trực tiếp trên thẻ sự kiện | **Hỗ trợ nút Bỏ gắn trực tiếp**: Cho phép người dùng nhấp biểu tượng gỡ quà (`Gỡ gắn` / `Unlink`) ngay tại thẻ sự kiện trên `/events` để chuyển quà về `eventId = null` mà không cần rời màn hình. | Chỉ xem quà trên `/events`, muốn gỡ gắn quà phải nhấp vào quà để chuyển sang màn `/gifts` thực hiện. | `[PENDING PO REVIEW]` (Mặc định áp dụng Baseline) |

---

## 2. BẢNG ĐỐI CHIẾU MẪU THIẾT KẾ (`image.png`) VS HỆ THỐNG THỰC TẾ MEMOHA

| Thành phần | Mẫu thiết kế (`image.png`) | Hiện trạng hệ thống Memoha | Xử lý nghiệp vụ chuẩn hóa (EVT-05) |
|---|---|---|---|
| **Eyebrow & Tiêu đề chính** | Dòng chữ nhỏ "NHỮNG NGÀY ĐẶC BIỆT", tiêu đề lớn "Sự kiện/dịp lễ" | Tiêu đề hiện tại: "Dịp quan trọng & Sự kiện", mô tả văn xuôi dài | Đổi tiêu đề thành "Sự kiện/dịp lễ" kèm dòng eyebrow "NHỮNG NGÀY ĐẶC BIỆT", rút gọn mô tả theo phong cách tối giản. |
| **Nút hành động Header** | 2 nút: `🏷️ Loại dịp lễ` (nút phụ bo tròn) và `+ Thêm sự kiện` (nút chính màu xanh) | Chỉ có link văn bản `← Trang chủ` và `Tạo sự kiện mới` | Bố trí 2 nút chuẩn UI: `🏷️ Loại dịp lễ` (mở modal loại dịp) và `+ Thêm sự kiện` (dẫn tới `/events/new`). |
| **Thanh Tìm kiếm & Lọc** | Ô tìm kiếm `🔍 Tìm sự kiện, người thương...`, dropdown `Tất cả loại dịp lễ ˅`, ô lọc thứ hai `------------- ----` | Trang `/events` hiện tại KHÔNG CÓ thanh tìm kiếm và bộ lọc nào | Triển khai thanh công cụ tìm kiếm và 2 dropdown lọc dữ liệu thời gian thực không cần tải lại trang. |
| **Bộ đếm & Sắp xếp** | `Tất cả sự kiện [ 0 ]` (badge số lượng) căn trái; `Ngày diễn ra ↑` căn phải | Hiện tại chỉ render danh sách dạng `<ul>` thô, không có bộ đếm và sắp xếp | Hiển thị badge số lượng sự kiện khớp sau lọc và nút chuyển đổi chiều sắp xếp ngày diễn ra (`↑` tăng dần / `↓` giảm dần). |
| **Empty State (Chưa có sự kiện)** | Icon lịch có lưới chấm, tiêu đề "Chưa có sự kiện nào", nút `+ Thêm sự kiện` bo tròn màu xanh | Chỉ có tiêu đề h2 "Chưa có sự kiện nào" và link chữ thô "Tạo sự kiện đầu tiên" | Thiết kế Empty State đồ họa chuẩn ảnh: Icon Calendar, thông điệp ấm áp và nút bấm `+ Thêm sự kiện` bo tròn. |
| **Hiển thị Quà tặng trên Sự kiện** | Thẻ sự kiện thể hiện thông tin các món quà gắn vào dịp (mục tiêu nghiệp vụ PO giao) | Thẻ sự kiện (`events/page.tsx`) hoàn toàn KHÔNG CÓ khối quà tặng (`EVT-D-03`) | Bổ sung khối "Quà tặng dịp này": hiển thị tên quà, người nhận, dịp, trạng thái quà; nếu rỗng hiện "Chưa có quà" + nút "Ghi chú quà". |
| **Sidebar Desktop** | Sidebar Memoha: 1. Góc Bình Yên, 2. Người Thương, 3. Sự kiện/dịp lễ, 4. Ký Ức, 5. Quà Tặng, 6. Cài đặt | Thiếu mục "Sự kiện/dịp lễ" trong `userNavItems` (`EVT-D-02`) | Thêm mục "Sự kiện/dịp lễ" (trỏ `/events`, icon Calendar) vào vị trí thứ 3 trong Sidebar. |
| **Mobile Dock (375px)** | Phải có lối vào Sự kiện và không được làm mất Cài đặt | Dock chỉ lấy 4 mục đầu (`slice(0, 4)`), hoàn toàn mất "Cài đặt" (`EVT-D-04`) | Mở rộng Dock hiển thị đầy đủ hoặc menu phụ đảm bảo tới được cả Sự kiện và Cài đặt trên mobile. |
| **Màn Người Thương (`/relationships`)** | Cần có lối tới sự kiện của người thân đang chọn | Không có bất kỳ liên kết `/events` nào trên trang Người Thương (`EVT-D-05`) | Thêm nút/link "Sự kiện sắp tới" hoặc "Lên lịch hẹn" dẫn tới sự kiện có người thân đó tham gia. |
| **Lưu trữ CSDL Quà ↔ Sự kiện** | Một quà gắn với một sự kiện cụ thể | Bảng `dbo.UserGifts` KHÔNG CÓ cột `event_id`, API từ chối `eventId` (`EVT-D-01`) | Bổ sung cột `event_id UNIQUEIDENTIFIER NULL FK` vào `UserGifts` và cập nhật API `POST/GET /api/gifts`. |

---

## 3. CÁC QUY TẮC NGHIỆP VỤ BẮT BUỘC (BUSINESS RULES)

### 3.1 Quy tắc Sở hữu & Phân lập Dữ liệu (Multi-Tenant Isolation)
- **BR-EVT-01 (Bảo mật & Phân lập Tenant)**:
  - Mọi sự kiện (`SchedulesEvents`), người tham gia (`EventParticipants`) và quà tặng (`UserGifts`) đều thuộc sở hữu của một `userId` duy nhất.
  - Người dùng A tuyệt đối không thể nhìn thấy, tìm kiếm, truy cập, chỉnh sửa, gán quà hoặc xóa sự kiện/quà tặng của Người dùng B.
  - Mọi truy vấn API bắt buộc phải lọc theo context người dùng đã xác thực (`user_id = @userId`).

---

### 3.2 Quy tắc Quan hệ Sự kiện ↔ Quà tặng & Ràng buộc Người nhận
- **BR-EVT-02 (Quan hệ 1-Nhiều giữa Sự kiện và Quà tặng)**:
  - Một sự kiện có thể gắn **0, 1 hoặc nhiều món quà** (`events.gifts.length >= 0`).
  - Mỗi món quà (`UserGifts`) chỉ thuộc **tối đa một sự kiện** tại một thời điểm (`event_id` nhận giá trị UUID của sự kiện hoặc `NULL`).
- **BR-EVT-03 (Toàn vẹn Dữ liệu Quà tặng - Zero Data Loss)**:
  - Khi người dùng gỡ bỏ liên kết một món quà khỏi sự kiện: Hệ thống cập nhật `event_id = NULL`. Món quà **vẫn tồn tại nguyên vẹn** trong danh sách quà tặng của người dùng và người nhận (`relativeId`), không bị xóa.
  - Khi người dùng xóa một sự kiện (`DELETE /api/events/{id}`): Toàn bộ các món quà đang gắn với sự kiện đó được cập nhật tự động về trạng thái độc lập (`event_id = NULL` - cơ chế `ON DELETE SET NULL`). **Tuyệt đối cấm hành vi Cascade Delete làm mất quà tặng**.
- **BR-EVT-04 (Ràng buộc Người nhận Quà phải thuộc Người tham gia Sự kiện)**:
  - Một món quà chỉ được phép gắn vào một sự kiện khi và chỉ khi: Người nhận của món quà đó (`gift.relativeId`) là **một trong các người tham gia** (`participants`) của sự kiện đó.
  - Khi tạo quà mới hoặc gán quà sẵn có vào một sự kiện: Danh sách chọn người nhận (`relativeId`) trên giao diện bị giới hạn (scope) chỉ hiển thị các thành viên thuộc sự kiện đó.
  - Nếu cố tình gửi yêu cầu API với `relativeId` không nằm trong danh sách người tham gia sự kiện, API từ chối với lỗi HTTP 400: *"Người nhận quà phải là người tham gia sự kiện này."*
- **BR-EVT-05 (Chính sách Quà cũ chưa liên kết - Legacy Unlinked Gifts)**:
  - Toàn bộ các món quà đã tạo trước thời điểm nâng cấp hệ thống (hoặc tạo độc lập không qua sự kiện) có `event_id = NULL`. Hệ thống giữ nguyên trạng thái này, **tuyệt đối không tự động gán quà cũ vào bất kỳ sự kiện nào**.
  - Trên thẻ sự kiện, sự kiện nào chưa có quà gắn kèm sẽ hiển thị trạng thái *"Chưa có quà"* kèm nút CTA *"Ghi chú quà"*.

---

### 3.3 Quy tắc Điều hướng & Scope Quà tặng từ Sự kiện / Home
- **BR-EVT-06 (Scope Quà tặng theo Sự kiện trên `/gifts?eventId=...`)**:
  - Khi người dùng truy cập trang Quà Tặng với tham số `eventId` (`/gifts?eventId={eventId}`):
    - Danh sách các cột quà tặng (Ý tưởng, Sắp tặng, Đã trao) **CHỈ HIỂN THỊ những món quà ĐÃ ĐƯỢC GẮN với sự kiện đó** (`g.eventId === eventId`).
    - Các món quà khác của cùng người nhận nhưng thuộc sự kiện khác hoặc chưa gắn sự kiện sẽ bị ẩn khỏi danh sách scope này.
    - So khớp tham số `eventId` và `relativeId`: **Tuyệt đối không phân biệt chữ hoa/chữ thường (Case-insensitive UUID matching)**. Mọi chuỗi UUID dạng thường hoặc dạng hoa đều được chuẩn hóa trước khi so khớp (`uuid.toLowerCase()`), khắc phục triệt để lỗi `EVT-D-06`.
  - Quy tắc prefill người nhận trong modal thêm quà từ sự kiện:
    - Nếu sự kiện có **1 người tham gia**: Dropdown người nhận chọn sẵn (prefill) người đó.
    - Nếu sự kiện có **nhiều người tham gia** (`participants.length > 1`): Dropdown người nhận hiển thị danh sách các người tham gia ở trạng thái chưa chọn ai, người dùng tự chọn, **tuyệt đối không chọn mặc định người đầu tiên** (tuân thủ nghiêm ngặt `DECISION-04`).

---

### 3.4 Quy tắc Tìm kiếm, Lọc, Sắp xếp & Hiển thị
- **BR-EVT-07 (Quy tắc Tìm kiếm Đa năng)**:
  - Ô tìm kiếm hỗ trợ lọc dữ liệu tức thì theo:
    1. Tiêu đề sự kiện (`event.title`).
    2. Họ và tên người tham gia (`participant.fullName`).
    3. Biệt danh người tham gia (`participant.nickname` nếu có).
  - Không phân biệt chữ hoa/chữ thường (Case-insensitive).
  - Không phân biệt dấu tiếng Việt (Diacritic-insensitive: ví dụ gõ "sinh nhat" tìm thấy "Sinh nhật", gõ "linh" tìm thấy "Linh").
- **BR-EVT-08 (Quy tắc Lọc theo Loại dịp lễ)**:
  - Lựa chọn mặc định: `Tất cả loại dịp lễ` (hiển thị tất cả sự kiện).
  - Các tùy chọn lọc tương ứng với `EventType`:
    - `Sinh nhật` (`BIRTHDAY`)
    - `Ngày kỷ niệm` (`ANNIVERSARY`)
    - `Cuộc hẹn` (`MEETING`)
    - `Ngày lễ` (`HOLIDAY`)
    - `Khác` (`OTHER`)
- **BR-EVT-09 (Quy tắc Lọc theo Mốc thời gian - EVT-DECISION-02 Baseline)**:
  - `Tất cả thời gian` (Mặc định): Không giới hạn ngày diễn ra.
  - `Sắp tới (30 ngày)`: Chỉ hiển thị các sự kiện có lần diễn ra tiếp theo trong vòng 30 ngày tới (`0 <= daysLeft <= 30`).
  - `Trong tháng này`: Chỉ hiển thị các sự kiện có ngày diễn ra tiếp theo thuộc cùng tháng/năm hiện tại theo múi giờ `Asia/Ho_Chi_Minh`.
- **BR-EVT-10 (Quy tắc Sắp xếp Ngày diễn ra)**:
  - Mặc định: Sắp xếp theo ngày diễn ra tiếp theo tăng dần (`Ngày diễn ra ↑` - sự kiện sắp đến gần nhất được xếp lên đầu danh sách).
  - Khi nhấp chuyển đổi: Đổi sang sắp xếp giảm dần (`Ngày diễn ra ↓` - sự kiện xa nhất xếp lên đầu).
  - Số lượng sự kiện hiển thị trên badge counter `Tất cả sự kiện [ N ]` phải luôn phản ánh chính xác số lượng sự kiện còn lại sau khi áp dụng đồng thời các điều kiện tìm kiếm và bộ lọc.

---

### 3.5 Quy tắc Bảo toàn Tính năng Hiện có (Reminders & Completion)
- **BR-EVT-11 (Bảo toàn Nhắc lịch & Đánh dấu hoàn thành)**:
  - Giữ nguyên vẹn chức năng bật/tắt nhắc lịch qua email người dùng (`/api/settings/reminders`).
  - Giữ nguyên vẹn hiển thị thông tin mốc nhắc lịch trên thẻ sự kiện: số mốc nhắc đang chờ (`PENDING`), số email đã gửi (`SENT`), số mốc đã tạm dừng (`SKIPPED`).
  - Giữ nguyên vẹn nút *"Đánh dấu đã diễn ra"* (`POST /api/events/{id}/complete`), sau khi hoàn thành chuyển trạng thái thành *"Đã lưu vào dòng thời gian"*.

---

### 3.6 Quy tắc Chế độ Bảo vệ Riêng tư (Privacy Shield)
- **BR-EVT-12 (Privacy Shield trên Màn Sự kiện)**:
  - Khi người dùng kích hoạt Privacy Shield (cookie `memoha.quick-blur=1`):
    - **Áp dụng hiệu ứng làm mờ (Blur)** đối với các trường thông tin nhạy cảm: Tiêu đề sự kiện (`h3.memoha-sensitive`), Tên/biệt danh người tham gia (`.memoha-sensitive`), Tên món quà đã gắn (`.memoha-sensitive`), Tên người nhận quà (`.memoha-sensitive`).
    - **Giữ hiển thị rõ ràng (Không làm mờ)**: Dòng nhãn thời gian ("Lần tới:", ngày DD/MM/YYYY), Nhãn phân loại dịp lễ (`.occasion-kind`), Nhãn trạng thái quà tặng (Ý tưởng, Sẵn sàng...), Nhãn mốc nhắc nhở và Badge số lượng.

---

### 3.7 Quy tắc Điều hướng & Tích hợp Hệ thống
- **BR-EVT-13 (Thanh điều hướng Sidebar Desktop & Mobile Dock)**:
  - Sidebar Desktop: Thêm tab "Sự kiện/dịp lễ" (trỏ tới `/events`, icon Calendar) tại vị trí thứ 3 trong menu chính (sau "Góc Bình Yên", "Người Thương"; trước "Ký Ức", "Quà Tặng", "Cài đặt").
  - Mobile Dock (375px): Đảm bảo người dùng di động có thể truy cập nhanh vào mục "Sự kiện/dịp lễ" VÀ **vẫn có đường truy cập đến mục "Cài đặt"** (khắc phục lỗi `EVT-D-04`).
- **BR-EVT-14 (Điều hướng Hai chiều với Màn Người Thương)**:
  - Trên màn hình chi tiết người thân (`/relationships`), cung cấp liên kết/CTA dẫn tới danh sách sự kiện có người thân đó tham gia (ví dụ: *"Xem sự kiện của {tên}"* hoặc link `/events?participantId={id}`), khắc phục lỗi `EVT-D-05`.

---

## 4. DANH SÁCH USER STORIES & ACCEPTANCE CRITERIA (GHERKIN ĐƠN TRỊ)

### USER STORY 1: Xem Danh sách Sự kiện & Thẻ Sự kiện Hiển thị Quà tặng đã Gắn
> **As a** người dùng Memoha,  
> **I want** xem danh sách các sự kiện sắp tới và thấy ngay các món quà đã chuẩn bị cho sự kiện đó,  
> **So that** tôi không bị quên dịp quan trọng và luôn chủ động chuẩn bị quà chu đáo cho người thân.

#### Scenario AC-01.1: Hiển thị đầy đủ thông tin sự kiện trên thẻ sự kiện
- **Given** người dùng đã đăng nhập và đang ở trang `/events`
- **And** người dùng có sự kiện "Sinh nhật Ba" với loại "BIRTHDAY", lặp lại hàng năm vào ngày 18/11 và người tham gia là "Ba"
- **When** trang tải dữ liệu thành công
- **Then** thẻ sự kiện hiển thị tiêu đề "Sinh nhật Ba"
- **And** hiển thị nhãn loại sự kiện "BIRTHDAY"
- **And** hiển thị mốc thời gian "Lần tới: 18/11/2026"
- **And** hiển thị mục "Người liên quan: Ba" có liên kết dẫn tới `/relationships/{relativeId_Ba}`.

#### Scenario AC-01.2: Hiển thị thông tin quà tặng đã gắn vào sự kiện
- **Given** sự kiện "Sinh nhật Ba" đã được gắn món quà "Khăn len" dành cho "Ba" với dịp "Sinh nhật" ở trạng thái "IDEA"
- **When** người dùng quan sát thẻ sự kiện "Sinh nhật Ba"
- **Then** thẻ sự kiện hiển thị khối thông tin quà tặng gồm:
  - Tên món quà: "Khăn len"
  - Người nhận: "Ba"
  - Dịp tặng: "Sinh nhật"
  - Trạng thái quà tặng: "Ý tưởng" (hoặc nhãn tương ứng trạng thái quà)
- **And** không hiển thị quà của các sự kiện khác.

#### Scenario AC-01.3: Hiển thị trạng thái khi sự kiện chưa có quà tặng
- **Given** người dùng có sự kiện "Kỷ niệm ngày cưới" chưa được gắn bất kỳ món quà nào (`gifts.length === 0`)
- **When** người dùng quan sát thẻ sự kiện này trên `/events`
- **Then** thẻ sự kiện hiển thị nhãn trạng thái "Chưa có quà"
- **And** hiển thị nút hành động "Ghi chú quà".

#### Scenario AC-01.4: Điều hướng thêm quà từ nút "Ghi chú quà" trên thẻ sự kiện
- **Given** sự kiện "Kỷ niệm ngày cưới" (`eventId = EVT_01`) có 1 người tham gia là "Minh Anh" (`relativeId = REL_01`)
- **When** người dùng nhấp nút "Ghi chú quà" trên thẻ sự kiện
- **Then** hệ thống điều hướng người dùng tới đường dẫn `/gifts?eventId=EVT_01&relativeId=REL_01`.

---

### USER STORY 2: Tìm kiếm, Lọc & Sắp xếp Sự kiện/Dịp lễ
> **As a** người dùng có nhiều ngày kỷ niệm,  
> **I want** tìm kiếm nhanh và lọc sự kiện theo loại dịp hoặc thời gian,  
> **So that** tôi nhanh chóng nắm bắt được các sự kiện mình cần theo dõi.

#### Scenario AC-02.1: Tìm kiếm sự kiện theo tiêu đề không dấu và không phân biệt hoa thường
- **Given** danh sách có 2 sự kiện: "Sinh nhật Ba" và "Kỷ niệm 5 năm ngày cưới"
- **When** người dùng nhập "sinh nhat" vào ô tìm kiếm `🔍 Tìm sự kiện, người thương...`
- **Then** danh sách sự kiện chỉ hiển thị 1 thẻ là "Sinh nhật Ba"
- **And** thẻ "Kỷ niệm 5 năm ngày cưới" bị ẩn đi
- **And** badge số lượng hiển thị `Tất cả sự kiện [ 1 ]`.

#### Scenario AC-02.2: Tìm kiếm sự kiện theo tên người tham gia
- **Given** sự kiện "Hẹn ăn tối" có người tham gia là "Linh" (biệt danh "Cún Bông")
- **When** người dùng nhập "Cún Bông" vào ô tìm kiếm
- **Then** danh sách sự kiện hiển thị thẻ "Hẹn ăn tối"
- **And** badge số lượng hiển thị `Tất cả sự kiện [ 1 ]`.

#### Scenario AC-02.3: Lọc sự kiện theo Loại dịp lễ
- **Given** danh sách có sự kiện "Sinh nhật Ba" (`BIRTHDAY`) và "Hẹn cà phê" (`MEETING`)
- **When** người dùng chọn tùy chọn "Sinh nhật" tại dropdown `Tất cả loại dịp lễ ˅`
- **Then** danh sách chỉ hiển thị thẻ "Sinh nhật Ba"
- **And** thẻ "Hẹn cà phê" không xuất hiện trong danh sách.

#### Scenario AC-02.4: Lọc sự kiện theo Mốc thời gian sắp tới (EVT-DECISION-02 Baseline)
- **Given** sự kiện A diễn ra sau 10 ngày, sự kiện B diễn ra sau 45 ngày
- **When** người dùng chọn bộ lọc thời gian "Sắp tới (30 ngày)"
- **Then** danh sách chỉ hiển thị sự kiện A
- **And** sự kiện B bị lọc bỏ khỏi màn hình.

#### Scenario AC-02.5: Sắp xếp danh sách sự kiện theo ngày diễn ra
- **Given** sự kiện "Sinh nhật Ba" diễn ra ngày 18/11/2026 và sự kiện "Kỷ niệm 5 năm" diễn ra ngày 20/12/2026
- **When** người dùng đang ở chế độ sắp xếp mặc định "Ngày diễn ra ↑"
- **Then** thẻ "Sinh nhật Ba" xếp ở vị trí đầu tiên, thẻ "Kỷ niệm 5 năm" xếp ở vị trí thứ hai
- **When** người dùng nhấp nút sắp xếp để chuyển sang "Ngày diễn ra ↓"
- **Then** thẻ "Kỷ niệm 5 năm" được đảo lên vị trí đầu tiên, thẻ "Sinh nhật Ba" xếp thứ hai.

---

### USER STORY 3: Trạng thái Rỗng (Empty State) & Trạng thái Lỗi (Error State)
> **As a** người dùng mới hoặc khi gặp sự cố mạng,  
> **I want** nhìn thấy giao diện hướng dẫn rõ ràng hoặc thông báo lỗi lịch sự,  
> **So that** tôi không bị hoang mang và biết cách tiếp tục sử dụng hệ thống.

#### Scenario AC-03.1: Giao diện Empty State khi tài khoản chưa có sự kiện nào
- **Given** người dùng mới đăng nhập và chưa tạo bất kỳ sự kiện nào
- **When** người dùng truy cập trang `/events`
- **Then** hệ thống hiển thị biểu tượng Lịch đồ họa (Calendar Icon)
- **And** hiển thị dòng tiêu đề "Chưa có sự kiện nào"
- **And** hiển thị nút bấm "+ Thêm sự kiện" bo tròn màu xanh
- **And** badge số lượng hiển thị `Tất cả sự kiện [ 0 ]`.

#### Scenario AC-03.2: Empty State khi tìm kiếm hoặc lọc không có kết quả phù hợp
- **Given** người dùng có 3 sự kiện trong tài khoản
- **When** người dùng nhập từ khóa "Không thể tìm thấy" vào ô tìm kiếm
- **Then** danh sách hiển thị thông báo "Không tìm thấy sự kiện nào phù hợp với bộ lọc."
- **And** badge số lượng hiển thị `Tất cả sự kiện [ 0 ]`.

#### Scenario AC-03.3: Xử lý lỗi khi API danh sách sự kiện trả về mã 500
- **Given** máy chủ gặp sự cố khiến `GET /api/events` trả về lỗi HTTP 500
- **When** người dùng truy cập trang `/events`
- **Then** giao diện không bị sập (crash)
- **And** hệ thống hiển thị một thông báo có thuộc tính `role="alert"` chứa nội dung: "Không thể tải danh sách sự kiện."

---

### USER STORY 4: Tạo Sự kiện Mới & Giữ Luồng Prefill Người Tham Gia
> **As a** người dùng muốn lên lịch cho một dịp đặc biệt,  
> **I want** tạo sự kiện dễ dàng và có thể chọn sẵn người thân khi chuyển từ màn khác sang,  
> **So that** tôi không mất công thao tác chọn lại từ đầu.

#### Scenario AC-04.1: Điều hướng tới trang tạo sự kiện từ nút Header và Empty State
- **Given** người dùng đang ở trang `/events`
- **When** người dùng nhấp nút "+ Thêm sự kiện" trên Header (hoặc tại khối Empty State)
- **Then** hệ thống điều hướng người dùng tới trang `/events/new`.

#### Scenario AC-04.2: Tạo sự kiện từ URL có tham số `participantId` chọn sẵn
- **Given** người dùng truy cập `/events/new?participantId={relativeId_Linh}`
- **When** form tạo sự kiện tải xong
- **Then** nút chọn người tham gia của "Linh" được tích chọn sẵn (có ký hiệu "✓")
- **When** người dùng nhập tiêu đề "Hẹn cà phê với Linh", chọn loại "Cuộc hẹn" và lưu sự kiện
- **Then** hệ thống điều hướng quay lại trang `/events`
- **And** thẻ sự kiện "Hẹn cà phê với Linh" xuất hiện trong danh sách kèm người tham gia "Linh".

---

### USER STORY 5: Gắn Nhiều Món Quà vào Một Sự kiện & Ràng buộc Người Nhận
> **As a** người chuẩn bị quà cho sự kiện có nhiều người tham gia,  
> **I want** gắn nhiều món quà khác nhau vào cùng một sự kiện,  
> **So that** tôi theo dõi được kế hoạch tặng quà cho từng người trong dịp đó một cách tập trung.

#### Scenario AC-05.1: Gắn quà vào sự kiện qua API lưu quà (`POST /api/gifts`)
- **Given** người dùng đã đăng nhập và có sự kiện "Kỷ niệm 5 năm" (`eventId = EVT_ANNIV`) có người tham gia là "Linh"
- **When** client gửi yêu cầu `POST /api/gifts` với payload:
  ```json
  {
    "relativeId": "REL_LINH",
    "giftName": "Hoa hồng",
    "eventId": "EVT_ANNIV"
  }
  ```
- **Then** API trả về mã phản hồi HTTP 201 Created
- **And** dữ liệu trả về và truy vấn `GET /api/gifts` đều chứa trường `eventId` có giá trị đúng bằng "EVT_ANNIV"
- **And** trong CSDL bảng `dbo.UserGifts` có giá trị cột `event_id` được lưu chính xác.

#### Scenario AC-05.2: Một sự kiện hiển thị nhiều món quà gắn kèm
- **Given** sự kiện "Tết sum vầy" có 2 người tham gia là "Ba" và "Mẹ"
- **And** người dùng đã gắn 2 món quà vào sự kiện này: "Hộp trà ngon" cho Ba và "Áo dài lụa" cho Mẹ
- **When** người dùng xem thẻ sự kiện "Tết sum vầy" trên trang `/events`
- **Then** thẻ sự kiện hiển thị cả 2 món quà:
  - Món 1: "Hộp trà ngon" (người nhận: Ba)
  - Món 2: "Áo dài lụa" (người nhận: Mẹ).

#### Scenario AC-05.3: Mỗi món quà chỉ thuộc tối đa một sự kiện
- **Given** món quà "Chiếc khăn len" đang được gắn với sự kiện "Sinh nhật Ba" (`eventId = EVT_BDAY`)
- **When** người dùng gán món quà này sang sự kiện "Kỷ niệm mùa đông" (`eventId = EVT_WINTER`)
- **Then** món quà được cập nhật `eventId = EVT_WINTER`
- **And** trên thẻ sự kiện "Sinh nhật Ba", món quà "Chiếc khăn len" không còn xuất hiện nữa.

#### Scenario AC-05.4: Chặn gán quà cho người nhận không tham gia sự kiện
- **Given** sự kiện "Họp mặt công ty" chỉ có người tham gia là "Minh" và "Tuấn"
- **When** client cố tình gửi yêu cầu `POST /api/gifts` với `eventId` của sự kiện trên nhưng `relativeId` là của "Lan" (người không tham gia sự kiện)
- **Then** API từ chối lưu và trả về mã lỗi HTTP 400
- **And** thông báo lỗi nêu rõ: "Người nhận quà phải là người tham gia sự kiện này."

---

### USER STORY 6: Gỡ Gắn Quà & Xóa Sự kiện Không Làm Mất Quà Tặng (Zero Data Loss)
> **As a** người dùng quản lý quà và sự kiện,  
> **I want** việc hủy sự kiện hoặc đổi kế hoạch không làm mất các ý tưởng quà tôi đã ghi chép,  
> **So that** dữ liệu quà tặng của tôi luôn được an toàn tuyệt đối.

#### Scenario AC-06.1: Gỡ bỏ liên kết quà khỏi sự kiện (Unlink Gift - EVT-DECISION-03 Baseline)
- **Given** món quà "Sách hay" đang gắn với sự kiện "Kỷ niệm 5 năm"
- **When** người dùng chọn hành động "Bỏ gắn" món quà khỏi sự kiện
- **Then** hệ thống cập nhật trường `eventId` của món quà thành `null`
- **And** món quà "Sách hay" biến mất khỏi thẻ sự kiện "Kỷ niệm 5 năm"
- **And** món quà "Sách hay" vẫn tồn tại nguyên vẹn trong trang Quà Tặng (`/gifts`) của người nhận "Linh".

#### Scenario AC-06.2: Xóa sự kiện tự động chuyển các món quà đã gắn về trạng thái độc lập
- **Given** sự kiện "Tiệc sinh nhật" đang có 2 món quà được gắn kèm
- **When** người dùng thực hiện xóa sự kiện "Tiệc sinh nhật"
- **Then** sự kiện bị xóa khỏi hệ thống
- **And** 2 món quà đã gắn được tự động cập nhật `event_id = NULL` (không bị xóa cascade)
- **And** cả 2 món quà vẫn xuất hiện đầy đủ trong danh sách quà tặng chung trên `/gifts`.

#### Scenario AC-06.3: Bảo vệ trạng thái quà cũ chưa liên kết
- **Given** người dùng có 2 món quà được tạo từ trước chưa gắn sự kiện nào (`event_id = NULL`)
- **When** người dùng tải danh sách quà tặng và danh sách sự kiện
- **Then** cả 2 món quà cũ đều giữ nguyên `eventId = null`
- **And** không có sự kiện nào tự động hiển thị 2 món quà này.

---

### USER STORY 7: Scope Danh sách Quà tặng khi Truy cập từ Sự kiện / Home
> **As a** người dùng nhấp vào ghi chú quà cho một sự kiện,  
> **I want** trang Quà tặng lọc đúng các món quà của sự kiện đó và chọn sẵn người nhận hợp lệ,  
> **So that** tôi không bị phân tâm bởi quà của các sự kiện khác và thao tác cực kỳ nhanh chóng.

#### Scenario AC-07.1: Prefill người nhận khi sự kiện chỉ có 1 người tham gia
- **Given** sự kiện "Sinh nhật Ba" chỉ có 1 người tham gia duy nhất là "Ba" (`relativeId = REL_BA`)
- **When** người dùng mở `/gifts?eventId={eventId_SinhNhatBa}&relativeId={relativeId_Ba}`
- **And** nhấp mở form "Ghi lại ý tưởng quà"
- **Then** form hiển thị thông báo "Gắn với sự kiện: {eventId}"
- **And** dropdown "Người nhận" chỉ bao gồm 2 mục: placeholder "Chọn một người thân..." và "Ba"
- **And** giá trị được chọn sẵn (prefill) trong dropdown là `{relativeId_Ba}`.

#### Scenario AC-07.2: Không mặc định người đầu tiên khi sự kiện có nhiều người tham gia
- **Given** sự kiện "Kỷ niệm gia đình" có 2 người tham gia là "Ba" và "Mẹ"
- **When** người dùng mở `/gifts?eventId={eventId_KyNiemGiaDinh}`
- **And** nhấp mở form thêm quà
- **Then** dropdown "Người nhận" hiển thị danh sách người tham gia gồm "Ba" và "Mẹ"
- **And** dropdown ở trạng thái chưa chọn ai (hiển thị placeholder "Chọn một người thân..."), người dùng bắt buộc phải tự chọn, không tự động chọn "Ba".

#### Scenario AC-07.3: Scope danh sách quà tặng chỉ hiển thị quà của sự kiện đang chọn
- **Given** người dùng có món quà A gắn với sự kiện X, và món quà B gắn với sự kiện Y
- **When** người dùng truy cập `/gifts?eventId={id_su_kien_X}`
- **Then** giao diện danh sách quà tặng chỉ hiển thị món quà A
- **And** món quà B tuyệt đối không hiển thị trong danh sách.

#### Scenario AC-07.4: So khớp định danh UUID không phân biệt chữ hoa/chữ thường (Fix EVT-D-06)
- **Given** trong CSDL định danh `eventId` được lưu dạng GUID chữ hoa: `E8A2...`
- **When** người dùng mở đường dẫn với tham số chữ thường `/gifts?eventId=e8a2...&relativeId=b1c3...`
- **Then** hệ thống tự động chuẩn hóa định danh và nhận diện chính xác sự kiện
- **And** form thêm quà nhận đúng sự kiện và danh sách người nhận không bị rỗng.

---

### USER STORY 8: Bảo toàn Tính năng Nhắc lịch & Đánh dấu Hoàn thành Sự kiện
> **As a** người dùng sử dụng Memoha để nhắc nhở,  
> **I want** tính năng nhắc email và đánh dấu sự kiện đã diễn ra tiếp tục hoạt động ổn định,  
> **So that** tôi luôn nhận được email thông báo đúng hạn và lưu lại kỷ niệm sau sự kiện.

#### Scenario AC-08.1: Hiển thị trạng thái các mốc nhắc lịch trên thẻ sự kiện
- **Given** sự kiện "Sinh nhật Ba" có 1 mốc nhắc lịch đang chờ (`PENDING`)
- **When** người dùng xem thẻ sự kiện
- **Then** thẻ sự kiện hiển thị nhãn: "1 mốc nhắc đang chờ".

#### Scenario AC-08.2: Đánh dấu sự kiện đã diễn ra
- **Given** sự kiện "Sinh nhật Ba" có nút "Đánh dấu đã diễn ra" đang khả dụng (enabled)
- **When** người dùng nhấp nút "Đánh dấu đã diễn ra"
- **Then** hệ thống gửi yêu cầu `POST /api/events/{id}/complete` thành công
- **And** nút chuyển trạng thái thành "Đã lưu vào dòng thời gian" và bị vô hiệu hóa (disabled) để tránh bấm trùng lặp.

#### Scenario AC-08.3: Bật/tắt tính năng nhắc lịch qua email
- **Given** tính năng nhắc qua email đang ở trạng thái Bật
- **When** người dùng nhấp nút "Tắt nhắc qua email"
- **Then** hệ thống cập nhật thành công cài đặt nhắc lịch
- **And** nhãn trạng thái hiển thị "Đã tắt nhắc qua email"
- **And** nút chuyển thành "Bật nhắc qua email".

---

### USER STORY 9: Điều hướng Hệ thống (Desktop Sidebar, Mobile Dock & Màn Người Thương)
> **As a** người dùng trên máy tính và điện thoại,  
> **I want** truy cập trang Sự kiện thuận tiện từ mọi nơi và không bị mất nút Cài đặt trên điện thoại,  
> **So that** tôi có trải nghiệm điều hướng liền mạch và thuận tay.

#### Scenario AC-09.1: Sidebar Desktop có tab "Sự kiện/dịp lễ"
- **Given** người dùng truy cập hệ thống trên màn hình máy tính (độ phân giải 1185x800)
- **When** quan sát thanh điều hướng chính (Sidebar) bên trái
- **Then** thanh điều hướng hiển thị mục "Sự kiện/dịp lễ"
- **And** mục này trỏ tới đường dẫn `/events`
- **And** khi đang ở `/events`, mục này có trạng thái hiển thị tích cực (active state).

#### Scenario AC-09.2: Mobile Dock (375px) có tab "Sự kiện" và vẫn vào được "Cài đặt" (Fix EVT-D-02 & EVT-D-04)
- **Given** người dùng sử dụng thiết bị di động có chiều rộng 375px (viewport 375x844)
- **When** thanh điều hướng dưới đáy màn hình (Mobile Dock) hiển thị
- **Then** Mobile Dock hiển thị tab "Sự kiện/dịp lễ" trỏ tới `/events`
- **And** Mobile Dock đồng thời vẫn hiển thị mục "Cài đặt" (trỏ tới `/settings`) giúp người dùng không bị mất lối vào cấu hình hệ thống
- **And** thanh Dock không bị tràn ngang hoặc che khuất nội dung trang.

#### Scenario AC-09.3: Lối vào danh sách sự kiện từ Trang chủ Home
- **Given** người dùng đang ở trang `/home`
- **When** người dùng tìm kiếm lối vào sự kiện
- **Then** tồn tại liên kết hoặc nút bấm "Xem tất cả sự kiện" trỏ về `/events`
- **When** nhấp vào liên kết này, hệ thống điều hướng trực tiếp sang trang `/events`.

#### Scenario AC-09.4: Liên kết hai chiều từ Màn Người Thương sang Sự kiện (Fix EVT-D-05)
- **Given** người dùng đang ở trang chi tiết người thân `/relationships/{id}`
- **When** người dùng xem hồ sơ người thân
- **Then** màn hình hiển thị liên kết hoặc nút bấm dẫn tới sự kiện liên quan của người thân đó (ví dụ: liên kết `/events?participantId={id}` hoặc danh sách sự kiện sắp tới)
- **And** đảm bảo điều hướng hai chiều liền mạch giữa Người Thương và Sự kiện.

---

### USER STORY 10: Chế độ Riêng tư (Privacy Shield) & Phân lập Dữ liệu (Tenant Isolation)
> **As a** người dùng coi trọng quyền riêng tư,  
> **I want** thông tin người thân và quà tặng được che giấu khi ở nơi đông người và được bảo vệ tuyệt đối khỏi người dùng khác,  
> **So that** tôi an tâm sử dụng Memoha mọi lúc mọi nơi.

#### Scenario AC-10.1: Kích hoạt Privacy Shield làm mờ các trường nhạy cảm trên `/events`
- **Given** người dùng đã kích hoạt Privacy Shield (cookie `memoha.quick-blur=1`)
- **When** người dùng mở trang danh sách sự kiện `/events`
- **Then** tiêu đề sự kiện (`h3.memoha-sensitive`) có thuộc tính CSS làm mờ (`filter: blur(...)`)
- **And** tên người tham gia trong khối người liên quan có thuộc tính làm mờ
- **And** tên món quà và người nhận quà trên thẻ sự kiện có thuộc tính làm mờ.

#### Scenario AC-10.2: Giữ hiển thị rõ ràng đối với các trường phi nhạy cảm khi bật Privacy Shield
- **Given** chế độ Privacy Shield đang được bật trên trang `/events`
- **When** kiểm tra các thành phần giao diện không chứa thông tin riêng tư
- **Then** nhãn "Lần tới:" và ngày diễn ra (DD/MM/YYYY) KHÔNG bị làm mờ
- **And** nhãn loại dịp lễ (`.occasion-kind`) KHÔNG bị làm mờ
- **And** số lượng mốc nhắc lịch và badge số lượng sự kiện KHÔNG bị làm mờ.

#### Scenario AC-10.3: Phân lập dữ liệu hoàn toàn giữa các tài khoản (Tenant Isolation)
- **Given** Người dùng A có sự kiện "Sinh nhật Ba" và món quà "Khăn len"
- **And** Người dùng B có sự kiện "Sinh nhật Bình" và món quà "Tai nghe"
- **When** Người dùng A đăng nhập và xem danh sách sự kiện và quà tặng
- **Then** Người dùng A chỉ thấy "Sinh nhật Ba" và "Khăn len"
- **And** Người dùng A tuyệt đối không nhìn thấy "Sinh nhật Bình" hay "Tai nghe" của Người dùng B (và ngược lại đối với Người dùng B).

---

## 5. MA TRẬN TRUY VẾT & ĐỘ PHỦ KIỂM THỬ (TRACEABILITY MATRIX)

| Mã kiểm thử QA | Defect ID | Tên luồng kiểm thử | Tiêu chí nghiệm thu tương ứng trong SPEC | Kết quả mong đợi sau khi triển khai |
|---|---|---|---|---|
| `NAV-01` | `EVT-D-02` | Desktop Sidebar có tab Sự kiện | **AC-09.1** | Sidebar hiển thị tab "Sự kiện/dịp lễ" trỏ `/events` |
| `NAV-02` | `EVT-D-02`, `EVT-D-04` | Mobile Dock có tab Sự kiện và giữ Cài đặt | **AC-09.2** | Dock 375px hiển thị tab Sự kiện và tab Cài đặt |
| `NAV-03` | - | Home có lối vào danh sách sự kiện | **AC-09.3** | Nút "Xem tất cả sự kiện" trỏ tới `/events` |
| `NAV-04` | `EVT-D-05` | Người Thương có lối tới sự kiện của người thân | **AC-09.4** | Trang Người Thương có link trỏ `/events` cho người thân |
| `EVT-UI-01` | - | Danh sách sự kiện: tiêu đề, loại, lần tới, người tham gia | **AC-01.1**, **AC-02.5** | Thẻ sự kiện render đầy đủ thông tin chuẩn hóa |
| `EVT-UI-02` | `EVT-D-03` | Hiển thị quà đã gắn trên thẻ sự kiện | **AC-01.2**, **AC-01.3**, **AC-05.2** | Thẻ hiện tên quà, người nhận, dịp, trạng thái quà hoặc "Chưa có quà" |
| `EVT-UI-03` | - | Privacy Shield làm mờ thông tin nhạy cảm | **AC-10.1**, **AC-10.2** | Mờ tiêu đề, tên người, tên quà; giữ rõ ngày, loại dịp |
| `EVT-UI-04` | - | Empty state khi chưa có sự kiện | **AC-03.1** | Hiện biểu tượng lịch, tiêu đề "Chưa có sự kiện nào" và nút "+ Thêm sự kiện" |
| `EVT-UI-05` | - | Lỗi API 500 hiển thị thông báo alert | **AC-03.3** | Hiện alert "Không thể tải danh sách sự kiện.", không crash trang |
| `EVT-UI-06` | - | Tạo sự kiện từ `/events/new` với prefill participant | **AC-04.2**, **AC-04.3** | Chọn sẵn người tham gia từ tham số URL, lưu thành công |
| `EVT-REM-01` | - | Nhắc lịch và Đánh dấu đã diễn ra | **AC-08.1**, **AC-08.2**, **AC-08.3** | Mốc nhắc hiển thị đúng, toggle email và complete hoạt động chuẩn |
| `EVT-API-01` | `EVT-D-01` | Lưu và trả về `eventId` của quà tặng | **AC-05.1** | `POST/GET /api/gifts` hỗ trợ `eventId`; CSDL có cột `event_id` |
| `EVT-API-02` | - | Quà cũ chưa liên kết không bị gán tự động | **AC-06.3** | Quà cũ có `eventId = null`, sự kiện chưa có quà trả về mảng rỗng |
| `EVT-LINK-01` | `EVT-D-06` | Home → `/gifts`: prefill và scope theo sự kiện | **AC-06.1**, **AC-07.1**, **AC-07.3**, **AC-07.4** | Scope chỉ hiện quà của sự kiện; GUID hoa/thường đều khớp |
| `EVT-LINK-02` | - | Người Thương → Ý tưởng quà prefill người nhận | **AC-07.1** | Link chọn sẵn người nhận hợp lệ |
| `EVT-SEC-01` | - | Phân lập dữ liệu đa người dùng (Tenant Isolation) | **AC-10.3** | Người dùng A không xem hoặc tác động tới dữ liệu người dùng B |

---

## 6. ĐỊNH NGHĨA HOÀN THÀNH CỦA BA (DEFINITION OF DONE - DOD)
- [x] Đã khảo sát và đối chiếu chi tiết ảnh mẫu `image.png` của Chủ dự án với hiện trạng mã nguồn Memoha.
- [x] Đã phân định rõ ràng 3 câu hỏi nghiệp vụ cần PO xem xét kèm đề xuất Baseline tối thiểu an toàn, không tự ý mở rộng scope.
- [x] Đã thiết lập 14 Quy tắc Nghiệp vụ bắt buộc (Business Rules) chặt chẽ, bao quát đầy đủ logic quà tặng ↔ sự kiện, toàn vẹn dữ liệu, ràng buộc người nhận và phân lập tenant.
- [x] Đã xây dựng 10 User Stories với đầy đủ các kịch bản Acceptance Criteria chuẩn Gherkin đơn trị (Given/When/Then), kiểm thử được ngay bởi QA Tester.
- [x] Khắc phục triệt để và có ma trận truy vết trực tiếp tới 6 lỗi trong báo cáo QA (`EVT-D-01` đến `EVT-D-06`).
- [x] Bảo toàn nguyên vẹn 100% các luồng nhắc lịch (`EVT-REM-01`), hoàn thành sự kiện và Privacy Shield hiện có.
- [x] Không can thiệp mã nguồn ứng dụng hay CSDL, không vi phạm các ranh giới cấm của BA. Sẵn sàng bàn giao cho UI/UX Designer và Solution Architect (SA).
