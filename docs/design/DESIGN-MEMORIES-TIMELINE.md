# DESIGN-MEMORIES-TIMELINE — Đặc tả Thiết kế Giao diện Ký Ức Memoha (Sợi chỉ nối những ngày thương)

- **Mã thiết kế**: `DESIGN-MEMORIES-TIMELINE`
- **Phiên bản**: v1.0 (Khóa thiết kế cho Sprint Ticket `tasks/TASK-MEMORIES-REDESIGN.md` — Task MEM-01)
- **Role chịu trách nhiệm**: Chuyên viên Thiết kế Giao diện & Trải nghiệm Người dùng (UI/UX Designer — `@agent-designer`)
- **Tài liệu & Căn cứ nghiệp vụ**:
  - Sprint Task Ticket: `tasks/TASK-MEMORIES-REDESIGN.md` (MEM-01, MEM-02, MEM-03)
  - Prototype trực quan tham chiếu: `https://memory-meetup-mingle.lovable.app/memories`
  - Ảnh chụp mẫu giao diện: `image.png` (`C:\Users\Admin\OpenBot\Shared\Transfers\10f70eae-d132-483a-9a37-f06b60515c3f\image.png`)
  - Route hiện hữu Memoha: `/timeline` tại file `src/app/(app)/timeline/page.tsx`
  - Kiểu dữ liệu & Query API: `src/features/timeline/types.ts`, `src/features/timeline/query.ts`, `src/app/api/timeline/route.ts`
  - Hệ thống App Shell & Tokens: `src/components/app-shell.tsx`, `src/app/globals.css`, `tailwind.config.ts`
- **Ranh giới thực thi (Scope & Non-negotiables)**:
  - Chỉ lập tài liệu đặc tả thiết kế, bảo toàn 100% mã nguồn hiện hữu và trạng thái Git working tree.
  - Giữ nguyên route sản phẩm `/timeline` (không đổi thành `/memories`), giữ nguyên dữ liệu thật từ API `/api/timeline` và `/api/relatives`.
  - Không sửa đổi cấu trúc Database hay API schema khi chưa có quyết định kiến trúc từ SA/PO.
  - Chuẩn hóa trên 2 độ phân giải mục tiêu: **Desktop 1374×900** và **Mobile 390px (iPhone reference)**.

---

## 1. TỔNG QUAN & NGUYÊN TẮC THIẾT KẾ (EXPERIENCE FIRST)

### 1.1 Triết lý thị giác: "Sợi chỉ nối những ngày thương" (Emotional Continuity)
Màn hình Ký Ức là trục ký ức sống động của Memoha — nơi ghi lại từng khoảnh khắc giản dị: một cuộc gọi hỏi thăm mẹ, một tin nhắn rủ chơi board game cùng bạn thân, hay bữa trưa ấm cúng ngày cuối tuần.
- **Không trôi tuột, không áp lực**: Khác với các dòng thời gian mạng xã hội (vốn thiết kế để cuộn vô tận gây kiệt quệ sự chú ý), dòng thời gian Memoha được thể hiện như một sợi chỉ thêu mềm mại, ziczac nhẹ nhàng qua từng cột mốc cảm xúc.
- **Hướng chảy tự nhiên của thời gian**: 
  - *Phía trên*: Các sự kiện sắp diễn ra trong tương lai gần (sắp tới).
  - *Phía dưới*: Các kỷ niệm, tương tác thân thương đã trôi qua trong quá khứ (đã qua).
- **Bộ lọc thời gian chủ động**: Cung cấp bộ chọn tháng và bộ lọc theo người thân giúp người dùng dễ dàng lật lại ký ức của từng tháng một cách tĩnh lặng, an yên.

---

### 1.2 Phân tích & Chuẩn hóa 2 Điểm Khác Biệt Quan Trọng (Discrepancy Resolution)

Trong quá trình đối chiếu giữa ảnh chụp prototype (`image.png`), route trực tiếp (`https://memory-meetup-mingle.lovable.app/memories`) và codebase Memoha (`src/app/(app)/timeline/page.tsx`), UI/UX ghi nhận và giải quyết dứt khoát 2 điểm sai khác sau:

#### 1.2.1 Bản Copy Tiêu đề Chính: Chọn "Sợi chỉ nối những ngày thương"
- **Hiện tượng**:
  - Một số phiên bản demo thử nghiệm hiển thị câu: *"Sợi chỉ nối những ngày thường"*.
  - Ảnh prototype thực tế, route live Lovable (`https://memory-meetup-mingle.lovable.app/memories`) và codebase hiện có (`src/app/(app)/timeline/page.tsx` dòng 86) đều hiển thị: **"Sợi chỉ nối những ngày thương"**.
- **Quyết định thiết kế**: **Chọn bản copy "Sợi chỉ nối những ngày thương"**.
- **Lý do**:
  1. *Khớp với tôn chỉ thương hiệu Memoha*: *"Một khu vườn nhỏ cho những người bạn thương"*.
  2. *Giá trị cảm xúc*: Chơi chữ tinh tế từ "ngày thường" (những ngày bình dị thường nhật) sang "ngày thương" (những ngày đong đầy yêu thương), tôn vinh trọn vẹn tinh thần Editorial Healing Garden.
  3. *Bảo toàn code hiện có*: Giữ nguyên chuỗi text đã có sẵn trong file `timeline/page.tsx` mà không gây hồi quy hay tranh chấp văn bản.

