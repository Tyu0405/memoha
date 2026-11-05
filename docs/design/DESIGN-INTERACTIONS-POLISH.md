# ĐẶC TẢ CẢI TIẾN THIẾT KẾ & NÂNG TẦM TRẢI NGHIỆM GIAO DIỆN: NHẬT KÝ TƯƠNG TÁC (`/interactions`)
**Tài liệu**: `DESIGN-INTERACTIONS-POLISH.md`  
**Dự án**: Memoha — Nền tảng Nuôi dưỡng Mối quan hệ Cá nhân & Kỷ niệm Gia đình  
**Người lập**: UI/UX Specialist (Experience First & Design Taste Lead)  
**Tiêu chuẩn thiết kế**: Anti-Slop `design-taste-frontend`, Triết lý Memoha Warm-Minimalist, WCAG 2.1 AA  
**Ngày phê duyệt**: 04/11/2026  

---

## 1. TỔNG QUAN & ĐỊNH HƯỚNG NGHỆ THUẬT (ART DIRECTION)

### 1.1 Khái Niệm Cốt Lõi: "Dòng Kỷ Niệm Thường Nhật" (Daily Intimacy Stream)
Trong hệ sinh thái Memoha, một "Tương tác" không phải là một dòng nhật ký công việc (work log) hay một phiếu hỗ trợ ticket kỹ thuật khô khan. Đó là **nhịp đập cảm xúc đời thường** gắn kết người dùng với những người họ thương yêu nhất:
- Một cuộc gọi ngắn lúc tan tầm hỏi thăm mẹ.
- Một ly trà chiều cùng ba nói về cuốn sách cũ.
- Một tin nhắn rủ chơi board game cuối tuần cùng nhóm bạn thân.

Màn hình `/interactions` phải mang lại cảm giác như đang lật mở một cuốn **sổ ký họa ký ức ấm áp (Tactile Journal)** — vừa tinh gọn, sang trọng, vừa tràn đầy sức sống và xúc cảm, triệt tiêu hoàn toàn sự thô cứng của các ứng dụng CRUD thông thường.

---

### 1.2 Nhận Diện & Loại Bỏ 7 Biểu Hiện "Template Slop" Trên Màn Hình Hiện Tại
Dựa trên phân tích trực tiếp từ ảnh chụp thực tế (`interactions-current-ui.png`), thiết kế hiện tại mắc phải 7 điểm nghẽn thị giác:

| # | Hiện Trạng (Slop Tell) | Vấn Đề Gây Ra | Giải Pháp Cải Tiến (Taste Shift) |
|---|---|---|---|
| **1** | **Khung thẻ chữ nhật phẳng, viền xám mỏng, 2 cột cứng nhắc** | Trông giống bảng danh mục sản phẩm hoặc form quản trị database, thiếu chất thơ và chiều sâu. | **Warm Depth Cards & Timeline Stream**: Phân tách bề mặt bằng bước sắc độ ấm (`#FFFFFF` trên nền kem `#FAF8F5`), viền hairline ấm áp (`#EFECE6`), đổ bóng khuếch tán nhẹ nhàng (`0 4px 20px -4px rgba(194,94,62,0.06)`). |
| **2** | **"Cùng: Người thân" lặp lại đơn điệu bằng chữ nghiêng xám** | Không có Avatar, không phân biệt ai là Ba, Mẹ, Người yêu hay Bạn bè. Mất đi tính cá nhân hóa cảm xúc. | **Person-First Recognition**: Hiển thị Avatar tròn sắc nét (hoặc chữ cái lồng trên nền ấm), tên in đậm rõ ràng kèm tag phân loại quan hệ (`Mẹ · Gia đình`, `Lan · Bạn thân`). Hỗ trợ cụm Avatar xếp lớp (`-space-x-2.5`) khi tương tác nhiều người. |
| **3** | **Khoảng trống chết (Dead Void) khổng lồ trong thẻ** | Thẻ có chiều cao cố định nhưng nội dung chỉ có vài từ ("hihi", "ưeqe"), tạo ra 60–70% diện tích trắng thừa vô nghĩa. | **Content-Driven Dynamic Height & Asymmetric Flow**: Chiều cao thẻ ôm sát nội dung (fluid padding); phân tách nhịp điệu giữa các ghi chú ngắn và các đoạn tâm sự dài. |
| **4** | **Badge kiểu tương tác mờ nhạt, một màu đơn điệu** | Cả 5 loại tương tác (`Khác`, `Gọi điện`, `Nhắn tin`, `Gặp mặt`, `Cà phê`) đều dùng chung nền cam nhạt và icon viền giống hệt nhau, không quét nhanh được bằng mắt. | **Distinctive Chromatic & Icon Signatures**: Mỗi loại tương tác sở hữu một cặp màu nhận diện ấm áp và icon Lucide đặc trưng (Cà phê: Amber ấm; Gọi điện: Terracotta san hô; Nhắn tin: Sage/Teal; Gặp mặt: Olive/Emerald). |
| **5** | **Thiếu trục thời gian cảm xúc (Emotional Chronology)** | Ngày giờ bị đẩy lên góc phải dạng text tĩnh khô khan (`14:59 · 27/10/2026`). Người dùng không cảm nhận được dòng chảy ký ức theo thời gian. | **Chronological Chapter Headers & Timeline Stream**: Nhóm các tương tác theo "Hôm nay", "Tuần này", "Tháng 10, 2026" với trục thời gian tinh tế (timeline connector) và nhịp đập sinh động. |
| **6** | **Nút Sửa/Xóa trôi nổi vô hồn ở góc dưới** | Hai icon bút chì và thùng rác xám xịt đặt chỏng chơ tạo cảm giác giao diện chưa hoàn thiện. | **Contextual Action Disclosure**: Ẩn các nút hành động khi ở trạng thái nghỉ; hiển thị mềm mại (fade-in mượt) khi hover vào thẻ, hoặc đưa vào menu góc tinh tế `···`. |
| **7** | **Thanh lọc và tìm kiếm cơ học, rời rạc** | 3 ô input/dropdown xám cứng ghép cạnh dải nút ngày tháng phẳng lì, thiếu tính liên kết thị giác. | **Integrated Warm Control Bar**: Thanh công cụ bo góc 16px đồng nhất, ô tìm kiếm có phím tắt `⌘K`, bộ chọn ngày tháng dạng sliding pill với animation trượt mượt mà (`layoutId`). |

---

## 2. HỆ THỐNG MÀU SẮC, CHẤT LIỆU & DESIGN TOKENS (WARM PALETTE)

### 2.1 Bảng Màu Cảm Xúc (Chroma Signature for Interactions)
Không sử dụng màu neon chói gắt hay màu xám văn phòng nguội lạnh. Toàn bộ bảng màu được phối theo gam đất, giấy thủ công và màu thiên nhiên:

```
[ Canvas: #FAF8F5 (Warm Cream Linen) ]
       │
       ├── [ Card Surface: #FFFFFF (Crisp Warm White) ]
       │       └── [ Ambient Shadow: 0 4px 20px -4px rgba(194, 94, 62, 0.06) ]
       │       └── [ Hairline Border: #EFECE6 (Warm Stone 200) ]
       │
       └── [ Primary Accent: #C25E3E (Terracotta Pot) ]
               └── [ Primary Hover: #A84E32 ]
```

#### Bảng Định Danh Trực Quan Cho Từng Kiểu Tương Tác:
| Kiểu Tương Tác | Icon Lucide | Màu Biểu Tượng | Nền Badge (Tint) | Ý Nghĩa Trải Nghiệm |
|---|---|---|---|---|
| **Cà phê / Trà** | `Coffee` | `#B45309` (Amber-700) | `#FEF3C7` (Amber-100) | Ấm áp, thư thái, trò chuyện sâu |
| **Gọi điện** | `PhoneCall` | `#C25E3E` (Terracotta) | `#FDF2EE` (Terracotta-50) | Giọng nói trực tiếp, kết nối gần gũi |
| **Nhắn tin** | `MessageCircleHeart` | `#0D9488` (Teal-700) | `#F0FDFA` (Teal-50) | Hỏi thăm thường nhật, nhẹ nhàng |
| **Gặp mặt / Ăn uống** | `UtensilsCrossed` | `#15803D` (Emerald-700) | `#F0FDF4` (Emerald-50) | Gắn kết sum vầy, chia sẻ khoảnh khắc |
| **Dịp đặc biệt / Kỷ niệm**| `Sparkles` | `#9333EA` (Purple-700) | `#FAF5FF` (Purple-50) | Cột mốc ý nghĩa, cảm xúc thăng hoa |
| **Khác** | `Flame` | `#78716C` (Stone-600) | `#F5F5F4` (Stone-100) | Ngẫu hứng, tự do |

