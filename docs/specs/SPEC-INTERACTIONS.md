# TÀI LIỆU ĐẶC TẢ YÊU CẦU NGHIỆP VỤ (BUSINESS REQUIREMENTS SPECIFICATION)

## MODULE: QUẢN LÝ TƯƠNG TÁC (INTERACTIONS MANAGEMENT) - PERSONAL CRM MEMOHA
- **Mã tài liệu**: `SPEC-INTERACTIONS.md`
- **Phiên bản**: v1.1 *(Cập nhật hợp nhất Dashboard Quick Note)*
- **Ngày phát hành**: 03/11/2026
- **Tác giả**: Chuyên viên BA (@agent-ba)
- **Đối tượng bàn giao**: UI/UX Designer (@agent-designer), Solution Architect (@agent-sa), Developer (@agent-developer), QA Tester (@agent-tester), Project Manager (@agent-pm)
- **Tài liệu & Căn cứ tham chiếu**:
  1. Chỉ đạo nghiệp vụ: Ticket khởi động Module Tương tác từ PM (@agent-pm) ngày 03/11/2026.
  2. Chỉ đạo bổ sung: Yêu cầu gộp logic giữa Dashboard Quick Note và Module Tương tác từ PM (@agent-pm) ngày 03/11/2026.
  3. Định hướng sản phẩm: Triết lý "Nuôi dưỡng mối quan hệ chủ động, ghi lại khoảnh khắc kết nối đời thường" theo phong cách Warm Minimalist của Memoha.
  4. Hiện trạng mã nguồn & hệ thống:
     - Navigation AppShell: `src/components/app-shell.tsx` (Vị trí Sidebar giữa `/home` và `/relationships`).
     - Dashboard Quick Note hiện hữu: `src/app/(app)/home/page.tsx` (Khối widget Ghi chú nhanh dòng 299-410, modal dòng 850-950).
     - Entity & Repository hiện hữu: `src/features/interactions/types.ts`, `src/features/interactions/repository.ts`, `src/features/interactions/service.ts`, `src/app/api/interactions/route.ts`.
     - Hiện trạng Module Sự kiện: `src/features/events/event-types.ts`, `src/app/(app)/events/`, bảng `dbo.SchedulesEvents`.
     - Hiện trạng Module Người thân: Bảng `dbo.Relatives`, `src/app/api/relatives/`.
     - Tiền lệ kiến trúc & UI tokens: `SPEC-EVENTS-UX-TYPES.md`, `SPEC-EVENTS-FOLLOWUP.md`, `SPEC-GIFT-LIFECYCLE.md`, `SPEC-ADMIN-ACCOUNT-MANAGEMENT.md`.

---

## 1. TỔNG QUAN & NGUYÊN TẮC THIẾT KẾ NGHIỆP VỤ (BUSINESS OVERVIEW & PRINCIPLES)

### 1.1 Mục tiêu & Tầm nhìn Nghiệp vụ (Personal CRM Core)
Trong hệ thống Personal CRM của Memoha, nếu **Người Thương (`/relationships`)** là trung tâm lưu giữ thông tin hồ sơ và sở thích, **Sự Kiện (`/events`)** nhắc nhở các dịp kỷ niệm quan trọng, thì **Tương Tác (`/interactions`)** là mạch đập đời thường ghi lại toàn bộ hoạt động giao tiếp thực tế giữa người dùng và những người thân yêu:
- Giúp người dùng dễ dàng ghi lại nhanh một cuộc gọi điện, một buổi cà phê, một tin nhắn hỏi thăm hay một bữa tối ấm cúng.
- Cung cấp hai ngữ cảnh sử dụng linh hoạt: Gắn với một sự kiện đã có (như Sinh nhật, Ngày lễ) hoặc ghi nhận một tương tác tự do diễn ra ngoài đời thường.
- Cho phép gắn một tương tác cho nhiều người liên quan cùng lúc (ví dụ: một bữa ăn tối cùng cả gia đình gồm Ba, Mẹ và Em gái) mà không cần phải nhập nhiều lần.
- Cung cấp cơ chế tự định nghĩa danh mục kiểu tương tác (Custom Interaction Types) phù hợp với thói quen sinh hoạt cá nhân của từng người dùng.

### 1.2 Các Nguyên tắc Bất biến & Ranh giới Cấm (Guardrails & Anti-Jobs)
1. **Phân lập Dữ liệu Người dùng Tuyệt đối (Tenant Isolation)**:
   - Toàn bộ tương tác (`InteractionNotes`), kiểu tương tác tùy chỉnh (`UserInteractionTypes`) của người dùng A hoàn toàn độc lập và cách ly với người dùng B. Tuyệt đối không để lộ dữ liệu chéo.
2. **Quy tắc Thời gian Thực tế (Real-time / Historical Accuracy)**:
   - Tương tác là việc đã hoặc đang diễn ra: Hệ thống **chặn hoàn toàn việc ghi nhận thời điểm tương tác trong tương lai** (`occurredAtUtc <= now + 1 minute` để cho phép dung sai lệch đồng hồ client nhẹ).
   - Mặc định thời điểm ghi nhận là thời gian hiện tại (`now`), nhưng cho phép người dùng chọn lùi lại ngày giờ trong quá khứ để ghi nhận bổ sung.
3. **Bảo toàn Tính Toàn vẹn & An toàn Dữ liệu khi Xóa Kiểu Tương tác (Safe Delete Rule)**:
   - Hệ thống **tuyệt đối chặn xóa** kiểu tương tác nếu đang có ít nhất 1 tương tác trong tài khoản sử dụng kiểu đó (`usedInteractionsCount > 0`). Người dùng buộc phải chuyển các tương tác sang kiểu khác trước khi xóa.
4. **Trải nghiệm Đa người liên quan Nhất quán (Multi-relative Consistency)**:
   - Một tương tác có thể gắn với 1 hoặc nhiều người thân. Khi gắn cho nhiều người, tương tác này phải tự động hiển thị trong lịch sử/dòng thời gian của từng người thân liên quan trong trang Hồ sơ chi tiết (`/relationships/[id]`).
5. **Trải nghiệm Giao diện & Hiệu ứng Chuyển động (Warm Minimalist & Smooth Motion)**:
   - Giao diện thanh lịch, ấm áp. Khi chuyển đổi giữa hai chế độ "Gắn sự kiện" và "Tương tác tự do", form phải co giãn chiều cao mượt mà (smooth height transition), không gây giật khung hình (zero Cumulative Layout Shift - CLS = 0).
6. **Ranh giới Cấm của BA (Anti-Jobs)**:
   - Không tự ý thiết kế chi tiết bảng vật lý SQL hay chọn công nghệ thư viện thay cho Solution Architect (SA).
   - Không can thiệp code ứng dụng; tập trung 100% vào việc chuẩn hóa quy tắc nghiệp vụ và tiêu chí nghiệm thu có thể kiểm thử được ngay.

### 1.3 Hợp Nhất Điểm Ghi Nhận Nhanh Tại Dashboard (Quick Note Unification)
Theo chỉ đạo trực tiếp từ người dùng và PO/PM, hệ thống xác lập mối quan hệ kiến trúc nghiệp vụ giữa **Dashboard Quick Note** và **Module Tương Tác**:
- **Bản chất nghiệp vụ**: Widget "Ghi chú nhanh (Quick Note)" tại màn hình chính Dashboard (`/home`) không phải là một tính năng rời rạc, mà chính là **Điểm ghi nhận nhanh (Quick Entry Point)** của Module Quản lý Tương tác.
- **4 Nguyên tắc Hợp nhất Cốt lõi**:
  1. *Cùng 1 Domain Entity & Cơ sở dữ liệu*: Dữ liệu ghi nhận từ Quick Note tại Dashboard được lưu trực tiếp vào cùng bảng lưu trữ tương tác (`InteractionNotes`, `InteractionParticipants`, `UserInteractionTypes`), không duy trì schema hay bảng trung gian riêng rẽ.
  2. *Dùng chung Danh mục Kiểu Tương tác Tự định nghĩa*: Thay thế hoàn toàn mảng chuỗi hardcode `["Cà phê", "Gọi điện", "Gặp mặt", "Nhắn tin", "Ăn uống", "Khác"]` hiện có ở `home/page.tsx` bằng danh mục kiểu tương tác động do người dùng quản lý từ module Tương tác (đồng bộ thời gian thực).
  3. *Hiển thị Tức thời trên Dòng thời gian (`/interactions`)*: Mọi bản ghi tương tác được tạo từ Quick Note tại Dashboard phải xuất hiện ngay lập tức trong dòng thời gian (Timeline) và lưới thẻ (Grid Cards) của màn hình `/interactions`.
  4. *Chia sẻ chung API & Service Validation*: Cả hai màn hình đều dùng chung endpoint `/api/interactions` và chung bộ quy tắc kiểm tra tính hợp lệ dữ liệu.

