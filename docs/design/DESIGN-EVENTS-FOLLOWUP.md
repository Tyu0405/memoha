# BẢN THIẾT KẾ CHI TIẾT GIAO DIỆN & TRẢI NGHIỆM NGƯỜI DÙNG: TRANG SỰ KIỆN & FORM TẠO MỚI (FOLLOW-UP REDESIGN)
## Mã tài liệu: `DESIGN-EVENTS-FOLLOWUP.md` | Sprint Task: `EVT-07-UX`
**Dự án**: Memoha — Khu vườn ký ức & nhắc nhở ngày đặc biệt cho người bạn thương  
**Tác giả**: UI/UX Designer Agent (Memoha Team)  
**Tham chiếu đầu vào**:
- Hình ảnh thiết kế thực tế từ PO: `image.png`, `image-2.png`, `image-3.png`
- Đặc tả yêu cầu kỹ thuật & nghiệp vụ: `docs/specs/SPEC-EVENTS-FOLLOWUP.md` (v1.0 - 26 ACs)
- Các quy chuẩn nền tảng kế thừa: `docs/design/DESIGN-EVENTS-UX-TYPES.md` (v1.2), `DESIGN-EVENTS-GIFTS.md` (EVT-05)
- Bộ quy chuẩn thiết kế: Emil Kowalski UI Polish (`emil-design-eng`), Apple Human Interface Guidelines (`apple-design`), Memoha Editorial Garden tokens

---

## 1. TỔNG QUAN & TẦM NHÌN TRẢI NGHIỆM (DESIGN VISION)

### 1.1 Bối cảnh & Mục tiêu Nâng cấp Sprint EVT-07
Sau các đợt phát hành `EVT-05` (liên kết Quà tặng) và `EVT-06` (tái cấu trúc Cài đặt & dọn dẹp trang Sự kiện), phản hồi thực tế từ Product Owner (PO) và người dùng cuối đã chỉ ra 4 điểm nghẽn trải nghiệm cần giải quyết dứt điểm:
1. **Trực quan bộ lọc thời gian & Tỉ lệ nút tác vụ**: Người dùng mở trang Sự kiện với mong muốn thấy ngay các ngày đặc biệt diễn ra trong tháng này thay vì danh sách dàn trải vô tận; đồng thời nút "Loại dịp lễ" cũ có kích thước quá to ngang ngửa nút hành động chính `+ Thêm sự kiện`, làm loãng phân cấp thị giác.
2. **Quyền làm chủ các loại dịp ban đầu (Seed Occasion Types)**: 5 loại dịp mặc định trước đây bị khóa cứng nhãn "Hệ thống cố định", gây ức chế khi người dùng muốn tinh chỉnh ngôn từ cá nhân (ví dụ: đổi "Sinh nhật" thành "Sinh nhật người thương" hoặc xóa "Cuộc hẹn" nếu không dùng). Hệ thống cần chuyển đổi 5 loại này thành **gợi ý ban đầu có thể sửa/xóa theo từng tài khoản**, nhưng phải **chặn tuyệt đối việc xóa loại đang có sự kiện** để ngăn ngừa mất dữ liệu.
3. **Giải phóng không gian chọn người liên quan (Searchable Multi-select)**: Giao diện dàn pill button trải ngang cũ khi danh bạ người thân vượt quá 8–10 người sẽ làm vỡ chiều dọc form tạo mới, đẩy nút Lưu xuống quá sâu. Cần thay thế bằng một ô chọn tìm kiếm đa năng tích hợp Dropdown thông minh, tìm không dấu, tìm theo biệt danh, hiển thị Chip Tag có nút gỡ nhanh `×` và tự động cảnh báo điều kiêng kỵ (Taboo).
4. **Độ tin cậy tuyệt đối của luồng lưu sự kiện (Form Save Flow & Direct Route)**: Khắc phục triệt để tình trạng form đóng nhưng danh sách không cập nhật, hoặc lỗi server làm kẹt nút bấm / mất trắng dữ liệu người dùng. Thiết kế chuẩn hóa luồng xử lý lỗi, phản hồi Toast ấm áp và cập nhật giao diện tức thì trên cả 2 phương thức: Side Drawer và Direct Route `/events/new`.

### 1.2 Bảng so sánh Trước & Sau Cải tiến (Before / After Matrix)
*Áp dụng chuẩn đánh giá Emil Kowalski:*

| Yếu tố giao diện | Trước cải tiến (EVT-06) | Sau cải tiến (EVT-07-UX) | Giá trị trải nghiệm (Why) |
|---|---|---|---|
| **Nút "Loại dịp lễ"** | Nút viền bo tròn lớn, chiếm spotlight ngang ngửa nút `+ Thêm sự kiện` | Nút thu nhỏ dạng compact (`text-xs font-medium px-3 py-1.5 rounded-full border-border/80 hover:bg-muted/60`), icon Tag thanh mảnh 14px | Tôn vinh nút CTA chính "+ Thêm sự kiện", giảm nhiễu thị giác ở header |
| **Bộ lọc thời gian mặc định** | Mặc định chọn `ALL` ("Tất cả thời gian") | Mặc định khởi tạo `MONTH` ("Trong tháng này") kèm Empty State chuyên biệt | Đưa thông tin có tính cấp thiết và gần gũi nhất lên đầu; người dùng không cần thao tác lọc thêm |
| **5 Loại dịp ban đầu** | Bị khóa cứng "Hệ thống cố định", người dùng không thể đổi tên hoặc xóa | 5 loại ban đầu là gợi ý per-user, có đầy đủ icon Sửa (Pencil) và Xóa (Trash); chặn xóa khi `usedEventsCount > 0` | Trao quyền cá nhân hóa tối đa cho người dùng nhưng vẫn đảm bảo an toàn toàn vẹn dữ liệu |
| **Trường hợp xóa hết loại dịp** | Không xảy ra vì bị khóa cứng | Hiển thị Empty CTA tối giản: "Chưa có loại dịp nào. Bấm để tạo loại mới" | Tôn trọng lựa chọn của người dùng, không tự động khôi phục ngầm ép buộc |
| **Chọn người liên quan** | Dàn hàng ngang các pill `Ba (Gia đình) +`, vỡ layout khi có >8 người | Searchable Multi-select Dropdown: tìm không dấu, tìm biệt danh, chip tag gắn nút `×` | Tiết kiệm diện tích, tìm kiếm siêu nhanh cả khi danh bạ có hàng trăm người |
| **Cảnh báo điều kiêng kỵ** | Rời rạc, chỉ thấy khi vào chi tiết người thân | Tự động xuất hiện banner cảnh báo màu hổ phách/đất nung bên dưới ô chọn ngay khi chip người có taboo được gắn | Ngăn chặn việc chọn quà hoặc tổ chức kỷ niệm phạm vào điều cấm kỵ của người thân |
| **Luồng lưu sự kiện mới** | Sử dụng `router.back()` làm kẹt giao diện, danh sách không cập nhật tức thì | Drawer đóng êm dịu, mutation revalidate ngay tại chỗ, Toast ấm áp xuất hiện 3s, Direct route `/events/new` chuyển trang mượt | Phản hồi xác thực rõ ràng, loại bỏ cảm giác hoài nghi "đã lưu được chưa?" |
| **Xử lý lỗi khi lưu** | Form đóng hoặc spinner vô hạn, mất dữ liệu nhập | Form giữ nguyên 100% dữ liệu, banner lỗi nổi bật phía trên, nút Lưu mở khóa ngay để sửa | An toàn dữ liệu, chống ức chế thao tác (Zero Data Loss) |