#### 1.2.2 Trạng thái Active trên Sidebar Navigation: Chọn "Ký Ức"
- **Hiện tượng**: Trong ảnh chụp prototype (`image.png`), mục menu **"Quà Tặng"** đang được tô chọn (active badge pill) dù toàn bộ nội dung hiển thị ở khung chính là trang Ký Ức.
- **Quyết định thiết kế**: **Hiển thị trạng thái active CHÍNH XÁC tại mục "Ký Ức" (`/timeline`)**.
- **Lý do**:
  1. Đây là lỗi trạng thái điều hướng cục bộ trong ảnh mockup (do chụp lại khi tab chuyển đổi chưa đồng bộ).
  2. Theo quy chuẩn kiến trúc App Shell của Memoha (`src/components/app-shell.tsx`), menu item tương ứng với pathname `/timeline` phải được kích hoạt active (`bg-primary-soft text-primary font-medium`).
  3. Giữ nguyên toàn bộ cấu trúc định tuyến và điều hướng, tuyệt đối không làm xáo trộn các trang khác ngoài phạm vi sprint.

---

## 2. DESIGN TOKENS & HỆ THỐNG QUY CHUẨN THỊ GIÁC

Hệ thống token kế thừa 100% từ `tailwind.config.ts`, `globals.css` của Memoha và các giá trị trích xuất chuẩn xác từ Lovable prototype:

### 2.1 Bảng màu Semantic Tokens

| Tên Token | Biến CSS / OKLCH Value | Giá trị Hex đại diện | Vai trò ngữ nghĩa (Semantic Usage) |
|---|---|---|---|
| `background` | `oklch(98.2% 0.006 75)` | `#FAF8F5` | Nền vải toàn trang (Warm Linen / Canvas) |
| `foreground` | `oklch(26% 0.02 150)` | `#252C27` | Màu chữ chính, tiêu đề card, nhãn tháng |
| `card` | `oklch(95.5% 0.01 75)` | `#F5F2EC` | Nền thẻ ký ức, nền ô chọn tháng, select filter |
| `border` | `oklch(91% 0.01 80)` | `#E8E3DA` | Viền thẻ ký ức, viền khung điều khiển tháng |
| `primary` | `oklch(65% 0.05 150)` | `#58735E` | Màu biểu tượng tiêu đề card, nốt timeline chính, nhãn KÝ ỨC |
| `primary-soft` / `secondary` | `oklch(93% 0.025 150)` | `#E6ECE7` | Nền nốt tròn timeline (`memory-node`), nền chip "cùng {Tên}" |
| `secondary-foreground` | `oklch(38% 0.05 150)` | `#3B4E41` | Màu chữ và icon trong nốt tròn và chip người thân |
| `timeline-thread` | `oklch(79% 0.035 150)` | `#B4C4B7` | Đường chỉ ziczac nét đứt (`4 5`) và đường nối ngang stem |
| `muted` | `oklch(95% 0.008 80)` | `#EFECE6` | Nền badge trạng thái "Đã qua" |
| `muted-foreground` | `oklch(52% 0.015 150)` | `#6E7B72` | Màu chữ ngày tháng, ghi chú mô tả, subtitle |
| `ring` / `focus` | `oklch(65% 0.05 150 / 0.4)` | `rgba(88, 115, 94, 0.4)` | Đường viền chỉ thị tiêu điểm bàn phím (Focus Ring 2px) |

---

### 2.2 Kiểu chữ (Typography Hierarchy)

- **Phông chữ Tiêu đề (Font Heading)**: `var(--font-heading)` / *Lora, Serif* hoặc *Be Vietnam Pro* thanh thoát.
- **Phông chữ Thân bài & Nhãn (Font Sans)**: `var(--font-sans)` / *Be Vietnam Pro, sans-serif*.

| Thành phần | Cỡ chữ / Line Height | Trọng số (Weight) | Màu sắc (Color) | Ghi chú & Tracking |
|---|---|---|---|---|
| **Eyebrow Tag** | 11px (`0.6875rem`) / 1rem | `font-semibold` (600) | `text-primary` | Chữ in hoa `KÝ ỨC`, `tracking-wider` |
| **Page Title (H1)** | 32px (`2rem`) / 1.25 | `font-semibold` (600) | `text-foreground` | *"Sợi chỉ nối những ngày thương"* (Mobile: 26px) |
| **Subtitle** | 14px (`0.875rem`) / 1.5 | `font-normal` (400) | `text-muted-foreground` | *"Phía trên là điều sắp đến, phía dưới là điều đã qua."* |
| **Month Switcher Label** | 13px (`0.8125rem`) / 1.25 | `font-medium` (500) | `text-foreground` | Căn giữa, `min-w-[114px]` (Mobile: 102px) |
| **Card Status** | 11px (`0.6875rem`) / 1 | `font-normal` (400) | `text-muted-foreground` | Bo tròn pill, padding `3px 8px` |
| **Card Date (<time>)** | 11px (`0.6875rem`) / 1 | `font-normal` (400) | `text-muted-foreground` | Định dạng: `DD thg MM, YYYY` |
| **Card Title (H2)** | 16px (`1rem`) / 1.4 | `font-semibold` (600) | `text-foreground` | Đi kèm Icon 17×17 phía trước |
| **Card Description** | 13px (`0.8125rem`) / 1.7 | `font-normal` (400) | `text-muted-foreground` | Khoảng cách dòng thoáng (leading-relaxed) |
| **Relative Chip** | 11px (`0.6875rem`) / 1 | `font-medium` (500) | `text-secondary-foreground` | Pill badge kèm icon Users 12×12 |