---

## 2. ĐẶC TẢ CHI TIẾT GIAO DIỆN & LUỒNG TƯƠNG TÁC (UI/UX SPECIFICATION)

### 2.1 Vị trí Navigation Sidebar & Định tuyến
- **Vị trí trên Sidebar Desktop**:
  - Nằm ngay dưới mục **Dashboard** (`/home`) và ngay trên mục **Người Thương** (`/relationships`).
  - Thứ tự hiển thị menu điều hướng của người dùng:
    1. Dashboard (`/home` - icon `Sprout`)
    2. **Tương tác** (`/interactions` - icon `MessageSquare` hoặc `ChatBubble`) **[MỚI]**
    3. Người Thương (`/relationships` - icon `Users`)
    4. Sự kiện/dịp lễ (`/events` - icon `CalendarDays`)
    5. Quà Tặng (`/gifts` - icon `Gift`)
    6. Ký Ức (`/timeline` - icon `Clock`)
    7. Cài đặt (`/settings` - icon `Settings`)
- **Đường dẫn URL (Route)**: `/interactions`
- **Trạng thái Active**: Khi người dùng đang ở `/interactions` (hoặc các route con), tab Tương tác được highlight với background ấm, chữ đậm và viền tinh tế theo design token hiện hữu.
- **Mobile Navigation**: Cập nhật menu điều hướng trên thiết bị di động (Bottom Bar / Slide-out Menu) tương ứng.

---

### 2.2 Màn hình Chính `/interactions`

#### 2.2.1 Tiêu đề Trang & Thanh Tác Vụ (Header & Action Bar)
- **Tiêu đề trang (Page Heading)**:
  - Header: **"Tương tác"** (Typography h1 trang nhã, font serif/sans ấm áp của Memoha).
  - Nút icon Cài đặt/Thanh trượt (`Sliders` hoặc `Settings` của Lucide React):
    - Đặt ngay cạnh tiêu đề trang.
    - Kích thước compact (h-8 w-8), tooltip hiển thị: *"Quản lý kiểu tương tác"*.
    - Khi click: Mở Modal **"Quản lý kiểu tương tác"**.
  - Subtitle: *"Nhật ký ghi lại những khoảnh khắc kết nối và trò chuyện cùng người thương."*
- **Nút Primary CTA**:
  - Đặt ở góc trên bên phải thanh tiêu đề: nút **`+ Thêm tương tác`** (Màu chủ đạo Warm Accent, icon `Plus`).
  - Khi click: Mở Slide-over Drawer (hoặc Modal) Thêm tương tác.

#### 2.2.2 Chuyển Đổi Chế Độ Hiển Thị (View Mode Switcher)
Cung cấp nút chuyển đổi 2 chế độ hiển thị linh hoạt:
1. **Dòng thời gian (Timeline View)**:
   - Các tương tác được sắp xếp theo trình tự thời gian đảo ngược (mới nhất ở trên cùng).
   - Nhóm thông minh theo mốc thời gian: *Hôm nay*, *Tuần này*, *Tháng này*, *Tháng X/YYYY*.
   - Đường kẻ trục thời gian mảnh nhẹ (neutral-200), các node tròn chứa icon của kiểu tương tác (ví dụ: icon Phone cho Gọi điện, Utensils cho Ăn uống).
2. **Lưới thẻ (Grid Cards View)**:
   - Hiển thị danh sách dạng Card theo bố cục responsive: 1 cột (Mobile), 2 cột (Tablet), 3 cột (Desktop).
- **Cấu trúc Thẻ Tương tác (Interaction Card)**:
  - **Header thẻ**:
    - Avatar tròn của người thân (nếu có nhiều người: hiển thị cụm avatar xếp lớp Avatar Group kèm số lượng `+N`).
    - Tên người thân (hoặc danh sách tên rút gọn: *"Ba, Mẹ và 1 người khác"*). Click vào tên chuyển hướng đến hồ sơ `/relationships/[id]`.
    - Thời gian tương tác (ví dụ: *"14:30 - Hôm nay"* hoặc *"28/10/2026"*).
  - **Badge Kiểu tương tác**:
    - Hiển thị icon + tên kiểu tương tác (ví dụ: 📞 Gọi điện, 🍽️ Ăn uống, 💬 Nhắn tin).
    - Nếu tương tác gắn với Sự kiện: Hiển thị thêm Tag liên kết sự kiện (ví dụ: 🎈 *Sinh nhật Ba 2026*) có thể click để mở chi tiết sự kiện.
  - **Nội dung Ghi chú tóm tắt (Note Summary)**:
    - Hiển thị văn bản ghi chú với hiệu ứng rút gọn `line-clamp-3`.
  - **Hiệu ứng Hover (Micro-interaction)**:
    - Khi rê chuột vào thẻ: Thẻ được nâng nhẹ (`transform: translateY(-2px)`), bóng đổ chuyển từ êm dịu sang rõ nét nhẹ nhàng (`transition: all 0.2s ease-in-out`, `hover:shadow-md hover:border-accent-200`).
  - **Menu Kebab (`⋮`) góc thẻ**:
    - Tùy chọn: *Xem chi tiết*, *Chỉnh sửa*, *Xóa tương tác*.

#### 2.2.3 Thanh Công Cụ Tìm Kiếm & Bộ Lọc (Toolbar & Filters)
- **Ô tìm kiếm**:
  - Tìm kiếm theo nội dung ghi chú hoặc tên người thân.
  - Debounce 300ms, hỗ trợ tiếng Việt có dấu và không dấu.
- **Bộ lọc đa tiêu chí**:
  - *Lọc theo Người thân*: Dropdown chọn người thân cụ thể.
  - *Lọc theo Kiểu tương tác*: Dropdown chọn kiểu (Tất cả, Gọi điện, Gặp mặt, Nhắn tin, Ăn uống...).
  - *Lọc theo Ngữ cảnh*: Tất cả / Gắn sự kiện / Tương tác tự do.
  - *Lọc theo Thời gian*: Tháng này (Mặc định), 3 tháng gần nhất, Năm nay, Tất cả.
- **Trạng thái Phân trang (Pagination)**:
  - Phân trang chuẩn 10 tương tác mỗi trang (`pageSize = 10`).
  - Hiển thị số trang hiện tại, nút *Trang trước* / *Trang sau* kiểm soát boundary đầu/cuối.
  - Tự động reset về Trang 1 khi đổi bộ lọc hoặc từ khóa tìm kiếm.

#### 2.2.4 Trạng Thái Rỗng (Empty States)
1. **Empty State khi tài khoản chưa có bất kỳ tương tác nào**:
   - Hình minh họa trang nhã (icon `MessageSquareHeart` hoặc minh họa Warm Minimalist).
   - Tiêu đề: *"Chưa có tương tác nào được ghi nhận"*.
   - Mô tả: *"Hãy lưu lại cuộc gọi, buổi hẹn cà phê hay khoảnh khắc trò chuyện gần nhất để bắt đầu chăm sóc mối quan hệ của bạn."*
   - Nút hành động: CTA Primary **`+ Thêm tương tác đầu tiên`**.
2. **Empty State khi Bộ lọc/Tìm kiếm không có kết quả**:
   - Tiêu đề: *"Không tìm thấy tương tác phù hợp"*.
   - Mô tả: *"Hãy thử thay đổi từ khóa tìm kiếm hoặc điều chỉnh lại các tiêu chí bộ lọc."*
   - Nút hành động: Nút **`Xóa bộ lọc`** để khôi phục trạng thái danh sách ban đầu.

---

### 2.3 Form Thêm / Chỉnh Sửa Tương Tác (Slide-over Drawer / Modal)
Form được triển khai dưới dạng Slide-over Drawer từ cạnh phải màn hình trên Desktop (chiều rộng chuẩn `max-w-lg`) hoặc Bottom Sheet / Modal trên Mobile.

#### 2.3.1 Các Trường Dữ Liệu Chung
1. **Thời điểm tương tác (`occurredAtUtc`)**:
   - Giao diện Date & Time Picker trực quan.
   - Mặc định: Ngày và giờ hiện tại của hệ thống.
   - Quy tắc: Cho phép chọn lùi thời gian trong quá khứ. Cấm chọn thời gian tương lai (`occurredAtUtc > now + 1 min`).
