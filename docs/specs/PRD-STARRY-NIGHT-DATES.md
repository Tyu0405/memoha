# PRD & SPEC: MODULE CUỘC HẸN & BẦU TRỜI KÝ ỨC (STARRY NIGHT DATES)

> **Mã tài liệu**: `PRD-STARRY-NIGHT-DATES`  
> **Phiên bản**: `1.0.0` (Chính thức)  
> **Trạng thái**: `APPROVED & READY FOR ARCHITECTURE & UI/UX`  
> **Tác giả**: BA (@agent-ba)  
> **Người nhận bàn giao**: Solution Architect (SA), UI/UX Designer, Lead PM  
> **Ngày phê duyệt**: 05/11/2026  
> **Dự án**: Personal CRM Memoha  

---

## MỤC LỤC
1. [Tổng Quan & Triết Lý Sản Phẩm (Overview & Vision)](#1-tổng-quan--triết-lý-sản-phẩm)
2. [Nguyên Tắc Bất Biến & Ranh Giới (Guiding Principles & Guardrails)](#2-nguyên-tắc-bất-biến--ranh-giới)
3. [Kiến Trúc Dữ Liệu Nghiệp Vụ Lồng Nhau (Parent-Child Domain Model)](#3-kiến-trúc-dữ-liệu-nghiệp-vụ-lồng-nhau)
4. [Đặc Tả Luồng Trải Nghiệm 1: Journey Builder Form (Nhập Liệu & Chỉnh Sửa)](#4-đặc-tả-luồng-trải-nghiệm-1-journey-builder-form)
5. [Đặc Tả Luồng Trải Nghiệm 2: Starry Sky View (Bầu Trời Sao Ký Ức)](#5-đặc-tả-luồng-trải-nghiệm-2-starry-sky-view)
6. [Danh Sách User Stories & Acceptance Criteria Chi Tiết](#6-danh-sách-user-stories--acceptance-criteria-chi-tiết)
   - [US-01: Điểm Truy Cập & Điều Hướng Module Cuộc Hẹn](#us-01-điểm-truy-cập--điều-hướng-module-cuộc-hẹn)
   - [US-02: Bầu Trời Sao Ký Ức - Canvas Vũ Trụ Dark Mode & Chòm Sao](#us-02-bầu-trời-sao-ký-ức---canvas-vũ-trụ-dark-mode--chòm-sao)
   - [US-03: Tương Tác Pan, Zoom & Điều Hướng Khám Phá Bầu Trời Sao](#us-03-tương-tác-pan-zoom--điều-hướng-khám-phá-bầu-trời-sao)
   - [US-04: Tooltip Kính Mờ (Glassmorphism) Khi Hover Ngôi Sao Điểm Dừng](#us-04-tooltip-kính-mờ-glassmorphism-khi-hover-ngôi-sao-điểm-dừng)
   - [US-05: Slide-over Drawer Chi Tiết Toàn Bộ Cuộc Hẹn](#us-05-slide-over-drawer-chi-tiết-toàn-bộ-cuộc-hẹn)
   - [US-06: Khởi Tạo Cuộc Hẹn Mới & Thông Tin Tổng Thể (Parent Level)](#us-06-khởi-tạo-cuộc-hẹn-mới--thông-tin-tổng-thể-parent-level)
   - [US-07: Journey Builder Form - Lịch Trình Dọc & Accordion 2 Cột (Child Level)](#us-07-journey-builder-form---lịch-trình-dọc--accordion-2-cột-child-level)
   - [US-08: Kéo Thả (Drag & Drop) Sắp Xếp Lại Thứ Tự Điểm Dừng](#us-08-kéo-thả-drag--drop-sắp-xếp-lại-thứ-tự-điểm-dừng)
   - [US-09: Quản Lý Đa Phương Tiện (Upload Tối Đa 5 Ảnh/Video Ngắn)](#us-09-quản-lý-đa-phương-tiện-upload-tối-đa-5-ảnhvideo-ngắn)
   - [US-10: Liên Kết Người Thương (CRM Contacts) & Quà Tặng Vào Điểm Dừng](#us-10-liên-kết-người-thương-crm-contacts--quà-tặng-vào-điểm-dừng)
   - [US-11: Quản Lý & Tự Động Tổng Hợp Chi Phí (Expense Tracking)](#us-11-quản-lý--tự-động-tổng-hợp-chi-phí-expense-tracking)
   - [US-12: Ghi Chú Cảm Nghĩ Tổng Kết (Takeaway Notes) & Lưu Hành Trình](#us-12-ghi-chú-cảm-nghĩ-tổng-kết-takeaway-notes--lưu-hành-trình)
7. [Quy Tắc Nghiệp Vụ & Xử Lý Ngoại Lệ (Business Rules & Edge Cases)](#7-quy-tắc-nghiệp-vụ--xử-lý-ngoại-lệ)
8. [Ma Trận Truy Vết Nghiệp Vụ (Traceability Matrix)](#8-ma-trận-truy-vết-nghiệp-vụ)
9. [Phụ Thuộc Kỹ Thuật Bàn Giao (Technical Handoff to SA & UI/UX)](#9-phụ-thuộc-kỹ-thuật-bàn-giao)

---

## 1. TỔNG QUAN & TRIẾT LÝ SẢN PHẨM

### 1.1 Mục Tiêu & Bối Cảnh
Trong hệ sinh thái **Personal CRM Memoha**, việc gìn giữ và nuôi dưỡng các mối quan hệ sâu sắc không chỉ dừng lại ở các thông tin tĩnh như danh bạ (`/relationships`) hay các dịp kỷ niệm thường niên (`/events`). Những khoảnh khắc thực sự tạo nên sự gắn kết bền chặt chính là **những cuộc hẹn thực tế ngoài đời thực (Dates / Outings / Shared Experiences)**.

Một cuộc hẹn ý nghĩa (như ngày kỷ niệm 2 năm yêu nhau, một chuyến đi trốn cuối tuần, hay một buổi sum họp gia đình ấm áp) thường không diễn ra đơn điệu tại một điểm duy nhất, mà là một **chuỗi hành trình gồm nhiều điểm dừng kế tiếp nhau**:
- Buổi sáng: Đi dạo ăn sáng tại Hồ Gươm, chụp ảnh kỷ niệm.
- Buổi chiều: Ghé tiệm gốm làm quà thủ công tặng nhau tại Bát Tràng.
- Buổi tối: Ăn tối lãng mạn bên Hồ Tây, tặng quà và cùng nhìn ngắm hoàng hôn.
- Cuối ngày: Đọng lại những cảm xúc sâu lắng, những bài học và lời nhắc nhở cho tương lai.

Module **"Cuộc Hẹn & Bầu Trời Ký Ức" (Starry Night Dates)** ra đời để đáp ứng trọn vẹn nhu cầu này với hai trải nghiệm bổ trợ hoàn hảo:
1. **Journey Builder Form**: Giúp người dùng lên kế hoạch hoặc ghi nhận lại từng chặng của hành trình một cách trực quan, mạch lạc, dễ dàng sắp xếp lại trình tự mà không bị choáng ngợp bởi một form nhập liệu phẳng dài nhàm chán.
2. **Starry Sky View**: Tái hiện toàn bộ những kỷ niệm quý giá thành một **Bầu trời sao vũ trụ dark mode thơ mộng**. Mỗi Cuộc hẹn là một **Chòm sao (Constellation)** tỏa sáng; mỗi Điểm dừng là một **Ngôi sao (Star node)** được nối liền bằng **sợi chỉ ánh sáng thời gian SVG**. Người dùng có thể tự do phóng to, thu nhỏ, bay lượn trên bầu trời ký ức của riêng mình.

---

## 2. NGUYÊN TẮC BẤT BIẾN & RANH GIỚI (GUIDING PRINCIPLES & GUARDRAILS)

### 2.1 Các Nguyên Tắc Nghiệp Vụ Cốt Lõi
1. **Cấu trúc Dữ liệu Phân Cấp Rõ Ràng (Strict Parent-Child Hierarchy)**:
   - Một Cuộc hẹn chính (Parent) chứa $N$ Điểm dừng (Child/Sub-dates) với $N \ge 1$ khi hoàn tất.
   - Không được phép tồn tại các Điểm dừng mồ côi (Orphan stops) không thuộc bất kỳ Cuộc hẹn cha nào.
2. **Trải Nghiệm Thị Giác Kép Nhưng Đồng Nhất (Dual View Consistency)**:
   - Hệ thống cung cấp nút chuyển đổi linh hoạt giữa **Bầu Trời Sao (Starry Sky View)** và **Danh Sách Dòng Thời Gian (Timeline / List View)**.
   - Mọi thay đổi dữ liệu trong Journey Builder Form lập tức được phản ánh tức thì trên cả 2 chế độ hiển thị mà không cần tải lại toàn trang.
3. **Phân Lập Dữ Liệu Tuyệt Đối (Tenant Isolation & Data Privacy)**:
   - Dữ liệu cuộc hẹn, địa điểm, hình ảnh kỷ niệm, chi phí là thông tin cực kỳ nhạy cảm và riêng tư. Chỉ có chủ sở hữu tài khoản (Tenant) mới có quyền truy cập, chỉnh sửa hoặc xóa.
   - Các liên kết Người thương (`dbo.Relatives`) và Quà tặng (`dbo.UserGifts`) gắn trong từng điểm dừng bắt buộc phải thuộc cùng tài khoản người dùng đang đăng nhập (`tenant_id / user_id`).
4. **Không Thao Túng Dữ Liệu Tài Chính (Financial Neutrality)**:
   - Tính năng ghi chú chi phí tại từng điểm dừng chỉ nhằm mục đích theo dõi cá nhân và chia sẻ minh bạch trong mối quan hệ (ai đã trả tiền / chia đều), không tích hợp cổng chuyển tiền hay lưu trữ thông tin thẻ ngân hàng.

### 2.2 Ranh Giới Cấm Của Chuyên Viên BA (Anti-Jobs)
- **Không can thiệp thiết kế bảng vật lý (Physical SQL Schema)** hoặc chỉ định engine cơ sở dữ liệu thay cho Solution Architect (SA).
- **Không viết code ứng dụng** hay tự ý cắt giảm tính năng/scope đã được người dùng và PM yêu cầu.
- **Không bỏ sót các trường hợp ngoại lệ (Edge cases)**: Xử lý triệt để các tình huống mất kết nối mạng khi tải media, lỗi khi kéo thả reorder, xử lý ngày giờ vượt múi giờ, trạng thái rỗng (empty states).
- **Tài liệu đặc tả chuẩn cấu trúc**: Toàn bộ tiêu chí nghiệm thu bắt buộc phải viết theo chuẩn Gherkin đơn trị (`Given / When / Then`) sẵn sàng để QA Tester của OpenBot thực thi kiểm thử tự động.

---

## 3. KIẾN TRÚC DỮ LIỆU NGHIỆP VỤ LỒNG NHAU (PARENT-CHILD DOMAIN MODEL)

```
+---------------------------------------------------------------------------------------+
|                                    PARENT: DateJourney                                |
|  - id: UUID (PK)                                                                      |
|  - user_id: UUID (Tenant Owner)                                                       |
|  - title: String (Tên cuộc hẹn: e.g. "Kỷ niệm 2 năm yêu nhau")                       |
|  - journey_date: Date (Ngày diễn ra tổng thể: YYYY-MM-DD)                             |
|  - status: Enum ("PLANNED", "ONGOING", "COMPLETED", "CANCELLED")                      |
|  - cover_image_url: String (Tùy chọn, ảnh bìa chòm sao)                               |
|  - takeaway_notes: Text / Markdown (Cảm nghĩ tổng kết cuối ngày, bài học sâu lắng)    |
|  - total_cost: Decimal (Tự động tính tổng từ các điểm dừng con)                       |
|  - star_color_palette: String (Mã màu chòm sao: Vàng ấm, Tím khói, Hổ phách, Xanh lam)|
|  - canvas_x, canvas_y: Float (Tọa độ tâm chòm sao trên bầu trời vũ trụ)               |
+-------------------------------------------+-------------------------------------------+
                                            | 1
                                            |
                                            | 1..N (Thứ tự: order_index ASC)
                                            v
+---------------------------------------------------------------------------------------+
|                                  CHILD: JourneyStop (Sub-date)                        |
|  - id: UUID (PK)                                                                      |
|  - journey_id: UUID (FK -> DateJourney.id)                                            |
|  - order_index: Integer (0, 1, 2... xác định thứ tự sáng/chiều/tối)                   |
|  - time_slot: Enum ("MORNING", "NOON", "AFTERNOON", "EVENING", "LATE_NIGHT", "CUSTOM") |
|  - specific_time: Time (Tùy chọn: HH:mm)                                              |
|  - location_name: String (Tên điểm đến: e.g. "Hồ Gươm", "Cà phê Giảng")               |
|  - location_address: String (Địa chỉ chi tiết / Link Google Maps)                     |
|  - expense_amount: Decimal (Số tiền đã chi tiêu, mặc định 0)                          |
|  - expense_currency: String (VND, USD... mặc định VND)                                |
|  - paid_by_type: Enum ("USER", "PARTICIPANT", "SPLIT", "OTHER")                      |
|  - paid_by_relative_id: UUID (FK tùy chọn -> Relatives.id, nếu là người thương trả)   |
|  - expense_note: String (Ghi chú thanh toán: e.g. "Người ấy mời cà phê")              |
|  - stop_notes: Text (Ghi chú chặng dừng, kỷ niệm diễn ra)                             |
+-------------------+-------------------------------+-----------------------------------+
                    | 1                             | 1
                    | 0..N                          | 0..5
                    v                               v
+-----------------------------------+   +-----------------------------------------------+
|    JourneyStopParticipants        |   |              JourneyStopMedia                 |
|  - id: UUID (PK)                  |   |  - id: UUID (PK)                              |
|  - stop_id: UUID (FK)             |   |  - stop_id: UUID (FK)                         |
|  - relative_id: UUID (FK)         |   |  - media_type: Enum ("IMAGE", "VIDEO")        |
|  - role: Enum ("MAIN", "COMPANION") | |  - media_url: String                          |
+-----------------------------------+   |  - thumbnail_url: String                      |
                    | 1                 |  - caption: String (Tối đa 200 ký tự)         |
                    | 0..N              |  - sort_order: Integer (0..4)                 |
                    v                   +-----------------------------------------------+
+-----------------------------------+
|        JourneyStopGifts           |
|  - id: UUID (PK)                  |
|  - stop_id: UUID (FK)             |
|  - gift_id: UUID (FK -> UserGifts)|
|  - is_handed_over: Boolean        |
+-----------------------------------+
```

---

## 4. ĐẶC TẢ LUỒNG TRẢI NGHIỆM 1: JOURNEY BUILDER FORM

### 4.1 Triết Lý Thiết Kế: Chống Choáng Ngợp & Linh Hoạt Tuyệt Đối
Thay vì bắt người dùng điền một biểu mẫu phẳng dài dằng dặc (Flat Form) dễ gây mệt mỏi thị giác, Journey Builder Form được tổ chức theo cấu trúc:
1. **Khối Thông Tin Chung Cuộc Hẹn (Header Parent)**: Tên cuộc hẹn, ngày diễn ra tổng thể, trạng thái hành trình.
2. **Trục Chỉ Lịch Trình Dọc (Vertical Timeline Stem)**: 
   - Một sợi chỉ dọc thanh mảnh chạy từ trên xuống dưới biểu trưng cho dòng thời gian trong ngày (Sáng $ightarrow$ Trưa $ightarrow$ Chiều $ightarrow$ Tối).
   - Trên trục chỉ dọc gắn các **Nút tròn đánh số thứ tự** hoặc **Icon khung giờ**.
3. **Thẻ Accordion Co Giãn Thông Minh (Collapsible 2-Column Accordion)**:
   - Mỗi Điểm dừng là một thẻ Accordion. Khi đóng lại, thẻ chỉ chiếm một dòng thanh thoát (Hiển thị: *Thứ tự, Giờ, Tên địa điểm, Avatar người tham gia, Thumbnail ảnh nhỏ*).
   - Khi click mở rộng, thẻ nở ra mượt mà (`duration-300 ease-in-out`, CLS = 0) và chia thành **Bố cục 2 Cột Đối Xứng**:
     - **Cột Trái (Thông tin cốt lõi & Hậu cần)**:
       - *Khung giờ & Thời gian cụ thể*: Chọn nhanh buổi (Sáng, Trưa, Chiều, Tối) và picker giờ (HH:mm).
       - *Địa điểm*: Ô nhập tên địa điểm gợi ý tự động + địa chỉ / link bản đồ.
       - *Người tham gia (Participants)*: Multi-select tìm kiếm từ danh bạ Người Thương (`dbo.Relatives`), hiển thị dạng avatar chip.
       - *Chi phí (Expense)*: Ô nhập số tiền (format hàng nghìn `150,000 đ`), dropdown chọn ai thanh toán (Tôi trả, Người ấy trả, Chia đôi).
     - **Cột Phải (Cảm xúc & Quà tặng)**:
       - *Upload Media (Tối đa 5 mục)*: Vùng kéo thả tải ảnh/video ngắn, có thanh tiến trình tải lên, hiển thị lưới thumbnail 5 ô trực quan kèm nút xóa `(X)` và nút phóng to xem thử.
       - *Liên kết Quà tặng (Gift Linking)*: Dropdown tìm kiếm từ danh sách quà tặng trong kho (`dbo.UserGifts`) để ghi nhận món quà được trao tại điểm dừng này.
4. **Kéo Thả Sắp Xếp Trình Tự (Drag & Drop Reordering)**:
   - Mỗi thẻ Accordion có tay cầm (Drag Handle icon `GripVertical`). Người dùng có thể kéo thả để đổi chỗ các điểm dừng một cách tự nhiên.
   - Khi thả thẻ, hệ thống tự động tính toán lại `order_index` và cập nhật đường nối trên trục dọc.
5. **Khối Takeaway Notes Cuối Ngày (Footer Parent)**:
   - Nằm ở cuối cùng của lịch trình, trường Textarea lớn hỗ trợ định dạng Markdown/Rich Text để người dùng viết lại cảm xúc, dư vị khó quên hoặc những kỷ niệm bất ngờ của toàn bộ cuộc hẹn.

---

## 5. ĐẶC TẢ LUỒNG TRẢI NGHIỆM 2: STARRY SKY VIEW (BẦU TRỜI SAO KÝ ỨC)

### 5.1 Bối Cảnh Thị Giác & Bầu Trời Không Gian Vũ Trụ
- **Tone Màu Chủ Đạo**: Không gian vũ trụ huyền ảo sâu thẳm (Deep Space Dark Mode: dải màu từ `#030712` qua `#0B0F19` tới `#111827`).
- **Hạt Tinh Cầu Lấp Lánh (Starlight Canvas Engine)**:
  - Nền Canvas HTML5 / WebGL nhẹ nhàng kết xuất các chấm sao li ti ngẫu nhiên với các cấp độ phát sáng và hiệu ứng lấp lánh (Twinkle animation).
  - Vùng mây tinh vân (Nebula glow) mờ ảo với sắc thái tím pastel và xanh dạ quang dịu mắt, không gây mỏi mắt khi quan sát lâu.

### 5.2 Ngôn Ngữ Hình Ảnh: Chòm Sao & Ngôi Sao Ký Ức
1. **Chòm Sao (Constellation - Đại diện cho Parent Date)**:
   - Mỗi Cuộc hẹn chính tạo thành một quần thể chòm sao độc lập trên bầu trời.
   - Tâm chòm sao có nhãn văn bản tinh tế (Tên cuộc hẹn + Ngày tổ chức: e.g. *"Kỷ niệm 2 năm • 14/02/2026"*).
2. **Ngôi Sao Phát Sáng (Star Nodes - Đại diện cho Child Sub-date)**:
   - Mỗi điểm dừng là một điểm sáng hình ngôi sao (Star node) với hiệu ứng quầng sáng lan tỏa (Radial glow pulsing).
   - Kích thước ngôi sao tỷ lệ thuận với số lượng media hoặc mức độ chi tiết của điểm dừng.
   - Màu sắc ngôi sao chuyển biến nhẹ nhàng theo buổi:
     - Sáng: Sắc vàng ban mai ấm áp (`#FDE047` / Gold).
     - Trưa/Chiều: Sắc hổ phách rực rỡ (`#F97316` / Amber).
     - Tối: Sắc tím huyền bí hoặc xanh dạ quang (`#A855F7` / Emerald Nebula).
3. **Sợi Chỉ Thời Gian Nối Sao (SVG Constellation Paths)**:
   - Các ngôi sao trong cùng một chòm sao được liên kết tuần tự theo `order_index` bằng đường cong Bézier hoặc đường thẳng SVG thanh mảnh.
   - Hiệu ứng ánh sao chạy dọc sợi chỉ (Shooting starlight / Dash flow animation) biểu thị hướng đi của hành trình từ điểm bắt đầu đến điểm kết thúc.

### 5.3 Bộ Ba Tương Tác Cốt Lõi Trên Bầu Trời Sao
1. **Pan & Zoom Không Gian Tự Do**:
   - Người dùng có thể dùng chuột kéo rê để di chuyển (Pan) tự do khắp bầu trời sao.
   - Dùng con lăn chuột (Mouse wheel) hoặc cử chỉ chụm hai ngón tay (Pinch-to-zoom trên màn hình cảm ứng) để phóng to / thu nhỏ từ tỷ lệ toàn cảnh (Galaxy view: nhìn thấy tất cả các cuộc hẹn trong năm) đến tỷ lệ cận cảnh (Constellation view: quan sát chi tiết một cuộc hẹn).
   - Cung cấp cụm nút điều khiển cố định ở góc dưới: `[+]`, `[-]`, `[Reset View / Về Trung Tâm]`.
2. **Hover Tooltip Kính Mờ (Glassmorphism Starlight Tooltip)**:
   - Khi di chuột (Hover) hoặc chạm giữ (Tap) vào một ngôi sao bất kỳ, một bảng thông tin kính mờ nổi lên ngay cạnh ngôi sao:
     - Hiệu ứng thị giác: `backdrop-blur-md bg-white/10 dark:bg-black/50 border border-white/20 shadow-2xl rounded-2xl`.
     - Nội dung hiển thị: Ảnh bìa đại diện (Cover thumbnail), Khung giờ & Tên địa điểm, Avatar những người cùng tham gia, Icon gói quà tặng (nếu có).
3. **Click Mở Slide-over Drawer Chi Tiết**:
   - Khi click vào bất kỳ ngôi sao nào hoặc click vào tâm chòm sao, một ngăn kéo trượt (Slide-over Drawer) mở ra êm ái từ cạnh phải màn hình.
   - Drawer hiển thị toàn bộ hồ sơ chi tiết của cuộc hẹn:
     - Header cuộc hẹn, ngày diễn ra, tổng chi phí.
     - Dòng thời gian chi tiết từng điểm dừng kèm media gallery xem ảnh/video to.
     - Khối Takeaway Notes cảm nghĩ cuối ngày.
     - Nút Action `Chỉnh sửa cuộc hẹn` (Dẫn thẳng về Journey Builder Form) và nút `Chia sẻ chòm sao`.

---

## 6. DANH SÁCH USER STORIES & ACCEPTANCE CRITERIA CHI TIẾT

```
+=======================================================================================+
| TỔNG QUAN USER STORIES: MODULE CUỘC HẸN & BẦU TRỜI KÝ ỨC (STARRY NIGHT DATES)         |
+---------+-----------------------------------------------------------+-----------------+
| Mã Story| Tên User Story                                            | Số lượng ACs    |
+---------+-----------------------------------------------------------+-----------------+
| US-01   | Điểm Truy Cập & Điều Hướng Module Cuộc Hẹn                | 3 ACs           |
| US-02   | Bầu Trời Sao Ký Ức - Canvas Vũ Trụ Dark Mode & Chòm Sao   | 4 ACs           |
| US-03   | Tương Tác Pan, Zoom & Điều Hướng Khám Phá Bầu Trời Sao    | 3 ACs           |
| US-04   | Tooltip Kính Mờ (Glassmorphism) Khi Hover Ngôi Sao        | 3 ACs           |
| US-05   | Slide-over Drawer Chi Tiết Toàn Bộ Cuộc Hẹn               | 4 ACs           |
| US-06   | Khởi Tạo Cuộc Hẹn Mới & Thông Tin Tổng Thể (Parent Level) | 3 ACs           |
| US-07   | Journey Builder Form - Accordion 2 Cột (Child Level)      | 4 ACs           |
| US-08   | Kéo Thả (Drag & Drop) Sắp Xếp Lại Thứ Tự Điểm Dừng       | 3 ACs           |
| US-09   | Quản Lý Đa Phương Tiện (Upload Tối Đa 5 Ảnh/Video Ngắn)   | 4 ACs           |
| US-10   | Liên Kết Người Thương (CRM Contacts) & Quà Tặng           | 3 ACs           |
| US-11   | Quản Lý & Tự Động Tổng Hợp Chi Phí (Expense Tracking)     | 3 ACs           |
| US-12   | Ghi Chú Cảm Nghĩ Tổng Kết (Takeaway Notes) & Lưu Hành Trình| 3 ACs          |
+---------+-----------------------------------------------------------+-----------------+
| TỔNG CỘNG: 12 USER STORIES                                          | 40 TIÊU CHÍ AC  |
+=======================================================================================+
```

---

### US-01: Điểm Truy Cập & Điều Hướng Module Cuộc Hẹn
*Là một người dùng Memoha,*  
*Tôi muốn nhìn thấy mục "Cuộc hẹn" trên thanh điều hướng và dễ dàng chuyển đổi qua lại giữa Bầu trời sao và Danh sách thông thường,*  
*Để tôi có thể bắt đầu khám phá hành trình kỷ niệm của mình một cách thuận tiện nhất.*

- **AC-01.1: Hiển thị tab "Cuộc Hẹn" trên AppShell Sidebar Navigation**
  - **Given** người dùng đã đăng nhập vào hệ thống và đang ở bất kỳ trang nào,
  - **When** quan sát thanh điều hướng Sidebar bên trái màn hình Desktop,
  - **Then** mục "Cuộc Hẹn" (với icon `Sparkles` hoặc `Compass`) hiển thị rõ ràng trong danh sách menu chính,
  - **And** khi click vào mục này, hệ thống điều hướng trực tiếp tới URL `/dates`.

- **AC-01.2: Bộ chuyển đổi chế độ xem kép (Starry Sky View vs Timeline List View)**
  - **Given** người dùng đang ở trang `/dates`,
  - **When** quan sát thanh công cụ ở góc trên cùng bên phải,
  - **Then** hiển thị cụm nút chuyển đổi (Segmented Control / View Switcher) gồm hai tùy chọn: "Bầu Trời Sao" (icon `Sparkles`) và "Danh Sách Lịch Trình" (icon `ListOrdered`),
  - **And** mặc định hệ thống hiển thị chế độ "Bầu Trời Sao", chuyển đổi mượt mà không tải lại trang khi người dùng bấm chọn.

- **AC-01.3: Nút Primary CTA "+ Tạo cuộc hẹn mới"**
  - **Given** người dùng đang ở trang `/dates` ở bất kỳ chế độ hiển thị nào,
  - **When** người dùng click vào nút Primary CTA `+ Tạo cuộc hẹn mới`,
  - **Then** hệ thống mở Journey Builder Form tại route `/dates/new` (hoặc mở Modal hành trình toàn màn hình), cho phép người dùng bắt đầu thiết lập cuộc hẹn mới.

---

### US-02: Bầu Trời Sao Ký Ức - Canvas Vũ Trụ Dark Mode & Chòm Sao
*Là một người dùng Memoha,*  
*Tôi muốn nhìn thấy toàn bộ các cuộc hẹn trong đời mình được biến hóa thành những chòm sao lấp lánh trên nền vũ trụ tối sâu thẳm,*  
*Để tôi cảm nhận được giá trị cảm xúc thiêng liêng và tính thẩm mỹ ấm áp của từng khoảnh khắc gắn kết.*

- **AC-02.1: Khởi tạo Canvas bầu trời vũ trụ Dark Mode**
  - **Given** người dùng truy cập vào `/dates` ở chế độ "Bầu Trời Sao",
  - **When** trang tải hoàn tất,
  - **Then** màn hình hiển thị toàn cảnh không gian vũ trụ dark mode (mã màu nền `#030712` kết hợp hiệu ứng gradient mây tinh vân),
  - **And** các hạt sao ngẫu nhiên (ambient twinkling stars) hiển thị lung linh với hiệu ứng nhấp nháy êm dịu, không gây giật lag (đạt $\ge 60$ FPS).

- **AC-02.2: Hiển thị các Chòm sao (Constellations) đại diện cho Cuộc hẹn**
  - **Given** người dùng có $M$ cuộc hẹn đã lưu trong hệ thống ($M \ge 1$),
  - **When** Canvas bầu trời được vẽ,
  - **Then** mỗi cuộc hẹn hiển thị thành một chòm sao độc lập, gồm một cụm các Ngôi sao (Star nodes) đại diện cho các điểm dừng trong cuộc hẹn,
  - **And** phía dưới tâm chòm sao có nhãn chữ thanh nhã hiển thị Tên cuộc hẹn (e.g. *"Kỷ niệm 2 năm"*) và Ngày diễn ra (`DD/MM/YYYY`).

- **AC-02.3: Sợi chỉ thời gian SVG kết nối các Ngôi sao điểm dừng**
  - **Given** một cuộc hẹn có $N$ điểm dừng ($N \ge 2$),
  - **When** chòm sao hiển thị trên Canvas,
  - **Then** một đường path SVG nét thanh nối liền liên tục từ Ngôi sao thứ 1 đến Ngôi sao thứ $N$ theo đúng thứ tự thời gian (`order_index`),
  - **And** có hiệu ứng vệt sáng phát quang (Starlight trail glow) chuyển động chậm rãi dọc theo đường nối để chỉ dẫn dòng thời gian trong ngày.

- **AC-02.4: Trạng thái rỗng (Empty State) khi chưa có cuộc hẹn nào**
  - **Given** tài khoản người dùng chưa tạo bất kỳ cuộc hẹn nào trong hệ thống,
  - **When** người dùng mở Bầu Trời Sao `/dates`,
  - **Then** màn hình hiển thị một bầu trời đêm thanh bình với ánh trăng khuyết và thông điệp ấm áp: *"Bầu trời ký ức của bạn đang chờ những vì sao đầu tiên thắp sáng. Hãy tạo cuộc hẹn đáng nhớ đầu tiên!"*,
  - **And** nút bấm nổi bật `+ Tạo vì sao đầu tiên` nằm ngay chính giữa màn hình.

---

### US-03: Tương Tác Pan, Zoom & Điều Hướng Khám Phá Bầu Trời Sao
*Là một người dùng Memoha,*  
*Tôi muốn tự do kéo rê và phóng to thu nhỏ bầu trời vũ trụ,*  
*Để tôi có thể ngắm nhìn toàn cảnh các chòm sao hoặc tập trung soi rọi vào một cuộc hẹn cụ thể.*

- **AC-03.1: Kéo rê di chuyển (Pan) trên Canvas bầu trời**
  - **Given** người dùng đang ở chế độ xem Bầu Trời Sao,
  - **When** người dùng nhấn giữ chuột trái và rê chuột (hoặc dùng một ngón tay vuốt trên màn hình cảm ứng di động),
  - **Then** toàn bộ khung nhìn vũ trụ di chuyển mượt mà theo đúng hướng kéo của người dùng với độ trễ (latency) $< 16	ext{ms}$, con trỏ chuột chuyển sang biểu tượng bàn tay nắm (`cursor-grabbing`).

- **AC-03.2: Phóng to / Thu nhỏ (Zoom In / Zoom Out) đa mức độ**
  - **Given** người dùng đang quan sát các chòm sao trên Canvas,
  - **When** người dùng lăn con lăn chuột (Mouse wheel) hoặc thực hiện cử chỉ chụm/tách 2 ngón tay (Pinch-to-zoom),
  - **Then** Canvas phóng to hoặc thu nhỏ mượt mà quanh vị trí con trỏ chuột trong khoảng giới hạn an toàn từ $0.4	imes$ (Toàn cảnh bao quát) đến $2.5	imes$ (Cận cảnh chi tiết từng điểm dừng),
  - **And** kích thước nhãn chữ và ngôi sao tự động điều chỉnh độ mờ (opacity) và tỷ lệ để tránh chồng chéo rối mắt.

- **AC-03.3: Cụm nút điều khiển cố định (Floating View Controls)**
  - **Given** Canvas bầu trời đang hiển thị,
  - **When** quan sát góc dưới cùng bên phải màn hình,
  - **Then** hiển thị cụm nút điều khiển nổi gồm: `[+]` (Phóng to 20%), `[-]` (Thu nhỏ 20%) và `[Trọng Tâm]` (Reset view về tọa độ gốc $1.0	imes$ bao quát toàn bộ các chòm sao hiện có).

---

### US-04: Tooltip Kính Mờ (Glassmorphism) Khi Hover Ngôi Sao Điểm Dừng
*Là một người dùng Memoha,*  
*Tôi muốn nhìn thấy thông tin tóm tắt nhanh của một điểm dừng khi di chuột qua ngôi sao,*  
*Để tôi có thể hồi tưởng ngay địa điểm, người đồng hành và khoảnh khắc đẹp mà không cần rời mắt khỏi bầu trời.*

- **AC-04.1: Kích hoạt Tooltip kính mờ khi rê chuột vào Star Node**
  - **Given** người dùng đang xem một chòm sao trên Bầu Trời Sao,
  - **When** người dùng rê chuột (hover) vào một Ngôi sao điểm dừng (hoặc tap nhẹ trên mobile),
  - **Then** ngôi sao đó phát sáng rực rỡ hơn (Scale $1.2	imes$, tăng cường quầng hào quang radial glow),
  - **And** một thẻ Tooltip hiệu ứng kính mờ (Glassmorphism: viền phản chiếu ánh sáng nhẹ, nền mờ đục `backdrop-blur-md`) lập tức xuất hiện ngay phía trên ngôi sao.

- **AC-04.2: Nội dung hiển thị trong Tooltip tóm tắt**
  - **Given** Tooltip kính mờ đang mở cho một điểm dừng,
  - **When** người dùng quan sát nội dung thẻ,
  - **Then** thẻ hiển thị cô đọng 4 trường thông tin:
    1. *Ảnh bìa chặng dừng (Thumbnail cover)*: Bo góc mềm mại (nếu có upload ảnh/video).
    2. *Thời gian & Buổi*: (VD: *"Sáng • 09:30"*).
    3. *Địa điểm*: Tên địa điểm in đậm (VD: *"Hồ Gươm"*).
    4. *Người đồng hành & Quà tặng*: Cụm avatar nhỏ các người thương cùng biểu tượng hộp quà (nếu có quà tặng liên kết).

- **AC-04.3: Tự động ẩn và giữ ổn định vị trí trên mép màn hình**
  - **Given** người dùng di chuyển con trỏ chuột ra khỏi phạm vi ngôi sao,
  - **When** con trỏ rời đi,
  - **Then** Tooltip biến mất êm dịu (fade-out 150ms),
  - **And** nếu ngôi sao nằm sát mép trên hoặc mép cạnh màn hình, Tooltip tự động lật ngược vị trí xuống dưới hoặc sang bên đối diện để không bị che khuất khỏi khung nhìn (auto flip boundary detection).

---

### US-05: Slide-over Drawer Chi Tiết Toàn Bộ Cuộc Hẹn
*Là một người dùng Memoha,*  
*Tôi muốn click vào ngôi sao hoặc chòm sao để mở ra trang chi tiết toàn diện của cuộc hẹn,*  
*Để tôi có thể xem lại toàn bộ câu chuyện hành trình, thư viện ảnh kỷ niệm và cảm nghĩ tổng kết cuối ngày.*

- **AC-05.1: Mở Slide-over Drawer từ cạnh phải màn hình**
  - **Given** người dùng đang ở Bầu Trời Sao,
  - **When** người dùng click chuột vào bất kỳ ngôi sao nào hoặc click vào tên của một chòm sao,
  - **Then** một ngăn kéo trượt (Slide-over Drawer) có chiều rộng linh hoạt (khoảng 480px trên Desktop, full màn hình trên Mobile) trượt ra mượt mà từ mép phải màn hình,
  - **And** nền phía sau phủ một lớp làm mờ nhẹ (Backdrop dim) nhưng vẫn giữ được nét thơ mộng của bầu trời đêm.

- **AC-05.2: Hiển thị đầy đủ thông tin Parent & Dòng thời gian các chặng**
  - **Given** Slide-over Drawer đã mở,
  - **When** người dùng cuộn xem nội dung,
  - **Then** phần đầu Drawer hiển thị: Tên cuộc hẹn, Ngày tổ chức, Tổng chi phí tính toán tự động,
  - **And** phần thân Drawer hiển thị danh sách các điểm dừng dạng dòng thời gian dọc, hiển thị chi tiết: Giờ, Địa điểm, Danh sách người tham gia, Quà đã trao, Ghi chú chặng dừng, và Thư viện ảnh/video dạng lưới xem trước.

- **AC-05.3: Xem ảnh/video phóng to (Lightbox Preview)**
  - **Given** người dùng đang xem các ảnh kỷ niệm trong Drawer,
  - **When** click vào một ảnh hoặc video bất kỳ của điểm dừng,
  - **Then** trình xem ảnh toàn màn hình (Lightbox Modal) mở ra cho phép xem ảnh với độ phân giải cao, hỗ trợ chuyển ảnh kế tiếp bằng phím mũi tên hoặc nút Next/Prev.

- **AC-05.4: Nút điều hướng "Chỉnh sửa cuộc hẹn" & Đóng Drawer**
  - **Given** người dùng muốn sửa đổi nội dung cuộc hẹn từ Drawer,
  - **When** click vào nút `Chỉnh sửa cuộc hẹn` ở góc trên Drawer,
  - **Then** hệ thống chuyển hướng ngay tới Journey Builder Form của cuộc hẹn đó (`/dates/[id]/edit`),
  - **And** người dùng có thể đóng Drawer bất kỳ lúc nào bằng nút `(X)`, bấm phím `Esc` hoặc bấm vào vùng backdrop bên ngoài.

---

### US-06: Khởi Tạo Cuộc Hẹn Mới & Thông Tin Tổng Thể (Parent Level)
*Là một người dùng Memoha,*  
*Tôi muốn nhập các thông tin ban đầu của cuộc hẹn như tên chủ đề và ngày tổ chức,*  
*Để tạo ra chiếc khung vững chắc cho toàn bộ hành trình trải nghiệm.*

- **AC-06.1: Nhập tiêu đề tên cuộc hẹn (Parent Title)**
  - **Given** người dùng đang ở giao diện tạo cuộc hẹn mới (`/dates/new`),
  - **When** nhập liệu vào trường "Tên cuộc hẹn",
  - **Then** hệ thống chấp nhận chuỗi ký tự độ dài từ 2 đến 120 ký tự (e.g. *"Kỷ niệm 2 năm yêu nhau"*, *"Chuyến đi trốn Đà Lạt"*),
  - **And** hiển thị cảnh báo lỗi màu đỏ nếu để trống: *"Vui lòng nhập tên cuộc hẹn để tạo chòm sao ký ức"*.

- **AC-06.2: Chọn ngày diễn ra cuộc hẹn (Journey Date)**
  - **Given** trường "Ngày diễn ra" hiển thị trên form,
  - **When** người dùng chọn ngày qua Date Picker,
  - **Then** hệ thống chấp nhận cả ngày trong quá khứ (để ghi lại kỷ niệm cũ) lẫn ngày hôm nay hoặc tương lai (để lên kế hoạch hẹn hò sắp tới),
  - **And** mặc định gợi ý là ngày hiện tại (`current date`).

- **AC-06.3: Chọn bảng màu sắc thái chòm sao (Color Theme)**
  - **Given** phần thiết lập giao diện chòm sao,
  - **When** người dùng lựa chọn một trong 4 phong cách màu sắc: *Vàng Ban Mai (Golden Sun)*, *Tím Huyền Bí (Nebula Purple)*, *Hổ Phách Ấm Áp (Amber Glow)*, hoặc *Xanh Dạ Quang (Emerald Aurora)*,
  - **Then** màu sắc của các ngôi sao và đường nối SVG trong bản xem trước lập tức đổi màu tương ứng với chủ đề đã chọn.

---

### US-07: Journey Builder Form - Lịch Trình Dọc & Accordion 2 Cột (Child Level)
*Là một người dùng Memoha,*  
*Tôi muốn thêm nhiều điểm dừng với thẻ Accordion 2 cột mở rộng mượt mà,*  
*Để tôi nhập liệu từng chặng dừng thật chi tiết mà không bị rối mắt.*

- **AC-07.1: Thêm mới điểm dừng qua nút "+ Thêm điểm dừng"**
  - **Given** người dùng đang thao tác trên Journey Builder Form,
  - **When** click vào nút `+ Thêm điểm dừng` trên trục lịch trình dọc,
  - **Then** một thẻ Accordion điểm dừng mới được sinh ra ở cuối danh sách với thứ tự tự động tăng (`order_index = N`),
  - **And** thẻ mới tự động mở rộng (Expand) và cuộn màn hình nhẹ nhàng đến vị trí thẻ vừa tạo.

- **AC-07.2: Đóng/Mở thẻ Accordion mượt mà (Zero CLS)**
  - **Given** danh sách có nhiều điểm dừng,
  - **When** người dùng click vào thanh tiêu đề của một thẻ Accordion,
  - **Then** thẻ chuyển đổi trạng thái giữa Thu gọn (Collapsed - chỉ hiện thanh tóm tắt 48px) và Mở rộng (Expanded - hiện đầy đủ 2 cột),
  - **And** hiệu ứng chuyển đổi chiều cao diễn ra mượt mà (`transition-all duration-300 ease-in-out`), không làm giật khung hình của trang.

- **AC-07.3: Bố cục Cột Trái - Thông tin Hậu cần & Thời gian**
  - **Given** một thẻ Accordion đang ở trạng thái Mở rộng,
  - **When** người dùng thao tác ở Cột Trái,
  - **Then** hiển thị đầy đủ các trường:
    1. *Dropdown Khung giờ*: Lựa chọn giữa Sáng, Trưa, Chiều, Tối, Đêm muộn hoặc Tự chọn giờ cụ thể (`HH:mm`).
    2. *Input Địa điểm*: Ô nhập tên điểm đến (bắt buộc, 2–150 ký tự) và địa chỉ chi tiết/link bản đồ.
    3. *Chọn Người tham gia*: Dropdown đa chọn tìm kiếm từ danh bạ Người Thương.
    4. *Chi phí*: Nhập số tiền chi tiêu và người thanh toán.

- **AC-07.4: Xóa điểm dừng an toàn kèm xác nhận**
  - **Given** một thẻ điểm dừng đang tồn tại,
  - **When** người dùng bấm vào biểu tượng thùng rác `Xóa điểm dừng`,
  - **Then** hệ thống hiển thị popover xác nhận: *"Bạn có chắc muốn xóa điểm dừng này cùng các ảnh liên quan?"*,
  - **And** khi xác nhận xóa, thẻ đó biến mất êm ái, hệ thống tự động đánh số lại thứ tự các thẻ còn lại từ $1$ đến $N-1$.

---

### US-08: Kéo Thả (Drag & Drop) Sắp Xếp Lại Thứ Tự Điểm Dừng
*Là một người dùng Memoha,*  
*Tôi muốn dùng chuột cầm kéo điểm dừng lên xuống để thay đổi trình tự hành trình,*  
*Để lịch trình luôn phản ánh chính xác chuỗi hoạt động từ sáng đến tối.*

- **AC-08.1: Tay cầm kéo thả (Drag Handle) trực quan**
  - **Given** danh sách có từ 2 điểm dừng trở lên trên Journey Builder Form,
  - **When** người dùng quan sát góc trái thanh tiêu đề mỗi thẻ Accordion,
  - **Then** hiển thị biểu tượng tay cầm kéo thả (icon `GripVertical`), khi rê chuột vào con trỏ đổi sang dạng bàn tay nắm (`cursor-grab`).

- **AC-08.2: Trải nghiệm kéo thả mượt mà & Đánh dấu vị trí thả (Drop Indicator)**
  - **Given** người dùng nhấn giữ chuột vào tay cầm của một thẻ và kéo lên hoặc xuống,
  - **When** thẻ đang được di chuyển,
  - **Then** thẻ đó nổi nhẹ lên với bóng đổ mềm (`shadow-xl opacity-90 scale-[1.02]`),
  - **And** các thẻ khác dạt ra để lộ một đường chỉ dẫn màu phát sáng (Drop indicator line) báo hiệu vị trí sẽ thả vào.

- **AC-08.3: Cập nhật lại thứ tự (`order_index`) tức thời sau khi thả**
  - **Given** người dùng thả thẻ vào vị trí mới (ví dụ: chuyển điểm dừng Buổi chiều lên trước Buổi sáng),
  - **When** chuột được nhả ra,
  - **Then** thẻ hạ cánh êm ái vào vị trí mới,
  - **And** số thứ tự hiển thị trên trục thời gian tự động cập nhật lại (`order_index` được tính toán lại từ $0$ đến $N-1$),
  - **And** dữ liệu thứ tự mới được ghi nhận vào trạng thái form sẵn sàng để lưu.

---

### US-09: Quản Lý Đa Phương Tiện (Upload Tối Đa 5 Ảnh/Video Ngắn)
*Là một người dùng Memoha,*  
*Tôi muốn tải lên tối đa 5 bức ảnh hoặc video ngắn cho mỗi điểm dừng,*  
*Để lưu giữ sống động những khoảnh khắc đẹp nhất tại chặng dừng đó.*

- **AC-09.1: Vùng upload kéo thả đa phương tiện tại Cột Phải Accordion**
  - **Given** người dùng đang ở Cột Phải của thẻ điểm dừng,
  - **When** người dùng kéo thả file ảnh/video từ máy tính vào vùng upload (hoặc bấm nút `+ Tải ảnh/video`),
  - **Then** hệ thống tiếp nhận các định dạng ảnh hợp lệ (`JPG`, `PNG`, `WEBP`, `HEIC`) và video ngắn (`MP4`, `MOV`),
  - **And** hiển thị thanh tiến trình tải lên (Progress bar) cho từng tệp tin.

- **AC-09.2: Giới hạn nghiêm ngặt tối đa 5 media cho mỗi điểm dừng**
  - **Given** một điểm dừng đã có sẵn 5 tệp media đã tải lên,
  - **When** người dùng cố gắng kéo thêm tệp thứ 6 vào,
  - **Then** hệ thống chặn hành động và hiển thị Toast thông báo: *"Mỗi điểm dừng chỉ lưu tối đa 5 khoảnh khắc đẹp nhất để giữ sự tinh đọng"*,
  - **And** nút upload chuyển sang trạng thái Disabled (`Đã đủ 5/5`).

- **AC-09.3: Ràng buộc dung lượng tệp tin (File Size Validation)**
  - **Given** người dùng chọn tải lên một tệp tin,
  - **When** tệp ảnh vượt quá $10	ext{MB}$ hoặc tệp video vượt quá $30	ext{MB}$ (hoặc thời lượng video $> 30	ext{ giây}$),
  - **Then** hệ thống từ chối tải tệp và báo lỗi rõ ràng: *"Tệp [tên_tệp] vượt quá dung lượng tối đa cho phép (Ảnh $\le$ 10MB, Video $\le$ 30MB)"*.

- **AC-09.4: Xem trước thumbnail, nhập chú thích (Caption) & Xóa ảnh**
  - **Given** các tệp media đã tải lên thành công,
  - **When** hiển thị trong lưới thumbnail 5 ô vuông bo góc,
  - **Then** mỗi ô có nút `(X)` ở góc trên để xóa tệp đó ngay lập tức,
  - **And** khi bấm vào thumbnail, cho phép nhập nhanh một dòng chú thích ngắn (tối đa 200 ký tự) cho bức ảnh đó.

---

### US-10: Liên Kết Người Thương (CRM Contacts) & Quà Tặng Vào Điểm Dừng
*Là một người dùng Memoha,*  
*Tôi muốn gắn những người cùng đi và món quà đã trao vào đúng điểm dừng tương ứng,*  
*Để dữ liệu được kết nối chặt chẽ với toàn bộ hệ thống Personal CRM.*

- **AC-10.1: Chọn nhiều người tham gia (Participants Multi-select)**
  - **Given** ô "Người tham gia" tại Cột Trái thẻ điểm dừng,
  - **When** người dùng tìm kiếm theo tên hoặc biệt danh người thương (hỗ trợ tiếng Việt có dấu và không dấu),
  - **Then** danh sách dropdown nạp trực tiếp danh bạ từ bảng `dbo.Relatives` thuộc tài khoản của người dùng,
  - **And** người dùng có thể chọn 1 hoặc nhiều người; mỗi người được chọn hiển thị dạng Chip gồm Avatar tròn + Tên và nút `(x)` để gỡ bỏ.

- **AC-10.2: Liên kết quà tặng từ kho Quà tặng của Memoha**
  - **Given** ô "Món quà trao tay" tại Cột Phải thẻ điểm dừng,
  - **When** người dùng mở dropdown chọn quà tặng,
  - **Then** hệ thống nạp danh sách các món quà từ bảng `dbo.UserGifts` (ưu tiên lọc theo những người thương đã được chọn ở bước trên),
  - **And** cho phép người dùng chọn món quà đã chuẩn bị để gắn vào chặng dừng này.

- **AC-10.3: Tự động đánh dấu trạng thái quà đã tặng (Auto Gift Handover)**
  - **Given** một món quà có trạng thái `READY` hoặc `ORDERED` được liên kết vào điểm dừng,
  - **When** cuộc hẹn được đánh dấu trạng thái hoàn thành (`COMPLETED`),
  - **Then** hệ thống tự động cập nhật trạng thái món quà đó sang `GIVEN` (Đã tặng) kèm ngày trao bằng chính ngày của cuộc hẹn, đồng bộ tức thì vào kho Quà tặng.

---

### US-11: Quản Lý & Tự Động Tổng Hợp Chi Phí (Expense Tracking)
*Là một người dùng Memoha,*  
*Tôi muốn ghi nhanh chi phí tại từng điểm dừng và biết ai là người thanh toán,*  
*Để theo dõi ngân sách hẹn hò một cách văn minh, nhẹ nhàng và minh bạch.*

- **AC-11.1: Nhập chi phí với định dạng tiền tệ tự động**
  - **Given** ô nhập "Chi phí" của điểm dừng,
  - **When** người dùng gõ các chữ số (ví dụ: `250000`),
  - **Then** hệ thống tự động format hiển thị phân cách hàng nghìn (`250,000 đ`),
  - **And** chỉ chấp nhận số nguyên dương $\ge 0$, chặn nhập ký tự chữ hoặc số âm.

- **AC-11.2: Ghi nhận đối tượng thanh toán (Who Paid)**
  - **Given** trường "Người thanh toán" bên cạnh ô chi phí,
  - **When** người dùng bấm chọn,
  - **Then** cung cấp 4 lựa chọn trực quan:
    1. *Tôi đã trả* (Mặc định).
    2. *Người ấy trả* (Chọn người thương cụ thể đã trả tiền).
    3. *Chia đôi (50/50)*.
    4. *Khác / Quỹ chung*.

- **AC-11.3: Tự động tổng hợp chi phí toàn cuộc hẹn ở cấp Parent**
  - **Given** một cuộc hẹn có $N$ điểm dừng với các mức chi phí khác nhau,
  - **When** người dùng thay đổi hoặc thêm bớt chi phí ở bất kỳ điểm dừng nào,
  - **Then** trường `Tổng chi phí` ở phần thông tin Parent tự động tính toán lại tức thì bằng tổng chi phí của tất cả các điểm dừng con, hiển thị rõ ràng trên header form và trên Drawer chi tiết.

---

### US-12: Ghi Chú Cảm Nghĩ Tổng Kết (Takeaway Notes) & Lưu Hành Trình
*Là một người dùng Memoha,*  
*Tôi muốn viết một đoạn nhật ký cảm nghĩ sâu lắng ở cuối ngày và hoàn tất lưu cuộc hẹn,*  
*Để đóng gói trọn vẹn kỷ niệm đẹp thành một chòm sao vĩnh cửu trên bầu trời.*

- **AC-12.1: Khối soạn thảo Takeaway Notes cuối ngày**
  - **Given** người dùng đã hoàn thành các điểm dừng và cuộn xuống cuối Journey Builder Form,
  - **When** quan sát khối "Cảm nghĩ tổng kết & Lời nhắn gửi (Takeaway Notes)",
  - **Then** hiển thị một Textarea lớn thanh lịch hỗ trợ định dạng cơ bản (đậm, nghiêng, gạch đầu dòng, cảm xúc),
  - **And** hỗ trợ độ dài từ 0 đến 5,000 ký tự với bộ đếm ký tự thời gian thực, có gợi ý nhẹ: *"Hôm nay điều gì khiến bạn mỉm cười nhiều nhất? Một bài học hay một lời hứa cho tương lai..."*.

- **AC-12.2: Kiểm tra hợp lệ toàn diện trước khi lưu (Form Validation Guard)**
  - **Given** người dùng nhấn nút Primary `Lưu cuộc hẹn & Thắp sáng chòm sao`,
  - **When** hệ thống kiểm tra dữ liệu,
  - **Then** bắt buộc:
    1. Tên cuộc hẹn phải có từ 2–120 ký tự.
    2. Phải có ít nhất 1 điểm dừng hợp lệ (đã nhập tên địa điểm).
    3. Mọi file media đang upload dở dang phải được hoàn tất tải lên.
  - **And** nếu có lỗi, hệ thống tự động cuộn đến điểm lỗi đầu tiên và hiển thị viền đỏ nổi bật kèm thông điệp hướng dẫn sửa.

- **AC-12.3: Lưu thành công, tạo hiệu ứng pháo hoa sao & Điều hướng**
  - **Given** toàn bộ dữ liệu hợp lệ,
  - **When** API lưu thành công cuộc hẹn,
  - **Then** màn hình phát hiệu ứng vi tương tác ngôi sao bừng sáng (Starlight burst animation) kèm Toast: *"Chòm sao ký ức mới đã được thắp sáng thành công!"*,
  - **And** tự động chuyển hướng người dùng về Bầu Trời Sao `/dates` với camera tự động pan và zoom nhẹ nhàng vào đúng chòm sao vừa được tạo.

---

## 7. QUY TẮC NGHIỆP VỤ & XỬ LÝ NGOẠI LỆ (BUSINESS RULES & EDGE CASES)

### 7.1 Ma Trận Ràng Buộc Dữ Liệu (Validation Rules Matrix)

| Thực thể / Trường | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Giới hạn | Thông báo lỗi khi vi phạm |
| :--- | :--- | :---: | :--- | :--- |
| **Parent: title** | String | Có | Độ dài từ 2 đến 120 ký tự | "Tên cuộc hẹn phải từ 2 đến 120 ký tự." |
| **Parent: journey_date** | Date | Có | Định dạng hợp lệ `YYYY-MM-DD` | "Vui lòng chọn ngày diễn ra cuộc hẹn." |
| **Parent: takeaway_notes** | Text / Markdown | Không | Tối đa 5,000 ký tự | "Ghi chú cảm nghĩ không được vượt quá 5,000 ký tự." |
| **Child: location_name** | String | Có | Độ dài từ 2 đến 150 ký tự | "Vui lòng nhập tên địa điểm cho điểm dừng này." |
| **Child: expense_amount** | Decimal | Không | Số dương $\ge 0$, tối đa 999,999,999 đ | "Số tiền không hợp lệ hoặc vượt hạn mức tối đa." |
| **Child: media_items** | Array | Không | Tối đa 5 mục / điểm dừng | "Mỗi điểm dừng chỉ được lưu tối đa 5 ảnh/video." |
| **Child: media_size (Ảnh)** | Binary | Không | Dung lượng $\le 10	ext{MB}$ / ảnh | "Ảnh vượt quá dung lượng tối đa cho phép (10MB)." |
| **Child: media_size (Video)** | Binary | Không | Dung lượng $\le 30	ext{MB}$, độ dài $\le 30	ext{s}$ | "Video vượt quá dung lượng (30MB) hoặc độ dài cho phép (30s)." |
| **Child: participants** | Array of UUID | Không | Phải thuộc `dbo.Relatives` của tenant | "Người tham gia không tồn tại hoặc không thuộc quyền sở hữu." |

---

### 7.2 Xử Lý Các Trường Hợp Ngoại Lệ Nghiệp Vụ (Edge Cases)

1. **Kéo thả sắp xếp lại khi Accordion đang ở trạng thái Mở rộng**:
   - *Tình huống*: Người dùng đang mở rộng chi tiết của một điểm dừng (đang điền dở Cột 1 hoặc Cột 2) rồi dùng tay kéo thẻ đó sang vị trí khác.
   - *Xử lý*: Hệ thống **tự động thu gọn tạm thời** thẻ đó khi bắt đầu kéo (`dragStart`) để tối ưu không gian thị giác và tính toán tọa độ chính xác, sau khi thả (`dragEnd`) thẻ tự động mở rộng trở lại đúng trạng thái ban đầu mà không làm mất bất kỳ dữ liệu đang nhập dở nào.
2. **Mất kết nối mạng khi đang tải tệp Media lên**:
   - *Tình huống*: Người dùng đang upload ảnh/video thứ 3 thì mạng bị chập chờn hoặc rớt mạng.
   - *Xử lý*: Ô thumbnail bị lỗi hiển thị viền đỏ kèm icon `Cảnh báo` và nút `Thử lại (Retry)`. Hệ thống **chặn bấm nút Lưu cuộc hẹn** khi còn file đang bị lỗi upload dở dang để bảo toàn tính toàn vẹn dữ liệu.
3. **Người thương hoặc Quà tặng liên kết bị xóa khỏi hệ thống sau đó**:
   - *Tình huống*: Điểm dừng đã liên kết với người thương Nguyễn Văn A và Quà tặng B, nhưng sau đó người dùng xóa người thương A ở trang `/relationships`.
   - *Xử lý*: Hệ thống áp dụng cơ chế **Bảo lưu dấu ấn lịch sử (Historical Snapshot)**: Điểm dừng vẫn hiển thị tên người tham gia (dưới dạng text xám mờ *"Đã xóa khỏi danh bạ"*) để không phá vỡ tính nguyên vẹn của kỷ niệm quá khứ.
4. **Trải nghiệm Bầu Trời Sao trên thiết bị di động có hiệu năng thấp / màn hình cảm ứng**:
   - *Tình huống*: Người dùng truy cập bằng điện thoại di động cấu hình yếu không đáp ứng tốt WebGL Canvas.
   - *Xử lý*: Hệ thống tự động phát hiện FPS $< 30$ hoặc cờ tiết kiệm pin, tự động chuyển chế độ Canvas sang chế độ 2D tĩnh thanh lịch (tắt hiệu ứng sao nhấp nháy liên tục), đồng thời hiển thị gợi ý chuyển sang chế độ **"Danh Sách Lịch Trình (Timeline View)"** để đảm bảo trải nghiệm mượt mà 100%.

---

## 8. MA TRẬN TRUY VẾT NGHIỆP VỤ (TRACEABILITY MATRIX)

| Mã User Story | Tên Tính Năng / Nghiệp Vụ | Số Lượng ACs | Độ Phủ Nghiệp Vụ | Trạng Thái Bàn Giao |
| :---: | :--- | :---: | :---: | :---: |
| **US-01** | Điểm Truy Cập & Điều Hướng Module Cuộc Hẹn | 3 ACs | 100% | Sẵn sàng cho UI/UX & SA |
| **US-02** | Bầu Trời Sao Ký Ức - Canvas Vũ Trụ Dark Mode & Chòm Sao | 4 ACs | 100% | Sẵn sàng cho UI/UX & SA |
| **US-03** | Tương Tác Pan, Zoom & Điều Hướng Khám Phá Bầu Trời Sao | 3 ACs | 100% | Sẵn sàng cho UI/UX & SA |
| **US-04** | Tooltip Kính Mờ (Glassmorphism) Khi Hover Ngôi Sao | 3 ACs | 100% | Sẵn sàng cho UI/UX & SA |
| **US-05** | Slide-over Drawer Chi Tiết Toàn Bộ Cuộc Hẹn | 4 ACs | 100% | Sẵn sàng cho UI/UX & SA |
| **US-06** | Khởi Tạo Cuộc Hẹn Mới & Thông Tin Tổng Thể (Parent Level) | 3 ACs | 100% | Sẵn sàng cho UI/UX & SA |
| **US-07** | Journey Builder Form - Accordion 2 Cột (Child Level) | 4 ACs | 100% | Sẵn sàng cho UI/UX & SA |
| **US-08** | Kéo Thả (Drag & Drop) Sắp Xếp Lại Thứ Tự Điểm Dừng | 3 ACs | 100% | Sẵn sàng cho UI/UX & SA |
| **US-09** | Quản Lý Đa Phương Tiện (Upload Tối Đa 5 Ảnh/Video Ngắn) | 4 ACs | 100% | Sẵn sàng cho UI/UX & SA |
| **US-10** | Liên Kết Người Thương (CRM Contacts) & Quà Tặng | 3 ACs | 100% | Sẵn sàng cho UI/UX & SA |
| **US-11** | Quản Lý & Tự Động Tổng Hợp Chi Phí (Expense Tracking) | 3 ACs | 100% | Sẵn sàng cho UI/UX & SA |
| **US-12** | Ghi Chú Cảm Nghĩ Tổng Kết (Takeaway Notes) & Lưu Hành Trình | 3 ACs | 100% | Sẵn sàng cho UI/UX & SA |
| **TỔNG CỘNG**| **12 User Stories Cốt Lõi** | **40 ACs** | **100% ĐỘ PHỦ** | **APPROVED BY BA** |

---

## 9. PHỤ THUỘC KỸ THUẬT BÀN GIAO (TECHNICAL HANDOFF TO SA & UI/UX)

### 9.1 Yêu Cầu Chuyển Giao Cho Solution Architect (SA)
1. **Thiết Kế Cơ Sở Dữ Liệu (Database Migration)**:
   - Tạo bảng cha `dbo.DateJourneys` và bảng con `dbo.JourneyStops` với khóa ngoại `journey_id` (áp dụng `ON DELETE CASCADE`).
   - Thiết kế các bảng quan hệ `dbo.JourneyStopParticipants`, `dbo.JourneyStopMedia`, `dbo.JourneyStopGifts`.
   - Đảm bảo thiết lập Row Level Security (RLS) hoặc kiểm soát `user_id` tuyệt đối trên toàn bộ các truy vấn.
2. **Thiết Kế Bộ API Hợp Nhất (REST API Contracts)**:
   - `GET /api/dates`: Lấy danh sách chòm sao phục vụ Canvas (hỗ trợ phân trang và tọa độ bầu trời).
   - `POST /api/dates`: Tạo mới toàn bộ hành trình cuộc hẹn gồm cả Parent và mảng Child lồng nhau trong một Transaction duy nhất (All-or-Nothing).
   - `GET /api/dates/[id]`: Lấy chi tiết toàn bộ cuộc hẹn phục vụ Slide-over Drawer.
   - `PUT /api/dates/[id]`: Cập nhật hành trình cuộc hẹn.
   - `DELETE /api/dates/[id]`: Xóa cuộc hẹn an toàn kèm dọn dẹp các tệp media liên quan.
   - `POST /api/dates/upload-media`: Upload tệp đa phương tiện lên hệ thống lưu trữ blob/S3, trả về `media_url` và `thumbnail_url`.

### 9.2 Yêu Cầu Chuyển Giao Cho UI/UX Designer & Frontend Dev
1. **Thư Viện Đồ Họa & Chuyển Động (Graphics & Motion)**:
   - Xem xét sử dụng Canvas API hoặc PixiJS / SVG thuần cho Starry Sky View để đảm bảo hiệu năng cao $\ge 60$ FPS.
   - Sử dụng `@dnd-kit/core` hoặc `framer-motion` cho trải nghiệm kéo thả mượt mà trên Journey Builder Form.
2. **Design Tokens & Kính Mờ (Glassmorphism Tokens)**:
   - Đồng bộ token màu dark mode vũ trụ (`#030712`, `#0B0F19`, `#111827`).
   - Token kính mờ: `backdrop-blur-md bg-white/10 dark:bg-black/50 border border-white/20`.
3. **Phản Hồi Trạng Thái (Feedback & Accessibility)**:
   - Đảm bảo đầy đủ phím tắt điều hướng bàn phím (`Esc` đóng drawer, `Tab` di chuyển trong form).
   - ARIA labels đầy đủ cho các ngôi sao và nút điều khiển zoom trên canvas.

---
*Tài liệu được hoàn tất và niêm phong bởi Chuyên viên Nghiệp vụ (BA) Memoha.*
