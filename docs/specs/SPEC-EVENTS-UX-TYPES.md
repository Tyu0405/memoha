# TÀI LIỆU ĐẶC TẢ YÊU CẦU NGHIỆP VỤ (BUSINESS REQUIREMENTS SPECIFICATION)

## TÍNH NĂNG: TỐI ƯU GIAO DIỆN SỰ KIỆN, LOẠI DỊP TÙY CHỈNH & QUẢN LÝ CÀI ĐẶT / TÀI KHOẢN (EVENTS UX, CUSTOM TYPES & REDESIGNED SETTINGS)
- **Mã tài liệu**: `SPEC-EVENTS-UX-TYPES.md`
- **Ticket nguồn**: `EVT-06` / `EVT-06-BA` (`tasks/TASK-EVENTS-UX-TYPES.md`)
- **Phiên bản**: v1.3 (Chuẩn hóa ma trận truy vết 30/30 ACs độc lập, xác nhận khớp 100% với QA)
- **Ngày phát hành**: 02/11/2026
- **Tác giả**: BA Agent (@agent-ba)
- **Đối tượng bàn giao**: UI/UX Designer (@agent-designer), Solution Architect (@agent-sa), Developer (@agent-developer), QA Tester (@agent-tester)
- **Tài liệu & Căn cứ tham chiếu**:
  1. Chỉ thị trực tiếp từ Chủ dự án (PO) trong sprint EVT-06 và 3 quyết định chính thức ngày 02/11/2026
  2. Báo cáo nghiệm thu EVT-05: 39/39 tests PASS, 35/35 ACs PASS (`docs/specs/SPEC-EVENTS-GIFTS.md`)
  3. Hiện trạng mã nguồn trang Sự kiện: `src/app/(app)/events/page.tsx` và `src/app/(app)/events/new/page.tsx`
  4. Hiện trạng cài đặt thông báo & quyền riêng tư: `src/app/(app)/settings/page.tsx`
  5. Cấu trúc điều hướng hệ thống: `src/components/app-shell.tsx`
  6. Các tài liệu đặc tả liên quan: `SPEC-HOME-REDESIGN.md` (v1.5), `SPEC-RELATIONSHIP-GROUPS.md` (v1.4)

---

## 1. TỔNG QUAN & CÁC QUYẾT ĐỊNH CỦA CHỦ DỰ ÁN (PO DECISIONS)

### 1.1 Ba quyết định chính thức của Chủ dự án (PO) ngày 02/11/2026 (ĐÃ KHÓA 100%)
1. **PO-DECISION-01 (Cấu hình Gmail Hệ thống & Người dùng)**:
   - **Tài khoản Admin / Hệ thống**: Cung cấp giao diện cấu hình một tài khoản gửi chung (System Sender Gmail / SMTP) tại Cài đặt (dành cho Admin/Settings). Tuyệt đối không để lộ mật khẩu ứng dụng (App Password) hoặc khóa xác thực ra client hay log.
   - **Người dùng thông thường (End-user)**: Chỉ cấu hình các mốc số ngày nhắc trước (1 đến 90 ngày) và xem trạng thái dịch vụ gửi email ("Đang hoạt động" / "Đã tạm dừng").
2. **PO-DECISION-02 (Phạm vi Thông tin Tài khoản tại Cài đặt)**:
   - **Chỉ cho phép chỉnh sửa Tên hiển thị (`name`)** (độ dài 1–255 ký tự, có nút Lưu/Hủy và validation).
   - **Email đăng nhập, Vai trò (`app_role`) và Ngày tạo tài khoản chỉ hiển thị ở chế độ xem (Read-only)**; không hỗ trợ đổi email hoặc mật khẩu trong đợt này.
3. **PO-DECISION-03 (Chặn xóa Loại dịp đang có sự kiện - Bỏ hoàn toàn cơ chế Auto-remap sang OTHER)**:
   - **Chặn tuyệt đối thao tác xóa loại dịp tùy chỉnh nếu loại đó đang có ít nhất 1 sự kiện sử dụng** (`usedEventsCount > 0`).
   - Hệ thống hiển thị thông báo chặn và yêu cầu người dùng chuyển các sự kiện đó sang loại khác trước khi xóa.
   - **Không tự động chuyển (remap) sự kiện sang `OTHER`** để bảo toàn 100% ý định phân loại ban đầu của người dùng.

---

### 1.2 Mục tiêu chính của Sprint EVT-06 (Core Objectives)
1. **Dọn dẹp & Tinh gọn Giao diện `/events` (Clean Interface)**:
   - Xóa bỏ hoàn toàn khối banner màu hồng "Nhắc qua email đang bật/tắt" (`.event-reminders`) trên `/events` để giải phóng không gian màn hình.
   - Quyền kiểm soát nhắc lịch email chuyển tập trung sang màn hình `/settings`.
2. **Nâng cấp Hệ thống Thẻ Sự kiện (Interactive Card Grid)**:
   - Thẻ sự kiện bo góc sang trọng, hiển thị affordance tương tác trực quan: hiệu ứng hover nhấc nhẹ `hover:-translate-y-1` (`translateY(-4px)`), đổ bóng `hover:shadow-lg`, transition chuyển mượt 300ms.
   - **Xác định hành vi click thật sự (Real Click Actions)**: Tuyệt đối không làm hiệu ứng hover giả tạo; thẻ sự kiện có các điểm nhấn hành vi rõ ràng:
     - Nhấp vào tiêu đề/vùng chính sự kiện: mở modal hoặc drawer xem chi tiết sự kiện & danh sách quà tặng.
     - Nhấp vào tên người liên quan: điều hướng sang hồ sơ Người Thương `/relationships/{id}`.
     - Nhấp nút "Đánh dấu đã diễn ra": thực hiện hoàn thành sự kiện lưu vào dòng thời gian.
     - Nhấp nút "Gỡ gắn" / "Ghi chú quà": thực hiện hủy liên kết hoặc điều hướng gắn quà.
3. **Hiệu ứng Chuyển động Tinh tế & Dễ tiếp cận (Motion & Stagger Animation)**:
   - Danh sách thẻ sự kiện xuất hiện theo hiệu ứng trượt nhẹ lên (slide-up) kết hợp mờ dần (fade-in), so le (stagger) ~100ms giữa các thẻ khi vào trang hoặc đổi bộ lọc thời gian ("Tất cả thời gian", "Sắp tới 30 ngày", "Trong tháng này").
   - Tuân thủ nghiêm ngặt chuẩn Accessibility `prefers-reduced-motion`: nếu hệ điều hành hoặc trình duyệt bật chế độ giảm chuyển động, toàn bộ animation và stagger được tắt, hiển thị ngay lập tức.
4. **Tối ưu Hóa Luồng Tạo Sự kiện (Drawer & Micro-interactions)**:
   - Nút "+ Thêm sự kiện" trên Header có phản hồi chuyển trạng thái ngắn (short loading/pending state), ngăn chặn bấm đúp và tuyệt đối không hiển thị spinner vô hạn.
   - Form tạo sự kiện mở dưới dạng **Drawer trượt từ cạnh phải màn hình** trên nền danh sách có hiệu ứng làm mờ nhẹ (backdrop blur).
   - **Bảo toàn đường dẫn trực tiếp `/events/new`**: Truy cập trực tiếp bằng URL, bookmark hoặc liên kết ngoài vẫn mở form tạo sự kiện đầy đủ.
   - Form được trang bị: nhãn nổi (floating labels), chọn ngày accordion theo kiểu lặp (Một lần, Hằng năm dương lịch, Hằng năm âm lịch), tag người liên quan (+/✓), đóng Drawer bằng `Escape`/backdrop và hoàn nguyên focus.