2. **Người liên quan (`relatives`) - Hỗ trợ 1 hoặc nhiều người**:
   - Sử dụng Searchable Multi-select Dropdown (kế thừa tiêu chuẩn chuẩn mực từ EVT-07).
   - Cho phép gõ tìm kiếm người thân theo tên đầy đủ (`fullName`) hoặc biệt danh (`nickname`), hỗ trợ tiếng Việt không dấu.
   - Khi chọn: Người thân được gắn thành thẻ chip (tag pill) có avatar nhỏ, tên và nút `(x)` để gỡ bỏ nhanh.
   - Cho phép chọn nhiều người thân (ví dụ: Bữa ăn tối cùng Ba và Mẹ).
   - Ràng buộc: Bắt buộc chọn ít nhất 1 người thân. Nếu chưa chọn, hiển thị thông báo lỗi: *"Vui lòng chọn ít nhất một người thân liên quan."*
   - Cảnh báo kiêng kỵ (Taboo Warning): Nếu người thân được chọn có gắn thẻ kiêng kỵ (Taboo tags), hiển thị badge cảnh báo nhỏ nhẹ nhàng màu vàng/cam dưới danh sách chọn để nhắc nhở người dùng chú ý.

#### 2.3.2 Switch / Tabs Ngữ Cảnh Tương Tác & Animation Co Giãn Mượt Mà
- **Giao diện Tabs/Switch Ngữ cảnh**:
  - Gồm 2 tab chuyển đổi trực quan, phân tách rõ ràng:
    - Tab 1: **"Gắn với Sự kiện/Dịp lễ"** (Icon `CalendarDays`)
    - Tab 2: **"Tương tác tự do"** (Icon `Sparkles` hoặc `Coffee`)
- **Hiệu ứng Animation Co Giãn Chiều Cao (Smooth Height Transition)**:
  - Khi người dùng click chuyển giữa Tab 1 và Tab 2: Khung chứa form thực hiện chuyển động co giãn chiều cao (Height Animation) với gia tốc `cubic-bezier(0.4, 0, 0.2, 1)`, thời gian chuyển động `250ms - 300ms`.
  - Nội dung trường dữ liệu của tab mới mờ dần vào (`fade-in` + `slide-in-from-top-1`), tuyệt đối không gây giật cục giao diện (Zero CLS).

#### 2.3.3 Chi Tiết Nhánh 1: Gắn với Sự Kiện/Dịp Lễ
- **Dropdown chọn Sự kiện (`eventId`)**:
  - Tải danh sách sự kiện từ Module Sự kiện (`dbo.SchedulesEvents`) của người dùng.
  - **Cơ chế Lọc Thông Minh (Smart Event Filtering)**:
    - Nếu ở Trường 2 người dùng đã chọn danh sách người thân: Dropdown sự kiện tự động ưu tiên hiển thị và lọc danh sách các sự kiện mà các người thân này tham gia (hoặc sự kiện chung của người dùng).
    - Nếu chưa chọn người thân: Dropdown hiển thị toàn bộ các sự kiện sắp tới và gần đây, kèm ghi chú người liên quan của từng sự kiện đó.
  - Hiển thị mỗi dòng sự kiện: Tên sự kiện, Ngày diễn ra, Badge loại dịp lễ (Sinh nhật, Kỷ niệm, v.v.).
- **Tự động Gợi ý Kiểu tương tác**:
  - Khi người dùng chọn một sự kiện, hệ thống tự động gán kiểu tương tác gợi ý (ví dụ: "Tham gia sự kiện" hoặc kiểu mặc định của loại sự kiện đó), đồng thời người dùng vẫn có thể đổi sang kiểu khác nếu muốn.
- **Textarea Ghi chú sự kiện (`note`)**:
  - Nhập nội dung tóm tắt diễn biến buổi gặp mặt, cảm xúc, hoặc lời chúc trong sự kiện.
  - Tối đa 2000 ký tự.

#### 2.3.4 Chi Tiết Nhánh 2: Tương Tác Tự Do
- **Dropdown chọn Kiểu tương tác (`interactionType` / `typeId`)**:
  - Tải danh sách danh mục kiểu tương tác tự định nghĩa của người dùng (từ Modal Quản lý kiểu tương tác).
  - Hiển thị rõ Icon + Tên kiểu (Gọi điện 📞, Gặp mặt 👥, Nhắn tin 💬, Ăn uống 🍽️, Cà phê ☕, v.v.).
  - Bắt buộc chọn 1 kiểu tương tác.
- **Textarea Ghi chú tương tác (`note`)**:
  - Placeholder gợi ý ấm áp: *"Hôm nay hai người đã chia sẻ những gì? Có điều gì bạn muốn lưu ý cho lần gặp tới không?"*
  - Bắt buộc nhập nội dung (tối thiểu 2 ký tự, tối đa 2000 ký tự).
  - Bộ đếm ký tự thời gian thực ở góc dưới bên phải (`x/2000 ký tự`).

#### 2.3.5 Hành Động & Phản Hồi Trạng Thái (Submission Feedback)
- **Nút Submit**: Nút Primary **"Lưu tương tác"** và Nút Secondary **"Hủy"**.
- Khi người dùng bấm Lưu:
  - Hiển thị trạng thái Loading spinner trên nút, vô hiệu hóa form chống double-click.
  - Sau khi lưu thành công: Đóng Drawer/Modal, hiển thị Toast thông báo *"Đã lưu tương tác thành công!"*, tự động cập nhật danh sách tương tác trên màn hình chính (không yêu cầu người dùng reload trang).
  - Nếu gặp lỗi: Giữ nguyên toàn bộ nội dung người dùng đã nhập, hiển thị thông báo lỗi cụ thể màu đỏ trên form để người dùng sửa đổi.

---

### 2.4 Modal Quản Lý Kiểu Tương Tác (Custom Interaction Types Management)
Modal được kích hoạt khi click vào icon `Sliders` / `Settings` cạnh tiêu đề trang `/interactions`.

#### 2.4.1 Danh Sách Kiểu Tương Tác Hiện Hữu
- Hiển thị bảng/danh sách các kiểu tương tác của người dùng:
  - Icon đại diện (Phone, MessageCircle, Users, Utensils, Coffee, Video, Gift, Heart, Sparkles...).
  - Tên kiểu tương tác (Ví dụ: "Gọi điện", "Ăn uống").
  - Badge thống kê: Số lượng tương tác đang sử dụng kiểu này (`usedInteractionsCount`).
  - Thao tác mỗi dòng: Nút Sửa (Icon bút chì) và Nút Xóa (Icon thùng rác).
- **Bộ 5 Kiểu Khởi Tạo Mặc Định (Starter/Seed Templates)**:
  Khi một tài khoản người dùng mới tạo, hệ thống khởi tạo sẵn 5 kiểu tương tác nền tảng:
  1. `Gọi điện` (Code: `CALL`, Icon: `Phone`)
  2. `Gặp mặt` (Code: `MEETING`, Icon: `Users`)
  3. `Nhắn tin` (Code: `MESSAGE`, Icon: `MessageCircle`)
  4. `Ăn uống` (Code: `DINING`, Icon: `Utensils`)
  5. `Khác` (Code: `OTHER`, Icon: `Sparkles`)
  *Người dùng có toàn quyền đổi tên hoặc xóa các kiểu này nếu không có tương tác nào sử dụng.*

#### 2.4.2 Quy Tắc An Toàn Khi Xóa (Safe Delete Guard)
- **Trường hợp kiểu tương tác đang được sử dụng (`usedInteractionsCount > 0`)**:
  - Nút Xóa bị vô hiệu hóa (`disabled`) kèm biểu tượng khóa hoặc tooltip cảnh báo.
  - Nếu người dùng bấm vào: Hiển thị Popover/Modal cảnh báo: *"Không thể xóa kiểu tương tác '[Tên kiểu]' vì đang có [X] tương tác sử dụng. Vui lòng chuyển các tương tác này sang kiểu khác trước khi xóa."*
- **Trường hợp kiểu tương tác chưa có tương tác nào sử dụng (`usedInteractionsCount === 0`)**:
  - Nút Xóa khả dụng.
  - Khi bấm Xóa: Hiển thị Modal xác nhận: *"Bạn có chắc chắn muốn xóa kiểu tương tác '[Tên kiểu]' không? Thao tác này không thể hoàn tác."*
  - Xác nhận xóa: Xóa thành công, cập nhật ngay danh sách trong modal và cập nhật các dropdown kiểu tương tác trong toàn bộ hệ thống.

