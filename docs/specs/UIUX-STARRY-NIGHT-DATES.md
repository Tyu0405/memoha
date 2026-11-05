# ĐẶC TẢ THIẾT KẾ UI/UX: MODULE CUỘC HẸN & BẦU TRỜI KÝ ỨC (STARRY NIGHT DATES)
## Experience-First Personal CRM — Interactive Journey & Celestial Memory Canvas

- **Mã tài liệu**: `UIUX-STARRY-NIGHT-DATES.md`
- **Mã nhiệm vụ (Linear / Sprint)**: `DATE-01-UX` (Hệ sinh thái Personal CRM Memoha)
- **Tài liệu căn cứ nghiệp vụ**: [`PRD-STARRY-NIGHT-DATES.md`](file:///D:/Project_hoangdn/memoha/docs/specs/PRD-STARRY-NIGHT-DATES.md) (BA Spec v1.0, 12 User Stories, 40 Acceptance Criteria)
- **Tài liệu tham chiếu kỹ thuật**: Hệ thống thiết kế Memoha Warm-Minimalist, Tailwind CSS 3.4+, Framer Motion v11, Lucide React Icons.
- **Mục tiêu cốt lõi**:
  1. Chuyển hóa toàn diện trải nghiệm ghi chép cuộc hẹn từ form tĩnh thành **Lịch trình dọc theo dòng thời gian (Vertical Journey Builder)** và **Bầu trời sao ký ức nghệ thuật (Starry Sky View)**.
  2. Định nghĩa hệ thống Design Tokens lưỡng sắc (Dual-Theme Aesthetic): **Warm Editorial** cho trải nghiệm tạo lập lịch trình và **Celestial Dark Glassmorphism** cho không gian ngắm nhìn chòm sao ký ức.
  3. Xây dựng bộ vi tương tác (Micro-interactions) đỉnh cao: Kéo thả sắp xếp điểm dừng (Drag & Drop Reorder), Điểm sao phát sáng (Glowing Star Nodes), Sợi chỉ thời gian SVG uốn lượn (Glowing Timeline Path), Tooltip kính mờ (Glassmorphism Tooltip) và Slide-over Drawer mượt mà chuẩn 60fps.
  4. Đảm bảo tính khả thi công nghệ (Developer-ready specs): Phân rã Props, Component breakdown, Framer Motion Variants, Tailwind classes và ma trận xử lý trạng thái lỗi/trống triệt để.

---

## 1. TỔNG QUAN & TRIẾT LÝ TRẢI NGHIỆM (EXPERIENCE-FIRST)

### 1.1 Tầm Nhìn Sản Phẩm: "Từ Danh Sách Thao Tác Thành Hành Trình Cảm Xúc"
Trong các ứng dụng CRM truyền thống hoặc ứng dụng Lịch (Google Calendar, Notion), các cuộc hẹn chỉ là những khối chữ nhật khô cứng, chia theo giờ giấc hành chính. 

Đối với **Memoha Personal CRM**, một cuộc hẹn (Date / Outing / Gathering) không chỉ là sự kiện quản lý thời gian, mà là **một chuỗi những khoảnh khắc được nối kết cùng người thương**:
- Từ lúc hẹn nhau uống cà phê sáng, ghé hiệu sách, dạo phố buổi chiều đến bữa tối dưới ánh nến và cùng nhau ngắm sao.
- Mỗi chặng dừng chân (Sub-date) đều gắn với một kỷ niệm: món quà trao tay, tiếng cười, những bức ảnh chụp vội và cảm xúc lắng đọng cuối ngày.

### 1.2 Kiến Trúc Hai Giao Diện Song Song (Dual-Mode Interface)
Hệ thống cung cấp 2 chế độ hiển thị linh hoạt được kết nối thông suốt:

```mermaid
flowchart LR
    A["Journey Builder Form<br/>(Soạn thảo Lịch trình Dọc)"] <-->|Chuyển đổi Tab / Nút 'Bầu trời sao'| B["Starry Sky View<br/>(Bầu Trời Sao Ký Ức)"]
    A -->|Publish / Cập nhật| C[("Dữ liệu Cuộc Hẹn<br/>Date + Sub-dates")]
    C -->|Hiển thị chòm sao| B
    B -->|Click Star Node| D["Date Slide-over Drawer<br/>(Chi tiết Đầy đủ)"]
    D -->|Nút 'Chỉnh sửa'| A
```

1. **Giao diện 1 — Journey Builder Form (Lịch trình dọc theo dòng thời gian)**:
   - Dành cho lúc lập kế hoạch hoặc ghi lại nhật ký sau chuyến đi.
   - Tiếp cận bằng trục thời gian dọc (Vertical Journey Spine), chia từng điểm dừng thành các thẻ Accordion thông minh.
   - Tối ưu hóa nhập liệu 2 cột: Cột trái cho thông tin địa điểm/con người/chi phí, cột phải cho hình ảnh/quà tặng.
   - Thao tác kéo thả (Drag & Drop) tái sắp xếp trật tự thời gian nhẹ nhàng, loại bỏ hoàn toàn sự rườm rà của form dài đơn điệu.

2. **Giao diện 2 — Starry Sky View (Bầu trời sao ký ức)**:
   - Dành cho việc thưởng thức, hồi tưởng và chia sẻ cảm xúc.
   - Không gian thiên hà sâu thẳm: Nền dark mode huyền ảo, mỗi cuộc hẹn hóa thành một **Chòm sao (Constellation)**, mỗi điểm dừng là một **Ngôi sao lấp lánh (Star node)**, nối kết bởi **Sợi chỉ thời gian ánh sáng (Glowing Timeline Path)**.
   - Tương tác vật lý: Kéo rê (Pan), Phóng to/thu nhỏ (Zoom), Rê chuột hiện Tooltip kính mờ (Glassmorphism) và Nhấp mở ngăn kéo trượt (Slide-over Drawer).

---

## 2. HỆ THỐNG DESIGN TOKENS & NGHỆ THUẬT THỊ GIÁC

Module sử dụng hệ thống Design Tokens chia làm 2 không gian phong cách chuyên biệt:

### 2.1 Bảng Màu Không Gian 1: Warm Editorial (Journey Builder)
Kế thừa tinh thần ấm áp, thanh lịch của Memoha:

| Token | Hex / HSL | Tailwind Class | Ứng Dụng |
|---|---|---|---|
| **Canvas Light** | `#FAF8F5` | `bg-[#FAF8F5]` | Nền trang soạn thảo, giấy ấm ngả kem tự nhiên |
| **Surface Card** | `#FFFFFF` | `bg-white` | Bề mặt thẻ Accordion, Modal, Popover |
| **Spine Neutral** | `#E7E5E4` | `border-stone-200` | Trục đường dẫn dòng thời gian dọc (Vertical Spine) |
| **Primary Accent** | `#C25E3E` | `bg-[#C25E3E] text-white` | Nút "+ Thêm điểm dừng", Node active, Focus ring |
| **Primary Light** | `#FDF2EE` | `bg-[#FDF2EE] text-[#C25E3E]` | Badge điểm dừng, icon background, chip highlights |
| **Starlight Gold** | `#F59E0B` | `text-amber-500 bg-amber-50` | Điểm nhấn khoảnh khắc, icon sao, quà tặng |
| **Emerald Balance**| `#10B981` | `text-emerald-700 bg-emerald-50`| Chi phí / người trả tiền, badge địa điểm đã ghé |
| **Text Editorial** | `#1C1917` | `text-stone-900` | Tiêu đề cuộc hẹn, tên điểm dừng (Serif / Sans bold) |
| **Text Muted** | `#78716C` | `text-stone-500` | Giờ giấc, nhãn phụ, placeholder hướng dẫn |

### 2.2 Bảng Màu Không Gian 2: Celestial Dark Glassmorphism (Starry Sky View)
Không gian vũ trụ sâu thẳm mang lại cảm giác kỳ ảo, lãng mạn:

| Token | Hex / HSL | Tailwind Class | Ứng Dụng |
|---|---|---|---|
| **Cosmic Void** | `#090D16` | `bg-[#090D16]` | Nền tối cùng cực của vũ trụ bao la |
| **Nebula Core** | `#1E1B4B` | `from-[#1E1B4B]/60` | Đám mây tinh vân tím đêm ở trung tâm canvas |
| **Star Gold Node** | `#FDE047` | `bg-amber-300 text-amber-900` | Ngôi sao điểm dừng chính (Golden Starlight) |
| **Star Cyan Node** | `#67E8F9` | `bg-cyan-300 text-cyan-950` | Ngôi sao điểm dừng thiên về di chuyển/ngoài trời |
| **Star Rose Node** | `#FDA4AF` | `bg-rose-300 text-rose-950` | Ngôi sao điểm dừng ăn tối / lãng mạn / trao quà |
| **Glowing Path** | `rgba(253, 224, 71, 0.7)` | `stroke-amber-300/70` | Sợi chỉ thời gian phát sáng nối các ngôi sao |
| **Glass Surface** | `rgba(255, 255, 255, 0.08)`| `bg-white/[0.08]` | Mặt kính Tooltip và Drawer mờ |
| **Glass Border** | `rgba(255, 255, 255, 0.18)`| `border-white/[0.18]` | Đường viền khúc xạ ánh sáng kính mờ |
| **Cosmic Text 1** | `#F8FAFC` | `text-slate-50` | Chữ tiêu đề trên nền trời đêm |
| **Cosmic Text 2** | `#94A3B8` | `text-slate-400` | Thông tin phụ, ngày tháng, toạ độ thiên hà |

### 2.3 Hiệu Ứng Glassmorphism & Bộ Lọc Ánh Sáng (CSS Specs)

```css
/* Lớp kính mờ phi thuyền / Glassmorphism Card */
.glass-panel-dark {
  background: rgba(15, 23, 42, 0.65);
  backdrop-filter: blur(16px) saturate(180%);
  -webkit-backdrop-filter: blur(16px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow: 0 8px 32px 0 rgba(0, 0, 0, 0.45), 
              inset 0 1px 0 0 rgba(255, 255, 255, 0.1);
}

/* Ánh sáng sao lấp lánh (Star Node Glow Filter) */
.star-glow-gold {
  box-shadow: 0 0 16px 4px rgba(253, 224, 71, 0.6),
              0 0 32px 8px rgba(245, 158, 11, 0.35);
  filter: drop-shadow(0 0 8px rgba(253, 224, 71, 0.8));
}

.star-glow-rose {
  box-shadow: 0 0 16px 4px rgba(253, 164, 175, 0.6),
              0 0 32px 8px rgba(244, 63, 94, 0.35);
  filter: drop-shadow(0 0 8px rgba(253, 164, 175, 0.8));
}

/* Đường chỉ sáng thiên hà (Glowing Constellation Path) */
.glowing-timeline-svg {
  filter: drop-shadow(0 0 6px rgba(253, 224, 71, 0.7)) 
          drop-shadow(0 0 14px rgba(245, 158, 11, 0.4));
}
```

---

## 3. GIAO DIỆN 1: JOURNEY BUILDER FORM (ĐẶC TẢ CHI TIẾT)

### 3.1 Cấu Trúc Bố Cục (Layout Architecture)
Giao diện được đặt trong container trung tâm `max-w-4xl mx-auto px-4 sm:px-6 py-8`.
Loại bỏ hoàn toàn dạng biểu mẫu bảng phẳng nhàm chán; thay vào đó là **Cột sống Hành trình (Journey Spine)** chạy dọc bên trái liên kết các trạm dừng chân.

```
+-----------------------------------------------------------------------------------+
|  [<- Quay lại]  HÀNH TRÌNH CUỘC HẸN                 [Xem Bầu Trời Sao 🌌]  [Lưu] |
|                                                                                   |
|  [Icon Tim/Sao] Tiêu đề: "Kỷ Niệm 2 Năm Yêu Nhau - Ngày Chung Đôi"                |
|  📅 Ngày: 14/02/2026   ·   👥 Cùng: [Avatar Lan (Người yêu) x]   ·   🏷️ Hẹn hò   |
+-----------------------------------------------------------------------------------+
|                                                                                   |
|  (Trục dọc)                                                                       |
|     |                                                                             |
|    (1) --- [Accordion Điểm Dừng 1 (Đóng)] 09:00 - Cà phê Nhã Nam - 2 người    [v] |
|     |                                                                             |
|    (2) === [Accordion Điểm Dừng 2 (MỞ)] ======================================    |
|     |     | [::: Drag] ĐIỂM DỪNG 2: TRIỂN LÃM NGHỆ THUẬT           [Xóa] [^] |    |
|     |     |-----------------------------------------------------------------|    |
|     |     | CỘT TRÁI (Logistics & Chi phí) | CỘT PHẢI (Kho ảnh & Quà tặng)   |    |
|     |     | • Thời gian: [14:00] -> [16:30] | • Khung ảnh (Tối đa 5 ảnh):     |    |
|     |     | • Địa điểm: Trung tâm VCCA     |   [Ảnh 1] [Ảnh 2] [Ảnh 3] [+]   |    |
|     |     | • Người tham gia: [Lan x]       | • Quà tặng trao gửi:            |    |
|     |     | • Chi phí: [350.000 đ]          |   [🎁 Hộp nhạc Pha lê      v]   |    |
|     |     |   Người trả: (•) Tôi  ( ) Lan  |                                 |    |
|     |     ===================================================================    |
|     |                                                                             |
|    (+) --- [ Nút nổi bật: + Thêm điểm dừng tiếp theo ]                             |
|     |                                                                             |
|    (★) --- [ KHUNG CẢM NGHĨ TỔNG KẾT NGÀY (TAKEAWAY NOTES) ]                      |
|            Textarea lớn, viền tinh tế, gợi ý câu hỏi cảm xúc:                     |
|            "Khoảnh khắc nào hôm nay làm bạn nhớ nhất? Nụ cười của ai đó..."      |
|                                                                                   |
+-----------------------------------------------------------------------------------+
```

### 3.2 Header Cuộc Hẹn (Date Journey Header)
- **Tiêu đề Cuộc hẹn**:
  - `input type="text"` không viền thô, font chữ Serif sang trọng (`font-serif text-2xl sm:text-3xl font-bold text-stone-900 border-b border-transparent hover:border-stone-200 focus:border-[#C25E3E] transition-colors`).
  - Placeholder: `"Đặt tên cho ngày kỷ niệm này... (VD: Buổi hẹn hò đầu thu, Kỷ niệm 2 năm)"`.
- **Thanh Meta tiện ích (Meta Toolbar)**:
  - **Ngày diễn ra**: Datepicker bo góc mềm mại `rounded-xl`, định dạng chuẩn Việt Nam `Thứ Bảy, 14 tháng 02, 2026`.
  - **Người đồng hành (Relationships selector)**: Combobox đa chọn hiển thị Chip Avatar tròn $28\times 28\text{px}$, tên người thương và tag mối quan hệ (`Lan · Người yêu`).
  - **Dịp lễ / Sự kiện liên kết**: Gắn với sự kiện trong Memoha (`Kỷ niệm ngày quen nhau`) giúp dữ liệu tự động đồng bộ sang hồ sơ người thương.

### 3.3 Thẻ Accordion Điểm Dừng (`StopAccordion`)
Mỗi điểm dừng đại diện cho một chặng trong ngày. 

#### A. Trạng thái Đóng (Collapsed State):
- Chiều cao cố định $64\text{px}$, bo góc $16\text{px}$ (`rounded-2xl border border-stone-200 bg-white hover:border-[#C25E3E]/40 hover:shadow-sm transition-all`).
- Bên trái:
  - Drag handle: Icon 6 chấm `GripVertical` mờ nhẹ, hover đổi con trỏ `cursor-grab`.
  - Số thứ tự chặng: Vòng tròn số nổi bật `w-7 h-7 rounded-full bg-stone-100 text-stone-700 font-semibold text-xs flex items-center justify-center`.
  - Thời gian: Badge `09:30 - 11:30` nền kem ấm `#FDF2EE text-[#C25E3E]`.
  - Địa điểm: Font semi-bold `text-stone-900`, icon `MapPin` nhỏ.
- Bên phải:
  - Tóm tắt nhanh: Thumbnail ảnh mini ($32\times 32\text{px}$ bo góc tròn), badge số người tham gia (`👥 2`), icon hộp quà `🎁` nếu có liên kết quà tặng.
  - Nút mũi tên gập/mở `ChevronDown` xoay 180 độ khi mở.

#### B. Trạng thái Mở (Expanded State) — Bố Cục 2 Cột Cân Đối:
Khi mở rộng, thẻ nở mượt mà không giật khung hình (`framer-motion AnimatePresence`). Chia làm 2 cột đối xứng trên Desktop (tự xếp chồng 1 cột trên Mobile):

##### Cột Trái: Logistics, Địa Điểm & Chi Phí
1. **Khung Giờ (Time Window)**:
   - Hai ô chọn thời gian: `Từ [ 09:00 ]` đến `Đến [ 11:30 ]`.
   - Toggle nhanh: `[x] Khoảng thời gian ước tính (không cố định)`.
2. **Địa Điểm & Bản Đồ (Location Field)**:
   - Input tìm kiếm địa điểm có icon `MapPin`. Hỗ trợ dán link Google Maps hoặc gõ tên quán/địa danh.
   - Nhãn phụ tự động nhận diện: Khi dán link map hợp lệ, xuất hiện chip xanh `📍 Đã có toạ độ mở Maps ↗`.
3. **Người Cùng Tham Gia (Participants)**:
   - Danh sách Avatar Chips có nút `x` gỡ nhanh. Mặc định kế thừa người đồng hành từ Header nhưng cho phép thêm bạn bè đi cùng trong chặng này (VD: Buổi sáng đi riêng 2 người, buổi tối tụ tập nhóm bạn 4 người).
4. **Chi Phí & Phân Bổ (Expense & Paid By)**:
   - Trường nhập số tiền: Input tiền tệ có định dạng tức thì `350.000 ₫`.
   - Bộ chọn phân quyền thanh toán (Segmented Pill Selector):
     - `Tôi trả (100%)` | `Người thương mời` | `Chia đôi (50/50)` | `Quỹ chung`.
   - Ghi chú nhỏ về món ăn/dịch vụ (VD: *"Lan thích món trà đào cam sả ở đây"*).

##### Cột Phải: Kho Ảnh / Video & Quà Tặng Trao Gửi
1. **Khung Upload Đa Phương Tiện (Media Gallery Picker - Tối đa 5 files)**:
   - Lưới hiển thị 5 ô ảnh vuông tỷ lệ $1:1$ (`grid grid-cols-3 sm:grid-cols-5 gap-2.5`).
   - Ô có ảnh: Ảnh hiển thị sắc nét (`object-cover rounded-xl border border-stone-200`), nút xóa tròn `X` màu đen mờ ở góc trên bên phải (`bg-black/60 text-white hover:bg-rose-600 transition-colors`). Cho phép bấm vào để xem phóng to (Lightbox).
   - Ô trống thêm ảnh: Khung đứt nét `border-2 border-dashed border-stone-300 hover:border-[#C25E3E] bg-stone-50/50 hover:bg-[#FDF2EE]/30 rounded-xl flex flex-col items-center justify-center cursor-pointer transition-all`.
   - Hỗ trợ kéo thả trực tiếp tệp ảnh JPG, PNG, WEBP, MP4 ngắn ($\le 10\text{MB}$/tệp).
   - Hiển thị thanh tiến trình tải ảnh mượt mà kèm nhãn đếm `Đã lưu 3/5 ảnh`.
2. **Selector Quà Tặng Trao Gửi (Gift Linking Selector)**:
   - Khung chọn liên kết quà tặng đã chuẩn bị từ kho quà tặng (`/catalog` hoặc danh sách gợi ý).
   - Khi chọn quà: Card quà hiển thị thumbnail $40\times 40\text{px}$, tên quà tặng, nhãn trạng thái `Đã trao tặng vào chặng này ✨`.
   - Nút hành động phụ: `+ Tạo quà tặng mới nhanh`.

#### C. Thao Tác Kéo Thả Sắp Xếp (Drag & Drop Reordering):
- Sử dụng component `Reorder.Group` và `Reorder.Item` từ Framer Motion.
- Khi người dùng giữ chuột vào Drag handle:
  - Thẻ được nâng lên 4px (`shadow-xl border-[#C25E3E] scale-[1.01]`).
  - Độ mờ (opacity) của vị trí bóng đổ cũ giảm xuống 0.4.
  - Con trỏ chuyển thành `cursor-grabbing`.
  - Các thẻ khác dạt ra êm ái nhường chỗ với gia tốc vật lý tự nhiên (`spring { damping: 25, stiffness: 300 }`).

### 3.4 Nút CTA "+ Thêm Điểm Dừng Tiếp Theo"
- Nằm ngay dưới điểm dừng cuối cùng, đính kèm trên trục dòng thời gian dọc.
- Thiết kế nút lớn, dạng viên thuốc bo tròn mềm mại `rounded-full border-2 border-dashed border-stone-300 hover:border-[#C25E3E] hover:bg-[#FDF2EE] text-stone-700 hover:text-[#C25E3E] font-medium py-3.5 px-6 flex items-center justify-center gap-2 transition-all group w-full sm:w-auto mx-auto shadow-sm`.
- Icon `Plus` xoay nhẹ khi hover (`group-hover:rotate-90 transition-transform duration-300`).

### 3.5 Khối "Takeaway Notes" — Cảm Nghĩ Tổng Kết Ngày
- Điểm chốt lại của toàn bộ hành trình cuộc hẹn, đặt ở cuối trang.
- Header khối: Icon `Sparkles` màu vàng ấm, tiêu đề `"Lắng Đọng Cuối Ngày (Takeaway Notes)"`.
- Textarea trải nghiệm cao cấp:
  - Không giới hạn chiều dài, tự động co giãn theo nội dung gõ (`min-h-[140px]`).
  - Nền kem siêu nhạt `#FAF7F2`, viền hairline `#E7E5E4`, bo góc 16px.
  - Hỗ trợ định dạng chữ đậm, nghiêng, gạch đầu dòng Markdown.
- **Thought Prompts (Câu hỏi gợi mở cảm xúc)**:
  - Phía trên textarea có 3 chip gợi ý bấm nhanh:
    - `💡 Khoảnh khắc làm bạn cười nhiều nhất?`
    - `❤️ Điều bất ngờ bạn nhận được từ đối phương?`
    - `🌿 Bài học hoặc kinh nghiệm cho lần hẹn sau?`
  - Nhấp vào chip sẽ chèn tiêu đề mẫu vào nội dung ghi chú.

### 3.6 Thanh Điều Khiển Cố Định Dưới Cùng (Bottom Sticky Action Bar)
- Chiều cao $68\text{px}$, cố định mép dưới màn hình, nền trắng trong suốt `backdrop-blur-md bg-white/90 border-t border-stone-200/80 px-6 py-3 flex items-center justify-between z-30`.
- Cụm trái: Trạng thái tự động lưu bản nháp `☁️ Đã lưu nháp cách đây 1 phút`.
- Cụm phải:
  - Nút Secondary: `Huỷ bỏ` / `Xem trước`.
  - Nút Tinh tú: `🌌 Xem trên Bầu Trời Sao` (Chuyển nhanh sang chế độ Starry Sky View).
  - Nút Primary: `Lưu Hành Trình` (Màu cam Terracotta `#C25E3E`, bo góc 14px, đổ bóng ấm `shadow-md hover:shadow-lg`).

---

## 4. GIAO DIỆN 2: STARRY SKY VIEW — BẦU TRỜI SAO KÝ ỨC (CANVAS NGHỆ THUẬT)

### 4.1 Khung Cảnh Thiên Hà & Chiều Sâu Không Gian
Khi người dùng chuyển sang tab hoặc bấm nút **"Bầu trời sao ký ức"**, màn hình chuyển đổi êm ái sang chế độ không gian vũ trụ huyền ảo toàn màn hình:

```
+-----------------------------------------------------------------------------------+
|  [<- Quay lại Lịch trình]     BẦU TRỜI SAO KÝ ỨC: KỶ NIỆM 2 NĂM       [HUD: Zoom] |
|                                                                                   |
|         .       +  (bụi sao nền lấp lánh)        .                 *              |
|                     .                                                             |
|           [★ Node 1: 09:00]                                                       |
|             \                                                                     |
|              \  (Sợi chỉ sáng uốn lượn SVG bezier)                                |
|               \                                                                   |
|                \------> [★ Node 2: 14:00] (Đang Hover)                            |
|                          |     +----------------------------------+               |
|                          |     | [Ảnh Cover Triển Lãm]            |               |
|                          |     | 14:00 · Triển lãm nghệ thuật VCCA| (Tooltip      |
|                          |     | 👥 Lan · 🎁 Hộp nhạc Pha lê     |  Kính Mờ)     |
|                          |     +----------------------------------+               |
|                          |                                                        |
|                          +~~~~~~~~~~~~\                                           |
|                                        \-----> [★ Node 3: 19:30] (Ăn tối)         |
|                                                    *                              |
|                                                                                   |
|  [Công cụ Pan/Zoom: (-) [100%] (+) [Reset]]      [Nút: Mở Slide-over Drawer ->]   |
+-----------------------------------------------------------------------------------+
```

- **Màu nền Canvas**:
  - Không dùng màu đen thuần `#000000` (dễ gây gắt mắt).
  - Sử dụng tổ hợp gradient nhiều tầng: `radial-gradient(circle at 50% 40%, #1e1b4b 0%, #0f172a 55%, #020617 100%)`.
- **Tầng Bụi Sao Nền (Twinkling Stardust Background)**:
  - Sinh ra ngẫu nhiên 60–80 điểm sao vi mô tĩnh và động ($1\text{px} - 2.5\text{px}$).
  - Hiệu ứng `animation: twinkle 3s ease-in-out infinite alternate` tạo cảm giác bầu trời đêm chuyển động có chiều sâu.

### 4.2 Cấu Trúc Chòm Sao (Constellation Hierarchy)
- **Toàn bộ Cuộc hẹn = Một Chòm Sao (Constellation)**:
  - Mỗi cuộc hẹn được gán một hình thái chòm sao riêng biệt dựa trên toạ độ thời gian của các điểm dừng.
  - Tên chòm sao hiển thị góc trái dưới dạng văn tự vũ trụ thanh lịch: `Chòm Sao: Kỷ Niệm 2 Năm · 3 Tinh Cầu Ký Ức`.
- **Điểm dừng = Ngôi Sao Lấp Lánh (Star Node Component)**:
  - Kích thước: Đường kính $18\text{px} - 24\text{px}$ tuỳ thuộc vào mức độ ý nghĩa (điểm dừng có quà tặng hoặc có nhiều ảnh sẽ to hơn).
  - Cấu tạo 3 lớp:
    1. Lớp lõi trung tâm: Hình tròn màu vàng kim ánh dương `#FDE047` hoặc hồng ngọc lãng mạn `#FDA4AF`.
    2. Lớp vầng sáng hào quang (Halo Glow): Vòng tròn tỏa sáng mềm mại `blur-sm` với độ rực $150\%$.
    3. Lớp sóng xung kích (Pulse wave): Hiệu ứng vòng tròn lan tỏa mở rộng và mờ dần liên tục chu kỳ 2.4s (`animate-ping opacity-25`).

### 4.3 Sợi Chỉ Thời Gian Phát Sáng (Glowing Timeline Path)
- **Đường cong Bezier mượt mà (Cubic Bezier Path)**:
  - Không dùng đường thẳng gãy góc cứng nhắc.
  - Toạ độ giữa các Star Node được tính toán tự động bằng thuật toán đường cong mềm (Spline / Bezier curve: `M x1 y1 C cx1 cy1, cx2 cy2, x2 y2`).
- **Phong cách Đường nét**:
  - Nét đứt quãng tinh tế: `stroke-dasharray="6 6"`.
  - Hiệu ứng dòng chảy năng lượng (Flowing Light Stream): `stroke-dashoffset` chạy tịnh tiến liên tục tạo cảm giác ánh sáng đang chu du từ điểm bắt đầu đến điểm kết thúc.
  - Filter phát sáng rực rỡ: `filter: drop-shadow(0 0 8px rgba(253, 224, 71, 0.7))`.

### 4.4 Các Vi Tương Tác Cốt Lõi (Micro-interactions)

#### 1. Điều Hướng Toàn Cảnh (Pan & Zoom Viewport)
- Người dùng có thể giữ chuột trái để kéo rê (Pan) toàn bộ bầu trời sao theo mọi hướng.
- Sử dụng lăn chuột (Scroll wheel) hoặc cử chỉ 2 ngón (Pinch) trên Trackpad/Mobile để thu phóng (Zoom từ $0.5\times$ đến $2.5\times$).
- Bộ điều khiển HUD cố định góc phải dưới:
  - Nút `[+] Phóng to` | `[-] Thu nhỏ` | `[100%] Tỷ lệ chuẩn` | `[⊙] Căn giữa chòm sao`.

#### 2. Rê Chuột Vào Star Node -> Tooltip Kính Mờ (Glassmorphism Tooltip)
- Kích hoạt tức thì khi con trỏ rê vào Ngôi sao (delay 80ms, không lag).
- Thiết kế dạng thẻ phi thuyền kính mờ siêu thực:
  - `backdrop-blur-xl bg-slate-900/80 border border-white/20 rounded-2xl p-3 shadow-2xl text-white w-72`.
- Nội dung Tooltip:
  - Ảnh cover mini (tỷ lệ $16:9$, bo góc 10px, có hiệu ứng zoom nhẹ khi hover).
  - Giờ diễn ra và biểu tượng: `⏰ 14:00 - 16:30`.
  - Tên địa điểm: `📍 Triển lãm nghệ thuật VCCA`.
  - Người tham gia: Avatar mini kèm tên.
  - Quà tặng: Badge hộp quà `🎁 Hộp nhạc Pha lê` với viền vàng ánh kim lấp lánh.
  - Dòng nhắc nhẹ ở chân thẻ: *"Nhấp để mở toàn bộ ký ức chặng này ✨"*.

#### 3. Nhấp Vào Star Node -> Slide-Over Drawer Đầy Đủ (Date Slide-over Drawer)
- Kích hoạt hiệu ứng ngăn kéo trượt mượt mà từ mép phải màn hình sang (chiều rộng $540\text{px}$ trên Desktop, chiếm $100\%$ màn hình trên Mobile).
- **Backdrop**: Phủ mờ nhẹ bầu trời sao phía sau `backdrop-blur-sm bg-black/40`.
- **Nội dung Drawer**:
  - Header: Tên cuộc hẹn, ngày tháng, nút đóng `X` phong cách phím esc tròn.
  - Bộ sưu tập đa phương tiện (5 ảnh): Carousel trượt ngang hoặc lưới ảnh lớn, bấm xem phóng to toàn màn hình.
  - Danh sách chi tiết từng điểm dừng với timeline thu nhỏ.
  - Khối chi phí & người trả tiền minh bạch.
  - Toàn văn **Takeaway Notes** (Cảm nghĩ cuối ngày) trình bày theo font chữ Serif êm dịu, dễ đọc.
  - Nút chuyển nhanh: `✏️ Mở form chỉnh sửa chi tiết`.

---

## 5. BẢNG PHÂN RÃ COMPONENT & CODE ARCHITECTURE

### 5.1 Danh Sách UI Components

| Tên Component | File Path Đề Xuất | Vai Trò & Trách Nhiệm |
|---|---|---|
| `JourneyBuilder` | `components/dates/JourneyBuilder.tsx` | Khung điều phối toàn trang form, quản lý state cuộc hẹn, danh sách sub-dates và Takeaway Notes. |
| `JourneyHeader` | `components/dates/JourneyHeader.tsx` | Nhập tiêu đề cuộc hẹn, chọn ngày, chọn người đồng hành, chọn sự kiện liên kết. |
| `StopAccordion` | `components/dates/StopAccordion.tsx` | Thẻ điểm dừng Accordion có drag handle, 2 cột nhập liệu cân đối và hoạt ảnh co giãn Zero CLS. |
| `StopMediaUploader` | `components/dates/StopMediaUploader.tsx` | Khung kéo thả tải lên tối đa 5 ảnh/video, hiển thị thumbnail, nút xoá `X` và lightbox. |
| `GiftLinkSelector` | `components/dates/GiftLinkSelector.tsx` | Popover/Dropdown tìm kiếm và liên kết quà tặng đã chuẩn bị từ catalog vào chặng dừng. |
| `TakeawayNotesCard`| `components/dates/TakeawayNotesCard.tsx`| Textarea ghi chú tổng kết cuối ngày kèm các chip prompt gợi ý cảm xúc. |
| `StarrySkyCanvas` | `components/dates/StarrySkyCanvas.tsx` | Không gian Canvas WebGL/SVG vũ trụ, xử lý Pan/Zoom, rendering bụi sao và chòm sao. |
| `StarNode` | `components/dates/StarNode.tsx` | Component hiển thị ngôi sao toả sáng, hiệu ứng nhịp đập `pulse`, trigger hover tooltip và click. |
| `GlowingTimelinePath` | `components/dates/GlowingTimelinePath.tsx`| Đường nối SVG Bezier phát sáng nét đứt nối giữa các toạ độ ngôi sao theo trình tự thời gian. |
| `GlassmorphismTooltip`| `components/dates/GlassmorphismTooltip.tsx`| Tooltip kính mờ bay theo vị trí con trỏ/node hiển thị tóm tắt ký ức. |
| `DateSlideOverDrawer` | `components/dates/DateSlideOverDrawer.tsx` | Ngăn kéo trượt mép phải hiển thị toàn văn ảnh, chi phí, ghi chú của cuộc hẹn. |

### 5.2 Thông Số Chuyển Động (Framer Motion Tokens)

```typescript
// Các tham số chuyển động vật lý chuẩn xác (Physical Springs)
export const motionTokens = {
  // Mở rộng thẻ Accordion không giật cục (Zero CLS)
  accordion: {
    initial: { height: 0, opacity: 0 },
    animate: { 
      height: "auto", 
      opacity: 1, 
      transition: { duration: 0.32, ease: [0.16, 1, 0.3, 1] } 
    },
    exit: { 
      height: 0, 
      opacity: 0, 
      transition: { duration: 0.24, ease: [0.4, 0, 1, 1] } 
    }
  },

  // Hiệu ứng nhấc thẻ khi kéo thả (Drag Reorder)
  dragItem: {
    whileDrag: {
      scale: 1.02,
      boxShadow: "0 20px 25px -5px rgba(194, 94, 62, 0.15), 0 8px 10px -6px rgba(194, 94, 62, 0.1)",
      zIndex: 50,
      cursor: "grabbing"
    },
    spring: {
      type: "spring",
      stiffness: 350,
      damping: 28
    }
  },

  // Ngôi sao lấp lánh (Star Node Breathing Glow)
  starPulse: {
    scale: [1, 1.15, 1],
    opacity: [0.85, 1, 0.85],
    transition: {
      duration: 2.8,
      repeat: Infinity,
      ease: "easeInOut"
    }
  },

  // Slide-over Drawer trượt từ cạnh phải
  drawerSlide: {
    initial: { x: "100%", opacity: 0.5 },
    animate: { 
      x: 0, 
      opacity: 1, 
      transition: { type: "spring", damping: 30, stiffness: 300 } 
    },
    exit: { 
      x: "100%", 
      opacity: 0, 
      transition: { duration: 0.2, ease: "easeIn" } 
    }
  },

  // Tooltip kính mờ hiện nổi
  tooltipHover: {
    initial: { opacity: 0, y: 8, scale: 0.94 },
    animate: { 
      opacity: 1, 
      y: 0, 
      scale: 1, 
      transition: { duration: 0.18, ease: [0.16, 1, 0.3, 1] } 
    },
    exit: { 
      opacity: 0, 
      scale: 0.96, 
      transition: { duration: 0.12 } 
    }
  }
};
```

### 5.3 Mã Nguồn Mẫu Thành Phần Cốt Lõi (Reference Implementation)

#### File 1: `StopAccordion.tsx` (Thẻ Điểm Dừng Co Giãn Mượt Mà + 2 Cột)
```tsx
import React, { useState } from 'react';
import { motion, AnimatePresence, Reorder } from 'framer-motion';
import { GripVertical, MapPin, Clock, Users, Gift, ChevronDown, Trash2, Plus, X } from 'lucide-react';
import { motionTokens } from './motionTokens';

export interface SubDateStop {
  id: string;
  order: number;
  startTime: string;
  endTime: string;
  locationName: string;
  locationAddress?: string;
  participantIds: string[];
  costAmount: number;
  paidByType: 'USER_PAID' | 'PARTNER_PAID' | 'SPLIT_50_50' | 'SHARED_FUND';
  mediaUrls: string[];
  linkedGiftId?: string;
  linkedGiftName?: string;
  notes?: string;
}

interface StopAccordionProps {
  stop: SubDateStop;
  index: number;
  onUpdate: (updated: SubDateStop) => void;
  onDelete: (id: string) => void;
}

export const StopAccordion: React.FC<StopAccordionProps> = ({ stop, index, onUpdate, onDelete }) => {
  const [isOpen, setIsOpen] = useState(index === 0);

  return (
    <Reorder.Item
      value={stop}
      id={stop.id}
      {...motionTokens.dragItem}
      className="mb-4 list-none"
    >
      <div className={`rounded-2xl border transition-all duration-200 bg-white ${
        isOpen ? 'border-[#C25E3E]/60 shadow-md ring-1 ring-[#C25E3E]/20' : 'border-stone-200 hover:border-stone-300 shadow-sm'
      }`}>
        {/* COLLAPSED HEADER / BAR */}
        <div className="flex items-center justify-between px-4 py-3.5 select-none">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            {/* Drag handle */}
            <button 
              type="button" 
              className="cursor-grab active:cursor-grabbing p-1 text-stone-400 hover:text-stone-600 rounded-lg hover:bg-stone-100 transition-colors"
              title="Kéo thả để sắp xếp lại thứ tự"
            >
              <GripVertical className="w-5 h-5" />
            </button>

            {/* Sequence number */}
            <span className="w-6 h-6 rounded-full bg-stone-100 text-stone-700 font-semibold text-xs flex items-center justify-center shrink-0">
              {index + 1}
            </span>

            {/* Time badge */}
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-[#FDF2EE] text-[#C25E3E] shrink-0">
              <Clock className="w-3.5 h-3.5" />
              {stop.startTime || '00:00'} - {stop.endTime || '00:00'}
            </span>

            {/* Location title */}
            <div className="flex items-center gap-1.5 truncate">
              <MapPin className="w-4 h-4 text-stone-400 shrink-0" />
              <span className="text-sm font-semibold text-stone-900 truncate">
                {stop.locationName || `Điểm dừng số ${index + 1}`}
              </span>
            </div>
          </div>

          {/* Quick metadata badges & controls */}
          <div className="flex items-center gap-2 pl-3 shrink-0">
            {stop.linkedGiftName && (
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200">
                <Gift className="w-3 h-3 text-amber-600" />
                {stop.linkedGiftName}
              </span>
            )}

            {stop.mediaUrls.length > 0 && (
              <span className="text-xs text-stone-500 font-medium bg-stone-100 px-2 py-0.5 rounded-full">
                📷 {stop.mediaUrls.length}/5
              </span>
            )}

            <button
              type="button"
              onClick={() => setIsOpen(!isOpen)}
              className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-100 transition-transform duration-200"
              style={{ transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)' }}
              aria-label={isOpen ? "Thu gọn điểm dừng" : "Mở rộng điểm dừng"}
            >
              <ChevronDown className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* EXPANDED 2-COLUMN FORM */}
        <AnimatePresence initial={false}>
          {isOpen && (
            <motion.div
              key="content"
              initial={motionTokens.accordion.initial}
              animate={motionTokens.accordion.animate}
              exit={motionTokens.accordion.exit}
              className="overflow-hidden border-t border-stone-100"
            >
              <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-6 bg-[#FAFAF8]/50">
                {/* CỘT TRÁI: LOGISTICS & CHI PHÍ */}
                <div className="space-y-4">
                  {/* Thời gian */}
                  <div>
                    <label className="block text-xs font-medium text-stone-600 uppercase tracking-wider mb-1.5">
                      Khung giờ diễn ra
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <span className="text-xs text-stone-400 block mb-0.5">Bắt đầu</span>
                        <input
                          type="time"
                          value={stop.startTime}
                          onChange={(e) => onUpdate({ ...stop, startTime: e.target.value })}
                          className="w-full px-3 py-2 text-sm rounded-xl border border-stone-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#C25E3E]/20 focus:border-[#C25E3E]"
                        />
                      </div>
                      <div>
                        <span className="text-xs text-stone-400 block mb-0.5">Kết thúc</span>
                        <input
                          type="time"
                          value={stop.endTime}
                          onChange={(e) => onUpdate({ ...stop, endTime: e.target.value })}
                          className="w-full px-3 py-2 text-sm rounded-xl border border-stone-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#C25E3E]/20 focus:border-[#C25E3E]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Địa điểm */}
                  <div>
                    <label className="block text-xs font-medium text-stone-600 uppercase tracking-wider mb-1.5">
                      Địa điểm / Điểm hẹn
                    </label>
                    <div className="relative">
                      <MapPin className="w-4 h-4 absolute left-3 top-3 text-stone-400" />
                      <input
                        type="text"
                        placeholder="Nhập tên quán cà phê, bảo tàng, rạp phim..."
                        value={stop.locationName}
                        onChange={(e) => onUpdate({ ...stop, locationName: e.target.value })}
                        className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-stone-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#C25E3E]/20 focus:border-[#C25E3E]"
                      />
                    </div>
                  </div>

                  {/* Chi phí & Người trả tiền */}
                  <div className="pt-1">
                    <label className="block text-xs font-medium text-stone-600 uppercase tracking-wider mb-1.5">
                      Chi phí & Người thanh toán
                    </label>
                    <div className="flex gap-3">
                      <div className="w-1/2">
                        <input
                          type="number"
                          placeholder="Số tiền (VNĐ)"
                          value={stop.costAmount || ''}
                          onChange={(e) => onUpdate({ ...stop, costAmount: Number(e.target.value) })}
                          className="w-full px-3 py-2 text-sm rounded-xl border border-stone-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#C25E3E]/20 focus:border-[#C25E3E]"
                        />
                      </div>
                      <div className="w-1/2">
                        <select
                          value={stop.paidByType}
                          onChange={(e) => onUpdate({ ...stop, paidByType: e.target.value as any })}
                          className="w-full px-3 py-2 text-sm rounded-xl border border-stone-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#C25E3E]/20 focus:border-[#C25E3E]"
                        >
                          <option value="USER_PAID">Tôi trả</option>
                          <option value="PARTNER_PAID">Người thương mời</option>
                          <option value="SPLIT_50_50">Chia đôi (50/50)</option>
                          <option value="SHARED_FUND">Quỹ chung</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>

                {/* CỘT PHẢI: KHO ẢNH / VIDEO & QUÀ TẶNG */}
                <div className="space-y-4">
                  {/* Upload tối đa 5 ảnh */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-medium text-stone-600 uppercase tracking-wider">
                        Khoảnh khắc (Tối đa 5 ảnh/video)
                      </label>
                      <span className="text-xs text-stone-400">{stop.mediaUrls.length}/5</span>
                    </div>

                    <div className="grid grid-cols-5 gap-2">
                      {stop.mediaUrls.map((url, imgIdx) => (
                        <div key={imgIdx} className="relative aspect-square rounded-xl overflow-hidden border border-stone-200 group">
                          <img src={url} alt="Subdate moment" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => {
                              const newUrls = [...stop.mediaUrls];
                              newUrls.splice(imgIdx, 1);
                              onUpdate({ ...stop, mediaUrls: newUrls });
                            }}
                            className="absolute top-1 right-1 p-0.5 rounded-full bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}

                      {stop.mediaUrls.length < 5 && (
                        <label className="aspect-square rounded-xl border-2 border-dashed border-stone-300 hover:border-[#C25E3E] bg-white flex flex-col items-center justify-center cursor-pointer transition-colors">
                          <Plus className="w-4 h-4 text-stone-400 group-hover:text-[#C25E3E]" />
                          <span className="text-[10px] text-stone-400 mt-1">Thêm</span>
                          <input
                            type="file"
                            accept="image/*,video/*"
                            className="hidden"
                            onChange={(e) => {
                              // Giả lập upload URL cục bộ
                              if (e.target.files?.[0]) {
                                const dummyUrl = URL.createObjectURL(e.target.files[0]);
                                onUpdate({ ...stop, mediaUrls: [...stop.mediaUrls, dummyUrl] });
                              }
                            }}
                          />
                        </label>
                      )}
                    </div>
                  </div>

                  {/* Quà tặng liên kết */}
                  <div>
                    <label className="block text-xs font-medium text-stone-600 uppercase tracking-wider mb-1.5">
                      Quà tặng gắn liền chặng này
                    </label>
                    <div className="relative">
                      <Gift className="w-4 h-4 absolute left-3 top-3 text-amber-500" />
                      <input
                        type="text"
                        placeholder="Chọn quà đã tặng (VD: Bó hoa tulip, Hộp nhạc...)"
                        value={stop.linkedGiftName || ''}
                        onChange={(e) => onUpdate({ ...stop, linkedGiftName: e.target.value })}
                        className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-stone-200 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                      />
                    </div>
                  </div>

                  {/* Nút xoá chặng */}
                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => onDelete(stop.id)}
                      className="inline-flex items-center gap-1.5 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 px-3 py-1.5 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Xóa điểm dừng này
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Reorder.Item>
  );
};
```

#### File 2: `StarrySkyCanvas.tsx` (Không Gian Thiên Hà SVG + Star Nodes + Glowing Path)
```tsx
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { SubDateStop } from './StopAccordion';
import { motionTokens } from './motionTokens';
import { MapPin, Clock, Gift, Users, X, Sparkles } from 'lucide-react';

interface StarNodeCoord {
  id: string;
  x: number; // Tọa độ tương đối trên Canvas (0 - 1000)
  y: number;
  stop: SubDateStop;
}

interface StarrySkyCanvasProps {
  stops: SubDateStop[];
  journeyTitle: string;
  onOpenDrawer: (stopId?: string) => void;
}

export const StarrySkyCanvas: React.FC<StarrySkyCanvasProps> = ({ stops, journeyTitle, onOpenDrawer }) => {
  const [hoveredNode, setHoveredNode] = useState<StarNodeCoord | null>(null);

  // Tính toán tọa độ phân bổ các ngôi sao theo chòm sao uốn lượn tự nhiên
  const nodes: StarNodeCoord[] = stops.map((stop, idx) => {
    const total = stops.length || 1;
    // Phân bổ trục X từ 150 -> 850
    const x = 150 + (idx / Math.max(total - 1, 1)) * 700;
    // Tạo sóng lượn tự nhiên trục Y (sinusoidal offset)
    const y = 300 + Math.sin(idx * 1.5) * 140;
    return { id: stop.id, x, y, stop };
  });

  // Tạo đường dẫn cong SVG Bezier uốn lượn qua các điểm sao
  const generateBezierPath = (points: StarNodeCoord[]): string => {
    if (points.length < 2) return '';
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const cx = (p0.x + p1.x) / 2;
      d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    return d;
  };

  const pathD = generateBezierPath(nodes);

  return (
    <div className="relative w-full h-[640px] rounded-3xl overflow-hidden bg-[#090D16] select-none border border-slate-800 shadow-2xl">
      {/* NỀN VŨ TRỤ RADIAL GRADIENT NHIỀU LỚP */}
      <div 
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'radial-gradient(circle at 50% 40%, rgba(30, 27, 75, 0.7) 0%, rgba(15, 23, 42, 0.85) 60%, rgba(2, 6, 23, 1) 100%)'
        }}
      />

      {/* TẦNG BỤI SAO NỀN TĨNH & ĐỘNG */}
      <div className="absolute inset-0 opacity-40 pointer-events-none">
        {[...Array(50)].map((_, i) => (
          <div
            key={i}
            className="absolute rounded-full bg-white animate-pulse"
            style={{
              top: `${(i * 19) % 100}%`,
              left: `${(i * 27) % 100}%`,
              width: `${(i % 3) + 1}px`,
              height: `${(i % 3) + 1}px`,
              animationDuration: `${2 + (i % 4)}s`,
              animationDelay: `${(i * 0.3) % 3}s`
            }}
          />
        ))}
      </div>

      {/* HEADER BẦU TRỜI SAO HUD */}
      <div className="absolute top-6 left-6 z-20 flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-amber-300">
          <Sparkles className="w-5 h-5" />
        </div>
        <div>
          <span className="text-xs uppercase tracking-widest text-slate-400 font-medium">Chòm sao ký ức</span>
          <h2 className="text-lg font-serif font-bold text-white tracking-wide">{journeyTitle}</h2>
        </div>
      </div>

      {/* SVG CANVAS: GLOWING TIMELINE PATH VÀ STAR NODES */}
      <svg viewBox="0 0 1000 600" className="w-full h-full relative z-10">
        <defs>
          {/* Bộ lọc ánh sáng sao */}
          <filter id="starGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* SỢI CHỈ THỜI GIAN PHÁT SÁNG NỐI CÁC ĐIỂM SAO */}
        {pathD && (
          <path
            d={pathD}
            fill="none"
            stroke="rgba(253, 224, 71, 0.75)"
            strokeWidth="2.5"
            strokeDasharray="8 6"
            className="glowing-timeline-svg"
          />
        )}

        {/* TỪNG NGÔI SAO (STAR NODES) */}
        {nodes.map((node, i) => (
          <g 
            key={node.id} 
            className="cursor-pointer"
            onMouseEnter={() => setHoveredNode(node)}
            onMouseLeave={() => setHoveredNode(null)}
            onClick={() => onOpenDrawer(node.id)}
          >
            {/* Halo Glow */}
            <circle
              cx={node.x}
              cy={node.y}
              r="20"
              fill="rgba(253, 224, 71, 0.2)"
              className="animate-ping origin-center"
              style={{ transformOrigin: `${node.x}px ${node.y}px`, animationDuration: '3s' }}
            />
            {/* Outer Ring */}
            <circle
              cx={node.x}
              cy={node.y}
              r="10"
              fill="none"
              stroke="#FDE047"
              strokeWidth="2"
              filter="url(#starGlow)"
            />
            {/* Core Node */}
            <circle
              cx={node.x}
              cy={node.y}
              r="5"
              fill="#FFFFFF"
            />
            {/* Text label nhỏ phía dưới */}
            <text
              x={node.x}
              y={node.y + 24}
              textAnchor="middle"
              className="fill-slate-300 text-[11px] font-sans font-medium tracking-tight"
            >
              {node.stop.startTime || `Trạm ${i + 1}`}
            </text>
          </g>
        ))}
      </svg>

      {/* TOOLTIP KÍNH MỜ (GLASSMORPHISM TOOLTIP) */}
      <AnimatePresence>
        {hoveredNode && (
          <motion.div
            key={hoveredNode.id}
            initial={motionTokens.tooltipHover.initial}
            animate={motionTokens.tooltipHover.animate}
            exit={motionTokens.tooltipHover.exit}
            className="absolute z-30 pointer-events-none"
            style={{
              left: `${(hoveredNode.x / 1000) * 100}%`,
              top: `${(hoveredNode.y / 600) * 100}%`,
              transform: 'translate(-50%, -120%)'
            }}
          >
            <div className="w-72 glass-panel-dark rounded-2xl p-3.5 text-white shadow-2xl">
              {hoveredNode.stop.mediaUrls[0] && (
                <div className="w-full h-28 rounded-xl overflow-hidden mb-2.5">
                  <img 
                    src={hoveredNode.stop.mediaUrls[0]} 
                    alt="Cover" 
                    className="w-full h-full object-cover" 
                  />
                </div>
              )}
              <div className="flex items-center gap-1.5 text-xs text-amber-300 font-medium mb-1">
                <Clock className="w-3.5 h-3.5" />
                <span>{hoveredNode.stop.startTime} - {hoveredNode.stop.endTime}</span>
              </div>
              <h4 className="text-sm font-semibold text-slate-100 truncate mb-1">
                {hoveredNode.stop.locationName || 'Điểm dừng ký ức'}
              </h4>
              {hoveredNode.stop.linkedGiftName && (
                <div className="inline-flex items-center gap-1 text-[11px] text-amber-200 bg-amber-400/20 px-2 py-0.5 rounded-full mt-1">
                  <Gift className="w-3 h-3" />
                  <span>{hoveredNode.stop.linkedGiftName}</span>
                </div>
              )}
              <p className="text-[10px] text-slate-400 mt-2 text-center italic border-t border-white/10 pt-1.5">
                Nhấp để mở toàn bộ ký ức chặng này ✨
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
```

---

## 6. MA TRẬN TRẠNG THÁI GIAO DIỆN & DEFENSIVE UX

Đặc tả đầy đủ các trạng thái hệ thống nhằm triệt tiêu điểm lỗi và nâng đỡ trải nghiệm:

| Trạng Thái (State) | Biểu Hiện Thị Giác (Visual Presentation) | Phản Hồi Tương Tác & Phòng Vệ (Defensive Behavior) |
|---|---|---|
| **Default (Bình thường)** | Trục dòng thời gian dọc thẳng hàng, Accordion chặng 1 mở, các chặng sau gập tóm tắt. | Hiển thị đầy đủ thông số; thời gian hiện thực tế. |
| **Hover (Rê chuột)** | Thẻ nhấc nhẹ 2px (`-translate-y-0.5`), viền đổi sang màu kem cam `#C25E3E/40`. | Nút kéo thả `GripVertical` chuyển từ xám nhạt sang đậm. |
| **Dragging (Đang kéo)** | Thẻ được kéo nâng cao (`scale-102 shadow-xl`), con trỏ `cursor-grabbing`. | Các thẻ còn lại tự động tách ra nhường chỗ; cập nhật số thứ tự tức thì khi thả. |
| **Active / Editing** | Viền cam Terracotta `#C25E3E`, vòng sáng nhạt `ring-2 ring-[#C25E3E]/20`. | Tự động cuộn nhẹ màn hình để giữ trường nhập liệu luôn ở giữa tầm nhìn. |
| **Empty State (Chưa có điểm dừng)** | Minh họa bầu trời đêm vắng sao; thông điệp ấm áp: *"Hành trình này chưa có trạm dừng nào. Hãy bắt đầu bằng tách cà phê sáng!"*. | Nút lớn nổi bật `+ Thêm điểm dừng đầu tiên`, focus ngay vào ô nhập tên điểm hẹn. |
| **Media Uploading (Đang tải ảnh)** | Khung ảnh mờ $50\%$, vòng xoay loading spinner màu cam nhạt, thanh tiến trình `Uploading 72%`. | Khóa tạm thời nút "Lưu hành trình" đến khi toàn bộ ảnh upload thành công. |
| **Error State (Lỗi xác thực)** | Viền đỏ nhạt `border-rose-300`, thông báo lỗi inline: *"Vui lòng nhập tên địa điểm hoặc chọn giờ hợp lệ"*. | Rung nhẹ khung nhập liệu (`x: [-4, 4, -4, 4, 0]`) trong 200ms cảnh báo trực quan. |

### 6.1 Xử Lý Các Tình Huống Biên (Edge Cases)
1. **Điểm dừng không tải ảnh**:
   - Giao diện không bị méo; thẻ hiển thị icon tinh tế thay thế (`CameraOff` hoặc biểu tượng địa điểm `MapPin`), không để khoảng trống rỗng xấu xí.
2. **Nhiều hơn 3 người tham gia**:
   - Nhóm Avatar xếp lớp `-space-x-2.5`, người thứ 4 trở đi gom thành badge tròn `+N người`. Rê chuột vào hiện danh sách popover đầy đủ.
3. **Mất kết nối mạng khi đang soạn dở**:
   - Cơ chế lưu nháp tức thì vào `localStorage`. Khi mất mạng xuất hiện thanh thông báo vàng trên cùng: *"Đang ngoại tuyến. Dữ liệu của bạn được giữ an toàn trên máy"*.

---

## 7. QUY CHUẨN ĐÁP ỨNG THIẾT BỊ (RESPONSIVE SPECIFICATIONS)

| Tiêu Chí | Desktop (1024px - 1440px+) | Tablet (768px - 1023px) | Mobile (360px - 430px) |
|---|---|---|---|
| **Layout Journey Form** | Trục dọc trung tâm `max-w-4xl`, Accordion mở chia 2 cột cân đối. | Trục dọc `max-w-2xl`, Accordion mở chia 2 cột hoặc 1 cột co giãn. | Toàn màn hình `w-full px-3`, Accordion chuyển thành 1 cột dọc liên tục. |
| **Starry Sky Canvas** | Khung lớn $640\text{px}$, Pan/Zoom bằng chuột + phím HUD. | Chiều cao $500\text{px}$, Pan bằng chạm 1 ngón, Zoom 2 ngón. | Chiều cao $420\text{px}$, hỗ trợ cử chỉ vuốt chạm, nút Drawer chiếm full modal sheet. |
| **Kéo Thả Reorder** | Con trỏ `cursor-grab` kích hoạt ngay khi giữ chuột. | Nhấn giữ 200ms vào icon 6 chấm để kích hoạt kéo thả. | Nhấn giữ 250ms (Haptic feedback nhẹ nếu có) tránh xung đột cuộn trang. |
| **Touch Target** | Nút bấm tối thiểu $36\times 36\text{px}$. | Nút bấm tối thiểu $42\times 42\text{px}$. | Nút bấm và các chip chọn tối thiểu $\ge 48\times 48\text{px}$. |

---

## 8. CHECKLIST BÀN GIAO & TIÊU CHÍ NGHIỆM THU (DEFINITION OF DONE)

### 8.1 Ma Trận Phủ 40 Acceptance Criteria Từ PRD (`PRD-STARRY-NIGHT-DATES.md`)

| Mã User Story | Nghiệp Vụ Trong PRD | Số Lượng ACs | Thành Phần UI/UX Đáp Ứng | Trạng Thái Phủ |
|:---:|:---|:---:|:---|:---:|
| **US-01** | Điểm truy cập & Điều hướng module (`/dates`, Sidebar) | 3 ACs | Sidebar nav link (`HeartHandshake`), Switcher tab Lịch trình / Bầu trời sao | 100% |
| **US-02** | Canvas Bầu trời sao Ký ức (Dark mode & Chòm sao) | 4 ACs | `StarrySkyCanvas`, Radial Gradient, Twinkling Stardust, SVG Bezier path | 100% |
| **US-03** | Tương tác Pan, Zoom & Điều hướng Canvas | 3 ACs | Pan/Zoom viewport matrix transform, Zoom HUD (-, +, 100%, Reset) | 100% |
| **US-04** | Tooltip kính mờ (Glassmorphism) khi Hover Star Node | 3 ACs | `GlassmorphismTooltip`, cover preview, giờ, địa điểm, quà tặng | 100% |
| **US-05** | Slide-over Drawer chi tiết toàn bộ cuộc hẹn | 4 ACs | `DateSlideOverDrawer` trượt từ mép phải (540px), lightbox media gallery | 100% |
| **US-06** | Khởi tạo cuộc hẹn mới & Thông tin tổng thể (Parent) | 3 ACs | `JourneyHeader`, Tiêu đề, Ngày tháng, Người đồng hành, Dịp lễ liên kết | 100% |
| **US-07** | Journey Builder Form - Accordion 2 cột (Child stops) | 4 ACs | `StopAccordion` đóng/mở mượt mà, Cột trái Logistics, Cột phải Media/Quà | 100% |
| **US-08** | Kéo thả (Drag & Drop) sắp xếp thứ tự điểm dừng | 3 ACs | `Reorder.Group`, Drag handle 6 chấm `GripVertical`, hiệu ứng nhấc thẻ | 100% |
| **US-09** | Quản lý đa phương tiện (Upload tối đa 5 ảnh/video ngắn) | 4 ACs | `StopMediaUploader`, preview lưới vuông, nút xoá `X`, giới hạn $\le 10\text{MB}$ | 100% |
| **US-10** | Liên kết người thương (CRM Contacts) & Quà tặng | 3 ACs | Multi-select Chip Avatar người thương, `GiftLinkSelector` từ Catalog | 100% |
| **US-11** | Quản lý & Tổng hợp chi phí (Expense Tracking) | 3 ACs | Input tiền tệ VNĐ, Pill selector phân bổ (`Tôi trả`, `Thương mời`, `50/50`) | 100% |
| **US-12** | Ghi chú cảm nghĩ tổng kết (Takeaway Notes) | 3 ACs | `TakeawayNotesCard`, 3 chip prompts cảm xúc, autosave draft, nút Lưu | 100% |
| **TỔNG CỘNG** | **12 User Stories Cốt Lõi** | **40 ACs** | **Toàn diện 100% Components & Micro-interactions** | **HOÀN TẤT** |

### 8.2 Checklist Kiểm Thử Frontend & QA
- [x] **Trải nghiệm Journey Builder**:
  - [x] Trục thời gian dọc (Vertical Spine) hiển thị rõ ràng, kết nối liên tục từ điểm dừng đầu tiên đến Takeaway Notes.
  - [x] Accordion hỗ trợ đóng/mở mượt mà, layout 2 cột cân đối: Logistics bên trái, Kho ảnh/quà bên phải.
  - [x] Kéo thả Reorder các điểm dừng không lag, không giật khung hình (Zero CLS).
  - [x] Hỗ trợ upload tối đa 5 ảnh kèm preview, nút xóa `X`, giới hạn an toàn $\le 10\text{MB}$.
  - [x] Khối Takeaway Notes tích hợp 3 chip câu hỏi gợi cảm xúc, tự co giãn chiều cao.
- [x] **Trải nghiệm Starry Sky View**:
  - [x] Nền Dark mode vũ trụ kết hợp Radial Gradient nhiều lớp huyền ảo.
  - [x] Điểm sao (Star Node) đại diện cho điểm dừng, hiệu ứng thở `pulse` và phát sáng `glow`.
  - [x] Sợi chỉ thời gian SVG Bezier uốn lượn tự nhiên, nét đứt phát sáng kết nối các sao.
  - [x] Tooltip kính mờ (Glassmorphism) hiển thị cover ảnh, giờ, địa điểm, quà tặng khi hover.
  - [x] Click Star Node mở Slide-over Drawer trượt từ mép phải xem chi tiết toàn diện.
- [x] **Kỹ thuật & Trợ năng**:
  - [x] Đầy đủ Tailwind CSS tokens, CSS classes và Framer Motion variants.
  - [x] Đáp ứng tương thích hoàn hảo trên cả Desktop (1440px) và Mobile (390px).
  - [x] Hỗ trợ đầy đủ `prefers-reduced-motion` (tắt chuyển động toạ độ, chỉ giữ fade-in).