5. **Nâng cấp Quản lý Loại Dịp Lễ Tùy Chỉnh (Custom Occasion Types CRUD)**:
   - Cho phép người dùng **Xem, Tạo mới, Đổi tên, và Xóa** các loại dịp tùy chỉnh của riêng mình.
   - Giữ cố định 5 loại dịp lễ mặc định cốt lõi (`Sinh nhật`, `Kỷ niệm`, `Cuộc hẹn`, `Ngày lễ`, `Khác`) - cấm sửa hoặc xóa 5 loại này.
   - Tên loại dịp không rỗng, tối đa 64 ký tự, không trùng lặp (không phân biệt hoa/thường) trong cùng tài khoản.
   - Chặn xóa loại dịp đang có sự kiện theo `PO-DECISION-03`.
   - Phân lập Multi-Tenant Isolation tuyệt đối giữa các tài khoản.
6. **Chuẩn hóa Thứ tự Điều hướng (Nav Order Optimization)**:
   - Đặt tab **Quà Tặng** ngay dưới tab **Sự kiện/dịp lễ** trên cả Sidebar Desktop và Mobile Dock:
     1. Góc Bình Yên (`/home`)
     2. Người Thương (`/relationships`)
     3. Sự kiện/dịp lễ (`/events`)
     4. Quà Tặng (`/gifts`) — *chuyển lên ngay dưới Sự kiện*
     5. Ký Ức (`/timeline`)
     6. Cài đặt (`/settings`)
7. **Tái cấu trúc Toàn diện Trang Cài đặt `/settings` (Settings Redesign)**:
   - Thiết kế lại bố cục `/settings` khoa học, chia thành 4 phân khu (sections) rõ ràng, trực quan, thẩm mỹ:
     - **Khu vực 1: Thông tin tài khoản (Account Information)**: Xem email, vai trò, ngày tạo; chỉnh sửa Tên hiển thị (`name`).
     - **Khu vực 2: Cấu hình Nhắc lịch & Gửi Gmail (Email & Reminders Settings)**: Công tắc bật/tắt nhắc lịch, cấu hình số ngày nhắc trước (mặc định 14, 7, 1 ngày; cho phép tùy chọn 1 đến 90 ngày), trạng thái kết nối Gmail cho người dùng thường, form cấu hình sender Gmail dành cho Admin.
     - **Khu vực 3: Quyền riêng tư & Cá nhân hóa (Privacy & Preferences)**: Cá nhân hóa quà tặng, đồng thuận email tiếp thị.
     - **Khu vực 4: Quản trị Dữ liệu & Xóa tài khoản (Data Governance)**: Xuất dữ liệu JSON/CSV và yêu cầu xóa tài khoản an toàn.

---

## 2. BẢNG ĐỐI CHIẾU THAY ĐỔI UX & NGHIỆP VỤ (BEFORE VS AFTER)

| Thành phần | Hiện trạng (Sau EVT-05) | Yêu cầu cải tiến mới (EVT-06 v1.2) | Ý nghĩa nghiệp vụ & Quy tắc chuẩn hóa |
|---|---|---|---|
| **Banner Nhắc lịch email** | Banner màu hồng `.event-reminders` trên `/events` | **Xóa bỏ hoàn toàn** banner này trên `/events` | Giải phóng không gian màn hình; người dùng cấu hình email tại `/settings`. |
| **Thẻ danh sách sự kiện** | Danh sách thẻ `ul.occasion-list` cơ bản | **Card bo góc**, hover `translateY(-4px)`, shadow-lg, transition 300ms | Nâng cao trải nghiệm thị giác; gắn liền với hành động click thật sự (mở chi tiết, gỡ quà, hoàn thành). |
| **Hiệu ứng vào trang & Đổi bộ lọc** | Danh sách hiển thị tức thì không có chuyển động | **Stagger slide-up + fade-in (~100ms)** khi tải hoặc đổi lọc thời gian | Tạo cảm giác mượt mà, định hình nhịp điệu đọc; hỗ trợ `prefers-reduced-motion` tắt chuyển động. |
| **Form Tạo sự kiện** | Trang riêng biệt tại `/events/new` | **Drawer trượt từ phải** có backdrop blur, floating labels, accordion ngày, tag (+/✓) | Tối ưu thao tác nhanh; vẫn hỗ trợ URL trực tiếp `/events/new` khi mở trong tab mới hoặc bookmark. |
| **Popup "Loại dịp lễ"** | Modal tĩnh chỉ đọc 5 loại mặc định | **Popup quản lý động (CRUD)**: Cho phép thêm, sửa tên, xóa loại dịp của người dùng | Đáp ứng nhu cầu cá nhân hóa ngày đặc biệt (ví dụ: "Thôi nôi", "Họp lớp"). |
| **Quy tắc Xóa Loại Dịp** | Baseline đề xuất auto-remap sang OTHER | **CHẶN XÓA loại dịp đang có sự kiện (PO-DECISION-03)** | Yêu cầu chuyển sự kiện sang loại khác trước; tuyệt đối không tự ý remap làm mất phân loại của user. |
| **Thứ tự Navigation (Sidebar & Dock)** | Góc Bình Yên → Người Thương → Sự kiện → Ký Ức → Quà Tặng → Cài đặt | **Góc Bình Yên → Người Thương → Sự kiện → Quà Tặng → Ký Ức → Cài đặt** | Đặt Quà Tặng ngay dưới Sự kiện/Dịp lễ giúp luồng chuẩn bị dịp lễ & quà tặng liền mạch. |
| **Bố cục Trang `/settings`** | Danh sách 3 checkbox rời rạc, xuất CSV/JSON và nút xóa tài khoản | **Bố cục 4 khu vực gọn gàng**: 1. Tài khoản, 2. Nhắc lịch & Gmail, 3. Riêng tư, 4. Dữ liệu | Trực quan, khoa học, phân nhóm tính năng theo chuẩn quản trị tài khoản người dùng. |
| **Thông tin tài khoản tại Cài đặt** | Chưa có form thông tin tài khoản | **Xem Email, Role, Ngày tạo; chỉ sửa Tên hiển thị (PO-DECISION-02)** | Bảo toàn contract auth, không cho đổi email/mật khẩu tại màn này. |
| **Cấu hình Gmail tại Cài đặt** | Chỉ có 1 checkbox bật/tắt email dịch vụ | **Admin cấu hình Gmail sender; User chỉnh mốc ngày 1-90 & xem trạng thái (PO-DECISION-01)** | Quản lý tập trung tài khoản gửi Gmail an toàn; bảo mật tuyệt đối credential không lộ ra client. |

---

## 3. CÁC QUY TẮC NGHIỆP VỤ BẮT BUỘC (BUSINESS RULES)

### 3.1 Quy tắc Dọn dẹp & Thứ tự Điều hướng (Nav & Interface Rules)
- **BR-NAV-01 (Thứ tự Menu Hệ thống chuẩn hóa)**:
  - Cả thanh điều hướng Sidebar trên Desktop và thanh Dock trên Mobile (375px) phải tuân thủ nghiêm ngặt thứ tự menu sau:
    1. `Góc Bình Yên` (href: `/home`)
    2. `Người Thương` (href: `/relationships`)
    3. `Sự kiện/dịp lễ` (href: `/events`)
    4. `Quà Tặng` (href: `/gifts`) — **ngay dưới Sự kiện/dịp lễ**
    5. `Ký Ức` (href: `/timeline`)
    6. `Cài đặt` (href: `/settings`)
  - Trên Mobile Dock (375px): Hiển thị đầy đủ hoặc menu thu gọn thông minh đảm bảo người dùng truy cập được cả Quà Tặng, Sự kiện và Cài đặt mà không tràn giao diện.