#### 2.4.3 Thêm Mới & Chỉnh Sửa Kiểu Tương Tác
- Form thêm mới nằm ở phần chân của Modal:
  - Ô nhập Tên kiểu tương tác: Tối đa 50 ký tự, không được để trống, không được trùng tên (kiểm tra không phân biệt hoa/thường và dấu tiếng Việt NFC).
  - Bộ chọn Icon (Icon Picker Popover): Cung cấp danh mục các icon thanh lịch chuẩn Lucide React.
  - Nút `+ Thêm kiểu`: Thêm mới tức thì vào danh sách.
- Chỉnh sửa kiểu tương tác: Cho phép sửa trực tiếp tại dòng (Inline Edit) hoặc qua Modal con, cập nhật tên hiển thị và icon mới cho toàn bộ các tương tác đang gắn kiểu đó.

---

### 2.5 Đặc Tả Hợp Nhất Widget "Ghi Chú Nhanh (Quick Note)" Tại Dashboard (`/home`)
- **Điểm truy cập nhanh**: Widget Quick Note nằm tại cột phụ bên phải trang Dashboard (`home/page.tsx`), phục vụ ghi nhanh khi người dùng vừa đăng nhập.
- **Đồng bộ Dropdown "Hình thức tương tác" (`quick-type`)**:
  - Loại bỏ hoàn toàn mảng tĩnh hardcode `["Cà phê", "Gọi điện", "Gặp mặt", "Nhắn tin", "Ăn uống", "Khác"]`.
  - Thay thế bằng danh sách động gọi từ API `/api/interaction-types` của người dùng (tự động cập nhật ngay khi người dùng thêm/sửa/xóa kiểu ở Modal Quản lý kiểu tương tác).
- **Lưu dữ liệu & Phản hồi trạng thái**:
  - Khi bấm *"Lưu ghi chú tương tác"*: Gửi payload chuẩn đến `/api/interactions`.
  - Thành công: Hiển thị thông báo Toast xanh, reset form Quick Note về trạng thái ban đầu.
  - Đồng bộ tức thời: Bản ghi vừa lưu lập tức có mặt trên dòng thời gian Ký Ức, danh sách `/interactions`, và Hồ sơ người thân liên quan.

---

## 3. DANH SÁCH USER STORIES & TIÊU CHÍ NGHIỆM THU (ACCEPTANCE CRITERIA)

### US-01: Định Tuyến & Hiển Thị Tab Tương Tác Trên Navigation AppShell
*Là một người dùng Memoha,*
*Tôi muốn nhìn thấy tab "Tương tác" nằm ở vị trí trang trọng trên thanh điều hướng Sidebar,*
*Để tôi có thể truy cập nhanh vào nhật ký kết nối của mình chỉ với 1 cú click.*

- **AC-01.1: Vị trí hiển thị tab trên Sidebar Desktop**
  - **Given** người dùng đã đăng nhập vào hệ thống và đang quan sát thanh điều hướng Sidebar bên trái,
  - **When** kiểm tra thứ tự các mục menu,
  - **Then** mục "Tương tác" (icon `MessageSquare` hoặc `ChatBubble`) phải hiển thị nằm ngay phía dưới mục "Dashboard" (`/home`) và nằm ngay phía trên mục "Người Thương" (`/relationships`).

- **AC-01.2: Điều hướng và Active State trên route `/interactions`**
  - **Given** người dùng đang ở bất kỳ trang nào trong hệ thống,
  - **When** người dùng click vào tab "Tương tác" trên Sidebar,
  - **Then** trình duyệt điều hướng chính xác đến route `/interactions`, tab "Tương tác" được kích hoạt trạng thái Active (highlight màu ấm, chữ đậm), và tiêu đề trang hiển thị "Tương tác".

- **AC-01.3: Hiển thị trên Mobile Navigation / Drawer Menu**
  - **Given** người dùng truy cập Memoha trên thiết bị di động (màn hình hẹp < 768px),
  - **When** người dùng mở thanh điều hướng di động (Bottom Bar hoặc Slide-out Drawer),
  - **Then** mục "Tương tác" phải hiển thị đầy đủ icon và nhãn, đảm bảo chạm mở thuận tiện và điều hướng đến `/interactions`.

---

### US-02: Màn Hình Danh Sách Tương Tác & Trải Nghiệm Timeline / Grid Card
*Là một người dùng Memoha,*
*Tôi muốn xem lại toàn bộ lịch sử tương tác của mình dưới dạng Dòng thời gian hoặc Lưới thẻ trực quan kèm hiệu ứng hover tinh tế,*
*Để tôi có cái nhìn tổng thể và ấm áp về mức độ quan tâm dành cho những người thân yêu.*

- **AC-02.1: Hiển thị chế độ Dòng thời gian (Timeline View)**
  - **Given** người dùng đang ở màn hình `/interactions` và chọn chế độ xem Timeline,
  - **When** danh sách tương tác được tải lên,
  - **Then** các tương tác được sắp xếp theo thứ tự thời gian giảm dần (mới nhất ở trên), phân nhóm theo các mốc thời gian rõ ràng (Hôm nay, Tuần này, Tháng này, hoặc Tháng/Năm), liên kết bởi đường trục thời gian mảnh nhẹ và node icon tương ứng.

- **AC-02.2: Hiển thị chế độ Lưới thẻ (Grid Cards View) & Hiệu ứng Hover Card**
  - **Given** người dùng chọn chế độ xem Grid Cards trên màn hình `/interactions`,
  - **When** các thẻ tương tác hiển thị trên giao diện,
  - **Then** mỗi thẻ hiển thị đầy đủ: Cụm avatar + Tên người thân liên quan, Thời gian tương tác, Badge kiểu tương tác kèm icon, Badge sự kiện (nếu có gắn sự kiện), và đoạn tóm tắt ghi chú (`line-clamp-3`),
  - **And** khi người dùng rê chuột (hover) vào thẻ tương tác, thẻ phải có hiệu ứng nâng nhẹ (`translate-y-[-2px]`), bóng đổ chuyển êm ái sang đổ bóng nổi (`hover:shadow-md`) và đường viền chuyển sang viền ấm nhẹ nhàng.

- **AC-02.3: Chuyển đổi chế độ xem (View Switcher) & Lưu trạng thái ưu tiên**
  - **Given** người dùng đang ở màn hình `/interactions`,
  - **When** người dùng click chuyển đổi giữa nút "Dòng thời gian" và nút "Lưới thẻ",
  - **Then** giao diện chuyển đổi tức thì không cần reload trang, và trạng thái xem gần nhất của người dùng được lưu (qua LocalStorage hoặc Cookie) để giữ nguyên cho các phiên truy cập sau.

- **AC-02.4: Hiển thị Trạng thái Rỗng (Empty State) khi chưa có tương tác**
  - **Given** tài khoản người dùng chưa có bất kỳ bản ghi tương tác nào trong hệ thống,
  - **When** người dùng truy cập `/interactions`,
  - **Then** hệ thống hiển thị giao diện Empty State trang nhã với thông điệp: *"Chưa có tương tác nào được ghi nhận. Hãy lưu lại cuộc trò chuyện hoặc buổi gặp mặt gần nhất của bạn!"*, kèm nút CTA Primary `+ Thêm tương tác đầu tiên`.

---

### US-03: Thêm Mới Tương Tác - Chọn Người Liên Quan (Single & Multi-relatives)
*Là một người dùng Memoha,*
*Tôi muốn chọn một hoặc nhiều người thân liên quan khi ghi lại một hoạt động giao tiếp (như bữa ăn gia đình, buổi hẹn hò),*
*Để tôi không phải tạo nhiều bản ghi trùng lặp cho cùng một sự việc.*

- **AC-03.1: Mở form tạo tương tác qua nút Primary `+ Thêm tương tác`**
  - **Given** người dùng đang ở màn hình `/interactions`,
  - **When** người dùng click vào nút Primary `+ Thêm tương tác` ở góc trên bên phải,
  - **Then** Slide-over Drawer (trên Desktop) hoặc Bottom Sheet (trên Mobile) mở ra mượt mà, trường thời điểm mặc định là ngày giờ hiện tại, và tiêu đề form là "Thêm tương tác mới".