---

## 2. DESIGN TOKENS, TYPOGRAPHY & QUY CHUẨN POLISH (EMIL & APPLE GUIDELINES)

### 2.1 Hệ Thống Bảng Màu Ngữ Nghĩa (Memoha Editorial Garden Semantic Tokens)
Memoha sử dụng không gian màu ấm áp OKLCH lấy cảm hứng từ khu vườn thảo mộc, tạo cảm giác an yên, tin cậy:

| Token Name | Giá trị Hex / OKLCH | Vai trò ngữ nghĩa trong EVT-07 |
|---|---|---|
| `--color-canvas` | `#FAF8F5` (`oklch(98.2% 0.006 75)`) | Nền không gian tổng thể của trang web |
| `--color-surface` | `#FFFFFF` (`oklch(100% 0 0)`) | Nền các thẻ sự kiện chính, nền popup modal |
| `--color-surface-soft` | `#F5F2EB` (`oklch(96.0% 0.012 75)`) | Nền thẻ phụ (Card phụ Ngày và cách lặp, nền Dropdown menu) |
| `--color-primary` | `#4A6B53` (`oklch(48.5% 0.065 145)`) | Sage Green đậm: Nút CTA chính `+ Thêm sự kiện`, nút `Lưu sự kiện`, trạng thái focus |
| `--color-primary-hover`| `#3D5844` (`oklch(42.0% 0.065 145)`) | Trạng thái hover của nút primary (nhấn sâu, chắc chắn) |
| `--color-primary-soft` | `#E8EFEA` (`oklch(94.5% 0.022 145)`) | Nền Chip Tag người thân đã chọn, badge số lượng sự kiện `(5)` |
| `--color-text-main` | `#2D312E` (`oklch(31% 0.012 160)`) | Màu chữ chính (Heading 1, 2, tên sự kiện, tiêu đề form) — Tương phản 11.2:1 (Đạt AAA) |
| `--color-text-muted` | `#636B66` (`oklch(53% 0.015 155)`) | Màu phụ đề, label thứ cấp, text placeholder — Tương phản 5.4:1 (Đạt AA) |
| `--color-border-subtle`| `#E5E0D8` (`oklch(90% 0.01 75)`) | Đường viền hairline tinh tế của card, input và dropdown |
| `--color-border-focus` | `#4A6B53` (`oklch(48.5% 0.065 145)`) | Đường viền 2px bao quanh khi focus input / phím Tab |
| `--color-terracotta` | `#A3523B` (`oklch(52% 0.12 35)`) | Màu đất nung: Icon xóa (Trash), nút `×` trên Chip, cảnh báo kiêng kỵ |
| `--color-terracotta-bg`| `#FDF2EE` (`oklch(96.5% 0.025 35)`) | Nền thông báo lỗi chặn xóa loại dịp, nền cảnh báo taboo |
| `--color-toast-bg` | `#2A322C` (`oklch(28% 0.02 155)`) | Nền đen xanh thẫm của Warm Toast thông báo thành công |

### 2.2 Quy Chuẩn Typography & Nhịp Phân Cấp Thị Giác (Visual Hierarchy)
Áp dụng thang đo tỷ lệ Major Second (1.125) kết hợp font chữ Serif/Sans hiện đại:
- **Eyebrow Header**: `font-sans text-xs tracking-wider uppercase text-muted-foreground font-semibold` ("NHỮNG NGÀY ĐẶC BIỆT")
- **Page Title**: `font-serif text-3xl md:text-4xl font-normal text-foreground tracking-tight leading-snug` ("Sự kiện/dịp lễ")
- **Subtitle**: `font-sans text-sm md:text-base text-muted-foreground leading-relaxed` ("Những ngày sinh, kỷ niệm và cuộc hẹn không thể bỏ lỡ.")
- **Section Heading**: `font-sans text-base font-semibold text-foreground` ("Tất cả sự kiện", "Người liên quan")
- **Card Title**: `font-sans text-lg md:text-xl font-semibold text-foreground tracking-tight` ("Sinh nhật Mẹ")
- **Label / Tag**: `font-sans text-xs md:text-sm font-medium` ("Sinh nhật", "Mẹ (Mẹ yêu)")
- **Input Text / Body**: `font-sans text-sm leading-normal text-foreground`

### 2.3 Quy Chuẩn Chuyển Động & Phản Hồi Xúc Giác (Micro-interactions & Physics)
Tuân thủ nguyên tắc Emil Kowalski:
1. **Nút bấm phản hồi xúc giác (`:active`)**: Mọi nút bấm và chip tag đều có `transform: scale(0.97)` với thời gian chuyển đổi `120ms cubic-bezier(0.23, 1, 0.32, 1)`. Tạo cảm giác vật lý nén cơ học khi ngón tay chạm vào.
2. **Xuất hiện có nguồn gốc (`transform-origin`)**:
   - Popup Modal: Cố định tâm màn hình (`transform-origin: center`), xuất hiện từ `scale(0.95)` và `opacity: 0` lên `scale(1)` và `opacity: 1` trong `180ms ease-out`. (Tuyệt đối không scale từ 0).
   - Searchable Dropdown: Xuất hiện từ mép dưới của input (`transform-origin: top center`), trượt nhẹ `translateY(-4px)` lên `translateY(0)` trong `150ms ease-out`.
   - Side Drawer: Trượt ngang từ mép phải màn hình `translateX(100%)` về `translateX(0)` với đường cong iOS Drawer `cubic-bezier(0.32, 0.72, 0, 1)` trong `280ms`.
3. **Staggered Entry**: Danh sách sự kiện xuất hiện so le nhẹ `calc(var(--index) * 40ms)` (tối đa 240ms tổng), không cản trở thao tác click của người dùng.
4. **Tôn trọng `prefers-reduced-motion`**: Khi người dùng bật tính năng giảm chuyển động, toàn bộ thuộc tính `transform` được thay thế bằng chuyển đổi độ mờ đơn thuần `opacity: 0` sang `1` trong `150ms`, loại bỏ hoàn toàn các hiệu ứng trượt.

---

## 3. THIẾT KẾ CHI TIẾT TRANG SỰ KIỆN `/events` (DESKTOP & MOBILE)

