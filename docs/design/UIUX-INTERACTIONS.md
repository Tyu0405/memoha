# ĐẶC TẢ THIẾT KẾ UI/UX: MODULE TƯƠNG TÁC (INTERACTIONS)
## Experience-First Personal CRM · Wireframe Spec & Motion Guidelines

- **Mã tài liệu**: `UIUX-INTERACTIONS.md`
- **Mã nhiệm vụ (Linear / Sprint)**: `INT-01-UX` (Hệ thống Personal CRM Memoha)
- **Tài liệu căn cứ nghiệp vụ**: [`SPEC-INTERACTIONS.md`](file:///D:/Project_hoangdn/memoha/docs/specs/SPEC-INTERACTIONS.md) (BA Spec v1.0, 8 User Stories, 36 Acceptance Criteria)
- **Mục tiêu cốt lõi**:
  1. Chuyển hóa toàn bộ 36 ACs nghiệp vụ thành luồng màn hình (`user flow`), cấu trúc bố cục (`wireframe spec`), và ma trận trạng thái giao diện (`empty`, `loading`, `error`, `success`).
  2. Định nghĩa hệ thống Design Tokens Memoha Warm-Minimalist, Tailwind CSS classes, bộ biểu tượng (Lucide) và quy tắc chuyển động (`motion specs`).
  3. Hiện thực hóa trải nghiệm chuyển đổi mượt mà không giật cục (Zero CLS) khi chuyển qua lại giữa 2 chế độ "Gắn với Sự kiện" và "Tương tác tự do".
  4. Chuẩn hóa cơ chế bảo vệ an toàn dữ liệu (Safe Delete Guard) khi quản lý danh mục kiểu tương tác.
- **Tiêu chuẩn kiểm chứng**: Bàn giao đầy đủ cho Dev (`FE/BE`), Solution Architect (`SA`), và QA kiểm thử.

---

## 1. TỔNG QUAN & TRIẾT LÝ TRẢI NGHIỆM NGƯỜI DÙNG (EXPERIENCE FIRST)

### 1.1 Triết Lý Thiết Kế: "Ghi Nhận Khoảnh Khắc, Nuôi Dưỡng Mối Quan Hệ Thường Nhật"
Trong hệ sinh thái Memoha:
- **Người Thương (`/relationships`)** lưu giữ chân dung, sở thích, những điều kiêng kỵ của người thân.
- **Sự Kiện (`/events`)** nhắc nhở những cột mốc và dịp lễ trọng đại hàng năm.
- **Tương Tác (`/interactions`)** chính là mạch đập đời thường ấm áp: một cuộc gọi hỏi thăm lúc tan tầm, một ly cà phê trò chuyện ngẫu hứng, hay bữa cơm ấm cúng cuối tuần cùng gia đình.

Thiết kế module Tương tác quán triệt 4 trụ cột UX:
1. **Thao tác tức thì, tối giản bước chạm (Zero Friction)**:
   - Nút `+ Thêm tương tác` luôn hiện diện ở vị trí đắc địa trên thanh tiêu đề và Sidebar.
   - Thời gian tương tác mặc định tự điền thời điểm hiện tại (`now`), hỗ trợ ghi nhận chỉ trong 15–30 giây.
2. **Hỗ trợ tương tác đa người thân (Multi-relative Tagging)**:
   - Một buổi ăn tối gia đình hay buổi dạo phố có thể gắn đồng thời nhiều người thân (`Ba`, `Mẹ`, `Em gái`) qua dạng Chip Tags trực quan, tự động đồng bộ sang hồ sơ từng người mà không phải tạo nhiều bản ghi trùng lặp.
3. **Chuyển động mượt mà, không giật khung (Seamless Motion & Zero CLS)**:
   - Form thêm mới hỗ trợ 2 ngữ cảnh: *Gắn với sự kiện* và *Tương tác tự do*. Khung chứa tự động co giãn chiều cao theo đường cong gia tốc tự nhiên (`transition-[height] 300ms ease-in-out`), nội dung tab mới fade-in êm ái, loại bỏ hoàn toàn hiện tượng giật cục (Zero Cumulative Layout Shift).
4. **An toàn dữ liệu tuyệt đối (Defensive UX)**:
   - Khóa nút xóa kiểu tương tác nếu đang có bản ghi sử dụng; hỗ trợ xác nhận 2 bước; cảnh báo nhẹ nhàng khi người được chọn có điều kiêng kỵ (`Taboo Warning`).

---

## 2. DESIGN TOKENS & HỆ THỐNG GIAO DIỆN MEMOHA (WARM MINIMALIST)

### 2.1 Bảng Màu Cảm Xúc (Emotional Palette)
Kế thừa trọn vẹn Design Tokens từ `globals.css` và các module đã chuẩn hóa (`DESIGN-EVENTS-UX-TYPES.md`, `DESIGN-GIFT-CATALOG-ADMIN.md`):

| Token UI | Mã Màu Hex / HSL | Tailwind Class | Ứng Dụng Trong Module Tương Tác |
|---|---|---|---|
| **Canvas Background** | `#FAFAF7` (`stone-50/warm`) | `bg-[#FAFAF7]` | Màu nền toàn trang dịu mắt, ấm áp như trang giấy thủ công. |
| **Card Surface** | `#FFFFFF` | `bg-white` | Bề mặt thẻ tương tác, Drawer, Modal, Input fields. |
| **Border Neutral** | `#E7E5E4` (`stone-200`) | `border-stone-200` | Đường phân chia, viền card, viền input mặc định. |
| **Border Subtle** | `#F5F5F4` (`stone-100`) | `border-stone-100` | Đường phân cách nội bộ trong card, hairline dividers. |
| **Primary Accent** | `#C25E3E` (`terracotta`) | `bg-[#C25E3E] text-white` | Nút CTA Primary `+ Thêm tương tác`, active tabs, focus ring. |
| **Primary Hover** | `#A84E32` | `hover:bg-[#A84E32]` | Trạng thái hover của nút Primary. |
| **Warm Accent Light**| `#FDF2EE` (`terracotta-50`)| `bg-[#FDF2EE] text-[#C25E3E]` | Badge kiểu tương tác, active highlight sidebar item. |
| **Text Primary** | `#1C1917` (`stone-900`) | `text-stone-900` | Tiêu đề trang, tên người thân, ghi chú tương tác. |
| **Text Secondary** | `#78716C` (`stone-500`) | `text-stone-500` | Thời gian, nhãn phụ, placeholder, metadata. |
| **Emerald Success** | `#059669` (`emerald-600`)| `text-emerald-700 bg-emerald-50` | Badge sự kiện liên kết, thông báo Toast thành công. |
| **Amber Warning** | `#D97706` (`amber-600`)| `text-amber-800 bg-amber-50 border-amber-200` | Cảnh báo kiêng kỵ (`Taboo Warning`), cảnh báo xóa kiểu tương tác. |
| **Rose Destructive** | `#E11D48` (`rose-600`)| `text-rose-600 bg-rose-50 hover:bg-rose-100` | Nút xóa tương tác, thông báo lỗi xác thực form. |

### 2.2 Typography Scale & Khoảng Trắng (Spacing)
- **Page Title**: `text-2xl md:text-3xl font-serif font-bold text-stone-900 tracking-tight`
- **Section Heading**: `text-lg font-semibold text-stone-900`
- **Card Body Text**: `text-sm text-stone-700 leading-relaxed`
- **Metadata / Timestamps**: `text-xs text-stone-500 font-medium`
- **Badge / Chip Text**: `text-xs font-semibold px-2.5 py-1 rounded-full`
- **Button CTA**: `h-10 px-4 rounded-xl text-sm font-medium shadow-sm transition-all`

### 2.3 Micro-interactions & Quy Chuẩn Chuyển Động (Motion Specs)
- **Card Hover Elevation**:
  - `transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1)`
  - Class: `hover:-translate-y-0.5 hover:shadow-md hover:border-stone-300`
- **Slide-over Drawer Transition**:
  - `transition-transform duration-300 cubic-bezier(0.32, 0.72, 0, 1)`
  - Desktop: Slide từ cạnh phải (`translate-x-0`).
  - Mobile: Slide từ dưới lên (Bottom Sheet `translate-y-0`).
- **Smooth Height Transition (Tabs Co Giãn Chiều Cao)**:
  - Container Class: `transition-[height] duration-300 cubic-bezier(0.4, 0, 0.2, 1) overflow-hidden`
  - Tab Content: `animate-in fade-in-50 slide-in-from-top-1 duration-200`
  - **Zero CLS**: Chiều cao form tính toán nội suy động qua `ResizeObserver` hoặc `framer-motion` `<motion.div layout animate={{ height: "auto" }}>`.

---

## 3. CẤU TRÚC ĐIỀU HƯỚNG & VỊ TRÍ SIDEBAR (APP SHELL NAVIGATION)

### 3.1 Vị Trí Trên Sidebar Desktop (`src/components/app-shell.tsx`)
Tab **Tương tác** được bố trí ở vị trí trang trọng: ngay dưới **Dashboard** (`/home`) và ngay trên **Người Thương** (`/relationships`), tạo nên luồng tư duy tự nhiên từ tổng quan -> hoạt động giao tiếp thường nhật -> hồ sơ đối tượng.

```
+-------------------------------------------------------------+
|  [Logo Memoha] Khu Vườn Kỷ Niệm                            |
|-------------------------------------------------------------|
|  MENU CHÍNH                                                 |
|  [Sprout]         Dashboard           /home                 |
|  [MessageSquare]  Tương tác           /interactions  <-- MỚI|
|  [Users]          Người Thương        /relationships        |
|  [CalendarDays]   Sự kiện             /events               |
|  [Gift]           Quà Tặng            /gifts                |
|  [Clock]          Ký Ức               /timeline             |
|                                                             |
|  HỆ THỐNG                                                   |
|  [Settings]       Cài đặt             /settings             |
+-------------------------------------------------------------+
```

#### Quy Tắc Trạng Thái Tab:
- **Active State (`pathname === '/interactions'` hoặc bắt đầu bằng `/interactions/`)**:
  - Background: `bg-[#FDF2EE]` (terracotta-50).
  - Text & Icon: `text-[#C25E3E] font-semibold`.
  - Border Left: `border-l-4 border-[#C25E3E] pl-3` (tạo vạch nhấn thanh lịch).
- **Default State**:
  - `text-stone-600 hover:text-stone-900 hover:bg-stone-100/80 transition-colors`.
- **Keyboard Navigation**:
  - Hỗ trợ phím `Tab` duyệt menu, phím `Enter` kích hoạt điều hướng.

### 3.2 Đáp Ứng Trên Mobile (Bottom Navigation & Slide-out Menu)
- **Màn hình hẹp (< 768px)**:
  - Menu thanh dưới (Bottom Navigation Bar) hiển thị 5 vị trí cốt lõi:
    1. Trang chủ (`/home`)
    2. **Tương tác** (`/interactions` - Icon `MessageSquare`) **[MỚI]**
    3. Người thân (`/relationships`)
    4. Sự kiện (`/events`)
    5. Menu mở rộng (`...`) chứa Quà tặng, Ký ức, Cài đặt.
  - Touch target đạt chuẩn công thái học di động: tối thiểu $48 \times 48\text{px}$.

---

## 4. ĐẶC TẢ MÀN HÌNH CHÍNH `/interactions`

### 4.1 Bố Cục Tổng Thể Wireframe Màn Hình Chính Desktop

```
+----------------------------------------------------------------------------------------------------------------------+
| [Logo] Memoha                                                                             [Thông báo] [Avatar User]  |
|----------------------------------------------------------------------------------------------------------------------|
| [Sidebar]          TƯƠNG TÁC THƯỜNG NHẬT                                                                             |
| [Sprout] Trang chủ Tương tác  [Sliders]                                                         [ + Thêm tương tác ] |
| [MsgSq] Tương tác  Nhật ký ghi lại những khoảnh khắc kết nối và trò chuyện cùng người thương.                        |
| [Users] Người thân---------------------------------------------------------------------------------------------------|
| [Cal]   Sự kiện    +-----------------------------------------------------------------------------------------------+ |
|                    | [🔍 Tìm kiếm theo tên người thân hoặc nội dung ghi chú...]                                     | |
|                    |-----------------------------------------------------------------------------------------------| |
|                    | [👤 Người thân: Tất cả ▼]  [🏷️ Kiểu: Tất cả ▼]  [📌 Ngữ cảnh: Tất cả ▼]  [📅 Thời gian: Tháng này ▼] |
|                    |                                                            [Hiển thị: (●) Dòng tgian  (○) Lưới] |
|                    +-----------------------------------------------------------------------------------------------+ |
|                                                                                                                      |
|                    HÔM NAY (03/11/2026)                                                                              |
|                    o---- [Card: Bữa tối ấm cúng cùng Ba, Mẹ]                                                         |
|                    |     [Avatar Ba] [Avatar Mẹ] Ba, Mẹ                                         19:30 · Hôm nay      |
|                    |     [🍽️ Ăn uống]  [🎂 Sinh nhật Ba 2026]                                               [ ⋮ ]    |
|                    |     Cả nhà cùng ăn tối tại quán chay Sen Vàng. Ba rất vui khi nhận được quà trà sen...          |
|                    |                                                                                                 |
|                    o---- [Card: Gọi điện hỏi thăm]                                                                   |
|                    |     [Avatar Vợ] Vợ yêu                                                     11:15 · Hôm nay      |
|                    |     [📞 Gọi điện]                                                                      [ ⋮ ]    |
|                    |     Hỏi thăm vợ ăn trưa chưa, nhắc vợ chiều nay trời trở gió nhớ mang áo ấm...                  |
|                    |                                                                                                 |
|                    TUẦN NÀY                                                                                          |
|                    o---- [Card: Cà phê sáng tâm tình]                                                                |
|                    |     [Avatar Bạn] Minh Tuấn                                                 08:30 · 01/11/2026   |
|                    |     [☕ Cà phê]                                                                        [ ⋮ ]    |
|                    |     Gặp Tuấn tại The Workshop cafe. Bàn về chuyến đi dã ngoại sắp tới...                        |
|                                                                                                                      |
|                    +-----------------------------------------------------------------------------------------------+ |
|                    | Hiển thị 1–3 trên tổng số 18 tương tác           [ Trang trước (disabled) ]  [ 1 ] [ 2 ] [ Trang sau ]|
|                    +-----------------------------------------------------------------------------------------------+ |
+----------------------------------------------------------------------------------------------------------------------+
```

### 4.2 Chi Tiết Thanh Tiêu Đề & Công Cụ (Header & Toolbar)

1. **Cụm Tiêu Đề & Nút Quản Lý Kiểu Tương Tác**:
   - Tiêu đề h1: `Tương tác` (`text-2xl font-serif font-bold text-stone-900`).
   - Nút icon Cài đặt/Thanh trượt (`Sliders`):
     - Vị trí: Đặt ngay cạnh chữ "Tương tác", cách 8px.
     - Class: `inline-flex items-center justify-center h-8 w-8 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100 transition-colors`.
     - Tooltip: *"Quản lý danh mục kiểu tương tác"*.
     - Hành vi `on-click`: Mở Modal "Quản lý kiểu tương tác".
   - Phụ đề (Subtitle): *"Nhật ký ghi lại những khoảnh khắc kết nối và trò chuyện cùng người thương."* (`text-sm text-stone-500 mt-1`).
2. **Nút CTA Chính `+ Thêm tương tác`**:
   - Vị trí: Góc trên bên phải thanh tiêu đề.
   - Class: `bg-[#C25E3E] hover:bg-[#A84E32] text-white font-medium px-4 py-2.5 rounded-xl shadow-sm inline-flex items-center gap-2 transition-all active:scale-95`.
   - Hành vi `on-click`: Mở Slide-over Drawer "Thêm tương tác mới".
3. **Thanh Tìm Kiếm & Bộ Lọc Đa Tiêu Chí**:
   - **Ô tìm kiếm (`search`)**:
     - Input text kèm icon kính lúp `Search` bên trái.
     - Placeholder: *"Tìm theo tên người thân hoặc nội dung ghi chú..."*.
     - Debounce: `300ms`, hỗ trợ tìm tiếng Việt có dấu/không dấu (NFC normalized).
   - **4 Dropdown Lọc Đa Chiều**:
     1. `Người thân`: [Tất cả, Ba, Mẹ, Vợ yêu, Bé Bo, Minh Tuấn...].
     2. `Kiểu tương tác`: [Tất cả, 📞 Gọi điện, 👥 Gặp mặt, 💬 Nhắn tin, 🍽️ Ăn uống, ☕ Cà phê, ✨ Khác...].
     3. `Ngữ cảnh`: [Tất cả, 📌 Gắn sự kiện, 🎈 Tương tác tự do].
     4. `Khoảng thời gian`: [Tháng này (Mặc định), 30 ngày qua, Năm nay, Toàn bộ thời gian].
   - **Nút Chuyển Đổi View Mode (Dòng Thời Gian vs Lưới Thẻ)**:
     - Component Segmented Control: `[ ≡ Dòng thời gian ] [ ☷ Lưới thẻ ]`.
     - Lưu ưu tiên của người dùng vào `localStorage.getItem('memoha_interaction_view_mode')`.
     - Chuyển đổi trạng thái thị giác tức thì (0ms, không reload trang).

---

### 4.3 Cấu Trúc Thẻ Tương Tác (Interaction Card Component)

Mỗi thẻ tương tác là một đơn vị thông tin hoàn chỉnh, ấm áp và có tính tương tác cao:

```
+---------------------------------------------------------------------------------------------------+
|  [Avatar Ba] [Avatar Mẹ] (+1)   Ba, Mẹ và Em gái                     🕒 19:30 · Hôm nay (03/11)  |
|                                                                                                   |
|  [ 🍽️ Ăn uống ]    [ 🎂 Sinh nhật Ba 2026 ↗ ]                                            [ ⋮ ]   |
|                                                                                                   |
|  Cả nhà cùng ăn tối tại quán chay Sen Vàng. Ba rất vui khi nhận được quà trà sen và album ảnh... |
|  Mẹ dặn dò hai anh em giữ gìn sức khỏe, tháng sau lại tụ họp đông đủ.                            |
+---------------------------------------------------------------------------------------------------+
```

#### Các thành phần chi tiết của Card:
1. **Header Thẻ (Avatar & Tên Người Thân)**:
   - **Avatar Group**:
     - Nếu 1 người: Hiển thị avatar tròn `h-9 w-9 rounded-full border-2 border-white shadow-xs`.
     - Nếu $\ge 2$ người: Cụm avatar xếp lớp chồng đè (`-space-x-2.5 flex items-center`), tối đa 3 avatar hiển thị, nếu $>3$ người hiển thị badge `+N`.
   - **Tên người thân**: `font-medium text-stone-900 hover:text-[#C25E3E] transition-colors cursor-pointer`. Click vào tên điều hướng nhanh tới trang hồ sơ `/relationships/[id]`.
   - **Thời gian tương tác**: `text-xs text-stone-500 font-medium`. Hiển thị giờ + ngày tương đối thân thiện (*"19:30 · Hôm nay"*, *"08:15 · Hôm qua"*, *"28/10/2026"*).
2. **Badges Phân Loại & Liên Kết Sự Kiện**:
   - **Badge Kiểu tương tác**:
     - Nền ấm dịu: `bg-[#FDF2EE] text-[#C25E3E] border border-[#FADCD1] rounded-full px-2.5 py-0.5 text-xs font-semibold inline-flex items-center gap-1.5`.
     - Chứa icon đặc trưng (📞, 👥, 💬, 🍽️, ☕).
   - **Badge Liên kết Sự kiện (nếu có `eventId`)**:
     - Nền xanh lá dịu mắt: `bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full px-2.5 py-0.5 text-xs font-medium inline-flex items-center gap-1 hover:bg-emerald-100 transition-colors cursor-pointer`.
     - Icon lịch `CalendarDays` + Tên sự kiện + icon mũi tên nhỏ `↗`. Click vào mở drawer chi tiết sự kiện.
   - **Menu Tác vụ Kebab (`⋮`)**:
     - Vị trí: Góc trên bên phải thẻ.
     - Dropdown menu gồm: *Xem chi tiết* (mở Drawer), *Chỉnh sửa* (mở form edit), *Xóa tương tác* (mở modal xác nhận).
3. **Nội Dung Ghi Chú (Note Snippet)**:
   - Áp dụng class `text-stone-700 text-sm leading-relaxed line-clamp-3`.
   - Font chữ rõ ràng, độ tương phản màu chuẩn WCAG AAA.
4. **Hiệu Ứng Vi Tương Tác (Micro-interactions)**:
   - `hover:border-stone-300 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 ease-out`.

---

### 4.4 Quy Chuẩn Phân Trang 10 Tương Tác/Trang (Pagination Spec)
Kế thừa tiêu chuẩn từ `DESIGN-GIFT-CATALOG-ADMIN.md` và `SPEC-INTERACTIONS.md` (AC-07.3, AC-07.4):
- Kích thước trang cố định: `pageSize = 10`.
- Bộ đếm: `Hiển thị {start}–{end} trên tổng số {total} tương tác` (ví dụ: `Hiển thị 1–10 trên 18 tương tác`).
- Bộ điều khiển: Nút `← Trước` (`Previous`), số trang `[1] [2] ...`, và nút `Sau →` (`Next`).
- **Trạng thái biên**:
  - Khi ở Trang 1: Nút `← Trước` bị vô hiệu hóa (`disabled`, `opacity-50`, `cursor-not-allowed`).
  - Khi ở Trang cuối: Nút `Sau →` bị vô hiệu hóa tương tự.
- **Bảo toàn bộ lọc & URL sync**:
  - URL query params đồng bộ: `/interactions?page=2&relativeId=...&typeId=...&search=...`.
  - Khi người dùng thay đổi bất kỳ ô lọc hoặc gõ từ khóa mới: Hệ thống tự động reset về `page=1`.
  - Khi chuyển trang (Trang 1 -> Trang 2): Toàn bộ tiêu chí tìm kiếm và bộ lọc được giữ nguyên 100%.

---

## 5. ĐẶC TẢ SLIDE-OVER DRAWER 'THÊM / CHỈNH SỬA TƯƠNG TÁC'

Form thêm mới / chỉnh sửa tương tác được đặt trong **Right Slide-over Drawer** (rộng 512px trên Desktop, 100% Bottom Sheet trên Mobile), phủ mờ nền `backdrop-blur-sm bg-black/30`.

```
+-----------------------------------------------------------+
|  Thêm tương tác mới                                [ ✕ ]  |
|  Ghi lại khoảnh khắc kết nối cùng người thân              |
|-----------------------------------------------------------|
|  THỜI ĐIỂM TƯƠNG TÁC *                                    |
|  [ 📅 03/11/2026   🕒 19:30                             ]  |
|  (Mặc định hiện tại, có thể chọn lùi ngày trong quá khứ)  |
|                                                           |
|  NGƯỜI LIÊN QUAN * (Chọn 1 hoặc nhiều người)              |
|  +-----------------------------------------------------+  |
|  | [Avatar] Ba (x)   [Avatar] Mẹ (x)                   |  |
|  | [🔍 Nhập tên hoặc biệt danh người thân...          ]|  |
|  +-----------------------------------------------------+  |
|  ⚠️ Chú ý: Ba có kiêng kỵ "Huyết áp cao, kiêng rượu bia"  |
|                                                           |
|  NGỮ CẢNH TƯƠNG TÁC                                       |
|  +---------------------------+-------------------------+  |
|  | [📅 Gắn với Sự kiện/Dịp lễ]|   [✨ Tương tác tự do]   |  |
|  +---------------------------+-------------------------+  |
|                                                           |
|  === NỘI DUNG CO GIÃN THEO TAB ĐƯỢC CHỌN (ANIMATED) ===   |
|                                                           |
|  (Nếu chọn TAB 1: Gắn với Sự kiện)                        |
|  CHỌN SỰ KIỆN LIÊN QUAN *                                 |
|  [ 🎂 Sinh nhật Ba 2026 (03/11/2026)                  ▼ ]  |
|  💡 Gợi ý kiểu: [ 🍽️ Ăn uống / Tiệc mừng             ▼ ]  |
|                                                           |
|  (Nếu chọn TAB 2: Tương tác tự do)                        |
|  KIỂU TƯƠNG TÁC *                                         |
|  [ 📞 Gọi điện hỏi thăm                               ▼ ]  |
|                                                           |
|  NỘI DUNG GHI CHÚ *                                       |
|  +-----------------------------------------------------+  |
|  | Cả nhà cùng ăn tối tại quán chay Sen Vàng...        |  |
|  |                                                     |  |
|  |                                          45/2000 ký tự |
|  +-----------------------------------------------------+  |
|-----------------------------------------------------------|
|  [ Hủy bỏ ]                           [ Lưu tương tác ]   |
+-----------------------------------------------------------+
```

### 5.1 Trường Nhập Liệu Chung

#### 1. Thời Điểm Tương Tác (`occurredAtUtc`):
- Date & Time Picker trực quan. Mặc định: Giờ & ngày hiện tại của thiết bị người dùng.
- **Quy tắc kiểm tra**:
  - Hợp lệ: Thời gian trong quá khứ hoặc hiện tại.
  - Chặn tương lai: `occurredAtUtc <= now + 1 minute` (cho phép dung sai lệch đồng hồ client nhỏ).
  - Thông báo lỗi inline nếu chọn tương lai: *"Thời điểm tương tác không thể ở tương lai."*

#### 2. Người Liên Quan (`relativeIds`) — Multi-Select Chip Tags:
- Searchable Combobox hỗ trợ tìm kiếm nhanh theo tên đầy đủ (`fullName`) hoặc biệt danh (`nickname`), không phân biệt hoa thường và không dấu tiếng Việt.
- **Hiển thị Chip Tags**:
  - Mỗi người thân được chọn hiển thị thành 1 chip tag độc lập: `[ Avatar ] [ Tên người thân ] [ ✕ ]`.
  - Bấm nút `✕` trên từng chip để gỡ bỏ người đó.
- **Ràng buộc**: Bắt buộc chọn ít nhất 1 người thân (`relativeIds.length >= 1`). Nếu để trống khi submit, hiển thị lỗi đỏ: *"Vui lòng chọn ít nhất một người thân liên quan."*
- **Cảnh Báo Kiêng Kỵ (Taboo Warning Banner)**:
  - Nếu bất kỳ người thân nào trong danh sách được chọn có thẻ kiêng kỵ trong hồ sơ (`Taboo tags`, ví dụ: *Dị ứng hải sản, kiêng đồ ngọt, kiêng bia rượu*):
  - Hệ thống tự động render một banner nhẹ màu hổ phách phía dưới:
    `⚠️ Lưu ý người thương: [Tên người thân] có kiêng kỵ "[Nội dung kiêng kỵ]"`.
  - Giúp người dùng tinh tế hơn khi ghi chép hoặc chuẩn bị nội dung tương tác.

---

### 5.2 Switch / Tabs Ngữ Cảnh & Cơ Chế Co Giãn Chiều Cao Tự Động (Smooth Height Transition)

Đây là điểm nhấn trải nghiệm quan trọng bậc nhất theo chỉ đạo của PO và BA (`AC-05.2`):
- **Cụm Tabs**: Segmented Button 2 lựa chọn:
  - Tab 1: **"Gắn với Sự kiện/Dịp lễ"** (icon `CalendarDays`).
  - Tab 2: **"Tương tác tự do"** (icon `Sparkles`).
- **Cơ chế Animation co giãn chiều cao (Height Animation Spec)**:
  - Sử dụng CSS grid/height transition hoặc `framer-motion` `<AnimateHeight duration={300} ease="easeInOut">`.
  - **Thông số kỹ thuật chuyển động**:
    - Thời gian: `duration: 300ms`.
    - Đường cong gia tốc: `cubic-bezier(0.4, 0, 0.2, 1)` (chuẩn Apple fluid motion).
    - Container cha: `overflow-hidden`.
    - Nội dung con bên trong: `animate-in fade-in-50 slide-in-from-top-1 duration-200`.
  - **Kết quả nghiệm thu**: Chiều cao form thay đổi mềm mại, các trường nhập liệu bên dưới (Textarea, Footer) trượt xuống êm ái, **tuyệt đối không bị giật cục hay chớp nháy (Zero Layout Shift)**.

#### 5.2.1 Chi Tiết Nhánh 1: Gắn Với Sự Kiện/Dịp Lễ
1. **Dropdown Chọn Sự Kiện (`eventId`)**:
   - **Lọc Thông Minh (Smart Filter)**:
     - Tự động lọc danh sách sự kiện liên quan đến các người thân đã được chọn ở ô phía trên (ví dụ: đã chọn Ba -> tự động đẩy sự kiện *Sinh nhật Ba 2026* lên đầu danh sách).
     - Hiển thị rõ tên sự kiện, ngày diễn ra và badge phân loại dịp lễ.
2. **Tự Động Gợi Ý Kiểu Tương Tác**:
   - Khi chọn một sự kiện, hệ thống tự động điền kiểu tương tác tương ứng (ví dụ: sự kiện Sinh nhật -> gợi ý `Ăn uống` hoặc `Gặp mặt`), người dùng vẫn có thể thay đổi thủ công nếu muốn.
3. **Ghi Chú Sự Kiện (`note`)**:
   - Textarea đa dòng, ghi lại diễn biến, lời chúc hoặc cảm xúc trong sự kiện (tối đa 2000 ký tự).

#### 5.2.2 Chi Tiết Nhánh 2: Tương Tác Tự Do
1. **Dropdown Chọn Kiểu Tương Tác (`typeId`)**:
   - Nạp toàn bộ danh mục kiểu tương tác của người dùng (từ Modal quản lý kiểu tương tác).
   - Hiển thị rõ icon + tên kiểu tương tác (`📞 Gọi điện`, `👥 Gặp mặt`, `💬 Nhắn tin`, `🍽️ Ăn uống`, `☕ Cà phê`...).
   - Bắt buộc chọn 1 kiểu tương tác.
2. **Ghi Chú Tương Tác (`note`)**:
   - Placeholder gợi ý ấm áp: *"Hôm nay hai người đã chia sẻ những gì? Có điều gì bạn muốn lưu ý cho lần gặp tới không?"*
   - Độ dài: Từ 2 đến 2000 ký tự.
   - Live character counter: `x/2000 ký tự` ở góc dưới bên phải.

#### 5.2.3 Sticky Footer Điều Khiển
- Cố định ở đáy Drawer: `border-t border-stone-200 bg-white p-4 flex items-center justify-end gap-3`.
- Nút Thứ cấp: `Hủy bỏ` (`bg-stone-100 hover:bg-stone-200 text-stone-700 px-4 py-2.5 rounded-xl text-sm font-medium`).
- Nút Chính: `Lưu tương tác` (`bg-[#C25E3E] hover:bg-[#A84E32] text-white px-5 py-2.5 rounded-xl text-sm font-medium shadow-sm inline-flex items-center gap-2`).
  - Khi submit: Hiển thị spinner nhỏ, disable toàn bộ form để chống duplicate click.
  - Khi lưu xong: Đóng Drawer, hiển thị Toast xanh *"Đã lưu tương tác thành công!"*, danh sách ngoài màn hình chính tự động cập nhật ngay lập tức (Optimistic UI / Query Invalidation).

---

## 6. ĐẶC TẢ MODAL 'QUẢN LÝ KIỂU TƯƠNG TÁC' (INTERACTION TYPES MANAGEMENT)

Modal được mở khi bấm vào nút icon `Sliders` cạnh tiêu đề trang `/interactions`. Cung cấp khả năng tự chủ cá nhân hóa cho từng tài khoản.

```
+-------------------------------------------------------------------+
|  Quản lý kiểu tương tác                                    [ ✕ ]  |
|  Tùy chỉnh danh mục kiểu tương tác phù hợp với thói quen của bạn  |
|-------------------------------------------------------------------|
|  DANH SÁCH KIỂU HIỆN CÓ                                           |
|                                                                   |
|  [📞]  Gọi điện                 [ 8 tương tác ]     [ ✏️ ]  [ 🔒 ] |
|  [👥]  Gặp mặt                  [ 5 tương tác ]     [ ✏️ ]  [ 🔒 ] |
|  [💬]  Nhắn tin                 [ 3 tương tác ]     [ ✏️ ]  [ 🔒 ] |
|  [🍽️]  Ăn uống                  [ 2 tương tác ]     [ ✏️ ]  [ 🔒 ] |
|  [☕]  Cà phê trò chuyện        [ 0 tương tác ]     [ ✏️ ]  [ 🗑️ ] |
|  [✨]  Khác                     [ 0 tương tác ]     [ ✏️ ]  [ 🗑️ ] |
|                                                                   |
|-------------------------------------------------------------------|
|  + THÊM KIỂU TƯƠNG TÁC MỚI                                        |
|  +-----------------------------+ +---------------+ +------------+ |
|  | Tên kiểu (ví dụ: Chạy bộ...) | | [☕ Chọn icon] | | [ + Thêm ] | |
|  +-----------------------------+ +---------------+ +------------+ |
|-------------------------------------------------------------------|
|                                                      [ Đóng ]     |
+-------------------------------------------------------------------+
```

### 6.1 Bộ 5 Kiểu Khởi Tạo Mặc Định (Starter/Seed Templates)
Khi tài khoản người dùng được tạo mới, hệ thống tự động khởi tạo sẵn 5 kiểu tương tác tiêu chuẩn:
1. `Gọi điện` (Code: `CALL`, Icon: `Phone`)
2. `Gặp mặt` (Code: `MEETING`, Icon: `Users`)
3. `Nhắn tin` (Code: `MESSAGE`, Icon: `MessageCircle`)
4. `Ăn uống` (Code: `DINING`, Icon: `Utensils`)
5. `Khác` (Code: `OTHER`, Icon: `Sparkles`)

Người dùng có toàn quyền đổi tên, thay đổi icon hoặc xóa bỏ nếu không có tương tác nào đang sử dụng.

### 6.2 Cơ Chế Bảo Vệ Xóa An Toàn (Safe Delete Guard)
Kế thừa tiêu chuẩn kiểm soát rủi ro từ `SPEC-INTERACTIONS.md` (AC-06.5, AC-06.6):
- **Trường hợp kiểu tương tác đang được sử dụng (`usedInteractionsCount > 0`)**:
  - Nút Xóa bị vô hiệu hóa (`disabled`, `opacity-40`, con trỏ `cursor-not-allowed`) và hiển thị icon khóa `Lock` hoặc thùng rác mờ.
  - Tooltip / Popover giải thích rõ ràng:
    `🔒 Không thể xóa kiểu tương tác "[Tên kiểu]" vì đang có [N] tương tác sử dụng. Vui lòng chuyển các tương tác sang kiểu khác trước khi xóa.`
  - **Triệt tiêu hoàn toàn rủi ro Orphan Records hoặc mất dữ liệu lịch sử**.
- **Trường hợp kiểu tương tác chưa có bản ghi nào sử dụng (`usedInteractionsCount === 0`)**:
  - Nút Xóa khả dụng (`text-stone-400 hover:text-rose-600 transition-colors`).
  - Khi click: Mở Modal xác nhận xóa:
    `Bạn có chắc chắn muốn xóa kiểu tương tác "[Tên kiểu]"? Thao tác này không thể hoàn tác.`
  - Xác nhận xóa: Xóa thành công, cập nhật ngay danh sách trong modal và cập nhật tức thì dropdown ở form Thêm mới.

### 6.3 Thêm Mới & Chỉnh Sửa Kiểu Tương Tác
- **Thêm mới**:
  - Ô nhập Tên kiểu: Tối đa 50 ký tự, kiểm tra không để trống, kiểm tra chống trùng tên trong cùng tài khoản (so sánh không phân biệt hoa/thường và dấu tiếng Việt NFC).
  - Bộ chọn icon (Icon Picker Popover): Danh mục 20 icon tinh tế chuẩn Lucide React (`Phone`, `Users`, `MessageCircle`, `Utensils`, `Coffee`, `Heart`, `Sparkles`, `Gift`, `Smile`, `Video`, `ShoppingBag`, `Footprints`, `Music`, `Camera`, `BookOpen`...).
  - Nút `+ Thêm`: Thêm tức thì vào danh sách với số lượng ban đầu `0 tương tác`.
- **Chỉnh sửa**:
  - Cho phép sửa trực tiếp tên hiển thị và icon. Cập nhật đồng bộ tức thì cho toàn bộ các tương tác trong hệ thống đang mang kiểu đó.

---

## 7. ĐẶC TẢ DRAWER CHI TIẾT TƯƠNG TÁC & ĐỒNG BỘ HAI CHIỀU

### 7.1 Drawer Xem Chi Tiết Tương Tác
Khi người dùng click vào một thẻ tương tác trên dòng thời gian hoặc chọn "Xem chi tiết" từ menu `⋮`, một Slide-over Drawer mở ra hiển thị toàn văn:
- Header: Tên những người tham gia (kèm avatar lớn và liên kết tới hồ sơ).
- Badge kiểu tương tác và thời điểm chính xác (`HH:mm - DD/MM/YYYY`).
- Thẻ liên kết sự kiện (nếu có): Tên sự kiện, ngày diễn ra, nút mở xem sự kiện.
- Nội dung ghi chú: Hiển thị trọn vẹn 100% văn bản, giữ nguyên các ngắt dòng và định dạng cảm xúc.
- Thời điểm tạo bản ghi (`Tạo lúc ...`).
- Cụm tác vụ chân trang: Nút `Chỉnh sửa` và nút `Xóa tương tác` (màu đỏ).

### 7.2 Modal Xác Nhận Xóa Tương Tác
- Khi bấm Xóa tương tác: Hệ thống mở AlertDialog xác nhận:
  - Tiêu đề: *"Xóa bản ghi tương tác?"*
  - Nội dung: *"Khoảnh khắc kết nối này sẽ bị xóa khỏi nhật ký tương tác và dòng thời gian của người thân. Thao tác này không thể hoàn tác."*
  - 2 nút: `Hủy` và `Xóa vĩnh viễn` (`bg-rose-600 hover:bg-rose-700 text-white`).

### 7.3 Đồng Bộ Hiển Thị Hai Chiều Sang Hồ Sơ Người Thân (`/relationships/[id]`)
- Khi một tương tác được lưu (dù gắn cho 1 người hay nhiều người):
- Toàn bộ các tương tác này tự động xuất hiện tại Tab **"Lịch sử tương tác"** trong trang chi tiết hồ sơ `/relationships/[id]` của từng người thân tham gia.
- Đảm bảo tính nhất quán dữ liệu xuyên suốt ứng dụng.

---

## 8. HỆ THỐNG TRẠNG THÁI GIAO DIỆN (UI STATES SYSTEM)

### 8.1 Trạng Thái Trống (Empty States)

#### 1. Empty State Toàn Trang (Tài khoản chưa có tương tác nào):
- Minh họa: Icon `MessageSquareHeart` nằm trong vòng tròn nền ấm dịu `bg-[#FDF2EE] text-[#C25E3E] p-4 rounded-3xl mx-auto`.
- Tiêu đề: *"Chưa có tương tác nào được ghi nhận"* (`text-lg font-serif font-semibold text-stone-900 mt-4`).
- Mô tả: *"Hãy lưu lại cuộc gọi, buổi hẹn cà phê hay khoảnh khắc trò chuyện gần nhất để bắt đầu chăm sóc mối quan hệ của bạn."* (`text-sm text-stone-500 max-w-md mx-auto mt-1`).
- CTA: `+ Thêm tương tác đầu tiên` (`bg-[#C25E3E] text-white px-5 py-2.5 rounded-xl font-medium mt-6 shadow-sm`).

#### 2. Empty State Khi Bộ Lọc / Tìm Kiếm Không Có Kết Quả:
- Minh họa: Icon `SearchX` màu xám dịu `text-stone-400`.
- Tiêu đề: *"Không tìm thấy tương tác phù hợp"* (`text-base font-medium text-stone-800`).
- Mô tả: *"Hãy thử thay đổi từ khóa tìm kiếm hoặc điều chỉnh lại các tiêu chí lọc."* (`text-sm text-stone-500`).
- CTA: Nút `Xóa bộ lọc` (`bg-stone-100 hover:bg-stone-200 text-stone-700 px-4 py-2 rounded-xl text-sm font-medium mt-4`).

---

### 8.2 Trạng Thái Tải Dữ Liệu (Loading Skeletons)
Khi đang tải dữ liệu danh sách hoặc mở Drawer, hệ thống hiển thị Skeleton loading mượt mà với hiệu ứng ánh sáng nhẹ (`animate-pulse`):
- Skeleton Timeline Node: Vòng tròn `h-8 w-8 rounded-full bg-stone-200` nối bởi đường trục `w-0.5 bg-stone-200`.
- Skeleton Interaction Card: Khối `h-32 rounded-2xl bg-stone-100 border border-stone-200 p-4 space-y-3` chứa avatar giả lập và các thanh text xám bo tròn.

---

### 8.3 Trạng Thái Lỗi & Phản Hồi Form (Error & Toast States)
- **Lỗi mạng / API Server**:
  - Banner cảnh báo màu đỏ nhẹ ở đầu trang: `⚠️ Không thể tải danh sách tương tác. [Thử lại]` kèm nút gọi lại API.
- **Lỗi xác thực Form (Inline Validation)**:
  - Thiếu người thân: Text đỏ `text-xs text-rose-600 mt-1.5` ngay dưới combobox.
  - Thiếu kiểu tương tác: Viền đỏ `border-rose-400` quanh dropdown.
  - Ghi chú trống: Text đỏ *"Nội dung ghi chú tương tác phải từ 2 đến 2000 ký tự."*
- **Toast Thành Công**:
  - Toast thông báo góc trên bên phải: `✓ Đã lưu tương tác thành công!` / `✓ Đã cập nhật kiểu tương tác!` trong thời gian 3 giây với nút đóng nhanh.

---

## 9. ĐÁP ỨNG THIẾT BỊ (RESPONSIVE) & TIÊU CHUẨN TRUY CẬP (A11Y)

### 9.1 Quy Tắc Responsive Đa Thiết Bị

| Tiêu chí | Desktop (≥ 1024px) | Tablet (768px – 1023px) | Mobile (375px – 767px) |
|---|---|---|---|
| **Layout Danh sách** | 2-3 cột (Grid) hoặc Timeline rộng | 2 cột (Grid) hoặc Timeline vừa | 1 cột duy nhất, thẻ full-width |
| **Thêm / Sửa Form** | Right Slide-over Drawer (512px) | Right Slide-over Drawer (480px) | Full-screen Bottom Sheet (100% width) |
| **Bộ Lọc Toolbar** | Hàng ngang đầy đủ 4 dropdown | 2 hàng co giãn | Nút bấm "Bộ lọc (N)" mở Bottom Sheet lọc |
| **Phân Trang** | Đầy đủ: Trước, các số trang, Sau | Rút gọn: [←] Trang X/Y [→] | Compact: [← Trước] [Trang X/Y] [Sau →] |
| **Touch Target** | Chuẩn chuột click ($\ge 32\text{px}$) | Chạm ngón tay ($\ge 44\text{px}$) | Tối thiểu $\ge 48 \times 48\text{px}$ cho mọi nút bấm |

### 9.2 Tiêu Chuẩn Tiếp Cận W3C WCAG 2.1 AA (Accessibility)
1. **Tương Phản Màu Sắc**:
   - Mọi cặp màu văn bản / nền đều đạt tỷ lệ tương phản tối thiểu $4.5:1$ (Normal text) và $3:1$ (Large text / UI controls).
2. **Keyboard Navigation & Focus Management**:
   - Phím tắt `Tab` di chuyển tuần tự qua các thẻ và nút bấm.
   - Bẫy tiêu điểm (Focus Trap) trong Drawer và Modal: Khi mở Drawer, tiêu điểm tự động chuyển vào ô đầu tiên; phím `Escape` đóng Drawer/Modal tức thì.
3. **Screen Reader ARIA**:
   - Nút icon Sliders: `aria-label="Quản lý danh mục kiểu tương tác"`.
   - Nút Kebab: `aria-label="Tùy chọn tác vụ cho tương tác này"`.
   - Tabs chuyển ngữ cảnh: `role="tablist"`, `aria-selected="true/false"`, `aria-controls="panel-event/panel-custom"`.
   - Live region cho bộ đếm ký tự: `aria-live="polite"`.

---

## 10. MA TRẬN TRUY VẾT YÊU CẦU ĐẶC TẢ (TRACEABILITY MATRIX - 36/36 ACS)

Bảng đối chiếu toàn diện giữa 36 Acceptance Criteria trong [`SPEC-INTERACTIONS.md`](file:///D:/Project_hoangdn/memoha/docs/specs/SPEC-INTERACTIONS.md) với thiết kế UI/UX tại tài liệu này:

| Mã AC | Nội Dung Nghiệp Vụ | Vị Trí Đặc Tả Trong UIUX-INTERACTIONS.md | Trạng Thái Phủ |
|:---:|---|---|:---:|
| **AC-01.1** | Sidebar: Tab 'Tương tác' dưới Dashboard và trên Người Thương | Mục 3.1 & Wireframe App Shell | Đạt 100% |
| **AC-01.2** | Định tuyến `/interactions` & Active Highlight trạng thái | Mục 3.1 & Quy tắc trạng thái Tab | Đạt 100% |
| **AC-01.3** | Đáp ứng điều hướng Mobile / Bottom Navigation | Mục 3.2 (Mobile Navigation Bar) | Đạt 100% |
| **AC-02.1** | Màn hình `/interactions` dạng Dòng thời gian (Timeline View) | Mục 4.1 & 4.2 (Timeline Spec) | Đạt 100% |
| **AC-02.2** | Màn hình `/interactions` dạng Lưới thẻ & Hover card bóng nhẹ | Mục 4.1, 4.3 (Hover elevation `translateY(-2px)`) | Đạt 100% |
| **AC-02.3** | Nút chuyển đổi View Mode & Lưu trạng thái ưu tiên | Mục 4.2 (Segmented Control & localStorage) | Đạt 100% |
| **AC-02.4** | Trạng thái rỗng (Empty State) ban đầu của màn hình | Mục 8.1 (Empty State toàn trang) | Đạt 100% |
| **AC-03.1** | Nút Primary `+ Thêm tương tác` ở góc trên bên phải | Mục 4.2 (Nút CTA chính) | Đạt 100% |
| **AC-03.2** | Chọn 1 người liên quan (Searchable Dropdown có/không dấu) | Mục 5.1 (Searchable Combobox) | Đạt 100% |
| **AC-03.3** | Hỗ trợ 1 tương tác cho NHIỀU người liên quan (Multi-select Chips) | Mục 5.1 (Chip Tags có nút `✕`) | Đạt 100% |
| **AC-03.4** | Validate bắt buộc chọn ít nhất 1 người liên quan | Mục 5.1 (Validation inline đỏ) | Đạt 100% |
| **AC-03.5** | Cảnh báo điều kiêng kỵ (Taboo warning) khi chọn người thân | Mục 5.1 (Banner hổ phách Taboo Warning) | Đạt 100% |
| **AC-04.1** | Switch/Tabs: Nhánh 1 - Gắn với Sự kiện/Dịp lễ | Mục 5.2 & 5.2.1 | Đạt 100% |
| **AC-04.2** | Dropdown load sự kiện đã có, lọc thông minh theo người đã chọn | Mục 5.2.1 (Smart Event Filtering) | Đạt 100% |
| **AC-04.3** | Chọn sự kiện & tự động gợi ý kiểu tương tác liên quan | Mục 5.2.1 (Auto-suggest Type) | Đạt 100% |
| **AC-04.4** | Lưu tương tác gắn sự kiện & đồng bộ hiển thị hai chiều | Mục 5.2.1, 4.3 (Event Badge) | Đạt 100% |
| **AC-05.1** | Switch/Tabs: Nhánh 2 - Tương tác tự do | Mục 5.2 & 5.2.2 | Đạt 100% |
| **AC-05.2** | Animation co giãn chiều cao form mượt mà giữa 2 chế độ | Mục 2.3 & 5.2 (Height Transition 300ms, Zero CLS) | Đạt 100% |
| **AC-05.3** | Dropdown chọn kiểu tương tác từ danh mục tùy chỉnh | Mục 5.2.2 (Custom Type Dropdown) | Đạt 100% |
| **AC-05.4** | Textarea ghi chú (đếm ký tự, tối đa 2000 ký tự) | Mục 5.2.2 (Live Counter `x/2000`) | Đạt 100% |
| **AC-05.5** | Validate dữ liệu & chặn gửi form khi thiếu thông tin | Mục 5.2.2 & 8.3 (Inline Errors) | Đạt 100% |
| **AC-06.1** | Nút icon Settings/Sliders cạnh tiêu đề mở modal Quản lý kiểu | Mục 4.2 & Mục 6 (Icon Sliders) | Đạt 100% |
| **AC-06.2** | Khởi tạo 5 kiểu starter templates mặc định cho người dùng | Mục 6.1 (5 Kiểu Seed Templates) | Đạt 100% |
| **AC-06.3** | User tự định nghĩa thêm mới kiểu tương tác (Tên + Icon) | Mục 6.3 (Form Thêm mới + Icon Picker) | Đạt 100% |
| **AC-06.4** | Chỉnh sửa tên và icon của kiểu tương tác | Mục 6.3 (Inline Edit & Đồng bộ) | Đạt 100% |
| **AC-06.5** | Chặn xóa kiểu tương tác nếu đang có tương tác sử dụng | Mục 6.2 (Safe Delete Guard: disabled + warning) | Đạt 100% |
| **AC-06.6** | Xóa an toàn kiểu tương tác khi chưa có tương tác sử dụng | Mục 6.2 (Safe Confirm Dialog) | Đạt 100% |
| **AC-07.1** | Tìm kiếm từ khóa theo ghi chú / tên người (Debounce 300ms) | Mục 4.2 (Live Search 300ms) | Đạt 100% |
| **AC-07.2** | Lọc đa tiêu chí: người thân, kiểu, sự kiện, khoảng thời gian | Mục 4.2 (4 Dropdown filters) | Đạt 100% |
| **AC-07.3** | Phân trang chuẩn 10 tương tác/trang & Kiểm soát biên đầu/cuối | Mục 4.4 (PageSize = 10, First/Last guard) | Đạt 100% |
| **AC-07.4** | Bảo toàn bộ lọc khi chuyển trang, reset trang khi đổi lọc | Mục 4.4 (URL query persistence & auto-reset) | Đạt 100% |
| **AC-07.5** | Empty State khi bộ lọc không có kết quả phù hợp | Mục 8.1 (Filter Empty State & nút Xóa bộ lọc) | Đạt 100% |
| **AC-08.1** | Xem chi tiết tương tác trong Drawer đầy đủ | Mục 7.1 (Detail Drawer) | Đạt 100% |
| **AC-08.2** | Chỉnh sửa tương tác hiện có | Mục 7.1 (Nút Edit & prefill data) | Đạt 100% |
| **AC-08.3** | Xóa tương tác an toàn với Modal xác nhận | Mục 7.2 (Modal xác nhận xóa đỏ) | Đạt 100% |
| **AC-08.4** | Đồng bộ hiển thị tương tác trên Hồ sơ Người thân (`/relationships/[id]`) | Mục 7.3 (Đồng bộ hai chiều) | Đạt 100% |

---

## 11. HƯỚNG DẪN BÀN GIAO & KẾ HOẠCH TRIỂN KHAI (HANDOFF SPEC)

1. **Bàn giao cho Solution Architect (`SA`)**:
   - Schema SQL cho `dbo.UserInteractionTypes` (kế thừa pattern `dbo.UserEventTypes`).
   - Mở rộng quan hệ tương tác đa người thân: Bảng cầu nối `dbo.InteractionParticipants(interaction_id, relative_id, user_id)` để đảm bảo Row-Level Security (`RLS`).
   - Endpoint API Contracts: `GET /api/interactions`, `POST /api/interactions`, `GET /api/interaction-types`, `POST/PUT/DELETE /api/interaction-types/[id]`.
2. **Bàn giao cho Frontend Developer (`DEV`)**:
   - Sử dụng Tailwind classes và tokens đã định nghĩa trong Mục 2.
   - Thư viện icon: `lucide-react` (`MessageSquare`, `Sliders`, `Plus`, `Search`, `CalendarDays`, `Phone`, `Users`, `Utensils`, `Coffee`, `Sparkles`...).
   - Animation co giãn chiều cao form: Dùng `<motion.div layout animate={{ height: "auto" }}>` của `framer-motion` hoặc wrapper CSS `transition-[height] duration-300 ease-in-out`.
3. **Bàn giao cho Quality Assurance (`QA`)**:
   - Kiểm thử 36 kịch bản tương ứng 36 AC trong Traceability Matrix.
   - Kiểm tra đặc biệt: Animation chuyển đổi tabs không giật khung, Chặn xóa kiểu tương tác khi `usedInteractionsCount > 0`, Cảnh báo kiêng kỵ khi chọn người thân.
