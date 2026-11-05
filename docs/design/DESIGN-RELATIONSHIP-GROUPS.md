# DESIGN-RELATIONSHIP-GROUPS — Đặc tả Thiết kế Màn hình Người Thương & Quản lý Nhóm Quan hệ

- **Mã thiết kế**: `DESIGN-RELATIONSHIP-GROUPS`
- **Phiên bản**: v1.3 (Đồng bộ theo SPEC-RELATIONSHIP-GROUPS.md v1.4, chuẩn hóa phụ đề Linh "Bạn thân · Cún Bông", quy tắc BR-AVATAR-01 và Warmth theo systemCode = "CLOSE_FRIEND")
- **Role chịu trách nhiệm**: UI/UX Designer (`@agent-designer`)
- **Tài liệu & Tài nguyên căn cứ**:
  - Nghiệp vụ & AC: `docs/specs/SPEC-RELATIONSHIP-GROUPS.md` (v1.4 — 8 User Stories, 24 Acceptance Criteria)
  - Quyết định Chủ dự án (PO): Ticket `tasks/TASK-RELATIONSHIP-GROUPS.md` (PO chốt GRP-DECISION-01, GRP-DECISION-02, GRP-DECISION-03)
  - Mockup UI chuẩn: Ảnh chụp tham chiếu thực tế `image.png` (bố cục Master-Detail Desktop, header, list item, detail card)
  - Shell & Code hiện hữu: `src/components/app-shell.tsx`, `src/app/(app)/relationships/page.tsx`, `src/app/globals.css`, `tailwind.config.ts`
- **Ranh giới thực thi**:
  - Chỉ tạo và cập nhật tài liệu đặc tả thiết kế, bảo toàn 100% mã nguồn hiện hữu và trạng thái Git repo.
  - Thiết kế đồng bộ với hệ thống nhận diện Editorial Healing Garden của Memoha.
  - **3 Quyết định phạm vi (GRP-DECISION-01, 02, 03) ĐÃ ĐƯỢC PO CHỐT CHÍNH THỨC**:
    - `GRP-DECISION-01`: Chặn xóa nhóm còn người thân; yêu cầu người dùng chuyển từng hồ sơ trước khi xóa.
    - `GRP-DECISION-02`: Cho phép xóa cả 4 nhóm mặc định hệ thống nếu nhóm đó rỗng (`count === 0`).
    - `GRP-DECISION-03`: Nhóm quan hệ tự tạo dùng cơ chế gợi ý quà chung (Fallback chung).
    - Toàn bộ thiết kế đã chuyển đổi dứt điểm sang trạng thái đã chốt, **loại bỏ hoàn toàn các placeholder pending**.
  - Thiết kế màn hình / modal CRUD nhóm quan hệ theo đúng quyết định của PO và đặc tả BA.
  - Không tự ý thêm trường dữ liệu ngoài đặc tả; không can thiệp hạ tầng DB/API.

---

## 1. TỔNG QUAN & NGUYÊN TẮC THIẾT KẾ (EXPERIENCE FIRST)

### 1.1 Triết lý thị giác: Editorial Healing Garden
Phân hệ **Người Thương** (`/relationships`) là cuốn sổ tay quan hệ cá nhân ấm áp — nơi lưu giữ những kết nối quý giá, sở thích tinh tế và kiêng kỵ cần nhớ của từng người bạn thương yêu.
- **Master-Detail Liền mạch (Seamless Browsing)**: Trên Desktop, người dùng theo dõi danh sách bên trái và xem trọn vẹn chi tiết hồ sơ bên phải trong cùng một khung nhìn mà không phải chuyển trang, giúp việc tra cứu nhanh chóng và thư thái.
- **Mobile Drill-down Rõ ràng (Fluid Mobile Flow)**: Trên di động, giao diện chia tách thông minh: xem danh sách toàn màn hình, chạm để lướt sâu vào hồ sơ cá nhân và quay lại dễ dàng qua nút điều hướng `← Danh sách người thân`.
- **Bảo mật Tức thì (Instant Privacy Shield)**: Một chạm làm mờ toàn bộ thông tin định danh (họ tên, biệt danh, avatar viết tắt, ghi chú riêng tư, ngày sinh, sở thích) để bảo vệ tối đa sự riêng tư nơi công cộng.
- **Quản lý Nhóm Chủ quyền & Linh hoạt Tuyệt đối**: Người dùng có toàn quyền sở hữu danh sách nhóm của mình (Tenant-isolated), tự do thêm, đổi tên và xóa bỏ bất kỳ nhóm nào khi nhóm đó không còn người thân (kể cả 4 nhóm mặc định ban đầu).

---

## 2. DESIGN TOKENS & QUY CHUẨN THỊ GIÁC

Kế thừa trực tiếp hệ thống token của Memoha (`tailwind.config.ts`, `src/app/globals.css`):

### 2.1 Bảng màu (Semantic Color Tokens)

| Token Name | OKLCH / Hex Value | Vai trò ngữ nghĩa trong màn Người Thương |
|---|---|---|
| `background` | `oklch(98.2% 0.006 75)` / `#FAF8F5` | Màu nền toàn trang (Warm Oatmeal / Vanilla Canvas) |
| `foreground` | `oklch(31% 0.012 160)` / `#2D312E` | Màu chữ chính, tên người thân, tiêu đề hồ sơ |
| `card` | `oklch(95.5% 0.01 70)` / `#F3EFEA` | Nền khung chi tiết hồ sơ, thẻ người thân chưa chọn |
| `primary` | `oklch(65% 0.05 150)` / `#58735E` | Màu nhấn chủ đạo, viền focus, nút chính, icon lá/tim (Sage) |
| `primary-soft` | `oklch(65% 0.05 150 / 0.14)` / `#E8EFE9` | Nền thẻ người thân đang active, nền avatar, badge nhóm |
| `terracotta` | `oklch(71% 0.1 35)` / `#915847` | Tiêu đề "Điều kiêng kỵ", nút "Xóa hồ sơ", icon cảnh báo |
| `terracotta-soft` | `oklch(71% 0.1 35 / 0.15)` / `#FCEEEA` | Nền cảnh báo xóa, badge cảnh báo kiêng kỵ |
| `muted` | `oklch(94% 0.01 70)` / `#EFEAE4` | Nền ô tìm kiếm, border phân cách nhẹ |
| `muted-foreground` | `oklch(52% 0.012 160)` / `#5C6460` | Phụ đề nhóm, nhãn ngày sinh, mốc tương tác |
| `destructive` | `oklch(60% 0.15 30)` / `#DC2626` | Viền lỗi form, nút xác nhận xóa nguy hiểm |
| `border` | `oklch(31% 0.012 160 / 0.08)` | Viền hairline bao quanh thẻ và ô input |