---

### 2.2 Phân Cấp Typography Chuẩn Editorial
- **Tiêu đề trang**: `font-serif font-bold text-2xl md:text-3xl text-stone-900 tracking-tight` (Gợi nhắc cảm giác trang bìa một cuốn hồi ký).
- **Phụ đề trang**: `text-stone-600 text-sm font-normal leading-relaxed` (Ấm áp, truyền cảm hứng).
- **Tên người thương**: `font-sans font-semibold text-stone-900 text-sm md:text-base`.
- **Nhãn quan hệ / Mốc thời gian**: `font-sans text-xs text-stone-500 font-medium`.
- **Nội dung ghi chú**: `font-sans text-stone-800 text-[14px] md:text-[15px] leading-relaxed font-normal`.
- **Dữ liệu số (Counter/Time)**: `font-mono text-xs tabular-nums text-stone-500`.

---

## 3. ĐẶC TẢ CHI TIẾT BỐ CỤC & TÍNH NĂNG MỚI (LAYOUT & FLOW)

### 3.1 Chế Độ Hiển Thị Kép: Dòng Kỷ Niệm (Timeline) & Lưới Thẻ (Grid)
Bổ sung công tắc chuyển đổi chế độ xem ở thanh điều hướng phụ (lưu ưu tiên vào `localStorage.getItem('memoha_interaction_view_mode')`):
1. **Dòng Kỷ Niệm (Timeline Journal View - Mặc định khuyến nghị)**:
   - Dòng thời gian chạy dọc bên trái với các nốt chỉ báo tương tác (colored node dots) nối với nhau bằng sợi chỉ ấm `#E7E5E4`.
   - Phân cụm theo chương thời gian: `Hôm nay`, `Hôm qua`, `Tháng này`, `Các tháng trước`.
   - Tối ưu hóa triệt để không gian: Ghi chú ngắn chỉ chiếm khung vừa đủ, ghi chú dài hiển thị thanh thoát, không sinh ra khoảng trống rỗng.
2. **Lưới Thẻ Ấm Áp (Warm Depth Cards View)**:
   - Thay vì lưới 2 cột cố định gây chênh lệch chiều cao xấu xí, sử dụng bố cục **Masonry Grid (hoặc Flexible Auto-fit Grid `minmax(340px, 1fr)`)**.
   - Mỗi thẻ là một "bưu thiếp ký ức" hoàn chỉnh với đầy đủ thông tin: Avatar người thân, Badge màu, Nội dung tóm tắt, Thẻ sự kiện đính kèm (nếu có).

---

### 3.2 Cấu Trúc Chi Tiết Thẻ Tương Tác Cải Tiến (The Interaction Card Spec)

```
┌────────────────────────────────────────────────────────────────────────┐
│  [Avatar]  Mẹ (Gia đình)                        [Gọi điện 📞] · 14:59  │
│  ────────  ────────────────────────────         ─────────────────────  │
│                                                                        │
│  "Mẹ kể vườn hoa cúc đang nở rộ, cuối tuần nhớ ghé nhà ăn cơm nhé.     │
│   Mẹ có nấu món canh chua cá lóc con thích."                           │
│                                                                        │
│  [🌿 Gắn với: Kỷ niệm sinh nhật Mẹ]                                    │
│  ────────────────────────────────────────────────────────────────────  │
│  [27/10/2026 · 8 ngày trước]                     [ ✏️ Sửa ]  [ 🗑️ Xóa ] │
└────────────────────────────────────────────────────────────────────────┘
```

#### Quy Tắc Hiển Thị Các Khối Thành Phần Trên Thẻ:
1. **Khối Danh Tính Người Thương (Identity Header)**:
   - **Avatar tròn ($40 \times 40\text{px}$)**: Bo góc tròn mềm mại (`rounded-full ring-2 ring-white shadow-sm`). Nếu chưa có ảnh, tự động sinh Avatar ký tự chữ lồng trên nền gradient pastel ấm (`from-orange-100 to-amber-100 text-stone-700 font-semibold`).
   - **Tên & Quan hệ**: Tên hiển thị đậm nét (`font-semibold text-stone-900`), ngay sau là chip quan hệ nhỏ thanh nhã (`bg-stone-100 text-stone-600 text-[11px] px-2 py-0.5 rounded-md`).
   - Khi có nhiều người tham gia: Hiển thị cụm Avatar xếp lớp (`Avatar Group`), click mở popover danh sách đầy đủ.