```
+------------------------------------------------------------------------------------------------------+
| [Memoha Logo]                                                                      (O) Privacy Shield|
|------------------------------------------------------------------------------------------------------|
| (Sidebar)         NHỮNG NGÀY ĐẶC BIỆT                                                                |
| - Góc Bình Yên    Sự kiện/dịp lễ                           [tag Loại dịp lễ]   [+ Thêm sự kiện]     |
| - Người Thương    Những ngày sinh, kỷ niệm và cuộc hẹn...   (compact, outline)   (sage green, solid) |
| - Sự kiện/dịp lễ                                                                                     |
| - Quà Tặng        +-----------------------------+ +--------------------+ +--------------------+      |
| - Ký Ức           | Tìm sự kiện, người thương...| | Tất cả loại dịp lễ v | | Trong tháng này  v |      |
| - Cài đặt         +-----------------------------+ +--------------------+ +--------------------+      |
|                                                                             (Mặc định MONTH)         |
|                   Sự kiện trong tháng (5)                                           [Ngày diễn ra ^] |
|                                                                                                      |
|                   +--------------------------------------------------------------------------------+ |
|                   | Sinh nhật Mẹ   [Sinh nhật]                                                     | |
|                   | Một lần (2026-11-03) - Lần tới: 3/11/2026                                      | |
|                   | Người liên quan: (Ba (Ba)) (Mẹ (Mẹ yêu))                                       | |
|                   | ------------------------------------------------------------------------------ | |
|                   | [gift] Quà tặng dịp này                                          [Ghi chú quà] | |
|                   | Chưa có quà gắn với dịp này.                                                   | |
|                   | [1 mốc đã tạm dừng]                       [Xem chi tiết] [Đánh dấu đã diễn ra] | |
|                   +--------------------------------------------------------------------------------+ |
+------------------------------------------------------------------------------------------------------+
```

### 3.1 Bố cục Header & Nút Tác vụ Compact
- **Vị trí**: Nằm ngang hàng với khối tiêu đề chính ở góc trên bên phải.
- **Nút "Loại dịp lễ" (Compact Occasion Type Trigger)**:
  - Kiểu dáng: Nút dạng viên thuốc (Pill outline), viền mỏng `border border-border/80 text-foreground/80 bg-surface hover:bg-muted/50`.
  - Kích thước: Thu nhỏ với `px-3 py-1.5 text-xs font-medium gap-1.5`, icon thẻ giá (`Tag`) kích thước nhỏ 14×14px nét thanh 1.5px.
  - Phân cấp thị giác: Thấp hơn rõ rệt so với nút CTA chính, đóng vai trò công cụ cài đặt/quản trị bổ trợ.
- **Nút "+ Thêm sự kiện" (Primary Action)**:
  - Kiểu dáng: Nền Sage Green đặc trưng (`bg-primary text-primary-foreground hover:bg-primary-hover shadow-sm hover:shadow`), bo tròn mềm mại `rounded-full px-4 py-2 text-sm font-medium gap-2`.
  - Icon: Dấu cộng `+` 16×16px nét đậm. Khi bấm vào, kích hoạt Drawer tạo sự kiện trượt từ phải.

### 3.2 Thanh Bộ Lọc & Tìm Kiếm Đa Tiêu Chí
Thanh lọc được thiết kế thành một hàng 3 cột linh hoạt (trên Desktop) và xếp chồng 2 hàng (trên Mobile):
1. **Ô Tìm kiếm từ khóa (`SearchInput`)**:
   - Chiếm tỉ lệ lớn (Flex-grow 1 hoặc min-width 280px).
   - Placeholder: *"Tìm sự kiện, người thương..."*
   - Tự động debounce 200ms khi gõ, lọc realtime cả tên sự kiện lẫn tên người liên quan.
2. **Dropdown Loại dịp lễ (`TypeFilterSelect`)**:
   - Tùy chọn đầu tiên: *"Tất cả loại dịp lễ"* (`ALL`).
   - Các tùy chọn tiếp theo: Liệt kê động toàn bộ danh sách loại dịp hiện có của người dùng (bao gồm các loại ban đầu đã sửa tên và các loại mới tạo).
3. **Dropdown Bộ lọc thời gian (`TimeFilterSelect`) — Điểm chốt cốt lõi**:
   - **Giá trị khởi tạo mặc định**: Luôn là `"Trong tháng này"` (`MONTH`) khi người dùng truy cập trang `/events` (Đáp ứng `AC-01.3`).
   - Các tùy chọn có sẵn trong dropdown:
     - `MONTH`: *"Trong tháng này"* (Mặc định)
     - `UPCOMING_30`: *"30 ngày tới"*
     - `ALL`: *"Tất cả thời gian"*
   - Cập nhật tức thì: Khi người dùng chọn lại mốc thời gian, danh sách thẻ bên dưới tự động lọc lại tức thì không cần tải lại trang.

### 3.3 Thiết Kế Chuyên Biệt: Empty State "Trong tháng này"
Khi bộ lọc đang ở chế độ `"Trong tháng này"` (`MONTH`) nhưng tài khoản không có bất kỳ sự kiện nào có `nextOccurrence` rơi vào tháng hiện tại:

```
+------------------------------------------------------------------------------------------+
|                                                                                          |
|                                       [  Lịch 🌿  ]                                      |
|                                                                                          |
|                          Không có sự kiện nào trong tháng này                            |
|             Tháng này khu vườn của bạn đang yên ả. Bạn có thể xem toàn bộ sự kiện        |
|                  ở các tháng khác hoặc thêm một dịp hẹn mới để chuẩn bị chu đáo.         |
|                                                                                          |
|                    [ Xem tất cả sự kiện ]         [ + Thêm sự kiện ]                     |
|                      (Outline, đổi filter ALL)        (Sage green primary)               |
|                                                                                          |
+------------------------------------------------------------------------------------------+
```

- **Icon minh họa**: Icon lịch kết hợp nhành lá nhỏ cách điệu, nét mảnh 1.5px, màu xanh rêu nhạt ấm áp (`text-primary/40`).
- **Tiêu đề thông điệp**: *"Không có sự kiện nào trong tháng này"* (`font-serif text-xl font-normal text-foreground mt-3`).
- **Nội dung hướng dẫn**: *"Tháng này khu vườn của bạn đang yên ả. Bạn có thể xem toàn bộ sự kiện ở các tháng khác hoặc thêm một dịp hẹn mới để chuẩn bị chu đáo."* (`text-sm text-muted-foreground max-w-md mx-auto mt-1.5`).
- **Cụm 2 nút hành động nhanh (Dual CTA)**:
  1. Nút phụ *"Xem tất cả sự kiện"*: Bấm vào sẽ đổi ngay giá trị `TimeFilter` thành `"ALL"`, giúp người dùng lướt nhanh các sự kiện sắp tới trong tương lai hoặc quá khứ mà không cần mở dropdown.
  2. Nút chính `"+ Thêm sự kiện"`: Mở ngay Drawer tạo sự kiện mới.