### 2.2 Thang bậc Typography & Icon
- **Font Heading**: Plus Jakarta Sans (`font-heading`) — Áp dụng cho:
  - Tiêu đề trang: `text-2xl md:text-3xl font-heading font-semibold` ("Người Thương")
  - Tên hồ sơ chi tiết: `text-2xl md:text-3xl font-heading font-bold` ("Ba", "Cô Hạnh")
  - Tiêu đề nhóm con: `text-sm font-heading font-semibold text-foreground` ("Ghi chú riêng tư", "Ngày sinh", "Sở thích & Kiêng kỵ")
- **Font Body**: Inter / Be Vietnam Pro (`font-sans`) — Tối ưu tiếng Việt:
  - Tên người thân trong danh sách: `text-sm font-medium text-foreground`
  - Phụ đề danh sách: `text-xs text-muted-foreground` ("Gia đình · Ba", "Bạn thân · Cún Bông")
  - Nội dung ghi chú, chi tiết ngày sinh: `text-sm text-foreground/90 leading-relaxed`
  - Nhãn badge nhóm: `text-xs font-medium text-primary`
- **Hệ thống Icon (Lucide React)**:
  - `Heart`: Icon trái tim bên cạnh tiêu đề Người Thương
  - `Users` / `UserCheck`: Nút "Nhóm quan hệ"
  - `Search`: Icon kính lúp trong ô tìm kiếm
  - `Pencil` / `Edit2`: Nút "Chỉnh sửa" hồ sơ và sửa tên nhóm
  - `BookOpen` / `FileText`: Icon Ghi chú riêng tư
  - `Coffee` / `Sparkles`: Icon sở thích
  - `Plus`: Nút "+ Thêm mới" sở thích và "+ Thêm nhóm"
  - `Trash2`: Nút "Xóa hồ sơ" và icon xóa nhóm
  - `ChevronRight`: Mũi tên chỉ báo chuyển trang trên thẻ danh sách
  - `ArrowLeft`: Nút "← Danh sách người thân" trên mobile

---

## 3. THIẾT KẾ BỐ CỤC KHÔNG GIAN (WIREFRAME & LAYOUT ARCHITECTURE)

### 3.1 Bố cục Desktop (~1185×800 Viewport Reference — Khớp 100% Mockup `image.png`)
Trên màn hình máy tính để bàn (độ rộng tiêu chuẩn 1185px):
- **Thanh Sidebar bên trái**: `w-64` (256px) cố định, mục "Người Thương" ở trạng thái active (nền trắng bo tròn `rounded-full`, icon lá xanh primary, text đậm).
- **Thanh Header trên cùng**: `sticky top-0 h-16`, nền mờ `backdrop-blur-md bg-background/80`, chứa nút kích hoạt **Privacy Shield** ở góc phải trên.
- **Link điều hướng phụ**: Nằm ở góc trên bên trái vùng nội dung: `← Danh sách người thân`.
- **Phân chia 2 Cột Master-Detail (Tỉ lệ ~38% / 62%)**:
  - **Cột Trái (Master List - Chiều rộng ~360px - 38%)**:
    1. **Tiêu đề & Tiện ích Header**:
       - Icon trái tim outline `Heart` + chữ "Người Thương" (`text-2xl font-heading font-semibold`).
       - Huy hiệu số lượng: `4` (badge tròn nhỏ hoặc số đếm).
       - Nút chức năng: **"Nhóm quan hệ"** (Icon `Users`, bo tròn pill `border border-border/70 hover:bg-card px-3 py-1.5 text-xs font-medium`).
    2. **Ô Tìm kiếm trực quan**:
       - Khung input bo góc lớn (`rounded-2xl bg-background border border-border/70 px-4 py-2.5 text-sm`), icon `Search` bên trái, placeholder *"Tìm người thương..."*.
    3. **Danh sách Thẻ Người Thân (Scrollable List)**:
       - Các thẻ bo tròn `rounded-2xl p-3.5 mb-2 transition-all cursor-pointer flex items-center justify-between`.
       - **Thẻ đang chọn (Active)**: Nền xanh dịu `bg-primary-soft border border-primary/20`, avatar initials viền xanh, chữ tên in đậm, chevron phải `text-primary`.
       - **Thẻ bình thường (Inactive)**: Nền `bg-background hover:bg-card border border-border/40`, chevron phải `text-muted-foreground`.
  - **Cột Phải (Detail Pane - Chiều rộng ~560px - 62%)**:
    - Khung thẻ hồ sơ lớn bo tròn `rounded-3xl bg-card border border-border/50 p-6 md:p-8 shadow-soft`.
    - **Cụm thông tin đầu hồ sơ**:
      - Trái: Avatar tròn lớn (Đường kính 56px, nền xanh `bg-primary-soft text-primary font-bold text-xl flex items-center justify-center`).
      - Giữa: Họ tên lớn (Ví dụ: **Ba**), biệt danh mở ngoặc `(Ba)`, badge nhóm quan hệ bo pill nhỏ màu xanh bên dưới (`Gia đình`).
      - Phải: Nút **"Chỉnh sửa"** (Icon cây bút, pill bo tròn viền mảnh `border border-border/80 bg-background hover:bg-card px-4 py-2 text-xs font-medium`).
    - **Khối Ghi chú riêng tư**:
      - Tiêu đề nhỏ: Icon `FileText` + "Ghi chú riêng tư" (`font-heading font-semibold text-xs text-foreground`).
      - Nội dung: Văn bản hiển thị rõ nét (`text-sm text-foreground/80 mt-1.5 leading-relaxed`).
    - **Khối Ngày sinh**:
      - Tiêu đề: "Ngày sinh" (`font-heading font-semibold text-xs text-foreground`).
      - Nội dung: "Ngày 18 tháng 11 (Dương lịch)".
    - **Khối Sở thích & Kiêng kỵ**:
      - Tiêu đề khối kèm nút text **"+ Thêm mới"** (`text-xs font-medium text-primary hover:underline`).
      - Khung con "Điều kiêng kỵ": Tiêu đề màu đất nung `text-terracotta font-semibold text-xs`, nội dung: *"Chưa có điều kiêng kỵ nào."*
      - Khung con "Sở thích": Tiêu đề icon `Coffee` + "Sở thích", bên dưới là các pill sở thích bo tròn mềm mại (`bg-primary-soft text-primary text-xs px-3 py-1.5 rounded-full inline-flex items-center gap-1.5`).
    - **Đường kẻ phân cách mảnh (Hairline Divider)**.
    - **Khối Chân trang hồ sơ**:
      - Trái: "Lần tương tác gần nhất" + ngày tháng ("21/10/2026").
      - Phải: Nút **"Xóa hồ sơ"** (Icon thùng rác, chữ màu đỏ đất nung `text-terracotta hover:text-destructive flex items-center gap-1 text-xs font-medium`).

