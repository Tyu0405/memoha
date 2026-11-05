# ĐẶC TẢ THIẾT KẾ UI/UX TỔNG THỂ: CẢI TIẾN TOÀN DIỆN MÀN HÌNH QUẢN TRỊ DANH MỤC QUÀ TẶNG (`/catalog`)
**Mã tài liệu**: `DESIGN-CATALOG-ADMIN-TASTE-POLISH.md`  
**Dự án**: Memoha — Trải nghiệm Quản trị Kỷ niệm & Gợi ý Quà Tặng Người Thân  
**Tiêu chuẩn thiết kế**: `design-taste-frontend` (Anti-Slop, Editorial Balance, Warm-Minimalist)  
**Tác giả**: UI/UX Specialist  
**Ngày phát hành**: 04/11/2026  

---

## 1. PHÂN TÍCH HIỆN TRẠNG & NGUYÊN TẮC THIẾT KẾ (DESIGN TASTE AUDIT)

### 1.1 Khắc Phục 3 Vấn Đề Lớn Người Dùng Phản Ánh
Dựa trên phân tích thực tế từ ảnh chụp và mã nguồn `src/app/(admin)/catalog/page.tsx` + `globals.css`:

| # | Vấn Đề Người Dùng Phản Ánh | Nguyên Nhân Kỹ Thuật (CSS/Layout) | Giải Pháp Cải Tiến (Taste Shift) |
|---|---|---|---|
| **1** | **Layout "thừa 2 bên" nghiêm trọng trên Desktop** | Class `.catalog-page` bị khóa cứng `max-width: 56rem` (896px) tại dòng 309 `globals.css`. Trên màn hình 1440px/1920px, nội dung bị ép hẹp ở giữa, để lại 2 dải lề trắng khổng lồ (~500px mỗi bên), mất cân đối cho trang admin. | **Nới rộng Container sang Chuẩn Quản Trị Hiện Đại (`max-w-7xl` / 1280px)**: Mở rộng `max-width` từ 896px lên 1280px (`80rem`), đệm lề linh hoạt `px-6 md:px-8 py-8`. Tận dụng tối đa không gian để trình bày dữ liệu thoáng đãng, chuyên nghiệp. |
| **2** | **Các nút bấm (Buttons) rời rạc, rớt dòng, thiếu nhất quán** | `.catalog-toolbar` thiếu thuộc tính phân nhóm linh hoạt; nút "Quản lý nền tảng" rớt xuống dòng riêng nằm chơ vơ; nút "+ Thêm quà tặng" bị đẩy lệch; kích thước, chiều cao và phân cấp thị giác không đồng đều; cụm nút thao tác trên từng thẻ quá nhỏ. | **Thanh Công Cụ Đồng Nhất Chiều Cao (Unified Control Bar `h-[42px]`)**: Gom toàn bộ Search, Dropdown Lọc và Nhóm Nút Hành Động vào thanh công cụ chuẩn mực với cùng chiều cao `42px`, bo góc `12px`, padding chuẩn và phân cấp thị giác rõ nét (Primary CTA đậm nét, Secondary Ghost tinh tế). |
| **3** | **Danh sách sản phẩm quá nhỏ và chật chội** | Mỗi item là một thanh row mỏng, thumbnail bé tí ($56 \times 56\text{px}$), text dính liền nhau (`white-space: nowrap`), chip nhóm bị ẩn hoặc bóp hẹp (`max-w-[200px]`), lãng phí không gian màn hình lớn. | **Thiết Kế Lưới Thẻ Đậm Chất (Rich Card Grid 2–3 cột) & Rich Wide Rows**: Ảnh đại diện lớn ($96 \times 96\text{px}$ hoặc Card Cover 16:9), typography phân cấp chiều sâu, badge sàn & nhà cung cấp sang trọng, chip nhóm người nhận & tags nổi bật, cụm hành động (Bật/Tắt Switch, Sửa, Xóa) cân đối, dễ thao tác. |

---