2. **Khối Nội Dung Tương Tác (Emotional Note Body)**:
   - Trực tiếp hiển thị nội dung ghi chú với `leading-relaxed text-stone-800`.
   - Đối với ghi chú dài trên 4 dòng: Hiển thị tối đa 4 dòng kèm nút `... Xem thêm` màu terracotta, click mở bung mượt mà (smooth accordion expansion).
3. **Thẻ Sự Kiện Đính Kèm (Event Tag - Nếu có)**:
   - Nếu tương tác được gắn với sự kiện: Hiển thị chip màu ngọc bích `bg-emerald-50 text-emerald-800 border border-emerald-100/60` kèm icon `CalendarDays`. Click vào chuyển hướng nhanh tới chi tiết sự kiện.
4. **Chân Thẻ (Card Footer)**:
   - Bên trái: Mốc thời gian tương đối thân thiện (`"Hôm qua"`, `"3 ngày trước"`, kèm tooltip hiển thị ngày giờ đầy đủ).
   - Bên phải: Cụm nút hành động `Sửa` và `Xóa` được thiết kế dạng ghost button nhẹ nhàng (`text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-lg p-1.5 transition-colors`).

---

### 3.3 Thanh Điều Khiển & Bộ Lọc Tinh Tế (Integrated Warm Toolbar)
Thanh công cụ được tái cấu trúc thành một khối đồng nhất, thanh lịch:
1. **Ô Tìm Kiếm Thông Minh (Smart Search)**:
   - Nền trắng, viền `#E7E5E4`, focus ring terracotta dịu mắt (`focus:ring-2 focus:ring-[#C25E3E]/20 focus:border-[#C25E3E]`).
   - Tích hợp biểu tượng kính lúp và phím tắt gợi ý trực quan `⌘K` ở góc phải.
2. **Dropdown Chọn Người Thân & Kiểu Tương Tác**:
   - Tùy biến menu chọn với icon sinh động thay vì dropdown HTML mặc định.
   - Khi chọn một người thân cụ thể: Badge avatar thu nhỏ của người đó xuất hiện ngay trong ô chọn.
3. **Bộ Lọc Thời Gian Dạng Trượt (Sliding Pill Filter)**:
   - Các mốc: `Tất cả` | `Hôm nay` | `7 ngày qua` | `Tháng này`.
   - Sử dụng hiệu ứng nền trượt hữu cơ (`framer-motion layoutId="activeTimePill"`): Viên pill màu trắng nổi lên trên nền xám ấm nhẹ nhàng khi người dùng chọn tab mới.
4. **Bộ Đếm Cảm Xúc (Humanized Counter)**:
   - Thay dòng máy móc `Hiển thị 1 - 6 trong tổng số 6 tương tác` bằng:
   > *"Đã lưu giữ **6 khoảnh khắc** ấm áp cùng người thương"* (kèm icon trái tim nhỏ hoặc mầm cây).

---

## 4. HỆ THỐNG HIỆU ỨNG CHUYỂN ĐỘNG & MICRO-INTERACTIONS (MOTION SPECS)

Tuân thủ nghiêm ngặt quy tắc chuyển động cao cấp: **Có mục đích, tự nhiên, không giật cục, không lặp vô tận (Zero Slop)**.

### 4.1 Chi Tiết Các Micro-interactions:
1. **Hiệu Ứng Thẻ Nổi (Card Hover Elevation)**:
   - Khi chuột rê vào thẻ: Thẻ nhấc nhẹ lên 2px, đổ bóng khuếch tán ấm áp mở rộng.
   - CSS: `transition: transform 240ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 240ms cubic-bezier(0.16, 1, 0.3, 1)`
   - Tailwind: `hover:-translate-y-0.5 hover:shadow-[0_8px_30px_rgb(0,0,0,0.06)] hover:border-stone-300`