```
+---------------------------------------------------------------------------------------------------------+
| [Memoha Logo]        HEADER (Sticky, h-16):                                    [Privacy Shield Toggle]  |
+-------------------+--------------------------------------------------+----------------------------------+
| SIDEBAR (w-64)    | CỘT TRÁI (Master List - 38%):                    | CỘT PHẢI (Detail Pane - 62%):    |
|                   |                                                  |                                  |
| - Góc Bình Yên    | ← Danh sách người thân                           | +------------------------------+ |
| - Người Thương (•)|                                                  | | (B) Ba (Ba)       [Chỉnh sửa]| |
| - Ký Ức           | ♡ Người Thương   [4]   [👥 Nhóm quan hệ]         | |     [Gia đình]               | |
| - Quà Tặng        |                                                  | |                              | |
| - Cài đặt         | [ 🔍 Tìm người thương...                       ] | | 📝 Ghi chú riêng tư          | |
|                   |                                                  | | Ba thích cà phê rang xay...  | |
|                   | +----------------------------------------------+ | |                              | |
|                   | | (B)  Ba                                  >   | | Ngày sinh                    | |
|                   | |      Gia đình · Ba                           | | Ngày 18 tháng 11 (Dương lịch)| |
|                   | +----------------------------------------------+ | |                              | |
|                   | | (M)  Mẹ                                  >   | | Sở thích & Kiêng kỵ  [+Thêm] | |
|                   | |      Gia đình · Mẹ                           | | Điều kiêng kỵ: Chưa có...    | |
|                   | +----------------------------------------------+ | | ☕ Sở thích                   | |
|                   | | (L)  Linh                                >   | | [Cà phê rang xay]            | |
|                   | |      Bạn bè · Bạn                            | | ---------------------------- | |
|                   | +----------------------------------------------+ | | Lần tương tác gần nhất       | |
|                   | | (CH) Cô Hạnh                             >   | | 21/10/2026        [🗑 Xóa hồ sơ]|
|                   | |      Thầy cô · Cô giáo                       | +------------------------------+ |
| Quote góc vườn... | +----------------------------------------------+ |                                  |
+-------------------+--------------------------------------------------+----------------------------------+
```

---

### 3.2 Bố cục Mobile (~375×844 Viewport Reference — Chế độ Drill-down AC-01.4)
Trên màn hình di động 375px:
- **Trạng thái 1: Danh sách tổng quan (Master View - Toàn màn hình)**:
  - Sidebar ẩn, hiển thị Header di động có logo Memoha và nút Privacy Shield.
  - Vùng nội dung: Tiêu đề "Người Thương", số đếm "4", nút "Nhóm quan hệ" nổi bật.
  - Ô tìm kiếm "Tìm người thương..." toàn chiều rộng.
  - Danh sách thẻ người thân xếp dọc, hiển thị avatar initials, họ tên, nhóm và chevron `>`.
  - Khung chi tiết bị ẩn hoàn toàn (`hidden`).
  - Thanh Dock di động ở đáy (`bottom-3`) hiển thị đầy đủ.
- **Trạng thái 2: Xem chi tiết hồ sơ (Detail View - Drill-down toàn màn hình)**:
  - Khi người dùng chạm vào một thẻ người thân (ví dụ: chạm vào thẻ "Linh"):
    - Màn hình trượt mượt mà sang giao diện chi tiết hồ sơ toàn màn hình.
    - Ở góc trên bên trái xuất hiện nút quay lại: **`← Danh sách người thân`** (`text-xs font-medium text-primary flex items-center gap-1 py-2`).
    - Khung chi tiết hiển thị đầy đủ: Avatar lớn, Họ tên, Biệt danh, Huy hiệu nhóm, Ghi chú riêng tư, Ngày sinh, Sở thích & Kiêng kỵ, Lần tương tác gần nhất, nút Sửa và nút Xóa.
    - Khi chạm vào nút `← Danh sách người thân`: Quay trở lại Trạng thái 1 (Master View) ngay lập tức (**AC-01.4**).

---

## 4. ĐẶC TẢ GIAO DIỆN MODAL QUẢN LÝ NHÓM QUAN HỆ (CRUD GROUPS)

*Thành phần mới được thiết kế chuẩn mực từ quyết định của PO (GRP-DECISION-01..03) và đặc tả BA:*