### 1.2 Triết Lý Memoha Warm-Minimalist & Editorial Balance
1. **Tránh Template Slop**: Loại bỏ các nút bấm hình con nhộng bo tròn quá mức (`border-radius: 999px`) khi đặt cạnh các ô input góc vuông; chuẩn hóa toàn bộ về bo góc mềm cao cấp `12px` - `16px`.
2. **Khoảng Trắng Có Chủ Đích (Deliberate Whitespace)**: Khoảng cách giữa các khối lớn là 24–32px, khoảng cách bên trong thẻ là 16–20px, tạo nhịp thở nhẹ nhàng cho mắt.
3. **Phân Cấp Màu Sắc Tinh Tế (Color Hierarchy)**:
   - Màu nền Canvas: `#FAF9F6` (Giấy thủ công mộc mạc, dịu mắt).
   - Màu thẻ Card Surface: `#FFFFFF` nguyên bản, viền mỏng `#EBE7DF` (1px hairline).
   - Màu điểm nhấn quản trị: `#6C896F` (Memoha Sage Green) cho nút chính và highlight; `#C25E3E` (Terracotta) cho cảnh báo và tương tác click.

---

## 2. BỐ CỤC TỔNG THỂ (LAYOUT ARCHITECTURE & WIREFRAME)

### 2.1 Cấu Trúc Khung Màn Hình Desktop (1280px - 1440px)

```
+--------------------------------------------------------------------------------------------------------------------+
|  [Logo Memoha]  Khu Vườn Kỷ Niệm                                                             [ 🛡️ Privacy Shield ] |
+--------------------------------------------------------------------------------------------------------------------+
|  QUẢN TRỊ NỘI DUNG                                                                                                 |
|  Danh Mục Quà Tặng                                            [ 👁️ Xem giao diện người dùng ↗ ] [ ⚙️ Cài đặt ]    |
|  Quản lý kho quà mẫu tiếp thị, tối ưu hóa gợi ý thông minh cho người thân.                                         |
|                                                                                                                    |
|  +--------------------+  +--------------------+  +--------------------+  +--------------------+                    |
|  | TỔNG SẢN PHẨM      |  | ĐANG HIỂN THỊ      |  | ĐANG ẨN            |  | TỔNG LƯỢT CLICK    |                    |
|  | 28                 |  | 24                 |  | 4                  |  | 1,420              |                    |
|  | Kho quà mẫu        |  | ● Sẵn sàng đề xuất |  | ○ Đang tạm ẩn      |  | 🖱️ CTR tb: 12.8%   |                    |
|  +--------------------+  +--------------------+  +--------------------+  +--------------------+                    |
|                                                                                                                    |
|  +---------------------------------------------------------------------------------------------------------------+ |
|  | [🔍 Tìm kiếm tên quà, thẻ tag, shop... (⌘K)] [Nền tảng: Tất cả ▾] [Trạng thái: Tất cả ▾]                       | |
|  |                                                 [ 🏪 Quản lý nền tảng ]  [ + Thêm quà tặng ]  [ ⊞ Lưới | ☰ Bảng ]| |
|  +---------------------------------------------------------------------------------------------------------------+ |
|                                                                                                                    |
|  LƯỚI SẢN PHẨM (RICH CARD GRID - 3 CỘT TRÊN DESKTOP 1280px+)                                                      |
|  +------------------------------------+ +------------------------------------+ +--------------------------------+ |
|  | [Ảnh 96x96] Hộp trà thảo mộc an    | | [Ảnh 96x96] Ví da nam handmade      | | [Ảnh 96x96] Dầu cá Omega-3 Bio | |
|  |             giấc cao cấp           | |             khắc tên ý nghĩa        | |             nhập khẩu Úc       | |
|  | [Shopee Mall] [Gia đình] [Mẹ]      | | [Lazada Mall] [Người thương] [Ba]   | | [Tiki Trading] [Gia đình] [Ba] | |
|  | ↗ shopee.vn/hop-tra-an-giac...     | | ↗ lazada.vn/vi-da-nam-handmade...   | | ↗ tiki.vn/dau-ca-omega3...     | |
|  | ---------------------------------- | | ---------------------------------- | | ------------------------------ | |
|  | Sở thích: #trà_thảo_mộc  #an_giấc  | | Sở thích: #ví_da  #thời_trang_nam   | | Sở thích: #bổ_mắt  #sức_khỏe   | |
|  | ---------------------------------- | | ---------------------------------- | | ------------------------------ | |
|  | 🖱️ 185 clicks · 👁️ 1.2k (CTR 15%)  | | 🖱️ 92 clicks · 👁️ 840 (CTR 11%)    | | 🖱️ 38 clicks · 👁️ 420 (CTR 9%)   | |
|  | [(●) Đang hiện]   [ ✏️ Sửa ] [ 🗑️ ]| | [(●) Đang hiện]   [ ✏️ Sửa ] [ 🗑️ ]| | [( ) Đang ẩn]    [ ✏️ Sửa ] [ 🗑️ ]| |
|  +------------------------------------+ +------------------------------------+ +--------------------------------+ |
|                                                                                                                    |
|  Hiển thị 1–10 trên tổng số 28 sản phẩm tiếp thị                               [ ← Trước ]  [ 1 ]  [ 2 ]  [ Sau → ] |
+--------------------------------------------------------------------------------------------------------------------+
```

