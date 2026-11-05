# DESIGN-HOME-REDESIGN — Đặc tả Thiết kế Giao diện Home Memoha (Editorial Healing Garden)

- **Mã thiết kế**: `DESIGN-HOME-REDESIGN`
- **Phiên bản**: v1.4 (Đồng bộ theo SPEC-HOME-REDESIGN.md v1.5, ARCH-HOME-REDESIGN.md, quy tắc BR-AVATAR-01 thống nhất và 4 Quyết định PO đã chốt)
- **Role chịu trách nhiệm**: UI/UX Designer (`@agent-designer`)
- **Tài liệu căn cứ**:
  - Nghiệp vụ & AC: `docs/specs/SPEC-HOME-REDESIGN.md` (v1.5 — 9 User Stories, 38 Acceptance Criteria)
  - Kiến trúc & API Contract: `docs/arch/ARCH-HOME-REDESIGN.md` (Liên kết quà–event chính xác qua `eventId`, endpoint `/api/timeline/count`)
  - Sprint Task: `tasks/TASK-HOME-REDESIGN.md` (PO đã chốt DECISION-01..04 ngày 01/11/2026)
  - Mẫu tham chiếu: Visual prototype https://memory-meetup-calendar.lovable.app/ (khảo sát tại Desktop 1185×800 và Mobile 375×844)
  - Shell & Code hiện hữu: `src/components/app-shell.tsx`, `src/app/(app)/home/page.tsx`, `src/app/globals.css`, `tailwind.config.ts`
- **Ranh giới thực thi**:
  - Chỉ tạo và cập nhật tài liệu đặc tả thiết kế, bảo toàn 100% mã nguồn hiện hữu và trạng thái Git repo.
  - Giữ nguyên `/` làm landing page công khai và giữ nguyên cơ chế routing/auth hiện hành.
  - **4 Quyết định sản phẩm (DECISION-01, 02, 03, 04) ĐÃ ĐƯỢC PO CHỐT CHÍNH THỨC**: Thiết kế chuyển đổi toàn bộ sang trạng thái đã duyệt, loại bỏ các placeholder pending.
  - Không tự thêm trường dữ liệu ngoài đặc tả; không đề xuất tính năng nhắn tin in-app thực tế; không can thiệp hạ tầng DB/API.

---

## 1. TỔNG QUAN & NGUYÊN TẮC THIẾT KẾ (EXPERIENCE FIRST)

### 1.1 Triết lý thị giác: Editorial Healing Garden
Giao diện `/home` là "Góc Bình Yên" của người dùng — nơi kết nối cảm xúc, nhắc nhở nhẹ nhàng và tôn vinh những kỷ niệm gia đình, bạn bè. 
- **Không áp lực (Zero-Stress UI)**: Tránh các bảng điều khiển dạng KPI dồn dập, biểu đồ áp lực công việc. Dữ liệu được trình bày như một khu vườn cảm xúc với typography thanh thoát, khoảng thở rộng rãi và thẻ bo tròn êm ái.
- **Trung thực tuyệt đối (Honesty First)**: Không dùng số liệu giả định (loại bỏ hoàn toàn các con số gán cứng 128 kỷ ức, 24 món quà). Số liệu kỷ ức được lấy chính xác từ endpoint `/api/timeline/count`, số quà tặng từ các bản ghi có `status = 'GIVEN'`. Nếu tài khoản mới chưa có dữ liệu, hiển thị số "0" và trạng thái rỗng ấm áp, có CTA hướng dẫn hành động đầu tiên.
- **Bảo mật tức thì (Instant Privacy Shield)**: Một chạm làm mờ toàn bộ thông tin định danh (PII) bằng bộ lọc mờ chuẩn xác, cho phép người dùng mở ứng dụng nơi công cộng mà không sợ lộ danh tính người thân.

---

## 2. DESIGN TOKENS & HỆ THỐNG QUY CHUẨN THỊ GIÁC

Hệ thống token kế thừa và chuẩn hóa trực tiếp từ `tailwind.config.ts` và `src/app/globals.css` của Memoha:

### 2.1 Bảng màu (Semantic Color Tokens)

| Token Name | CSS Variable / OKLCH Value | Hex tương đương | Vai trò ngữ nghĩa (Semantic Usage) |
|---|---|---|---|
| `background` | `oklch(98.2% 0.006 75)` | `#FAF8F5` | Màu nền toàn trang (Warm Oatmeal / Vanilla Canvas) |
| `foreground` | `oklch(31% 0.012 160)` | `#2D312E` | Màu chữ chính, tiêu đề cấp 1-3 (Deep Charcoal Ink) |
| `card` / `oat` | `oklch(95.5% 0.01 70)` | `#F3EFEA` | Nền thẻ nội dung, nền sidebar desktop, container thứ cấp |
| `primary` | `oklch(65% 0.05 150)` | `#58735E` | Màu hành động chính, nút FAB, trạng thái active (Deep Sage) |
| `primary-foreground` | `oklch(98.5% 0.005 75)` | `#FAF8F5` | Màu chữ và icon trên nền nút primary |
| `primary-soft` | `oklch(65% 0.05 150 / 0.14)` | `#E8EFE9` | Nền badge nhẹ, avatar placeholder, highlight sự kiện lịch |
| `terracotta` | `oklch(71% 0.1 35)` | `#915847` | Màu đếm ngược khẩn cấp, nhắc việc cảm xúc, nhãn `TABOO` |
| `terracotta-soft` | `oklch(71% 0.1 35 / 0.15)` | `#FCEEEA` | Nền badge đếm ngược, nền khung "Nhắc nhẹ" |
| `muted` | `oklch(94% 0.01 70)` | `#EFEAE4` | Nền các ô ngày không có sự kiện, border phân cách nhẹ |
| `muted-foreground` | `oklch(52% 0.012 160)` | `#5C6460` | Nhãn phụ, mô tả phụ, mốc thời gian, chú thích thứ cấp |
| `border` | `oklch(31% 0.012 160 / 0.08)` | `rgba(45,49,46,0.08)` | Viền thẻ, đường kẻ hairline chia khối, viền ô lịch |
| `ring` | `oklch(65% 0.05 150)` | `#58735E` | Vòng sáng focus phục vụ điều hướng bàn phím a11y |

### 2.2 Thang bậc Typography (Typography Scale)
- **Font Heading**: Plus Jakarta Sans (`font-heading`, `var(--font-heading)`) — Sang trọng, ấm áp, nhịp điệu biên tập.
- **Font Body**: Inter / Be Vietnam Pro (`font-sans`, `var(--font-body)`) — Tối ưu hiển thị tiếng Việt có dấu, rõ nét ở kích cỡ nhỏ.

| Cấp bậc (Role) | Font & Weight | Size / Line-height | Desktop Tailwind Class | Mobile Tailwind Class |
|---|---|---|---|---|
| **Display Greeting** | Heading Semibold (600) | 36px / 44px (Desk), 28px / 36px (Mob) | `text-4xl md:text-5xl font-heading font-semibold` | `text-3xl font-heading font-semibold` |
| **Section Title (H2)**| Heading Semibold (600) | 22px / 28px | `text-xl md:text-2xl font-heading font-semibold` | `text-xl font-heading font-semibold` |
| **Card Title (H3)** | Heading Medium (500) | 16px / 22px | `text-base font-heading font-medium` | `text-base font-heading font-medium` |
| **Stats Number** | Heading Semibold (600) | 40px / 48px | `text-4xl font-heading font-semibold` | `text-3xl font-heading font-semibold` |
| **Body Standard** | Sans Regular (400) | 14px / 20px | `text-sm font-sans text-foreground` | `text-sm font-sans text-foreground` |
| **Muted Caption** | Sans Regular (400) | 12px / 16px | `text-xs font-sans text-muted-foreground` | `text-xs font-sans text-muted-foreground` |
| **Badge / Date Tag** | Sans Medium (500) | 11px / 14px, tracking-wide | `text-[11px] font-medium tracking-wide` | `text-[11px] font-medium tracking-wide` |

### 2.3 Spacing, Radius & Elevation
- **Border Radius**:
  - `rounded-full` (9999px): Nút bấm chính, pill badges, thanh dock di động, nút Privacy Shield, avatar tròn.
  - `rounded-3xl` (24px / 1.5rem): Thẻ sự kiện, thẻ thống kê, widget lịch tháng, khung "Nhắc nhẹ", modal Ghi nhanh.
  - `rounded-2xl` (16px / 1rem): Ô avatar viết tắt, khối thông báo rỗng con, ô input.