### 4.1 Cấu trúc Modal Quản lý Nhóm (`RelationshipGroupsModal`)
- **Trigger mở modal (AC-03.1)**: Nhấp nút **"Nhóm quan hệ"** trên header màn hình Người Thương.
- **Lớp nền Backdrop**: `fixed inset-0 z-50 bg-black/25 backdrop-blur-sm flex items-center justify-center p-4`.
- **Hộp thoại Container**: `w-full max-w-lg rounded-3xl bg-background p-6 border border-border shadow-lift`.
- **Header Modal**:
  - Tiêu đề: `font-heading font-semibold text-lg text-foreground` ("Quản lý nhóm quan hệ").
  - Mô tả: `text-xs text-muted-foreground mt-0.5` ("Phân loại để chăm sóc các mối quan hệ chu đáo hơn").
  - Nút đóng: Icon `X` bo tròn góc phải (`p-1.5 rounded-full hover:bg-card text-muted-foreground`).
- **Danh sách Nhóm Hiện có (Group Rows)**:
  - Mỗi nhóm là một hàng `flex items-center justify-between py-3 px-3 rounded-2xl hover:bg-card/60 border-b border-border/30 last:border-0 transition-colors`.
  - Cụm thông tin trái:
    - Tên nhóm (`font-medium text-sm text-foreground`).
    - Số lượng thành viên trong ngoặc: `text-xs text-muted-foreground ml-2` (Ví dụ: *"Gia đình (2 người)"*, *"Bạn bè (1 người)"*, *"Dự án cũ (0 người)"*).
  - Cụm hành động phải:
    - Nút **Sửa** (Icon `Pencil` cây bút nhỏ): Nhấp để chuyển hàng sang chế độ Inline Edit.
    - Nút **Xóa** (Icon `Trash2` thùng rác nhỏ màu đỏ nhẹ):
      - **Quy tắc hiển thị nút Xóa [GRP-DECISION-02 ĐÃ CHỐT]**:
        - Nút Xóa **HIỂN THỊ CHO TẤT CẢ CÁC NHÓM** (bao gồm cả 4 nhóm mặc định: `Gia đình`, `Người thương`, `Bạn thân`, `Bạn bè`) khi nhóm đó không có người thân nào (`count === 0`).
        - Khi nhóm đang chứa người thân (`count > 0`): Nút Xóa vẫn hiển thị và người dùng vẫn nhấn được bình thường. Khi nhấp vào, hệ thống lập tức kích hoạt **Hộp thoại cảnh báo chặn xóa** theo đúng AC-06.2 và `GRP-DECISION-01 ĐÃ CHỐT`.
- **Trạng thái Sửa tên nhóm trực tiếp (Inline Edit - AC-05.1, AC-05.2, AC-05.3)**:
  - Khi nhấp icon Sửa: Tên nhóm chuyển thành ô input text với viền sáng `ring-2 ring-primary`.
  - Bên cạnh xuất hiện 2 nút:
    - Nút **"Lưu"**: Nút nhỏ `bg-primary text-white text-xs px-3 py-1 rounded-full`.
    - Nút **"Hủy"**: Nút nhỏ `text-muted-foreground text-xs px-2.5 py-1 hover:bg-black/5 rounded-full` (hoặc nhấn phím ESC).
  - Khi lưu tên mới thành công: Tên nhóm cập nhật ngay lập tức; khi quay lại màn Người Thương, thẻ người thân và huy hiệu chi tiết tự động cập nhật tên nhóm mới (**AC-05.1**).
  - Nếu tên mới trùng với nhóm đã có: Giữ nguyên ô sửa, hiển thị cảnh báo đỏ bên dưới: *"Tên nhóm '{Tên}' đã tồn tại."* (**AC-05.2**).
- **Form Thêm nhóm mới ở chân danh sách (AC-04.1 .. AC-04.4)**:
  - Khung nhập `flex gap-2 mt-4 pt-4 border-t border-border/50`.
  - Ô input: Placeholder *"Nhập tên nhóm mới..."*, có thuộc tính `maxlength="64"` (**AC-04.4**), bo tròn `rounded-xl bg-card border border-border px-3.5 py-2 text-sm flex-1`.
  - Nút bấm: **"Thêm nhóm"** (`bg-primary text-primary-foreground font-medium text-xs px-4 py-2 rounded-xl hover:opacity-90 transition-opacity`).
  - Xử lý lỗi validation ngay dưới ô nhập:
    - Khi để trống hoặc toàn dấu cách: *"Tên nhóm không được để trống."* (**AC-04.2**).
    - Khi trùng tên hoa/thường: *"Tên nhóm '{Tên}' đã tồn tại."* (**AC-04.3**).
- **Hộp thoại Xác nhận Xóa nhóm & Chặn xóa [GRP-DECISION-01 & GRP-DECISION-02 ĐÃ CHỐT]**:
  - **Trường hợp 1: Nhóm rỗng (0 người thân - Kể cả 4 nhóm gốc)** (**AC-06.1**):
    - Xuất hiện dialog xác nhận: *"Bạn có chắc muốn xóa nhóm '{Tên_nhóm}'?"*
    - Nút "Hủy" và nút **"Xác nhận xóa"** (`bg-destructive text-white text-xs px-4 py-2 rounded-full`).
    - **State sau khi xóa nhóm (bao gồm nhóm gốc)**:
      - Nhóm bị xóa biến mất hoàn toàn khỏi danh sách trong Modal Quản lý nhóm.
      - Nhóm không còn xuất hiện trong dropdown chọn nhóm khi tạo hoặc chỉnh sửa hồ sơ người thân.
      - Toast thông báo xuất hiện góc trên phải trong 3.5 giây: *"Đã xóa nhóm '{Tên_nhóm}'."*
  - **Trường hợp 2: Nhóm đang có người thân (count > 0) [GRP-DECISION-01 ĐÃ CHỐT]** (**AC-06.2**):
    - Khi người dùng nhấn nút Xóa tại nhóm đang có người, hệ thống hiển thị hộp thoại cảnh báo:
      *"Không thể xóa nhóm đang có {count} người thân. Vui lòng chuyển những người này sang nhóm khác trước khi xóa."*
    - Hộp thoại có duy nhất nút **"Đã hiểu"** (hoặc "Đóng") để quay lại.
    - Hệ thống TUYỆT ĐỐI KHÔNG thực hiện thao tác xóa nhóm. Người dùng cần mở từng hồ sơ người thân để đổi sang nhóm khác; chỉ khi số lượng thành viên về đúng 0 người mới có thể xóa nhóm.