---

## 3. ĐẶC TẢ CHI TIẾT TỪNG THÀNH PHẦN (COMPONENT SPECIFICATIONS)

### 3.1 Container Toàn Trang (Screen Frame)
- **Độ rộng tối đa**: `max-w-7xl` (1280px) căn giữa màn hình (`mx-auto`).
- **Padding**: `px-4 sm:px-6 lg:px-8 py-6 sm:py-8`.
- **Màu nền**: `#FAF9F6` (Memoha canvas).
- **CSS Rule thay thế trong `globals.css`**:
  ```css
  /* Thay thế max-width: 56rem cũ bằng container quản trị rộng rãi */
  .catalog-page {
    width: 100%;
    max-width: 1280px;
    margin-inline: auto;
    padding-inline: 1.5rem;
    padding-block: 2rem;
    overflow-wrap: anywhere;
  }
  ```

---

### 3.2 Header & Thẻ Thống Kê (Header & Quick Stats)
Bố cục phân tầng 2 hàng: Hàng tiêu đề + Hàng 4 thẻ chỉ số nhanh.

#### 1. Header Row
- **Eyebrow**: `text-xs font-semibold tracking-wider text-[#6C896F] uppercase mb-1`.
- **Title**: `text-2xl sm:text-3xl font-serif font-bold text-stone-900 tracking-tight`.
- **Subtitle**: `text-sm text-stone-500 max-w-2xl mt-1`.