---

### 2.3 Bo góc (Border Radius) & Đổ bóng (Elevation)

- **Bo góc Thẻ (`memory-card`)**: `rounded-lg` (8px) chuẩn theo prototype Lovable, viền mảnh `border border-border/80`.
- **Bo góc Khung điều khiển & Badge**: `rounded-full` (`9999px`) cho bộ chọn tháng, ô select người thân, badge trạng thái và chip người thân.
- **Nốt tròn Timeline (`memory-node`)**: `rounded-full` đường kính 30px, viền 1px `border-timeline-thread`, lớp bóng hào quang nền `box-shadow: 0 0 0 5px var(--background)` giúp nốt nổi bật rõ ràng đè lên đường ziczac nét đứt.
- **Đổ bóng thẻ (`shadow-soft`)**: `box-shadow: 0 6px 20px -10px oklch(0.4 0.03 150 / 0.25)` — êm dịu, không gắt, tạo cảm giác thẻ giấy đặt nhẹ trên nền canvas.

---

## 3. THIẾT KẾ BỐ CỤC KHÔNG GIAN (WIREFRAME & LAYOUT ARCHITECTURE)

### 3.1 Bố cục Desktop (Chuẩn tham chiếu 1374×900)

Trên màn hình Desktop (Viewport tiêu chuẩn 1374×900, độ rộng nội dung chính `max-w-[1000px]` căn giữa):
- Cột bên trái là **Sidebar cố định 256px** (`app-shell`), mục **"Ký Ức"** ở trạng thái active.
- Khung nội dung chính (`memory-content`) chia làm 2 phần:
  1. **Khung Đầu trang Sticky (`memory-header`)**: 
     - Dính trên đỉnh khi cuộn (`sticky top-0 z-30`), nền mờ bán trong suốt `backdrop-blur-md bg-background/85 border-b border-border/40`.
     - Cụm trái: Eyebrow "KÝ ỨC", Tiêu đề "Sợi chỉ nối những ngày thương", Mô tả thời gian.
     - Cụm phải: Bộ chọn tháng pill `< Tháng 10, 2026 >` và Dropdown chọn người thân `Tất cả người thân v`.
  2. **Dòng thời gian Ziczac 3 Cột (`memory-timeline`)**:
     - Sử dụng CSS Grid 3 cột: `grid-template-columns: minmax(0, 1fr) 84px minmax(0, 1fr)`.
     - Cột giữa (84px): Chứa đường chỉ thêu nét đứt (`memory-thread`) và Nốt tròn icon (`memory-node`) đặt chính giữa (`calc(50% - 15px)`).
     - Hàng lẻ (1, 3, 5...): Thẻ Ký Ức nằm ở **Cột 1 (Trái)**, có cuống nối ngang (`::after`) vươn 42px sang phải nối vào nốt giữa.
     - Hàng chẵn (2, 4, 6...): Thẻ Ký Ức nằm ở **Cột 3 (Phải)**, có cuống nối ngang (`::after`) vươn 42px sang trái nối vào nốt giữa.

```
+------------------------------------------------------------------------------------------------------------------------+
| Memoha                                                                                        [o] Privacy Shield       |
+-------------------+----------------------------------------------------------------------------------------------------+
|                   |  KÝ ỨC                                                                                             |
| [ ] Góc Bình Yên  |  Sợi chỉ nối những ngày thương                        [<  Tháng 10, 2026  >]  [Tất cả người thân v] |
| [ ] Người Thương  |  Phía trên là điều sắp đến, phía dưới là điều đã qua.                                              |
| [*] Ký Ức (ACTIVE)|----------------------------------------------------------------------------------------------------|
| [ ] Quà Tặng      |                   (CỘT TRÁI)                       (TRỤC GIỮA)                   (CỘT PHẢI)        |
| [ ] Cài đặt       |                                                         |                                          |
|                   |   +---------------------------------+                   :                                          |
|                   |   | Đã qua              29 thg 10   |                   : (đường S nét đứt)                        |
|                   |   | 📞 Gọi điện                     |-----------------(📞)                                         |
|                   |   |                                 |   (cuống 42px)   |                                          |
|                   |   | 👥 cùng Lan                     |                   :                                          |
|                   |   +---------------------------------+                   :                                          |
|                   |                                                         :   (cuống 42px)  +----------------------+ |
|                   |                                                       (📞)----------------| Đã qua      27 thg 10| |
|                   |                                                         :                 | 📞 Gọi điện          | |
|                   |                                                         :                 | Mẹ kể vườn hoa cúc...| |
|                   |                                                         :                 | 👥 cùng Mẹ           | |
|                   |                                                         :                 +----------------------+ |
|                   |   +---------------------------------+                   :                                          |
|                   |   | Đã qua              24 thg 10   |                   :                                          |
|                   |   | 💬 Nhắn tin                     |-----------------(💬)                                         |
|                   |   | Nam gửi ảnh nhóm bạn...         |   (cuống 42px)   |                                          |
|                   |   | 👥 cùng Nam                     |                   :                                          |
|                   |   +---------------------------------+                   :                                          |
|                   |                                                         :   (cuống 42px)  +----------------------+ |
|                   |                                                       (☕)----------------| Đã qua      21 thg 10| |
|                   |                                                         :                 | ☕ Gặp mặt           | |
|                   |                                                         :                 | Bữa trưa giản dị...  | |
|                   |                                                         |                 | 👥 cùng Mẹ           | |
|                   |                                                                           +----------------------+ |
+-------------------+----------------------------------------------------------------------------------------------------+
```