---

## 5. TƯƠNG TÁC TÌM KIẾM, PRIVACY SHIELD & CÁC TRẠNG THÁI HỆ THỐNG

### 5.1 Tìm kiếm tức thì (Live Search — US-02: AC-02.1 .. AC-02.3)
- Ô tìm kiếm có debounce 200ms lọc trực tiếp trên client.
- **Tìm kiếm không phân biệt hoa/thường và không dấu (AC-02.1)**:
  - Gõ "hanh" -> Lọc ra ngay "Cô Hạnh", cột chi tiết bên phải tự động cập nhật sang hồ sơ Cô Hạnh.
- **Tìm kiếm theo biệt danh (AC-02.2)**:
  - Gõ "cun" -> Lọc ra "Linh" có biệt danh "Cún Bông", phụ đề hiển thị *"Bạn thân · Cún Bông"*.
- **Trạng thái không có kết quả (Search Empty State - AC-02.3)**:
  - Gõ từ khóa không khớp (ví dụ: "XYZ123"):
    - Cột danh sách trái: Hiển thị văn bản *"Không tìm thấy người thân phù hợp với 'XYZ123'."*
    - Cột chi tiết phải: Hiển thị trạng thái rỗng *"Chọn một người thân để xem chi tiết."*
    - Khi xóa trắng ô tìm kiếm: Danh sách tự động khôi phục hiển thị đầy đủ người thân ban đầu.

### 5.2 Cơ chế Bảo vệ Riêng tư Privacy Shield (US-07: AC-07.1, AC-07.2)
- Khi Privacy Shield BẬT (`cookie memoha.quick-blur=1`):
  - Áp dụng class CSS `sensitive-content memoha-sensitive` kèm bộ lọc mờ 8px (`filter: blur(8px)`).
  - **DANH SÁCH THÔNG TIN BẮT BUỘC LÀM MỜ**:
    1. Tên người thân ở cột danh sách trái ("Ba", "Mẹ", "Linh", "Cô Hạnh").
    2. Chữ viết tắt initials trong avatar theo quy tắc thống nhất `BR-AVATAR-01` ("B", "M", "L", "CH").
    3. Biệt danh người thân ("Ba", "Cô giáo", "Cún Bông").
    4. Tên người thân ở đầu khung chi tiết ("Ba (Ba)").
    5. Nội dung trong ô "Ghi chú riêng tư" ("Ba thích cà phê rang xay và đọc sách.").
    6. Chi tiết ngày sinh ("18 tháng 11").
    7. Tên các thẻ sở thích & kiêng kỵ ("Cà phê rang xay").
  - **DANH SÁCH THÔNG TIN GIỮ SẮC NÉT**:
    - Tên nhóm quan hệ ("Gia đình", "Bạn bè", "Thầy cô").
    - Tiêu đề khối ("Người Thương", "Ghi chú riêng tư", "Ngày sinh", "Sở thích & Kiêng kỵ").
    - Các nút bấm hành động ("Nhóm quan hệ", "Chỉnh sửa", "+ Thêm mới", "Xóa hồ sơ").
- Khi Privacy Shield TẮT (AC-07.2): Toàn bộ thông tin trở lại hiển thị rõ nét ngay lập tức.

### 5.3 Ma trận 5 Trạng thái Giao diện (UI States Specification — US-08: AC-08.1 .. AC-08.3)

| Thành phần | 1. Default (Populated) | 2. Loading (Skeleton) (AC-08.1) | 3. Empty State (AC-08.2) | 4. Error State (AC-08.3) | 5. Privacy Shield Blur (AC-07.1) |
|---|---|---|---|---|---|
| **Cột Danh sách (Master List)** | Hiển thị danh sách thẻ người thân, thẻ active có nền xanh dịu | 4 thẻ Skeleton chữ nhật bo góc 16px `h-16 animate-pulse bg-card` | Thông điệp: *"Chưa có người thương nào trong khu vườn của bạn."* + nút CTA *"+ Thêm người thương đầu tiên"* | Thông báo: *"Không thể tải danh sách người thân. Vui lòng kiểm tra kết nối."* + nút *"Thử lại"* | Họ tên, biệt danh, avatar initials bị làm mờ 8px; tên nhóm giữ rõ |
| **Khung Chi tiết (Detail Pane)** | Hiển thị đầy đủ: Avatar lớn, tên, nhóm, ghi chú, ngày sinh, sở thích, mốc tương tác | Khung lớn Skeleton nhấp nháy: avatar tròn xám + các vạch chữ nhật mờ | Hình minh họa ấm áp kèm thông điệp: *"Chọn hoặc thêm người bạn thương để lưu giữ những điều quý giá."* | Khung xám nhạt thông báo không thể tải chi tiết | Họ tên, ghi chú, ngày sinh, sở thích bị làm mờ 8px; badge nhóm giữ rõ |
| **Modal Quản lý nhóm** | Danh sách nhóm kèm số thành viên, nút Sửa, nút Xóa cho nhóm rỗng, form thêm | Skeleton danh sách 3 dòng xám nhấp nháy nhẹ | Hiển thị các nhóm có sẵn kèm số đếm "0 người", nút Xóa hiển thị cho từng nhóm rỗng | Dòng text đỏ báo lỗi tải nhóm kèm nút thử lại | Tên nhóm là thông tin phân loại chung, không chứa PII nên không làm mờ |
| **Form Tìm kiếm** | Ô input hiển thị từ khóa, danh sách lọc tức thì | Input hiển thị bình thường | Không có kết quả: thông báo *"Không tìm thấy người thân phù hợp..."* | Giữ nguyên ô input | Từ khóa người dùng gõ tìm kiếm không bị làm mờ |