- **AC-03.2: Tìm kiếm và chọn 1 người thân liên quan**
  - **Given** form Thêm tương tác đang mở tại ô "Người liên quan",
  - **When** người dùng nhập từ khóa tên hoặc biệt danh người thân vào ô tìm kiếm (hỗ trợ tiếng Việt có dấu và không dấu),
  - **Then** danh sách gợi ý hiển thị đúng các người thân khớp với từ khóa, và khi click chọn 1 người, tên và avatar người đó hiển thị dạng chip tag có nút `(x)` để xóa.

- **AC-03.3: Chọn nhiều người thân liên quan (Multi-select) & Hiển thị thẻ chips**
  - **Given** người dùng đã chọn 1 người thân đầu tiên,
  - **When** người dùng tiếp tục tìm kiếm và chọn thêm 1 hoặc nhiều người thân khác (ví dụ: chọn thêm Mẹ và Em gái),
  - **Then** ô chọn hiển thị danh sách tất cả các người thân đã chọn dưới dạng các chip riêng biệt, cho phép xóa từng người bằng nút `(x)` trên chip mà không ảnh hưởng đến những người còn lại.

- **AC-03.4: Bắt buộc chọn ít nhất 1 người thân (Validation)**
  - **Given** người dùng để trống ô "Người liên quan",
  - **When** người dùng bấm nút "Lưu tương tác",
  - **Then** hệ thống chặn gửi form, hiển thị thông báo lỗi màu đỏ ngay dưới ô chọn: *"Vui lòng chọn ít nhất một người thân liên quan."*, và focus vào ô tìm kiếm người thân.

- **AC-03.5: Cảnh báo điều kiêng kỵ (Taboo Warning) khi chọn người thân**
  - **Given** người thân được chọn có gắn một hoặc nhiều thẻ kiêng kỵ trong hồ sơ (ví dụ: dị ứng hải sản, kiêng rượu bia),
  - **When** người đó được thêm vào danh sách người liên quan,
  - **Then** hệ thống hiển thị nhẹ nhàng một badge cảnh báo kiêng kỵ màu vàng nhạt bên dưới kèm nội dung kiêng kỵ để người dùng lưu ý khi ghi chú tương tác.

---

### US-04: Thêm Mới Tương Tác - Ngữ Cảnh Gắn Sự Kiện/Dịp Lễ
*Là một người dùng Memoha,*
*Tôi muốn liên kết tương tác với một sự kiện hoặc dịp lễ cụ thể đã có trong lịch,*
*Để nhật ký giao tiếp của tôi gắn liền với dòng chảy các dịp kỷ niệm quan trọng của người thương.*

- **AC-04.1: Chuyển sang Tab "Gắn với Sự kiện/Dịp lễ"**
  - **Given** form Thêm tương tác đang mở,
  - **When** người dùng click vào Tab "Gắn với Sự kiện/Dịp lễ",
  - **Then** tab được kích hoạt, form hiển thị dropdown chọn Sự kiện, và khung form co giãn chiều cao mượt mà.

- **AC-04.2: Tự động lọc thông minh danh sách sự kiện theo người thân đã chọn**
  - **Given** người dùng đã chọn 1 hoặc nhiều người thân ở ô Người liên quan (ví dụ: Ba),
  - **When** mở dropdown danh sách Sự kiện,
  - **Then** dropdown tự động ưu tiên lọc và hiển thị danh sách các sự kiện mà người thân đó là người liên quan chính hoặc người tham gia (ví dụ: Sinh nhật Ba, Ngày kỷ niệm mừng thọ), kèm theo các sự kiện chung của người dùng.

- **AC-04.3: Chọn sự kiện và tự động gợi ý dữ liệu liên quan**
  - **Given** dropdown danh sách sự kiện hiển thị các lựa chọn,
  - **When** người dùng click chọn một sự kiện cụ thể,
  - **Then** hệ thống liên kết `eventId` của sự kiện đó vào form, tự động gợi ý kiểu tương tác phù hợp (như "Tham gia sự kiện" hoặc kiểu mặc định), và ngày diễn ra sự kiện được tham chiếu rõ ràng trên giao diện.

- **AC-04.4: Lưu thành công tương tác gắn sự kiện và cập nhật hai chiều**
  - **Given** người dùng đã chọn người thân, chọn sự kiện và nhập ghi chú hợp lệ,
  - **When** người dùng bấm "Lưu tương tác",
  - **Then** hệ thống lưu bản ghi tương tác thành công kèm `eventId`, thẻ tương tác hiển thị badge liên kết sự kiện, và khi người dùng xem trang chi tiết sự kiện tại `/events`, tương tác này cũng hiển thị trong mục nhật ký của sự kiện đó.

---

### US-05: Thêm Mới Tương Tác - Ngữ Cảnh Tương Tác Tự Do & Animation Co Giãn Form
*Là một người dùng Memoha,*
*Tôi muốn ghi lại một tương tác ngẫu hứng ngoài đời thường (như gọi điện, cà phê) với trải nghiệm form mượt mà,*
*Để tôi có thể lưu trữ nhanh những cử chỉ quan tâm giản dị mà không bị vướng bận bởi sự kiện.*

- **AC-05.1: Chuyển sang Tab "Tương tác tự do"**
  - **Given** form Thêm tương tác đang mở,
  - **When** người dùng click vào Tab "Tương tác tự do",
  - **Then** tab được chọn, trường chọn Sự kiện được ẩn đi, trường chọn Kiểu tương tác (Dropdown danh mục) và Textarea Ghi chú hiển thị rõ ràng.

- **AC-05.2: Hiệu ứng chuyển động co giãn chiều cao form mượt mà (Smooth Height Animation)**
  - **Given** form đang hiển thị một trong hai tab ngữ cảnh,
  - **When** người dùng click chuyển qua lại giữa Tab 1 ("Gắn với Sự kiện") và Tab 2 ("Tương tác tự do"),
  - **Then** chiều cao của container form chuyển đổi co giãn mượt mà theo gia tốc chuẩn UI (`transition-all duration-300 ease-in-out`), không có hiện tượng giật giật (jump/flicker) hay làm nhảy các nút bấm bên dưới (zero layout shift).

- **AC-05.3: Chọn kiểu tương tác từ danh mục tùy chỉnh**
  - **Given** người dùng đang ở Tab "Tương tác tự do",
  - **When** click mở dropdown "Kiểu tương tác",
  - **Then** danh sách hiển thị đầy đủ các kiểu tương tác đang có của người dùng (gồm các kiểu mặc định và các kiểu tự tạo: Gọi điện, Gặp mặt, Nhắn tin, Ăn uống, Cà phê...) kèm icon tương ứng, và người dùng chọn được 1 kiểu tương tác mong muốn.

- **AC-05.4: Nhập ghi chú tương tác và kiểm soát độ dài ký tự**
  - **Given** người dùng nhập nội dung vào ô Textarea "Ghi chú",
  - **When** người dùng gõ văn bản,
  - **Then** bộ đếm ký tự góc dưới hiển thị chính xác số ký tự đã gõ trên tổng số 2000 ký tự (ví dụ: `45/2000 ký tự`), hỗ trợ gõ xuống dòng và hiển thị placeholder ấm áp khi ô trống.

- **AC-05.5: Validate dữ liệu và chặn gửi form khi thiếu thông tin bắt buộc**
  - **Given** người dùng để trống kiểu tương tác hoặc nhập ghi chú dưới 2 ký tự (hoặc chỉ toàn khoảng trắng),
  - **When** người dùng bấm nút "Lưu tương tác",
  - **Then** hệ thống chặn gửi form, hiển thị thông báo lỗi cụ thể tương ứng (*"Vui lòng chọn kiểu tương tác."* hoặc *"Nội dung ghi chú tương tác không được để trống."*), và dữ liệu các trường khác vẫn được giữ nguyên vẹn.

---

### US-06: Quản Lý Danh Mục Kiểu Tương Tác (CRUD Interaction Types)
*Là một người dùng Memoha,*
*Tôi muốn tự thêm, sửa, xóa các kiểu tương tác phù hợp với lối sống của mình qua Modal cài đặt,*
*Để hệ thống phản ánh đúng và tự nhiên các cách tôi kết nối với người thân.*

- **AC-06.1: Mở modal Quản lý kiểu tương tác qua nút Settings/Sliders**
  - **Given** người dùng đang ở màn hình `/interactions`,
  - **When** người dùng click vào nút icon `Sliders` / `Settings` cạnh tiêu đề trang,
  - **Then** Modal "Quản lý kiểu tương tác" mở ra ở chính giữa màn hình với danh sách các kiểu tương tác hiện có của tài khoản.