- **BR-NOTIF-01 (Loại bỏ Banner Nhắc lịch trên `/events`)**:
  - Giao diện trang `/events` hoàn toàn không còn khối banner `.event-reminders`, nút bấm "Bật/Tắt nhắc qua email" hay thông báo "Nhắc qua email đang bật/tắt".
  - Việc loại bỏ banner này không làm gián đoạn việc gửi email nhắc nhở ngầm của hệ thống.

---

### 3.2 Quy tắc Thẻ Sự kiện, Hiệu ứng & Hành động Click (Card & Motion Rules)
- **BR-CARD-01 (Tương tác Thẻ & Affordance)**:
  - Mỗi thẻ sự kiện là một khối card bo góc (rounded card, `rounded-2xl` hoặc `rounded-3xl`) với viền mềm và đổ bóng nhẹ.
  - Khi rê chuột (hover) hoặc focus phím: thẻ nhấc nhẹ lên trên `translateY(-4px)` (`-translate-y-1`), tăng độ đổ bóng (`shadow-lg`), hiệu ứng chuyển đổi mượt mà 300ms (`transition-all duration-300`).
- **BR-CARD-02 (Xác định Hành vi Click Thật sự - Real Click Actions)**:
  - Thẻ sự kiện tuyệt đối không phải là "vùng bấm chết" hay hover giả tạo:
    1. Nhấp vào vùng nội dung chính: mở Modal/Drawer xem chi tiết sự kiện & danh sách quà tặng kèm theo.
    2. Nhấp vào tên/biệt danh người liên quan: điều hướng sang hồ sơ Người Thương tương ứng (`/relationships/{relativeId}`).
    3. Nhấp nút "Đánh dấu đã diễn ra": hoàn thành sự kiện (`POST /api/events/{id}/complete`), lưu vào dòng thời gian.
    4. Nhấp nút "Gỡ gắn": gỡ liên kết quà khỏi sự kiện (`PATCH /api/gifts/{giftId}` với `eventId: null`).
    5. Nhấp nút "Ghi chú quà": điều hướng sang `/gifts?eventId={eventId}`.
- **BR-MOTION-01 (Stagger Transition & Accessibility)**:
  - Khi tải danh sách sự kiện lần đầu hoặc khi đổi bộ lọc thời gian (`timeFilter`), các thẻ xuất hiện tuần tự theo hiệu ứng trượt nhẹ lên (slide-up 8-16px) và mờ dần (fade-in), so le (stagger delay) ~100ms giữa từng thẻ liên tiếp.
  - **Quy tắc Giảm chuyển động (`prefers-reduced-motion: reduce`)**: Nếu người dùng đã cấu hình giảm chuyển động trong hệ điều hành/trình duyệt:
    - Vô hiệu hóa toàn bộ hiệu ứng trượt, nhấc `translateY`, stagger delay.
    - Danh sách thẻ hiển thị tĩnh ngay lập tức (opacity = 1) không có độ trễ.

---

### 3.3 Quy tắc Form Tạo Sự kiện (Drawer & Micro-interactions Rules)
- **BR-DRAWER-01 (Drawer Tạo Mới & Nền Mờ)**:
  - Nút "+ Thêm sự kiện" hiển thị phản hồi trạng thái nhấn ngắn gọn (short loading/pending), ngăn bấm đúp, không có spinner vô hạn.
  - Drawer trượt từ mép phải màn hình sang trái, chiếm toàn bộ chiều cao (full height), chiều rộng khoảng 480px - 540px trên Desktop (toàn màn hình trên Mobile 375px).
  - Vùng nền phía sau Drawer được phủ lớp nền tối mờ (backdrop blur nhẹ).
  - Đóng Drawer bằng 3 cách: Nhấn nút "✕", nhấn phím `Escape`, hoặc nhấp chuột vào vùng backdrop bên ngoài. Focus được hoàn nguyên về nút kích hoạt ban đầu.
- **BR-DRAWER-02 (Bảo toàn Đường dẫn Trực tiếp `/events/new`)**:
  - Tuyến đường `/events/new` tiếp tục tồn tại và phục vụ bình thường khi truy cập trực tiếp bằng URL hoặc bookmark.
- **BR-FORM-01 (Floating Labels, Accordion Ngày & Tag Người Liên quan)**:
  - Các ô nhập liệu chính sử dụng cơ chế Floating Label ngữ nghĩa chuẩn HTML.
  - Bộ chọn kiểu ngày diễn ra cấu trúc thành các nhóm Accordion trực quan: "Một lần" (`ONE_TIME`), "Hằng năm dương lịch" (`SOLAR_ANNUAL`), "Hằng năm âm lịch" (`LUNAR_ANNUAL`).
  - Thẻ người liên quan có phản hồi thị giác: khi chọn đổi sang màu nền chủ đạo, phóng to nhẹ `scale-[1.02]`, chuyển icon từ `+` sang `✓`; hiển thị cảnh báo kiêng kỵ (Taboo) nếu có.

---

### 3.4 Quy tắc Quản lý Loại Dịp Lễ Tùy Chỉnh (Custom Occasion Types CRUD Rules)
- **BR-TYPE-01 (Phân loại & Bảo vệ Loại Mặc định)**:
  - 5 loại mặc định cố định: `BIRTHDAY` ("Sinh nhật"), `ANNIVERSARY` ("Kỷ niệm"), `MEETING` ("Cuộc hẹn"), `HOLIDAY` ("Ngày lễ"), `OTHER` ("Khác") — **cấm sửa hoặc xóa**.
  - Loại tùy chỉnh do người dùng tạo có thể tự do sửa tên hoặc xóa.
- **BR-TYPE-02 (Ràng buộc Tên Loại Dịp & Kiểm tra Trùng tên)**:
  - Tên loại dịp từ 1 đến 64 ký tự (sau trim), không rỗng, không chứa HTML độc hại.
  - Kiểm tra trùng tên không phân biệt hoa/thường (Case-insensitive) trong phạm vi tài khoản người dùng.
- **BR-TYPE-03 (Chặn Xóa Loại Dịp Đang Có Sự Kiện - PO-DECISION-03 ĐÃ CHỐT)**:
  - Nếu loại dịp tùy chỉnh đang có ít nhất 1 sự kiện sử dụng (`usedEventsCount > 0`):
    - Hệ thống **CHẶN LỆNH XÓA** và hiển thị hộp thoại cảnh báo: *"Không thể xóa loại dịp '{T}' vì đang có {count} sự kiện sử dụng. Vui lòng chuyển các sự kiện này sang loại khác trước khi xóa."*
    - **Tuyệt đối không tự động remap sự kiện sang `OTHER`**.
  - Chỉ cho phép xóa khi loại dịp rỗng (`usedEventsCount === 0`).
- **BR-TYPE-04 (Tác động khi Đổi tên & Phân lập Tenant)**:
  - Đổi tên loại dịp cập nhật tức thì trên toàn bộ giao diện và các sự kiện liên quan.
  - Phân lập dữ liệu Tenant tuyệt đối giữa các tài khoản người dùng.

---