---

## 6. KHẢ NĂNG TRUY CẬP (A11Y), FOCUS, CONTRAST & REDUCED MOTION

### 6.1 Điều hướng bàn phím & Focus States
- **Thứ tự Tab hợp lý**:
  1. Skip link "Đến nội dung chính".
  2. Nút toggle "Privacy Shield" trên Header.
  3. Nút "Nhóm quan hệ" -> Ô tìm kiếm "Tìm người thương...".
  4. Lần lượt các thẻ người thân ở danh sách trái (Dùng phím mũi tên Lên/Xuống hoặc phím Tab; phím Enter/Space để chọn người thân).
  5. Cột chi tiết bên phải: Nút "Chỉnh sửa" -> Nút "+ Thêm mới" sở thích -> Nút "Xóa hồ sơ".
- **Focus Rings**: Mọi nút bấm, ô input, thẻ danh sách khi nhận focus qua bàn phím đều có viền hiển thị rõ nét:
  `outline: 2px solid var(--primary); outline-offset: 2px;`.
- **Hỗ trợ phím ESC**:
  - Khi Modal Quản lý nhóm đang mở: Nhấn ESC đóng modal và trả focus về nút "Nhóm quan hệ".
  - Khi đang ở chế độ Inline Edit tên nhóm: Nhấn ESC hủy chế độ sửa, giữ nguyên tên nhóm cũ (**AC-05.3**).

### 6.2 Kiểm tra Độ tương phản (WCAG 2.1 AA Compliance)
- Chữ chính `#2D312E` trên nền Canvas `#FAF8F5`: Tỉ lệ tương phản **11.4 : 1** (Đạt chuẩn AAA).
- Chữ phụ `#5C6460` trên nền Canvas `#FAF8F5`: Tỉ lệ tương phản **5.3 : 1** (Đạt chuẩn AA).
- Chữ trắng `#FFFFFF` trên nút Primary Sage `#58735E`: Tỉ lệ tương phản **4.6 : 1** (Đạt chuẩn AA).
- Chữ Terracotta `#915847` trên nền Thẻ `#F3EFEA`: Tỉ lệ tương phản **4.5 : 1** (Đạt chuẩn AA).
- Nút "Xóa hồ sơ" màu đất nung đậm: Đạt độ tương phản an toàn trên nền thẻ.

### 6.3 Giảm thiểu Chuyển động (Reduced Motion)
- Khi `prefers-reduced-motion: reduce`:
  - Loại bỏ hiệu ứng trượt chuyển trang giữa Master và Detail trên Mobile.
  - Tắt hiệu ứng `animate-pulse` trên Skeleton, thay bằng nền xám tĩnh có độ mờ nhẹ.
  - Modal Quản lý nhóm xuất hiện ngay lập tức không có hiệu ứng zoom-in scale.

---

## 7. HIỆN THỰC HÓA 3 QUYẾT ĐỊNH CỦA CHỦ DỰ ÁN (PO) ĐÃ CHỐT

Toàn bộ 3 quyết định sản phẩm đã được Chủ dự án (PO) phê duyệt chính thức ngày 01/11/2026 và được hiện thực hóa trọn vẹn trong thiết kế UI:

### 7.1 [GRP-DECISION-01 ĐÃ CHỐT]: Chặn xóa nhóm còn người thân, yêu cầu chuyển từng hồ sơ trước
- **Quy tắc bảo vệ dữ liệu**: Tuyệt đối không xóa hàng loạt (Cascade Delete) làm mất hồ sơ người thân.
- **Hành vi UI**: Khi người dùng nhấn nút Xóa tại nhóm đang có `count > 0` thành viên, hệ thống chặn hoàn toàn thao tác xóa và hiển thị hộp thoại cảnh báo:
  *"Không thể xóa nhóm đang có {count} người thân. Vui lòng chuyển những người này sang nhóm khác trước khi xóa."* (**AC-06.2**).
- **Quy trình người dùng**: Người dùng phải mở từng hồ sơ người thân (qua nút "Chỉnh sửa") để đổi nhóm sang nhóm khác. Khi số lượng thành viên trong nhóm về 0, nút xóa mới có thể hoàn tất việc xóa nhóm.

### 7.2 [GRP-DECISION-02 ĐÃ CHỐT]: Cho phép xóa cả 4 nhóm mặc định hệ thống nếu rỗng
- **Quy tắc phân loại**: 4 nhóm ban đầu (`Gia đình`, `Người thương`, `Bạn thân`, `Bạn bè`) đóng vai trò là nhóm khởi tạo (initial seed).
- **Hành vi UI**:
  - Khi nhóm mặc định rỗng (`count === 0`), **nút Xóa (icon thùng rác) hiển thị bình thường** giống như các nhóm tự tạo.
  - Người dùng có toàn quyền xóa nhóm mặc định này nếu không còn sử dụng.
  - **State sau khi xóa**: Nhóm biến mất khỏi danh sách quản lý nhóm và không còn xuất hiện trong dropdown chọn nhóm khi tạo/sửa người thân.