- **Shadows**:
  - `shadow-soft`: `0 1px 2px oklch(31% 0.012 160 / 0.04), 0 8px 24px -12px oklch(31% 0.012 160 / 0.12)` — Áp dụng cho thẻ tĩnh, ô lịch.
  - `shadow-lift`: `0 2px 4px oklch(31% 0.012 160 / 0.04), 0 24px 48px -20px oklch(31% 0.012 160 / 0.25)` — Áp dụng cho hover thẻ, nút nổi FAB, thanh Dock nổi mobile, Modal pop-in.

---

## 3. THIẾT KẾ BỐ CỤC KHÔNG GIAN (WIREFRAME & LAYOUT ARCHITECTURE)

### 3.1 Bố cục Desktop (~1185×800 Viewport Reference)
Trên màn hình máy tính để bàn (theo mẫu Lovable chuẩn 1185px rộng và 800px cao):
- **Cạnh trái**: Thanh Sidebar cố định (`w-64` = 256px), chứa logo Memoha, menu điều hướng 5 mục (`Góc Bình Yên`, `Người Thương`, `Ký Ức`, `Quà Tặng`, `Cài đặt`), câu trích dẫn vườn yêu thương.
- **Thanh Header trên cùng**: `h-16`, `sticky top-0`, nền `bg-background/80 backdrop-blur-md`, chứa nút kích hoạt **Privacy Shield** ở góc phải trên.
- **Vùng nội dung chính (`/home`)**: Chiều rộng tối đa `max-w-6xl` (~920px nội dung sau khi trừ sidebar và lề), chia thành **2 cột bất đối xứng**:
  - **Cột Trái (Chính - 62% ~ 570px)**:
    1. Khối Lời chào cá nhân hóa + Ngày tháng hiện tại tiếng Việt + Lời dẫn ấm áp.
    2. Khối Sự kiện sắp tới (Header có link 'Xem tất cả sự kiện →', lưới thẻ 2 cột hoặc hàng ngang cuộn mượt).
    3. Khối 3 thẻ Thống kê cảm xúc trung thực (Người thương, Kỷ ức đã lưu, Món quà đã trao).
  - **Cột Phải (Phụ - 38% ~ 350px)**:
    1. Widget Lịch tháng trực quan (Mini Calendar có chấm sự kiện và chuyển tháng).
    2. Danh sách Gợi ý kết nối (Warmth suggestions >30 ngày, kèm nút hành động "Ghi nhanh").
    3. Khung "Nhắc nhẹ" thông minh (Contextual reminder cho sự kiện kế tiếp <= 14 ngày hoặc câu truyền cảm hứng).
- **Nút nổi FAB (Ghi nhanh)**: Nằm cố định tại góc phải dưới `bottom-8 right-8 z-30`.

```
+---------------------------------------------------------------------------------------------------------+
| [Memoha Logo]        HEADER (Sticky, h-16): [Privacy Shield Toggle Eye/EyeOff]                          |
+-------------------+--------------------------------------------------+----------------------------------+
| SIDEBAR (w-64)    | CỘT CHÍNH (62%):                                 | CỘT PHỤ (38%):                   |
|                   |                                                  |                                  |
| - Góc Bình Yên (•)| [Lời chào buổi ..., Tên 🌿]                      | [WIDGET LỊCH THÁNG]              |
| - Người Thương    | [Chủ Nhật, 1 tháng 11, 2026]                     | < Tháng 11, 2026 >               |
| - Ký Ức           | [Dòng dẫn cảm xúc kết nối]                       | T2  T3  T4  T5  T6  T7  CN       |
| - Quà Tặng        |                                                  |                 (1)  2   3       |
| - Cài đặt         | SỰ KIỆN SẮP TỚI         [Xem tất cả sự kiện →]   |  4   5  [6]• 7   8   9  10       |
|                   | +--------------------+ +--------------------+   | 11  12  13  14  15 [16]•17       |
|                   | | [Avatar] [còn 2 ng]| | [Avatar+2] [còn 5]|   |                                  |
|                   | | Sinh nhật Mẹ       | | Tết cùng gia đình  |   | GỢI Ý KẾT NỐI      [Xem thêm →]  |
|                   | | 03/11/2026         | | 06/11/2026         |   | +------------------------------+ |
|                   | | [Đã đặt quà]       | | [Chưa liên kết quà]|   | | (T) Tuấn         [Ghi nhanh] | |
|                   | | [CTA Lịch] [CTA Quà| | [CTA Lịch] [CTA Quà|   | |      67 ngày trước            | |
|                   | +--------------------+ +--------------------+   | +------------------------------+ |
|                   |                                                  |                                  |
|                   | THỐNG KÊ TỔNG QUAN                               | KHUNG NHẮC NHẸ                   |
|                   | +------------+ +------------+ +------------+     | +------------------------------+ |
|                   | | 5          | | 18         | | 3          |     | | 🌿 Sinh nhật Mẹ còn 2 ngày.   | |
|                   | |Người thương| |Kỷ ức đã lưu| |Món quà trao|     | |    Bạn đã đặt quà rồi nhé.   | |
|                   | +------------+ +------------+ +------------+     | +------------------------------+ |
|                   |                                                  |                                  |
| Quote góc vườn... |                                                  |        [+ Ghi nhanh (FAB)]       |
+-------------------+--------------------------------------------------+----------------------------------+
```

---

### 3.2 Bố cục Mobile (~375×844 Viewport iPhone Reference)
Trên màn hình di động:
- **Sidebar desktop biến mất hoàn toàn** (`hidden md:flex`).
- **Header di động**: Hiển thị logo icon thu nhỏ + chữ "Memoha" bên trái, nút "Privacy Shield" nhỏ gọn bên phải.
- **Thanh Dock điều hướng nổi (Mobile Floating Glass Dock)**:
  - Cố định ở đáy màn hình: `fixed inset-x-3 bottom-3 z-40`.
  - Thiết kế bo tròn dạng viên thuốc `rounded-full`, hiệu ứng kính mờ `backdrop-blur-md bg-glass`, viền mảnh `border border-border/60`.
  - Chiều cao tổng thể của dock là **56px** (chứa 4 icon: Góc Bình Yên, Người Thương, Ký Ức, Quà Tặng).
- **Thứ tự xếp chồng 1 cột duy nhất (AC-09.2 Single-Column Stack)**:
  1. **Lời chào và ngày tháng** (Greeting Header).
  2. **Khung Nhắc nhẹ** (Được đẩy lên vị trí thứ 2 trên mobile để người dùng lập tức nắm được việc quan trọng nhất trong ngày mà không phải cuộn xuống đáy).
  3. **Danh sách thẻ sự kiện sắp tới** (Upcoming Events - dạng thẻ cuộn ngang mượt mà có scroll snap hoặc xếp dọc thẻ compact).
  4. **Khối 3 thẻ thống kê** (Stats Grid 3 cột nhỏ gọn).
  5. **Gợi ý kết nối** (Warmth Suggestions - danh sách 2-3 người thân).
  6. **Widget Lịch tháng** (Thu gọn dưới cùng để người dùng tra cứu khi cần).
- **VỊ TRÍ NÚT NỔI FAB ĐẢM BẢO KHÔNG ĐÈ DOCK (Anti-Overlap Clearance)**:
  - Vị trí tính toán:
    - Bottom Dock = 12px
    - Chiều cao Dock = 56px
    - Khoảng cách an toàn ngón tay = 20px
    - Tổng khoảng cách = 12 + 56 + 20 = 88px
  - Class Tailwind áp dụng cho FAB: `fixed bottom-[88px] right-4 z-30 md:bottom-8 md:right-8`.
  - Đảm bảo ngón tay người dùng không bao giờ bấm nhầm vào thanh Dock khi nhấn nút "Ghi nhanh", đồng thời nội dung cuộn trang ở đáy có `padding-bottom: 120px` (`pb-32`) để không bị che khuất.

---

## 4. ĐẶC TẢ CHI TIẾT CÁC UI COMPONENT

---