### 3.5 Quy tắc Quản lý Thông tin Tài khoản tại `/settings` (Account Information Rules)
- **BR-ACC-01 (Khu vực Quản lý Thông tin Tài khoản - PO-DECISION-02 ĐÃ CHỐT)**:
  - Trang `/settings` bổ sung phân khu "Thông tin tài khoản" (Account Information) trang trọng ở vị trí đầu tiên.
  - Hiển thị các trường thông tin:
    - **Tên hiển thị (`name`)**: Cho phép xem và chỉnh sửa (Editable).
    - **Email đăng nhập (`email`)**: Hiển thị ở chế độ **chỉ đọc (Read-only)**, kèm trạng thái "Đã xác minh".
    - **Vai trò tài khoản (`app_role`)**: Hiển thị ở chế độ **chỉ xem (Read-only)** (ví dụ: "Thành viên" hoặc "Quản trị viên").
    - **Ngày tham gia (`createdAt`)**: Hiển thị ở chế độ **chỉ xem (Read-only)** định dạng DD/MM/YYYY.
- **BR-ACC-02 (Validation & Cập nhật Tên hiển thị)**:
  - Tên hiển thị có độ dài từ 1 đến 255 ký tự sau khi cắt tỉa khoảng trắng đầu cuối (trim).
  - Không được để trống hoặc chỉ chứa toàn khoảng trắng.
  - Khi người dùng chỉnh sửa: hiển thị nút "Lưu thay đổi" và nút "Hủy".
  - Nhấp "Hủy": khôi phục về tên ban đầu.
  - Nhấp "Lưu thay đổi": gọi API cập nhật hồ sơ (`PATCH /api/account/profile`), hiển thị thông báo thành công "Đã cập nhật thông tin tài khoản."
  - **Bảo mật**: Tuyệt đối không cho phép đổi email đăng nhập hoặc mật khẩu tại màn hình này.

---

### 3.6 Quy tắc Cấu hình Gmail & Số Ngày Nhắc Trước tại `/settings` (Email & Reminders Rules)
- **BR-REM-01 (Phân khu Cấu hình Nhắc lịch & Email - PO-DECISION-01 ĐÃ CHỐT)**:
  - Khu vực thứ hai trên `/settings` dành cho "Nhắc lịch & Thông báo Email":
    - **Công tắc chính (Người dùng thường & Admin)**: Bật/tắt dịch vụ nhắc lịch qua email (`serviceRemindersEnabled`).
    - **Cấu hình Số ngày nhắc trước (Người dùng thường & Admin)**: Tùy chỉnh danh sách các mốc thời gian nhận email nhắc nhở trước khi sự kiện diễn ra.
    - **Trạng thái Dịch vụ Gmail (Người dùng thường)**: Xem trạng thái hoạt động của hộp thư gửi email hệ thống ("Đang hoạt động" / "Đã tạm dừng").
    - **Khu vực Cấu hình Gmail Sender (Dành riêng cho Admin / `app_role === 'CATALOG_ADMIN'`)**:
      - Giao diện Admin cho phép thiết lập tài khoản Gmail gửi chung của hệ thống: Email người gửi (`senderEmail`), Tên hiển thị người gửi (`senderName`), Mật khẩu ứng dụng Gmail (`appPassword`).
      - Khi đã lưu: Mật khẩu ứng dụng được che hoàn toàn (dạng `••••••••`), **tuyệt đối không trả về client dạng bản rõ (plaintext) trong bất kỳ API response nào, không ghi vào log**.
- **BR-REM-02 (Validation & Ràng buộc Số ngày nhắc trước)**:
  - Mặc định khi bật nhắc lịch: Hệ thống áp dụng 3 mốc chuẩn: `14 ngày`, `7 ngày`, `1 ngày` trước dịp lễ.
  - Người dùng có thể tùy chỉnh danh sách các mốc nhắc trước:
    - Mỗi mốc là một số nguyên dương từ **1 đến 90 ngày** (`1 <= offsetDays <= 90`).
    - Số lượng mốc nhắc tối đa cho một tài khoản là **5 mốc**.
    - Các mốc không được trùng nhau và tự động sắp xếp theo thứ tự giảm dần.
    - Form có validation chặt chẽ: từ chối các giá trị <= 0, > 90, số thập phân hoặc ký tự không phải số.
  - Khi lưu cấu hình mốc nhắc mới: Hệ thống đồng bộ lại lịch nhắc cho các sự kiện sắp tới của người dùng.

---

## 4. DANH SÁCH USER STORIES & ACCEPTANCE CRITERIA (GHERKIN ĐƠN TRỊ)

### USER STORY 1: Loại bỏ Banner Hồng & Quản lý Nhắc Email tại Cài đặt
> **As a** người dùng truy cập trang Sự kiện,  
> **I want** giao diện `/events` gọn gàng, không bị choán chỗ bởi banner nhắc email,  
> **So that** tôi tập trung hoàn toàn vào danh sách ngày kỷ niệm quan trọng và quản lý cài đặt đúng nơi quy định.

#### Scenario AC-01.1: Giao diện `/events` không còn banner thông báo nhắc lịch email
- **Given** người dùng đã đăng nhập và truy cập trang `/events`
- **When** trang tải xong
- **Then** trên trang hoàn toàn không tồn tại thành phần banner có class `.event-reminders`
- **And** không có dòng chữ "Nhắc qua email đang bật" hoặc "Nhắc qua email đang tắt"
- **And** không có nút toggle "Bật/Tắt nhắc qua email" trên trang `/events`.

#### Scenario AC-01.2: Bảo toàn tính năng cài đặt nhắc email tại `/settings`
- **Given** người dùng đang ở trang `/settings`
- **When** người dùng quan sát mục "Nhắc lịch qua email"
- **Then** công tắc nhắc lịch email hiển thị đúng trạng thái hiện tại của tài khoản
- **When** người dùng chuyển đổi trạng thái công tắc này
- **Then** hệ thống gọi API `POST /api/settings/privacy` với `{ choice: "service_reminders", enabled: ... }` thành công
- **And** hiển thị thông báo trạng thái cập nhật ("Đã bật lựa chọn." hoặc "Đã rút lựa chọn.").

---

### USER STORY 2: Thẻ Sự kiện Bo góc, Hiệu ứng Nhấc & Hành động Click Thật sự
> **As a** người dùng xem danh sách sự kiện,  
> **I want** các thẻ sự kiện có thiết kế bo góc, phản hồi tương tác hover đẹp mắt và cho phép tôi thực hiện hành động thật khi nhấp,  
> **So that** tôi có trải nghiệm người dùng cao cấp, thuận tiện và không bị đánh lừa bởi các hiệu ứng giả tạo.

#### Scenario AC-02.1: Hiển thị thẻ sự kiện bo góc và phản hồi khi hover/focus
- **Given** người dùng đang xem danh sách sự kiện trên `/events`
- **When** người dùng rê chuột qua một thẻ sự kiện
- **Then** thẻ sự kiện có áp dụng lớp CSS dịch chuyển `hover:-translate-y-1` (`transform: translateY(-4px)`)
- **And** thẻ sự kiện áp dụng độ đổ bóng tăng cường `hover:shadow-lg`
- **And** thời gian chuyển đổi hiệu ứng diễn ra mượt mà trong 300ms (`transition-all duration-300`).

#### Scenario AC-02.2: Hành động click trên các phần tử chức năng của thẻ sự kiện
- **Given** thẻ sự kiện "Sinh nhật Ba" có người tham gia là "Ba", quà tặng "Khăn len", và nút "Đánh dấu đã diễn ra"
- **When** người dùng nhấp vào liên kết "Ba" trong mục Người liên quan
- **Then** hệ thống điều hướng trực tiếp tới trang hồ sơ `/relationships/{relativeId_Ba}`
- **When** người dùng nhấp nút "Gỡ gắn" bên cạnh món quà "Khăn len"
- **Then** món quà "Khăn len" được gỡ khỏi sự kiện và biến mất khỏi thẻ sự kiện ngay lập tức
- **When** người dùng nhấp nút "Đánh dấu đã diễn ra"
- **Then** nút chuyển sang trạng thái "Đã lưu vào dòng thời gian" và bị vô hiệu hóa.