---

## 4. POPUP QUẢN LÝ LOẠI DỊP LỄ GỢI Ý BAN ĐẦU (USER-LEVEL SEED TYPES CRUD)

### 4.1 Triết Lý Tái Thiết Kế: Từ "Khóa cứng" sang "Gợi Ý Trao Quyền"
PO đã quyết định hủy bỏ cơ chế "Hệ thống cố định" của 5 loại mặc định. Trong Memoha:
- 5 loại ban đầu: `Sinh nhật`, `Kỷ niệm`, `Cuộc hẹn`, `Ngày lễ`, `Khác`.
- Được khởi tạo tự động trong DB dưới dạng các bản ghi riêng lẻ cho từng người dùng (`user_id`).
- Người dùng có toàn quyền: **Đổi tên** và **Xóa** bất kỳ loại nào trong 5 loại này (cũng như các loại do họ tự tạo thêm).
- **Nguyên tắc an toàn dữ liệu số 1**: Nếu loại dịp đang có bất kỳ sự kiện nào sử dụng (`usedEventsCount > 0`), hệ thống **CHẶN TUYỆT ĐỐI** thao tác xóa. Bỏ hoàn toàn cơ chế tự ý remap sang `Khác` làm sai lệch chủ ý của người dùng.

### 4.2 Cấu Trúc & Giao Diện Popup Modal `EventTypesModal`

```
+-------------------------------------------------------------------------+
| Loại dịp lễ trong Memoha                                            [X] |
| Phân loại những ngày đặc biệt để bạn dễ tìm và chuẩn bị chu đáo.        |
|                                                                         |
| Danh sách loại dịp của bạn (5)                                          |
| +---------------------------------------------------------------------+ |
| | Sinh nhật                                            [✏️]  [🗑️]      | |
| | Kỷ niệm                                              [✏️]  [🗑️]      | |
| | Cuộc hẹn                                             [✏️]  [🗑️]      | |
| | Ngày lễ                                              [✏️]  [🗑️]      | |
| | Khác                                                 [✏️]  [🗑️]      | |
| +---------------------------------------------------------------------+ |
|                                                                         |
| Thêm loại dịp mới                                                       |
| +-----------------------------------------+ +-------------------------+ |
| | Ví dụ: Đầy tháng                        | | + Thêm loại             | |
| +-----------------------------------------+ +-------------------------+ |
|                                                                         |
|                                                                 [Đóng]  |
+-------------------------------------------------------------------------+
```

### 4.3 Hành Vi & Trạng Thái Tương Tác Của Danh Sách
1. **Hiển thị từng dòng**:
   - Tên loại dịp hiển thị rõ ràng, font vừa vặn (`text-sm font-medium text-foreground`).
   - Cặp icon thao tác bên phải:
     - **Icon Sửa (`Pencil`)**: Màu xám trung tính `text-muted-foreground hover:text-foreground`, có tooltip "Đổi tên loại dịp".
     - **Icon Xóa (`Trash2`)**: Màu xám đất nung `text-muted-foreground hover:text-terracotta`, có tooltip "Xóa loại dịp".
2. **Luồng Đổi tên (Inline Rename Flow)**:
   - Khi bấm vào icon `Pencil`, dòng loại dịp chuyển sang chế độ chỉnh sửa tại chỗ (Inline Input):
     - Ô nhập text chứa sẵn tên hiện tại, tự động focus và bôi đen toàn bộ chữ.
     - Hai nút thao tác nhanh: `Lưu` (Sage green) và `Hủy` (dấu `✕` mờ). Phím `Enter` để lưu, `Escape` để hủy.
   - Validation đổi tên:
     - Độ dài 1–64 ký tự (sau khi trim).
     - Loại bỏ các ký tự HTML nguy hiểm `< >` hoặc ký tự điều khiển ASCII.
     - Không trùng lặp với loại dịp khác của cùng người dùng (so khớp chữ hoa/thường không phân biệt).
   - Đồng bộ tức thì: Khi lưu thành công, API cập nhật bản ghi trong DB. Danh sách sự kiện ngoài trang chính `/events` và dropdown trong form tạo mới được revalidate ngay lập tức; các thẻ sự kiện đang gắn loại này đổi sang tên mới ngay mà không cần reload trang.
3. **Luồng Xóa Loại Dịp & Cơ Chế Chặn Xóa An Toàn**:
   - Khi người dùng bấm icon `Trash2`:
     - **Trường hợp A: Loại dịp đang có sự kiện (`usedEventsCount > 0`)**:
       - Hệ thống hiển thị hộp thoại cảnh báo dạng Alert Modal màu đất nung:
       - *Tiêu đề*: "Không thể xóa loại dịp này"
       - *Nội dung*: "Loại dịp **'{tên}'** đang được sử dụng bởi **{N} sự kiện**. Để bảo vệ dữ liệu, Memoha không thể xóa loại này. Vui lòng chuyển các sự kiện đó sang loại khác trước khi thực hiện xóa."
       - *Nút duy nhất*: "Đã hiểu" (Đóng cảnh báo, không xóa bất cứ thứ gì).
       - Tuyệt đối không có lựa chọn "Tự động chuyển sang Khác".
     - **Trường hợp B: Loại dịp rỗng (`usedEventsCount === 0`)**:
       - Hệ thống mở Confirm Dialog nhẹ nhàng: "Bạn có chắc chắn muốn xóa loại dịp '{tên}' không?"
       - Nút xác nhận: "Xóa" (Màu đất nung `bg-terracotta text-white`).
       - Khi xác nhận, gửi yêu cầu `DELETE /api/event-types/[id]`. Nhận HTTP 204 No Content, dòng biến mất với hiệu ứng fade-out và thu nhỏ chiều cao mượt mà.

### 4.4 Xử Lý Trường Hợp Đặc Biệt: Người Dùng Xóa Hết Toàn Bộ Loại Dịp (Zero-types State)
Khi người dùng xóa sạch cả 5 loại ban đầu và không còn loại nào trong danh sách:
- **Triết lý**: Tôn trọng quyền của người dùng; hệ thống **KHÔNG TỰ ĐỘNG TÁI TẠO** ngầm 5 loại mặc định cũ (tránh hành vi ép buộc khiến người dùng bực mình).
- **Giao diện trong Popup**:
  - Danh sách hiển thị một khối thông báo tối giản: *"Bạn chưa có loại dịp nào. Hãy nhập tên ở ô bên dưới để tạo loại đầu tiên của riêng bạn."*