- **AC-06.2: Khởi tạo danh mục hạt giống mặc định (Seed Templates) cho tài khoản**
  - **Given** tài khoản người dùng chưa tạo kiểu tương tác tùy chỉnh nào,
  - **When** mở Modal Quản lý kiểu tương tác,
  - **Then** danh sách hiển thị sẵn 5 kiểu starter mặc định: `Gọi điện` (📞), `Gặp mặt` (👥), `Nhắn tin` (💬), `Ăn uống` (🍽️), và `Khác` (✨).

- **AC-06.3: Thêm mới kiểu tương tác tự định nghĩa**
  - **Given** Modal Quản lý kiểu tương tác đang mở,
  - **When** người dùng nhập tên kiểu mới (ví dụ: "Cà phê chuyện trò", 1–50 ký tự), chọn một icon đại diện (ví dụ: `Coffee`), và bấm nút "+ Thêm kiểu",
  - **Then** kiểu tương tác mới được lưu vào danh mục của người dùng, hiển thị ngay lập tức trong danh sách modal với số lượng sử dụng `0`, và xuất hiện ngay trong dropdown chọn kiểu ở form Thêm tương tác cũng như widget Quick Note tại Dashboard.

- **AC-06.4: Chỉnh sửa tên và icon kiểu tương tác**
  - **Given** một kiểu tương tác trong danh sách,
  - **When** người dùng click vào nút Sửa (Icon bút chì), đổi tên hiển thị hoặc chọn icon mới và lưu lại,
  - **Then** tên và icon mới được cập nhật đồng bộ, và tất cả các tương tác trong hệ thống đang mang kiểu này đều hiển thị theo tên/icon mới.

- **AC-06.5: Chặn xóa kiểu tương tác đang được sử dụng (`usedInteractionsCount > 0`)**
  - **Given** một kiểu tương tác đang được gắn với ít nhất 1 bản ghi tương tác trong tài khoản (`usedInteractionsCount >= 1`),
  - **When** người dùng quan sát dòng kiểu tương tác đó hoặc cố gắng thực hiện hành động xóa,
  - **Then** nút Xóa hiển thị ở trạng thái vô hiệu hóa (`disabled`) hoặc khi click hiển thị cảnh báo từ chối: *"Không thể xóa kiểu tương tác '[Tên]' vì đang có [X] tương tác sử dụng. Vui lòng chuyển các tương tác sang kiểu khác trước khi xóa."*, và dữ liệu hoàn toàn không bị xóa.

- **AC-06.6: Xóa an toàn kiểu tương tác chưa được sử dụng (`usedInteractionsCount === 0`)**
  - **Given** một kiểu tương tác chưa được gắn với bất kỳ tương tác nào (`usedInteractionsCount === 0`),
  - **When** người dùng click vào nút Xóa (Icon thùng rác),
  - **Then** hệ thống hiển thị Modal xác nhận xóa nhẹ nhàng, và khi người dùng bấm "Xác nhận xóa", kiểu tương tác được xóa thành công khỏi danh mục, thông báo Toast thành công hiển thị.

---

### US-07: Tìm Kiếm, Bộ Lọc Đa Tiêu Chí & Phân Trang Danh Sách Tương Tác
*Là một người dùng Memoha,*
*Tôi muốn nhanh chóng tìm kiếm và lọc danh sách tương tác theo người thân, loại tương tác hoặc thời gian,*
*Để tôi dễ dàng tra cứu lại những cuộc hội thoại hay kỷ niệm trong quá khứ.*

- **AC-07.1: Tìm kiếm theo từ khóa ghi chú hoặc tên người thân (Debounce 300ms)**
  - **Given** người dùng ở màn hình `/interactions`,
  - **When** người dùng nhập từ khóa tìm kiếm vào ô Search Input,
  - **Then** sau 300ms kể từ khi ngừng gõ, danh sách tự động lọc hiển thị các tương tác có ghi chú hoặc tên người thân chứa từ khóa (không phân biệt hoa/thường, không phân biệt dấu tiếng Việt).

- **AC-07.2: Lọc theo người thân, kiểu tương tác, ngữ cảnh sự kiện và khoảng thời gian**
  - **Given** người dùng thao tác trên thanh công cụ lọc,
  - **When** người dùng chọn một hoặc kết hợp nhiều bộ lọc (Người thân = "Mẹ", Kiểu = "Gọi điện", Thời gian = "Tháng này"),
  - **Then** danh sách tương tác lập tức lọc chính xác các bản ghi thỏa mãn đồng thời tất cả các điều kiện lọc được chọn.

- **AC-07.3: Phân trang chuẩn 10 tương tác mỗi trang & Kiểm soát biên phân trang**
  - **Given** danh sách kết quả có từ 11 tương tác trở lên,
  - **When** hiển thị trên giao diện,
  - **Then** hệ thống tự động phân trang với kích thước cố định 10 tương tác/trang (`pageSize = 10`),
  - **And** ở Trang 1: Nút "Trang trước" bị vô hiệu hóa (`disabled`), nút "Trang sau" khả dụng,
  - **And** ở Trang cuối: Nút "Trang sau" bị vô hiệu hóa (`disabled`), nút "Trang trước" khả dụng.

- **AC-07.4: Bảo toàn bộ lọc khi chuyển trang và tự động đặt lại trang khi đổi tiêu chí lọc**
  - **Given** người dùng đang áp dụng một bộ lọc và chuyển sang Trang 2,
  - **When** dữ liệu Trang 2 được tải lên,
  - **Then** toàn bộ các tham số bộ lọc và từ khóa tìm kiếm được bảo toàn 100%,
  - **And** nếu người dùng đổi tiêu chí lọc hoặc gõ từ khóa mới, hệ thống tự động đưa số trang hiện tại về Trang 1 (`currentPage = 1`).

- **AC-07.5: Empty State khi bộ lọc không có kết quả phù hợp**
  - **Given** người dùng áp dụng một tiêu chí tìm kiếm hoặc bộ lọc không có tương tác nào khớp,
  - **When** kết quả trả về rỗng (0 bản ghi),
  - **Then** hệ thống hiển thị thông báo: *"Không tìm thấy tương tác nào phù hợp với bộ lọc"*, kèm nút `Xóa bộ lọc` cho phép người dùng khôi phục lại danh sách đầy đủ với 1 cú click.

---

### US-08: Xem Chi Tiết, Chỉnh Sửa & Xóa Tương Tác
*Là một người dùng Memoha,*
*Tôi muốn có thể xem chi tiết, sửa đổi hoặc xóa một bản ghi tương tác đã lưu,*
*Để thông tin nhật ký của tôi luôn chính xác và cập nhật theo thực tế.*

- **AC-08.1: Xem chi tiết tương tác trong Drawer**
  - **Given** một thẻ tương tác trên dòng thời gian hoặc lưới thẻ,
  - **When** người dùng click vào thẻ hoặc chọn "Xem chi tiết" trong menu Kebab (`⋮`),
  - **Then** Drawer chi tiết tương tác trượt mở từ bên phải, hiển thị đầy đủ: Thời gian chính xác, danh sách người thân liên quan (kèm avatar và liên kết), kiểu tương tác, sự kiện gắn liền (nếu có), toàn bộ nội dung ghi chú không rút gọn, và thời điểm tạo bản ghi.

- **AC-08.2: Chỉnh sửa tương tác hiện có và cập nhật đồng bộ**
  - **Given** người dùng chọn "Chỉnh sửa" một tương tác,
  - **When** form chỉnh sửa mở ra với toàn bộ dữ liệu ban đầu được nạp sẵn, người dùng thay đổi người liên quan, kiểu tương tác hoặc ghi chú và bấm "Lưu thay đổi",
  - **Then** hệ thống cập nhật bản ghi thành công, đóng Drawer, và thẻ tương tác trên màn hình chính lập tức phản ánh thông tin mới nhất.

- **AC-08.3: Xóa tương tác an toàn với Modal xác nhận**
  - **Given** người dùng chọn "Xóa" một tương tác trong menu Kebab,
  - **When** click chọn Xóa,
  - **Then** hệ thống hiển thị Modal xác nhận cảnh báo: *"Bạn có chắc chắn muốn xóa bản ghi tương tác này? Thao tác này không thể hoàn tác."*, và khi người dùng xác nhận "Xóa vĩnh viễn", bản ghi được xóa sạch khỏi cơ sở dữ liệu và biến mất khỏi giao diện ngay lập tức.