---

### 3.2 Bố cục Mobile (Chuẩn tham chiếu 390px Viewport iPhone)

Trên màn hình Mobile (Viewport 390px):
- Sidebar được ẩn đi, sử dụng **Bottom Dock nổi 56px** ở chân trang (`src/components/app-shell.tsx`), icon Ký Ức ở trạng thái active.
- Chuyển toàn bộ cấu trúc ziczac 2 bên thành **Timeline 1 Cột Thẳng Đứng Dễ Đọc (Single-column Stream)**:
  - Header thu gọn: Tiêu đề 26px; các bộ lọc xếp thành hàng ngang co giãn tự nhiên: bộ chọn tháng chiếm khoảng `auto`, dropdown người thân `flex-1` co giãn lấp đầy bề ngang.
  - Không dàn thẻ sang 2 bên (tránh gây vỡ layout và tràn ngang `overflow-x`).
  - Toàn bộ hàng (`memory-row`) chuyển thành `display: block; padding-left: 42px`.
  - Trục đường chỉ nét đứt (`memory-thread`) nằm nép sát lề trái (`left: -30px`).
  - Nốt tròn icon (`memory-node`) neo tại vị trí `left: -2px; top: 34px`.
  - Toàn bộ thẻ Ký Ức đều nằm bên phải trục, cuống nối ngang (`::after`) đồng nhất vươn 30px về bên trái (`left: -30px; right: auto; width: 30px`).
  - Card padding giảm nhẹ còn `18px` để tối ưu không gian hiển thị văn bản trên màn hình hẹp.

```
+---------------------------------------+
| Memoha               [o] Privacy Sh.. |
+---------------------------------------+
| KÝ ỨC                                 |
| Sợi chỉ nối những ngày thương         |
| Phía trên là điều sắp đến...          |
|                                       |
| [< Tháng 10, 2026 >] [Tất cả ng... v] |
|---------------------------------------|
|  :                                    |
| (📞)---[ Đã qua             29 thg 10 ]|
|  :     [ 📞 Gọi điện                  ]|
|  :     [ 👥 cùng Lan                  ]|
|  :                                    |
| (📞)---[ Đã qua             27 thg 10 ]|
|  :     [ 📞 Gọi điện                  ]|
|  :     [ Mẹ kể vườn hoa cúc đang nở.. ]|
|  :     [ 👥 cùng Mẹ                   ]|
|  :                                    |
| (💬)---[ Đã qua             24 thg 10 ]|
|  :     [ 💬 Nhắn tin                  ]|
|  :     [ Nam gửi ảnh nhóm bạn và rủ.. ]|
|  :     [ 👥 cùng Nam                  ]|
|  :                                    |
|  |                                    |
|                                       |
|      [   Thanh điều hướng Dock   ]    |
+---------------------------------------+
```

---

## 4. CHI TIẾT CÁC THÀNH PHẦN GIAO DIỆN (COMPONENT SPECIFICATIONS)

### 4.1 Khung Tiêu Đề & Lời Dẫn (`MemoryHeader`)
- **Vị trí**: Đỉnh trang, dính khi cuộn (`sticky top-0 z-30`).
- **Nền & Hiệu ứng**: `bg-background/90 backdrop-blur-md border-b border-border/40 py-6 md:py-8`.
- **Thành phần**:
  1. `Eyebrow Tag`: `text-[11px] font-semibold text-primary uppercase tracking-wider mb-2`. Nội dung: *"KÝ ỨC"*.
  2. `H1 Title`: `text-2xl md:text-[32px] font-heading font-semibold text-foreground leading-tight`. Nội dung: *"Sợi chỉ nối những ngày thương"*.
  3. `Subtitle`: `text-xs md:text-sm text-muted-foreground mt-2`. Nội dung: *"Phía trên là điều sắp đến, phía dưới là điều đã qua."*.

---

### 4.2 Bộ Chọn Tháng & Bộ Lọc Người Thân (`MemoryFilters`)
- **Vị trí**: Nằm ngang hàng với tiêu đề ở Desktop (phía bên phải), nằm ngay dưới tiêu đề ở Mobile.
- **Cấu trúc & Kích thước**:
  1. **Bộ chọn tháng (`memory-month`)**:
     - Container dạng pill bo tròn hoàn hảo `rounded-full bg-card border border-border p-[3px] flex items-center shadow-xs`.
     - Nút lùi tháng (*Tháng trước*): Icon button tròn, kích thước 32×32px, icon `ChevronLeft` 16×16px, hover nhẹ `hover:bg-background/80`, `aria-label="Tháng trước"`.
     - Nhãn hiển thị tháng (`memory-month-label`): Căn giữa, `min-w-[114px]` (Mobile: `102px`), chữ `text-[13px] font-medium text-foreground`, thuộc tính `aria-live="polite"` để đọc ngày khi đổi tháng. Định dạng chuẩn tiếng Việt: *"Tháng MM, YYYY"* (ví dụ: *"Tháng 10, 2026"*).
     - Nút tiến tháng (*Tháng sau*): Icon button tròn, kích thước 32×32px, icon `ChevronRight` 16×16px, hover nhẹ `hover:bg-background/80`, `aria-label="Tháng sau"`.
  2. **Dropdown lọc người thân (`memory-person-filter`)**:
     - Thẻ select bo tròn pill `rounded-full bg-card border border-border px-3 text-[13px] font-medium text-foreground min-h-[40px] md:min-h-[42px] cursor-pointer appearance-none shadow-xs pr-8 relative`.
     - Icon mũi tên chỉ xuống `ChevronDown` 14×14px đặt tuyệt đối ở mép phải (`right-3 pointer-events-none text-muted-foreground`).
     - Tùy chọn đầu tiên: *"Tất cả người thân"*.
     - Các tùy chọn tiếp theo: Danh sách người thân lấy từ API `/api/relatives` theo định dạng tên thân mật/họ tên (ví dụ: *"Lan"*, *"Mẹ"*, *"Nam"*).