---

### USER STORY 3: Hiệu ứng Xuất hiện So le (Stagger Animation) & Tôn trọng Reduced Motion
> **As a** người dùng mở danh sách sự kiện hoặc lọc theo thời gian,  
> **I want** các thẻ sự kiện xuất hiện nhẹ nhàng, tuần tự từng thẻ một,  
> **So that** tôi cảm nhận được sự tinh tế, mượt mà của ứng dụng mà không gây khó chịu cho thị giác.

#### Scenario AC-03.1: Hiệu ứng trượt nhẹ và mờ dần so le khi vào trang hoặc đổi lọc thời gian
- **Given** người dùng có 3 thẻ sự kiện trong danh sách và trình duyệt KHÔNG bật chế độ giảm chuyển động
- **When** người dùng chọn bộ lọc thời gian từ "Tất cả thời gian" sang "Sắp tới (30 ngày)"
- **Then** các thẻ sự kiện phù hợp xuất hiện với hiệu ứng kết hợp trượt nhẹ lên (slide-up) và rõ dần (fade-in)
- **And** thẻ thứ nhất xuất hiện tại mốc 0ms, thẻ thứ hai xuất hiện trễ hơn ~100ms, thẻ thứ ba xuất hiện trễ hơn ~200ms.

#### Scenario AC-03.2: Tắt hoàn toàn animation khi người dùng bật `prefers-reduced-motion`
- **Given** thiết bị hoặc trình duyệt của người dùng được cấu hình `prefers-reduced-motion: reduce`
- **When** người dùng tải trang `/events` hoặc thay đổi các bộ lọc
- **Then** toàn bộ các thẻ sự kiện hiển thị tĩnh tức thì (opacity = 1, transform = none)
- **And** không có độ trễ stagger 100ms
- **And** không có hiệu ứng nhấc thẻ `hover:-translate-y-1` khi rê chuột.

---

### USER STORY 4: Mở Form Tạo Sự kiện dạng Drawer với Nền Mờ & Micro-interactions
> **As a** người dùng muốn lên lịch nhanh một dịp mới,  
> **I want** nhấp nút Thêm sự kiện sẽ mở form dạng Drawer trượt từ phải trên nền mờ danh sách,  
> **So that** tôi thao tác nhanh chóng, tập trung và không bị ngắt quãng dòng làm việc.

#### Scenario AC-04.1: Nút "+ Thêm sự kiện" hiển thị phản hồi ngắn và mở Drawer trượt từ phải
- **Given** người dùng đang ở trang danh sách `/events`
- **When** người dùng nhấp nút "+ Thêm sự kiện" trên Header
- **Then** nút có phản hồi trạng thái nhấn ngắn gọn (short loading/pending)
- **And** Drawer tạo sự kiện trượt từ mép phải màn hình vào trong
- **And** lớp nền phía sau Drawer được làm mờ nhẹ (backdrop blur)
- **And** tuyệt đối không xuất hiện biểu tượng xoay (spinner) vô hạn trên nút bấm.

#### Scenario AC-04.2: Đóng Drawer bằng phím Escape và hoàn nguyên tiêu điểm (Focus Restoration)
- **Given** Drawer tạo sự kiện đang mở trên màn hình
- **When** người dùng nhấn phím `Escape` trên bàn phím (hoặc nhấp chuột vào vùng nền backdrop bên ngoài)
- **Then** Drawer trượt đóng lại về phía mép phải và biến mất
- **And** tiêu điểm bàn phím (focus) tự động quay trở về nút "+ Thêm sự kiện" trên Header.

#### Scenario AC-04.3: Truy cập trực tiếp đường dẫn `/events/new`
- **Given** người dùng nhập trực tiếp URL `/events/new` vào thanh địa chỉ trình duyệt (hoặc mở liên kết từ bookmark)
- **When** trang tải xong
- **Then** giao diện mở sẵn Drawer/Form tạo sự kiện hoàn chỉnh
- **And** danh sách người thân được nạp đầy đủ sẵn sàng để chọn
- **And** không xảy ra lỗi trắng trang hoặc lỗi routing.

---

### USER STORY 5: Nhãn Nổi (Floating Labels), Accordion Ngày & Phản hồi Thẻ Người Liên quan
> **As a** người dùng đang điền form tạo sự kiện,  
> **I want** các ô nhập liệu có nhãn nổi rõ ràng, chọn ngày theo kiểu lặp trực quan và thẻ người thân có phản hồi thị giác sinh động,  
> **So that** tôi điền thông tin chính xác, nhanh chóng và thoải mái.

#### Scenario AC-05.1: Hoạt động của Floating Label trên ô nhập liệu
- **Given** ô nhập liệu "Tiêu đề sự kiện" đang trống và chưa được chọn (unfocused)
- **When** người dùng nhấp chuột hoặc di chuyển phím tab vào ô nhập liệu
- **Then** nhãn "Tiêu đề sự kiện *" tự động thu nhỏ và trượt lên góc trên của ô nhập
- **And** đường viền ô nhập đổi màu nổi bật (Focus ring).

#### Scenario AC-05.2: Chuyển đổi Accordion ngày theo kiểu lặp
- **Given** người dùng đang ở form tạo sự kiện với kiểu lặp mặc định là "Hằng năm dương lịch"
- **When** người dùng chọn kiểu lặp "Một lần" (`ONE_TIME`)
- **Then** trường chọn ngày chuyển thành ô chọn ngày dương lịch cụ thể `YYYY-MM-DD`
- **And** các dropdown chọn Tháng và Ngày rời bị ẩn đi
- **When** người dùng chọn kiểu lặp "Hằng năm âm lịch" (`LUNAR_ANNUAL`)
- **Then** form hiển thị các dropdown Ngày âm, Tháng âm và ô chọn Tháng nhuận.

#### Scenario AC-05.3: Phản hồi thị giác khi chọn/bỏ chọn thẻ người liên quan
- **Given** danh sách người liên quan hiển thị thẻ "Minh Anh (Gia đình)" có icon dấu cộng `+`
- **When** người dùng nhấp vào thẻ "Minh Anh (Gia đình)"
- **Then** thẻ đổi sang màu nền chủ đạo (Primary background)
- **And** thẻ phóng to nhẹ (`scale-[1.02]`)
- **And** icon phía trước chuyển từ dấu cộng `+` sang dấu tích `✓`
- **When** người dùng nhấp lại vào thẻ lần thứ hai
- **Then** thẻ hoàn nguyên về màu nền trung tính, kích thước bình thường và icon dấu cộng `+`.

---

### USER STORY 6: Quản lý Loại Dịp Lễ Tùy Chỉnh (CRUD) & Chặn Xóa An Toàn
> **As a** người dùng có những ngày kỷ niệm đặc thù riêng của gia đình/bạn bè,  
> **I want** tự tạo, sửa tên và xóa các loại dịp lễ theo ý mình và được cảnh báo chặn xóa nếu loại đó đang có sự kiện,  
> **So that** các ngày đặc biệt của tôi không bao giờ bị mất hoặc bị đổi loại ngoài ý muốn.