- **AC-08.4: Hiển thị đồng bộ tương tác trên Hồ sơ Người thân (`/relationships/[id]`)**
  - **Given** một tương tác được tạo thành công gắn với người thân A (hoặc cả A và B),
  - **When** người dùng truy cập vào trang Hồ sơ chi tiết của người thân A tại `/relationships/[id]`,
  - **Then** trong tab "Lịch sử tương tác" của người thân A, bản ghi tương tác này hiển thị đầy đủ, chính xác và đồng bộ thời gian thực.

---

### US-09: Hợp Nhất Điểm Ghi Nhận Nhanh (Quick Note) Tại Dashboard
*Là một người dùng Memoha,*
*Tôi muốn widget "Ghi chú nhanh" tại trang Dashboard hoạt động hoàn toàn đồng bộ với Module Tương tác,*
*Để tôi có thể ghi nhanh cuộc trò chuyện với các kiểu tương tác tùy chỉnh của mình mà không cần chuyển màn hình.*

- **AC-09.1: Đồng bộ Dropdown "Hình thức tương tác" tại Dashboard từ Danh mục Tùy chỉnh**
  - **Given** người dùng đang ở trang Dashboard (`/home`) tại widget "Ghi chú nhanh (Quick Note)",
  - **When** dropdown "Hình thức tương tác" (`#quick-type`) được tải,
  - **Then** dropdown hiển thị danh sách các kiểu tương tác động lấy từ danh mục của người dùng (từ API `/api/interaction-types`), hoàn toàn không sử dụng mảng chuỗi hardcode cũ,
  - **And** nếu người dùng vừa thêm một kiểu tương tác mới (ví dụ: "Cà phê chuyện trò") trong Modal Quản lý kiểu tương tác, kiểu đó phải xuất hiện ngay trong dropdown này.

- **AC-09.2: Tạo tương tác từ Quick Note và xuất hiện tức thời trên Dòng thời gian `/interactions`**
  - **Given** người dùng chọn người thân, chọn hình thức tương tác từ danh mục và nhập nội dung ghi chú tại widget Quick Note Dashboard,
  - **When** người dùng bấm "Lưu ghi chú tương tác",
  - **Then** hệ thống gửi yêu cầu ghi nhận đến endpoint chung `/api/interactions`, lưu thành công vào cơ sở dữ liệu với thời điểm hiện tại (`now`),
  - **And** khi người dùng điều hướng sang màn hình `/interactions`, bản ghi này hiển thị ngay trên đầu Dòng thời gian và Lưới thẻ mà không cần thao tác đồng bộ thủ công.

- **AC-09.3: Sử dụng chung Quy tắc Validation Nghiệp vụ và Thông báo Lỗi**
  - **Given** người dùng thao tác tại widget Quick Note ở Dashboard,
  - **When** người dùng để trống người thân hoặc nhập nội dung ghi chú dưới 2 ký tự (hoặc quá 2000 ký tự),
  - **Then** hệ thống chặn gửi form và hiển thị thông báo lỗi đồng bộ chuẩn mực (*"Vui lòng chọn người thân"* hoặc *"Nội dung ghi chú tương tác phải từ 2 đến 2000 ký tự."*), đảm bảo tính nhất quán dữ liệu 100% giữa Dashboard và Module Tương tác.

- **AC-09.4: Đồng bộ Phản hồi Trạng thái Lưu và Làm mới Widget Quick Note**
  - **Given** người dùng lưu thành công tương tác từ Quick Note tại Dashboard,
  - **When** API trả về mã thành công `201 Created`,
  - **Then** widget Quick Note hiển thị thông báo phản hồi thành công màu xanh, tự động reset ô nhập ghi chú về rỗng, và đóng modal Quick Note (nếu thao tác từ popup modal trên mobile).

---

## 4. MA TRẬN TRUY VẾT YÊU CẦU (TRACEABILITY MATRIX)

| Mã AC | Yêu cầu Nghiệp vụ Gốc / Nguồn | Thuộc User Story | Trạng thái Độ phủ |
|---|---|---|:---:|
| **AC-01.1** | Sidebar: Tab 'Tương tác' dưới 'Dashboard' và trên 'Người Thương' | US-01 | Phủ 100% |
| **AC-01.2** | Định tuyến `/interactions` & Active Highlight trạng thái | US-01 | Phủ 100% |
| **AC-01.3** | Đáp ứng điều hướng Mobile / Bottom Navigation | US-01 | Phủ 100% |
| **AC-02.1** | Màn hình `/interactions` dạng Dòng thời gian (Timeline View) | US-02 | Phủ 100% |
| **AC-02.2** | Màn hình `/interactions` dạng Lưới thẻ (Grid Cards) & Hover card bóng nhẹ | US-02 | Phủ 100% |
| **AC-02.3** | Nút chuyển đổi View Mode & Lưu trạng thái ưu tiên | US-02 | Phủ 100% |
| **AC-02.4** | Trạng thái rỗng (Empty State) ban đầu của màn hình | US-02 | Phủ 100% |
| **AC-03.1** | Nút Primary `+ Thêm tương tác` ở góc trên bên phải | US-03 | Phủ 100% |
| **AC-03.2** | Chọn 1 người liên quan (Searchable Dropdown có/không dấu) | US-03 | Phủ 100% |
| **AC-03.3** | Hỗ trợ 1 tương tác cho NHIỀU người liên quan (Multi-select Chips) | US-03 | Phủ 100% |
| **AC-03.4** | Validate bắt buộc chọn ít nhất 1 người liên quan | US-03 | Phủ 100% |
| **AC-03.5** | Cảnh báo điều kiêng kỵ (Taboo warning) khi chọn người thân | US-03 | Phủ 100% |
| **AC-04.1** | Switch/Tabs: Nhánh 1 - Gắn với Sự kiện/Dịp lễ | US-04 | Phủ 100% |
| **AC-04.2** | Dropdown load sự kiện đã có, lọc thông minh theo người đã chọn | US-04 | Phủ 100% |
| **AC-04.3** | Chọn sự kiện & tự động gợi ý kiểu tương tác liên quan | US-04 | Phủ 100% |
| **AC-04.4** | Lưu tương tác gắn sự kiện & đồng bộ hiển thị hai chiều | US-04 | Phủ 100% |
| **AC-05.1** | Switch/Tabs: Nhánh 2 - Tương tác tự do | US-05 | Phủ 100% |
| **AC-05.2** | Animation co giãn chiều cao form mượt mà giữa 2 chế độ | US-05 | Phủ 100% |
| **AC-05.3** | Dropdown chọn kiểu tương tác từ danh mục tùy chỉnh | US-05 | Phủ 100% |
| **AC-05.4** | Textarea ghi chú (đếm ký tự, tối đa 2000 ký tự) | US-05 | Phủ 100% |
| **AC-05.5** | Validate dữ liệu & chặn gửi form khi thiếu thông tin | US-05 | Phủ 100% |
| **AC-06.1** | Nút icon Settings/Sliders cạnh tiêu đề mở modal Quản lý kiểu tương tác | US-06 | Phủ 100% |
| **AC-06.2** | Khởi tạo 5 kiểu starter templates mặc định cho người dùng | US-06 | Phủ 100% |
| **AC-06.3** | User/Admin tự định nghĩa thêm mới kiểu tương tác (Tên + Icon) | US-06 | Phủ 100% |
| **AC-06.4** | Chỉnh sửa tên và icon của kiểu tương tác | US-06 | Phủ 100% |
| **AC-06.5** | Chặn xóa kiểu tương tác nếu đang có tương tác sử dụng | US-06 | Phủ 100% |
| **AC-06.6** | Xóa an toàn kiểu tương tác khi chưa có tương tác sử dụng | US-06 | Phủ 100% |
| **AC-07.1** | Tìm kiếm từ khóa theo ghi chú / tên người (Debounce 300ms) | US-07 | Phủ 100% |
| **AC-07.2** | Lọc đa tiêu chí: người thân, kiểu, sự kiện, khoảng thời gian | US-07 | Phủ 100% |
| **AC-07.3** | Phân trang chuẩn 10 tương tác/trang & Kiểm soát biên đầu/cuối | US-07 | Phủ 100% |
| **AC-07.4** | Bảo toàn bộ lọc khi chuyển trang, reset trang khi đổi lọc | US-07 | Phủ 100% |
| **AC-07.5** | Empty State khi bộ lọc không có kết quả phù hợp | US-07 | Phủ 100% |
| **AC-08.1** | Xem chi tiết tương tác trong Drawer đầy đủ | US-08 | Phủ 100% |
| **AC-08.2** | Chỉnh sửa tương tác hiện có | US-08 | Phủ 100% |
| **AC-08.3** | Xóa tương tác an toàn với Modal xác nhận | US-08 | Phủ 100% |
| **AC-08.4** | Đồng bộ hiển thị tương tác trên Hồ sơ Người thân (`/relationships/[id]`) | US-08 | Phủ 100% |
| **AC-09.1** | Dropdown Hình thức tương tác ở Quick Note Dashboard dùng chung danh mục động | US-09 | Phủ 100% |
| **AC-09.2** | Tương tác từ Quick Note Dashboard xuất hiện tức thời trên Timeline `/interactions` | US-09 | Phủ 100% |
| **AC-09.3** | Quick Note Dashboard dùng chung API `/api/interactions` và validation logic | US-09 | Phủ 100% |
| **AC-09.4** | Đồng bộ trạng thái lưu và làm mới widget Quick Note sau khi tạo | US-09 | Phủ 100% |