---

### 4.3 Trục Thời Gian Nét Đứt & Cuống Nối (`MemoryThread`)
- **Cơ chế hoạt động**:
  - Mỗi hàng thẻ (`memory-row`) chứa một đoạn đường cong SVG riêng biệt có chiều cao lấp đầy hàng (`height: 100%`), kết nối liền mạch từ đỉnh hàng xuống đáy hàng.
  - Hàng cuối cùng có chiều cao thu gọn còn `64px` để kết thúc trục chỉ gọn gàng, không bị thừa ra ngoài.
- **Quy chuẩn SVG**:
  - `viewBox="0 0 84 235"` với thuộc tính `preserveAspectRatio="none"`.
  - Thẻ `<path>`: Đường cong Bézier uốn lượn mềm mại:
    `d="M42 0 Q34 24 42 49 T42 117.5 T42 186 T42 235"`.
  - Đường nét đứt: `stroke-dasharray="4 5"`, độ dày `stroke-width="1.5px"`, màu `stroke: var(--timeline-thread)` (`#B4C4B7`).
  - Thuộc tính `vector-effect: non-scaling-stroke` đảm bảo nét vẽ luôn giữ đúng độ dày 1.5px kể cả khi hàng co giãn chiều cao theo nội dung ghi chú.
- **Cuống nối ngang (Connector Stem - `memory-card::after`)**:
  - Tạo bằng pseudo-element `::after` trên thẻ card.
  - Vị trí: `top: 48px; border-top: 1px solid var(--timeline-thread)`.
  - Chiều dài Desktop: `width: 42px` (nối từ mép card vào nốt giữa tại tâm cột 84px).
  - Chiều dài Mobile: `width: 30px` (nối từ mép trái card vào nốt neo ở lề trái).

---

### 4.4 Nốt Tròn Nhận Diện Loại Tương Tác (`MemoryNode`)
- **Vị trí**: Đặt chính giữa trục thời gian ở độ cao `top: 34px` (ngang tầm với tiêu đề thẻ card).
- **Quy cách hình khối**:
  - Đường kính: `30px × 30px`, bo tròn tuyệt đối `rounded-full`.
  - Nền: `bg-secondary` (`oklch(93% 0.025 150)` / `#E6ECE7`).
  - Viền: `1px solid var(--timeline-thread)`.
  - Hào quang đệm: `box-shadow: 0 0 0 5px var(--background)` giúp nốt che lấp đường nét đứt bên dưới, tạo cảm giác nốt xâu chuỗi trên sợi chỉ.
  - Lớp hiển thị: `z-index: 1`.
- **Quy tắc Ánh xạ Biểu Tượng (Icon Mapping Matrix)**:

| Loại Tương tác / Sự kiện (`item.type`) | Lucide Icon | Kích thước Icon | Ý nghĩa ngữ cảnh |
|---|---|---|---|
| **"Gọi điện"** / `CALL` | `Phone` (hoặc `PhoneCall`) | 14×14px | Cuộc gọi thoại, FaceTime hỏi thăm |
| **"Nhắn tin"** / `MESSAGE` | `MessageSquare` (hoặc `MessageCircle`) | 14×14px | Tin nhắn SMS, Zalo, trò chuyện thường nhật |
| **"Gặp mặt"** / `MEET` | `Coffee` (hoặc `HeartHandshake`, `Users`) | 14×14px | Hẹn cà phê, ăn trưa, gặp trực tiếp |
| **"Sự kiện"** / **"Sinh nhật"** / `EVENT` | `Calendar` (hoặc `Sparkles`) | 14×14px | Kỷ niệm ngày sinh, ngày đặc biệt |
| **Mặc định khác** / `NOTE` | `Sparkles` (hoặc `Clock`) | 14×14px | Ghi chú kỷ niệm cảm xúc bất chợt |

---

### 4.5 Thẻ Ký Ức (`MemoryCard`)
- **Khối bao quanh**: Thẻ HTML semantic `<article class="memory-card">`.
- **Quy cách**:
  - Nền: `bg-card` (`#F5F2EC`), viền mảnh `border border-border/80` (`#E8E3DA`).
  - Bo góc: `rounded-lg` (8px).
  - Đệm trong (Padding): `22px` ở Desktop, `18px` ở Mobile.
  - Chiều cao tối thiểu: `min-h-[164px]` đảm bảo tỷ lệ khối cân đối.
  - Đổ bóng: `shadow-soft` (`0 6px 20px -10px rgba(0,0,0,0.06)`).
  - Hiệu ứng tương tác: `hover:shadow-lift hover:-translate-y-0.5 transition-all duration-300`.