#### Scenario AC-06.1: Mở popup quản lý loại dịp và hiển thị 5 loại mặc định cố định
- **Given** người dùng đang ở trang `/events`
- **When** người dùng nhấp nút "🏷️ Loại dịp lễ" trên Header
- **Then** popup quản lý loại dịp lễ hiển thị ở giữa màn hình
- **And** danh sách hiển thị đầy đủ 5 loại dịp mặc định: "Sinh nhật", "Kỷ niệm", "Cuộc hẹn", "Ngày lễ", "Khác"
- **And** cạnh 5 loại mặc định này hiển thị huy hiệu (badge) "Mặc định" và KHÔNG CÓ nút Sửa hoặc Xóa.

#### Scenario AC-06.2: Thêm mới thành công một loại dịp tùy chỉnh
- **Given** người dùng đang mở popup quản lý loại dịp lễ
- **When** người dùng nhập tên "Thôi nôi" vào ô "Tên loại dịp mới" và nhấp nút "Thêm loại"
- **Then** hệ thống gọi API tạo loại dịp mới thành công
- **And** loại dịp "Thôi nôi" xuất hiện trong danh sách loại tùy chỉnh kèm các nút "Đổi tên" và "Xóa"
- **And** loại dịp "Thôi nôi" xuất hiện ngay trong dropdown lọc loại dịp trên `/events` và dropdown chọn loại dịp trong form tạo sự kiện.

#### Scenario AC-06.3: Chặn thêm loại dịp trùng tên không phân biệt chữ hoa/chữ thường
- **Given** người dùng đã có loại dịp "Thôi nôi" (hoặc loại mặc định "Sinh nhật")
- **When** người dùng cố tình nhập "thôi nôi" hoặc "SINH NHẬT" và nhấp "Thêm loại"
- **Then** hệ thống chặn lại và hiển thị thông báo lỗi: "Tên loại dịp đã tồn tại. Vui lòng chọn tên khác."
- **And** không có bản ghi trùng lặp nào được tạo.

#### Scenario AC-06.4: Đổi tên một loại dịp tùy chỉnh
- **Given** người dùng có loại dịp tùy chỉnh mang tên "Họp lớp" đang được gắn cho 2 sự kiện
- **When** người dùng nhấp "Đổi tên", nhập tên mới "Hội khóa niên khóa 2010" và lưu
- **Then** tên loại dịp được cập nhật thành "Hội khóa niên khóa 2010"
- **And** 2 sự kiện trên lập tức hiển thị nhãn loại sự kiện là "Hội khóa niên khóa 2010" mà không bị thay đổi bất kỳ thông tin nào khác.

#### Scenario AC-06.5: Chặn xóa loại dịp tùy chỉnh đang có sự kiện sử dụng (PO-DECISION-03 ĐÃ CHỐT - Bỏ auto-remap)
- **Given** loại dịp tùy chỉnh "Lễ tốt nghiệp" đang được sử dụng bởi 1 sự kiện "Tốt nghiệp Đại học của em gái"
- **When** người dùng nhấp nút "Xóa" cạnh loại dịp "Lễ tốt nghiệp"
- **Then** hệ thống **CHẶN THAO TÁC XÓA** và hiển thị hộp thoại cảnh báo: *"Không thể xóa loại dịp 'Lễ tốt nghiệp' vì đang có 1 sự kiện sử dụng. Vui lòng chuyển sự kiện này sang loại khác trước khi xóa."*
- **And** nút xác nhận xóa bị vô hiệu hóa
- **And** loại dịp "Lễ tốt nghiệp" và sự kiện "Tốt nghiệp Đại học của em gái" được giữ nguyên vẹn 100%, tuyệt đối không tự động chuyển sang loại "Khác" (`OTHER`).

#### Scenario AC-06.6: Xóa thành công loại dịp tùy chỉnh khi không có sự kiện nào sử dụng
- **Given** loại dịp tùy chỉnh "Họp nhóm bạn cũ" hiện không có sự kiện nào sử dụng (`usedEventsCount === 0`)
- **When** người dùng nhấp nút "Xóa" cạnh loại dịp "Họp nhóm bạn cũ" và xác nhận
- **Then** hệ thống xóa thành công loại dịp này khỏi danh sách
- **And** loại dịp này biến mất khỏi dropdown bộ lọc và form tạo sự kiện.

#### Scenario AC-06.7: Phân lập dữ liệu loại dịp giữa các tài khoản (Tenant Isolation)
- **Given** Người dùng A đã tạo loại dịp tùy chỉnh "Ngày giỗ họ Nguyễn"
- **When** Người dùng B đăng nhập vào tài khoản của mình và mở popup loại dịp lễ
- **Then** Người dùng B chỉ nhìn thấy 5 loại mặc định và các loại tùy chỉnh của riêng Người dùng B
- **And** Người dùng B tuyệt đối không nhìn thấy loại dịp "Ngày giỗ họ Nguyễn" của Người dùng A.

---

### USER STORY 7: Chuẩn hóa Thứ tự Điều hướng (Đặt Quà Tặng Dưới Sự kiện)
> **As a** người dùng sử dụng thanh điều hướng trên máy tính và điện thoại,  
> **I want** tab Quà Tặng được đặt ngay dưới tab Sự kiện/dịp lễ,  
> **So that** luồng theo dõi sự kiện và chuẩn bị quà tặng cho dịp đó được liền mạch, thuận tiện nhất.

#### Scenario AC-07.1: Thứ tự menu trên Desktop Sidebar
- **Given** người dùng đăng nhập và xem thanh điều hướng bên trái trên Desktop
- **When** kiểm tra thứ tự các mục menu
- **Then** tab "Quà Tặng" (icon Gift, href `/gifts`) nằm ở vị trí thứ 4, ngay liền sau tab "Sự kiện/dịp lễ" (icon CalendarDays, href `/events`)
- **And** tab "Ký Ức" nằm ở vị trí thứ 5, theo sau tab "Quà Tặng".

#### Scenario AC-07.2: Thứ tự menu trên Mobile Dock (375px)
- **Given** người dùng truy cập Memoha trên thiết bị di động có chiều rộng 375px
- **When** kiểm tra thanh điều hướng dưới đáy màn hình
- **Then** mục "Quà Tặng" được xếp ngay sau mục "Sự kiện/dịp lễ"
- **And** thanh Dock vẫn đảm bảo hiển thị lối vào mục "Cài đặt" mà không bị tràn ngang hay che khuất nội dung.

---

### USER STORY 8: Quản lý Thông tin Tài khoản tại Trang Cài đặt `/settings`
> **As a** người dùng truy cập trang Cài đặt,  
> **I want** xem thông tin tài khoản của mình và có thể chỉnh sửa Tên hiển thị,  
> **So that** tôi quản lý được thông tin định danh cá nhân mà không sợ bị lộ mật khẩu hay sai lệch tài khoản.

#### Scenario AC-08.1: Hiển thị đầy đủ thông tin tài khoản (PO-DECISION-02 ĐÃ CHỐT)
- **Given** người dùng đã đăng nhập với tên "Hoàng Đỗ", email "hoang@example.com", vai trò "USER"
- **When** người dùng truy cập trang `/settings`
- **Then** phân khu đầu tiên hiển thị tiêu đề "Thông tin tài khoản"
- **And** ô "Tên hiển thị" hiển thị giá trị "Hoàng Đỗ" cho phép chỉnh sửa
- **And** trường "Email đăng nhập" hiển thị giá trị "hoang@example.com" ở chế độ **chỉ đọc (Read-only)** kèm huy hiệu "Đã xác minh"
- **And** trường "Vai trò tài khoản" hiển thị "Thành viên" ở chế độ **chỉ xem (Read-only)**
- **And** trường "Ngày tham gia" hiển thị ngày tạo tài khoản theo định dạng DD/MM/YYYY ở chế độ **chỉ xem (Read-only)**.