2. **Hiệu Ứng Xuất Hiện Từng Đợt (Staggered Entrance)**:
   - Khi tải trang hoặc sau khi áp dụng bộ lọc: Các thẻ tương tác lần lượt xuất hiện theo hiệu ứng thác đổ nhẹ nhàng (stagger 40ms/thẻ, trượt lên từ `translateY(10px) -> 0px` kết hợp `opacity: 0 -> 1`).
3. **Hiệu Ứng Nhịp Đập Điểm Thời Gian (Timeline Node Pulse)**:
   - Điểm node của tương tác mới nhất hoặc tương tác diễn ra hôm nay có vầng hào quang nhẹ nhàng thở 1 chu kỳ khi mở trang (`scale: [1, 1.25, 1], opacity: [0.8, 1, 0.8]`), sau đó dừng tĩnh để không gây mất tập trung.
4. **Hiệu Ứng Trượt Nền Bộ Lọc (Sliding Active Tab Pill)**:
   - Khi chuyển tab thời gian, nền viên thuốc trượt ngang mượt mà trong 200ms `cubic-bezier(0.4, 0, 0.2, 1)`.
5. **Hiệu Ứng Nút Tạo Mới (+ Thêm Tương Tác)**:
   - Khi click nút: Thu nhỏ 0.98 trong 100ms (`active:scale-[0.98]`), mở Drawer trượt mượt mà từ cạnh phải trong 300ms với đường cong `cubic-bezier(0.32, 0.72, 0, 1)`.
6. **Hỗ Trợ Giảm Chuyển Động (Reduced Motion Support)**:
   - Với người dùng bật `prefers-reduced-motion: reduce`: Triệt tiêu toàn bộ chuyển động dịch chuyển tọa độ (`translate`), chỉ giữ lại chuyển đổi độ mờ `opacity` tức thì (100ms).

---

## 5. THIẾT KẾ TRẠNG THÁI TRỐNG (EMPTY STATE CẢM XÚC)

Khi chưa có tương tác nào được ghi nhận hoặc khi bộ lọc không có kết quả:

```
                  ┌────────────────────────┐
                  │      ╭────────╮        │
                  │      │  ☕ 💬 │        │
                  │      ╰────────╯        │
                  │  Một tách trà nhỏ,     │
                  │  vạn điều yêu thương.  │
                  └────────────────────────┘
```
- **Minh Họa**: Biểu tượng ly cà phê bốc làn khói nhẹ nhàng được vẽ tối giản bằng nét mực ấm (Warm Line Art).
- **Tiêu đề**: *"Chưa có khoảnh khắc nào được ghi lại"*
- **Nội dung khích lệ**: *"Dù chỉ là một tin nhắn chúc ngày mới hay một cuộc gọi ngắn lúc tan ca, mọi sự quan tâm đều xứng đáng được nâng niu."*
- **Nút Kêu Gọi (CTA)**: Nút `+ Ghi lại tương tác đầu tiên` đặt ngay trung tâm, nổi bật trên nền kem.

---

## 6. MÃ NGUỒN MẪU & BỘ COMPONENT TAILWIND/REACT (BLUEPRINTS)