- **Cấu trúc nội dung 4 tầng**:
  1. **Tầng 1 - Siêu dữ liệu (`memory-meta`)**:
     - Phía trái: Badge trạng thái thời gian (`memory-status`):
       - Nếu thời gian đã diễn ra (`occurredAtUtc <= now`): Badge nhạt `bg-muted text-muted-foreground text-[11px] px-2 py-0.5 rounded-full` hiển thị *"Đã qua"*.
       - Nếu sự kiện trong tương lai (`occurredAtUtc > now`): Badge nổi bật `bg-primary-soft text-primary text-[11px] px-2 py-0.5 rounded-full font-medium` hiển thị *"Sắp tới"*.
     - Phía phải: Thời gian (`<time>`): `text-[11px] text-muted-foreground` hiển thị định dạng ngày tiếng Việt (ví dụ: *"29 thg 10, 2026"* hoặc *"21 thg 10, 2026"*).
  2. **Tầng 2 - Tiêu đề Loại Ký Ức (`memory-card-title`)**:
     - Thẻ H2 hiển thị tên hành động / tương tác: `text-base font-semibold text-foreground flex items-center gap-2 mt-3.5`.
     - Phía trước tiêu đề có icon loại tương tác (17×17px) cùng tone màu `text-primary`.
  3. **Tầng 3 - Ghi chú Kỷ niệm (`memory-description`)**:
     - Nếu `item.note` có nội dung: Hiển thị đoạn văn bản `text-[13px] text-muted-foreground leading-relaxed mt-2.5`.
     - Có gắn class `sensitive-content memoha-sensitive` để sẵn sàng làm mờ khi Privacy Shield bật.
  4. **Tầng 4 - Huy hiệu Người thân (`memory-badge`)**:
     - Pill badge bo tròn hoàn hảo đặt ở chân thẻ: `inline-flex items-center gap-1.5 mt-4 px-2.5 py-1 rounded-full bg-secondary text-secondary-foreground text-[11px] font-medium`.
     - Icon: `Users` (12×12px) hoặc `User`.
     - Văn bản: *"cùng {relativeName}"* (ví dụ: *"cùng Lan"*, *"cùng Mẹ"*, *"cùng Nam"*).
     - Tên người thân bọc trong class `sensitive-content memoha-sensitive`. Cho phép nhấp để điều hướng sang trang chi tiết người thân (`/relationships/{relativeId}`).

---

## 5. HỆ THỐNG TRẠNG THÁI GIAO DIỆN (UI STATES)

### 5.1 Trạng thái Đang tải (Loading Skeleton State)
- Khi đang fetch dữ liệu từ API `/api/timeline` hoặc khi chuyển tháng:
  - Header giữ nguyên hiển thị sắc nét.
  - Khung timeline hiển thị 3-4 hàng Skeleton so le trái/phải dọc theo trục nét đứt.
  - Thẻ Skeleton: Khối chữ nhật bo góc 8px `min-h-[164px] bg-card/60 animate-pulse border border-border/40 p-5.5`.
  - Bên trong thẻ skeleton gồm: 1 vạch pill trên đầu, 1 vạch tiêu đề đậm (chiều dài 40%), 2 dòng mô tả nhạt (chiều dài 80% và 60%), và 1 pill chip ở chân thẻ.
  - Các nốt tròn icon trên trục hiển thị hình tròn nhấp nháy xám nhạt `bg-secondary/60 animate-pulse`.

---

### 5.2 Trạng thái Rỗng theo Tháng / Bộ Lọc (Empty State)
- **Kịch bản 1: Không có ký ức nào trong tháng đang chọn**:
  - Xảy ra khi người dùng chuyển sang tháng chưa có hoạt động (ví dụ: chuyển sang Tháng 11 hoặc Tháng 09 không có dữ liệu).
  - Trục ziczac tạm ẩn, hiển thị khung thông báo trung tâm `rounded-3xl bg-card border border-border/60 p-12 text-center max-w-lg mx-auto my-12`:
    - Icon minh họa: Chiếc lá mầm `Sprout` hoặc đồng hồ cát `Clock` màu xanh nhạt `text-primary/70 h-10 w-10 mx-auto mb-3`.
    - Tiêu đề nhỏ: *"Chưa có khoảnh khắc nào trong Tháng {M}, {YYYY}."* (`text-sm font-medium text-foreground`).
    - Lời dẫn: *"Hãy ghi lại một cuộc gọi, tin nhắn hay lần gặp mặt để lưu giữ từng sợi nhớ yêu thương."* (`text-xs text-muted-foreground mt-1.5`).
    - Nút hành động: Nút pill `+ Ghi nhận tương tác` hoặc liên kết quay về tháng hiện tại.
- **Kịch bản 2: Tài khoản hoàn toàn mới chưa có bất kỳ dữ liệu nào**:
  - Thông báo: *"Chưa có khoảnh khắc nào được lưu lại. Hãy ghi lại một chút nhớ từ Trang chủ!"*.
  - Nút CTA: Nút bo tròn `bg-primary text-primary-foreground text-xs px-4 py-2 font-medium rounded-full` trỏ về `/home` (*Về Góc Bình Yên*).

---

### 5.3 Trạng thái Lỗi kết nối API (Error State)
- Khi API `/api/timeline` trả về lỗi (400, 500 hoặc mất kết nối mạng):
  - Hiển thị banner inline màu đất nung dịu `rounded-2xl bg-terracotta-soft/70 border border-terracotta/30 p-4 text-xs text-terracotta flex items-center justify-between my-6 max-w-xl mx-auto`.
  - Nội dung: *"Không thể tải dòng thời gian kỷ niệm. Vui lòng kiểm tra kết nối."*.
  - Nút hành động: Nút *"Thử lại"* (`underline font-semibold hover:text-destructive`) để gọi lại hàm fetch mà không cần tải lại toàn trang.