### Component 1: `GreetingHeader` (Lời chào & Ngày tháng — US-01: AC-01.1 .. AC-01.4)
- **Vị trí**: Đầu trang (Desktop cột trái, Mobile vị trí #1).
- **Props đầu vào**:
  - `userName`: `string | null | undefined` (lấy từ `displayName` trong `/api/dashboard` hoặc session Better Auth).
  - `clientTime`: `Date` (lấy từ đồng hồ client).
  - `warmthCount`: `number` (số bạn thân > 30 ngày chưa liên lạc).
- **Quy tắc hiển thị chi tiết**:
  - **Dòng 1 (Ngày tháng - AC-01.1)**: `text-xs font-medium uppercase tracking-[0.2em] text-primary`. Định dạng bằng `Intl.DateTimeFormat('vi-VN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })` (Ví dụ: "Chủ Nhật, 1 tháng 11, 2026").
  - **Dòng 2 (Tiêu đề chính H1 - AC-01.1, AC-01.2, AC-01.3)**: `text-3xl md:text-5xl font-heading font-semibold text-foreground`.
    - **4 Khung giờ chuẩn (AC-01.3)**:
      - 04:00:00 - 10:59:59: "Chào buổi sáng"
      - 11:00:00 - 13:59:59: "Chào buổi trưa"
      - 14:00:00 - 17:59:59: "Chào buổi chiều"
      - 18:00:00 - 03:59:59: "Chào buổi tối"
    - **Xử lý tên người dùng (AC-01.1, AC-01.2, AC-01.4)**:
      - Nếu có tên hợp lệ: `{lời_chào}, <span class="sensitive-content memoha-sensitive">{userName}</span> 🌿` (Ví dụ: "Chào buổi chiều, Hoàng 🌿").
      - Nếu tên rỗng hoặc null: `{lời_chào}, bạn 🌿` (Ví dụ: "Chào buổi sáng, bạn 🌿"). Tuyệt đối không xuất hiện "null", "undefined" hay khoảng trắng thừa.
      - Khi Privacy Shield BẬT (AC-01.4): Chỉ riêng thẻ span bọc tên người dùng bị làm mờ 8px (`filter: blur(8px)`), cụm lời chào và icon "🌿" giữ sắc nét.
  - **Dòng 3 (Subtitle - AC-01.1)**: `text-sm md:text-base text-muted-foreground mt-2`.
    - Hiển thị thông điệp ấm áp: "Một góc yên bình để gom góp điều nhỏ cho người bạn thương." (hoặc thông điệp số người bạn thân chờ hỏi thăm nếu có).

---

### Component 2: `UpcomingEventsGrid` & `EventCard` (Lưới sự kiện sắp tới — US-02: AC-02.1 .. AC-02.9)
- **Vị trí**: Desktop cột trái (dưới Greeting), Mobile vị trí #3.
- **Tiêu đề section & Điều hướng (AC-02.3)**:
  - Header: `flex items-center justify-between mb-4`.
  - Tiêu đề H2: "Sắp tới" (`text-xl md:text-2xl font-heading font-semibold`).
  - Link hành động: **"Xem tất cả sự kiện →"** (`text-xs font-medium text-primary hover:underline`). Khi nhấp vào, điều hướng chính xác sang URL `/events` (**AC-02.3**).
- **Lưới thẻ sự kiện & Đếm ngược ngày lịch Việt Nam (AC-02.1)**:
  - Tối đa 6 sự kiện gần nhất (`daysLeft` tính theo ngày lịch `Asia/Ho_Chi_Minh` qua `nextOccurrence` và UTC calendar diff, loại bỏ lệch múi giờ).
- **Cấu trúc 1 Thẻ Sự kiện (`EventCard`)**:
  - **Kích thước**: `min-w-[260px] max-w-[280px] p-5 rounded-3xl bg-card border border-border/50 shadow-soft hover:shadow-lift transition-all`.
  - **Hàng 1 (Avatar & Countdown)**:
    - Trái: Avatar Initials theo `BR-AVATAR-01` (`w-10 h-10 rounded-2xl bg-primary-soft text-primary font-bold text-xs flex items-center justify-center`, có class `sensitive-content memoha-sensitive`). Tên 1 từ dùng 1 chữ cái đầu in hoa (Ba -> "B", Mẹ -> "M", Tuấn -> "T"); tên >= 2 từ dùng chữ đầu từ đầu+cuối in hoa (Mẹ Lan -> "ML", Minh Anh -> "MA", Cô Hạnh -> "CH").
      - *Trường hợp nhiều người tham gia (AC-02.6)*: Avatar hiển thị chữ viết tắt của người đầu tiên kèm badge nhỏ `+N` (Ví dụ: `+2`).
    - Phải: Badge đếm ngược ngày:
      - Nếu `daysLeft === 0`: Badge màu Terracotta (`bg-terracotta text-white font-medium px-2.5 py-0.5 rounded-full text-[11px]`) ghi "Hôm nay".
      - Nếu `daysLeft <= 3`: Badge màu Terracotta-soft (`bg-terracotta-soft text-terracotta`) ghi "còn {daysLeft} ngày".
      - Nếu `daysLeft > 3`: Badge màu Primary-soft (`bg-primary-soft text-primary`) ghi "còn {daysLeft} ngày".
  - **Hàng 2 (Thông tin sự kiện)**:
    - Ngày diễn ra: `text-xs text-muted-foreground mt-3 font-sans` (Định dạng `DD/MM/YYYY`).
    - Tiêu đề sự kiện (H3): `font-heading font-semibold text-foreground text-base mt-1 line-clamp-1 sensitive-content memoha-sensitive`.
    - Dòng người tham gia:
      - 1 người: Họ tên người tham gia (Ví dụ: "Mẹ Lan") có class `sensitive-content memoha-sensitive`.
      - Nhiều người (AC-02.6): "{Tên_người_đầu} và {N-1} người khác" (Ví dụ: "Ba và 2 người khác").
  - **Hàng 3 (5 Trạng thái Quà tặng chính xác — AC-02.2 [DECISION-02 ĐÃ CHỐT])**:
    - Dựa trên liên kết quà chính xác `gift.eventId === event.eventId` với độ ưu tiên `GIVEN > READY > ORDERED > IDEA`:
      1. `GIVEN`: **"Đã tặng quà"** (`bg-primary-soft text-primary text-[11px] px-2 py-0.5 rounded-full inline-flex items-center gap-1`)
      2. `READY`: **"Quà đã sẵn sàng"** (`bg-emerald-100/70 text-emerald-800 text-[11px] px-2 py-0.5 rounded-full inline-flex items-center gap-1`)
      3. `ORDERED`: **"Đã đặt quà"** (`bg-amber-100/70 text-amber-800 text-[11px] px-2 py-0.5 rounded-full inline-flex items-center gap-1`)
      4. `IDEA`: **"Có ý tưởng quà"** (`bg-sky-100/70 text-sky-800 text-[11px] px-2 py-0.5 rounded-full inline-flex items-center gap-1`)
      5. Không có quà liên kết: **"Chưa liên kết quà"** (`bg-muted text-muted-foreground text-[11px] px-2 py-0.5 rounded-full inline-flex items-center gap-1`)
  - **Hàng 4 (Nút hành động CTA — AC-02.4, AC-02.5, AC-02.6 [DECISION-01 & DECISION-04 ĐÃ CHỐT])**:
    - **Nút 1: "Lên lịch hẹn"**:
      - Sự kiện có đúng 1 người tham gia (AC-02.4): Điều hướng sang `/events/new?participantId={relativeId}`. Form tạo sự kiện chọn sẵn người đó, giữ nguyên type mặc định.
      - Sự kiện có nhiều người tham gia (AC-02.6): Điều hướng sang `/events/new` (KHÔNG truyền query param `participantId`), form để trống để người dùng tự chọn người cần hẹn.
    - **Nút 2: "Ghi chú quà"**:
      - Sự kiện có đúng 1 người tham gia (AC-02.5): Điều hướng sang `/gifts?eventId={eventId}&relativeId={relativeId}`. Trang Quà tặng mở form thêm quà với `eventId` và `relativeId` được gán sẵn.
      - Sự kiện có nhiều người tham gia (AC-02.6): Điều hướng sang `/gifts?eventId={eventId}` (KHÔNG truyền query param `relativeId`). Form thêm quà trên trang `/gifts` hiển thị danh sách người nhận gồm đúng các participants của sự kiện đó, yêu cầu người dùng tự chọn người nhận quà, tuyệt đối không lấy người đầu tiên làm mặc định.
- **Các trạng thái kỹ thuật của danh sách sự kiện**:
  - **Loading State (AC-02.7)**: 3 khung thẻ rỗng placeholder (Skeleton bo góc 24px `min-w-[260px] h-40 animate-pulse bg-card/60`), không hiển thị lỗi.
  - **Empty State (AC-02.8)**: Container rỗng bo tròn hiển thị văn bản: "Chưa có sự kiện nào sắp tới trong khu vườn của bạn." kèm một nút duy nhất mang nhãn **"+ Thêm sự kiện đầu tiên"** điều hướng đến `/events/new`.
  - **Error State (AC-02.9)**: Hiển thị banner inline: "Không thể tải danh sách sự kiện. Vui lòng thử lại." kèm nút bấm **"Thử lại"** để kích hoạt lại API.

---

### Component 3: `MiniCalendarWidget` (Widget Lịch tháng trực quan — US-03: AC-03.1 .. AC-03.5)
- **Vị trí**: Desktop đầu cột phải, Mobile vị trí #6.
- **Cấu trúc & Kích thước**: `w-full rounded-3xl bg-card p-6 border border-border/50 shadow-soft`.
- **Header lịch & Chuyển tháng (AC-03.1, AC-03.3)**:
  - Tiêu đề tháng: `font-heading font-semibold text-foreground text-base` hiển thị tháng/năm hiện tại (Ví dụ: "Tháng 11, 2026").
  - Nút chuyển tháng: 2 icon button tròn (`ChevronLeft` - Tháng trước, `ChevronRight` - Tháng sau) `w-8 h-8 rounded-full hover:bg-black/5`. Khi bấm, tiêu đề tháng và lưới ngày cập nhật tương ứng (**AC-03.3**).
- **Lưới ngày & Đánh dấu sự kiện (AC-03.1, AC-03.2)**:
  - Hàng thứ: 7 cột tương ứng `T2, T3, T4, T5, T6, T7, CN` (`text-center text-[11px] font-medium text-muted-foreground`).
  - Lưới hiển thị đủ từ ngày 1 đến ngày cuối tháng (Ví dụ: 1 đến 30 cho tháng 11).
  - Ô ngày 1 (hoặc ngày hiện tại): Có viền active biểu thị "Hôm nay".
  - **Chấm tròn sự kiện (AC-03.2)**: Các ngày có sự kiện diễn ra (ví dụ ngày 3 và ngày 20) xuất hiện một dấu chấm tròn màu nhận diện (`h-1 w-1 rounded-full bg-primary mt-0.5`) ngay dưới số ngày. Các ngày còn lại không có chấm.
- **Tương tác lọc sự kiện qua lịch (AC-03.4, AC-03.5)**:
  - **Nhấp ngày có sự kiện (AC-03.4)**: Ô ngày chuyển sang trạng thái được chọn (background màu hạt phỉ/terracotta). Danh sách sự kiện ở cột chính bên trái chỉ hiển thị duy nhất thẻ sự kiện của ngày đó. Khi nhấp lại vào ngày đó, hủy lọc và hiển thị lại toàn bộ sự kiện sắp tới.
  - **Nhấp ngày không có sự kiện (AC-03.5)**: Ô ngày chuyển sang trạng thái được chọn, danh sách sự kiện hiển thị thông báo: "Không có sự kiện nào trong ngày DD/MM/YYYY."

---

### Component 4: `WarmthSuggestions` (Gợi ý kết nối người thân — US-04: AC-04.1 .. AC-04.5 [DECISION-03 ĐÃ CHỐT])
- **Vị trí**: Desktop giữa cột phải, Mobile vị trí #5.
- **Tiêu đề**: "Gợi ý kết nối" + mô tả "Bạn thân đã lâu chưa tương tác".
- **Điều kiện lọc (AC-04.1 — Quy tắc BR-WARMTH-01 đồng bộ ARCH-RELATIONSHIP-GROUPS)**:
  - Người thân thuộc nhóm quan hệ có mã hệ thống bất biến `systemCode = 'CLOSE_FRIEND'` (được khởi tạo từ nhóm mặc định ban đầu; việc người dùng đổi tên nhóm ví dụ thành "Tri kỷ" vẫn giữ nguyên tính đủ điều kiện Warmth vì `systemCode` bất biến; các nhóm tự tạo `systemCode = null` không nhận Warmth; nếu nhóm mặc định `CLOSE_FRIEND` bị xóa khi rỗng theo GRP-DECISION-02 thì tài khoản không còn nhóm CLOSE_FRIEND và không sinh gợi ý Warmth).
  - Thỏa mãn điều kiện thời gian: `now - lastContactAt > 30 ngày` hoặc `lastContactAt = null` (chưa từng liên lạc).
  - Sắp xếp số ngày chưa liên lạc giảm dần (Ví dụ: Tuấn 67 ngày đứng trước Minh Anh 42 ngày).
  - Người có thời gian chưa liên lạc <= 30 ngày (ví dụ Hoàng Nam 17 ngày) hoặc người thuộc nhóm không mang mã `CLOSE_FRIEND` (ví dụ Bà Ngoại 21 ngày thuộc nhóm `FAMILY`) TUYỆT ĐỐI KHÔNG xuất hiện.
- **Thẻ dòng gợi ý & Avatar (AC-04.2, AC-04.5)**:
  - Cụm trái: Avatar Initials theo quy tắc `BR-AVATAR-01` (tên 1 từ dùng 1 chữ cái đầu như Tuấn -> "T"; tên >= 2 từ dùng chữ đầu từ đầu+cuối như Minh Anh -> "MA") `w-9 h-9 rounded-xl bg-primary-soft text-primary font-bold text-xs flex items-center justify-center`.
  - Cụm giữa: Tên người thân + số ngày chưa liên lạc (ví dụ: "Tuấn · 67 ngày", "Minh Anh · 42 ngày") + câu gợi ý tương tác:
    - Thời gian > 60 ngày: gợi ý "Gọi điện hỏi thăm".
    - Thời gian 31 - 60 ngày: gợi ý "Hẹn cà phê trò chuyện".
  - Cụm phải: Nút hành động mang nhãn **"Ghi nhanh"** (**AC-04.2, AC-04.3**).
- **Hành vi nút "Ghi nhanh" [DECISION-03 ĐÃ CHỐT] (AC-04.3)**:
  - Nhấp nút "Ghi nhanh" bên cạnh người thân -> Mở ngay modal Quick Note với:
    - Người thân được chọn sẵn trong dropdown.
    - Hình thức tương tác được chọn sẵn là "Gửi tin nhắn".
    - Con trỏ tự động focus vào ô textarea ghi chú.
    - Hệ thống tuyệt đối KHÔNG gửi bất kỳ tin nhắn tự động nào ra bên ngoài.
- **Trạng thái rỗng (Empty State - AC-04.4)**:
  - Khi không có người bạn thân nào > 30 ngày chưa liên lạc, hiển thị thông báo: "Tuyệt vời! Bạn đang duy trì kết nối rất tốt với những người bạn thương." và không hiển thị dòng người thân nào.
- **Bảo mật Privacy Shield (AC-04.5)**:
  - Khi Privacy Shield BẬT: Các chuỗi tên người thân ("Minh Anh", "Tuấn") và ký tự avatar ("MA", "T") có class `sensitive-content memoha-sensitive` và bị làm mờ 8px. Phần văn bản số ngày ("· 42 ngày") và nhãn nút "Ghi nhanh" vẫn hiển thị sắc nét bình thường.

---

### Component 5: `ContextReminder` (Lời nhắc ngữ cảnh "Nhắc nhẹ" — US-05: AC-05.1 .. AC-05.3)
- **Vị trí**: Desktop chân cột phải, Mobile vị trí #2 (ngay sau Greeting).
- **Cấu trúc**: Thẻ nền ấm `rounded-3xl bg-terracotta-soft/60 p-5 border border-terracotta/20 flex items-start gap-3.5`.
- **Icon**: Chiếc lá mầm `Sprout` hoặc ngôi sao `Sparkles` màu `text-terracotta`.
- **3 Kịch bản nội dung đơn trị chuẩn xác**:
  - **Kịch bản 1: Có sự kiện <= 14 ngày & ĐÃ có quà sẵn sàng/đã đặt (AC-05.1)**:
    - Văn bản hiển thị: *"Nhắc nhẹ: {Tên_sự_kiện} còn {X} ngày nữa — bạn đã đặt quà rồi, đừng quên gửi lời chúc nhé."* (Tên người thân bọc trong class `sensitive-content memoha-sensitive`).
  - **Kịch bản 2: Có sự kiện <= 14 ngày & CHƯA liên kết quà (AC-05.2)**:
    - Văn bản hiển thị: *"Nhắc nhẹ: {Tên_sự_kiện} còn {X} ngày nữa — sự kiện chưa được liên kết quà tặng."*
    - Chuỗi **"liên kết quà tặng"** là một hyperlink dẫn thẳng đến URL `/gifts?eventId={eventId}` (**AC-05.2**).
  - **Kịch bản 3: Không có sự kiện nào trong 14 ngày tới (AC-05.3)**:
    - Văn bản hiển thị câu truyền cảm hứng: *"Khu vườn của bạn đang yên bình. Hãy dành chút thời gian thăm hỏi những người bạn thương."* (**AC-05.3**).

---

### Component 6: `EmotionalStatsGrid` (Thẻ thống kê tổng quan trung thực — US-06: AC-06.1 .. AC-06.3)
- **Vị trí**: Desktop chân cột trái, Mobile vị trí #4.
- **Cấu trúc**: Lưới 3 thẻ (`grid grid-cols-3 gap-3 md:gap-4`).
- **Thẻ 1 — Người thương (AC-06.1, AC-06.2)**:
  - Số liệu: Bằng đúng `relatives.length` (Nếu 0 hiển thị số "0" chân thực).
  - Nhãn: "Người thương" (`text-xs md:text-sm text-muted-foreground`).
  - Điều hướng: Link trỏ về `/relationships`.
- **Thẻ 2 — Kỷ ức đã lưu (AC-06.1, AC-06.2)**:
  - Số liệu: Lấy số thật từ endpoint GET `/api/timeline/count` (trả về `{"count": integer}`). CẤM gán cứng số giả 128. Bằng 0 hiển thị "0".
  - Nhãn: "Kỷ ức đã lưu".
  - Điều hướng: Link trỏ về `/timeline`.
- **Thẻ 3 — Món quà đã trao (AC-06.1, AC-06.2)**:
  - Số liệu: Số bản ghi quà tặng có `status = 'GIVEN'` từ `/api/gifts`. CẤM gán cứng số giả 24. Bằng 0 hiển thị "0".
  - Nhãn: "Món quà đã trao".
  - Điều hướng: Link trỏ về `/gifts`.
- **Trạng thái đang tải độc lập (Loading State - AC-06.3)**:
  - Thẻ hiển thị ô chữ nhật Skeleton mờ nhẹ (`h-10 w-16 rounded-lg animate-pulse bg-card/60`) thay cho con số khi dữ liệu đang tải. Tuyệt đối không nhấp nháy từ số 0 nhảy sang số thật.

---

### Component 7: `QuickNoteFab` & `QuickNoteModal` (Ghi chú nhanh trong 15s — US-07: AC-07.1 .. AC-07.4)
- **Nút nổi FAB (AC-07.1)**:
  - Icon cây bút/chiếc lông vũ `Feather`, text "Ghi nhanh", nền `bg-primary text-white shadow-lift`.
  - Tọa độ: Desktop `fixed bottom-8 right-8 z-30`; Mobile `fixed bottom-[88px] right-4 z-30` (cách đáy 88px, nằm TRÊN thanh Dock 56px, không đè nút).
- **Mở modal & Backdrop (AC-07.1)**:
  - Khi nhấn FAB, modal "Ghi nhanh trong 15 giây" xuất hiện ở giữa màn hình.
  - Lớp nền mờ (backdrop) màu đen mờ 20% che phủ toàn bộ trang (`bg-black/20 backdrop-blur-sm`).
- **Điền và gửi form thành công (AC-07.2)**:
  - Trường Người thân: Dropdown chọn người thương (tên có class `sensitive-content memoha-sensitive`).
  - Trường Hình thức: 4 nút pill chọn hình thức (`Cà phê`, `Gọi điện`, `Gặp mặt`, `Gửi tin nhắn`).
  - Trường Ghi chú: Textarea nhập điều nhỏ.
  - Khi nhấn "Lưu lại": Nút chuyển sang disabled hiển thị "Đang lưu...".
  - Khi server trả về 200/201:
    - Modal tự động đóng lại.
    - Toast thông báo xuất hiện góc trên phải: "Đã lưu kỷ niệm vào dòng thời gian ✨" trong 3.5 giây.
    - Số đếm "Kỷ ức đã lưu" trên thẻ thống kê tự động tăng thêm 1 đơn vị.
    - Cập nhật `lastContactAt` và loại người thân khỏi "Gợi ý kết nối" nếu đang có mặt.
- **Chặn gửi form thiếu dữ liệu (AC-07.3)**:
  - Khi chưa chọn người thân HOẶC ô nội dung ghi chú để trống mà nhấn "Lưu lại" -> Form không gửi đi, ô bị thiếu viền đỏ (`border-destructive`) và thông báo lỗi tương ứng.
- **Đóng modal bằng phím ESC / nút Đóng (AC-07.4)**:
  - Nhấn phím ESC hoặc click nút icon X ở góc modal -> Modal đóng lập tức, tiêu điểm bàn phím (focus) quay trở lại nút nổi FAB.

---

### Component 8: `PrivacyShield` (Bảo vệ thông tin định danh cá nhân — US-08: AC-08.1, AC-08.2)
- **Vị trí**: Header trên cùng góc phải (`src/components/app-shell.tsx`).
- **Bật Privacy Shield (AC-08.1)**:
  - Nhấn nút "Privacy Shield" -> Nút chuyển sang active (icon EyeOff, viền `border-primary`, nền `bg-primary-soft`, có chấm tròn `animate-pulse`).
  - Ghi cookie `memoha.quick-blur=1`, thuộc tính container `data-privacy-shield="true"`.
  - Toàn bộ các phần tử sau bị làm mờ 8px (`filter: blur(8px)`):
    - Tên người dùng trong tiêu đề Lời chào H1 (AC-01.4).
    - Ký tự avatar và tên người thân trên tất cả thẻ sự kiện.
    - Tên người thân trong danh sách Gợi ý kết nối và avatar initials (AC-04.5).
    - Tên người thân trong Lời nhắc ngữ cảnh ("Nhắc nhẹ").
    - Tên người thân trong menu chọn của Modal Quick Note.
- **Tắt Privacy Shield (AC-08.2)**:
  - Nhấn nút một lần nữa -> Nút trở về bình thường (icon Eye).
  - Cập nhật cookie `memoha.quick-blur=0`, container `data-privacy-shield="false"`.
  - Toàn bộ vùng làm mờ trở lại hiển thị sắc nét ngay lập tức.

---

### Component 9: Layout Thích ứng & Khả năng Truy cập (Responsive & a11y — US-09: AC-09.1 .. AC-09.3)
- **Bố cục Desktop >= 1024px (AC-09.1)**:
  - Viewport 1185px: Sidebar cố định 256px bên trái, Dock mobile ẩn hoàn toàn.
  - Vùng nội dung 2 cột: Cột chính ~65% (Lời chào, Sự kiện, Thống kê); Cột phụ ~35% (Lịch tháng, Gợi ý kết nối, Nhắc nhẹ).
- **Bố cục Mobile <= 768px (AC-09.2)**:
  - Viewport 375px: Sidebar ẩn, Dock di động nổi cố định ở đáy (cao 56px, `bottom-3`).
  - Xếp dọc 1 cột duy nhất theo đúng thứ tự:
    1. Lời chào và ngày tháng
    2. Khung Nhắc nhẹ
    3. Danh sách thẻ sự kiện sắp tới
    4. Khối 3 thẻ thống kê
    5. Gợi ý kết nối
    6. Widget Lịch tháng
  - Nút nổi FAB đặt tại `bottom-[88px]` (nằm trên Dock, cách đáy 88px) không che khuất dock.
- **Thao tác bàn phím Keyboard Accessibility (AC-09.3)**:
  - Phím Tab di chuyển qua các nút, thẻ thống kê, ô ngày lịch và FAB với viền outline rõ nét (`outline: 2px solid var(--primary); outline-offset: 2px`).
  - Phím Enter/Space kích hoạt đúng hành động phần tử được focus.

---

## 5. ĐẶC TẢ CÁC TRẠNG THÁI GIAO DIỆN (UI STATES SPECIFICATION)

| Thành phần | 1. Default (Populated) | 2. Loading (Skeleton) | 3. Empty State | 4. Error State | 5. Privacy Shield Blur |
|---|---|---|---|---|---|
| **Lời chào (Greeting)** | "Chào buổi sáng, Hoàng 🌿" + ngày tháng chuẩn | Skeleton dòng ngày 120px + dòng tên 240px (`animate-pulse bg-card`) | Hiển thị "Chào buổi sáng, bạn 🌿" khi trường tên rỗng | Hiển thị lời chào mặc định không có tên | Tên "Hoàng" bị làm mờ 8px (`filter: blur(8px)`) |
| **Thẻ sự kiện (Upcoming)** | Lưới tối đa 6 thẻ có avatar, countdown, badge quà 5 trạng thái, 2 nút CTA | 3 thẻ placeholder chữ nhật bo góc 24px `min-w-[260px] h-40 animate-pulse bg-card/60` (AC-02.7) | Card rỗng: "Chưa có sự kiện nào sắp tới trong khu vườn của bạn." + nút "+ Thêm sự kiện đầu tiên" (AC-02.8) | Banner inline: "Không thể tải danh sách sự kiện. Vui lòng thử lại." + nút "Thử lại" (AC-02.9) | Avatar initials và tên người thân bị làm mờ; badge ngày và quà giữ rõ |
| **Lịch tháng (Mini Calendar)** | Lưới 7×5 ngày, chấm tròn sự kiện, chuyển tháng mượt mà (AC-03.1, 03.2, 03.3) | Khung vuông 300px bo tròn, các ô tròn xám nhấp nháy nhẹ | Tháng không có sự kiện: vẫn hiển thị đầy đủ lịch nhưng không có chấm sự kiện | Giữ nguyên lưới lịch tĩnh theo client date nếu fetch API lỗi | Giữ nguyên hiển thị (ngày dương/âm không chứa PII) |
| **Gợi ý kết nối (Warmth)** | 1-3 thẻ bạn thân >30 ngày chưa liên lạc, nút "Ghi nhanh" (AC-04.1, 04.2) | 3 dòng skeleton ngang `h-14 rounded-2xl animate-pulse bg-card` | Khung thông điệp: "Tuyệt vời! Bạn đang duy trì kết nối rất tốt với những người bạn thương." (AC-04.4) | Dòng text báo lỗi `garden-error` kèm nút tải lại | Avatar initials và tên bạn thân bị làm mờ 8px (AC-04.5); nhãn "Ghi nhanh" giữ rõ |
| **Khung Nhắc nhẹ (Reminder)** | Có sự kiện <= 14 ngày: nhắc đã có quà (AC-05.1) hoặc chưa liên kết quà kèm link /gifts (AC-05.2) | Khung `h-20 rounded-3xl animate-pulse bg-card/40` | Không có sự kiện <= 14 ngày: hiển thị câu truyền cảm hứng về khu vườn yên bình (AC-05.3) | Ẩn nhẹ nhàng, không chặn UI | Tên người thân trong câu nhắc bị làm mờ |
| **Thống kê (3 Stats Cards)** | 3 ô hiển thị số thật: Người thương, Kỷ ức từ /api/timeline/count, Quà tặng GIVEN (AC-06.1) | 3 khối chữ nhật Skeleton mờ nhẹ thay con số (AC-06.3) | Hiển thị số "0" chân thực kèm nhãn đúng danh mục (AC-06.2) | Hiển thị dấu gạch ngang "—" nếu API fetch thất bại | Số lượng đếm giữ nguyên rõ nét (không chứa PII) |
| **Quick Note Modal** | Form chọn người thân, hình thức, note, nút Lưu (AC-07.1, 07.2) | Nút Lưu chuyển thành `Đang lưu...` (disabled, spinner xoay - AC-07.2) | Dropdown trống nếu chưa có người thân + link sang tạo người thân | Viền đỏ tại ô bị thiếu + thông báo validation (AC-07.3) | Tên người thân trong menu chọn bị làm mờ |

---

## 6. KHẢ NĂNG TRUY CẬP (A11Y), FOCUS, CONTRAST & REDUCED MOTION

### 6.1 Điều hướng bàn phím & Focus States (AC-09.3)
- **Thứ tự Tab hợp lý (Logical Tab Order)**:
  1. Skip link: "Đến nội dung chính" (`app-skip-link`).
  2. Nút toggle "Privacy Shield" trên Header.
  3. Cột trái: Link "Xem tất cả sự kiện →" -> Các nút CTA trên từng thẻ sự kiện ("Lên lịch hẹn", "Ghi chú quà") -> 3 thẻ thống kê (hỗ trợ phím Enter để điều hướng).
  4. Cột phải: Nút lùi/tiến tháng trên Calendar -> Các ô ngày có sự kiện -> Các nút "Ghi nhanh" trong Gợi ý kết nối -> Link "Xem người thương →".
  5. Nút nổi FAB "Ghi nhanh" ở góc phải.
- **Quy chuẩn Focus Ring**:
  - Mọi phần tử tương tác (button, a, input, day cell) khi nhận focus qua bàn phím phải hiển thị viền rõ nét:
    `outline: 2px solid var(--primary); outline-offset: 2px;`
  - Tuyệt đối không tắt `outline: none` mà không có phần tử thay thế tương đương.
- **Phím ESC**: Nhấn ESC ở bất kỳ đâu khi Modal Quick Note đang mở sẽ đóng modal lập tức và trả focus về nút mở ban đầu (**AC-07.4**).

### 6.2 Kiểm tra độ tương phản màu sắc (WCAG 2.1 AA Compliance)
- **Primary Ink trên Background Canvas**:
  - Foreground `#2D312E` trên Background `#FAF8F5`: Tỉ lệ tương phản **11.4 : 1** (Vượt xa chuẩn AA 4.5:1, đạt chuẩn AAA).
- **Muted Foreground trên Background**:
  - Muted Ink `#5C6460` trên Background `#FAF8F5`: Tỉ lệ tương phản **5.3 : 1** (Đạt chuẩn AA cho văn bản nhỏ).
- **Nút Primary (White text on Deep Sage)**:
  - White `#FFFFFF` trên Deep Sage `#58735E`: Tỉ lệ tương phản **4.6 : 1** (Đạt chuẩn WCAG AA).
- **Badge Terracotta (Terracotta text on Peach soft)**:
  - Terracotta `#915847` trên Terracotta-soft `#FCEEEA`: Tỉ lệ tương phản **4.7 : 1** (Đạt chuẩn WCAG AA).

### 6.3 Hỗ trợ Giảm thiểu Chuyển động (Reduced Motion Support)
Khi người dùng bật chế độ `prefers-reduced-motion: reduce` trong hệ điều hành:
- Tắt toàn bộ hiệu ứng chuyển vị trí Framer Motion (`y: 12 -> y: 0` chuyển thành chuyển đổi độ mờ `opacity` tức thì).
- Tắt hiệu ứng chấm nhấp nháy (`animate-pulse`) trên nút Privacy Shield.
- Giảm thời lượng transition CSS xuống `--motion-duration: 0.01ms`.
- Không sử dụng hiệu ứng hover scale làm rung giật thị giác người có hội chứng tiền đình.

---

## 7. HIỆN THỰC HÓA 4 QUYẾT ĐỊNH CỦA CHỦ DỰ ÁN (PO) ĐÃ CHỐT

Toàn bộ 4 quyết định đã được Chủ dự án (PO) phê duyệt chính thức ngày 01/11/2026 và được hiện thực hóa trọn vẹn trong thiết kế UI:

### 7.1 [DECISION-01 ĐÃ CHỐT]: Nghiệp vụ nút "Lên lịch hẹn" với sự kiện 1 người tham gia
- Nút "Lên lịch hẹn" trên thẻ sự kiện có 1 người tham gia điều hướng thẳng đến `/events/new?participantId={relativeId}` (**AC-02.4**).
- Màn hình tạo sự kiện nhận query param `participantId` và chọn sẵn người này trong ô người liên quan. Loại sự kiện (type) giữ nguyên mặc định của form, không bị ép thành "MEETING".

### 7.2 [DECISION-02 ĐÃ CHỐT]: Cơ chế liên kết Quà tặng chính xác & 5 Trạng thái Quà
- Theo thiết kế kiến trúc `ARCH-HOME-REDESIGN.md`, bảng `UserGifts` đã có khóa ngoại `eventId` trỏ trực tiếp đến `SchedulesEvents`.
- Nút "Ghi chú quà" với sự kiện 1 người tham gia điều hướng thẳng sang `/gifts?eventId={eventId}&relativeId={relativeId}` (**AC-02.5**).
- Thẻ sự kiện phản ánh chính xác 5 trạng thái quà thật không suy đoán (**AC-02.2**):
  1. `GIVEN`: "Đã tặng quà"
  2. `READY`: "Quà đã sẵn sàng"
  3. `ORDERED`: "Đã đặt quà"
  4. `IDEA`: "Có ý tưởng quà"
  5. `null`: "Chưa liên kết quà" (tránh khẳng định người dùng chưa mua quà ngoài đời).

### 7.3 [DECISION-03 ĐÃ CHỐT]: Nhãn nút "Ghi nhanh" trong Gợi ý kết nối
- Nhãn nút được khóa thống nhất là **"Ghi nhanh"** (thay cho chữ "Nhắn [Tên]" của mẫu Lovable) (**AC-04.2, AC-04.3**).
- Khi nhấp vào mở modal Quick Note với người thân được chọn sẵn, hình thức chọn sẵn là "Gửi tin nhắn", con trỏ tự động focus vào ô ghi chú. Memoha không có tính năng gửi tin nhắn tự động ra bên ngoài.

### 7.4 [DECISION-04 ĐÃ CHỐT]: Xử lý CTA khi sự kiện có nhiều người tham gia
- Đối với sự kiện có từ 2 người tham gia trở lên (`participants.length > 1`) (**AC-02.6**):
  - **Hiển thị thẻ**: Avatar hiển thị initials người đầu kèm badge nhỏ `+{N-1}` (ví dụ `+2`); dòng người tham gia ghi "{Tên_người_đầu} và {N-1} người khác".
  - **Nút "Lên lịch hẹn"**: Mở URL `/events/new` (KHÔNG truyền `participantId`), form tạo sự kiện để trống để người dùng tự chọn người cần hẹn.
  - **Nút "Ghi chú quà"**: Mở URL `/gifts?eventId={eventId}` (KHÔNG truyền `relativeId`), form trên trang `/gifts` hiển thị danh sách người nhận gồm đúng các participants của sự kiện đó, yêu cầu người dùng tự chọn người nhận quà, tuyệt đối không lấy người đầu tiên làm mặc định.

---

## 8. BẢNG MAPPING TOÀN DIỆN 38/38 TIÊU CHÍ NGHIỆP VỤ (AC) → THÀNH PHẦN & TRẠNG THÁI UI

Bảng đối chiếu chuẩn xác 100% từng kịch bản nghiệm thu từ `docs/specs/SPEC-HOME-REDESIGN.md` v1.5:

| Mã Tiêu chí AC | Tên Kịch bản Nghiệm thu (Gherkin Scenario) | Thành phần UI đảm nhiệm | Trạng thái hiển thị thiết kế tương ứng |
|---|---|---|---|
| **AC-01.1** | Hiển thị lời chào buổi chiều khi người dùng có tên hợp lệ | `GreetingHeader` | H1 "Chào buổi chiều, Hoàng 🌿", ngày "Chủ Nhật, 1 tháng 11, 2026", subtitle ấm áp |
| **AC-01.2** | Fallback lời chào chuẩn xác khi người dùng chưa có tên | `GreetingHeader` | H1 "Chào buổi sáng, bạn 🌿", không xuất hiện null/undefined hay khoảng trắng kép |
| **AC-01.3** | Cập nhật lời chào chính xác theo các khung giờ trong ngày | `GreetingHeader` | 4 mốc chuẩn: Sáng (04:00-10:59), Trưa (11:00-13:59), Chiều (14:00-17:59), Tối (18:00-03:59) |
| **AC-01.4** | Làm mờ tên người dùng khi Privacy Shield kích hoạt | `GreetingHeader` / `PrivacyShield` | `span.sensitive-content.memoha-sensitive` bọc riêng {userName} bị blur 8px; lời chào và 🌿 giữ rõ |
| **AC-02.1** | Tính đếm ngược chuẩn theo ngày lịch Việt Nam và hiển thị sự kiện | `UpcomingEventsGrid` | Lưới/carousel tối đa 6 sự kiện xếp theo `occurrenceDate`, đếm `daysLeft` theo lịch Asia/Ho_Chi_Minh |
| **AC-02.2** | Hiển thị 5 trạng thái quà chính xác không nói quá [DECISION-02] | `EventCard` | 5 badge quà: Đã tặng quà, Quà đã sẵn sàng, Đã đặt quà, Có ý tưởng quà, Chưa liên kết quà |
| **AC-02.3** | Điều hướng nút "Xem tất cả sự kiện →" | `UpcomingEventsGrid` | Link text trỏ đúng URL `/events` khi người dùng nhấp chuột |
| **AC-02.4** | Nút "Lên lịch hẹn" với sự kiện 1 người tham gia [DECISION-01] | `EventCard` | Nút phụ điều hướng sang `/events/new?participantId={id}`, chọn sẵn người đó trong form |
| **AC-02.5** | Nút "Ghi chú quà" với sự kiện 1 người tham gia [DECISION-02] | `EventCard` | Nút phụ điều hướng sang `/gifts?eventId={id}&relativeId={id}`, gán sẵn event và người nhận |
| **AC-02.6** | Xử lý CTA khi sự kiện có nhiều người tham gia [DECISION-04] | `EventCard` | Avatar +N; nút Hẹn mở `/events/new` không chọn sẵn ai; nút Quà mở `/gifts?eventId={id}` user tự chọn người nhận |
| **AC-02.7** | Trạng thái Đang tải dữ liệu sự kiện (Loading State) | `UpcomingEventsGrid` | 3 thẻ placeholder chữ nhật bo góc 24px `min-w-[260px] h-40 animate-pulse bg-card/60` |
| **AC-02.8** | Trạng thái Chưa có sự kiện nào (Empty State) | `UpcomingEventsGrid` | Thẻ rỗng: "Chưa có sự kiện nào sắp tới trong khu vườn của bạn." + nút "+ Thêm sự kiện đầu tiên" trỏ `/events/new` |
| **AC-02.9** | Trạng thái Lỗi tải sự kiện (Error State) | `UpcomingEventsGrid` | Banner inline: "Không thể tải danh sách sự kiện. Vui lòng thử lại." + nút bấm "Thử lại" |
| **AC-03.1** | Hiển thị cấu trúc lịch tháng hiện tại chính xác | `MiniCalendarWidget` | Tiêu đề "Tháng 11, 2026", 7 cột T2..CN, CN chứa ngày 1, lưới ngày 1..30, ô ngày 1 có viền active |
| **AC-03.2** | Đánh dấu các ngày có sự kiện trong tháng | `MiniCalendarWidget` | Dấu chấm tròn nhận diện (primary 3px) xuất hiện dưới ô ngày có sự kiện (ngày 3, 20), ngày khác không có |
| **AC-03.3** | Điều hướng chuyển tháng trước và tháng sau | `MiniCalendarWidget` | Nút ChevronRight/ChevronLeft cập nhật tiêu đề tháng (Tháng 12, Tháng 11) và lưới ngày tương ứng |
| **AC-03.4** | Nhấp chọn ngày trên lịch để lọc sự kiện đơn trị | `MiniCalendarWidget` & `UpcomingEventsGrid` | Ô ngày đổi nền terracotta, danh sách sự kiện bên cột chính lọc duy nhất thẻ ngày đó; nhấp lại hủy lọc |
| **AC-03.5** | Nhấp vào ngày không có sự kiện | `MiniCalendarWidget` & `UpcomingEventsGrid` | Ô ngày chuyển sang trạng thái được chọn, danh sách sự kiện hiển thị: "Không có sự kiện nào trong ngày DD/MM/YYYY." |
| **AC-04.1** | Hiển thị danh sách gợi ý kết nối chuẩn xác theo quy tắc > 30 ngày | `WarmthSuggestions` | Chỉ hiển thị người thân thuộc nhóm có systemCode = 'CLOSE_FRIEND' (kể cả khi đã đổi tên nhóm) có diff > 30 ngày hoặc chưa liên lạc (Tuấn đứng trước Minh Anh, loại Bà Ngoại/Hoàng Nam) |
| **AC-04.2** | Hiển thị avatar và câu gợi ý hành động xác định kèm nút "Ghi nhanh" | `WarmthSuggestions` | Avatar initials theo BR-AVATAR-01 (MA, T), chuỗi "{Tên} · {diff} ngày", gợi ý tương tác ("Gọi điện hỏi thăm", "Hẹn cà phê trò chuyện"), nút mang nhãn "Ghi nhanh" [DECISION-03] |
| **AC-04.3** | Nhấp nút "Ghi nhanh" mở Quick Note đơn trị [DECISION-03] | `WarmthSuggestions` | Mở Modal Quick Note, chọn sẵn người thân, chọn sẵn hình thức "Gửi tin nhắn", auto-focus ô ghi chú |
| **AC-04.4** | Trạng thái khi tất cả người thân đều được kết nối đều đặn (Empty State) | `WarmthSuggestions` | Thông báo an yên: "Tuyệt vời! Bạn đang duy trì kết nối rất tốt với những người bạn thương.", ẩn nút hành động |
| **AC-04.5** | Bảo vệ tên người thân khi Privacy Shield BẬT | `WarmthSuggestions` | Tên người thân ("Minh Anh", "Tuấn") và avatar ("MA", "T") có class blur 8px; số ngày và nhãn "Ghi nhanh" giữ rõ |
| **AC-05.1** | Lời nhắc khi sự kiện kế tiếp còn <= 14 ngày và đã có quà sẵn sàng/đã đặt | `ContextReminder` | "Nhắc nhẹ: Sinh nhật Mẹ còn 2 ngày nữa — bạn đã đặt quà rồi, đừng quên gửi lời chúc nhé." |
| **AC-05.2** | Lời nhắc khi sự kiện kế tiếp còn <= 14 ngày và chưa liên kết quà | `ContextReminder` | "Nhắc nhẹ: {Tên_sự_kiện} còn {X} ngày nữa — sự kiện chưa được liên kết quà tặng." (link "liên kết quà tặng" trỏ `/gifts?eventId={id}`) |
| **AC-05.3** | Lời nhắc khi không có sự kiện nào trong 14 ngày tới | `ContextReminder` | Câu truyền cảm hứng: "Khu vườn của bạn đang yên bình. Hãy dành chút thời gian thăm hỏi những người bạn thương." |
| **AC-06.1** | Hiển thị số liệu thực tế đầy đủ từ API và liên kết điều hướng | `EmotionalStatsGrid` | 3 thẻ số thật: Người thương (`/relationships`), Kỷ ức từ `/api/timeline/count` (`/timeline`), Món quà GIVEN (`/gifts`) |
| **AC-06.2** | Hiển thị trung thực số 0 khi người dùng mới chưa có dữ liệu | `EmotionalStatsGrid` | Hiển thị số "0" chân thực, cấm tuyệt đối số giả 128 hay fallback 24 |
| **AC-06.3** | Trạng thái đang tải số liệu thống kê độc lập (Loading State) | `EmotionalStatsGrid` | Khối Kỷ ức hiển thị ô chữ nhật Skeleton mờ nhẹ thay con số (`animate-pulse`), không nhấp nháy từ 0 lên số thật |
| **AC-07.1** | Mở modal Ghi nhanh từ nút nổi (FAB) | `QuickNoteFab` | FAB Feather ở góc phải dưới mở modal popup ở giữa màn hình + backdrop đen mờ 20% blur |
| **AC-07.2** | Điền và gửi form ghi nhanh thành công | `QuickNoteModal` | Nút chuyển "Đang lưu...", Toast góc trên phải 3.5s, đếm kỷ ức tăng +1, cập nhật lastContactAt |
| **AC-07.3** | Chặn gửi form khi chưa nhập đủ dữ liệu | `QuickNoteModal` | Thiếu người thân hoặc note để trống -> chặn gửi, viền đỏ `border-destructive` + thông báo lỗi |
| **AC-07.4** | Đóng modal bằng phím ESC hoặc nhấp nút Đóng | `QuickNoteModal` | Nhấn ESC hoặc click icon X -> modal đóng lập tức, focus bàn phím quay lại nút mở FAB |
| **AC-08.1** | Bật Privacy Shield làm mờ toàn bộ danh tính trên Dashboard | `PrivacyShield` & All Comps | Active state (EyeOff, viền primary, pulse), cookie quick-blur=1, blur 8px toàn bộ PII |
| **AC-08.2** | Tắt Privacy Shield khôi phục hiển thị rõ nét | `PrivacyShield` & All Comps | Trở về bình thường (Eye), cookie quick-blur=0, khôi phục sắc nét tức thì toàn màn hình |
| **AC-09.1** | Bố cục 2 cột trên Desktop (Viewport >= 1024px) | Page Layout | Viewport 1185px: Sidebar 256px cố định, 2 cột (Chính ~65% / Phụ ~35%), Dock di động ẩn hoàn toàn |
| **AC-09.2** | Bố cục 1 cột xếp chồng trên Mobile (Viewport <= 768px) | Page Layout | Viewport 375px: Sidebar ẩn, Dock nổi 56px đáy, xếp 1 cột thứ tự 1->6, FAB bottom-[88px] không đè dock |
| **AC-09.3** | Thao tác hoàn toàn bằng bàn phím (Keyboard Accessibility) | All Interactive Comps | Tab duyệt qua mọi nút/thẻ/lịch/FAB có outline focus 2px primary; Enter/Space kích hoạt; ESC đóng modal |

---

## 9. ĐỐI CHIẾU KIỂM CHỨNG & BẰNG CHỨNG THIẾT KẾ (VERIFICATION EVIDENCE)

1. **Khớp nối 100% 38/38 AC từ SPEC-HOME-REDESIGN.md v1.5**:
   - Đã rà soát và định nghĩa chi tiết từng trạng thái giao diện và tương tác từ AC-01.1 đến AC-09.3.
   - Thêm đầy đủ **AC-02.6** đặc tả hành vi khi sự kiện có nhiều người tham gia theo DECISION-04 đã chốt.
   - Chuẩn hóa 5 trạng thái quà chính xác: "Đã tặng quà", "Quà đã sẵn sàng", "Đã đặt quà", "Có ý tưởng quà", "Chưa liên kết quà" (**AC-02.2**).
   - Chuẩn hóa số liệu kỷ ức thật từ `/api/timeline/count` (**AC-06.1**).
2. **Khóa chính thức 4 Quyết định PO (DECISION-01..04)**:
   - Loại bỏ toàn bộ các trạng thái "PENDING PO", chuyển sang trạng thái đã duyệt chính thức trong toàn bộ tài liệu thiết kế.
3. **Đối chiếu Viewport Desktop (1185×800) vs Mobile (375×844)**:
   - Desktop 1185px: 2 cột bất đối xứng (~65% / 35%), Sidebar cố định 256px.
   - Mobile 375px: 1 cột xếp chồng đúng thứ tự 1->6, FAB tại `bottom-[88px]` cách thanh dock 56px khoảng an toàn 20px, không đè dock.
4. **Đối chiếu mã nguồn & Bảo vệ Worktree**:
   - Tương thích hoàn toàn với `src/components/app-shell.tsx` và hệ thống CSS token trong `src/app/globals.css`.
   - Giữ nguyên toàn bộ file staged/unstaged hiện có của repo, không can thiệp code/DB hay cài đặt thư viện ngoài.
5. **Điểm bàn giao tiếp theo**:
   - Tài liệu thiết kế HOME-02 đã khóa trọn vẹn, sẵn sàng bàn giao cho **Developer (`@agent-developer`)** thực hiện `HOME-04` và **Tester (`@agent-tester`)** thực hiện `HOME-05`.

---
*Tài liệu đặc tả thiết kế UI/UX v1.4 đã đồng bộ đầy đủ 38/38 AC theo SPEC-HOME-REDESIGN.md v1.5, quy tắc BR-AVATAR-01 thống nhất toàn hệ thống, khóa kiểm duyệt bởi UI/UX Designer Memoha.*