### 6.1 Component Thẻ Tương Tác Chuẩn Taste (`InteractionCard.tsx`)
```tsx
import React from 'react';
import { Coffee, PhoneCall, MessageCircleHeart, UtensilsCrossed, Sparkles, Flame, CalendarDays, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';

interface InteractionItem {
  id: string;
  type: 'coffee' | 'call' | 'message' | 'meet' | 'special' | 'other';
  typeLabel: string;
  personName: string;
  relationRole: string;
  avatarUrl?: string;
  content: string;
  eventName?: string;
  timestamp: string;
  timeAgo: string;
}

const typeStyles = {
  coffee: { bg: 'bg-amber-50', text: 'text-amber-800', border: 'border-amber-200/60', icon: Coffee },
  call: { bg: 'bg-[#FDF2EE]', text: 'text-[#C25E3E]', border: 'border-[#F8D7CC]', icon: PhoneCall },
  message: { bg: 'bg-teal-50', text: 'text-teal-800', border: 'border-teal-200/60', icon: MessageCircleHeart },
  meet: { bg: 'bg-emerald-50', text: 'text-emerald-800', border: 'border-emerald-200/60', icon: UtensilsCrossed },
  special: { bg: 'bg-purple-50', text: 'text-purple-800', border: 'border-purple-200/60', icon: Sparkles },
  other: { bg: 'bg-stone-100', text: 'text-stone-700', border: 'border-stone-200', icon: Flame },
};

export const InteractionCard: React.FC<{ item: InteractionItem; onEdit: () => void; onDelete: () => void }> = ({ item, onEdit, onDelete }) => {
  const style = typeStyles[item.type] || typeStyles.other;
  const IconComponent = style.icon;

  return (
    <article className="group relative bg-white rounded-2xl p-5 border border-[#EFECE6] shadow-[0_2px_12px_-2px_rgba(194,94,62,0.04)] hover:shadow-[0_8px_24px_-4px_rgba(194,94,62,0.08)] hover:border-stone-300 hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between">
      {/* Top Header: Identity & Type Badge */}
      <div className="flex items-start justify-between gap-3 mb-3.5">
        <div className="flex items-center gap-3">
          {item.avatarUrl ? (
            <img src={item.avatarUrl} alt={item.personName} className="w-10 h-10 rounded-full object-cover ring-2 ring-white shadow-sm" />
          ) : (
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#FDF2EE] to-[#FCE7DF] text-[#C25E3E] font-semibold flex items-center justify-center text-sm shadow-inner">
              {item.personName.charAt(0)}
            </div>
          )}
          <div>
            <h4 className="font-semibold text-stone-900 text-[15px] group-hover:text-[#C25E3E] transition-colors">
              {item.personName}
            </h4>
            <span className="inline-block text-[11px] font-medium text-stone-500 bg-stone-100/80 px-2 py-0.5 rounded-md mt-0.5">
              {item.relationRole}
            </span>
          </div>
        </div>

        {/* Interaction Type Badge */}
        <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${style.bg} ${style.text} ${style.border}`}>
          <IconComponent className="w-3.5 h-3.5" />
          <span>{item.typeLabel}</span>
        </div>
      </div>

      {/* Main Content Note */}
      <div className="text-stone-700 text-[14px] leading-relaxed mb-4 flex-grow whitespace-pre-wrap font-normal">
        {item.content}
      </div>

      {/* Optional Linked Event */}
      {item.eventName && (
        <div className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 bg-emerald-50/80 border border-emerald-100 px-2.5 py-1 rounded-lg">
          <CalendarDays className="w-3.5 h-3.5 text-emerald-600" />
          <span>Dịp: {item.eventName}</span>
        </div>
      )}

      {/* Footer: Timestamp & Floating Action Group */}
      <div className="pt-3 border-t border-[#F5F2EB] flex items-center justify-between text-xs text-stone-500">
        <time className="font-mono text-stone-500" title={item.timestamp}>
          {item.timeAgo} · {item.timestamp}
        </time>

        <div className="flex items-center gap-1 opacity-80 md:opacity-0 group-hover:opacity-100 transition-opacity duration-150">
          <button onClick={onEdit} className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100 transition-colors" title="Chỉnh sửa">
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button onClick={onDelete} className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors" title="Xóa">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
};
```

---

### 6.2 Component Thanh Công Cụ Tích Hợp (`InteractionToolbar.tsx`)
```tsx
import React, { useState } from 'react';
import { Search, SlidersHorizontal, Plus, Clock, LayoutGrid, Calendar } from 'lucide-react';

interface ToolbarProps {
  onSearchChange: (val: string) => void;
  onFilterChange: (filter: string) => void;
  onOpenManageTypes: () => void;
  onAddNew: () => void;
  viewMode: 'timeline' | 'grid';
  onToggleViewMode: (mode: 'timeline' | 'grid') => void;
}