---

### 5.4 Cơ chế Bảo vệ Riêng tư (Instant Privacy Shield)

Khi tính năng Privacy Shield BẬT (`cookie memoha.quick-blur=1`):
- Áp dụng class `sensitive-content memoha-sensitive` kèm bộ lọc làm mờ 8px (`filter: blur(8px); transition: filter 0.2s ease`):
  1. **BẮT BUỘC LÀM MỜ**:
     - Tên người thân trong chip ở chân thẻ (*"cùng Lan"* -> chữ "Lan" bị làm mờ 8px).
     - Toàn bộ nội dung câu chuyện trong phần ghi chú mô tả (`memory-description`).
     - Tên người thân trong tiêu đề thẻ nếu tiêu đề có chứa tên riêng (ví dụ: *"Sinh nhật Mẹ"* -> "Mẹ" bị mờ).
     - Các tùy chọn tên người thân bên trong dropdown bộ lọc.
  2. **GIỮ HIỂN THỊ RÕ NÉT (KHÔNG LÀM MỜ)**:
     - Tiêu đề trang: *"Sợi chỉ nối những ngày thương"*.
     - Lời dẫn: *"Phía trên là điều sắp đến, phía dưới là điều đã qua."*.
     - Nhãn và các nút điều khiển tháng: *"< Tháng 10, 2026 >"*.
     - Nhãn trạng thái: *"Đã qua"*, *"Sắp tới"*.
     - Ngày tháng ghi nhận: *"29 thg 10, 2026"*.
     - Tên loại tương tác chung: *"Gọi điện"*, *"Nhắn tin"*, *"Gặp mặt"*.
     - Icon biểu tượng và cấu trúc trục thời gian ziczac.
- Khi Privacy Shield TẮT: Toàn bộ thông tin trở lại trạng thái sắc nét ngay lập tức.

---

## 6. QUY TẮC TƯƠNG TÁC & TIẾP CẬN (INTERACTION & ACCESSIBILITY - A11Y)

### 6.1 Điều hướng Bàn phím & Focus States
- **Duyệt tuần tự (Tab Order)**:
  1. Nút "Tháng trước" (ChevronLeft) -> Nhãn tháng -> Nút "Tháng sau" (ChevronRight).
  2. Dropdown "Lọc theo người thân".
  3. Duyệt tuần tự qua các thẻ Ký Ức (từ trên xuống dưới theo thứ tự thời gian).
  4. Các liên kết chi tiết người thân bên trong chip.
- **Vòng tiêu điểm chuẩn mực (Focus Ring)**:
  - Khi thao tác qua bàn phím (Tab), các nút điều khiển tháng và select có đường viền nét rõ:
    `outline: 2px solid var(--ring); outline-offset: 3px;` (hoặc Tailwind: `focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none`).
- **Phím tắt điều hướng tháng**:
  - Cho phép người dùng khi focus vào cụm chọn tháng dùng phím `ArrowLeft` để lùi 1 tháng và `ArrowRight` để tiến 1 tháng.

---

### 6.2 Hỗ trợ Trình đọc màn hình (Screen Reader & ARIA)
- Khung chọn tháng có thuộc tính phân nhóm: `role="group" aria-label="Lọc theo tháng"`.
- Nút lùi tháng có nhãn: `aria-label="Tháng trước" title="Tháng trước"`.
- Nút tiến tháng có nhãn: `aria-label="Tháng sau" title="Tháng sau"`.
- Nhãn tháng có thuộc tính tự động thông báo khi thay đổi: `aria-live="polite"`.
- Select người thân có nhãn: `aria-label="Lọc theo người thân"`.
- Trục thời gian nét đứt và các nốt tròn icon mang tính chất trang trí thị giác được gắn `aria-hidden="true"` để tránh làm rối trình đọc màn hình.
- Thẻ Ký Ức sử dụng semantic element `<article>`, ngày tháng bọc trong `<time datetime="YYYY-MM-DD">`.

---

### 6.3 Hỗ trợ Giảm chuyển động (Prefers Reduced Motion)
- Khi hệ điều hành bật chế độ `prefers-reduced-motion: reduce`:
  - Vô hiệu hóa hiệu ứng trượt bay (`transform: translateY`) khi cuộn vào tầm nhìn.
  - Thẻ ký ức hiển thị trực tiếp với độ trong suốt 100% (`opacity: 1`), loại bỏ chuyển động `transition: transform`.
  - Hiệu ứng hover nhấc nhẹ thẻ (`hover:-translate-y-0.5`) được tắt bỏ.

---

## 7. ĐỐI CHIẾU THAY ĐỔI VỚI HIỆN TRẠNG & BÀN GIAO KỸ THUẬT (HANDOFF CHECKLIST)

### 7.1 Bảng So sánh Hiện trạng (`src/app/(app)/timeline/page.tsx`) vs Thiết kế Mới