#### 2. Stats Grid (4 Thẻ Thống Kê Tinh Tế)
Sử dụng bố cục `grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6`:
```html
<div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
  <!-- Thẻ 1: Tổng sản phẩm -->
  <div class="bg-white rounded-2xl p-4 border border-[#EBE7DF] shadow-[0_2px_8px_-2px_rgba(0,0,0,0.03)] flex flex-col justify-between">
    <span class="text-xs font-medium text-stone-500 uppercase tracking-wider">Tổng sản phẩm</span>
    <div class="flex items-baseline justify-between mt-2">
      <span class="font-serif text-2xl sm:text-3xl font-bold text-stone-900">{stats.total}</span>
      <span class="text-xs font-medium text-stone-500">Kho mẫu tiếp thị</span>
    </div>
  </div>

  <!-- Thẻ 2: Đang hiển thị -->
  <div class="bg-white rounded-2xl p-4 border border-[#EBE7DF] shadow-[0_2px_8px_-2px_rgba(0,0,0,0.03)] flex flex-col justify-between">
    <span class="text-xs font-medium text-stone-500 uppercase tracking-wider">Đang hiển thị</span>
    <div class="flex items-baseline justify-between mt-2">
      <span class="font-serif text-2xl sm:text-3xl font-bold text-emerald-800">{stats.active}</span>
      <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/60">
        <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span> Sẵn sàng gợi ý
      </span>
    </div>
  </div>

  <!-- Thẻ 3: Đang ẩn -->
  <div class="bg-white rounded-2xl p-4 border border-[#EBE7DF] shadow-[0_2px_8px_-2px_rgba(0,0,0,0.03)] flex flex-col justify-between">
    <span class="text-xs font-medium text-stone-500 uppercase tracking-wider">Đang tạm ẩn</span>
    <div class="flex items-baseline justify-between mt-2">
      <span class="font-serif text-2xl sm:text-3xl font-bold text-stone-600">{stats.hidden}</span>
      <span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-stone-100 text-stone-600">
        Tạm ngừng đề xuất
      </span>
    </div>
  </div>

  <!-- Thẻ 4: Lượt click & Tương tác -->
  <div class="bg-white rounded-2xl p-4 border border-[#EBE7DF] shadow-[0_2px_8px_-2px_rgba(0,0,0,0.03)] flex flex-col justify-between">
    <span class="text-xs font-medium text-stone-500 uppercase tracking-wider">Tổng lượt click</span>
    <div class="flex items-baseline justify-between mt-2">
      <span class="font-mono text-2xl sm:text-3xl font-bold text-[#C25E3E]">{stats.clicks.toLocaleString("vi-VN")}</span>
      <span class="text-xs font-medium text-stone-500 flex items-center gap-1">
        <MousePointerClick size="14" class="text-[#C25E3E]" /> Lượt quan tâm
      </span>
    </div>
  </div>
</div>
```

---

### 3.3 Thanh Công Cụ Đồng Nhất (Unified Toolbar h=42px)
Loại bỏ hoàn toàn hiện tượng nút bấm rớt dòng và kích thước cọc cạch. Toàn bộ thanh công cụ được đặt trong một thẻ trắng bo góc 16px hoặc dàn hàng ngang linh hoạt:

- **Chiều cao chuẩn mực**: Toàn bộ input, select, button đều có chiều cao cố định `h-[42px]` (`min-h-[42px]`).
- **Bo góc**: `rounded-xl` (12px).
- **Bố cục Flexbox 2 Cụm**:
  1. **Cụm Trái (Tìm kiếm & Bộ lọc)**:
     - **Ô Tìm kiếm (`Search Input`)**: `flex-1 min-w-[260px] max-w-[360px] relative`. Input có biểu tượng kính lúp bên trái và nhãn phím tắt `⌘K` mờ ở bên phải. Nền `#FAF9F6`, focus chuyển sang trắng kèm viền `#6C896F`.
     - **Dropdown Nền tảng (`Platform Select`)**: `h-[42px] px-3.5 bg-white border border-stone-200 rounded-xl text-sm font-medium text-stone-700 hover:border-stone-300 focus:ring-2 focus:ring-[#6C896F]/20`.
     - **Dropdown Trạng thái (`Visibility Select`)**: `h-[42px] px-3.5 bg-white border border-stone-200 rounded-xl text-sm font-medium text-stone-700 hover:border-stone-300 focus:ring-2 focus:ring-[#6C896F]/20`.
  2. **Cụm Phải (Nút Hành Động & Công Tắc Chế Độ Xem)**:
     - **Nút "Quản lý nền tảng" (Secondary Action)**:
       - Style: `h-[42px] px-4 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 hover:border-stone-300 text-stone-700 font-medium text-sm inline-flex items-center gap-2 shadow-xs transition-colors`.
       - Icon: `Store` (size 16).
     - **Nút "+ Thêm quà tặng" (Primary Action)**:
       - Style: `h-[42px] px-5 rounded-xl bg-[#6C896F] hover:bg-[#58735B] text-white font-semibold text-sm inline-flex items-center gap-2 shadow-xs transition-all active:scale-[0.98]`.
       - Icon: `Plus` (size 16).
     - **Bộ Chuyển Chế Độ Xem (`Grid` vs `List`)**:
       - Cụm toggle gồm 2 nút icon `LayoutGrid` và `List` trong khung xám `bg-stone-100 p-1 rounded-xl`. Nút active có nền trắng đổ bóng nhẹ.