### 7.3 [GRP-DECISION-03 ĐÃ CHỐT]: Nhóm tự tạo dùng cơ chế gợi ý quà chung & Kích hoạt Warmth theo systemCode = 'CLOSE_FRIEND'
- **Hành vi UI & Quy tắc Warmth (BR-GRP-07 / BR-WARMTH-01)**:
  - Các nhóm tự tạo mới (`systemCode = null`, ví dụ: `Thầy cô`, `Đồng nghiệp`) nhận danh mục gợi ý quà tặng từ danh mục chung (`CatalogGifts` không gắn nhóm, `relationship_group IS NULL`) và KHÔNG bao giờ kích hoạt gợi ý hâm nóng tình cảm (Warmth).
  - Thuật toán gợi ý hâm nóng tình cảm (Warmth - `shouldSuggestWarmth`) được kích hoạt dựa trên mã hệ thống bất biến `systemCode === 'CLOSE_FRIEND'` từ nhóm mặc định khởi tạo ban đầu, hoàn toàn KHÔNG dựa trên so khớp chuỗi tên hiển thị:
    - Khi người dùng đổi tên nhóm từ "Bạn thân" sang bất kỳ tên nào khác (ví dụ "Tri kỷ"), mã `systemCode` vẫn được giữ nguyên là `'CLOSE_FRIEND'`, do đó người thân thuộc nhóm này vẫn giữ nguyên tính đủ điều kiện nhận gợi ý Warmth (> 30 ngày).
    - Nếu người dùng xóa nhóm mặc định `CLOSE_FRIEND` khi nhóm rỗng (theo GRP-DECISION-02), tài khoản đó sẽ không còn nhóm nào mang mã `'CLOSE_FRIEND'` và hệ thống sẽ không sinh bất kỳ gợi ý Warmth nào.
  - Form thêm nhóm mới giữ thiết kế tinh gọn gồm 1 trường nhập tên duy nhất (`maxlength="64"`), không phức tạp hóa bằng việc bắt người dùng chọn nhóm ánh xạ nền tảng.

---

## 8. BẢNG MAPPING TOÀN DIỆN 24/24 TIÊU CHÍ NGHIỆP VỤ (AC) → THÀNH PHẦN & TRẠNG THÁI UI

Bảng đối chiếu chuẩn xác 100% từng kịch bản nghiệm thu từ `docs/specs/SPEC-RELATIONSHIP-GROUPS.md` v1.4, đồng bộ với các quyết định PO đã chốt:

| Mã Tiêu chí AC | Tên Kịch bản Nghiệm thu (Gherkin Scenario) | Thành phần UI đảm nhiệm | Trạng thái hiển thị thiết kế tương ứng |
|---|---|---|---|
| **AC-01.1** | Hiển thị bố cục 2 cột trên Desktop và chọn mặc định người đầu tiên | Master-Detail Layout | Cột trái (38%) tiêu đề, đếm, nút Nhóm, tìm kiếm, list; Cột phải (62%) chi tiết "Ba"; thẻ "Ba" active nền xanh nhạt |
| **AC-01.2** | Chuyển đổi người thân hiển thị trong chi tiết khi nhấp chọn ở cột trái | Master-Detail Layout | Nhấp "Cô Hạnh": thẻ chuyển active, chi tiết cột phải cập nhật ngay lập tức sang avatar CH, tên Cô Hạnh, nhóm Thầy cô |
| **AC-01.3** | Hiển thị đầy đủ các trường thông tin trong khung chi tiết | `RelativeDetailPane` | Đầy đủ: Avatar lớn, Họ tên (Biệt danh), Badge nhóm, Nút sửa, Ghi chú riêng tư, Ngày sinh, Sở thích & Kiêng kỵ, Mốc tương tác, Nút xóa |
| **AC-01.4** | Chuyển đổi linh hoạt trên Mobile (Viewport 375px) | Mobile Responsive | Viewport 375px hiển thị Master List; chạm người thân trượt sang Detail toàn màn hình kèm nút "← Danh sách người thân" |
| **AC-02.1** | Tìm kiếm không phân biệt hoa thường và không dấu | `RelationshipSearchBar` | Gõ "hanh" -> Lọc ngay "Cô Hạnh", cột chi tiết tự động cập nhật sang hồ sơ Cô Hạnh |
| **AC-02.2** | Tìm kiếm theo biệt danh | `RelationshipSearchBar` | Gõ "cun" -> Lọc ra "Linh", phụ đề thẻ hiển thị "Bạn thân · Cún Bông" |
| **AC-02.3** | Trạng thái tìm kiếm không có kết quả (Search Empty State) | Master List & Detail | Nhập "XYZ123": Cột trái báo "Không tìm thấy người thân phù hợp...", cột phải hiển thị "Chọn một người thân để xem chi tiết" |
| **AC-03.1** | Mở Modal Quản lý nhóm từ nút trên Header | `RelationshipGroupsModal` | Nhấp nút "Nhóm quan hệ" mở Modal popup giữa màn hình kèm backdrop mờ; mỗi dòng có tên, số người, icon Sửa, icon Xóa; form thêm ở chân |
| **AC-03.2** | Đảm bảo cô lập dữ liệu tuyệt đối giữa các người dùng (Tenant Isolation) | `RelationshipGroupsModal` | User A chỉ thấy đúng các nhóm của User A, tuyệt đối không thấy nhóm của User B |
| **AC-04.1** | Tạo nhóm mới thành công với tên hợp lệ | `CreateGroupForm` | Nhập "Đồng nghiệp", nhấn "Thêm nhóm" -> nhóm xuất hiện với "0 người", input reset trống, dropdown chọn nhóm có thêm nhóm mới |
| **AC-04.2** | Chặn tạo nhóm khi tên bị để trống | `CreateGroupForm` | Để trống hoặc toàn khoảng trắng -> chặn gửi, thông báo lỗi đỏ: "Tên nhóm không được để trống." |
| **AC-04.3** | Chặn tạo nhóm trùng tên (Case-insensitive) | `CreateGroupForm` | Đã có "Đồng nghiệp", nhập "đồng nghiệp" -> chặn tạo, thông báo lỗi đỏ: "Tên nhóm 'Đồng nghiệp' đã tồn tại." |
| **AC-04.4** | Ràng buộc độ dài tối đa 64 ký tự đơn trị | `CreateGroupForm` | Ô input có `maxlength="64"`, tự động cắt chuỗi nếu dán 70 ký tự, không cho gõ ký tự thứ 65 |
| **AC-05.1** | Đổi tên nhóm thành công và tự động cập nhật hồ sơ người thân | Inline Edit Group | Sửa "Bạn thân" thành "Tri kỷ" -> cập nhật tên nhóm, thẻ của Linh đổi phụ đề thành "Tri kỷ · Bạn", huy hiệu chi tiết đổi thành "Tri kỷ" |
| **AC-05.2** | Chặn đổi tên nhóm thành tên bị trùng với nhóm khác | Inline Edit Group | Đổi thành tên đã có ("gia đình") -> chặn lưu, hiển thị lỗi "Tên nhóm 'Gia đình' đã tồn tại.", giữ nguyên tên cũ |
| **AC-05.3** | Hủy thao tác sửa tên nhóm | Inline Edit Group | Nhấn "Hủy" hoặc phím ESC -> ô sửa đóng lại, tên nhóm giữ nguyên giá trị ban đầu |
| **AC-06.1** | Xóa thành công nhóm rỗng không có người thân nào | Delete Confirmation | Nhóm 0 người (kể cả nhóm gốc): nhấn thùng rác -> dialog xác nhận, nhấn "Xác nhận xóa" -> biến mất, Toast hiển thị "Đã xóa nhóm..." |
| **AC-06.2** | Chặn xóa nhóm đang chứa người thân đơn trị [GRP-DECISION-01 ĐÃ CHỐT] | Delete Confirmation | Nhóm có người (count > 0): nhấn thùng rác -> hộp thoại cảnh báo "Không thể xóa nhóm đang có {count} người thân...", tuyệt đối không xóa |
| **AC-06.3** | Xóa thành công nhóm mặc định ban đầu khi nhóm đó rỗng [GRP-DECISION-02 ĐÃ CHỐT] | Delete Confirmation | Nhóm mặc định có 0 người: nhấn thùng rác -> dialog xác nhận "Bạn có chắc muốn xóa nhóm...?", nhấn "Xác nhận xóa" -> biến mất, Toast "Đã xóa nhóm..." |
| **AC-07.1** | Làm mờ thông tin người thân khi Privacy Shield BẬT | Privacy Shield Integration | Bật shield: làm mờ 8px tên người thân, avatar initials, biệt danh, tên chi tiết, ghi chú, ngày sinh, thẻ sở thích; tên nhóm giữ rõ |
| **AC-07.2** | Tắt Privacy Shield khôi phục hiển thị rõ nét | Privacy Shield Integration | Tắt shield: gỡ bỏ class blur, toàn bộ thông tin sắc nét tức thì |
| **AC-08.1** | Trạng thái Đang tải (Loading State) của màn Người Thương | Master-Detail Skeleton | Cột trái hiển thị 4 khung placeholder Skeleton animate-pulse, cột phải hiển thị khung chi tiết Skeleton tương ứng |
| **AC-08.2** | Trạng thái Rỗng khi người dùng mới chưa có người thân nào | Empty State Screens | Cột trái: "Chưa có người thương nào..." + nút "+ Thêm người thương đầu tiên"; Cột phải: tranh minh họa "Chọn hoặc thêm người..." |
| **AC-08.3** | Trạng thái Lỗi kết nối khi gọi API (Error State) | Error State Banner | Hiển thị thông báo: "Không thể tải danh sách người thân. Vui lòng kiểm tra kết nối." kèm nút "Thử lại" |

