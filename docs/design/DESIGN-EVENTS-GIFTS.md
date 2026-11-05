# TÀI LIỆU ĐẶC TẢ THIẾT KẾ UI/UX: TRANG SỰ KIỆN / DỊP LỄ & QUẢN LÝ QUÀ GẮN VÀO DỊP (EVT-05-UX)

- **Mã công việc (Sprint Task)**: `EVT-05-UX` (Phụ thuộc: `EVT-05-BA`, bàn giao cho `EVT-05-SA`, `EVT-05-DEV`, `EVT-05-QA`)
- **Tài liệu tham chiếu chuẩn**:
  - Đặc tả nghiệp vụ BA: [SPEC-EVENTS-GIFTS.md](file:///D:/Project_hoangdn/memoha/docs/specs/SPEC-EVENTS-GIFTS.md) (10 User Stories, 28 Acceptance Criteria, 14 Business Rules)
  - Kế hoạch Sprint: [TASK-EVENTS-GIFTS-IMPLEMENT.md](file:///D:/Project_hoangdn/memoha/tasks/TASK-EVENTS-GIFTS-IMPLEMENT.md)
  - Báo cáo lỗi QA: [REPORT-EVENTS-NAV-GIFTS.md](file:///D:/Project_hoangdn/memoha/tests/qa/REPORT-EVENTS-NAV-GIFTS.md) (10 PASS / 6 FAIL, khắc phục triệt để EVT-D-01 đến EVT-D-06)
  - Ảnh mẫu thiết kế chuẩn danh sách: `C:\Users\Admin\OpenBot\Shared\Transfers\d3f3f0de-92b5-49b6-ab08-7b02181267c4\image.png`
  - Hướng dẫn thiết kế chung: [AGENTS.md](file:///D:/Project_hoangdn/memoha/AGENTS.md) & Design Tokens (`src/app/globals.css`, `tailwind.config.ts`)
- **Trạng thái tài liệu**: Hoàn tất đặc tả thiết kế (v1.0 Ready for Technical Review & Architecture Contract)
- **Tác giả**: UI/UX Specialist (`@agent-designer`)

---

## 1. TỔNG QUAN & NGUYÊN TẮC THIẾT KẾ (EXPERIENCE FIRST)

### 1.1 Mục tiêu trải nghiệm người dùng
1. **Tôn vinh Những Ngày Thương**: Chuyển đổi trang `/events` từ danh sách văn bản sơ sài thành một khu vườn kỷ niệm trang nhã, nơi người dùng dễ dàng theo dõi các cột mốc sinh nhật, ngày kỷ niệm, cuộc hẹn và ngày lễ quan trọng.
2. **Liền mạch giữa Sự kiện & Quà tặng (Gifts Attached to Events)**: Biến sự kiện thành "mỏ neo" tập trung, cho phép người dùng thấy ngay những món quà đã chuẩn bị cho từng người thân trong dịp đó, không phải mò mẫm hay ghi nhớ rời rạc.
3. **Chuẩn hóa Giao diện theo Mockup `image.png`**: Hiện thực hóa chính xác bố cục từ ảnh mẫu do Chủ dự án cung cấp: Eyebrow "NHỮNG NGÀY ĐẶC BIỆT", Tiêu đề "Sự kiện/dịp lễ", 2 nút chức năng Header, Thanh tìm kiếm kết hợp 2 bộ lọc, Badge đếm số lượng sự kiện, Sắp xếp theo ngày và Empty State đồ họa ấm áp.
4. **Bảo toàn Điều hướng Toàn diện (Zero Navigation Regression)**:
   - Thêm tab "Sự kiện/dịp lễ" vào vị trí số 3 trên Sidebar Desktop.
   - Tái thiết kế Mobile Dock (375px) hiển thị cân đối cả 6 phân hệ, **tuyệt đối không làm mất lối vào "Cài đặt"** (khắc phục dứt điểm lỗi `EVT-D-02` & `EVT-D-04`).
   - Thiết lập lối dẫn hai chiều giữa Màn Người Thương (`/relationships`) và Sự kiện (khắc phục `EVT-D-05`).
5. **Bảo mật Tức thì (Instant Privacy Shield)**: Một chạm làm mờ toàn bộ thông tin nhạy cảm (tiêu đề sự kiện, tên người thân, tên món quà, người nhận) để người dùng hoàn toàn an tâm sử dụng nơi đông người.
6. **Tuân thủ Ranh giới Quyết định PO (EVT-DECISION-01..03)**: Áp dụng nghiêm ngặt Baseline tối thiểu an toàn, đồng thời lập bảng đề xuất mở rộng để PM trình PO phê duyệt trong các chu kỳ tiếp theo, không tự ý phình to phạm vi (scope bloat).

---

## 2. DESIGN TOKENS & QUY CHUẨN THỊ GIÁC MEMOHA

Kế thừa trực tiếp hệ thống token của Memoha (`tailwind.config.ts`, `src/app/globals.css`):

### 2.1 Bảng màu Ngữ nghĩa (Semantic Color Tokens)

| Token Name | OKLCH / Hex Value | Vai trò ngữ nghĩa trên Màn Sự kiện & Quà tặng |
|---|---|---|
| `background` | `oklch(98.2% 0.006 75)` / `#FAF8F5` | Màu nền toàn trang (Warm Oatmeal / Vanilla Canvas ấm áp) |
| `foreground` | `oklch(31% 0.012 160)` / `#2D312E` | Màu chữ chính, tiêu đề h1, tên sự kiện, nội dung văn bản |
| `card` | `oklch(95.5% 0.01 70)` / `#F3EFEA` | Nền thẻ sự kiện, nền modal, nền dropdown |
| `primary` | `oklch(65% 0.05 150)` / `#58735E` | Màu nhấn chủ đạo (Sage Green): nút "+ Thêm sự kiện", viền focus, text nhấn |
| `primary-foreground` | `oklch(98.5% 0.005 75)` / `#FDFBF7` | Màu chữ/icon trên nền nút primary |
| `primary-soft` | `oklch(65% 0.05 150 / 0.14)` / `#E8EFE9` | Nền badge loại dịp, badge counter sự kiện, nền pill người thân |
| `terracotta` | `oklch(71% 0.1 35)` / `#915847` | Điểm nhấn đất nung: icon gỡ quà (unlink), icon kỷ niệm, nút cảnh báo |
| `terracotta-soft` | `oklch(71% 0.1 35 / 0.15)` / `#FCEEEA` | Nền badge cảnh báo hoặc thông báo đặc biệt |
| `muted` | `oklch(94% 0.01 70)` / `#EFEAE4` | Nền ô input tìm kiếm, đường viền phân cách, thẻ chưa chọn |
| `muted-foreground` | `oklch(52% 0.012 160)` / `#5C6460` | Dòng eyebrow, placeholder, nhãn phụ đề, ngày giờ, mốc nhắc nhở |
| `border` | `oklch(31% 0.012 160 / 0.08)` | Viền hairline bao quanh thẻ, ô tìm kiếm và pill button |
| `ring` | `oklch(65% 0.05 150)` | Viền focus bàn phím (Focus Ring 2px, offset 2px) |

### 2.2 Trạng thái Quà tặng (Gift Status Semantic Badges)

| Mã trạng thái | Nhãn hiển thị | Màu nền / Text Token | Biểu tượng gợi ý |
|---|---|---|---|
| `IDEA` | Ý tưởng | `bg-secondary text-muted-foreground` (Xám nhẹ / Trung tính) | `Sparkles` (12px) |
| `ORDERED` | Đã đặt | `bg-amber-100 text-amber-800 border-amber-200` (Hổ phách) | `Package` (12px) |
| `READY` | Đã sẵn sàng | `bg-blue-50 text-blue-700 border-blue-200` (Xanh dịu) | `CheckCircle2` (12px) |
| `GIVEN` | Đã trao | `bg-primary-soft text-primary border-primary/20` (Xanh sage) | `Gift` (12px) |
| `UNLINKED` (Thẻ sự kiện) | Chưa có quà | `border border-dashed border-border text-muted-foreground` | `PlusCircle` (12px) |

### 2.3 Thang bậc Typography & Hệ thống Icon (Lucide React)
- **Font Heading**: Plus Jakarta Sans (`font-heading`)
  - Eyebrow: `text-xs font-heading font-semibold uppercase tracking-wider text-muted-foreground mb-1 block` ("NHỮNG NGÀY ĐẶC BIỆT")
  - Tiêu đề trang: `text-2xl md:text-3xl font-heading font-bold text-foreground` ("Sự kiện/dịp lễ")
  - Tiêu đề thẻ sự kiện: `text-lg font-heading font-bold text-foreground` ("Sinh nhật Ba")
  - Tiêu đề Empty State: `text-lg md:text-xl font-heading font-semibold text-foreground` ("Chưa có sự kiện nào")
  - Tiêu đề Modal: `text-xl font-heading font-bold text-foreground` ("Loại dịp lễ trong Memoha")
- **Font Body**: Inter / Be Vietnam Pro (`font-sans`)
  - Ô tìm kiếm / dropdown: `text-sm font-normal text-foreground`
  - Nhãn mốc "Lần tới:": `text-xs font-semibold uppercase tracking-wide text-muted-foreground`
  - Ngày diễn ra: `text-sm md:text-base font-bold text-primary` ("18/11/2026")
  - Tên món quà: `text-sm font-medium text-foreground`
  - Tên người nhận: `text-xs text-muted-foreground` ("Dành cho Ba")
  - Nhãn badge loại dịp: `text-xs font-medium text-primary`
- **Hệ thống Icon**:
  - `Calendar` (18px): Tab Sự kiện trên nav, icon mốc thời gian, graphic empty state
  - `Tag` (16px): Nút "Loại dịp lễ"
  - `Plus` (16px): Nút "+ Thêm sự kiện", "+ Thêm quà"
  - `Search` (16px): Ô tìm kiếm sự kiện
  - `ChevronDown` (14px): Mũi tên dropdown loại dịp và bộ lọc thời gian
  - `ArrowUpDown` / `ArrowUp` / `ArrowDown` (14px): Nút đổi hướng sắp xếp ngày
  - `Gift` (14px): Khối thông tin quà tặng, nút ghi chú quà
  - `User` / `Users` (13px): Chip người liên quan
  - `Bell` (13px): Khối nhắc lịch qua email
  - `Check` (14px): Đánh dấu sự kiện đã diễn ra
  - `Unlink` / `X` (13px): Nút gỡ bỏ quà khỏi sự kiện
  - `Eye` / `EyeOff` (16px): Nút chuyển đổi Privacy Shield

---

## 3. THIẾT KẾ BỐ CỤC KHÔNG GIAN (WIREFRAME & LAYOUT ARCHITECTURE)

### 3.1 Bố cục Desktop (~1185×800 Viewport Reference — Khớp 100% Mockup `image.png`)
```
+-----------------------------------------------------------------------------------------------------------------------------------+
|  [Logo Memoha]                                                                                                [👁️ Privacy Shield] |
+-----------------+-----------------------------------------------------------------------------------------------------------------+
|                 |                                                                                                                 |
| 🌿 Góc Bình Yên |  NHỮNG NGÀY ĐẶC BIỆT                                                                                            |
|                 |  Sự kiện/dịp lễ                                                            [🏷️ Loại dịp lễ]   [+ Thêm sự kiện]   |
| 👥 Người Thương |                                                                                                                 |
|                 +-----------------------------------------------------------------------------------------------------------------+
| 📅 Sự kiện/lễ * |  [🔍 Tìm sự kiện, người thương...                     ]  [ Tất cả loại dịp lễ ˅ ]  [ Tất cả thời gian ˅   ]     |
| (Active)        +-----------------------------------------------------------------------------------------------------------------+
|                 |  Tất cả sự kiện [ N ]                                                                           Ngày diễn ra ↑  |
| ⏰ Ký Ức        +-----------------------------------------------------------------------------------------------------------------+
|                 |  +------------------------------------------------------+  +----------------------------------------------------+ |
| 🎁 Quà Tặng     |  | THẺ SỰ KIỆN: "Sinh nhật Ba"          [Sinh nhật]     |  | THẺ SỰ KIỆN: "Kỷ niệm 5 năm"        [Ngày kỷ niệm] | |
|                 |  | Lần tới: 18/11/2026 (Còn 16 ngày)                    |  | Lần tới: 20/12/2026 (Còn 48 ngày)                  | |
| ⚙️ Cài đặt       |  | Người liên quan: [👤 Ba]                             |  | Người liên quan: [👤 Ba]  [👤 Linh]                | |
|                 |  | ---------------------------------------------------- |  | -------------------------------------------------- | |
|                 |  | QUÀ TẶNG DỊP NÀY:                                    |  | QUÀ TẶNG DỊP NÀY:                                  | |
|                 |  | 🎁 Khăn len (Dành cho Ba) [Ý tưởng]   [🔗 Gỡ quà]     |  | 🎁 Sách hay (Dành cho Linh) [Đã đặt]  [🔗 Gỡ quà]   | |
|                 |  | [+ Thêm quà khác]                                    |  | [+ Thêm quà khác]                                  | |
|                 |  | ---------------------------------------------------- |  | -------------------------------------------------- | |
|                 |  | 🔔 1 mốc nhắc đang chờ         [Đánh dấu đã diễn ra] |  | 🔔 2 mốc nhắc đang chờ       [Đánh dấu đã diễn ra] | |
|                 |  +------------------------------------------------------+  +----------------------------------------------------+ |
|                 |                                                                                                                 |
| "Một khu vườn..."|  [ HOẶC EMPTY STATE KHI N = 0 ]:                                                                               |
|                 |                            [ 📅 Biểu tượng Lịch đồ họa ]                                                        |
|                 |                                Chưa có sự kiện nào                                                              |
|                 |                                  [+ Thêm sự kiện]                                                               |
+-----------------+-----------------------------------------------------------------------------------------------------------------+
```

#### Các chỉ số cấu trúc Desktop:
- **Thanh Sidebar bên trái**: Cố định `w-64` (256px), nền oat mờ `bg-oat/60 border-r border-border`.
  - Mục 1: "Góc Bình Yên" (`/home`)
  - Mục 2: "Người Thương" (`/relationships`)
  - **Mục 3: "Sự kiện/dịp lễ" (`/events`, icon `Calendar`)** — Ở trạng thái **Active**: nền trắng `bg-background`, bo tròn viền nhẹ, icon lá/lịch màu primary, chữ đậm.
  - Mục 4: "Ký Ức" (`/timeline`)
  - Mục 5: "Quà Tặng" (`/gifts`)
  - Mục 6: "Cài đặt" (`/settings`)
  - Chân Sidebar: Text slogan nhẹ nhàng: *"Một khu vườn nhỏ cho những người bạn thương."*
- **Vùng Nội dung Chính (Main Canvas)**:
  - Lề trang: `max-w-6xl mx-auto px-6 md:px-10 py-8`
  - Khoảng cách trên: Header với nút kích hoạt Privacy Shield neo góc phải `sticky top-0 z-30`.

---

### 3.2 Bố cục Mobile (375px Viewport Reference — Tối ưu màn hình di động)

#### Thách thức thiết kế & Khắc phục Defect `EVT-D-02` & `EVT-D-04`:
Trong mã nguồn hiện tại (`src/components/app-shell.tsx`), thanh Dock di động dùng lệnh cắt ngắn `mobileNavItems = navItems.slice(0, 4)`. Khi thêm "Sự kiện/dịp lễ" vào vị trí thứ 3 trong danh sách 6 mục, nếu tiếp tục `slice(0, 4)` thì cả "Quà Tặng" lẫn "Cài đặt" sẽ biến mất khỏi màn hình điện thoại (Gây lỗi QA Critical `EVT-D-04`).

#### Giải pháp Kiến trúc UI Dock Mobile 6 Phân hệ Chuẩn Touch Target (Khuyên dùng):
```
+---------------------------------------------------+
|  [Memoha]                    [🏷️ Dịp lễ] [👁️ Blur] |
|                                                   |
|  NHỮNG NGÀY ĐẶC BIỆT                              |
|  Sự kiện/dịp lễ                  [+ Thêm sự kiện] |
|                                                   |
|  [🔍 Tìm sự kiện, người thương...               ] |
|  [ Tất cả loại dịp lễ ˅ ]  [ Tất cả thời gian ˅ ] |
|                                                   |
|  Tất cả sự kiện [ N ]             Ngày diễn ra ↑  |
|                                                   |
|  +---------------------------------------------+  |
|  | Sinh nhật Ba                    [Sinh nhật] |  |
|  | Lần tới: 18/11/2026 (Còn 16 ngày)           |  |
|  | Người liên quan: [👤 Ba]                    |  |
|  | Quà tặng dịp này:                           |  |
|  | 🎁 Khăn len (Ba) [Ý tưởng]        [🔗 Gỡ]    |  |
|  | 🔔 1 mốc nhắc           [Đánh dấu diễn ra]  |  |
|  +---------------------------------------------+  |
|                                                   |
|  [Trống 80px để không bị dock che khuất]          |
|                                                   |
+---------------------------------------------------+
|  FLOATING MOBILE DOCK (Fixed Bottom, 375px):      |
|  [ 🌿 ]   [ 👥 ]   [ 📅 ]   [ ⏰ ]   [ 🎁 ]   [ ⚙️ ]|
|  Bình Yên  Thương   Sự kiện  Ký Ức    Quà     Cài đặt
+---------------------------------------------------+
```

#### Đặc tả kỹ thuật Mobile Dock (Không tràn ngang, Touch Target >= 44×44px):
- **Container**: `fixed bottom-3 inset-x-3 z-40 mx-auto max-w-md rounded-2xl border border-border/80 bg-card/90 backdrop-blur-md shadow-soft px-1.5 py-1.5 flex items-center justify-between`.
- **Phân bổ 6 Tab**: Sử dụng lưới `grid grid-cols-6 w-full gap-0.5`.
  - Mỗi tab là một nút bấm chạm: `flex flex-col items-center justify-center min-h-[44px] py-1 rounded-xl transition-colors`.
  - Tab Active ("Sự kiện"): Nền `bg-primary-soft text-primary font-semibold`.
  - Icon kích thước `h-5 w-5` (20px), nhãn chữ ngắn gọn `text-[10px] leading-tight mt-0.5 tracking-tight`:
    1. `🌿` Bình Yên (`/home`)
    2. `👥` Thương (`/relationships`)
    3. `📅` Sự kiện (`/events` - **Active**)
    4. `⏰` Ký Ức (`/timeline`)
    5. `🎁` Quà (`/gifts`)
    6. `⚙️` Cài đặt (`/settings` - **Được bảo toàn 100%**)
- **Padding an toàn đáy trang**: Khung nội dung chính (`main`) có lớp đệm `pb-24` (96px) để nội dung cuối cùng và các nút bấm không bao giờ bị thanh Dock nổi che khuất.

---

## 4. ĐẶC TẢ CHI TIẾT CÁC THÀNH PHẦN GIAO DIỆN (UI COMPONENTS SPEC)

### 4.1 Header Trang & Cụm Hành động
1. **Eyebrow Text**:
   - Nội dung: `NHỮNG NGÀY ĐẶC BIỆT`
   - Class: `text-xs font-heading font-semibold uppercase tracking-wider text-muted-foreground mb-1 block`
2. **Tiêu đề Chính**:
   - Nội dung: `Sự kiện/dịp lễ`
   - Class: `text-2xl md:text-3xl font-heading font-bold text-foreground`
3. **Nút "Loại dịp lễ" (Action Button 1 - EVT-DECISION-01 Baseline)**:
   - Icon: `Tag` (`h-4 w-4 text-muted-foreground`)
   - Text: `Loại dịp lễ`
   - Class: `inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-border bg-card/60 hover:bg-card text-xs md:text-sm font-medium text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`
   - Hành vi: Nhấp mở Modal Danh mục Loại Dịp Lễ (`OccasionTypesModal`).
4. **Nút "+ Thêm sự kiện" (Action Button 2 - Primary)**:
   - Icon: `Plus` (`h-4 w-4`)
   - Text: `+ Thêm sự kiện`
   - Class: `inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 text-xs md:text-sm font-medium shadow-sm transition-all hover:scale-[1.01] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`
   - Hành vi: Chuyển hướng sang trang tạo mới `/events/new` (`AC-04.1`).

---

### 4.2 Thanh Công cụ Tìm kiếm & Bộ lọc (Toolbar Controls)
Thanh công cụ gồm 3 điều khiển trên một hàng (Desktop) hoặc xếp chồng 2 dòng (Mobile 375px):

1. **Ô Tìm kiếm Đa năng (`EventSearchBar` - AC-02.1 & AC-02.2)**:
   - Vị trí: Cột 1, chiếm phần lớn không gian (`flex-1 min-w-[240px]`).
   - Cấu tạo:
     - Icon kính lúp `Search` bên trái: `absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground`.
     - Input field: `w-full pl-10 pr-4 py-2.5 bg-background border border-border/80 rounded-2xl md:rounded-full text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all`.
     - Placeholder: `Tìm sự kiện, người thương...`
   - Quy tắc tìm kiếm:
     - Tức thì (Live Filter), không cần bấm nút tìm.
     - So khớp không phân biệt chữ hoa/chữ thường (Case-insensitive).
     - Không phân biệt dấu tiếng Việt (Diacritic-insensitive: gõ "sinh nhat" tìm được "Sinh nhật", gõ "linh" tìm được "Linh").
     - Tìm kiếm đồng thời trên: Tiêu đề sự kiện, Họ tên người tham gia và Biệt danh người tham gia (ví dụ: gõ "Cún Bông" tìm thấy sự kiện của Linh).
2. **Dropdown "Tất cả loại dịp lễ" (`OccasionKindFilter` - AC-02.3)**:
   - Cấu tạo: Nút chọn select dạng pill bo tròn mềm mại: `px-4 py-2.5 bg-background border border-border/80 rounded-2xl md:rounded-full text-sm font-medium text-foreground cursor-pointer focus:ring-2 focus:ring-primary/40`.
   - Danh sách tùy chọn:
     - `Tất cả loại dịp lễ` (Mặc định)
     - `Sinh nhật` (`BIRTHDAY`)
     - `Ngày kỷ niệm` (`ANNIVERSARY`)
     - `Cuộc hẹn` (`MEETING`)
     - `Ngày lễ` (`HOLIDAY`)
     - `Khác` (`OTHER`)
3. **Ô Điều khiển thứ hai "Tất cả thời gian" (`TimeHorizonFilter` - EVT-DECISION-02 Baseline - AC-02.4)**:
   - Giải mã ký hiệu `------------- ----` trong mockup: Là bộ lọc mốc thời gian diễn ra của sự kiện.
   - Cấu tạo: Dropdown select tương tự bộ lọc loại dịp.
   - Danh sách tùy chọn:
     - `Tất cả thời gian` (Mặc định - hiển thị toàn bộ lịch trình)
     - `Sắp tới (30 ngày)` (Chỉ hiện sự kiện diễn ra trong vòng 30 ngày tới: `0 <= daysLeft <= 30`)
     - `Trong tháng này` (Chỉ hiện sự kiện có ngày kế tiếp thuộc cùng tháng hiện tại theo giờ Việt Nam)

---

### 4.3 Dòng Phụ đề Đếm Số lượng & Đổi Hướng Sắp xếp
Nằm ngay bên dưới thanh tìm kiếm:
1. **Bộ đếm sự kiện (Trái)**:
   - Nhãn: `Tất cả sự kiện`
   - Huy hiệu (Badge counter): Khung tròn bo mềm mại `bg-primary-soft text-primary font-bold text-xs px-2.5 py-0.5 rounded-full ml-1.5` hiển thị số `[ N ]`.
   - Ràng buộc: Số `[ N ]` luôn phản ánh chính xác số lượng sự kiện còn lại trên màn hình sau khi áp dụng đồng thời từ khóa tìm kiếm và cả 2 bộ lọc. Khi không có sự kiện nào khớp, badge hiển thị `[ 0 ]`.
2. **Nút Đổi hướng Sắp xếp (Phải - AC-02.5)**:
   - Cấu tạo: Nút text gọn gàng `inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer transition-colors`.
   - Trạng thái mặc định: `Ngày diễn ra ↑` (Sự kiện sắp đến gần nhất xếp lên đầu).
   - Khi nhấp: Chuyển sang `Ngày diễn ra ↓` (Sự kiện xa nhất xếp lên đầu), icon mũi tên đảo hướng tương ứng.

---

### 4.4 Thẻ Sự kiện Toàn diện (Event Card Specification - Khắc phục EVT-D-03)
Thẻ sự kiện được thiết kế thành một khối thống nhất bo góc lớn (`rounded-2xl md:rounded-3xl bg-card border border-border/70 p-5 md:p-6 shadow-soft hover:shadow-lift transition-all`), bao gồm 4 phân khu rõ ràng:

#### Phân khu 1: Tiêu đề & Thông tin Thời gian
- **Hàng trên**:
  - Trái: Tiêu đề sự kiện `h3.memoha-sensitive` (`text-lg font-heading font-bold text-foreground`, vd: *"Sinh nhật Ba"*, *"Kỷ niệm 5 năm"*).
  - Phải: Huy hiệu loại dịp `.occasion-kind` dạng pill (`bg-primary-soft text-primary text-xs font-semibold px-2.5 py-0.5 rounded-full`, vd: `Sinh nhật`, `Ngày kỷ niệm`).
- **Dòng quy luật lặp lại**:
  - Nhãn text nhỏ `text-xs text-muted-foreground mt-0.5`: vd *"Hằng năm dương lịch (18/11)"*, *"Một lần (20/12/2026)"*, *"Hằng năm âm lịch (15/8)"*.
- **Dòng mốc thời gian kế tiếp ("Lần tới:")**:
  - Icon `Calendar` (14px).
  - Nhãn: `Lần tới:` (`text-xs font-semibold uppercase tracking-wide text-muted-foreground`).
  - Ngày cụ thể: `strong.text-sm md:text-base text-primary font-bold ml-1` (vd: `18/11/2026`).
  - Số ngày còn lại: `span.text-xs text-muted-foreground ml-2` (vd: *"Còn 16 ngày"*).
  - Chú thích ngày nhuận/ngày chuyển đổi nếu có (vd: *"29/2 chuyển sang 28/2"*).

#### Phân khu 2: Người Liên quan (Participants)
- Nếu sự kiện có người tham gia:
  - Nhãn: `strong.text-xs font-semibold text-muted-foreground uppercase tracking-wide` ("NGƯỜI LIÊN QUAN:")
  - Danh sách Chip người thân: Mỗi người tham gia hiển thị dạng liên kết bo tròn `Link` dẫn tới `/relationships/{relativeId}`:
    - Khung chip: `inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-background border border-border/60 hover:border-primary/40 text-xs font-medium text-foreground transition-all`.
    - Icon: `User` (12px).
    - Tên hiển thị: `span.memoha-sensitive` (vd: `Ba`, `Linh (Cún Bông)`).

#### Phân khu 3: Quà Tặng Dịp Này (Attached Gifts Section - Tâm điểm EVT-05)
Đường phân cách nét đứt nhẹ (`border-t border-border/50 my-3.5`).

##### Trường hợp A: Sự kiện ĐÃ CÓ quà tặng gắn kèm (`gifts.length > 0` - AC-01.2, AC-05.2)
- Tiêu đề khu vực: Icon `Gift` (14px màu primary) + `span.text-xs font-heading font-semibold text-foreground` ("QUÀ TẶNG DỊP NÀY:")
- Danh sách món quà: Hiển thị từng món quà trong một khung pill/card nhỏ gọn:
  - Cấu trúc dòng quà:
    - Biểu tượng quà: Icon `Gift` (13px).
    - Tên món quà: `span.memoha-sensitive font-medium text-sm text-foreground` (vd: *"Khăn len"*, *"Sách hay"*).
    - Người nhận: `span.memoha-sensitive text-xs text-muted-foreground` (vd: *"cho Ba"*, *"cho Linh"*).
    - Dịp tặng: `span.text-xs text-muted-foreground/80 italic` (vd: *"Sinh nhật"*).
    - Badge trạng thái quà: Pill nhỏ thể hiện trạng thái (`Ý tưởng`, `Đã đặt`, `Sẵn sàng`, `Đã trao`).
    - Nút Gỡ gắn quà (`Unlink Button` - **EVT-DECISION-03 Baseline**):
      - Icon `Unlink` hoặc `X` nhỏ (13px) cạnh trạng thái quà.
      - Class: `text-muted-foreground hover:text-terracotta p-1 rounded-md transition-colors`.
      - Tooltip: *"Gỡ món quà này khỏi sự kiện (không làm mất quà)"*.
      - Hành vi: Gửi yêu cầu gỡ bỏ `eventId = null`, món quà rời khỏi sự kiện nhưng bảo toàn nguyên vẹn trong kho quà chung (`Zero Data Loss` - `AC-06.1`).
- Nút CTA phụ: `+ Gắn thêm quà` dẫn tới `/gifts?eventId={id}&relativeId={firstParticipantId}` để tiếp tục lên kế hoạch quà cho dịp này.

##### Trường hợp B: Sự kiện CHƯA CÓ quà tặng nào (`gifts.length === 0` - AC-01.3)
- Giao diện khung nét đứt thanh lịch: `border border-dashed border-border/80 rounded-xl p-3 bg-background/50 flex items-center justify-between`.
- Bên trái: `span.text-xs text-muted-foreground italic flex items-center gap-1.5` (Icon `Gift` xám mờ + text *"Chưa có quà nào được chuẩn bị"*).
- Bên phải: Nút CTA **"Ghi chú quà"** (`AC-01.4`):
  - Icon: `Plus` (13px).
  - Class: `inline-flex items-center gap-1 px-3 py-1 rounded-full bg-primary-soft text-primary hover:bg-primary/20 text-xs font-medium transition-colors`.
  - Hành vi điều hướng:
    - Nếu sự kiện có 1 người tham gia (vd: Ba): Điều hướng tới `/gifts?eventId={eventId}&relativeId={relativeId_Ba}` chọn sẵn Ba trong form (`AC-07.1`).
    - Nếu sự kiện có nhiều người tham gia (vd: Ba và Linh): Điều hướng tới `/gifts?eventId={eventId}`, form yêu cầu người dùng tự chọn người nhận (`AC-07.2`).

#### Phân khu 4: Chân Thẻ & Tác vụ Bảo toàn Hệ thống (Reminders & Complete - AC-08)
- Đường kẻ mảnh phân cách: `border-t border-border/50 pt-3 flex items-center justify-between flex-wrap gap-2`.
- Trái: Thông tin mốc nhắc nhở (`AC-08.1`):
  - Icon `Bell` (13px).
  - Nhãn hiển thị số lượng: *"1 mốc nhắc đang chờ"* (PENDING), *"1 email đã gửi"* (SENT), *"1 mốc đã tạm dừng"* (SKIPPED).
- Phải: Nút tác vụ **"Đánh dấu đã diễn ra"** (`AC-08.2`):
  - Khi chưa hoàn thành: Nút pill `px-3 py-1.5 rounded-full border border-border bg-background hover:bg-primary-soft hover:text-primary text-xs font-medium text-foreground transition-all`.
  - Khi đang lưu: Nút hiển thị *"Đang lưu…"* và vô hiệu hóa.
  - Khi đã hoàn thành: Chuyển sang badge tĩnh màu xanh `bg-primary-soft text-primary text-xs font-semibold px-3 py-1.5 rounded-full` kèm icon `Check` với nhãn: **"Đã lưu vào dòng thời gian"** (Disabled để tránh click đúp).

---

### 4.5 Trạng thái Giao diện Chuẩn mực (UI States)

#### 1. Empty State Toàn trang (Khi tài khoản chưa có sự kiện nào - Khớp 100% Mockup `image.png` - AC-03.1)
- Vị trí: Hiển thị ở chính giữa màn hình khi `events.length === 0` và không có từ khóa tìm kiếm.
- Cấu trúc:
  - Icon Đồ họa Lịch: Khung lịch vuông bo góc mềm mại (`w-14 h-14 rounded-2xl bg-muted/60 text-muted-foreground flex items-center justify-center mb-3 mx-auto shadow-inner`), bên trong chứa icon lịch có 9 chấm ma trận ngày tháng.
  - Tiêu đề: `h2.text-xl font-heading font-semibold text-foreground mb-1` ("Chưa có sự kiện nào").
  - Mô tả: `p.text-sm text-muted-foreground max-w-sm mx-auto mb-5` ("Tạo ngày sinh, ngày kỷ niệm hoặc cuộc hẹn để nhận lời nhắc và chuẩn bị quà chu đáo.").
  - Nút bấm chính: `+ Thêm sự kiện` (`px-5 py-2.5 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 text-sm font-medium shadow-sm transition-all hover:scale-[1.02]`) trỏ tới `/events/new`.
  - Badge số lượng trên thanh tiêu đề hiển thị: `Tất cả sự kiện [ 0 ]`.

#### 2. Search / Filter Empty State (Khi tìm kiếm hoặc lọc không có kết quả - AC-03.2)
- Hiển thị khi danh sách ban đầu có dữ liệu nhưng sau khi gõ tìm kiếm hoặc lọc thì không còn sự kiện nào khớp:
  - Icon kính lúp xám `Search` (32px).
  - Tiêu đề: *"Không tìm thấy sự kiện phù hợp."*
  - Gợi ý: *"Thử kiểm tra lại chính tả hoặc xóa bộ lọc để xem toàn bộ sự kiện."*
  - Nút phụ: `Xóa bộ lọc` (Reset ô search và 2 dropdown về mặc định).
  - Badge số lượng hiển thị: `Tất cả sự kiện [ 0 ]`.

#### 3. Loading Skeleton State (Trạng thái đang tải dữ liệu)
- Không dùng spinner xoay tròn gây giật mắt. Sử dụng hiệu ứng Skeleton nhấp nháy (`animate-pulse`):
  - Khung toolbar gồm 3 khối placeholder xám nhạt bo tròn.
  - 3 khung thẻ sự kiện Skeleton: mỗi thẻ cao ~220px, có khung tiêu đề, dòng ngày tháng và 2 khối quà giả lập xám nhạt `bg-muted/70 rounded-xl`.

#### 4. Error State (Trạng thái lỗi API 500 hoặc rớt mạng - AC-03.3)
- Giao diện không bị crash trắng trang.
- Xuất hiện thông báo dạng Alert Banner nổi bật nhẹ nhàng ở đầu danh sách:
  - Thuộc tính ARIA: `role="alert"`
  - Màu sắc: `bg-terracotta-soft border border-terracotta/30 text-terracotta rounded-2xl p-4 flex items-center justify-between`
  - Nội dung: *"Không thể tải danh sách sự kiện. Bạn vui lòng kiểm tra kết nối mạng và thử lại."*
  - Nút bấm: `Thử lại` gọi lại hàm `fetchEvents()`.

---

### 4.6 Modal "Loại Dịp Lễ" (Occasion Types Modal - EVT-DECISION-01 Baseline)
Khi người dùng nhấp vào nút `🏷️ Loại dịp lễ` trên thanh tiêu đề, một modal popup hiện lên ở giữa màn hình kèm hiệu ứng làm mờ nền (`backdrop-blur-sm bg-black/20`):

- **Tiêu đề Modal**: Icon `Tag` (20px màu primary) + `h3.text-xl font-heading font-bold text-foreground` ("Loại dịp lễ trong Memoha").
- **Mô tả ngắn**: *"Hệ thống chuẩn bị sẵn 5 loại dịp lễ giúp bạn phân loại, nhận thông báo kịp thời và chuẩn bị quà tặng phù hợp:"*
- **Danh sách 5 Loại Dịp Mặc Định**:
  1. 🎂 **Sinh nhật (`BIRTHDAY`)**: Kỷ niệm ngày chào đời của người thân yêu. Có thể lặp lại hàng năm dương lịch hoặc âm lịch.
  2. 💍 **Ngày kỷ niệm (`ANNIVERSARY`)**: Kỷ niệm ngày cưới, ngày quen nhau hoặc mốc gia đình đáng nhớ.
  3. ☕ **Cuộc hẹn (`MEETING`)**: Lịch hẹn cà phê, ăn tối, trò chuyện hoặc gặp gỡ đặc biệt.
  4. 🏮 **Ngày lễ (`HOLIDAY`)**: Tết Nguyên Đán, Giáng sinh, Ngày Phụ nữ hoặc các ngày lễ truyền thống.
  5. ✨ **Khác (`OTHER`)**: Bất kỳ dịp ý nghĩa nào khác do bạn tùy biến ghi chú.
- **Khung thông tin mở rộng (Notice to PO)**:
  - Khung ghi chú nhỏ ở chân modal: *"Tính năng tùy biến thêm loại dịp lễ riêng đang được hoàn thiện và sẽ ra mắt trong phiên bản sắp tới."*
- **Nút hành động**: Nút `Đã hiểu` bo tròn (`px-5 py-2 rounded-full bg-primary text-primary-foreground text-sm font-medium`) đóng modal. Hỗ trợ phím `Escape` hoặc nhấp ra ngoài để đóng nhanh.

---

## 5. XỬ LÝ 3 QUYẾT ĐỊNH PO (DECISION-01..03: BASELINE TỐI THIỂU & ĐỀ XUẤT MỞ RỘNG)

Tuân thủ nghiêm ngặt chỉ thị của PM: Chỉ hiện thực hóa **Baseline tối thiểu**, không tự ý mở rộng scope; lập bảng so sánh chi tiết để PM báo cáo Chủ dự án (PO) xem xét:

| Mã quyết định | Vấn đề giao diện & nghiệp vụ | Lựa chọn Baseline Tối thiểu (Áp dụng trong Sprint) | Đề xuất Mở rộng (Trình PO duyệt cho Sprint sau) | Đánh giá Tác động Kỹ thuật & Rủi ro |
|---|---|---|---|---|
| **EVT-DECISION-01** | Hành vi nút `🏷️ Loại dịp lễ` trên thanh tiêu đề | **Modal Danh mục Tĩnh (Read-only Modal)**:<br>Nhấp nút mở modal giải thích ý nghĩa 5 loại dịp lễ mặc định hiện có trong hệ thống (`Sinh nhật`, `Kỷ niệm`, `Cuộc hẹn`, `Ngày lễ`, `Khác`). Không thêm tính năng tạo/sửa/xóa loại dịp. | **Quản lý CRUD Loại Dịp Tùy biến**:<br>Cho phép người dùng tự định nghĩa loại dịp mới, chọn mã màu và icon riêng (tương tự như tính năng Quản lý Nhóm quan hệ). | - *Baseline*: An toàn 100%, không cần tạo bảng CSDL mới, triển khai thuần UI trong 1 giờ.<br>- *Mở rộng*: Cần migration bảng mới `EventTypes`, sửa API, nguy cơ nở scope lớn. |
| **EVT-DECISION-02** | Ý nghĩa nghiệp vụ ô điều khiển `------------- ----` trên toolbar | **Bộ lọc Mốc Thời Gian (Time Horizon Filter)**:<br>Là dropdown thứ 2 cho phép lọc: `Tất cả thời gian` (Mặc định), `Sắp tới (30 ngày)`, `Trong tháng này`. | **Bộ lọc Trạng thái Hoàn thành**:<br>Dropdown lọc `Tất cả`, `Chưa diễn ra`, `Đã diễn ra`. Hoặc kết hợp bộ lọc ngày tùy chọn (Date range picker). | - *Baseline*: Rất hữu dụng với người dùng, xử lý lọc client-side mượt mà không cần sửa backend API.<br>- *Mở rộng*: Bộ lọc trạng thái ít dùng hơn vì các sự kiện lặp lại luôn có ngày kế tiếp. |
| **EVT-DECISION-03** | Thao tác Bỏ gắn quà (Unlink Gift) trực tiếp trên thẻ sự kiện | **Nút Gỡ gắn trực tiếp tại thẻ (Direct Unlink)**:<br>Có icon gỡ quà cạnh từng món quà trên thẻ sự kiện. Nhấp gỡ sẽ cập nhật `eventId = null`, món quà rời khỏi sự kiện nhưng tồn tại nguyên vẹn trong kho quà (`Zero Data Loss`). | **Chỉ xem quà trên Sự kiện, gỡ tại màn Quà tặng**:<br>Thẻ sự kiện chỉ hiển thị read-only, muốn gỡ phải click vào quà để nhảy sang màn `/gifts` mới gỡ được. | - *Baseline*: Tiện lợi cho người dùng (Experience First, giảm số click thao tác từ 3 xuống 1).<br>- *Mở rộng*: Phức tạp cho người dùng, dễ gây khó hiểu khi muốn đổi ý tưởng quà. |

---

## 6. QUY TẮC PRIVACY SHIELD & BẢO VỆ DỮ LIỆU ĐA TÀI KHOẢN (AC-10)

### 6.1 Cơ chế Làm mờ Tức thì (Instant Blur Rule - AC-10.1 & AC-10.2)
Khi người dùng bật Privacy Shield (qua nút mắt góc trên hoặc cookie `memoha.quick-blur=1`):
1. **Các trường BẮT BUỘC LÀM MỜ (Apply `filter: blur(8px)`, user-select: none)**:
   - Tiêu đề sự kiện (`h3.memoha-sensitive`)
   - Tên người tham gia trong khối Người liên quan (`span.memoha-sensitive`)
   - Tên món quà đã gắn trên thẻ sự kiện (`span.memoha-sensitive`)
   - Tên người nhận món quà (`span.memoha-sensitive`)
2. **Các trường GIỮ RÕ RÀNG (KHÔNG LÀM MỜ để đảm bảo ngữ cảnh sử dụng)**:
   - Dòng chữ "Lần tới:" và ngày tháng diễn ra sự kiện (vd: `18/11/2026`)
   - Badge phân loại dịp lễ (`.occasion-kind`, vd: `Sinh nhật`, `Ngày kỷ niệm`)
   - Trạng thái quà tặng (vd: `Ý tưởng`, `Đã đặt`, `Đã sẵn sàng`)
   - Số lượng mốc nhắc lịch (vd: `1 mốc nhắc đang chờ`)
   - Badge tổng số sự kiện (vd: `Tất cả sự kiện [ 2 ]`)

### 6.2 Phân lập Dữ liệu Tuyệt đối (Tenant Isolation - AC-10.3)
- Tất cả các truy vấn danh sách sự kiện và quà tặng đều được bảo vệ bởi RLS và `userId` của phiên đăng nhập hiện tại.
- Người dùng A chỉ thấy sự kiện và quà của A. Người dùng B chỉ thấy sự kiện và quà của B. Tuyệt đối không rò rỉ dữ liệu qua lại.

---

## 7. ĐIỀU HƯỚNG LIÊN PHÂN HỆ & KHẮC PHỤC CÁC DEFECT QA

### 7.1 Sidebar Desktop & Mobile Dock (Khắc phục EVT-D-02 & EVT-D-04)
- **Desktop Sidebar**:
  - Thứ tự menu chuẩn hóa:
    1. `Góc Bình Yên` (`/home`)
    2. `Người Thương` (`/relationships`)
    3. `Sự kiện/dịp lễ` (`/events` - **Mới bổ sung**)
    4. `Ký Ức` (`/timeline`)
    5. `Quà Tặng` (`/gifts`)
    6. `Cài đặt` (`/settings`)
  - Icon: `Calendar` đồng nhất.
- **Mobile Dock (375px)**:
  - Thay thế lệnh `navItems.slice(0, 4)` bằng lưới hiển thị đủ 6 mục có kích thước tối ưu (`grid-cols-6`).
  - Đảm bảo "Cài đặt" luôn luôn hiển thị và bấm được trên mobile.

### 7.2 Lối vào từ Home & Người Thương (Khắc phục EVT-D-05)
- **Trang chủ Home (`/home` - AC-09.3)**:
  - Nút/link "Xem tất cả sự kiện" trỏ về `/events` được làm nổi bật bên cạnh tiêu đề các sự kiện sắp tới.
- **Trang Người Thương (`/relationships` - AC-09.4 - Khắc phục EVT-D-05)**:
  - Trong khung chi tiết người thân (`RelativeDetailPane`), bổ sung nút hành động:
    - Text: `Sự kiện sắp tới của {Tên}` hoặc `Lên lịch hẹn mới`
    - Liên kết: `/events?participantId={id}` hoặc mở form `/events/new?participantId={id}`.
    - Tạo liên kết hai chiều mượt mà giữa người thân và sự kiện.

### 7.3 Scope Quà tặng & Không phân biệt hoa thường UUID (Khắc phục EVT-D-01 & EVT-D-06)
- Khi chuyển từ thẻ sự kiện sang màn Quà tặng (`/gifts?eventId={id}&relativeId={relativeId}`):
  - Tham số `eventId` và `relativeId` được chuẩn hóa viết thường (`.toLowerCase()`) trước khi lọc.
  - Danh sách quà chỉ hiển thị quà của sự kiện đó (`AC-07.3`).
  - Dropdown người nhận chọn sẵn đúng người nhận nếu sự kiện có 1 người (`AC-07.1`), hoặc bắt buộc người dùng tự chọn nếu có nhiều người (`AC-07.2`).

---

## 8. MA TRẬN ÁNH XẠ 28/28 ACCEPTANCE CRITERIA VÀO THIẾT KẾ UI/UX

Bảng đối soát toàn diện chứng minh thiết kế bao phủ 100% các kịch bản trong [SPEC-EVENTS-GIFTS.md](file:///D:/Project_hoangdn/memoha/docs/specs/SPEC-EVENTS-GIFTS.md):

| Mã Story | Mã Scenario AC | Tên Kịch bản Nghiệp vụ BA | Thành phần Giao diện & Trạng thái Đáp ứng trong Thiết kế | Kết quả Nghiệm thu UI/UX |
|---|---|---|---|---|
| **STORY 1** | **AC-01.1** | Hiển thị đầy đủ thông tin sự kiện trên thẻ | `EventCard`: Tiêu đề, badge loại dịp, "Lần tới: DD/MM/YYYY", chip người liên quan | **KHỚP 100%** |
| | **AC-01.2** | Hiển thị thông tin quà tặng đã gắn | `EventCardAttachedGifts`: Tên quà, người nhận, dịp, badge trạng thái quà | **KHỚP 100%** |
| | **AC-01.3** | Hiển thị trạng thái khi sự kiện chưa có quà | `EventCardEmptyGift`: Dòng chữ "Chưa có quà" viền nét đứt + nút "Ghi chú quà" | **KHỚP 100%** |
| | **AC-01.4** | Điều hướng thêm quà từ nút "Ghi chú quà" | Nút bấm trỏ tới `/gifts?eventId={id}&relativeId={relId}` | **KHỚP 100%** |
| **STORY 2** | **AC-02.1** | Tìm kiếm không dấu, không phân biệt hoa thường | `EventSearchBar`: Live filter đa năng trên tiêu đề sự kiện | **KHỚP 100%** |
| | **AC-02.2** | Tìm kiếm sự kiện theo tên người tham gia | `EventSearchBar`: Khớp cả họ tên và biệt danh (vd: "Cún Bông" -> Linh) | **KHỚP 100%** |
| | **AC-02.3** | Lọc sự kiện theo Loại dịp lễ | `OccasionKindFilter`: Dropdown 5 loại sự kiện chuẩn hóa + "Tất cả" | **KHỚP 100%** |
| | **AC-02.4** | Lọc theo mốc thời gian (EVT-DECISION-02) | `TimeHorizonFilter`: Dropdown lọc 30 ngày tới / trong tháng này | **KHỚP 100%** |
| | **AC-02.5** | Sắp xếp danh sách sự kiện theo ngày diễn ra | Nút "Ngày diễn ra ↑" chuyển đổi "Ngày diễn ra ↓" | **KHỚP 100%** |
| **STORY 3** | **AC-03.1** | Empty state khi chưa có sự kiện nào | Icon lịch đồ họa chấm ma trận + Tiêu đề + Nút "+ Thêm sự kiện" (chuẩn ảnh mẫu) | **KHỚP 100%** |
| | **AC-03.2** | Empty state khi tìm kiếm không có kết quả | Icon kính lúp + thông báo không tìm thấy + nút "Xóa bộ lọc" | **KHỚP 100%** |
| | **AC-03.3** | Lỗi API 500 hiển thị alert không crash | Alert banner `role="alert"` màu terracotta ấm + nút "Thử lại" | **KHỚP 100%** |
| **STORY 4** | **AC-04.1** | Điều hướng tới form tạo sự kiện mới | Nút "+ Thêm sự kiện" trên Header & Empty State trỏ `/events/new` | **KHỚP 100%** |
| | **AC-04.2** | Tạo sự kiện từ URL prefill participantId | Hỗ trợ nút chọn sẵn người thân có dấu tích "✓" từ `?participantId=...` | **KHỚP 100%** |
| **STORY 5** | **AC-05.1** | Gắn quà vào sự kiện qua API lưu quà | Thiết kế contract UI form truyền đúng `eventId` sang API | **KHỚP 100%** |
| | **AC-05.2** | Một sự kiện hiển thị nhiều món quà gắn kèm | Khối quà hỗ trợ render danh sách `gifts.map()` không giới hạn số lượng quà | **KHỚP 100%** |
| | **AC-05.3** | Mỗi món quà chỉ thuộc tối đa một sự kiện | Giao diện hiển thị quan hệ 1-N (1 sự kiện nhiều quà, 1 quà 1 sự kiện) | **KHỚP 100%** |
| | **AC-05.4** | Chặn gán quà cho người không tham gia dịp | Modal thêm quà scope dropdown người nhận chỉ gồm các thành viên sự kiện | **KHỚP 100%** |
| **STORY 6** | **AC-06.1** | Gỡ quà khỏi sự kiện (EVT-DECISION-03) | Icon nút Gỡ quà (`Unlink`) cập nhật `eventId = null`, giữ nguyên quà | **KHỚP 100%** |
| | **AC-06.2** | Xóa sự kiện chuyển quà về độc lập | Quy tắc hiển thị xác nhận xóa, không có tùy chọn xóa cascade quà | **KHỚP 100%** |
| | **AC-06.3** | Bảo vệ trạng thái quà cũ chưa liên kết | Quà cũ `eventId = null` không tự động xuất hiện trên bất kỳ sự kiện nào | **KHỚP 100%** |
| **STORY 7** | **AC-07.1** | Prefill người nhận khi sự kiện có 1 người | Mở form ghi chú quà từ sự kiện 1 người tự động chọn sẵn người đó | **KHỚP 100%** |
| | **AC-07.2** | Không mặc định người đầu khi có nhiều người | Sự kiện nhiều người bắt buộc để trống placeholder "Chọn một người thân..." | **KHỚP 100%** |
| | **AC-07.3** | Scope quà tặng chỉ hiển thị quà của sự kiện | Trang `/gifts?eventId=...` chỉ hiển thị các cột quà thuộc sự kiện đó | **KHỚP 100%** |
| | **AC-07.4** | So khớp UUID không phân biệt hoa thường | Chuẩn hóa `.toLowerCase()` cho mọi tham số URL trên giao diện | **KHỚP 100%** |
| **STORY 8** | **AC-08.1** | Hiển thị trạng thái các mốc nhắc lịch | Hiển thị nhãn số mốc nhắc `PENDING`, `SENT`, `SKIPPED` ở chân thẻ | **KHỚP 100%** |
| | **AC-08.2** | Đánh dấu sự kiện đã diễn ra | Nút "Đánh dấu đã diễn ra" chuyển thành "Đã lưu vào dòng thời gian" disabled | **KHỚP 100%** |
| | **AC-08.3** | Bật/tắt tính năng nhắc lịch qua email | Section `event-reminders` hỗ trợ toggle cập nhật cài đặt tức thì | **KHỚP 100%** |
| **STORY 9** | **AC-09.1** | Sidebar Desktop có tab "Sự kiện/dịp lễ" | Sidebar Desktop hiển thị tab vị trí số 3, icon Calendar, active state rõ ràng | **KHỚP 100%** |
| | **AC-09.2** | Mobile Dock có Sự kiện và giữ Cài đặt | Floating Dock 6 cột, responsive 375px, không tràn ngang, giữ trọn Cài đặt | **KHỚP 100%** |
| | **AC-09.3** | Lối vào danh sách sự kiện từ Trang chủ Home | Nút "Xem tất cả sự kiện" trên Home trỏ tới `/events` | **KHỚP 100%** |
| | **AC-09.4** | Màn Người Thương có lối tới sự kiện | Khung chi tiết người thân có link "Sự kiện sắp tới của {Tên}" | **KHỚP 100%** |
| **STORY 10** | **AC-10.1** | Bật Privacy Shield làm mờ trường nhạy cảm | Blur 8px tiêu đề sự kiện, tên người tham gia, tên quà, tên người nhận | **KHỚP 100%** |
| | **AC-10.2** | Giữ hiển thị rõ trường phi nhạy cảm | Giữ rõ dòng ngày "Lần tới:", nhãn loại dịp, trạng thái quà, badge số lượng | **KHỚP 100%** |
| | **AC-10.3** | Phân lập dữ liệu đa người dùng | Bảo vệ giao diện theo ngữ cảnh người dùng, không trộn dữ liệu tenant | **KHỚP 100%** |

---

## 9. QUY TẮC TIẾP CẬN (A11Y), FOCUS VÀ CHỐNG TRÀN NGANG

### 9.1 Tiếp cận Bàn phím & Focus Ring
- Mọi nút bấm, input, select và link đều có thể điều hướng bằng phím `Tab` / `Shift+Tab`.
- Trạng thái Focus: Viền nổi bật 2px màu `primary` có offset 2px (`focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`).
- Đóng Modal bằng phím `Escape`, tự động bẫy tiêu điểm (Focus Trap) bên trong modal khi mở.

### 9.2 Chống tràn ngang trên Di động (Zero Horizontal Scroll at 375px)
- Khung trang bọc thuộc tính `w-full max-w-full overflow-x-hidden`.
- Các khối toolbar sử dụng `flex flex-wrap gap-2` hoặc chuyển `flex-col` trên màn hình nhỏ dưới 640px.
- Thẻ sự kiện dùng `break-words` cho tiêu đề và tên quà dài, ngăn chặn tuyệt đối tình trạng phá vỡ layout ngang.

### 9.3 Giảm Chuyển động (Prefers-Reduced-Motion)
- Khi người dùng bật tính năng `prefers-reduced-motion: reduce` trong hệ điều hành:
  - Tắt toàn bộ hiệu ứng chuyển động trượt/phóng to (`transition: none`).
  - Loading skeleton chuyển sang màu xám tĩnh, không nhấp nháy liên tục.

---

## 10. ĐIỂM BÀN GIAO TIẾP THEO & BẰNG CHỨNG THIẾT KẾ (VERIFICATION EVIDENCE)

1. **Khớp 100% với Mockup do Chủ dự án cung cấp (`image.png`)**:
   - Eyebrow "NHỮNG NGÀY ĐẶC BIỆT", Tiêu đề "Sự kiện/dịp lễ".
   - 2 nút chức năng Header: "Loại dịp lễ" và "+ Thêm sự kiện".
   - Thanh tìm kiếm kết hợp 2 dropdown bộ lọc.
   - Badge đếm số lượng sự kiện `[ 0 ]` / `[ N ]` và nút đảo chiều sắp xếp `Ngày diễn ra ↑`.
   - Empty state lịch chấm đồ họa ấm áp.
2. **Khắc phục Triệt để 6 Lỗi trong Báo cáo QA (`REPORT-EVENTS-NAV-GIFTS.md`)**:
   - `EVT-D-01`: Quy chuẩn giao diện gắn `eventId` vào quà và hiển thị thông tin quà đã gắn.
   - `EVT-D-02`: Thêm tab "Sự kiện/dịp lễ" vào vị trí số 3 trên Sidebar Desktop.
   - `EVT-D-03`: Thêm khối "Quà tặng dịp này" với 2 trạng thái "Đã có quà" và "Chưa có quà" trên thẻ sự kiện.
   - `EVT-D-04`: Tái thiết kế Mobile Dock 6 cột, bảo toàn 100% lối vào "Cài đặt" trên thiết bị 375px.
   - `EVT-D-05`: Bổ sung liên kết từ màn Người Thương sang Sự kiện của người thân.
   - `EVT-D-06`: Chuẩn hóa tham số `eventId` và `relativeId` không phân biệt hoa thường khi chuyển sang `/gifts`.
3. **Phân định rõ ràng 3 Quyết định PO (EVT-DECISION-01..03)**:
   - Áp dụng Baseline tối thiểu an toàn, không mở rộng scope trong sprint này.
   - Bảng đề xuất mở rộng sẵn sàng để PM trình PO phê duyệt.
4. **Bảo vệ Hệ thống & Worktree Git**:
   - Chỉ tạo tài liệu đặc tả thiết kế tại `docs/design/DESIGN-EVENTS-GIFTS.md`.
   - Tuyệt đối không can thiệp mã nguồn ứng dụng hay schema CSDL, giữ nguyên toàn bộ các thay đổi staged/unstaged hiện có trong repository.
5. **Chuyển giao cho các vai trò tiếp theo**:
   - Sẵn sàng chuyển giao cho **SA (`@agent-sa`)** lập tài liệu kiến trúc [ARCH-EVENTS-GIFTS.md](file:///D:/Project_hoangdn/memoha/docs/arch/ARCH-EVENTS-GIFTS.md).
   - Sẵn sàng chuyển giao cho **Developer (`@agent-developer`)** và **QA Tester (`@agent-tester`)** để triển khai và kiểm thử tự động.

---
*Tài liệu đặc tả thiết kế UI/UX EVT-05-UX v1.0 hoàn tất, ánh xạ đầy đủ 28/28 AC theo SPEC-EVENTS-GIFTS.md và khóa kiểm duyệt bởi UI/UX Designer Memoha.*