- **Giao diện trong Form Tạo Sự Kiện Mới**:
  - Ô chọn `Loại sự kiện *` hiển thị một nút CTA dạng link: *"Chưa có loại dịp nào — Bấm để tạo loại mới"*.
  - Khi người dùng bấm vào, một popover nhỏ mở ra ngay tại chỗ cho phép gõ tên loại (ví dụ: "Ngày giỗ", "Họp mặt") và bấm "Tạo & Chọn ngay", không làm gián đoạn luồng điền form sự kiện.

---

## 5. FORM TẠO SỰ KIỆN MỚI (DRAWER & DIRECT ROUTE `/events/new`)

```
+-------------------------------------------------------------------------+
| <- Đóng                                                                 |
| Tạo sự kiện mới                                                         |
|                                                                         |
| [!] Banner thông báo lỗi nếu có (Giữ nguyên form, không mất dữ liệu)    |
|                                                                         |
| +---------------------------------------------------------------------+ |
| | Tên sự kiện *                                                       | |
| | [ Sinh nhật Mẹ                                                    ] | |
| +---------------------------------------------------------------------+ |
|                                                                         |
| +---------------------------------------------------------------------+ |
| | Loại sự kiện *                                                      | |
| | [ Sinh nhật                                                       v]| |
| +---------------------------------------------------------------------+ |
|                                                                         |
| v Ngày và cách lặp                                                      |
|   Kiểu lặp lại *                                                        |
|   [ Hằng năm (Dương lịch)                                           v]  |
|   +-----------------------+     +-----------------------+               |
|   | Tháng (Dương) *       |     | Ngày (Dương) *        |               |
|   | [ 11                ] |     | [ 3                 ] |               |
|   +-----------------------+     +-----------------------+               |
|                                                                         |
| +---------------------------------------------------------------------+ |
| | Địa điểm (không bắt buộc)                                           | |
| | [ Nhà hàng Sen Tây Hồ                                             ] | |
| +---------------------------------------------------------------------+ |
|                                                                         |
| Người liên quan                                                         |
| +---------------------------------------------------------------------+ |
| | [Ba (Ba) x] [Mẹ (Mẹ yêu) x]  | Tìm và chọn người thân...            | |
| +---------------------------------------------------------------------+ |
| (Dropdown xổ xuống khi focus: tìm không dấu, biệt danh)                 |
|                                                                         |
| [!] ⚠️ Lưu ý điều kiêng kỵ của người liên quan:                         |
|     - Mẹ: Dị ứng hải sản có vỏ, kiêng hoa ly trắng                      |
|                                                                         |
| +---------------------------------------------------------------------+ |
| | [ Lưu sự kiện ]                                                     | |
| | (Sage green, spinner êm khi đang submit, reset khi lỗi)             | |
| +---------------------------------------------------------------------+ |
+-------------------------------------------------------------------------+
```

### 5.1 Khung Chứa Form: Hỗ Trợ Kép (Dual Presentation Pattern)
Form tạo sự kiện được đóng gói thành một component tái sử dụng duy nhất (`NewEventFormInner`), hoạt động mượt mà trên 2 phương thức hiển thị:
1. **Trượt từ cạnh phải (Side Drawer)**:
   - Kích hoạt khi bấm `+ Thêm sự kiện` từ trang `/events`.
   - Chiều rộng `w-full max-w-lg md:max-w-xl`, chiều cao 100vh, trượt từ phải sang với lớp phủ nền `backdrop-blur-sm bg-black/30`.
   - Bẫy tiêu điểm (Focus Trap) chuẩn ARIA, hỗ trợ phím `Escape` để đóng và tự động focus vào ô "Tên sự kiện" khi mở ra.
2. **Trang truy cập trực tiếp (`/events/new`)**:
   - Khi người dùng bookmark, mở tab mới hoặc tải trực tiếp URL `/events/new`.
   - Form được bọc trong layout căn giữa trang (`max-w-2xl mx-auto py-8 px-4`), tiêu đề có nút `← Quay lại trang Sự kiện`.
   - Bảo toàn 100% trải nghiệm và logic xử lý nghiệp vụ giống hệt Drawer.

### 5.2 Xử Lý Kiểm Tra Dữ Liệu (Client-side Form Validation)
Trước khi gửi dữ liệu lên server, form thực hiện kiểm tra tính hợp lệ tức thì:
- **Tên sự kiện**: Bắt buộc nhập. Nếu để trống hoặc chỉ toàn dấu cách trắng, viền ô chuyển sang màu đỏ nhạt đất nung kèm dòng chữ cảnh báo: *"Vui lòng nhập tên sự kiện"*. Focus tự động nhảy về ô này.
- **Loại sự kiện**: Bắt buộc chọn. Nếu người dùng chưa có loại nào, hướng dẫn tạo loại mới trước khi lưu.
- **Ngày & Cách lặp**:
  - Với sự kiện một lần: Ngày phải đúng định dạng ngày tháng hợp lệ.
  - Với sự kiện hằng năm: Ngày và tháng phải tạo thành một ngày hợp lệ trong năm (chặn nhập ngày 31 cho các tháng 4, 6, 9, 11; ngày 29 tháng 2 xử lý cho năm nhuận).

### 5.3 Luồng Lưu Dữ Liệu & Phản Hồi Trạng Thái (Reliable Form Save Flow)
Khắc phục hoàn toàn lỗi người dùng phản ánh không lưu được:
1. **Khi bấm "Lưu sự kiện"**:
   - Nút chuyển sang trạng thái Loading: Icon dấu check hoặc nhịp đập êm (subtle pulse), text đổi thành *"Đang lưu..."*, con trỏ chuột dạng `cursor-wait`, vô hiệu hóa nút để chống double-click.
2. **Kịch bản Thành Công (Happy Path - HTTP 201 Created)**:
   - **Với Drawer**: Drawer tự động trượt đóng lại êm dịu (`240ms`). Trang `/events` phía dưới lập tức revalidate dữ liệu (`router.refresh()` kết hợp Optimistic Update hoặc local state update), sự kiện mới xuất hiện ngay trên danh sách mà người dùng **KHÔNG CẦN F5**.
   - **Với Trang trực tiếp `/events/new`**: Hệ thống chuyển hướng người dùng về `/events` qua `router.push('/events')`.
   - **Toast phản hồi (Warm Toast Feedback)**: Ngay khi về trang `/events`, một thông báo Toast dạng đen xanh rêu ấm áp trượt nhẹ từ góc dưới bên phải:  
     *"Đã tạo sự kiện '[Tên sự kiện]' thành công."* kèm nút bấm nhanh *"Xem"* hoặc tự biến mất sau 3 giây.