export const InteractionToolbar: React.FC<ToolbarProps> = ({
  onSearchChange,
  onFilterChange,
  onOpenManageTypes,
  onAddNew,
  viewMode,
  onToggleViewMode
}) => {
  const [activeTab, setActiveTab] = useState<'all' | 'today' | '7days' | 'month'>('all');

  const tabs = [
    { id: 'all', label: 'Tất cả' },
    { id: 'today', label: 'Hôm nay' },
    { id: '7days', label: '7 ngày qua' },
    { id: 'month', label: 'Tháng này' },
  ];

  return (
    <div className="space-y-4 mb-6">
      {/* Top Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-serif font-bold text-stone-900 tracking-tight flex items-center gap-2.5">
            <span className="inline-block p-1.5 rounded-xl bg-[#FDF2EE] text-[#C25E3E]">
              <Clock className="w-6 h-6" />
            </span>
            Nhật Ký Tương Tác
          </h1>
          <p className="text-stone-600 text-sm mt-1">
            Ghi dấu từng cuộc gọi, chén trà và khoảnh khắc thân thương cùng người thân.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5">
          <div className="bg-stone-100 p-1 rounded-xl flex items-center border border-stone-200/60">
            <button
              onClick={() => onToggleViewMode('timeline')}
              className={`p-1.5 rounded-lg text-xs font-medium transition-all ${viewMode === 'timeline' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900'}`}
              title="Dòng thời gian"
            >
              <Calendar className="w-4 h-4" />
            </button>
            <button
              onClick={() => onToggleViewMode('grid')}
              className={`p-1.5 rounded-lg text-xs font-medium transition-all ${viewMode === 'grid' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900'}`}
              title="Lưới thẻ"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={onOpenManageTypes}
            className="h-10 px-3.5 rounded-xl border border-stone-200 text-stone-700 bg-white hover:bg-stone-50 hover:border-stone-300 text-sm font-medium transition-all flex items-center gap-2 shadow-sm"
          >
            <SlidersHorizontal className="w-4 h-4 text-stone-500" />
            <span>Kiểu tương tác</span>
          </button>

          <button
            onClick={onAddNew}
            className="h-10 px-4 rounded-xl bg-[#C25E3E] hover:bg-[#A84E32] text-white text-sm font-medium transition-all flex items-center gap-2 shadow-sm active:scale-[0.98]"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm tương tác</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-2.5 rounded-2xl border border-[#EFECE6] shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            placeholder="Tìm theo nội dung, tên người thân... (⌘K)"
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-stone-50/60 rounded-xl text-sm border-0 focus:ring-2 focus:ring-[#C25E3E]/20 text-stone-900 placeholder:text-stone-400"
          />
        </div>

        {/* Date Filter Segmented Controls */}
        <div className="flex items-center gap-1 bg-stone-100/80 p-1 rounded-xl self-start md:self-auto">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id as any);
                onFilterChange(tab.id);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                activeTab === tab.id
                  ? 'bg-white text-stone-900 shadow-sm'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
```

---

## 7. KẾ HOẠCH BÀN GIAO & TIÊU CHÍ NGHIỆM THU (DEV & QA CHECKLIST)

| Hạng mục kiểm tra | Tiêu chuẩn đạt (Pass Criteria) | Đối tượng kiểm thử |
|---|---|---|
| **Nhận diện Người thân** | Luôn hiển thị Avatar (ảnh thật hoặc chữ lồng sắc thái pastel), Tên và Tag quan hệ rõ ràng trên từng thẻ. | Dev / QA |
| **Phân biệt Kiểu tương tác** | Mỗi loại tương tác có đúng cặp màu và icon nhận diện (`Coffee`, `PhoneCall`, `MessageCircleHeart`, `UtensilsCrossed`). | QA Visual Test |
| **Tối ưu Khoảng trống** | Chiều cao thẻ co giãn tự nhiên theo độ dài ghi chú, không có khoảng trắng chết lớn. | Dev Responsive |
| **Micro-interactions** | Thẻ có hiệu ứng nhấc nhẹ khi rê chuột (`hover:-translate-y-0.5`), bóng đổ ấm khuếch tán; nút thao tác hiện nhẹ nhàng. | QA Motion Test |
| **Thanh công cụ Warm Minimalist** | Có phím tắt gợi ý `⌘K`, tab ngày tháng chuyển nền mượt, hỗ trợ chuyển đổi view `Timeline` / `Grid`. | Dev / QA |
| **A11y & Contrast** | Toàn bộ chữ đạt tỷ lệ tương phản WCAG 2.1 AA ($\ge 4.5:1$ cho text thường, $\ge 3:1$ cho text lớn/badge). | QA Accessibility |
| **Reduced Motion** | Khi bật chế độ giảm chuyển động trên hệ điều hành, giao diện tắt chuyển động tọa độ, hiển thị tức thì không lỗi. | QA Accessibility |

---
**Tài liệu này là căn cứ bàn giao chính thức cho Frontend Developer và QA kiểm thử giao diện module Tương Tác.**