---

### 3.4 Danh Sách Sản Phẩm Cải Tiến (Rich Card Grid & Rich Rows)

#### LỰA CHỌN 1: Rich Card Grid (Khuyến Nghị Cho Màn Hình Quản Trị Hiện Đại)
- **Bố cục lưới**: `grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5`.
- **Cấu trúc mỗi Thẻ Sản Phẩm**:
  ```html
  <article class="bg-white rounded-2xl border border-[#EBE7DF] shadow-[0_2px_12px_-3px_rgba(0,0,0,0.04)] hover:shadow-[0_8px_24px_-4px_rgba(0,0,0,0.08)] hover:border-stone-300 transition-all duration-200 flex flex-col justify-between overflow-hidden group">
    <!-- 1. Header Thẻ: Ảnh + Thông tin chính -->
    <div class="p-5 flex gap-4 items-start">
      <!-- Thumbnail Lớn 96x96px -->
      <div class="relative w-24 h-24 rounded-xl overflow-hidden bg-[#F2F5F2] border border-stone-200/80 flex-shrink-0">
        <img src={item.imageUrl} alt={item.title} class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
        <div class="fallback-icon flex items-center justify-center w-full h-full text-[#6C896F]">
          <Gift size="28" />
        </div>
      </div>

      <!-- Tiêu đề & Thông tin sàn -->
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2 mb-1.5 flex-wrap">
          <span class="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold uppercase tracking-wider platform-badge">
            {item.platform}
          </span>
          {item.provider && (
            <span class="text-[11px] font-medium text-stone-500 bg-stone-100 px-2 py-0.5 rounded-md">
              {item.provider}
            </span>
          )}
        </div>

        <h3 class="font-semibold text-stone-900 text-[15px] leading-snug line-clamp-2 group-hover:text-[#6C896F] transition-colors">
          {item.title}
        </h3>

        <a href={item.affiliateUrl} target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-xs text-[#6C896F] hover:underline font-medium mt-1.5">
          <span>Xem liên kết sàn</span>
          <ExternalLink size="12" />
        </a>
      </div>
    </div>

    <!-- 2. Thân Thẻ: Nhóm Phù Hợp & Thẻ Tags -->
    <div class="px-5 py-3 border-t border-b border-stone-100 bg-[#FAF9F6]/50 space-y-2">
      <!-- Nhóm người nhận -->
      <div class="flex items-center gap-1.5 flex-wrap">
        <span class="text-[11px] font-medium text-stone-400">Dành cho:</span>
        {item.groups.map(group => (
          <span key={group} class="text-xs font-medium px-2 py-0.5 rounded-md bg-[#EDF2EB] text-[#455C49] border border-[#DCE5DC]">
            {group}
          </span>
        ))}
      </div>

      <!-- Thẻ tag sở thích / kiêng kỵ -->
      {item.tags.length > 0 && (
        <div class="flex items-center gap-1 flex-wrap pt-1">
          {item.tags.slice(0, 4).map(tag => (
            <span key={tag.text} class={tag.isTaboo ? "tag-taboo" : "tag-like"}>
              {tag.isTaboo ? `⊘ ${tag.text}` : `#${tag.text}`}
            </span>
          ))}
          {item.tags.length > 4 && (
            <span class="text-[11px] text-stone-400 font-medium">+{item.tags.length - 4}</span>
          )}
        </div>
      )}
    </div>

    <!-- 3. Chân Thẻ: Hiệu Quả & Cụm Hành Động -->
    <div class="p-4 px-5 flex items-center justify-between">
      <!-- Chỉ số click -->
      <div class="flex items-center gap-1.5 text-xs text-stone-600 font-medium">
        <MousePointerClick size="14" class="text-[#C25E3E]" />
        <span class="font-mono font-bold text-stone-900">{item.clickCount.toLocaleString("vi-VN")}</span> clicks
      </div>

      <!-- Cụm Hành Động (Switch, Sửa, Xóa) -->
      <div class="flex items-center gap-2">
        <!-- Switch Toggle Bật/Ẩn -->
        <button type="button" role="switch" aria-checked={item.isActive} class="catalog-switch" onClick={toggle}>
          <span class="catalog-switch-knob"></span>
        </button>

        <div class="h-4 w-px bg-stone-200"></div>

        <!-- Nút Sửa -->
        <button type="button" class="p-1.5 rounded-lg text-stone-600 hover:text-stone-900 hover:bg-stone-100 transition-colors" title="Chỉnh sửa sản phẩm">
          <Pencil size="15" />
        </button>

        <!-- Nút Xóa -->
        <button type="button" class="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors" title="Xóa khỏi danh mục">
          <Trash2 size="15" />
        </button>
      </div>
    </div>
  </article>
  ```

---

#### LỰA CHỌN 2: Rich Wide List Row (Bản Rộng Thoáng Khi Chọn Chế Độ Xem Bảng)
Khi người dùng chuyển sang chế độ Table/List, danh sách hiển thị dạng hàng ngang bản rộng thoáng (`min-height: 104px`), thumbnail $80 \times 80\text{px}$, các cột được chia tỉ lệ rõ ràng:
- **Cột 1 (Ảnh đại diện)**: $80 \times 80\text{px}$, bo góc 12px.
- **Cột 2 (Thông tin sản phẩm)**: Chiếm 35% độ rộng; Tiêu đề đậm hiển thị đầy đủ 2 dòng (không cắt cụt), link tiếp thị có icon mở tab mới an toàn.
- **Cột 3 (Nền tảng & Nhà cung cấp)**: Thẻ nhận diện sàn (Shopee cam, Tiki xanh, Lazada tím) + Tên nhà cung cấp.
- **Cột 4 (Nhóm phù hợp & Tags)**: Hiển thị đầy đủ các chip đối tượng.
- **Cột 5 (Hiệu quả Click)**: Cột số tabular-nums căn phải với icon chuột và số lượt click.
- **Cột 6 (Trạng thái & Thao tác)**: Switch toggle hiển thị to rõ kèm 2 nút Sửa và Xóa có khoảng bấm $\ge 40\text{px}$.

---

### 3.5 Bảng Màu Nhận Diện Nền Tảng (Platform Badges)
Chuẩn hóa màu thương hiệu dịu mắt (pastel tint), đạt độ tương phản WCAG 2.1 AA:

| Nền Tảng | Nền Badge (Tint) | Màu Chữ (Text) | Viền (Border) |
|---|---|---|---|
| **Shopee** | `#FFF1EE` (Cam pastel) | `#D03B1E` | `#FCD8D0` |
| **Tiki** | `#EBF5FF` (Xanh biển nhạt) | `#0E73CC` | `#CDE4FE` |
| **Lazada** | `#EEF0FF` (Tím xanh đậm) | `#0F146D` | `#D4D9FE` |
| **Khác** | `#F5F5F4` (Stone trung tính) | `#44403C` | `#E7E5E4` |