3. **Kịch bản Thất Bại (Error Handling Path - 400, 409, 500 hoặc mất mạng)**:
   - **Drawer/Form TUYỆT ĐỐI KHÔNG ĐƯỢC ĐÓNG LẠI**.
   - Toàn bộ dữ liệu người dùng đã kỳ công điền (tên, ngày, giờ, địa điểm, danh sách người thân đã chọn) **được giữ nguyên vẹn 100%**.
   - Một khối thông báo lỗi nổi bật màu đất nung (`bg-terracotta-bg border border-terracotta/30 text-terracotta p-3 rounded-xl mb-4 text-sm`) xuất hiện ngay trên đỉnh form, nêu rõ nguyên nhân lỗi (ví dụ: *"Ngày sự kiện không tồn tại trong lịch"*, *"Tiêu đề không được vượt quá 255 ký tự"* hoặc *"Mất kết nối mạng, vui lòng thử lại"*).
   - Nút "Lưu sự kiện" lập tức mở khóa (reset về trạng thái bình thường), loại bỏ spinner để người dùng có thể sửa lỗi và bấm lưu lại ngay.

---

## 6. SEARCHABLE MULTI-SELECT DROPDOWN CHỌN NGƯỜI LIÊN QUAN

```
+-----------------------------------------------------------------------------------------+
| Người liên quan                                                                         |
|                                                                                         |
| +-------------------------------------------------------------------------------------+ |
| | [Ba (Ba yêu) x]  [Mẹ (Mẹ Lan) x]  | tuan...                                         | |
| +-------------------------------------------------------------------------------------+ |
|   |                                                                                   | |
|   | (Dropdown Menu - tự mở khi focus/gõ từ khóa)                                      | |
|   +---------------------------------------------------------------------------------+ | |
|   | Gợi ý người thân                                                                | | |
|   | ------------------------------------------------------------------------------- | | |
|   | [Avatar] Lê Văn Tuấn            (Bạn thân)                              [Chạm]  | | |
|   |          Khớp không dấu với "tuan"                                              | | |
|   | ------------------------------------------------------------------------------- | | |
|   | [Avatar] Nguyễn Anh Tuấn        (Đồng nghiệp)                           [Chạm]  | | |
|   +---------------------------------------------------------------------------------+ | |
|                                                                                         |
| ⚠️ Lưu ý điều kiêng kỵ của người liên quan:                                             |
| • Mẹ (Mẹ Lan): Dị ứng phấn hoa, kiêng ăn đồ ngọt sau 8h tối                             |
+-----------------------------------------------------------------------------------------+
```

### 6.1 Thay Thế Dàn Pill Cũ Bằng Searchable Dropdown Thông Minh
Trong thiết kế cũ, các nút pill như `Ba (Gia đình) +`, `Mẹ (Gia đình) +` được dàn ngang toàn bộ. Khi người dùng có 15–20 người thân, danh sách này chiếm tới 3–4 hàng, làm form bị dài và khó theo dõi.  
Thành phần mới `MultiSelectRelativePicker` tích hợp toàn bộ vào một trường nhập duy nhất:
- **Khung chứa tích hợp (Inline Input & Chip Container)**: Các Chip Tag của người thân đã chọn được xếp liền kề bên trong ô nhập, con trỏ gõ phím nằm ngay sau chip cuối cùng.
- **Placeholder thân thiện**: Khi chưa có ai được chọn, hiển thị: *"Tìm và chọn người thân..."*. Khi đã chọn người, hiển thị ô gõ ngắn: *"Thêm người khác..."*.

### 6.2 Thuật Toán Tìm Kiếm Không Dấu & So Khớp Biệt Danh
Nhằm đáp ứng thói quen gõ tiếng Việt nhanh trên điện thoại hoặc máy tính:
1. **Hàm chuẩn hóa chuỗi tiếng Việt (`normalizeSearchQuery`)**:
   - Chuyển toàn bộ chuỗi về chữ thường (`toLowerCase()`).
   - Loại bỏ toàn bộ dấu thanh và ký tự tổ hợp: `a, ă, â -> a`; `đ -> d`; `e, ê -> e`; `o, ô, ơ -> o`; `u, ư -> u`; `y -> y`.
   - Cắt tỉa khoảng trắng dư thừa.
2. **Phạm vi tìm kiếm kép (Dual Field Substring Matching)**:
   - Từ khóa tìm kiếm được so khớp đồng thời trên cả:
     - `fullName`: Họ và tên đầy đủ (ví dụ: "Nguyễn Văn Ba").
     - `nickname`: Biệt danh thân mật (ví dụ: "Ba yêu").
   - Ví dụ thực tế:
     - Gõ `"ba"` hoặc `"Ba"` -> Khớp với "Nguyễn Văn **Ba**" và biệt danh "**Ba** yêu".
     - Gõ `"lan"` hoặc `"Lan"` -> Khớp với "Trần Thị **Lan**" và biệt danh "Mẹ **Lan**".
     - Gõ `"tuan"` (không dấu) -> Khớp chuẩn xác với "Lê Văn **Tuấn**".

### 6.3 Trải Nghiệm Chip Tag & Thao Tác Gỡ Nhanh (`×`)
- **Hiển thị Chip Tag**:
  - Mỗi người thân được chọn sẽ trở thành một Chip Tag bo tròn mềm mại (`rounded-full px-2.5 py-1 text-xs font-medium bg-primary-soft text-foreground border border-primary/20 inline-flex items-center gap-1.5`).
  - Nội dung hiển thị: `[Tên hiển thị] (Biệt danh)` — ví dụ: `Ba (Ba yêu)`.
  - Icon gỡ nhanh `×`: Kích thước 14×14px, nằm ở mép phải của Chip. Có hiệu ứng hover chuyển sang màu đất nung và phóng to nhẹ `scale(1.1)`.
- **Hành vi gỡ bỏ**:
  - Nhấp vào nút `×`: Người thân đó lập tức được loại bỏ khỏi danh sách đã chọn.
  - Phím `Backspace`: Khi con trỏ gõ text rỗng, nhấn phím `Backspace` sẽ tự động xóa chip liền kề trước đó (theo chuẩn bàn phím quốc tế).
  - Bấm lại trong danh sách dropdown: Nhấp vào một người đã có dấu check trong dropdown cũng sẽ hủy chọn người đó.

### 6.4 Khối Cảnh Báo Điều Kiêng Kỵ Tự Động (Taboo Warning Box)
- **Kích hoạt tự động**: Khi người dùng chọn bất kỳ người thân nào có trường `taboos` hoặc danh sách thẻ kiêng kỵ trong cơ sở dữ liệu:
  - Khối cảnh báo màu hổ phách/đất nung nhẹ (`bg-terracotta-bg/60 border border-terracotta/20 rounded-xl p-3 mt-3 text-xs`) tự động xuất hiện với hiệu ứng trượt êm dịu (`slide-down 150ms`).
  - Tiêu đề: *"⚠️ Lưu ý điều kiêng kỵ của người liên quan:"*
  - Liệt kê chi tiết từng người kèm các điều cần tránh (ví dụ: *"• Mẹ (Mẹ Lan): Dị ứng phấn hoa, kiêng ăn đồ ngọt sau 8h tối"*).