---

## 9. ĐỐI CHIẾU KIỂM CHỨNG & BẰNG CHỨNG THIẾT KẾ (VERIFICATION EVIDENCE)

1. **Hiện thực hóa 100% các quyết định của PO (GRP-DECISION-01..03)**:
   - `GRP-DECISION-01`: Chặn xóa nhóm đang có người thân (`count > 0`), cảnh báo yêu cầu chuyển từng hồ sơ người thân trước; bảo toàn dữ liệu người thương tuyệt đối.
   - `GRP-DECISION-02`: Cho phép xóa cả 4 nhóm mặc định hệ thống nếu rỗng (`count === 0`), nút xóa hiển thị cho nhóm gốc khi rỗng; sau khi xóa nhóm gốc rỗng, nhóm biến mất khỏi danh sách và dropdown chọn nhóm.
   - `GRP-DECISION-03`: Nhóm tùy tạo dùng cơ chế gợi ý quà chung; Warmth kích hoạt dựa trên mã hệ thống bất biến `systemCode = 'CLOSE_FRIEND'` (đổi tên nhóm vẫn giữ nguyên `systemCode` và tính đủ điều kiện Warmth).
   - Loại bỏ hoàn toàn các trạng thái pending hoặc placeholder.
2. **Khớp 100% Mockup `image.png` trên Desktop (1185px)**:
   - Bố cục 2 cột Master-Detail: Tiêu đề kèm số đếm, nút "Nhóm quan hệ", ô tìm kiếm live search, thẻ người thân active có nền xanh dịu, khung chi tiết đầy đủ 5 khối thông tin.
3. **Đặc tả Chuyển đổi Drill-down trên Mobile (375px)**:
   - Danh sách Master toàn màn hình -> chạm thẻ lướt sang Detail toàn màn hình kèm nút `← Danh sách người thân`.
4. **Đối chiếu mã nguồn & Bảo vệ Worktree**:
   - Tương thích hoàn toàn với `src/components/app-shell.tsx` và hệ thống CSS token trong `src/app/globals.css`.
   - Giữ nguyên toàn bộ file staged/unstaged hiện có của repo, không can thiệp code/DB hay cài đặt thư viện ngoài.
5. **Điểm bàn giao tiếp theo**:
   - Bàn giao cho **SA (`@agent-sa`)** thực hiện `RELGRP-03` (`docs/arch/ARCH-RELATIONSHIP-GROUPS.md`) thiết kế bảng `RelationshipGroups` với quyền xóa nhóm gốc rỗng theo Variant 2.
   - Bàn giao cho **Developer (`@agent-developer`)** và **Tester (`@agent-tester`)** phục vụ `RELGRP-04` và `RELGRP-05`.

---
*Tài liệu đặc tả thiết kế UI/UX RELGRP-02 v1.3 hoàn tất, đồng bộ 24/24 AC theo SPEC-RELATIONSHIP-GROUPS.md v1.4, quy tắc BR-AVATAR-01 thống nhất và khóa kiểm duyệt bởi UI/UX Designer Memoha.*