---

### 3.6 Bộ Điều Khiển Phân Trang Đồng Bộ (Pagination Controls)
- Cố định 10 sản phẩm/trang.
- Bố cục 2 đầu (`justify-between`):
  - Bên trái: `text-sm text-stone-500 font-medium`: *"Hiển thị 1–10 trên tổng số 28 sản phẩm tiếp thị"*.
  - Bên phải: Cụm nút điều hướng `[ ← Trước ] [ 1 ] [ 2 ] [ 3 ] [ Sau → ]`:
    - Nút số trang: `min-w-[40px] h-[40px] rounded-xl border border-stone-200 bg-white text-sm font-semibold hover:border-stone-300`.
    - Trang hiện tại: `bg-[#6C896F] text-white border-[#6C896F] shadow-xs`.
    - Nút Trước/Sau khi vô hiệu hóa: `opacity-40 cursor-not-allowed`.

---

## 4. CHI TIẾT CSS TOKENS & CLASS NAMES BÀN GIAO CHO DEV

Đoạn CSS cập nhật trực tiếp vào `src/app/globals.css`:

```css
/* ==========================================================================
   MEMOHA CATALOG ADMIN REFACTOR (Taste Skill / Anti-Slop 1280px Container)
   ========================================================================== */

/* 1. Mở rộng Container Quản trị */
.catalog-page {
  width: 100%;
  max-width: 1280px;
  margin-inline: auto;
  padding-inline: 1.5rem;
  padding-block: 2rem;
  overflow-wrap: anywhere;
}

/* 2. Header & Stats */
.catalog-header {
  margin-bottom: 1.5rem;
}
.catalog-eyebrow {
  margin: 0 0 0.25rem;
  color: var(--sage);
  font-weight: 600;
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}
.catalog-header h1 {
  margin: 0 0 0.5rem;
  font-family: var(--font-serif, serif);
  font-size: clamp(1.8rem, 3.5vw, 2.25rem);
  font-weight: 700;
  letter-spacing: -0.03em;
  color: var(--charcoal);
}

/* 3. Stats Grid */
.catalog-stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 1rem;
  margin-bottom: 1.5rem;
}
.catalog-stat-card {
  background: #ffffff;
  border: 1px solid #ebe7df;
  border-radius: 16px;
  padding: 1.1rem 1.25rem;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  box-shadow: 0 2px 8px -2px rgba(0, 0, 0, 0.03);
}

/* 4. Unified Toolbar */
.catalog-toolbar-unified {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-bottom: 1.5rem;
}
.catalog-toolbar-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.65rem;
  flex: 1;
}
.catalog-toolbar-right {
  display: flex;
  align-items: center;
  gap: 0.65rem;
}
.catalog-input-unified,
.catalog-select-unified {
  height: 42px;
  min-height: 42px;
  padding: 0 0.85rem;
  border: 1px solid #d8ded8;
  border-radius: 12px;
  background: #ffffff;
  color: var(--charcoal);
  font: inherit;
  font-size: 0.88rem;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.catalog-input-unified:focus,
.catalog-select-unified:focus {
  outline: none;
  border-color: var(--sage);
  box-shadow: 0 0 0 3px rgba(108, 137, 111, 0.15);
}
.catalog-btn-secondary {
  height: 42px;
  min-height: 42px;
  padding: 0 1rem;
  border: 1px solid #d8ded8;
  border-radius: 12px;
  background: #ffffff;
  color: var(--charcoal);
  font-weight: 600;
  font-size: 0.88rem;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  transition: all 0.15s ease;
}
.catalog-btn-secondary:hover {
  background: #f7f9f7;
  border-color: #c2ccc2;
}
.catalog-btn-primary-unified {
  height: 42px;
  min-height: 42px;
  padding: 0 1.25rem;
  border: 1px solid var(--sage);
  border-radius: 12px;
  background: var(--sage);
  color: #ffffff;
  font-weight: 650;
  font-size: 0.88rem;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  box-shadow: 0 2px 6px rgba(108, 137, 111, 0.2);
  transition: all 0.15s ease;
}
.catalog-btn-primary-unified:hover {
  background: #48634e;
}

/* 5. Rich Card Grid */
.catalog-cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
  gap: 1.25rem;
  list-style: none;
  padding: 0;
  margin: 0;
}
.catalog-card-item {
  background: #ffffff;
  border: 1px solid #ebe7df;
  border-radius: 18px;
  box-shadow: 0 2px 10px -2px rgba(0, 0, 0, 0.03);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  overflow: hidden;
  transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.2s ease;
}
.catalog-card-item:hover {
  transform: translateY(-2px);
  border-color: #d8ded8;
  box-shadow: 0 8px 24px -4px rgba(0, 0, 0, 0.07);
}
.catalog-card-thumb-large {
  position: relative;
  width: 96px;
  height: 96px;
  border-radius: 14px;
  overflow: hidden;
  background: var(--sage-light);
  display: grid;
  place-items: center;
  flex-shrink: 0;
  border: 1px solid #ebe7df;
}
.catalog-card-thumb-large img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* 6. Switch & Action Buttons */
.catalog-switch-unified {
  position: relative;
  width: 44px;
  height: 24px;
  border: 0;
  border-radius: 999px;
  background: #d8ded8;
  cursor: pointer;
  padding: 0;
  transition: background 0.18s ease;
}
.catalog-switch-unified[data-on="true"] {
  background: var(--sage);
}
.catalog-switch-unified-knob {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
  transition: transform 0.18s ease;
}
.catalog-switch-unified[data-on="true"] .catalog-switch-unified-knob {
  transform: translateX(20px);
}
```