- **Tự động biến mất**: Khi người dùng gỡ bỏ người thân có điều kiêng kỵ khỏi sự kiện và không còn ai khác có kiêng kỵ, khối thông báo sẽ tự động ẩn đi, trả lại không gian thoáng đãng cho form.

### 6.5 Hỗ Trợ Bàn Phím Chuẩn A11y & Tối Ưu Màn Hình Nhỏ 375px
1. **Phím tắt A11y**:
   - `Tab`: Focus vào ô tìm kiếm người thân.
   - `ArrowDown (↓)` / `ArrowUp (↑)`: Di chuyển qua lại giữa các dòng gợi ý trong Dropdown.
   - `Enter`: Chọn người thân đang được highlight.
   - `Escape`: Đóng Dropdown gợi ý.
2. **Mobile Viewport 375px (iPhone SE)**:
   - Dropdown menu sử dụng `max-h-56` (224px) có thanh cuộn mượt mà.
   - Chiều rộng của Dropdown tự động căn chuẩn 100% theo chiều rộng của ô nhập, không bao giờ tràn mép màn hình (No Horizontal Overflow).
   - Chiều cao mỗi dòng gợi ý tối thiểu **44px** (chuẩn Apple HIG Touch Target) để người dùng ngón tay cái chạm chính xác, không bị bấm nhầm.

---

## 7. BẢO TOÀN TÍNH NĂNG & CAM KẾT KHÔNG GÂY LỖI HỒI QUY (REGRESSION-FREE)

Để đảm bảo thành quả của các sprint trước không bị xáo trộn:

### 7.1 Bảo Toàn Quà Tặng Gắn Dịp (Kế thừa trọn vẹn EVT-05)
- Trên mỗi thẻ sự kiện tại `/events`, khu vực `"🎁 Quà tặng dịp này"` vẫn giữ nguyên vẹn 100% cấu trúc:
  - Hiển thị danh sách các món quà đang gắn kèm trạng thái (Đã chuẩn bị, Đang tìm, Đã tặng).
  - Nút `"Ghi chú quà"`: Chuyển hướng sang `/gifts?eventId={id}` để chọn hoặc ghi chú quà mới.
  - Nút `"Gỡ gắn"`: Hủy liên kết quà khỏi sự kiện an toàn, không xóa bản ghi quà gốc.

### 7.2 Bảo Toàn Privacy Shield (Che Mờ Thông Tin Nhạy Cảm)
- Nút `Privacy Shield` trên thanh tiêu đề tiếp tục kích hoạt class `.memoha-sensitive` và `QuickBlur`:
  - Toàn bộ tên người thân, biệt danh trên thẻ sự kiện và trong Chip Tag của form tạo mới đều bị làm mờ khi Privacy Shield bật.
  - Tên quà tặng và các ghi chú nhạy cảm đều được bảo vệ khỏi ánh mắt nhìn trộm ở nơi công cộng.

### 7.3 Bảo Toàn Thứ Tự Điều Hướng (Navigation Order - EVT-06)
Thứ tự các mục menu trên cả Desktop Sidebar và Mobile Dock giữ nguyên chuẩn mực đã chốt ở EVT-06:
```
1. 🌿 Góc Bình Yên        (/home)
2. 👥 Người Thương         (/relationships)
3. 📅 Sự kiện/dịp lễ      (/events)
4. 🎁 Quà Tặng            (/gifts)      <-- Nằm ngay dưới Sự kiện
5. ⏰ Ký Ức               (/timeline)
6. ⚙️ Cài đặt             (/settings)
```

### 7.4 Toàn Vẹn Cơ Sở Dữ Liệu & Migrations
- Tuyệt đối không chỉnh sửa các file migration đã ban hành (`V001` đến `V013`).
- Dữ liệu 5 loại dịp mặc định được hỗ trợ bởi logic seed linh hoạt của bảng `event_types` theo từng người dùng, không làm hỏng dữ liệu các sự kiện cũ đang tồn tại.

---

## 8. MA TRẬN TRUY VẾT 26/26 ACCEPTANCE CRITERIA (AC TRACEABILITY MATRIX)

Bảng ma trận đối soát 1:1 toàn bộ 26 tiêu chí chấp nhận từ tài liệu đặc tả `SPEC-EVENTS-FOLLOWUP.md`:

| Mã AC | Tên tiêu chí chấp nhận (Gherkin Scenario) | Vị trí đặc tả thiết kế | Giải pháp UI/UX & Kỹ thuật chi tiết |
|---|---|---|---|
| **AC-01.1** | Cải thiện Typography & độ tương phản trên `/events` | Mục 2.2, Mục 3 | Áp dụng thang đo Major Second, font serif kết hợp sans, độ tương phản đạt chuẩn WCAG AA/AAA (>= 5.4:1). |
| **AC-01.2** | Thu nhỏ kích thước nút "Loại dịp lễ" | Mục 3.1 | Nút chuyển thành compact pill (`text-xs px-3 py-1.5 border`), icon Tag 14px, nhường spotlight cho nút CTA `+ Thêm sự kiện`. |
| **AC-01.3** | Bộ lọc thời gian mặc định là "Trong tháng này" | Mục 3.2 | Khởi tạo state `timeFilter = "MONTH"`. Thẻ sự kiện tự động lọc theo `nextOccurrence` nằm trong tháng và năm hiện tại. |
| **AC-01.4** | Hiển thị Empty State khi "Trong tháng này" không có sự kiện | Mục 3.3 | Thiết kế Empty State chuyên biệt với icon lịch mầm cây, thông điệp yên ả và cụm 2 nút: "Xem tất cả sự kiện" & "+ Thêm sự kiện". |
| **AC-01.5** | Chuyển đổi linh hoạt giữa các mốc thời gian | Mục 3.2 | Dropdown hỗ trợ `MONTH`, `UPCOMING_30`, `ALL`; lọc client tức thì không cần reload, cập nhật chính xác số lượng đếm `(N)`. |
| **AC-02.1** | Hiển thị danh sách loại dịp có thể chỉnh sửa | Mục 4.2 | Popup loại dịp hiển thị cả 5 loại ban đầu kèm icon Sửa (`Pencil`) và Xóa (`Trash2`), gỡ bỏ vĩnh viễn nhãn "Hệ thống cố định". |
| **AC-02.2** | Đổi tên một loại dịp ban đầu thành công | Mục 4.3 | Inline edit input tại chỗ, validate 1–64 ký tự, chống ký tự HTML nguy hiểm `<>`, lưu vào DB thành công. |
| **AC-02.3** | Tự động đồng bộ tên hiển thị trên các sự kiện liên quan | Mục 4.3 | Revalidate dữ liệu ngay; các thẻ sự kiện và dropdown chọn loại đổi sang tên mới ngay lập tức không cần F5. |
| **AC-02.4** | Chặn xóa loại dịp khi đang có sự kiện sử dụng | Mục 4.3 | Kiểm tra `usedEventsCount > 0` -> Chặn xóa, hiện Alert cảnh báo rõ ràng; tuyệt đối không auto-remap sang `Khác`. |
| **AC-02.5** | Xóa thành công loại dịp rỗng không có sự kiện sử dụng | Mục 4.3 | Khi `usedEventsCount === 0`, mở Confirm dialog, gửi `DELETE` 204 No Content và gỡ khỏi danh sách popup mượt mà. |
| **AC-02.6** | Đảm bảo phân lập người dùng (Tenant Isolation) tuyệt đối | Mục 4.1 | Quản lý độc lập theo `user_id`. Người dùng A sửa/xóa không ảnh hưởng đến Người dùng B; tài khoản mới đăng ký vẫn có đủ 5 gợi ý. |
| **AC-03.1** | Lưu sự kiện mới thành công qua Drawer trượt từ phải | Mục 5.1, 5.3 | Drawer submit `POST /api/events` 201 Created -> tự động đóng Drawer -> trang `/events` cập nhật ngay sự kiện mới. |
| **AC-03.2** | Lưu sự kiện mới thành công khi truy cập trực tiếp `/events/new` | Mục 5.1, 5.3 | Truy cập URL độc lập, submit thành công -> điều hướng về `/events` kèm sự kiện mới xuất hiện trên danh sách. |
| **AC-03.3** | Hiển thị phản hồi Toast thành công sau khi lưu | Mục 5.3 | Warm Toast đen xanh rêu trượt ra góc màn hình: "Đã tạo sự kiện '[Tên sự kiện]' thành công." trong 3 giây. |
| **AC-03.4** | Xử lý lỗi khi lưu thất bại từ server hoặc mất mạng | Mục 5.3 | Drawer KHÔNG đóng, giữ nguyên 100% dữ liệu form đã nhập, hiện banner lỗi màu đất nung, reset trạng thái nút Lưu. |
| **AC-03.5** | Kiểm tra tính hợp lệ dữ liệu đầu vào (Form Validation) trước khi gửi | Mục 5.2 | Chặn submit nếu để trống tiêu đề, highlight viền đỏ nhạt và hiện thông báo lỗi bắt buộc. |
| **AC-04.1** | Hiển thị Dropdown tìm kiếm chọn nhiều người liên quan | Mục 6.1 | Thay thế toàn bộ dàn pill ngang bằng `MultiSelectRelativePicker` tích hợp ô tìm kiếm gọn gàng và placeholder trực quan. |
| **AC-04.2** | Tìm kiếm thông minh không phân biệt dấu và hỗ trợ biệt danh | Mục 6.2 | Hàm `normalizeSearchQuery` loại bỏ dấu tiếng Việt, so khớp đồng thời trên cả `fullName` và `nickname`. |
| **AC-04.3** | Chọn nhiều người thân và hiển thị dạng Chip Tag có nút xóa | Mục 6.3 | Người thân được chọn chuyển thành Chip Tag bo tròn có tên, biệt danh và nút `×` gỡ nhanh; không giới hạn số lượng. |
| **AC-04.4** | Hủy chọn người thân nhanh chóng | Mục 6.3 | Bấm nút `×` trên chip hoặc bấm lại dòng gợi ý trong dropdown để gỡ; cập nhật danh sách ID gửi lên API ngay tức thì. |
| **AC-04.5** | Hiển thị cảnh báo Điều kiêng kỵ theo người được chọn | Mục 6.4 | Khối cảnh báo màu hổ phách/đất nung xuất hiện khi chọn người có taboo; tự động ẩn khi không còn người nào có taboo. |
| **AC-04.6** | Trải nghiệm bàn phím chuẩn A11y và tối ưu trên Mobile 375px | Mục 6.5 | Phím Tab/Mũi tên/Enter/Escape đầy đủ; dropdown trên mobile co giãn 100% không tràn ngang, touch target >= 44px. |
| **AC-05.1** | Bảo toàn tính năng Quà tặng gắn với sự kiện (EVT-05) | Mục 7.1 | Thẻ sự kiện giữ nguyên cụm "Quà tặng dịp này", nút Ghi chú quà và nút Gỡ gắn quà hoạt động chuẩn xác. |
| **AC-05.2** | Bảo toàn cơ chế Privacy Shield (Che mờ thông tin nhạy cảm) | Mục 7.2 | QuickBlur và class `.memoha-sensitive` làm mờ đầy đủ tên người thân, biệt danh, quà tặng khi bật Privacy Shield. |
| **AC-05.3** | Bảo toàn hiệu ứng Stagger Motion và tôn trọng Reduced Motion | Mục 2.3 | Khi bật `prefers-reduced-motion`, chuyển đổi về hiệu ứng fade đơn giản, tắt toàn bộ chuyển động trượt/scale. |
| **AC-05.4** | Bảo toàn cấu trúc điều hướng và toàn vẹn cơ sở dữ liệu | Mục 7.3, 7.4 | Giữ tab Quà Tặng đứng thứ 4 dưới Sự kiện; không sửa bất kỳ migration cũ nào (`V001` đến `V013`); bảo toàn worktree. |

---

## 9. KẾT LUẬN & BƯỚC TRIỂN KHAI TIẾP THEO

Bản thiết kế `DESIGN-EVENTS-FOLLOWUP.md` đã đáp ứng 100% các chỉ đạo mới nhất của Product Owner và bao phủ toàn diện 26/26 Acceptance Criteria của BA trong `SPEC-EVENTS-FOLLOWUP.md`.

### Khuyến nghị cho Đội ngũ Kỹ thuật (Dev & QA Hand-off):
1. **Frontend Developer**:
   - Sử dụng component `MultiSelectRelativePicker` để thay thế đoạn dàn pill cũ trong `src/app/(app)/events/new/new-event-form.tsx`.
   - Cập nhật state khởi tạo `timeFilter` trong `src/app/(app)/events/page.tsx` sang `"MONTH"` và bổ sung khối Empty State theo mục 3.3.
   - Thu nhỏ kích thước class của nút "Loại dịp lễ" thành `text-xs px-3 py-1.5`.
   - Cập nhật `EventTypesModal` loại bỏ badge "Hệ thống cố định", tích hợp chức năng đổi tên và chặn xóa khi `usedEventsCount > 0`.
2. **Backend Developer**:
   - Đảm bảo `DELETE /api/event-types/[id]` trả về HTTP 409 `EVENT_TYPE_IN_USE` nếu có sự kiện đang gắn kết.
   - Đảm bảo `POST /api/events` trả về 201 Created và dữ liệu chuẩn hóa, tương thích cả Drawer và Direct Route.
3. **QA Engineer**:
   - Sử dụng Ma trận truy vết ở Mục 8 để thực thi bộ test kiểm thử tự động và thủ công cho toàn bộ 26 tiêu chí.
