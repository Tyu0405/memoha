# TÀI LIỆU ĐẶC TẢ THIẾT KẾ UI/UX: TỐI ƯU MÀN SỰ KIỆN, DRAWER TẠO MỚI, QUẢN LÝ LOẠI DỊP & TÁI CẤU TRÚC CÀI ĐẶT (EVT-06-UX)

- **Mã công việc (Sprint Task)**: `EVT-06-UX` (Kế thừa: `EVT-05`, tham chiếu: `EVT-06-BA`, chuẩn bị bàn giao cho `EVT-06-SA`, `EVT-06-DEV`, `EVT-06-QA`)
- **Tài liệu tham chiếu chuẩn**:
  - Đặc tả nghiệp vụ BA: [SPEC-EVENTS-UX-TYPES.md](file:///D:/Project_hoangdn/memoha/docs/specs/SPEC-EVENTS-UX-TYPES.md) **v1.2** (10 User Stories, 27 Acceptance Criteria, 16 Business Rules, khóa 100% 3 quyết định PO)
  - Kế hoạch Sprint: [TASK-EVENTS-UX-TYPES.md](file:///D:/Project_hoangdn/memoha/tasks/TASK-EVENTS-UX-TYPES.md)
  - Đặc tả thiết kế tiền nhiệm: [DESIGN-EVENTS-GIFTS.md](file:///D:/Project_hoangdn/memoha/docs/design/DESIGN-EVENTS-GIFTS.md)
  - Hướng dẫn thiết kế chung: [AGENTS.md](file:///D:/Project_hoangdn/memoha/AGENTS.md) & Design Tokens (`src/app/globals.css`, `tailwind.config.ts`)
- **Trạng thái tài liệu**: Hoàn tất đặc tả thiết kế **v1.2** (Đã đồng bộ trọn vẹn 3 quyết định chính thức của PO ngày 02/11/2026 và ma trận 27/27 AC)
- **Tác giả**: UI/UX Specialist (`@agent-designer`)

---

## 1. TỔNG QUAN & BA QUYẾT ĐỊNH CHÍNH THỨC CỦA CHỦ DỰ ÁN (PO DECISIONS)

### 1.1 Hiện thực hóa 3 Quyết định Chính thức của PO (ĐÃ KHÓA 100%)
1. **PO-DECISION-01 (Cấu hình Gmail Hệ thống & Phân quyền Admin vs User)**:
   - **Tài khoản Quản trị viên (`app_role === 'CATALOG_ADMIN'`)**: Phân khu 2 tại `/settings` hiển thị form cấu hình hộp thư gửi chung của hệ thống: `senderEmail`, `senderName`, `appPassword` (masked `type="password"`, placeholder `••••••••` hoặc rỗng khi sửa, tuyệt đối không render secret cũ ra client DOM/API/logs). Cung cấp nút *"Lưu cấu hình Gmail"* và nút *"Gửi email thử nghiệm"* với phản hồi trạng thái Lưu/Lỗi/Đổi secret rõ ràng.
   - **Người dùng thông thường (`app_role === 'USER'`)**: Ẩn hoàn toàn form nhập credentials để loại bỏ rủi ro lộ bí mật. Người dùng thường chỉ nhìn thấy dòng trạng thái dịch vụ: `🟢 Dịch vụ gửi thông báo Gmail: Đang hoạt động` và cấu hình các mốc số ngày nhắc trước (1 đến 90 ngày).
2. **PO-DECISION-02 (Phạm vi Thông tin Tài khoản tại Cài đặt)**:
   - **Chỉ cho phép chỉnh sửa Tên hiển thị (`name`)**: Độ dài từ 1 đến 255 ký tự sau trim, có nút Lưu và Hủy, kiểm tra tính hợp lệ chặt chẽ.
   - **Email đăng nhập, Vai trò (`app_role`) và Ngày tạo tài khoản chỉ hiển thị ở chế độ xem (Read-only)**: Email gắn badge "Đã xác minh", vai trò gắn badge "Thành viên"; không hỗ trợ đổi email hoặc mật khẩu trong đợt này để bảo vệ toàn vẹn kiến trúc Better-Auth.
3. **PO-DECISION-03 (Chặn xóa Loại dịp đang có sự kiện - Bỏ hoàn toàn cơ chế Auto-remap sang OTHER)**:
   - **Chặn tuyệt đối thao tác xóa loại dịp tùy chỉnh nếu loại đó đang có ít nhất 1 sự kiện sử dụng** (`usedEventsCount > 0`).
   - Hệ thống hiển thị hộp thoại cảnh báo: *"Không thể xóa loại dịp '{Tên}' vì đang có {count} sự kiện sử dụng. Vui lòng chuyển các sự kiện này sang loại khác trước khi xóa."* Nút xác nhận xóa bị vô hiệu hóa.
   - **Tuyệt đối không tự động chuyển (remap) sự kiện sang `OTHER`** để bảo toàn 100% ý định phân loại ban đầu của người dùng.
   - Xóa loại dịp rỗng (`usedEventsCount === 0`) diễn ra nhanh chóng, an toàn.

---

### 1.2 Tầm nhìn Trải nghiệm Người dùng (Experience First)
Sprint `EVT-06` đưa trải nghiệm quản lý ngày kỷ niệm trên Memoha lên chuẩn mực tinh tế và gọn gàng:
1. **Dọn dẹp Không gian & Xóa Banner Thừa (Clean Canvas)**: Gỡ bỏ vĩnh viễn banner màu hồng `.event-reminders` trên `/events`. Trả lại khoảng thở tự nhiên cho danh sách sự kiện, đưa cài đặt nhắc email về đúng không gian quản trị hệ thống tại `/settings`.
2. **Nâng tầm Thẻ Sự kiện (Polished Event Cards)**: Biến các dòng sự kiện thô thành Card bo góc mềm mại (`rounded-2xl md:rounded-3xl`), hiệu ứng nhấc tinh tế `translateY(-4px)` cùng độ đổ bóng `shadow-lg` trong `300ms`. Mọi vùng tương tác trên thẻ đều gắn liền với hành động click thật sự (mở hồ sơ người thân, gỡ quà, đánh dấu hoàn thành), không tạo ảo giác click giả.
3. **Nhịp điệu Chuyển động Mượt mà (Staggered Animation)**: Khi tải trang hoặc thay đổi bộ lọc thời gian, các thẻ sự kiện xuất hiện tuần tự (stagger delay ~100ms) kết hợp trượt nhẹ lên (slide-up) và mờ dần (fade-in), mang lại cảm giác sống động, ấm áp. Tôn trọng tuyệt đối `prefers-reduced-motion` của người dùng.
4. **Trải nghiệm Tạo mới Tức thì (Side Drawer & Micro-interactions)**:
   - Nút `+ Thêm sự kiện` có phản hồi nhấn ngắn gọn (short loading state), không spinner vô hạn.
   - Form tạo mới mở mượt mà dưới dạng Drawer trượt từ cạnh phải với nền mờ `backdrop-blur-sm`, hỗ trợ đầy đủ bẫy tiêu điểm (Focus Trap) và phím `Escape`.
   - Floating label chuẩn HTML, Accordion chọn ngày trực quan theo kiểu lặp và Tag người liên quan chuyển động mượt mà từ `+` sang `✓` kèm phóng to nhẹ.
   - Vẫn bảo toàn đường dẫn trực tiếp `/events/new` cho bookmark và liên kết sâu.
5. **Cá nhân hóa Loại Dịp Lễ (Dynamic Occasion Types CRUD)**: Popup "Loại dịp lễ" quản lý linh hoạt: bảo vệ tuyệt đối 5 loại mặc định, cho phép người dùng tự do thêm/sửa/xóa loại dịp riêng theo `PO-DECISION-03`.
6. **Tối ưu Hóa Luồng Chuẩn bị Dịp Lễ (Navigation Re-order)**: Đặt tab **Quà Tặng** ngay dưới tab **Sự kiện/dịp lễ** trên cả Sidebar Desktop và Mobile Dock, liên kết tự nhiên tư duy: *Nhớ ngày đặc biệt → Chuẩn bị quà tặng chu đáo*.
7. **Tái cấu trúc Toàn diện Trang Cài đặt `/settings`**: Gom các tính năng thành 4 phân khu thẩm mỹ, hỗ trợ chỉnh sửa Tên hiển thị (PO-DECISION-02), cấu hình các mốc ngày nhắc trước 1-90 ngày và quản lý Gmail Sender an toàn cho Admin (PO-DECISION-01).

---

## 2. DESIGN TOKENS & QUY CHUẨN THỊ GIÁC MEMOHA

Kế thừa trực tiếp hệ thống token của Memoha (`tailwind.config.ts`, `src/app/globals.css`):

### 2.1 Bảng màu Ngữ nghĩa (Semantic Color Tokens)

| Token Name | OKLCH / Hex Value | Ứng dụng ngữ nghĩa trong EVT-06 |
|---|---|---|
| `background` | `oklch(98.2% 0.006 75)` / `#FAF8F5` | Nền toàn trang (Vanilla Canvas ấm áp) |
| `foreground` | `oklch(31% 0.012 160)` / `#2D312E` | Màu chữ chính, tiêu đề h1/h2, tên sự kiện, nhãn floating label |
| `card` | `oklch(95.5% 0.01 70)` / `#F3EFEA` | Nền thẻ sự kiện, nền Drawer, nền 4 phân khu `/settings` |
| `primary` | `oklch(65% 0.05 150)` / `#58735E` | Sage Green: nút primary, viền focus ring, trạng thái tag đã chọn `✓` |
| `primary-foreground` | `oklch(98.5% 0.005 75)` / `#FDFBF7` | Màu chữ/icon trên nền primary |
| `primary-soft` | `oklch(65% 0.05 150 / 0.14)` / `#E8EFE9` | Nền tag đã chọn, badge số lượng, nền mốc ngày nhắc trước |
| `terracotta` | `oklch(71% 0.1 35)` / `#915847` | Điểm nhấn đất nung: cảnh báo kiêng kỵ (Taboo), icon gỡ quà, nút cảnh báo chặn xóa |
| `terracotta-soft` | `oklch(71% 0.1 35 / 0.15)` / `#FCEEEA` | Nền cảnh báo taboo, nền hộp thoại chặn xóa loại dịp đang dùng |
| `muted` | `oklch(94% 0.01 70)` / `#EFEAE4` | Nền input, border phân cách nhẹ, tag chưa chọn |
| `muted-foreground` | `oklch(52% 0.012 160)` / `#5C6460` | Nhãn floating label khi chưa focus, placeholder, phụ đề |
| `border` | `oklch(31% 0.012 160 / 0.08)` | Viền hairline bao quanh card, input và drawer |
| `ring` | `oklch(65% 0.05 150)` | Focus ring 2px, offset 2px cho bàn phím a11y |

### 2.2 Quy chuẩn Chuyển động & Đổ bóng (Motion & Elevation Tokens)

| Token / Class | Giá trị / Thuộc tính CSS | Mục đích sử dụng |
|---|---|---|
| `shadow-soft` | `0 1px 2px oklch(.../0.04), 0 8px 24px -12px oklch(.../0.12)` | Độ đổ bóng tĩnh của thẻ sự kiện và card settings |
| `hover:shadow-lg` | `0 10px 25px -5px rgba(0,0,0,0.08), 0 8px 10px -6px rgba(0,0,0,0.04)` | Độ đổ bóng khi hover chuột qua thẻ sự kiện |
| `hover:-translate-y-1` | `transform: translateY(-4px)` | Nâng nhẹ thẻ sự kiện lên 4px khi hover/focus |
| `transition-card` | `transition: transform 300ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 300ms ease` | Chuyển đổi mượt mà 300ms chuẩn Apple/Emil |
| `stagger-delay` | `animation-delay: calc(var(--index) * 100ms)` | Độ trễ so le 100ms giữa các thẻ khi xuất hiện |
| `drawer-transition` | `transition: transform 320ms cubic-bezier(0.16, 1, 0.3, 1)` | Trượt Drawer từ phải vào êm dịu, không giật cục |

---

## 3. THIẾT KẾ ĐIỀU HƯỚNG MỚI (NAVIGATION RE-ORDER)

Nhằm tối ưu hóa tư duy người dùng "Lên lịch sự kiện → Lên kế hoạch chuẩn bị quà", thứ tự menu được chuẩn hóa trên cả 2 nền tảng:

### 3.1 Thứ tự Menu Chuẩn hóa (Desktop Sidebar & Mobile Dock)
```
1. 🌿 Góc Bình Yên        (/home)
2. 👥 Người Thương         (/relationships)
3. 📅 Sự kiện/dịp lễ      (/events)
4. 🎁 Quà Tặng            (/gifts)       <--- CHUYỂN LÊN NGAY DƯỚI SỰ KIỆN
5. ⏰ Ký Ức               (/timeline)
6. ⚙️ Cài đặt             (/settings)
```

### 3.2 Bố cục Desktop Sidebar (256px Fixed)
- Chiều rộng `w-64` (256px), cố định mép trái `h-screen sticky top-0`.
- Tab `Quà Tặng` (`icon Gift`) được đặt tại vị trí thứ 4, ngay dưới `Sự kiện/dịp lễ`.
- Trạng thái Active được áp dụng chính xác cho từng route (`bg-background text-foreground shadow-xs font-semibold`).

### 3.3 Bố cục Mobile Dock (375px Viewport)
- Thanh Dock nổi cố định đáy màn hình `fixed bottom-3 inset-x-3 z-40 max-w-md mx-auto rounded-2xl bg-card/90 backdrop-blur-md border border-border/80 shadow-soft`.
- Lưới 6 cột đối xứng (`grid grid-cols-6 gap-0.5 p-1`):
  ```
  +-------------------------------------------------------------+
  |  [ 🌿 ]    [ 👥 ]    [ 📅 ]    [ 🎁 ]    [ ⏰ ]    [ ⚙️ ]  |
  | Bình Yên   Thương   Sự kiện     Quà      Ký Ức    Cài đặt   |
  +-------------------------------------------------------------+
  ```
- Mỗi nút đảm bảo Touch Target $\ge 44 \times 44\text{px}$, nhãn text ngắn gọn `text-[10px]`.
- **Bảo toàn 100% lối vào "Cài đặt"**: Tuyệt đối không cắt bớt mục (loại bỏ lệnh `slice(0, 4)` cũ), không tràn ngang ở 375px (`AC-07.2`).

---

## 4. ĐẶC TẢ MÀN DANH SÁCH SỰ KIỆN `/events` (OPTIMIZED EVENTS PAGE)

### 4.1 Bố cục Tổng thể & Gỡ bỏ Banner Nhắc Lịch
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
| 🎁 Quà Tặng     +-----------------------------------------------------------------------------------------------------------------+
|                 |  [DANH SÁCH CARD BO GÓC - STAGGER ~100MS - HOVER NÂNG 4PX - KHÔNG CÒN BANNER HỒNG]                             |
| ⏰ Ký Ức        |                                                                                                                 |
|                 |  +-------------------------------------------------------+  +-------------------------------------------------+ |
| ⚙️ Cài đặt       |  | CARD: Sinh nhật Ba                     [Sinh nhật]    |  | CARD: Kỷ niệm 5 năm              [Ngày kỷ niệm] | |
|                 |  | Lần tới: 18/11/2026 (Còn 16 ngày)                     |  | Lần tới: 20/12/2026 (Còn 48 ngày)               | |
|                 |  | Người liên quan: [👤 Ba]                              |  | Người liên quan: [👤 Ba]  [👤 Linh]             | |
|                 |  | ----------------------------------------------------- |  | ----------------------------------------------- | |
|                 |  | 🎁 Khăn len (Ba) [Ý tưởng]                [🔗 Gỡ quà] |  | 🎁 Sách hay (Linh) [Đã đặt]         [🔗 Gỡ quà] | |
|                 |  | 🔔 1 mốc nhắc                  [Đánh dấu đã diễn ra] |  | 🔔 2 mốc nhắc               [Đánh dấu đã diễn ra] | |
|                 |  +-------------------------------------------------------+  +-------------------------------------------------+ |
|                 |                                                                                                                 |
+-----------------+-----------------------------------------------------------------------------------------------------------------+
```

- **Xóa Vĩnh viễn Banner Hồng (`AC-01.1`)**: Xóa toàn bộ khối `.event-reminders` ("Nhắc qua email đang bật/tắt" cùng nút toggle và thông điệp lưu). Trang `/events` hoàn toàn sạch sẽ, thoáng đãng.
- **Header Thanh thoát**: Giữ nguyên Eyebrow, Tiêu đề h1, Nút `Loại dịp lễ` và Nút `+ Thêm sự kiện`.

---

### 4.2 Thẻ Sự kiện Tương tác (Polished Interactive Event Card - AC-02)

#### 1. Đặc tả Thị giác & Phản hồi Hover/Focus (`AC-02.1`):
- **Container**: `rounded-2xl md:rounded-3xl bg-card border border-border/80 p-5 md:p-6 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-lg focus-within:-translate-y-1 focus-within:shadow-lg focus-within:ring-2 focus-within:ring-primary/30`.
- **Bán kính bo góc**: `rounded-2xl` (16px trên mobile), `rounded-3xl` (24px trên desktop $\ge 768\text{px}$).
- **Quy luật Chuyển động**: Khi con trỏ rê qua thẻ hoặc phím Tab chuyển tiêu điểm vào phần tử trong thẻ:
  - Thẻ dịch chuyển lên trên đúng 4px: `transform: translateY(-4px)`.
  - Độ đổ bóng mở rộng mềm mại: `box-shadow: 0 10px 25px -5px rgba(0,0,0,0.08), 0 8px 10px -6px rgba(0,0,0,0.04)`.
  - Thời gian phản hồi: đúng `300ms` với gia tốc tự nhiên `ease-out`.

#### 2. Nguyên tắc "Click Thật sự" (Real Click Affordance - `AC-02.2`):
- **Tuyệt đối không bọc toàn bộ Card thành một thẻ `<a>` ảo**: Tránh tình trạng click nhầm khi người dùng muốn chọn người thân hoặc thao tác quà.
- **Các vùng tương tác độc lập, rõ ràng**:
  1. *Chip Người liên quan*: Nhấp vào tên người thân (vd: `Ba`, `Linh`) điều hướng chính xác sang trang hồ sơ `/relationships/{id}`.
  2. *Nút Gỡ quà (`🔗 Gỡ quà`)*: Icon nút nhỏ gọn cạnh món quà, nhấp vào kích hoạt gỡ quà tức thì (`eventId = null`) với toast thông báo nhẹ nhàng, không rời trang.
  3. *Nút Ghi chú quà / Gắn thêm quà*: Nhấp mở trực tiếp form tại `/gifts?eventId=...`.
  4. *Nút Đánh dấu đã diễn ra*: Nhấp gọi API complete, nút chuyển sang badge tĩnh `Đã lưu vào dòng thời gian` và vô hiệu hóa (`disabled`).

---

### 4.3 Chuyển động Xuất hiện So le (Stagger Animation - AC-03)

#### 1. Quy tắc Hoạt họa So le (`AC-03.1`):
- Khi tải trang lần đầu hoặc khi người dùng thay đổi bộ lọc thời gian (`TimeHorizonFilter`), các thẻ sự kiện xuất hiện theo thứ tự từ trên xuống dưới, từ trái sang phải.
- **Thời gian trễ (Stagger Delay)**: Mỗi thẻ cách nhau đúng `100ms`:
  - Thẻ 1: `delay: 0ms`
  - Thẻ 2: `delay: 100ms`
  - Thẻ 3: `delay: 200ms`
  - Thẻ $n$: `delay: (n - 1) * 100ms` (tối đa giới hạn ở 600ms để không bắt người dùng đợi lâu).
- **Thuộc tính chuyển động**:
  - `initial`: `{ opacity: 0, y: 16 }` (mờ và lệch dưới 16px).
  - `animate`: `{ opacity: 1, y: 0 }` trong `280ms cubic-bezier(0.16, 1, 0.3, 1)`.

#### 2. Tôn trọng Giảm Chuyển động (`prefers-reduced-motion` - `AC-03.2`):
- Truy vấn phương tiện: `@media (prefers-reduced-motion: reduce)`.
- Khi chế độ này kích hoạt:
  - Tắt toàn bộ độ trễ stagger (`delay: 0ms`).
  - Toàn bộ danh sách thẻ hiển thị tĩnh ngay lập tức với `opacity: 1`, `transform: none`.
  - Tắt hiệu ứng nhấc thẻ `hover:-translate-y-1` (giữ nguyên hiệu ứng đổi màu border hoặc shadow nhẹ để vẫn có phản hồi thị giác).

---

## 5. FORM TẠO MỚI SỰ KIỆN: SIDE DRAWER & DIRECT URL (AC-04 & AC-05)

### 5.1 Kiến trúc Side Drawer & Nút Thêm Sự Kiện (`AC-04.1`)
Thay vì bắt buộc chuyển sang trang riêng `/events/new`, thao tác tạo mới diễn ra trực tiếp trên trang `/events` thông qua Side Drawer:

```
+-----------------------------------------------------------------------------------+
|  [Vùng danh sách sự kiện bị phủ lớp nền mờ tối: backdrop-blur-sm bg-black/30]     |
|                                                  +--------------------------------+
|                                                  | TẠO SỰ KIỆN MỚI           [✕]  |
|                                                  | Ghi lại ngày thương sắp tới    |
|                                                  | ------------------------------ |
|                                                  | [ Tiêu đề sự kiện *        ]   |
|                                                  | (Floating Label)               |
|                                                  |                                |
|                                                  | [ Loại dịp lễ *            ˅ ] |
|                                                  |                                |
|                                                  | KIỂU LẶP LẠI (ACCORDION):      |
|                                                  | ( ) Một lần                    |
|                                                  | (•) Hằng năm dương lịch        |
|                                                  |     [ Ngày 18 ]  [ Tháng 11 ]  |
|                                                  | ( ) Hằng năm âm lịch           |
|                                                  |                                |
|                                                  | NGƯỜI THAM GIA:                |
|                                                  | [👤 Ba ✓]   [👤 Mẹ +]   [👤 Linh +]|
|                                                  | ⚠️ Ba kiêng đồ ngọt            |
|                                                  |                                |
|                                                  | [ Địa điểm (tùy chọn)      ]   |
|                                                  | ------------------------------ |
|                                                  | [ Hủy ]          [ Lưu sự kiện ]
|                                                  +--------------------------------+
+-----------------------------------------------------------------------------------+
```

#### 1. Phản hồi Nút "+ Thêm sự kiện":
- Khi người dùng nhấp nút:
  - Nút hiển thị icon spinner nhỏ xoay nhẹ trong khoảng thời gian rất ngắn (`~150ms`) để tạo phản hồi thị giác tức thì ("Đang chuẩn bị form...").
  - Ngăn chặn triệt để tình trạng click đúp (Double-click prevention).
  - Không có spinner vô hạn: Drawer trượt ra ngay lập tức và nút trở lại bình thường.

#### 2. Kích thước & Hiệu ứng Drawer:
- **Vị trí**: Cố định mép phải màn hình `fixed inset-y-0 right-0 z-50`.
- **Chiều rộng**:
  - Desktop ($\ge 768\text{px}$): Chiều rộng cố định `w-full max-w-lg` (512px).
  - Mobile (375px): Toàn màn hình `w-full`.
- **Backdrop**: Phủ toàn bộ màn hình phía sau `fixed inset-0 bg-black/30 backdrop-blur-sm z-40 transition-opacity duration-300`.
- **Chuyển động**: Trượt từ phải sang trái `translate-x-full → translate-x-0` trong `320ms cubic-bezier(0.16, 1, 0.3, 1)`.

#### 3. Bẫy Tiêu điểm (Focus Trap) & Đóng Drawer (`AC-04.2`):
- Khi Drawer mở: Tiêu điểm bàn phím tự động chuyển vào ô nhập liệu đầu tiên ("Tiêu đề sự kiện").
- Bẫy tiêu điểm: Nhấn `Tab` tại nút cuối cùng sẽ vòng lại nút "✕" đóng Drawer, không lọt tiêu điểm ra vùng nền ngoài.
- **3 Cách đóng Drawer**:
  1. Nhấn nút đóng `✕` góc trên bên phải.
  2. Nhấn phím `Escape`.
  3. Nhấp chuột vào vùng nền backdrop bên ngoài Drawer.
- **Hoàn nguyên Tiêu điểm (Focus Return)**: Khi đóng Drawer, tiêu điểm bàn phím được hoàn nguyên chính xác về nút `+ Thêm sự kiện` ban đầu.

#### 4. Bảo toàn Đường dẫn Trực tiếp `/events/new` (`AC-04.3`):
- Nếu người dùng truy cập trực tiếp bằng URL `http://localhost:3000/events/new` (qua gõ thanh địa chỉ, bookmark, hoặc mở tab mới):
  - Hệ thống vẫn phục vụ trang `/events/new` độc lập bình thường.
  - Form hiển thị đầy đủ các tính năng Floating label, Accordion ngày, Tag người liên quan.
  - Nút "← Quay lại" trỏ về `/events`.

---

### 5.2 Chi tiết Tương tác Micro-interactions trong Form (`AC-05`)

#### 1. Nhãn Nổi Ngữ nghĩa (Floating Labels - `AC-05.1`):
- Áp dụng cho: Ô "Tiêu đề sự kiện", "Địa điểm".
- Cấu trúc HTML ngữ nghĩa (chuẩn a11y, không dùng div bừa bãi):
  ```html
  <div class="relative mt-2">
    <input id="event-title" type="text" placeholder=" " class="peer w-full rounded-2xl border border-border bg-background px-4 pt-6 pb-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20" />
    <label for="event-title" class="pointer-events-none absolute left-4 top-4 origin-[0] -translate-y-2.5 scale-75 text-xs text-muted-foreground transition-all peer-placeholder-shown:translate-y-0 peer-placeholder-shown:scale-100 peer-placeholder-shown:text-sm peer-focus:-translate-y-2.5 peer-focus:scale-75 peer-focus:text-primary font-medium">
      Tiêu đề sự kiện *
    </label>
  </div>
  ```
- **Hành vi**:
  - Khi ô input trống và chưa focus: Label nằm êm ái ở vị trí placeholder (`text-sm text-muted-foreground`).
  - Khi người dùng click/focus vào input hoặc khi input đã có dữ liệu: Label thu nhỏ lại (`scale-75`, `text-xs`) và nổi lên mép trên (`-translate-y-2.5`), đổi sang màu `text-primary`.

#### 2. Accordion Ngày theo Kiểu lặp (Date Accordion - `AC-05.2`):
- Thay vì hiển thị dàn trải tất cả các trường ngày gây rối mắt, sử dụng 3 tùy chọn Radio/Tab dạng Accordion:
  1. **Một lần (`ONE_TIME`)**: Mở rộng ô chọn ngày dương lịch cụ thể (`input type="date"`).
  2. **Hằng năm dương lịch (`SOLAR_ANNUAL` - Mặc định)**: Mở rộng 2 dropdown kết hợp: `Ngày (1-31)` và `Tháng (1-12)`.
  3. **Hằng năm âm lịch (`LUNAR_ANNUAL`)**: Mở rộng 2 dropdown: `Ngày âm (1-30)`, `Tháng âm (1-12)` và checkbox `Tháng nhuận`.
- **Chuyển động**: Khi chuyển đổi giữa các kiểu lặp, vùng nhập liệu tương ứng mở rộng mượt mà (`height: auto`, `transition: all 250ms ease`).

#### 3. Tag Người Liên quan & Cảnh báo Kiêng kỵ (`AC-05.3`):
- Danh sách người thân hiển thị dạng các Pill Tag bo tròn mềm mại:
  - **Trạng thái Chưa chọn**: Nền xám nhạt `bg-muted/60 text-muted-foreground border border-border/60 hover:bg-muted`. Icon bên cạnh là `+`.
  - **Trạng thái ĐÃ CHỌN**:
    - Nền chuyển sang màu xanh chủ đạo dịu mát: `bg-primary text-primary-foreground border-primary`.
    - Phóng to nhẹ: `transform: scale(1.02)`.
    - Biểu tượng chuyển động mượt mà từ `+` sang `✓` (`Check`).
- **Cảnh báo Kiêng kỵ (Taboo Warning)**: Nếu người thân được chọn có gắn thẻ kiêng kỵ (`tagType === 'TABOO'`), bên dưới cụm tag sẽ xuất hiện ngay khối cảnh báo nhẹ nhàng:
  - Màu nền: `bg-terracotta-soft text-terracotta border border-terracotta/30 rounded-xl px-3 py-1.5 text-xs flex items-center gap-1.5 mt-2`.
  - Nội dung: `⚠️ Lưu ý: {Tên} kiêng kỵ {Tên thẻ kiêng kỵ}` (ví dụ: *"⚠️ Lưu ý: Ba kiêng đồ ngọt"*).

---

## 6. POPUP QUẢN LÝ LOẠI DỊP LỄ ĐỘNG (CUSTOM OCCASION TYPES CRUD - AC-06)

Khi nhấp nút `🏷️ Loại dịp lễ` trên Header, Popup Modal hiển thị ở giữa màn hình:

```
+-----------------------------------------------------------------------------------+
|  LOẠI DỊP LỄ TRONG MEMOHA                                                    [✕]  |
|  Phân loại những ngày đặc biệt để nhận lời nhắc và chuẩn bị quà chu đáo.          |
|  -------------------------------------------------------------------------------- |
|  LOẠI DỊP MẶC ĐỊNH HỆ THỐNG:                                                      |
|  • 🎂 Sinh nhật         (Hệ thống cố định)                                        |
|  • 💍 Ngày kỷ niệm      (Hệ thống cố định)                                        |
|  • ☕ Cuộc hẹn          (Hệ thống cố định)                                        |
|  • 🏮 Ngày lễ           (Hệ thống cố định)                                        |
|  • ✨ Khác              (Hệ thống cố định)                                        |
|                                                                                   |
|  LOẠI DỊP CỦA BẠN:                                                                |
|  [ Thôi nôi           ]  (Đang dùng: 1 sự kiện)        [✏️ Sửa]  [🗑️ Xóa]        |
|  [ Họp lớp            ]  (Đang dùng: 0 sự kiện)        [✏️ Sửa]  [🗑️ Xóa]        |
|                                                                                   |
|  + THÊM LOẠI DỊP MỚI:                                                             |
|  [ Nhập tên loại dịp (vd: Đầy tháng)...            ]          [ + Thêm loại ]     |
|  -------------------------------------------------------------------------------- |
|                                                                     [ Đóng modal ]|
+-----------------------------------------------------------------------------------+
```

### 6.1 Đặc tả 5 Loại Mặc định Cố định (`AC-06.1`)
- 5 loại mặc định hệ thống: `Sinh nhật` (`BIRTHDAY`), `Ngày kỷ niệm` (`ANNIVERSARY`), `Cuộc hẹn` (`MEETING`), `Ngày lễ` (`HOLIDAY`), `Khác` (`OTHER`).
- Hiển thị ở nhóm trên, có nhãn nhỏ `Hệ thống cố định`.
- **Tuyệt đối không hiển thị nút Sửa hoặc Xóa** cho 5 loại này để bảo vệ tính toàn vẹn của logic cốt lõi.

### 6.2 Tạo mới Loại Dịp Tùy chỉnh (`AC-06.2`, `AC-06.3`)
- Form thêm mới ở chân danh sách: Gồm 1 ô input và 1 nút `+ Thêm loại`.
- **Ràng buộc Validation**:
  - Độ dài từ 1 đến 64 ký tự (sau trim), không được để trống hoặc toàn khoảng trắng.
  - Kiểm tra trùng tên không phân biệt hoa/thường (`Case-insensitive`) trong cùng tài khoản: nếu đã có "Thôi nôi", nhập "thôi nôi" sẽ bị chặn và báo lỗi đỏ: *"Loại dịp 'Thôi nôi' đã tồn tại."*
- Khi tạo thành công: Loại mới xuất hiện ngay trong danh sách của bạn và tự động có mặt trong dropdown lọc và dropdown tạo sự kiện.

### 6.3 Sửa tên Loại Dịp Tùy chỉnh (`AC-06.4`)
- Nhấp icon `✏️` chuyển dòng thành ô nhập trực tiếp (Inline Edit) kèm nút `Lưu` và `Hủy`.
- Kiểm tra không được trùng với loại khác và không được để trống.
- Lưu thành công: Toàn bộ thẻ sự kiện đang mang loại này trên giao diện được cập nhật tên mới ngay lập tức.
- Nhấn `Hủy` hoặc phím `Escape`: Khôi phục tên cũ.

### 6.4 CHẶN XÓA Loại Dịp Đang Có Sự Kiện (PO-DECISION-03 ĐÃ CHỐT - `AC-06.5` & `AC-06.6`)
Tuân thủ chỉ đạo chính thức của PO (bỏ hoàn toàn phương án tự động chuyển về `OTHER`):
- **Trường hợp A: Loại dịp ĐANG CÓ sự kiện sử dụng (`usedEventsCount > 0` - `AC-06.5`)**:
  - Khi người dùng nhấp icon `🗑️ Xóa`:
  - **Hệ thống CHẶN TUYỆT ĐỐI thao tác xóa** và kích hoạt Hộp thoại cảnh báo (`role="alertdialog"`):
    > **⚠️ Không thể xóa loại dịp đang sử dụng**  
    > *"Không thể xóa loại dịp '{Tên}' vì đang có {count} sự kiện sử dụng. Vui lòng chuyển các sự kiện này sang loại khác trước khi xóa."*
  - Nút "Xác nhận xóa" bị ẩn hoặc vô hiệu hóa (`disabled`).
  - Chỉ có nút "Đã hiểu" hoặc "Đóng" để người dùng quay lại sửa các sự kiện liên quan trước.
  - **Bảo toàn 100% dữ liệu**: Giữ nguyên vẹn loại dịp và các sự kiện, tuyệt đối không tự ý chuyển đổi dữ liệu của người dùng.
- **Trường hợp B: Loại dịp RỖNG không có sự kiện nào dùng (`usedEventsCount === 0` - `AC-06.6`)**:
  - Hiển thị dialog xác nhận: *"Bạn có chắc chắn muốn xóa loại dịp '{Tên}'?"*
  - Nhấn xác nhận: Gọi API xóa thành công, loại dịp biến mất khỏi popup, dropdown lọc và form tạo sự kiện.

### 6.5 Bảo mật Phân lập Đa Người Dùng (Multi-Tenant Isolation - `AC-06.7`)
- Loại dịp tùy chỉnh được gắn với `userId` của tài khoản tạo ra.
- Người dùng A tuyệt đối không nhìn thấy, không thể sửa hay xóa loại dịp do Người dùng B tạo.

---

## 7. TÁI CẤU TRÚC TOÀN DIỆN TRANG CÀI ĐẶT `/settings` (SETTINGS REDESIGN)

Trang `/settings` được thiết kế lại thành 4 phân khu (Cards) độc lập, khoa học, responsive hoàn hảo trên Desktop và Mobile (375px):

```
+---------------------------------------------------------------------------------------------------+
|  CÀI ĐẶT HỆ THỐNG                                                                                 |
|  Quản lý thông tin tài khoản, thông báo nhắc nhở và quyền riêng tư của bạn.                      |
|                                                                                                   |
|  +---------------------------------------------------------------------------------------------+  |
|  | 👤 PHÂN KHU 1: THÔNG TIN TÀI KHOẢN                                             [✏️ Đổi tên]  |  |
|  | Tên hiển thị:      [ Hoàng Đỗ              ]                                                |  |
|  | Email đăng nhập:   hoangdo@example.com [Đã xác minh]                                        |  |
|  | Vai trò:           Thành viên                                                               |  |
|  | Ngày tham gia:     15/10/2026                                                               |  |
|  +---------------------------------------------------------------------------------------------+  |
|                                                                                                   |
|  +---------------------------------------------------------------------------------------------+  |
|  | 🔔 PHÂN KHU 2: NHẮC LỊCH & THÔNG BÁO EMAIL                                                  |  |
|  | [X] Nhắc lịch qua email về những dịp quan trọng bạn đã lưu                                  |  |
|  |                                                                                             |  |
|  | CẤU HÌNH MỐC NGÀY NHẮC TRƯỚC:                                                               |  |
|  | Gửi email thông báo trước dịp:                                                              |  |
|  | [ 14 ngày ✕ ]   [ 7 ngày ✕ ]   [ 1 ngày ✕ ]   [ + Thêm mốc ngày ]                           |  |
|  | (Nhập số từ 1 đến 90 ngày, tối đa 5 mốc)                                                    |  |
|  |                                                                                             |  |
|  | DỊCH VỤ GỬI GMAIL:                                                                          |  |
|  | [DÀNH CHO USER]: 🟢 Đang hoạt động (Gửi qua hệ thống máy chủ Memoha an toàn)                |  |
|  |                                                                                             |  |
|  | [DÀNH RIÊNG CHO ADMIN CATALOG_ADMIN - FORM CẤU HÌNH GMAIL HỘP THƯ CHUNG]:                   |  |
|  | • Email người gửi:      [ notify@memoha.vn                ]                                 |  |
|  | • Tên người gửi:        [ Vườn Kỷ Niệm Memoha             ]                                 |  |
|  | • Mật khẩu ứng dụng:    [ ••••••••••••••••                ] (Masked, không lộ secret cũ)    |  |
|  |                         [ Lưu cấu hình Gmail ]   [ Gửi email thử nghiệm ]                   |  |
|  +---------------------------------------------------------------------------------------------+  |
|                                                                                                   |
|  +---------------------------------------------------------------------------------------------+  |
|  | 🔒 PHÂN KHU 3: QUYỀN RIÊNG TƯ & CÁ NHÂN HÓA                                                 |  |
|  | [X] Cá nhân hóa gợi ý quà tặng dựa trên sở thích LIKE                                       |  |
|  | [ ] Nhận email thông báo về ý tưởng quà tặng mới                                            |  |
|  +---------------------------------------------------------------------------------------------+  |
|                                                                                                   |
|  +---------------------------------------------------------------------------------------------+  |
|  | 📦 PHÂN KHU 4: QUẢN TRỊ DỮ LIỆU & VÙNG NGUY HIỂM                                            |  |
|  | Xuất toàn bộ dữ liệu của bạn:    [ Tải JSON ]    [ Tải CSV từng bảng ˅ ]                     |  |
|  | ------------------------------------------------------------------------------------------- |  |
|  | Xóa vĩnh viễn tài khoản:         [ Xóa tài khoản của tôi ] (Hành động nguy hiểm)            |  |
|  +---------------------------------------------------------------------------------------------+  |
+---------------------------------------------------------------------------------------------------+
```

### 7.1 Phân khu 1: Thông tin Tài khoản (Account Information - PO-DECISION-02 ĐÃ CHỐT - AC-08)
- **Tên hiển thị (`name`) (`AC-08.1`..`AC-08.4`)**:
  - Bình thường: Hiển thị dạng text kèm nút `✏️ Chỉnh sửa`.
  - Khi nhấp sửa: Biến thành ô input text kèm nút `Lưu thay đổi` và `Hủy`.
  - **Validation (`AC-08.4`)**: Độ dài từ 1 đến 255 ký tự sau trim. Chặn lưu nếu để trống hoặc vượt quá 255 ký tự, báo lỗi: *"Tên hiển thị không được để trống."*
  - **Hủy bỏ (`AC-08.3`)**: Nhấp "Hủy" sẽ hoàn nguyên giá trị ban đầu, không gửi API.
  - **Lưu thành công (`AC-08.2`)**: Gọi API `PATCH /api/account/profile`, hiển thị Toast xanh: *"Đã cập nhật thông tin tài khoản."*
- **Email đăng nhập (`email`)**: Hiển thị ở chế độ **Chỉ đọc (Read-only)** kèm badge xanh `Đã xác minh`. Không cho sửa email trực tiếp tại form này (`AC-08.1`).
- **Vai trò (`app_role`)**: Badge trung tính `Thành viên` (Read-only).
- **Ngày tham gia (`createdAt`)**: Định dạng ngày tiếng Việt DD/MM/YYYY (Read-only).

---

### 7.2 Phân khu 2: Nhắc lịch & Gmail / Mốc Ngày Nhắc Trước (PO-DECISION-01 ĐÃ CHỐT - AC-09)

#### 1. Công tắc Nhắc Lịch Chính (`AC-09.1`):
- Checkbox toggle: *"Nhắc lịch qua email về những dịp quan trọng bạn đã lưu."*
- Gọi API `POST /api/settings/privacy` với `{ choice: "service_reminders", enabled: ... }`.

#### 2. Cấu hình Mốc Ngày Nhắc Trước (`AC-09.3`, `AC-09.4`):
- Mặc định khi bật: `14 ngày`, `7 ngày`, `1 ngày`.
- Hiển thị danh sách mốc dưới dạng các Chip Tag có nút `✕` để xóa nhanh.
- Nút `+ Thêm mốc ngày`: Nhấp mở ô input số nhỏ:
  - Giới hạn giá trị: **Số nguyên từ 1 đến 90 ngày** (`1 <= offsetDays <= 90`).
  - Giới hạn số lượng: **Tối đa 5 mốc nhắc**.
  - **Validation (`AC-09.4`)**: Nhập `<= 0`, `> 90`, số thập phân hoặc chữ sẽ báo lỗi đỏ: *"Số ngày nhắc trước phải là số nguyên từ 1 đến 90 ngày."*
  - Các mốc tự động sắp xếp theo thứ tự giảm dần (vd: `30, 14, 7, 1`).
- Nút "Lưu mốc nhắc": Lưu danh sách mới và kích hoạt worker tính toán lại lịch nhắc cho các sự kiện sắp tới (`AC-09.3`).

#### 3. Phân quyền Quản lý Gmail Sender (PO-DECISION-01 & AC-09.1, AC-09.2):
- **Giao diện Dành cho Người dùng Thường (`app_role === 'USER'`)**:
  - Ẩn hoàn toàn form cấu hình Gmail.
  - Chỉ hiển thị một dòng trạng thái an tâm:
    - `🟢 Dịch vụ gửi thông báo Gmail: Đang hoạt động`.
    - Dòng mô tả: *"Thông báo nhắc nhở sẽ được gửi tự động tới hộp thư của bạn."*
- **Giao diện Dành riêng cho Admin (`app_role === 'CATALOG_ADMIN'`)**:
  - Hiển thị khối Card riêng: **"Cấu hình Gmail Hệ thống (Admin)"**:
    1. *Email người gửi (`senderEmail`)*: Input text (vd: `notify@memoha.vn`).
    2. *Tên người gửi (`senderName`)*: Input text (vd: `Vườn Kỷ Niệm Memoha`).
    3. *Mật khẩu ứng dụng Gmail (`appPassword`)*:
       - Input `type="password"`, có nút ẩn/hiện mắt (`Eye`/`EyeOff`).
       - Khi đã lưu thành công: Input hiển thị dạng placeholder chấm tròn `••••••••••••••••` hoặc để trống với nhãn phụ: *"Đã lưu mật khẩu ứng dụng. Nhập mật khẩu mới nếu bạn muốn thay đổi."*
       - **BẢO MẬT TUYỆT ĐỐI (ZERO LEAK - `AC-09.2`)**: **Không bao giờ render mật khẩu cũ ở dạng bản rõ (plaintext) trong bất kỳ API response nào, không ghi vào DOM và không in ra log hệ thống**.
    4. *Cụm nút hành động*:
       - `Lưu cấu hình Gmail`: Gửi API lưu SMTP config an toàn.
       - `Gửi email thử nghiệm`: Gửi một email test tới chính email admin để kiểm tra xác thực.
       - Trạng thái phản hồi: Badge xanh *"Cấu hình Gmail hoạt động tốt"* hoặc Alert đỏ *"Lỗi xác thực SMTP: Vui lòng kiểm tra lại App Password"*.

---

### 7.3 Phân khu 3 & 4: Quyền riêng tư & Quản trị Dữ liệu (AC-10)
- **Phân khu 3: Quyền riêng tư & Cá nhân hóa**:
  - Toggle 1: *"Cá nhân hóa gợi ý quà tặng dựa trên sở thích LIKE"*.
  - Toggle 2: *"Nhận email thông báo về ý tưởng quà tặng mới"*.
- **Phân khu 4: Quản trị Dữ liệu & Vùng nguy hiểm**:
  - Nút `Tải JSON` (hồ sơ và dữ liệu tổng hợp).
  - Dropdown chọn bảng + Nút `Tải CSV` (từng thực thể riêng).
  - Nút đỏ đất nung `Xóa tài khoản của tôi` có popup xác nhận cảnh báo không thể hoàn tác (`role="alertdialog"`).

---

## 8. BẢNG TỔNG KẾT 3 QUYẾT ĐỊNH PO ĐÃ CHỐT VÀ SỰ KHÁC BIỆT THIẾT KẾ

| Quyết định PO | Tình trạng trước v1.2 | Thiết kế Chuẩn hóa trong v1.2 (ĐÃ CHỐT) | Giải pháp UI/UX & Bảo vệ Dữ liệu |
|---|---|---|---|
| **PO-DECISION-01** (Cấu hình Gmail) | Chỉ hiển thị trạng thái tĩnh, chưa phân quyền | **Admin có form cấu hình sender chung; User thường chỉ xem trạng thái** | Form Admin có masked App Password, nút test email, bảo mật Zero Leak; User thường không thấy credential input. |
| **PO-DECISION-02** (Thông tin tài khoản) | Chưa rõ các trường cho phép sửa | **Chỉ sửa Tên hiển thị (`name`), các trường khác Read-only** | Input Tên hiển thị có nút Lưu/Hủy + validation; Email, Role, Ngày tạo hiển thị dưới dạng Read-only badge. |
| **PO-DECISION-03** (Xóa loại dịp lễ) | Dự kiến auto-remap sự kiện về 'OTHER' | **CHẶN TUYỆT ĐỐI khi usedEventsCount > 0, bỏ auto-remap** | Dialog cảnh báo hướng dẫn chuyển sự kiện sang loại khác trước; nút xóa bị disable; chỉ cho xóa loại rỗng. |

---

## 9. MA TRẬN ÁNH XẠ 27/27 ACCEPTANCE CRITERIA VÀO THIẾT KẾ UI/UX

Bảng đối soát chứng minh thiết kế bao phủ 100% các kịch bản trong [SPEC-EVENTS-UX-TYPES.md](file:///D:/Project_hoangdn/memoha/docs/specs/SPEC-EVENTS-UX-TYPES.md) v1.2:

| Mã Story | Mã Scenario AC | Tên Kịch bản Nghiệp vụ BA | Thành phần Giao diện & Trạng thái Đáp ứng trong Thiết kế | Kết quả Nghiệm thu |
|---|---|---|---|---|
| **STORY 1** | **AC-01.1** | Giao diện `/events` không còn banner email | Xóa hoàn toàn khối `.event-reminders`, giải phóng không gian | **KHỚP 100%** |
| | **AC-01.2** | Bảo toàn cài đặt nhắc email tại `/settings` | Phân khu 2 tại `/settings` có toggle bật/tắt email gọi API privacy | **KHỚP 100%** |
| **STORY 2** | **AC-02.1** | Thẻ sự kiện bo góc, hover:-translate-y-1, shadow-lg | Card styling `rounded-3xl`, `hover:-translate-y-1`, `shadow-lg`, 300ms | **KHỚP 100%** |
| | **AC-02.2** | Hành động click thật trên các phần tử chức năng | Tách biệt link người thân, nút gỡ quà, nút complete, nút thêm quà | **KHỚP 100%** |
| **STORY 3** | **AC-03.1** | Hiệu ứng so le (stagger ~100ms), slide-up, fade-in | CSS/Framer animation stagger 100ms khi vào trang & đổi lọc thời gian | **KHỚP 100%** |
| | **AC-03.2** | Tôn trọng chế độ giảm chuyển động reduced motion | `@media (prefers-reduced-motion: reduce)` tắt toàn bộ stagger và lift | **KHỚP 100%** |
| **STORY 4** | **AC-04.1** | Nút thêm sự kiện có pending ngắn, mở Drawer | Nút có spinner ngắn, Drawer trượt từ phải ra kèm backdrop blur | **KHỚP 100%** |
| | **AC-04.2** | Đóng Drawer bằng Escape/backdrop, hoàn nguyên focus | Focus trap bên trong Drawer, đóng bằng Esc/backdrop, return focus nút thêm | **KHỚP 100%** |
| | **AC-04.3** | Bảo toàn truy cập trực tiếp bằng URL `/events/new` | Phục vụ trang riêng độc lập bình thường khi mở trực tiếp URL | **KHỚP 100%** |
| **STORY 5** | **AC-05.1** | Form nhập liệu hỗ trợ nhãn nổi Floating Labels | Floating label chuẩn HTML, thu nhỏ nổi lên trên khi focus/có giá trị | **KHỚP 100%** |
| | **AC-05.2** | Accordion ngày theo kiểu lặp hiển thị đúng nhóm | 3 tùy chọn: Một lần, Hằng năm dương, Hằng năm âm (kèm tháng nhuận) | **KHỚP 100%** |
| | **AC-05.3** | Tag người liên quan đổi màu, scale, icon + sang ✓ | Pill tag đổi màu primary, scale 1.02, icon `+` đổi `✓`, cảnh báo Taboo | **KHỚP 100%** |
| **STORY 6** | **AC-06.1** | Hiển thị 5 loại mặc định cố định không cho sửa/xóa | Nhóm loại mặc định có nhãn cố định, ẩn nút icon sửa và xóa | **KHỚP 100%** |
| | **AC-06.2** | Thêm mới loại dịp tùy chỉnh thành công | Input thêm loại ở chân popup, validation 1-64 ký tự, xuất hiện ngay | **KHỚP 100%** |
| | **AC-06.3** | Chặn tạo loại dịp trùng tên (case-insensitive) | Báo lỗi đỏ khi trùng tên không phân biệt hoa thường trong tài khoản | **KHỚP 100%** |
| | **AC-06.4** | Đổi tên loại dịp tùy chỉnh thành công | Inline edit cho loại tùy chỉnh, tự động đồng bộ thẻ sự kiện liên quan | **KHỚP 100%** |
| | **AC-06.5** | **Chặn xóa loại dịp đang có sự kiện (PO-DECISION-03)** | **Alertdialog chặn xóa, hướng dẫn chuyển sự kiện, cấm auto-remap** | **KHỚP 100%** |
| | **AC-06.6** | Xóa thành công loại dịp rỗng không có sự kiện | Dialog xác nhận xóa loại rỗng (`usedCount === 0`), xóa thành công | **KHỚP 100%** |
| | **AC-06.7** | Phân lập dữ liệu loại dịp (Multi-tenant) | Loại dịp gắn `userId`, User A không thấy/sửa loại của User B | **KHỚP 100%** |
| **STORY 7** | **AC-07.1** | Thứ tự menu Desktop: Quà Tặng ngay dưới Sự kiện | Sidebar: 1.Bình Yên, 2.Thương, 3.Sự kiện, 4.Quà Tặng, 5.Ký Ức, 6.Cài đặt | **KHỚP 100%** |
| | **AC-07.2** | Thứ tự menu Mobile Dock: Quà Tặng ngay dưới Sự kiện | Dock 375px: đủ 6 tab, Quà Tặng vị trí số 4, Cài đặt vị trí số 6 | **KHỚP 100%** |
| **STORY 8** | **AC-08.1** | **Hiển thị thông tin tài khoản (PO-DECISION-02)** | **Tên sửa được; Email (Verified), Role, Ngày tạo hiển thị Read-only** | **KHỚP 100%** |
| | **AC-08.2** | Cập nhật Tên hiển thị thành công với Lưu và Hủy | Chế độ sửa tên có nút Lưu và Hủy, gọi API patch profile thành công | **KHỚP 100%** |
| | **AC-08.3** | Hủy bỏ thao tác chỉnh sửa tên hiển thị | Nhấp Hủy khôi phục tên cũ, không gọi API | **KHỚP 100%** |
| | **AC-08.4** | Kiểm tra tính hợp lệ của Tên hiển thị (1-255 ký tự) | Chặn để trống hoặc > 255 ký tự, hiển thị thông báo lỗi rõ ràng | **KHỚP 100%** |
| **STORY 9** | **AC-09.1** | **Phân quyền cấu hình Gmail Sender (PO-DECISION-01)** | **Admin thấy form cấu hình sender chung; User thường chỉ xem trạng thái** | **KHỚP 100%** |
| | **AC-09.2** | **Bảo mật tuyệt đối thông tin xác thực Gmail** | **App Password dạng masked, không bao giờ render plaintext secret cũ** | **KHỚP 100%** |
| | **AC-09.3** | Tùy chỉnh danh sách mốc ngày nhắc trước (1-90 ngày) | Danh sách chip mốc ngày có nút xóa, nút thêm mốc mới, tối đa 5 mốc | **KHỚP 100%** |
| | **AC-09.4** | Chặn giá trị số ngày nhắc trước không hợp lệ | Validation chặn <= 0, > 90, số thập phân hoặc chữ | **KHỚP 100%** |
| **STORY 10** | **AC-10.1** | Bố cục 4 phân khu chuẩn mực trên `/settings` | Chia 4 Card riêng: 1.Tài khoản, 2.Nhắc lịch, 3.Riêng tư, 4.Dữ liệu | **KHỚP 100%** |

---

## 10. QUY TẮC TIẾP CẬN (A11Y), FOCUS TRAP VÀ CHỐNG TRÀN NGANG 375PX

### 10.1 Khả năng Tiếp cận Bàn phím & Focus Trap
- **Drawer Focus Trap**: Khi Drawer mở, bẫy tiêu điểm bằng React `useEffect` / keydown listener. Giữ phím `Tab` tuần hoàn trong Drawer.
- **Phím Tắt Toàn diện**:
  - `Escape`: Đóng Side Drawer hoặc Popup Loại Dịp Lễ bất kỳ lúc nào và hoàn nguyên tiêu điểm về phần tử kích hoạt.
  - `Enter`: Lưu form khi đang ở ô input đơn dòng.
- **Focus Ring Tiêu chuẩn**: `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2` cho mọi nút bấm, link và input.

### 10.2 Chống tràn ngang trên Di động (Zero Horizontal Overflow at 375px)
- Toàn bộ trang `/events`, `/settings` và Drawer bọc thuộc tính `w-full max-w-full overflow-x-hidden`.
- Trên màn hình 375px:
  - Drawer mở rộng 100% chiều rộng màn hình (`w-full`), loại bỏ viền bo góc phải để tối ưu diện tích hiển thị.
  - Mobile Dock chia đều 6 cột với `gap-0.5`, padding an toàn `px-1`, icon 20px, nhãn chữ 10px.
  - Đáy trang nội dung có khoảng đệm an toàn `pb-24` (96px) tránh bị Dock che khuất.

---

## 11. ĐIỂM BÀN GIAO TIẾP THEO & BẰNG CHỨNG THIẾT KẾ (VERIFICATION EVIDENCE)

1. **Hoàn thành Đặc tả EVT-06-UX v1.2**:
   - Tài liệu xuất bản tại: [`docs/design/DESIGN-EVENTS-UX-TYPES.md`](file:///D:/Project_hoangdn/memoha/docs/design/DESIGN-EVENTS-UX-TYPES.md)
   - Khóa 100% 3 quyết định chính thức của PO (`PO-DECISION-01..03`) và bao phủ trọn vẹn 27/27 AC từ [`SPEC-EVENTS-UX-TYPES.md`](file:///D:/Project_hoangdn/memoha/docs/specs/SPEC-EVENTS-UX-TYPES.md) v1.2.
2. **Bảo tồn Hiện trạng Hệ thống & Worktree Git**:
   - Giữ nguyên toàn bộ mã nguồn, schema CSDL và các thay đổi staged/unstaged hiện có trong repository.
   - Không reset/commit/push hay can thiệp file môi trường `.env`.
3. **Sẵn sàng Handoff**:
   - Bàn giao cho **Solution Architect (`@agent-sa`)** cập nhật tài liệu kiến trúc contract `ARCH-EVENTS-UX-TYPES.md`.
   - Bàn giao cho **Developer (`@agent-developer`)** và **QA Tester (`@agent-tester`)** phục vụ các bước triển khai và kiểm thử tiếp theo.

---
*Tài liệu đặc tả thiết kế UI/UX EVT-06-UX v1.2 hoàn tất, ánh xạ đầy đủ 27/27 AC theo SPEC-EVENTS-UX-TYPES.md v1.2 và được phê duyệt bởi UI/UX Designer Memoha.*