**Tổng số Acceptance Criteria**: **40 ACs** độc lập, đơn vị, hoàn toàn kiểm thử được (DoD).

---

## 5. QUY TẮC NGHIỆP VỤ & VALIDATION DỮ LIỆU (BUSINESS RULES & DATA INTEGRITY)

### 5.1 Bảng Ràng Buộc Dữ Liệu (Field Validation Specifications)

| Tên trường | Kiểu dữ liệu | Bắt buộc | Giới hạn & Quy tắc | Thông báo lỗi khi vi phạm |
|---|---|:---:|---|---|
| `occurredAtUtc` | DateTime UTC | Có | Thời điểm quá khứ hoặc hiện tại. Không được vượt quá `now + 1 phút`. | *"Thời điểm tương tác không thể ở tương lai."* |
| `relativeIds` | Array[UUID] | Có | Ít nhất 1 ID người thân hợp lệ thuộc sở hữu của `userId` hiện tại. | *"Vui lòng chọn ít nhất một người thân liên quan."* |
| `contextMode` | Enum | Có | Giá trị: `EVENT` hoặc `CUSTOM`. | *"Ngữ cảnh tương tác không hợp lệ."* |
| `eventId` | UUID | Tùy chọn (Bắt buộc nếu `contextMode === 'EVENT'`) | Thuộc về `userId`. Phải tồn tại trong bảng sự kiện. | *"Sự kiện được chọn không tồn tại hoặc đã bị xóa."* |
| `interactionTypeId` | UUID / String | Bắt buộc nếu `contextMode === 'CUSTOM'` | Thuộc danh mục của `userId` hoặc mã starter hợp lệ. | *"Vui lòng chọn kiểu tương tác."* |
| `note` | String / Text | Có | Độ dài từ 2 đến 2000 ký tự (sau khi trim khoảng trắng). | *"Nội dung ghi chú tương tác phải từ 2 đến 2000 ký tự."* |
| `typeName` (Danh mục) | String | Có | Độ dài từ 1 đến 50 ký tự. Không được trùng tên trong cùng tài khoản. | *"Tên kiểu tương tác đã tồn tại. Vui lòng chọn tên khác."* |
| `typeIcon` (Danh mục) | String | Có | Tên icon hợp lệ trong bộ icon của hệ thống (Lucide icon). | *"Icon đại diện không hợp lệ."* |

---

## 6. PHỤ THUỘC KIẾN TRÚC & QUYẾT ĐỊNH PO (DECISION LOG & SA DEPENDENCIES)

### 6.1 Các Quyết Định PO Đã Khóa (PO Decision Baseline)
1. **PO-Q1 (Vị trí Sidebar)**: Đã chốt đặt tab "Tương tác" nằm ngay dưới "Dashboard" (`/home`) và ngay trên "Người Thương" (`/relationships`).
2. **PO-Q2 (Mô hình Danh mục Kiểu Tương tác)**: Cho phép người dùng tự do thêm/sửa/xóa kiểu tương tác cá nhân hóa, khởi tạo sẵn 5 kiểu starter (`Gọi điện`, `Gặp mặt`, `Nhắn tin`, `Ăn uống`, `Khác`).
3. **PO-Q3 (Tương tác Đa Người)**: Hỗ trợ 1 tương tác gắn cho nhiều người thân liên quan; hiển thị đồng bộ trên hồ sơ của từng người thân tham gia.
4. **PO-Q4 (Quy tắc Chặn Xóa Kiểu Tương tác)**: Tuyệt đối chặn xóa nếu kiểu tương tác đang được sử dụng bởi ít nhất 1 tương tác.
5. **PO-Q5 (Hợp Nhất Quick Note Dashboard & Module Tương Tác)**: Xác nhận Quick Note tại Dashboard là Quick Entry Point của Module Tương tác; chia sẻ cùng domain entity, cùng database, cùng API và dùng chung danh mục kiểu tương tác tùy chỉnh thay cho mảng hardcode.

### 6.2 Phụ Thuộc Kỹ Thuật Chuyển Giao Solution Architect (SA Architecture Tasks)
1. **SA-D1 (Mở rộng Cấu trúc Dữ liệu Tương tác Đa Người - Multi-relative Mapping)**:
   - Hiện tại bảng `dbo.InteractionNotes` đang giữ cột đơn `relative_id`.
   - SA thiết kế giải pháp: Tạo bảng liên kết `dbo.InteractionParticipants(interaction_id, relative_id, user_id)` hoặc cơ chế tương đương để hỗ trợ quan hệ 1 Tương tác - Nhiều Người thân mà vẫn bảo đảm RLS `TenantPolicy`.
2. **SA-D2 (Bảng Lưu Trữ Danh Mục Kiểu Tương Tác - Custom Interaction Types)**:
   - SA thiết kế bảng `dbo.UserInteractionTypes` (tương tự pattern `dbo.UserEventTypes` đã thành công ở EVT-07) gồm các trường: `type_id`, `user_id`, `display_name`, `normalized_name`, `icon_name`, `seed_code`, `created_at`.
3. **SA-D3 (API Contracts)**:
   - `GET /api/interactions`: Hỗ trợ filter theo `relativeId`, `eventId`, `typeId`, `fromUtc`, `toUtc`, phân trang `page`, `pageSize = 10`.
   - `POST /api/interactions`: Hỗ trợ payload đa người thân `{ relativeIds: string[], contextMode: 'EVENT' | 'CUSTOM', eventId?: string, typeId: string, occurredAtUtc: string, note: string }`.
   - `GET /api/interaction-types`, `POST /api/interaction-types`, `PUT /api/interaction-types/[id]`, `DELETE /api/interaction-types/[id]`.
4. **SA-D4 (Refactor Dashboard Quick Note Integration)**:
   - Cập nhật client-side trong `src/app/(app)/home/page.tsx` để nạp danh mục `/api/interaction-types` động thay cho mảng chuỗi hardcode `["Cà phê", "Gọi điện", "Gặp mặt", "Nhắn tin", "Ăn uống", "Khác"]`.

---

## 7. DEFINITION OF DONE (DOD) CHO BA

- [x] Đầy đủ User Stories theo chuẩn quốc tế: `As a... I want... So that...`
- [x] 100% Acceptance Criteria viết theo định dạng Gherkin đơn trị (`Given/When/Then`), không dùng văn xuôi mơ hồ.
- [x] Phủ đầy đủ toàn bộ yêu cầu người dùng:
  - Vị trí Sidebar `/interactions`.
  - Màn hình chính Timeline và Grid Cards kèm hover card bóng nhẹ.
  - Form Thêm tương tác chọn 1 hoặc nhiều người thân.
  - Switch/tabs 2 ngữ cảnh: Gắn sự kiện vs Tự do, kèm animation co giãn chiều cao mượt mà.
  - Quản lý danh mục kiểu tương tác (CRUD, seed templates, chặn xóa an toàn).
  - Validation dữ liệu, Empty States, Phân trang 10/trang.
  - **Hợp nhất hoàn toàn Dashboard Quick Note vào cùng domain entity, dùng chung danh mục kiểu tương tác động và API chung.**
- [x] Bảng ma trận truy vết (Traceability Matrix) đạt độ phủ **40/40 ACs (100%)**.
- [x] Lưu tài liệu chuẩn mực tại đường dẫn: `D:\Project_hoangdn\memoha\docs\specs\SPEC-INTERACTIONS.md`.