#### Scenario AC-08.2: Chỉnh sửa và lưu thành công Tên hiển thị
- **Given** người dùng đang ở phân khu Thông tin tài khoản trên `/settings`
- **When** người dùng sửa Tên hiển thị thành "Hoàng DN" và nhấp nút "Lưu thay đổi"
- **Then** hệ thống gọi API cập nhật hồ sơ người dùng thành công
- **And** hiển thị thông báo "Đã cập nhật thông tin tài khoản."
- **And** Tên hiển thị mới "Hoàng DN" được áp dụng ngay trên toàn hệ thống.

#### Scenario AC-08.3: Hủy bỏ chỉnh sửa Tên hiển thị
- **Given** người dùng đang sửa Tên hiển thị từ "Hoàng Đỗ" thành "Tên mới"
- **When** người dùng nhấp nút "Hủy"
- **Then** ô Tên hiển thị được khôi phục về giá trị cũ "Hoàng Đỗ"
- **And** không có yêu cầu API cập nhật nào được gửi đi.

#### Scenario AC-08.4: Kiểm tra tính hợp lệ của Tên hiển thị (Validation)
- **Given** người dùng xóa sạch ô Tên hiển thị hoặc chỉ nhập toàn khoảng trắng
- **When** người dùng cố gắng nhấp "Lưu thay đổi"
- **Then** hệ thống chặn lại và hiển thị thông báo lỗi: "Tên hiển thị không được để trống."
- **And** không lưu dữ liệu không hợp lệ.

---

### USER STORY 9: Cấu hình Gửi Gmail & Tùy chỉnh Số Ngày Nhắc Trước tại `/settings`
> **As a** người dùng và quản trị viên hệ thống,  
> **I want** dịch vụ gửi Gmail được cấu hình tập trung an toàn và người dùng tùy chỉnh được số ngày nhắc trước,  
> **So that** thông báo được gửi đúng lịch và tuyệt đối không để lộ thông tin xác thực Gmail ra ngoài.

#### Scenario AC-09.1: Phân quyền giao diện Cấu hình Gmail Sender dành cho Admin (PO-DECISION-01 ĐÃ CHỐT)
- **Given** người dùng có vai trò quản trị viên (`app_role === 'CATALOG_ADMIN'`) truy cập `/settings`
- **When** mở phân khu "Nhắc lịch & Thông báo Email"
- **Then** hiển thị form "Cấu hình Gmail Hệ thống (Admin)" gồm:
  - Địa chỉ email gửi (`senderEmail`)
  - Tên người gửi (`senderName`)
  - Mật khẩu ứng dụng Gmail (`appPassword` dạng password masked)
  - Nút "Lưu cấu hình Gmail" và nút "Gửi email thử nghiệm"
- **When** tài khoản người dùng thông thường (`app_role === 'USER'`) truy cập phân khu này
- **Then** form cấu hình Admin bị ẩn hoàn toàn, người dùng thường chỉ nhìn thấy dòng trạng thái dịch vụ: "Dịch vụ gửi thông báo Gmail: Đang hoạt động".

#### Scenario AC-09.2: Bảo mật tuyệt đối thông tin xác thực Gmail (Zero Leak)
- **Given** quản trị viên đã lưu mật khẩu ứng dụng Gmail trên hệ thống
- **When** kiểm tra mã nguồn HTML, DOM inspector và các API responses trả về client
- **Then** trường mật khẩu ứng dụng được che hoàn toàn (hoặc để trống khi hiển thị lại form)
- **And** API tuyệt đối không trả về mật khẩu hay token xác thực ở dạng văn bản rõ (plaintext)
- **And** log hệ thống không ghi lại mật khẩu ứng dụng.

#### Scenario AC-09.3: Tùy chỉnh và lưu danh sách số ngày nhắc trước hợp lệ (1 đến 90 ngày)
- **Given** người dùng đang có các mốc nhắc `14, 7, 1`
- **When** người dùng thêm mốc `30` ngày và xóa mốc `14` ngày (danh sách mới: `30, 7, 1`) và nhấp "Lưu cài đặt nhắc lịch"
- **Then** hệ thống gọi API lưu cấu hình mốc nhắc thành công
- **And** hiển thị thông báo "Đã cập nhật các mốc nhắc lịch trước."
- **And** worker nhắc lịch tự động tính toán lại các mốc `due_at` theo danh sách mới cho các sự kiện sắp tới.

#### Scenario AC-09.4: Chặn giá trị số ngày nhắc trước không hợp lệ
- **Given** người dùng đang thêm mốc ngày nhắc trước
- **When** người dùng cố tình nhập giá trị `0`, `-5` hoặc `120` (vượt quá 90 ngày)
- **Then** form báo lỗi: "Số ngày nhắc trước phải là số nguyên từ 1 đến 90 ngày."
- **And** không cho phép lưu mốc không hợp lệ.

---

### USER STORY 10: Tái Cấu trúc Bố cục Trang Cài đặt `/settings` Gọn gàng & Khoa học
> **As a** người dùng điều hướng trong trang Cài đặt,  
> **I want** giao diện `/settings` được chia thành các nhóm chức năng rõ ràng, dễ nhìn,  
> **So that** tôi tìm kiếm và quản lý các thiết lập riêng tư, dữ liệu và tài khoản một cách nhẹ nhàng.

#### Scenario AC-10.1: Bố cục 4 phân khu chuẩn mực trên `/settings`
- **Given** người dùng truy cập trang `/settings`
- **When** trang tải xong
- **Then** nội dung trang được cấu trúc thành 4 card phân khu tách biệt, bo góc thẩm mỹ:
  - **Phân khu 1**: "Thông tin tài khoản" (Tên hiển thị sửa được; Email, Vai trò, Ngày tham gia chỉ xem)
  - **Phân khu 2**: "Nhắc lịch & Thông báo Email" (Bật/tắt email, Mốc ngày nhắc trước 1-90 ngày, Trạng thái Gmail cho user / Form cấu hình Gmail chung cho Admin)
  - **Phân khu 3**: "Quyền riêng tư & Cá nhân hóa" (Gợi ý quà tặng, Email liên kết)
  - **Phân khu 4**: "Quản trị dữ liệu & Vùng nguy hiểm" (Tải JSON/CSV, Yêu cầu xóa tài khoản)
- **And** giao diện responsive hoàn hảo trên cả máy tính lẫn điện thoại di động (375px).

---

## 5. MA TRẬN TRUY VẾT & ĐỘ PHỦ YÊU CẦU (TRACEABILITY MATRIX)