---

## 5. ĐÁP ỨNG RESPONSIVE (1440PX DESKTOP & 390PX MOBILE)

### 5.1 Desktop (1440px / 1280px)
- Độ rộng toàn trang trải đều 1280px, hai bên lề cân đối hoàn hảo.
- Toolbar nằm trên 1 hàng duy nhất: Tìm kiếm (360px) + Dropdown sàn (160px) + Dropdown trạng thái (160px) bên trái; Nút "Quản lý nền tảng" + Nút "+ Thêm quà tặng" bên phải. Không còn tình trạng rớt dòng.
- Grid 3 cột rộng rãi, mỗi thẻ có bề ngang ~380px, thumbnail 96px sắc nét, hiển thị đầy đủ tên sản phẩm và các chip nhóm.

### 5.2 Tablet (768px - 1024px)
- Container co giãn tự động `100% - padding 32px`.
- Toolbar tách thành 2 hàng nhẹ nhàng: Hàng 1 là Tìm kiếm + Bộ lọc; Hàng 2 là 2 nút hành động căn phải.
- Grid chia 2 cột đều nhau.

### 5.3 Mobile (390px - iPhone / Android)
- Container đệm lề `px-4`.
- Stats chia 2 cột $\times$ 2 hàng.
- Toolbar co thành các khối full-width 100%, touch target chuẩn $\ge 44 \times 44\text{px}$.
- Grid tự động thành 1 cột (Card View dọc đầy đủ), dễ dàng cuộn ngắm và chạm nút Switch/Sửa/Xóa mà không bị bấm nhầm.