| Hạng mục | Hiện trạng trong Codebase (`timeline/page.tsx`) | Thiết kế Mới theo Prototype Lovable (`DESIGN-MEMORIES-TIMELINE`) |
|---|---|---|
| **Route & Đường dẫn** | `/timeline` | Giữ nguyên `/timeline` (Không đổi theo route demo `/memories`) |
| **Active Nav trên Sidebar** | Active đúng `/timeline` ("Ký Ức") | Giữ nguyên active "Ký Ức", loại bỏ lỗi highlight "Quà Tặng" của ảnh mockup |
| **Tiêu đề trang (H1)** | Gộp tiêu đề cũ: *"Dòng thời gian · Sợi chỉ nối những ngày thương"* | Chuẩn hóa gọn gàng theo Lovable: *"Sợi chỉ nối những ngày thương"* |
| **Bộ chọn tháng** | **CHƯA CÓ** (Chỉ có dropdown lọc người thân) | **BỔ SUNG** cụm pill `< Tháng MM, YYYY >` có nút lùi/tiến và lọc client-side |
| **Trục thời gian nét đứt** | 1 thẻ SVG khổng lồ đơn lẻ vẽ từ trên xuống dưới (`h-full`) | Mỗi hàng (`memory-row`) có 1 đoạn SVG riêng uốn lượn liên tục, hàng cuối cao 64px |
| **Nốt tròn icon trên trục** | **CHƯA CÓ** (Chỉ có đường uốn không có nốt) | **BỔ SUNG** nốt tròn 30×30px có icon tương tác (Phone, Message, Coffee, Calendar...) |
| **Cuống nối ngang (Stem)** | **CHƯA CÓ** (Thẻ nằm lơ lửng cạnh đường cong) | **BỔ SUNG** cuống nối ngang 42px (`::after`) nối từ mép thẻ vào nốt tâm trục |
| **Bo góc thẻ Ký Ức** | Bo góc tròn lớn `rounded-3xl` (24px) | Bo góc thẻ gọn gàng `rounded-lg` (8px) viền mảnh theo đúng prototype Lovable |
| **Header thẻ Ký Ức** | Huy hiệu "Sắp tới/Đã qua" + Ngày tháng | Giữ nguyên cấu trúc: Badge trạng thái + `<time>` định dạng ngày tiếng Việt |
| **Huy hiệu người thân** | Dòng chữ text đơn giản: *"cùng Lan"* | Pill badge nổi mềm mại `rounded-full bg-secondary` kèm icon `Users` 12×12px |
| **Mobile Responsive** | Hiện tại ép ziczac thu nhỏ dễ vỡ layout | Timeline 1 cột thẳng đứng bên phải trục, nốt lệch trái, không tràn ngang |
| **Bảo vệ dữ liệu & API** | Đang gọi `/api/timeline` và `/api/relatives` | Giữ nguyên 100% API contract và Privacy Shield |

---

### 7.2 Danh mục Bàn giao cho Developer (MEM-02 Checklist)

1. **Khung Đầu trang & Điều khiển**:
   - [ ] Cập nhật H1 thành duy nhất: *"Sợi chỉ nối những ngày thương"*, giữ Eyebrow *"KÝ ỨC"* và Subtitle *"Phía trên là điều sắp đến, phía dưới là điều đã qua."*.
   - [ ] Bổ sung state `currentMonth` (kiểu Date) khởi tạo bằng tháng hiện tại (hoặc tháng của ký ức gần nhất).
   - [ ] Thêm component bộ chọn tháng pill (`memory-month`) với 2 nút Chevron lùi/tiến tháng.
   - [ ] Lọc danh sách ký ức hiển thị theo tháng đang chọn kết hợp với người thân đang chọn (xử lý client-side trên tập items tải về, không sửa API backend).
2. **Hệ thống Lưới Ziczac & Nốt Trục**:
   - [ ] Tách layout danh sách thành các `memory-row` dạng CSS Grid 3 cột ở Desktop và 1 cột ở Mobile.
   - [ ] Render nốt tròn `memory-node` (30×30px, icon 14px) ánh xạ theo `item.type`:
     - Phone: "Gọi điện"
     - MessageSquare: "Nhắn tin"
     - Coffee / HeartHandshake: "Gặp mặt"
     - Calendar / Sparkles: Khác / Sự kiện
   - [ ] Thêm đường nối ngang (`::after` 42px desktop, 30px mobile).
   - [ ] Thêm đoạn cong SVG nét đứt (`memory-thread`) cho từng hàng, hàng cuối cùng kết thúc ở `64px`.
3. **Thẻ Ký Ức (`memory-card`)**:
   - [ ] Đổi bo góc sang 8px (`rounded-lg`), đệm trong 22px (mobile 18px).
   - [ ] Chuẩn hóa icon phía trước tiêu đề card (17×17px).
   - [ ] Chuẩn hóa chip người thân ở chân thẻ: pill badge bo tròn, icon Users 12×12px, nền `bg-secondary`.
4. **Bảo mật & Tiếp cận (A11y & Privacy)**:
   - [ ] Gắn đầy đủ class `sensitive-content memoha-sensitive` cho tên người thân, ghi chú mô tả và tiêu đề card riêng tư.
   - [ ] Thiết lập đầy đủ thuộc tính ARIA: `role="group"`, `aria-label`, `aria-live="polite"`, `aria-hidden="true"` cho decorative SVG.
   - [ ] Đảm bảo outline focus 2px cho thao tác phím Tab.
5. **Kiểm tra Viewport**:
   - [ ] Kiểm thử hiển thị hoàn hảo ở Desktop 1374×900: Trục giữa cân đối, thẻ xen kẽ nhịp nhàng.
   - [ ] Kiểm thử hiển thị hoàn hảo ở Mobile 390px: 1 cột thẳng hàng, không tràn ngang (`overflow-x = hidden`).

---
*Tài liệu đặc tả thiết kế UI/UX MEM-01 hoàn tất, căn cứ chặt chẽ theo prototype Lovable và yêu cầu sản phẩm Memoha; sẵn sàng chuyển giao cho Developer (`@agent-developer`) triển khai MEM-02.*