| Yêu cầu từ PO & Task EVT-06 | Tiêu chí Nghiệm thu (AC) | Thành phần UI / API tương ứng | Kiểm thử Xác minh |
|---|---|---|---|
| **Bỏ hẳn banner hồng nhắc email trên `/events`** | **AC-01.1** | `events/page.tsx` (gỡ bỏ `.event-reminders`) | Kiểm tra DOM không có `.event-reminders` |
| **Bảo toàn cài đặt nhắc email tại `/settings`** | **AC-01.2** | `settings/page.tsx` (`/api/settings/privacy`) | Toggle checkbox, kiểm tra API lưu thành công |
| **Thẻ sự kiện bo góc, hover:-translate-y-1, shadow-lg, 300ms** | **AC-02.1** | `events/page.tsx` (Card styling) | Kiểm tra thuộc tính CSS hover, transition 300ms |
| **Thẻ có hành vi click thật (không fake hover)** | **AC-02.2** | `events/page.tsx` (Link profile, Complete, Unlink, CTA) | Kích hoạt từng nút, kiểm tra điều hướng & mutate |
| **Stagger slide-up/fade ~100ms khi vào trang / đổi lọc thời gian** | **AC-03.1** | `events/page.tsx` (Framer motion / CSS stagger) | Đổi dropdown thời gian, kiểm tra delay tuần tự |
| **Tôn trọng `prefers-reduced-motion`** | **AC-03.2** | `events/page.tsx` (Media query reduced motion) | Giả lập reduced motion, kiểm tra tắt toàn bộ animation |
| **Nút Thêm sự kiện có pending ngắn, mở Drawer từ phải** | **AC-04.1** | `events/page.tsx` (Drawer component) | Nhấp nút, kiểm tra Drawer trượt vào, backdrop blur |
| **Đóng Drawer bằng Escape / Backdrop, khôi phục focus** | **AC-04.2** | Drawer component (Focus trap & return focus) | Nhấn Escape, kiểm tra focus quay về nút kích hoạt |
| **Bảo toàn URL trực tiếp `/events/new`** | **AC-04.3** | `events/new/page.tsx` / App router | Truy cập trực tiếp URL, kiểm tra form tải đầy đủ |
| **Form floating labels** | **AC-05.1** | Form input component | Focus vào input, kiểm tra label nổi lên trên |
| **Accordion ngày theo kiểu lặp** | **AC-05.2** | Date selector component | Đổi kiểu lặp, kiểm tra hiển thị đúng nhóm input |
| **Tag người liên quan đổi màu/scale/icon + sang ✓** | **AC-05.3** | Participant pills component | Nhấp chọn pill, kiểm tra class đổi màu, icon `✓` |
| **Popup Quản lý loại dịp hiển thị 5 loại mặc định cố định** | **AC-06.1** | Modal loại dịp (`EventTypesModal`) | Mở modal, kiểm tra 5 loại mặc định không có nút xóa |
| **Tạo mới loại dịp tùy chỉnh** | **AC-06.2** | `POST /api/event-types` | Tạo loại mới, kiểm tra xuất hiện trong dropdown |
| **Chặn trùng tên loại dịp (case-insensitive)** | **AC-06.3** | `POST /api/event-types` validation | Nhập tên trùng, kiểm tra báo lỗi 400 |
| **Đổi tên loại dịp tùy chỉnh** | **AC-06.4** | `PATCH /api/event-types/{id}` | Đổi tên, kiểm tra cập nhật trên thẻ sự kiện |
| **Chặn xóa loại dịp đang có sự kiện (PO-DECISION-03, bỏ remap)** | **AC-06.5** | `DELETE /api/event-types/{id}` validation | Xóa loại đang dùng, kiểm tra chặn và báo lỗi chuyển sự kiện |
| **Xóa loại dịp rỗng thành công** | **AC-06.6** | `DELETE /api/event-types/{id}` | Xóa loại rỗng, kiểm tra xóa thành công |
| **Phân lập Tenant Isolation cho loại tùy chỉnh** | **AC-06.7** | Multi-tenant context & SQL RLS | User A tạo, User B không thấy |
| **Đặt tab Quà Tặng ngay dưới Sự kiện trên Desktop Sidebar** | **AC-07.1** | `src/components/app-shell.tsx` (`userNavItems`) | Kiểm tra vị trí tab Quà Tặng đứng thứ 4 ngay dưới Sự kiện |
| **Đặt tab Quà Tặng ngay dưới Sự kiện trên Mobile Dock 375px** | **AC-07.2** | `src/components/app-shell.tsx` (Mobile dock nav) | Kiểm tra vị trí tab Quà Tặng đứng ngay dưới Sự kiện trên mobile |
| **Xem thông tin tài khoản (Tên sửa được; Email/Role/Ngày tạo chỉ xem - PO-DECISION-02)** | **AC-08.1** | `settings/page.tsx` / API user session | Kiểm tra hiển thị đủ 4 trường, đúng quyền xem/sửa |
| **Chỉnh sửa và lưu thành công Tên hiển thị** | **AC-08.2** | `settings/page.tsx` (`PATCH /api/account/profile`) | Thao tác nhập tên mới hợp lệ, bấm Lưu, kiểm tra cập nhật và toast |
| **Hủy bỏ chỉnh sửa Tên hiển thị** | **AC-08.3** | `settings/page.tsx` (Form state cancel) | Bấm nút Hủy, kiểm tra form quay về giá trị ban đầu, không gọi API |
| **Kiểm tra tính hợp lệ của Tên hiển thị (Validation 1-255 ký tự)** | **AC-08.4** | `settings/page.tsx` (`PATCH /api/account/profile` validation) | Nhập tên rỗng hoặc vượt 255 ký tự, kiểm tra thông báo lỗi validation |
| **Admin cấu hình Gmail Sender chung cho hệ thống (PO-DECISION-01)** | **AC-09.1** | `settings/page.tsx` (`/api/settings/email-sender`) | Đăng nhập tài khoản Admin, kiểm tra hiển thị form cấu hình Gmail SMTP |
| **Bảo mật tuyệt đối thông tin xác thực Gmail (Zero Leak)** | **AC-09.2** | `settings/page.tsx` / `/api/settings/email-sender` | Kiểm tra mask App Password, API không trả về mật khẩu gốc và không ghi log nhạy cảm |
| **Tùy chỉnh và lưu danh sách số ngày nhắc trước hợp lệ (1 đến 90 ngày)** | **AC-09.3** | `settings/page.tsx` (`/api/settings/reminders`) | Thêm/xóa mốc ngày trong khoảng 1-90 ngày, bấm Lưu thành công |
| **Chặn giá trị số ngày nhắc trước không hợp lệ (< 1 hoặc > 90 hoặc trùng lặp)** | **AC-09.4** | `settings/page.tsx` (`/api/settings/reminders` validation) | Nhập số ngoài 1-90 ngày hoặc trùng lặp, kiểm tra chặn và báo lỗi |
| **Thiết kế lại bố cục `/settings` 4 phân khu gọn gàng** | **AC-10.1** | `settings/page.tsx` (Card layout styling) | Kiểm tra cấu trúc 4 phân khu trực quan |

---

## 6. ĐỊNH NGHĨA HOÀN THÀNH CỦA BA (DEFINITION OF DONE - DOD)
- [x] Đã khóa 100% cả 3 quyết định chính thức của Chủ dự án (PO) ngày 02/11/2026 (`PO-DECISION-01..03`).
- [x] Bỏ hoàn toàn cơ chế auto-remap sự kiện sang `OTHER`, chuẩn hóa kịch bản chặn xóa loại dịp đang có sự kiện (`AC-06.5`).
- [x] Làm rõ giao diện và phân quyền Cấu hình Gmail Sender cho Admin (`AC-09.1`) và bảo mật tuyệt đối credential không lộ ra client (`AC-09.2`).
- [x] Khóa phạm vi Thông tin tài khoản: chỉ sửa Tên hiển thị, các trường Email, Role, Ngày tạo chỉ xem (`AC-08.1..08.4`).
- [x] Đã xây dựng 10 User Stories với 30 kịch bản Acceptance Criteria chuẩn Gherkin đơn trị (Given/When/Then), kiểm thử tự động được ngay (độ phủ ma trận 30/30 ACs độc lập).
- [x] Bảo toàn trọn vẹn kết quả sprint EVT-05 và hiện trạng worktree, không sửa mã nguồn hay migration.