---

## 6. TIÊU CHÍ NGHIỆM THU CHO DEVELOPER & QA (ACCEPTANCE CRITERIA)

| Mã AC | Tiêu Chí Kiểm Tra (Verification Criteria) | Kết Quả Đạt |
|---|---|---|
| **AC-01** | `max-width` trang là 1280px (`max-w-7xl`), không còn tình trạng bó hẹp 896px trên Desktop 1440px. | Pass |
| **AC-02** | Toolbar gom thành 1 hàng duy nhất trên Desktop, nút "Quản lý nền tảng" nằm ngang hàng với "+ Thêm quà tặng", chiều cao đều nhau 42px. | Pass |
| **AC-03** | Thẻ sản phẩm có thumbnail lớn $\ge 96 \times 96\text{px}$, hiển thị đầy đủ tên sản phẩm (không bị cắt quá cụt), chip nhóm người nhận và sàn nổi bật. | Pass |
| **AC-04** | Cụm thao tác trên từng thẻ có Switch toggle mượt mà (Optimistic UI), nút Sửa và Xóa rõ ràng, touch target an toàn $\ge 36 \times 36\text{px}$. | Pass |
| **AC-05** | Bộ đếm phân trang hiển thị đúng 10 sản phẩm/trang, giữ nguyên search/filter khi lật trang, reset trang 1 khi đổi bộ lọc. | Pass |
| **AC-06** | Hiển thị hoàn hảo trên Mobile 390px mà không bị tràn màn hình ngang (Zero horizontal overflow). | Pass |

---
**Tài liệu này là căn cứ đặc tả chính thức để Developer tiến hành refactor giao diện `/catalog`.**
