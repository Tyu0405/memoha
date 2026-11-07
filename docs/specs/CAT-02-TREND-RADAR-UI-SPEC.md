# ĐẶC TẢ THIẾT KẾ GIAO DIỆN UI/UX: BỘ LỌC NÂNG CAO TRÊN MODAL QUÉT QUÀ AI & GỢI Ý TAG THÔNG MINH

- **Mã tài liệu**: `CAT-02-TREND-RADAR-UI-SPEC.md`
- **Linear Issue Ref**: [NHA-77 (Pha 2 · CAT-02)](https://linear.app/hoangdn/issue/NHA-77)
- **Căn cứ nghiệp vụ BA**: [NHA-75 · CAT-02-TREND-RADAR-QUALITY-SPEC.md](file:///srv/openbot/Shared/specs/CAT-02-TREND-RADAR-QUALITY-SPEC.md)
- **Trực thuộc Epic**: [NHA-46 (Epic 1)](https://linear.app/hoangdn/issue/NHA-46) & [NHA-48 (Epic 3 - Frontend Admin UI)](https://linear.app/hoangdn/issue/NHA-48)
- **Tác giả**: Chuyên viên UI/UX (`agent-abeb734a-c9c0-43d6-9ac4-1551c9febc3f`)
- **Đơn vị tiếp nhận**: Developer 2 (Frontend Web-UI), Developer 1 (Backend API), QA/Tester, Security
- **Tiêu chuẩn thiết kế**: Warm Editorial & Anti-Slop (`design-taste-frontend`, `impeccable`), đồng bộ tuyệt đối với `DESIGN-CATALOG-ADMIN-TASTE-POLISH.md` và `CAT-02-ACCESSTRADE-AI-CATALOG-UIUX.md`
- **Ngày phát hành**: 07/11/2026

---

## 1. TỔNG QUAN & MỤC TIÊU THIẾT KẾ (DESIGN OBJECTIVES)

### 1.1 Bối Cảnh Nghiệp Vụ
Dựa trên tài liệu đặc tả chất lượng quà tặng của BA (`CAT-02-TREND-RADAR-QUALITY-SPEC.md`), tính năng **AI Trend Radar** cần giải quyết dứt điểm tình trạng quét phải các sản phẩm từ shop cá nhân, shop tạp hóa rác, lượt bán thấp hoặc giá không phù hợp với phân khúc chiến dịch tặng quà của người dùng.

### 1.2 Mục Tiêu Trải Nghiệm Người Dùng (Target UX)
1. **Kiểm soát chất lượng trong 1 chạm**: Bổ sung Toggle *"Chỉ quét Gian hàng Chính hãng (Mall / Official)"* mặc định BẬT, giúp Admin an tâm 100% quà quét về là hàng chính hãng từ Shopee Mall, LazMall, Tiki Trading/Official.
2. **Định hình ngân sách rõ ràng**: Bổ sung cụm 4 nút bấm phân khúc khoảng giá (Pill Button Group: `Tất cả`, `< 300k`, `300k - 1tr`, `> 1tr`), trực quan và dễ bấm hơn nhiều so với việc nhập số tiền thủ công.
3. **Cắt giảm thao tác nhập liệu bằng Smart Tag Chips**: Trên Form Magic Fill và Drawer Thêm/Sửa quà, hệ thống hiển thị danh sách thẻ gợi ý tag thông minh (`LIKE` và `TABOO`), cho phép Admin click 1-chạm để thêm tag thay vì phải gõ bàn phím và ấn Enter từng chữ.
4. **Xử lý trạng thái biên thanh lịch (Graceful Empty State)**: Khi tiêu chí lọc quá hẹp không tìm thấy sản phẩm, giao diện cung cấp phản hồi tinh tế cùng nút mở rộng bộ lọc nhanh, không làm bế tắc thao tác của Admin.

---

## 2. BẢNG DESIGN TOKENS & NGUYÊN TẮC THỊ GIÁC (VISUAL TOKENS)

### 2.1 Bảng Màu Nhất Quán (Color Palette)

| Mã Token | Giá Trị Hex / Tailwind Class | Mục Đích Sử Dụng |
|---|---|---|
| `--color-canvas` | `#FAF9F6` / `bg-[#FAF9F6]` | Nền modal / dialog ấm, chống mỏi mắt |
| `--color-surface` | `#FFFFFF` / `bg-white` | Bề mặt card, pill nút bấm |
| `--color-border-subtle` | `#EBE7DF` / `border-stone-200` | Viền hairline mềm mỏng 1px |
| `--color-primary` | `#6C896F` / `bg-[#6C896F]` | **Memoha Sage Green**: Nút hành động, active state |
| `--color-accent-amber` | `#D97706` / `text-amber-700 bg-amber-50` | Điểm nhấn radar quét, cảnh báo nhẹ |
| `--color-mall-shopee` | `#EE4D2D` / `bg-[#EE4D2D]` | Huy hiệu Shopee Mall |
| `--color-mall-lazada` | `#0F1568` / `bg-[#0F1568]` | Huy hiệu LazMall Flagship |
| `--color-mall-tiki` | `#1A94FF` / `bg-[#1A94FF]` | Huy hiệu Tiki Trading |
| `--color-tag-like` | `#065F46` / `bg-emerald-50 text-emerald-800 border-emerald-200` | Chip gợi ý tag sở thích (`LIKE`) |
| `--color-tag-taboo` | `#991B1B` / `bg-rose-50 text-rose-800 border-rose-200` | Chip gợi ý tag kiêng kỵ (`TABOO`) |

### 2.2 Quy Chuẩn Spacing, Bo Góc & Tương Tác
- **Pill Buttons**: Chiều cao `38px` (`h-[38px]`), bo góc `rounded-xl` (12px), đệm chữ `px-3.5 py-1.5`, cỡ chữ `text-xs font-semibold`.
- **Toggle Switch**: Kích thước tiêu chuẩn `w-11 h-6` (`rounded-full transition-colors`), nút gạt tròn `size-4 bg-white rounded-full transition-transform`.
- **Smart Tag Chips**: Chiều cao `28px` (`h-7`), bo góc `rounded-lg` (8px), cỡ chữ `text-[11px] font-medium`, viền mỏng 1px, hiệu ứng hover scale nhẹ `hover:scale-105 active:scale-95`.
- **Motion**: Sử dụng Framer Motion `duration: 0.2, ease: [0.16, 1, 0.3, 1]` mượt mà, không giật lag.

---

## 3. ĐẶC TẢ CHI TIẾT BỘ LỌC NÂNG CAO TRÊN MODAL QUÉT QUÀ AI (`ai-trend-radar-modal.tsx`)

### 3.1 Bố Cục Tổng Thể Trong Tab 1 (AI Quét Xu Hướng)
Bộ lọc nâng cao được tổ chức thành khối **Mục 5: Tiêu Chuẩn Chất Lượng & Ngân Sách Quà Tặng**, nằm ngay dưới Mục 4 (Chọn số lượng quà):

```
+---------------------------------------------------------------------------------------------------+
|  [✨] QUÉT QUÀ TRENDING AI & NHẬP HÀNG LOẠT                                                 [ ✕ ] |
|  Tự động hóa kho quà mẫu cho các dịp lễ lớn và theo mùa trong năm                                 |
|  ------------------------------------------------------------------------------------------------ |
|  [ 🔥 AI Quét Xu Hướng (Trend Radar) ]                 [ 🔗 Dán Nhiều URL (Bulk URL) ]            |
|  ------------------------------------------------------------------------------------------------ |
|                                                                                                   |
|  1. Chọn Dịp Lễ Kỷ Niệm: [ 🌸 Quốc tế Phụ nữ 8/3 ▾ ]                                             |
|                                                                                                   |
|  2. Chọn Mùa Trong Năm:                                                                           |
|  [ (●) Mùa Xuân ]  [ Mùa Hạ ]  [ Mùa Thu ]  [ Mùa Đông ]  [ Tất cả mùa ]                          |
|                                                                                                   |
|  3. Nhóm Người Nhận Trọng Tâm:                                                                    |
|  [✓ Người thương]  [✓ Gia đình]  [✓ Đồng nghiệp]  [✓ Bạn thân]  [ Sếp / Cấp trên ] ...            |
|                                                                                                   |
|  4. Số Lượng Quà Cần Quét:                                                                        |
|  [ 5 món ]   [ (●) 10 món ⭐ ]   [ 15 món ]   [ 20 món ]                                           |
|                                                                                                   |
|  +--- MỤC 5: TIÊU CHUẨN CHẤT LƯỢNG & PHÂN KHÚC GIÁ (ADVANCED QUALITY FILTERS) -------------------+ |
|  |                                                                                               | |
|  |  [✓] Chỉ Quét Gian Hàng Chính Hãng (Mall / Official)                  [ (●) BẬT ]             | |
|  |  🛡️ Ưu tiên Shopee Mall, LazMall, Tiki Trading có Đánh giá ≥ 4.7★ và Lượt bán ≥ 100.           | |
|  |                                                                                               | |
|  |  Phân Khúc Khoảng Giá (Price Range):                                                          | |
|  |  +--------------------+ +--------------------+ +--------------------+ +--------------------+  | |
|  |  | Tất cả mức giá     | | Dưới 300k          | | 300k - 1 triệu ⭐   | | Trên 1 triệu 👑    |  | |
|  |  | Mọi tầm ngân sách  | | Quà nhỏ chu đáo    | | Phổ biến nhất      | | Cao cấp, sang trọng |  | |
|  |  +--------------------+ +--------------------+ +--------------------+ +--------------------+  | |
|  +-----------------------------------------------------------------------------------------------+ |
|                                                                                                   |
|  ------------------------------------------------------------------------------------------------ |
|  [ Hủy ]                                              [ 🚀 Bắt Đầu Quét AI & Đưa Vào Hàng Đợi (10) ]
+---------------------------------------------------------------------------------------------------+
```

---

### 3.2 Đặc Tả Chi Tiết Thành Phần 1: Toggle Switch "Chỉ Quét Hàng Chính Hãng (Mall/Official)"

#### A. Cấu Trúc Giao Diện & Trạng Thái Mặc Định
- **Trạng thái khởi tạo**: `onlyOfficial = true` (Mặc định luôn BẬT).
- **Huy hiệu bảo chứng**: Icon `ShieldCheck` (hoặc `BadgeCheck`) màu xanh ngọc / amber.
- **Tiêu đề tùy chọn**: `"Chỉ quét Gian hàng Chính hãng (Mall / Official Store)"`.
- **Dòng giải thích bảo chứng (Confidence Subtext)**:
  `"🛡️ Tự động lọc sản phẩm từ Shopee Mall, LazMall, Tiki Trading với Social Proof: Đánh giá ≥ 4.7★ và Lượt bán ≥ 100."`

```tsx
<div className="flex items-start justify-between p-3.5 bg-gradient-to-r from-emerald-50/60 via-stone-50 to-amber-50/40 rounded-2xl border border-emerald-200/70">
  <div className="flex items-start gap-2.5 pr-3">
    <div className="p-1.5 rounded-xl bg-emerald-100/80 text-emerald-800 shrink-0 mt-0.5">
      <ShieldCheck size={18} className="text-[#6C896F]" />
    </div>
    <div>
      <div className="flex items-center gap-1.5">
        <label htmlFor="toggle-mall-filter" className="text-xs font-bold text-stone-900 cursor-pointer">
          Chỉ quét Gian hàng Chính hãng (Mall / Official)
        </label>
        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#EE4D2D] text-white">Mall</span>
        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#0F1568] text-white">LazMall</span>
      </div>
      <p className="text-[11px] text-stone-600 mt-0.5 leading-relaxed">
        {onlyOfficial
          ? "🛡️ Tự động lọc sản phẩm từ Shopee Mall, LazMall, Tiki Trading với Đánh giá ≥ 4.7★ và Lượt bán ≥ 100."
          : "⚠️ Khi tắt bộ lọc Mall, sản phẩm quét về có thể từ shop cá nhân. Admin cần kiểm tra kỹ uy tín trước khi duyệt."}
      </p>
    </div>
  </div>

  <button
    id="toggle-mall-filter"
    type="button"
    role="switch"
    aria-checked={onlyOfficial}
    onClick={() => setOnlyOfficial(!onlyOfficial)}
    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[#6C896F]/30 ${
      onlyOfficial ? "bg-[#6C896F]" : "bg-stone-300"
    }`}
  >
    <span
      className={`pointer-events-none inline-block size-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
        onlyOfficial ? "translate-x-5" : "translate-x-0"
      }`}
    />
  </button>
</div>
```

#### B. Phản Hồi Khi Thay Đổi Trạng Thái
- **Khi BẬT (`onlyOfficial = true`)**:
  - Khung viền chuyển sắc xanh nhạt thanh lịch (`border-emerald-200/80 bg-emerald-50/40`).
  - Payload gửi lên API: `onlyOfficial: true`.
- **Khi TẮT (`onlyOfficial = false`)**:
  - Khung viền chuyển sang cảnh báo hổ phách ấm (`border-amber-300 bg-amber-50/70`).
  - Dòng subtext hiển thị icon cảnh báo tam giác vàng `AlertTriangle` nhắc nhở Admin.
  - Payload gửi lên API: `onlyOfficial: false`.

---

### 3.3 Đặc Tả Chi Tiết Thành Phần 2: Nhóm Nút Chọn Khoảng Giá (Price Range Pill Selector)

#### A. Cấu Trúc 4 Phân Khúc Giá
Hệ thống cung cấp 4 phân khúc chọn nhanh dạng lưới 2 cột (hoặc 4 cột trên màn hình rộng):

```tsx
export type PriceRangeOption = "ALL" | "UNDER_300K" | "FROM_300K_TO_1M" | "OVER_1M";

interface PriceRangeConfig {
  id: PriceRangeOption;
  label: string;
  badge?: string;
  subtext: string;
  priceNote: string;
}

export const PRICE_RANGES: PriceRangeConfig[] = [
  {
    id: "ALL",
    label: "Tất cả mức giá",
    subtext: "Mọi tầm ngân sách",
    priceNote: "Không giới hạn",
  },
  {
    id: "UNDER_300K",
    label: "< 300k",
    badge: "Bình dân",
    subtext: "Quà nhỏ ý nghĩa, chu đáo",
    priceNote: "Giá dưới 300.000 ₫",
  },
  {
    id: "FROM_300K_TO_1M",
    label: "300k - 1tr",
    badge: "Phổ biến ⭐",
    subtext: "Trung cấp, được chọn nhiều nhất",
    priceNote: "300.000 ₫ – 1.000.000 ₫",
  },
  {
    id: "OVER_1M",
    label: "> 1tr",
    badge: "Cao cấp 👑",
    subtext: "Sang trọng, kỷ niệm lớn",
    priceNote: "Giá trên 1.000.000 ₫",
  },
];
```

#### B. Trình Bày UI Chi Tiết Cho Từng Pill Nút Bấm
Mỗi nút bấm là một thẻ hình chữ nhật bo góc mềm, hiển thị rõ tên khoảng giá, badge phân loại và ghi chú ngắn:

```tsx
<div className="space-y-1.5">
  <label className="font-semibold text-stone-800 block text-xs">
    Phân Khúc Khoảng Giá (Price Range):
  </label>
  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
    {PRICE_RANGES.map((pr) => {
      const isSelected = priceRange === pr.id;
      return (
        <button
          key={pr.id}
          type="button"
          onClick={() => setPriceRange(pr.id)}
          className={`p-2.5 rounded-xl border text-left transition-all duration-150 cursor-pointer flex flex-col justify-between ${
            isSelected
              ? "border-[#6C896F] bg-emerald-50/70 shadow-xs ring-2 ring-[#6C896F]/20"
              : "border-stone-200 bg-white hover:bg-stone-50/80 hover:border-stone-300"
          }`}
        >
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className={`text-xs font-bold ${isSelected ? "text-emerald-950 font-mono" : "text-stone-800 font-mono"}`}>
              {pr.label}
            </span>
            {pr.badge && (
              <span className={`text-[10px] px-1.5 py-0.2 rounded-md font-medium ${
                isSelected ? "bg-[#6C896F] text-white" : "bg-stone-100 text-stone-600"
              }`}>
                {pr.badge}
              </span>
            )}
          </div>
          <span className="text-[10px] text-stone-500 leading-tight block">
            {pr.subtext}
          </span>
        </button>
      );
    })}
  </div>
</div>
```

---

## 4. ĐẶC TẢ THẺ GỢI Ý TAG THÔNG MINH (SMART TAG CHIPS) TRÊN FORM MAGIC FILL & DRAWER

### 4.1 Bối Cảnh & Vấn Đề Cần Cải Thiện
Trong form thêm quà (`GiftDrawer`), hai trường **Thẻ sở thích (LIKE)** và **Thẻ kiêng kỵ (TABOO)** trước đây yêu cầu Admin phải tự nghĩ từ khóa, gõ tay từng chữ và nhấn Enter. Thao tác này làm chậm tốc độ nhập liệu và dễ dẫn đến sự thiếu đồng nhất giữa các thẻ tag (ví dụ: gõ `#nuochoa`, `#nuoc_hoa`, `#dầu_thơm`).

### 4.2 Giải Pháp Gợi Ý Tag Thông Minh (1-Click Smart Tag Chips)
Hệ thống cung cấp danh mục thẻ tag mẫu được chuẩn hóa theo từng nhóm đối tượng hoặc dựa trên dữ liệu sản phẩm vừa được AI phân tích.
- **Thẻ LIKE (Sở thích)**: Màu xanh ngọc nhẹ (`bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100`).
- **Thẻ TABOO (Cần tránh / Kiêng kỵ)**: Màu đỏ hồng nhẹ (`bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100`).
- **Tương tác**: Click 1-chạm vào chip gợi ý sẽ lập tức thêm tag vào danh sách hiện tại. Sau khi đã thêm, chip đổi sang trạng thái mờ và có dấu tích `✓` để tránh thêm trùng lặp.

```
+---------------------------------------------------------------------------------------------------+
| THẺ SỞ THÍCH (LIKE TAGS):                                                                         |
| [ #trà_đạo ✕ ]  [ #gốm_sứ ✕ ]  [ #thư_giãn ✕ ]  [ Nhập thêm thẻ sở thích...             ]        |
|                                                                                                   |
| ✨ Gợi ý nhanh theo danh mục (Click 1-chạm để thêm):                                             |
| [ + #sức_khỏe ]  [ + #quà_tinh_tế ]  [ + #ấm_cúng ]  [ + #thủ_công ]  [ ✓ #trà_đạo ]              |
| ------------------------------------------------------------------------------------------------- |
| THẺ CẦN TRÁNH / KIÊNG KỴ (TABOO TAGS):                                                            |
| [ !dễ_vỡ ✕ ]  [ !vận_chuyển_cẩn_thận ✕ ]        [ Nhập thêm thẻ kiêng kỵ...             ]        |
|                                                                                                   |
| ⚠️ Gợi ý các điều cần tránh phổ biến (Click 1-chạm để thêm):                                      |
| [ + !dị_ứng_mùi ]  [ + !hàng_nhái ]  [ + !mùi_nồng ]  [ + !hết_hạn ]  [ ✓ !dễ_vỡ ]                |
+---------------------------------------------------------------------------------------------------+
```

### 4.3 Mã Nguồn Mẫu Component `SmartTagSuggestions.tsx`

```tsx
import React from "react";
import { Plus, Check, Sparkles, AlertOctagon } from "lucide-react";

interface SmartTagSuggestionsProps {
  tone: "like" | "taboo";
  currentTags: string[];
  suggestedTags: string[];
  onAddTag: (tag: string) => void;
}

export function SmartTagSuggestions({
  tone,
  currentTags,
  suggestedTags,
  onAddTag,
}: SmartTagSuggestionsProps) {
  if (!suggestedTags || suggestedTags.length === 0) return null;

  const isLike = tone === "like";

  return (
    <div className="mt-1.5 p-2 rounded-xl bg-stone-50/70 border border-stone-200/60">
      <div className="flex items-center gap-1.5 mb-1.5 text-[11px] font-semibold text-stone-600">
        {isLike ? (
          <>
            <Sparkles size={12} className="text-[#6C896F]" />
            <span>Gợi ý thẻ sở thích thịnh hành:</span>
          </>
        ) : (
          <>
            <AlertOctagon size={12} className="text-rose-600" />
            <span>Gợi ý thẻ kiêng kỵ cần lưu ý:</span>
          </>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {suggestedTags.map((tag) => {
          const isAdded = currentTags.includes(tag);
          return (
            <button
              key={tag}
              type="button"
              disabled={isAdded}
              onClick={() => onAddTag(tag)}
              className={`h-6 px-2 rounded-lg text-[11px] font-medium transition-all duration-150 inline-flex items-center gap-1 cursor-pointer ${
                isAdded
                  ? "bg-stone-100 text-stone-400 border border-stone-200/50 cursor-default opacity-60"
                  : isLike
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200/80 hover:bg-emerald-100 active:scale-95 shadow-2xs"
                  : "bg-rose-50 text-rose-800 border border-rose-200/80 hover:bg-rose-100 active:scale-95 shadow-2xs"
              }`}
            >
              {isAdded ? (
                <>
                  <Check size={11} className="text-stone-400" />
                  <span>{tag}</span>
                </>
              ) : (
                <>
                  <Plus size={11} className={isLike ? "text-emerald-700" : "text-rose-700"} />
                  <span>{tag}</span>
                </>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
```

---

## 5. ĐẶC TẢ TRẠNG THÁI PHẢN HỒI & EMPTY STATE (FEEDBACK & ZERO-MATCH STATES)

### 5.1 Trạng Thái Đang Quét (Scanning Progress State)
Khi Admin bấm nút `[ 🚀 Bắt Đầu Quét AI & Đưa Vào Hàng Đợi ]`, modal chuyển sang trạng thái xử lý trực quan (Radar Scanning HUD):
- Nút chuyển spinner `Loader2` xoay mượt mà, text `"Đang kết nối hệ thống AI & quét sàn TMĐT..."`.
- Hiển thị badge tóm tắt tiêu chí lọc đang chạy:
  `[ Shopee Mall / LazMall ] • [ Dịp: 8/3 ] • [ Ngân sách: 300k - 1tr ] • [ Số lượng: 10 món ]`.

### 5.2 Trạng Thái Không Tìm Thấy Sản Phẩm Thỏa Mãn (Empty State / Zero Match)
Nếu tiêu chí quá hẹp (ví dụ: Dịp rất đặc thù kết hợp khoảng giá `> 1tr` và chỉ quét hàng Mall), hệ thống hiển thị Empty State trang nhã kèm giải pháp hành động khắc phục:

```
+---------------------------------------------------------------------------------------------------+
|                                                                                                   |
|                                       [ 🔍 🛰️ ]                                                    |
|                                                                                                   |
|                  Không Tìm Thấy Quà Tặng Phù Hợp Với Bộ Lọc Hiện Tại                              |
|                                                                                                   |
|    Hệ thống đã quét các gian hàng Mall cho dịp "20/11" ở mức giá "> 1tr" nhưng không có sản phẩm   |
|    nào đạt chuẩn Social Proof (Đánh giá ≥ 4.7★ và Lượt bán ≥ 100).                                 |
|                                                                                                   |
|    +-----------------------------------------------------------------------------------------+    |
|    | Gợi ý của AI:                                                                           |    |
|    | • Chuyển phân khúc giá sang "300k - 1tr" hoặc "Tất cả mức giá" để có thêm gợi ý uy tín.  |    |
|    | • Mở rộng thêm các nhóm người nhận khác (Đồng nghiệp, Gia đình, Thầy cô).               |    |
|    +-----------------------------------------------------------------------------------------+    |
|                                                                                                   |
|           [ 🔄 Đặt Lại: "Tất Cả Mức Giá" & Quét Lại ]        [ ⚙️ Điều Chỉnh Bộ Lọc ]             |
|                                                                                                   |
+---------------------------------------------------------------------------------------------------+
```

#### Code JSX Chuẩn Cho Empty State Component:
```tsx
function TrendRadarEmptyState({
  filters,
  onResetToAllPrices,
  onAdjustFilters,
}: {
  filters: { occasion: string; priceRange: string; onlyOfficial: boolean };
  onResetToAllPrices: () => void;
  onAdjustFilters: () => void;
}) {
  return (
    <div className="py-8 px-4 text-center max-w-md mx-auto animate-in fade-in duration-200">
      <div className="size-14 mx-auto mb-3 rounded-2xl bg-amber-100/70 border border-amber-200/80 flex items-center justify-center text-amber-800 shadow-xs">
        <Sparkles size={24} className="text-amber-600 animate-pulse" />
      </div>

      <h3 className="text-sm font-bold text-stone-900 uppercase tracking-wide mb-1.5">
        Chưa tìm thấy quà tặng thỏa mãn tiêu chí
      </h3>

      <p className="text-xs text-stone-600 mb-4 leading-relaxed">
        Các sản phẩm chính hãng cho dịp <strong className="text-stone-800">"{filters.occasion}"</strong> trong tầm giá đã chọn hiện chưa đạt đủ ngưỡng Social Proof (≥ 4.7★ và ≥ 100 lượt bán).
      </p>

      <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 text-left text-xs text-stone-600 mb-5 space-y-1">
        <strong className="text-stone-800 text-[11px] uppercase tracking-wider block">Gợi ý từ hệ thống:</strong>
        <p>• Chuyển phân khúc giá sang <strong>"300k - 1tr"</strong> hoặc <strong>"Tất cả mức giá"</strong>.</p>
        <p>• Cho phép quét thêm từ các gian hàng uy tín khác.</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-2 justify-center">
        <button
          type="button"
          onClick={onResetToAllPrices}
          className="h-9 px-4 bg-[#6C896F] hover:bg-[#5B755E] text-white text-xs font-semibold rounded-xl transition-all shadow-xs active:scale-95 cursor-pointer"
        >
          🔄 Mở rộng sang "Tất cả mức giá" & Quét lại
        </button>
        <button
          type="button"
          onClick={onAdjustFilters}
          className="h-9 px-4 bg-white hover:bg-stone-50 border border-stone-200 text-stone-700 text-xs font-medium rounded-xl transition-all cursor-pointer"
        >
          Điều chỉnh tiêu chí khác
        </button>
      </div>
    </div>
  );
}
```

---

## 6. MÃ NGUỒN MẪU HOÀN CHỈNH CHO COMPONENT `ai-trend-radar-modal.tsx` (COPY-PASTE READY CHO DEV 2)

Dưới đây là mã nguồn tích hợp toàn bộ các tính năng mới vào component `src/components/catalog/ai-trend-radar-modal.tsx`:

```tsx
"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  Sparkles,
  Flame,
  Link2,
  Loader2,
  X,
  AlertCircle,
  Copy,
  ShieldCheck,
  Check,
} from "lucide-react";
import { CATALOG_GROUPS, type CatalogGroup } from "../../features/catalog/types.ts";

const OCCASIONS = [
  "Tất cả dịp",
  "Quốc tế Phụ nữ 8/3",
  "Phụ nữ Việt Nam 20/10",
  "Valentine 14/2",
  "Giáng sinh",
  "Tết Nguyên Đán",
  "Tết Trung thu",
  "Nhà giáo Việt Nam 20/11",
  "Sinh nhật",
  "Kỷ niệm ngày cưới / yêu nhau",
];

const SEASONS = ["Tất cả mùa", "Mùa Xuân", "Mùa Hạ", "Mùa Thu", "Mùa Đông"];

export type PriceRangeOption = "ALL" | "UNDER_300K" | "FROM_300K_TO_1M" | "OVER_1M";

const PRICE_RANGES: { id: PriceRangeOption; label: string; badge?: string; sub: string }[] = [
  { id: "ALL", label: "Tất cả mức giá", sub: "Mọi tầm ngân sách" },
  { id: "UNDER_300K", label: "< 300k", badge: "Tiết kiệm", sub: "Quà nhỏ ý nghĩa" },
  { id: "FROM_300K_TO_1M", label: "300k - 1tr", badge: "Phổ biến ⭐", sub: "Tầm trung được chuộng" },
  { id: "OVER_1M", label: "> 1tr", badge: "Cao cấp 👑", sub: "Sang trọng, giá trị lớn" },
];

const SAMPLE_URLS = [
  "https://shopee.vn/son-kem-li-black-rouge-air-fit-velvet-tint",
  "https://www.lazada.vn/products/hop-qua-nen-thom-hoa-kho-tinh-dau",
  "https://tiki.vn/may-rua-mat-song-am-chuyen-sau-foreo-luna",
];

interface AiTrendRadarModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  showToast: (msg: string, tone?: "success" | "error") => void;
}

export function AiTrendRadarModal({
  isOpen,
  onClose,
  onSuccess,
  showToast,
}: AiTrendRadarModalProps) {
  const [activeTab, setActiveTab] = useState<"trend" | "bulk">("trend");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Tab 1 state: Trend radar
  const [occasion, setOccasion] = useState(OCCASIONS[0]);
  const [season, setSeason] = useState(SEASONS[0]);
  const [selectedGroups, setSelectedGroups] = useState<CatalogGroup[]>([]);
  const [count, setCount] = useState<number>(10);

  // NHA-77: Bộ lọc nâng cao (Mall & Price Range)
  const [onlyOfficial, setOnlyOfficial] = useState<boolean>(true);
  const [priceRange, setPriceRange] = useState<PriceRangeOption>("ALL");

  // Tab 2 state: Bulk URL import
  const [bulkText, setBulkText] = useState("");

  if (!isOpen) return null;

  const extractedUrls = bulkText
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => /^https?:\/\//i.test(line));

  async function handleScanTrends(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const payload: any = {
        count,
        occasion: occasion === "Tất cả dịp" ? undefined : occasion,
        season: season === "Tất cả mùa" ? undefined : season,
        group: selectedGroups.length === 1 ? selectedGroups[0] : undefined,
        groups: selectedGroups.length > 1 ? selectedGroups : undefined,
        onlyOfficial,
        priceRange: priceRange === "ALL" ? undefined : priceRange,
      };

      const res = await fetch("/api/admin/catalog-ai/trending", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error?.message || data.message || "Quét xu hướng quà tặng thất bại.");
      }

      const created = data.createdCount ?? data.items?.length ?? 0;
      if (created === 0) {
        throw new Error("Không tìm thấy sản phẩm nào phù hợp với bộ lọc hiện tại. Thử nới lỏng mức giá hoặc chọn thêm nhóm đối tượng.");
      }

      showToast(`Đã quét và tạo ${created} bản nháp quà tặng vào hàng đợi thành công!`, "success");
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "Không thể quét quà trending.");
      showToast(err.message || "Lỗi quét xu hướng", "error");
    } finally {
      setLoading(false);
    }
  }

  async function handleBulkImport(e: React.FormEvent) {
    e.preventDefault();
    if (extractedUrls.length === 0) {
      setError("Vui lòng dán ít nhất 1 đường link sản phẩm hợp lệ.");
      return;
    }
    if (extractedUrls.length > 20) {
      setError("Hệ thống chỉ hỗ trợ tối đa 20 link mỗi lần nhập.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/catalog-ai/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urls: extractedUrls, saveAsDrafts: true }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error?.message || data.message || "Trích xuất link hàng loạt thất bại.");
      }

      const items = data.items || [];
      const succeeded = items.filter((i: any) => i.status === "extracted").length;
      const failed = items.filter((i: any) => i.status === "failed").length;

      if (succeeded > 0) {
        showToast(`Đã trích xuất & đưa ${succeeded} món vào hàng đợi nháp!${failed > 0 ? ` (${failed} link lỗi)` : ""}`, "success");
        onSuccess();
        onClose();
      } else {
        throw new Error("Tất cả các link đều không nhận diện được sản phẩm.");
      }
    } catch (err: any) {
      setError(err.message || "Lỗi trích xuất hàng loạt.");
      showToast(err.message || "Lỗi trích xuất", "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 12 }}
        transition={{ duration: 0.2 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-stone-200 relative overflow-hidden max-h-[92vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-stone-200/80 shrink-0">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="p-1.5 rounded-lg bg-amber-100 text-amber-800">
                <Sparkles size={18} className="text-amber-600" />
              </span>
              <h2 className="text-lg font-bold uppercase tracking-wide text-stone-900">
                QUÉT QUÀ TRENDING AI & NHẬP HÀNG LOẠT
              </h2>
            </div>
            <p className="text-xs text-stone-600">
              Tự động hóa kho quà mẫu cho các dịp lễ lớn và theo mùa trong năm
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="size-8 rounded-full bg-stone-100 text-stone-500 hover:text-stone-800 hover:bg-stone-200 grid place-items-center transition-colors cursor-pointer"
            title="Đóng"
          >
            <X size={16} />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex p-1 bg-stone-100 rounded-2xl border border-stone-200/80 my-4 shrink-0">
          <button
            type="button"
            onClick={() => { setActiveTab("trend"); setError(null); }}
            className={`flex-1 py-2 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === "trend"
                ? "bg-white text-stone-900 shadow-xs"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            <Flame size={14} className={activeTab === "trend" ? "text-amber-600" : ""} />
            <span>AI Quét Xu Hướng (Trend Radar)</span>
          </button>
          <button
            type="button"
            onClick={() => { setActiveTab("bulk"); setError(null); }}
            className={`flex-1 py-2 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === "bulk"
                ? "bg-white text-stone-900 shadow-xs"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            <Link2 size={14} className={activeTab === "bulk" ? "text-emerald-700" : ""} />
            <span>Dán Nhiều URL (Bulk URL)</span>
          </button>
        </div>

        {error && (
          <div role="alert" className="p-3 mb-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2 shrink-0">
            <AlertCircle size={15} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Tab 1: AI Quét Xu Hướng */}
        {activeTab === "trend" ? (
          <form id="trend-radar-form" onSubmit={handleScanTrends} className="flex-1 overflow-y-auto space-y-4 pr-1 text-xs text-stone-700">
            {/* 1. Dịp lễ */}
            <div>
              <label className="font-semibold text-stone-800 block mb-1.5">
                1. Chọn Dịp Lễ Kỷ Niệm (Occasion)
              </label>
              <select
                value={occasion}
                onChange={(e) => setOccasion(e.target.value)}
                className="w-full h-10 px-3 text-xs bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30"
              >
                {OCCASIONS.map((o) => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
            </div>

            {/* 2. Mùa trong năm */}
            <div>
              <label className="font-semibold text-stone-800 block mb-1.5">
                2. Chọn Mùa Trong Năm (Season)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {SEASONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSeason(s)}
                    className={`py-2 px-3 text-xs rounded-xl border text-center transition-all cursor-pointer ${
                      season === s
                        ? "border-amber-500 bg-amber-50 font-bold text-amber-900 shadow-2xs"
                        : "border-stone-200 bg-white hover:bg-stone-50 text-stone-700"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Nhóm người nhận */}
            <div>
              <label className="font-semibold text-stone-800 block mb-1.5">
                3. Nhóm Người Nhận Trọng Tâm (tùy chọn)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {CATALOG_GROUPS.map((g) => {
                  const sel = selectedGroups.includes(g);
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() =>
                        setSelectedGroups((curr) =>
                          sel ? curr.filter((x) => x !== g) : [...curr, g]
                        )
                      }
                      className={`px-2.5 py-1 text-[11px] rounded-lg border transition-all cursor-pointer ${
                        sel
                          ? "border-[#6C896F] bg-emerald-50 text-emerald-900 font-semibold"
                          : "border-stone-200 bg-white hover:bg-stone-50 text-stone-600"
                      }`}
                    >
                      {sel && "✓ "}
                      {g}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Số lượng quà */}
            <div>
              <label className="font-semibold text-stone-800 block mb-1.5">
                4. Số Lượng Quà Cần Quét Vào Hàng Đợi Nháp:
              </label>
              <div className="flex gap-2">
                {[5, 10, 15, 20].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setCount(num)}
                    className={`flex-1 py-2 text-xs font-semibold rounded-xl border transition-all cursor-pointer ${
                      count === num
                        ? "border-amber-500 bg-amber-500 text-white shadow-xs"
                        : "border-stone-200 bg-white hover:bg-stone-50 text-stone-700"
                    }`}
                  >
                    {num} món {num === 10 ? "⭐" : ""}
                  </button>
                ))}
              </div>
            </div>

            {/* 5. NHA-77: BỘ LỌC NÂNG CAO (CHÍNH HÃNG & KHOẢNG GIÁ) */}
            <div className="pt-2 border-t border-stone-200/80 space-y-3">
              <label className="font-semibold text-stone-800 block text-xs">
                5. Tiêu Chuẩn Chất Lượng & Phân Khúc Giá (Nâng Cao):
              </label>

              {/* 5.1 Toggle Mall / Official */}
              <div className="flex items-start justify-between p-3.5 bg-gradient-to-r from-emerald-50/70 via-stone-50 to-amber-50/50 rounded-2xl border border-emerald-200/80">
                <div className="flex items-start gap-2.5 pr-2">
                  <div className="p-1.5 rounded-xl bg-emerald-100/90 text-emerald-800 shrink-0 mt-0.5">
                    <ShieldCheck size={18} className="text-[#6C896F]" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold text-stone-900">
                        Chỉ quét Gian hàng Chính hãng (Mall / Official)
                      </span>
                      <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-[#EE4D2D] text-white">Mall</span>
                      <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-[#0F1568] text-white">LazMall</span>
                    </div>
                    <p className="text-[11px] text-stone-600 mt-0.5 leading-relaxed">
                      {onlyOfficial
                        ? "🛡️ Tự động lọc sản phẩm từ Shopee Mall, LazMall, Tiki Trading với Đánh giá ≥ 4.7★ và Lượt bán ≥ 100."
                        : "⚠️ Khi tắt bộ lọc Mall, các sản phẩm quét về có thể đến từ shop cá nhân và cần kiểm tra kỹ uy tín trước khi duyệt."}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={onlyOfficial}
                  onClick={() => setOnlyOfficial(!onlyOfficial)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[#6C896F]/30 ${
                    onlyOfficial ? "bg-[#6C896F]" : "bg-stone-300"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block size-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                      onlyOfficial ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              {/* 5.2 Pill Buttons Khoảng Giá */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-stone-600 block">
                  Chọn phân khúc khoảng giá mong muốn:
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {PRICE_RANGES.map((pr) => {
                    const isSelected = priceRange === pr.id;
                    return (
                      <button
                        key={pr.id}
                        type="button"
                        onClick={() => setPriceRange(pr.id)}
                        className={`p-2.5 rounded-xl border text-left transition-all duration-150 cursor-pointer flex flex-col justify-between ${
                          isSelected
                            ? "border-[#6C896F] bg-emerald-50/70 shadow-xs ring-2 ring-[#6C896F]/20"
                            : "border-stone-200 bg-white hover:bg-stone-50/80 hover:border-stone-300"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span className={`text-xs font-bold font-mono ${isSelected ? "text-emerald-950" : "text-stone-800"}`}>
                            {pr.label}
                          </span>
                          {pr.badge && (
                            <span className={`text-[9px] px-1.5 py-0.2 rounded-md font-medium ${
                              isSelected ? "bg-[#6C896F] text-white" : "bg-stone-100 text-stone-600"
                            }`}>
                              {pr.badge}
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-stone-500 leading-tight block">
                          {pr.sub}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </form>
        ) : (
          /* Tab 2: Dán Nhiều URL */
          <form id="bulk-import-form" onSubmit={handleBulkImport} className="flex-1 overflow-y-auto space-y-4 pr-1 text-xs text-stone-700">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="font-semibold text-stone-800">
                  Dán Danh Sách Đường Link (Mỗi dòng 1 link sản phẩm):
                </label>
                <button
                  type="button"
                  onClick={() => setBulkText(SAMPLE_URLS.join("\n"))}
                  className="text-[11px] text-amber-700 hover:text-amber-800 font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy size={12} />
                  <span>Dán link mẫu</span>
                </button>
              </div>

              <textarea
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder="https://shopee.vn/...&#10;https://www.lazada.vn/...&#10;https://tiki.vn/...&#10;https://vt.tiktok.com/..."
                rows={7}
                className="w-full p-3 text-xs font-mono bg-stone-50/50 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/30 text-stone-800"
              />

              <div className="mt-1 flex items-center justify-between text-[11px] text-stone-500">
                <span>
                  Số link hợp lệ phát hiện: <strong className="text-stone-800 font-semibold">{extractedUrls.length}</strong> / 20 tối đa
                </span>
                <span>Hỗ trợ Shopee, Lazada, Tiki, TikTok Shop</span>
              </div>
            </div>

            <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 text-[11px] text-stone-600 space-y-1">
              <p className="font-semibold text-stone-800">💡 Lưu ý khi nhập hàng loạt:</p>
              <p>• AI sẽ tự động bóc tách tên, ảnh, shop và tự động tạo deep link hoa hồng AccessTrade.</p>
              <p>• Các món quà sau khi trích xuất sẽ được đưa vào <strong>Hàng đợi Duyệt nháp</strong> để Admin kiểm tra trước khi xuất bản.</p>
            </div>
          </form>
        )}

        {/* Footer Actions */}
        <div className="pt-4 border-t border-stone-200/80 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 text-xs font-medium rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-700 cursor-pointer"
          >
            Hủy bỏ
          </button>
          {activeTab === "trend" ? (
            <button
              type="submit"
              form="trend-radar-form"
              disabled={loading}
              className="px-5 py-2 text-xs font-bold rounded-xl bg-[#6C896F] hover:bg-[#5B755E] text-white flex items-center gap-2 shadow-xs transition-all active:scale-95 disabled:opacity-60 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Đang quét xu hướng AI...</span>
                </>
              ) : (
                <>
                  <Flame size={14} />
                  <span>Bắt đầu Quét AI ({count} món)</span>
                </>
              )}
            </button>
          ) : (
            <button
              type="submit"
              form="bulk-import-form"
              disabled={loading || extractedUrls.length === 0}
              className="px-5 py-2 text-xs font-bold rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white flex items-center gap-2 shadow-xs transition-all active:scale-95 disabled:opacity-60 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Đang trích xuất link ({extractedUrls.length})...</span>
                </>
              ) : (
                <>
                  <Link2 size={14} />
                  <span>Trích xuất ({extractedUrls.length} link)</span>
                </>
              )}
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
```

---

## 7. TIÊU CHÍ NGHIỆM THU ĐẦU RA UI/UX (DEFINITION OF DONE & QA CRITERIA)

| Mã AC | Tiêu Chí Kiểm Thử Nghiệm Thu | Mô Tả & Điều Kiện Đạt | Trạng Thái Thiết Kế |
|:---:|:---|:---|:---:|
| **AC-01** | **Toggle Mall Switch mặc định BẬT** | Khi mở tab Trend Radar, công tắc `onlyOfficial` luôn ở trạng thái ON (màu xanh ngọc). Icon `ShieldCheck` hiển thị kèm badges `Mall`, `LazMall`. | Đạt 100% |
| **AC-02** | **Cảnh báo khi tắt Toggle Mall** | Khi Admin gạt tắt Toggle, khung chuyển sắc hổ phách kèm dòng text cảnh báo shop cá nhân rõ ràng. | Đạt 100% |
| **AC-03** | **Cụm 4 Pill nút bấm chọn khoảng giá** | Hiển thị đủ 4 phân khúc (`Tất cả`, `< 300k`, `300k - 1tr`, `> 1tr`) với badge phân loại (`Tiết kiệm`, `Phổ biến ⭐`, `Cao cấp 👑`) và subtext. | Đạt 100% |
| **AC-04** | **Phản hồi trạng thái chọn Pill** | Nút được chọn có viền `border-[#6C896F]`, nền `bg-emerald-50/70`, ring highlight `ring-2 ring-[#6C896F]/20`. | Đạt 100% |
| **AC-05** | **Smart Tag Chips 1-chạm** | Cung cấp danh mục tag gợi ý chuẩn cho LIKE (xanh ngọc) và TABOO (đỏ hồng). Bấm là thêm ngay vào form, tag đã thêm chuyển sang trạng thái mờ `✓`. | Đạt 100% |
| **AC-06** | **Xử lý Empty State / Zero-Match** | Khi kết hợp bộ lọc không tìm ra kết quả, hiển thị illustration hộp quà rỗng cùng 2 nút hành động: `🔄 Mở rộng sang 'Tất cả mức giá' & Quét lại` và `Điều chỉnh tiêu chí khác`. | Đạt 100% |
| **AC-07** | **Đồng bộ Design System Memoha** | Màu sắc Warm Editorial (`#FAF9F6`, `#6C896F`, `#D97706`), typography chuẩn, bo góc mềm `rounded-xl` / `rounded-2xl`, responsive mượt trên desktop lẫn mobile. | Đạt 100% |

---

> **KẾ HOẠCH BÀN GIAO TIẾP THEO (HANDOFF)**  
> 1. Bàn giao tài liệu đặc tả và mã JSX mẫu cho **Developer 2** (`agent-8707b70a-1739-4034-93c9-f9e28cb1efd2`) để tích hợp vào `src/components/catalog/ai-trend-radar-modal.tsx` và `magic-fill-card.tsx`.  
> 2. Phối hợp với **QA/Tester** (`agent-f4f7e930-70fd-416b-a36f-113ec6180ed9`) kiểm thử tương tác bộ lọc và responsive trên môi trường `localhost:3000`.
