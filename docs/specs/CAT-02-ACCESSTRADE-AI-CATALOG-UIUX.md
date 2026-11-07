# ĐẶC TẢ THIẾT KẾ GIAO DIỆN UI/UX: MODULE KẾT NỐI ACCESSTRADE + TỰ ĐỘNG HÓA DANH MỤC QUÀ TẶNG & AI QUÉT XU HƯỚNG

- **Mã tài liệu**: `CAT-02-ACCESSTRADE-AI-CATALOG-UIUX.md`
- **Mã Ticket Linear**: `NHA-59` (Thuộc Epic Cấp 1 `NHA-46` · Milestone `CAT-02`)
- **Dự án**: Memoha Personal CRM — Quản trị Danh mục Quà tặng (`/catalog`)
- **Tác giả**: UI/UX Specialist (`agent-abeb734a-c9c0-43d6-9ac4-1551c9febc3f`)
- **Tiêu chuẩn thiết kế**: Warm Editorial & Anti-Slop (`design-taste-frontend`, `impeccable`), đồng bộ tuyệt đối với `DESIGN-CATALOG-ADMIN-TASTE-POLISH.md`
- **Ngày phát hành**: 07/11/2026

---

## 1. TỔNG QUAN & BỐI CẢNH NGHIỆP VỤ (EXECUTIVE SUMMARY)

### 1.1 Vấn Đề Cần Giải Quyết
Trang quản trị danh mục quà tặng `/catalog` (`/srv/memoha/src/app/(admin)/catalog/page.tsx`) hiện yêu cầu Admin nhập liệu thủ công từng trường:
- Để nhập 20 món quà chuẩn bị cho một dịp lễ (như 8/3, 20/10, Valentine, Tết), Admin mất **từ 60 đến 90 phút** với nhiều thao tác tẻ nhạt: copy link, tải ảnh, tự upload S3, gõ tên shop, viết mô tả, chọn từng nhóm quan hệ, gõ từng tag sở thích/kiêng kỵ, và tự tạo link affiliate bên ngoài.
- Dễ phát sinh sai sót: link affiliate tạo sai cú pháp không nhận được hoa hồng từ AccessTrade, ảnh copy trực tiếp từ sàn dễ bị chết link (hotlink block / expired CDN), hoặc phân loại nhóm quan hệ thiếu nhất quán.

### 1.2 Giải Pháp Trải Nghiệm Người Dùng (Target UX: 90 Phút -> 90 Giây)
Module mới cung cấp 4 khối giao diện tự động hóa thông minh chuẩn **Warm-Minimalist**:
1. **Nút & Modal Cấu hình AccessTrade API**: Hiển thị trạng thái kết nối ngay trên Header, cấu hình an toàn Access Key (được mask bảo mật), kiểm tra và hiển thị danh sách các chiến dịch sàn TMĐT (`Shopee`, `Lazada`, `Tiki`, `TikTok Shop`) đã được duyệt.
2. **Cụm "Điền tự động bằng AI & Tạo link AccessTrade" (1-Click Magic Fill)**: Tích hợp ngay đầu Drawer Thêm/Sửa quà — dán 1 link hoặc gõ tên quà, AI tự bóc tách metadata, tạo affiliate link, mirror ảnh sang S3, viết mô tả ấm áp và tự chọn nhóm/tags cho toàn bộ 8 trường trong 1 thao tác.
3. **Modal "Quét Quà Trending AI & Nhập Hàng Loạt (Bulk URL)"**:
   - *Chế độ 1 (AI Seasonal Trend Radar)*: Quét 10–20 món quà thịnh hành theo Dịp lễ (`8/3`, `20/10`, `Valentine`, `Tết`, `Giáng Sinh`...) và Mùa (`Xuân`, `Hạ`, `Thu`, `Đông`).
   - *Chế độ 2 (Bulk URL Importer)*: Dán danh sách 10–50 link sản phẩm cùng lúc.
4. **Tab "Hàng đợi Duyệt nháp (Staging Queue)" & Bulk Approve**: Quản lý các món quà do AI quét hoặc nhập hàng loạt, cho phép xem trước, sửa nhanh và 1-click **"Duyệt & Xuất bản"** sang danh mục chính thức.

---

## 2. BẢNG DESIGN TOKENS & NGUYÊN TẮC THẨM MỸ (WARM EDITORIAL)

### 2.1 Bảng Màu Nhất Quán (Color Palette)

| Mã Token | Giá Trị Hex | Tên Màu / Mục Đích Sử Dụng |
|---|---|---|
| `--color-canvas` | `#FAF9F6` | Nền canvas toàn trang (Tone giấy thủ công ấm, chống mỏi mắt) |
| `--color-surface` | `#FFFFFF` | Nền các thẻ Card, Modal và Drawer |
| `--color-border-subtle` | `#EBE7DF` | Viền hairline mềm mỏng 1px |
| `--color-primary` | `#6C896F` | **Memoha Sage Green**: Nút chính, highlight active, trạng thái đã kết nối |
| `--color-primary-hover` | `#5B755E` | Trạng thái hover của nút Primary |
| `--color-accent-warm` | `#C25E3E` | **Terracotta Warm**: Nút trending, cảnh báo nhẹ, điểm nhấn cảm xúc |
| `--color-accent-amber` | `#D97706` | Trạng thái Staging Drafts / cảnh báo chưa kết nối AccessTrade |
| `--color-text-main` | `#1C1917` | Stone-900: Tiêu đề, chữ chính độ tương phản cao |
| `--color-text-muted` | `#78716C` | Stone-500: Nhãn phụ, placeholder, metadata |
| `--color-badge-like` | `#ECFDF5` / `#065F46` | Xanh ngọc: Tag sở thích thích hợp (`LIKE`) |
| `--color-badge-taboo` | `#FEF2F2` / `#991B1B` | Đỏ hồng: Tag kiêng kỵ / chống chỉ định (`TABOO`) |

### 2.2 Sàn Thương Mại Điện Tử & Nền Tảng Tiếp Thị

| Nền Tảng | Màu Thương Hiệu / Badge Class | Tỷ Lệ Hoa Hồng Tiêu Biểu | Trạng Thái Kết Nối |
|---|---|---|---|
| **Shopee** | `bg-[#EE4D2D]/10 text-[#EE4D2D] border-[#EE4D2D]/20` | ~ 2.5% – 8.0% | `APPROVED` (Đã duyệt) |
| **Lazada** | `bg-[#0F1568]/10 text-[#0F1568] border-[#0F1568]/20` | ~ 3.0% – 9.0% | `APPROVED` (Đã duyệt) |
| **Tiki** | `bg-[#1A94FF]/10 text-[#1A94FF] border-[#1A94FF]/20` | ~ 2.0% – 6.5% | `APPROVED` (Đã duyệt) |
| **TikTok Shop** | `bg-[#000000]/10 text-[#111827] border-[#000000]/20` | ~ 1.5% – 5.0% | `PENDING` hoặc `APPROVED` |

### 2.3 Quy Chuẩn Typography & Spacing
- **Font Serif**: Dành cho Heading chính (`font-serif font-bold tracking-tight text-stone-900`).
- **Font Sans (Inter / Plus Jakarta Sans)**: Dành cho toàn bộ form control, body text, nhãn và nút bấm.
- **Font Mono (JetBrains Mono / SF Mono)**: Dành cho URL, mã Access Key đã mask, mã SKU, metrics click và counter.
- **Chiều cao chuẩn của Control Bar**: Toàn bộ nút và ô input trên thanh công cụ đều đạt chuẩn `h-[42px]`, bo góc `12px` (`rounded-xl`).
- **Radius Chuẩn**:
  - Nút bấm & Input: `rounded-xl` (12px).
  - Thẻ card sản phẩm & Thẻ con: `rounded-2xl` (16px).
  - Drawer & Modal: `rounded-3xl` (24px).

---

## 3. BỐ CỤC TỔNG THỂ MÀN HÌNH QUẢN TRỊ `/catalog` (WIREFRAME SPEC)

```
+--------------------------------------------------------------------------------------------------------------------+
|  [Logo Memoha]  Khu Vườn Kỷ Niệm                                                                Admin: Hoàng Đỗ ▾  |
+--------------------------------------------------------------------------------------------------------------------+
|  QUẢN TRỊ NỘI DUNG                                                                                                 |
|  Danh Mục Quà Tặng                                                      [ ⚙️ AccessTrade: Đã kết nối (4 sàn) ● ]   |
|  Quản lý kho quà mẫu tiếp thị, tối ưu hóa gợi ý thông minh cho người thân.   [ 🏪 Quản lý nền tảng ] [ 👁️ Xem mẫu ↗ ]  |
|                                                                                                                    |
|  +--------------------+  +--------------------+  +--------------------+  +--------------------+                    |
|  | TỔNG SẢN PHẨM      |  | ĐANG HIỂN THỊ      |  | ĐANG ẨN            |  | HÀNG ĐỢI NHÁP AI   |                    |
|  | 28                 |  | 24                 |  | 4                  |  | 15                 |                    |
|  | Kho quà mẫu        |  | ● Sẵn sàng đề xuất |  | ○ Đang tạm ẩn      |  | ⚡ Chờ duyệt       |                    |
|  +--------------------+  +--------------------+  +--------------------+  +--------------------+                    |
|                                                                                                                    |
|  [ TAB: Danh mục chính thức (28) ]      [ TAB: Hàng đợi duyệt nháp (15) ★ MỚI ]                                   |
|  ----------------------------------------------------------------------------------------------------------------- |
|  [🔍 Tìm kiếm tên quà, thẻ tag, shop... (⌘K)] [Nền tảng: Tất cả ▾] [Nhóm: Tất cả ▾]                                |
|                                      [ 🔥 Quét Quà Trending AI & Nhập URL ]  [ + Thêm quà tặng ]  [ ⊞ Lưới | ☰ Bảng ]  |
|  ----------------------------------------------------------------------------------------------------------------- |
|                                                                                                                    |
|  (NỘI DUNG TAB 1: DANH MỤC CHÍNH THỨC / HOẶC NỘI DUNG TAB 2: HÀNG ĐỢI DUYỆT NHÁP VỚI BULK ACTIONS BAR)            |
|                                                                                                                    |
+--------------------------------------------------------------------------------------------------------------------+
```

---

## 4. ĐẶC TẢ CHI TIẾT 4 THÀNH PHẦN GIAO DIỆN (COMPONENT SPECS)

---

### THÀNH PHẦN 1: NÚT & MODAL CẤU HÌNH ACCESSTRADE API

#### 1.1 Vị Trí & Trạng Thái Nút Trực Quan Trên Header
Nút cấu hình AccessTrade nằm ở góc trên bên phải của Header trang `/catalog`, hiển thị trạng thái động (Dynamic Status Indicator):

```
+-------------------------------------------------------------------------------------+
| 1. TRẠNG THÁI CHƯA KẾT NỐI (Chưa cấu hình API Key)                                   |
|    [ 🔌 Kết nối AccessTrade API  (Chưa kích hoạt) ]                                  |
|    Style: border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100       |
|    Icon: PlugZap, chấm cam tĩnh w-2 h-2                                             |
+-------------------------------------------------------------------------------------+
| 2. TRẠNG THÁI ĐÃ KẾT NỐI THÀNH CÔNG (Healthy & Active)                              |
|    [ 🛡️ AccessTrade: Đã kết nối (4 sàn)  ● ]                                        |
|    Style: border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100|
|    Icon: ShieldCheck, chấm xanh ngọc w-2 h-2 kèm animate-pulse                      |
+-------------------------------------------------------------------------------------+
| 3. TRẠNG THÁI LỖI TOKEN / HẾT HẠN (Error / Unauthorized)                            |
|    [ ⚠️ AccessTrade: Cần kiểm tra lại  ! ]                                          |
|    Style: border border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100         |
|    Icon: AlertTriangle, chấm đỏ w-2 h-2                                             |
+-------------------------------------------------------------------------------------+
```

#### 1.2 Modal Cấu Hình AccessTrade (`AccessTradeConfigModal`)
- **Kích thước**: `max-w-xl` (576px), căn giữa màn hình (`fixed inset-0 z-50 flex items-center justify-center p-4`).
- **Nền mờ Backdrop**: `bg-black/40 backdrop-blur-sm transition-opacity`.
- **Khung Dialog**: `bg-white rounded-3xl p-6 sm:p-8 border border-stone-200 shadow-2xl relative`.

```
+-------------------------------------------------------------------------------------+
|  CẤU HÌNH KẾT NỐI ACCESSTRADE API                                              [ ✕ ]|
|  Tự động hóa tiếp thị liên kết và sinh link hoa hồng cho Memoha                     |
|  ---------------------------------------------------------------------------------  |
|                                                                                     |
|  1. ACCESS KEY (API TOKEN) *                                                        |
|  +-------------------------------------------------------------------------------+  |
|  | ••••••••••••••••••••••••••••••••8f3a                                [ 👁️ ]    |  |
|  +-------------------------------------------------------------------------------+  |
|  🔒 Đang bảo mật bởi Zero-Log Policy. Khóa thô không bao giờ hiển thị trên trình duyệt|
|                                                                                     |
|  2. PUBLISHER ID (MÃ ĐỐI TÁC TIẾP THỊ)                                              |
|  +-------------------------------------------------------------------------------+  |
|  | pub_memoha_official_vn                                                        |  |
|  +-------------------------------------------------------------------------------+  |
|  Dùng để đối soát doanh thu hoa hồng trên bảng điều khiển AccessTrade               |
|                                                                                     |
|  3. THÔNG SỐ CHIẾN DỊCH (UTM PARAMETERS)                                            |
|  +---------------------------------------+ +-------------------------------------+  |
|  | UTM Source: memoha_catalog            | | UTM Medium: crm_recommendation      |  |
|  +---------------------------------------+ +-------------------------------------+  |
|                                                                                     |
|  4. DANH SÁCH CHIẾN DỊCH SÀN TMĐT ĐÃ ĐỒNG BỘ:                                       |
|  +-------------------------------------------------------------------------------+  |
|  | [Shopee] Shopee Vietnam CPAS     ● Đã duyệt (APPROVED)       Hoa hồng: 3.5 - 7% |  |
|  | [Lazada] Lazada App/Web CPS      ● Đã duyệt (APPROVED)       Hoa hồng: 4.0 - 8% |  |
|  | [Tiki]   Tiki Official CPS       ● Đã duyệt (APPROVED)       Hoa hồng: 2.5 - 6% |  |
|  | [TikTok] TikTok Shop Affiliate   ○ Chưa kích hoạt            [ Kích hoạt ngay ↗ ]|
|  +-------------------------------------------------------------------------------+  |
|                                                                                     |
|  [ 🔄 Kiểm tra & Đồng bộ Chiến dịch ]                  [ Hủy ]  [ Lưu Cấu Hình ]    |
+-------------------------------------------------------------------------------------+
```

#### 1.3 Quy Tắc Xử Lý Dữ Liệu An Ninh (Security Conformance)
- **Zero-Log & Masking**: Khóa API nạp từ server chỉ được trả về dưới dạng `maskApiKey` (ví dụ: `********************8f3a`).
- **Trạng thái lưu trữ**: Khi Admin bấm *"Kiểm tra & Đồng bộ Chiến dịch"*, backend gọi sang `https://api.accesstrade.vn/v1/campaigns` qua cơ chế an toàn `safeFetch`, không in header vào log.
- **Validation Message**:
  - *Thành công*: Toast thông báo `🎉 Kết nối AccessTrade thành công! Đã đồng bộ 4 chiến dịch sàn TMĐT.`.
  - *Sai token (401/403)*: Thông báo lỗi inline màu đỏ ấm: `Access Key không hợp lệ hoặc đã hết hạn trên pub2.accesstrade.vn. Vui lòng kiểm tra lại.`.

---

### THÀNH PHẦN 2: CỤM "ĐIỀN TỰ ĐỘNG BẰNG AI & TẠO LINK ACCESSTRADE" TRONG DRAWER THÊM/SỬA QUÀ

#### 2.1 Vị Trí & Bố Cục Thẻ Magic Fill
Nằm tại **vị trí số 1 ngay đầu form** trong `GiftDrawer` (phía trên trường Tên quà tặng `title`), giúp Admin hoàn tất toàn bộ form chỉ với 1 click duy nhất:

```
+-------------------------------------------------------------------------------------+
| DRAWER: THÊM QUÀ TẶNG MỚI                                                      [ ✕ ]|
| ----------------------------------------------------------------------------------- |
|                                                                                     |
| +--- KHỐI TỰ ĐỘNG HÓA 1-CLICK (MAGIC FILL CARD) ----------------------------------+ |
| |  ✨ Điền Tự Động Bằng AI & Tạo Link Tiếp Thị AccessTrade                         | |
| |  Dán đường link sản phẩm từ Shopee, Lazada, Tiki hoặc TikTok Shop (hoặc chỉ gõ  | |
| |  tên món quà), AI sẽ tự động phân tích và điền toàn bộ 8 trường thông tin.       | |
| |                                                                                 | |
| |  +----------------------------------------------------+ +---------------------+ | |
| |  | 🔗 https://shopee.vn/bo-am-chen-bat-trang-men-hoa...| | ✨ Tự động điền    | | |
| |  +----------------------------------------------------+ +---------------------+ | |
| |  Hỗ trợ cả link rút gọn (s.shopee.vn, shorten.asia, vt.tiktok.com)              | |
| +---------------------------------------------------------------------------------+ |
|                                                                                     |
| 1. TÊN MÓN QUÀ (TITLE) *                                                            |
| [ Bộ ấm chén gốm Bát Tràng men hỏa biến cao cấp                                  ]  |
|                                                                                     |
| 2. SÀN TIẾP THỊ & CỬA HÀNG (PLATFORM & PROVIDER)                                    |
| [ SHOPEE ▾ ]                      [ Gốm Sứ Bát Tràng Official Mall              ]  |
|                                                                                     |
| 3. LINK TIẾP THỊ ACCESSTRADE (AFFILIATE URL) *                                      |
| [ https://shorten.asia/mEm0hA8f3a                                               ]  |
| 🔒 Link đã gắn Publisher ID pub_memoha và tracking utm_source=memoha_catalog        |
|                                                                                     |
| 4. LINK GỐC SẢN PHẨM (ORIGINAL URL)                                                 |
| [ https://shopee.vn/product/1234567/89101112                                    ]  |
|                                                                                     |
| 5. ẢNH ĐẠI DIỆN SẢN PHẨM (IMAGE URL)                                                |
| +---------------------+  [ 📷 Ảnh đã được tải & mirror sang S3 memoha-bucket ]     |
| | [Ảnh preview 80x80] |  URL: https://s3.ap-southeast-2.amazonaws.com/memoha/...    |
| +---------------------+  [ 🔄 Thay ảnh khác ]                                       |
|                                                                                     |
| 6. MÔ TẢ GỢI Ý QUÀ TẶNG CẢM XÚC (DESCRIPTION)                                       |
| [ Men gốm hỏa biến độc bản tạo cảm giác ấm cúng, sang trọng. Rất thích hợp để     ]  |
| [ thưởng trà đàm đạo cùng người lớn tuổi, cha mẹ hoặc tri ân thầy cô dịp lễ tết.   ]  |
|                                                                                     |
| 7. NHÓM NGƯỜI NHẬN PHÙ HỢP (CATALOG_GROUPS)                                         |
| [✓ Gia đình]  [✓ Người lớn tuổi]  [✓ Thầy cô / Mentor]  [ ] Bạn bè  [ ] Bản thân... |
|                                                                                     |
| 8. THẺ SỞ THÍCH & KIÊNG KỴ (TAGS LIKE & TABOO)                                      |
| Sở thích (LIKE): [ #trà_đạo ✕ ] [ #gốm_sứ ✕ ] [ #thư_giãn ✕ ] [ + Thêm ]          |
| Kiêng kỵ (TABOO): [ !dễ_vỡ ✕ ] [ !vận_chuyển_cẩn_thận ✕ ]      [ + Thêm ]          |
|                                                                                     |
| ----------------------------------------------------------------------------------- |
| [ Hủy bỏ ]                                              [ + Lưu Vào Danh Mục ]      |
+-------------------------------------------------------------------------------------+
```

#### 2.2 Luồng Tương Tác & Hoạt Họa 4 Bước (Motion & Micro-interactions)
Khi Admin dán URL và nhấn nút `"✨ Tự động điền"`:
1. **Bước 1 (Fetching Metadata - 0.5s)**: Nút chuyển sang Spinner xoay mượt mà, text `"1. Đang bóc tách metadata sản phẩm..."`.
2. **Bước 2 (Generating AccessTrade Link - 0.3s)**: Text đổi thành `"2. Đang tạo deep link AccessTrade..."`.
3. **Bước 3 (Mirroring Image to S3 - 0.7s)**: Text đổi thành `"3. Đang tải ảnh gốc lên S3 kho lưu trữ an toàn..."`.
4. **Bước 4 (AI Enrichment & Tagging - 0.8s)**: Text đổi thành `"4. AI đang viết mô tả & phân loại nhóm..."`.
5. **Hiệu ứng Glow Highlight**: Khi hoàn tất, một vệt sáng xanh ngọc (`ring-2 ring-emerald-400/40 bg-emerald-50/20`) lướt qua toàn bộ 8 ô input trong 600ms, sau đó trở lại bình thường.
6. **Kiểm duyệt trước khi lưu**: Admin hoàn toàn có thể chỉnh sửa lại bất kỳ trường nào theo ý muốn trước khi bấm `"Lưu vào Danh mục"`.

---

### THÀNH PHẦN 3: MODAL "QUÉT QUÀ TRENDING AI & NHẬP HÀNG LOẠT (BULK URL)"

#### 3.1 Nút Kích Hoạt Trên Toolbar
Nút nổi bật trên thanh công cụ chính của trang `/catalog`, ngay cạnh nút `+ Thêm quà tặng`:
- **Class Tailwind**: `h-[42px] px-4 rounded-xl font-medium text-sm flex items-center gap-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-sm hover:shadow transition-all duration-200 active:scale-[0.98]`.
- **Icon**: `Sparkles` hoặc `Flame`.
- **Text**: `"Quét Quà Trending AI & Nhập Hàng Loạt"`.

#### 3.2 Cấu Trúc Modal 2 Chế Độ (`AiTrendRadarModal`)
Modal rộng `max-w-3xl` (768px), bo góc mềm `rounded-3xl`, viền mỏng `#EBE7DF`, tích hợp 2 tabs:

```
+-------------------------------------------------------------------------------------+
|  QUÉT QUÀ TRENDING AI & NHẬP HÀNG LOẠT (BULK IMPORTER)                         [ ✕ ]|
|  Tự động hóa kho quà mẫu cho các dịp lễ lớn và theo mùa trong năm                   |
|  ---------------------------------------------------------------------------------  |
|  [ TAB 1: AI Quét Xu Hướng (Seasonal Trend Radar) ] [ TAB 2: Dán Danh Sách Link (Bulk) ]
|  ---------------------------------------------------------------------------------  |
|                                                                                     |
|  (NỘI DUNG TAB 1: AI QUÉT XU HƯỚNG THEO DỊP & MÙA)                                  |
|                                                                                     |
|  1. CHỌN DỊP LỄ KỶ NIỆM (OCCASION) *                                                |
|  [ 🌸 Quốc tế Phụ nữ 8/3 ▾ ]                                                        |
|  Gợi ý: 8/3, 20/10, Valentine 14/2, Tết Nguyên Đán, Giáng Sinh, Sinh nhật, Kỷ niệm...|
|                                                                                     |
|  2. CHỌN MÙA TRONG NĂM (SEASON)                                                     |
|  (●) 🌸 Mùa Xuân     ( ) ☀️ Mùa Hạ     ( ) 🍂 Mùa Thu     ( ) ❄️ Mùa Đông           |
|                                                                                     |
|  3. NHÓM NGƯỜI NHẬN TRỌNG TÂM (TARGET GROUPS)                                       |
|  [✓ Người thương]  [✓ Gia đình]  [✓ Đồng nghiệp]  [✓ Bạn thân]  [ ] Sếp / Cấp trên...|
|                                                                                     |
|  4. PHÂN KHÚC GIÁ GỢI Ý                                                             |
|  [ 300.000đ - 1.000.000đ (Phổ biến & Chu đáo) ▾ ]                                    |
|                                                                                     |
|  5. SỐ LƯỢNG QUÀ CẦN QUÉT VÀO HÀNG ĐỢI NHÁP:                                        |
|  [ 5 món ]   [ (●) 10 món (Khuyên dùng) ]   [ 15 món ]   [ 20 món ]                 |
|                                                                                     |
|  ---------------------------------------------------------------------------------  |
|  [ Hủy ]                              [ 🚀 Bắt Đầu Quét AI & Đưa Vào Hàng Đợi (10) ]|
+-------------------------------------------------------------------------------------+
```

```
+-------------------------------------------------------------------------------------+
|  (NỘI DUNG TAB 2: DÁN DANH SÁCH 10 - 50 LINK SẢN PHẨM HÀNG LOẠT)                   |
|                                                                                     |
|  DÁN DANH SÁCH ĐƯỜNG LINK (MỖI DÒNG 1 LINK SẢN PHẨM):                               |
|  +-------------------------------------------------------------------------------+  |
|  | https://shopee.vn/son-kem-li-black-rouge-air-fit-velvet-tint...                |  |
|  | https://www.lazada.vn/products/hop-qua-nen-thom-hoa-kho-tinh-dau...           |  |
|  | https://tiki.vn/may-rua-mat-song-am-chuyen-sau-foreo-luna-mini-3...             |  |
|  | https://vt.tiktok.com/ZS2xY812a/                                              |  |
|  | https://shopee.vn/vong-tay-bac-y-s925-dinh-da-pha-le-cao-cap...               |  |
|  | ...                                                                           |  |
|  +-------------------------------------------------------------------------------+  |
|  Số link hợp lệ phát hiện: 5 / 50 tối đa            [ 📋 Dán danh sách mẫu để thử ] |
|                                                                                     |
|  GÁN NHÃN MẶC ĐỊNH CHO CẢ ĐỢT NHẬP (TÙY CHỌN):                                      |
|  - Dịp lễ: [ Quốc tế Phụ nữ 8/3 ▾ ]     - Mùa: [ Mùa Xuân ▾ ]                       |
|                                                                                     |
|  ---------------------------------------------------------------------------------  |
|  [ Hủy ]                                        [ ⚡ Xử Lý & Chuyển Sang Hàng Đợi ] |
+-------------------------------------------------------------------------------------+
```

#### 3.3 Thanh Tiến Trình Xử Lý Lô Hàng Loạt (Batch Progress Indicator)
Khi bắt đầu import, modal chuyển sang chế độ tiến trình thời gian thực (Real-time Progress Tracker):
- Thanh tiến trình: `w-full h-2 bg-stone-100 rounded-full overflow-hidden`, thanh chạy màu emerald `bg-emerald-600 transition-all duration-300`.
- Text đếm: `Đang xử lý 8/10 sản phẩm (80%)...`.
- Danh sách kết quả cuộn mượt:
  - `✓ [Shopee] Son kem lì Black Rouge — Đã tạo link AccessTrade & Mirror S3`.
  - `✓ [Lazada] Hộp quà nến thơm hoa khô — Đã bóc tách & gắn tags LIKE`.
  - `⟳ [Tiki] Đang tải ảnh và phân loại nhóm...`.

---

### THÀNH PHẦN 4: TAB "HÀNG ĐỢI DUYỆT NHÁP (STAGING QUEUE)" & THAO TÁC DUYỆT HÀNG LOẠT (BULK APPROVE)

#### 4.1 Bộ Chuyển Tab Cao Cấp (Segmented Tab Bar)
Đặt ngay trên thanh công cụ lọc của trang `/catalog`, phân tách rõ giữa dữ liệu thật và dữ liệu nháp:

```html
<div class="inline-flex p-1 bg-stone-100/80 rounded-2xl border border-stone-200/80 mb-6">
  <!-- Tab 1: Danh mục chính thức -->
  <button class="px-5 py-2.5 rounded-xl text-sm font-semibold transition-all bg-white text-stone-900 shadow-sm">
    Danh Mục Chính Thức <span class="ml-2 px-2 py-0.5 rounded-full text-xs bg-stone-100 text-stone-600">28</span>
  </button>

  <!-- Tab 2: Hàng đợi duyệt nháp -->
  <button class="px-5 py-2.5 rounded-xl text-sm font-semibold transition-all text-stone-600 hover:text-stone-900 flex items-center gap-1.5">
    Hàng Đợi Duyệt Nháp
    <span class="px-2 py-0.5 rounded-full text-xs bg-amber-500 text-white font-mono animate-pulse">15</span>
  </button>
</div>
```

#### 4.2 Thanh Công Cụ Thao Tác Hàng Loạt (Floating Bulk Action Bar)
Khi Admin chọn $\ge 1$ item trong hàng đợi nháp, thanh hành động nổi xuất hiện trượt từ dưới lên (`translate-y-0 opacity-100 shadow-2xl`):

```
+-------------------------------------------------------------------------------------+
| [✓] Đã chọn 8 / 15 món quà nháp                                                     |
|                                                                                     |
| [ Gán nhanh nhóm người nhận ▾ ]   [ 🗑️ Xóa bỏ 8 nháp ]    [ ✅ DUYỆT & XUẤT BẢN (8) ]|
+-------------------------------------------------------------------------------------+
```

#### 4.3 Thẻ Quà Nháp (Staging Gift Card Specification)
Mỗi thẻ quà trong hàng đợi nháp có bố cục trực quan, làm nổi bật thông tin tự động hóa:

```
+-------------------------------------------------------------------------------------+
| [✓]  [ẢNH 100x100]  Son kem lì Black Rouge Air Fit Velvet Tint A12                  |
|      (S3 Mirror ✓)  Thương hiệu: Black Rouge Vietnam Mall                           |
|                     [Shopee] [Link AccessTrade: OK] [Dịp: 8/3] [Mùa: Xuân]          |
|                     -------------------------------------------------------------   |
|                     Mô tả AI: Sắc đỏ nâu gạch tôn da, thời thượng. Lựa chọn quà tặng|
|                     tinh tế, lãng mạn cho người thương hoặc bạn thân dịp lễ.        |
|                     -------------------------------------------------------------   |
|                     Nhóm: [Người thương] [Bạn thân] [Đồng nghiệp nữ]                |
|                     Tags: (LIKE: #son_môi, #trang_điểm) (TABOO: !dị_ứng_son)        |
|                                                                                     |
|                     [ ✏️ Sửa nhanh ]  [ 🗑️ Bỏ qua ]      [ ⚡ DUYỆT 1-CHẠM (APPROVE) ]|
+-------------------------------------------------------------------------------------+
```

#### 4.4 Quy Trình Duyệt & Chuyển Đổi Trạng Thái (Approve & Publish Flow)
1. **Duyệt Đơn Lẻ (Single Approve)**: Admin bấm `"⚡ Duyệt 1-chạm"`, item lập tức có hiệu ứng tích xanh, trượt mờ dần ra khỏi hàng đợi nháp và chuyển thẳng vào bảng chính `dbo.CatalogGifts`.
2. **Duyệt Hàng Loạt (Bulk Approve)**:
   - Admin tick `"Chọn tất cả"` -> bấm `"Duyệt & Xuất bản (15)"`.
   - Hiển thị hộp thoại xác nhận nhanh: *"Bạn có chắc chắn muốn xuất bản 15 món quà này vào Danh mục chính thức? Toàn bộ link AccessTrade và ảnh S3 đã được kiểm tra an toàn."*.
   - Sau khi xác nhận: Toàn bộ 15 item được di chuyển sang danh mục chính thức chỉ trong 1 request (`POST /api/admin/catalog-drafts/bulk-approve`), badge đếm trên tab tự động cập nhật ngay lập tức mà không cần reload trang.

---

## 5. MA TRẬN TRẠNG THÁI GIAO DIỆN TOÀN DIỆN (FULL STATE MATRIX)

| Thành Phần | Trạng Thái Default | Trạng Thái Loading | Trạng Thái Empty | Trạng Thái Error | Trạng Thái Success |
|---|---|---|---|---|---|
| **Nút Header AccessTrade** | Viền xám, badge đã kết nối hoặc chưa | Icon xoay `Loader2` khi đang check health | Chưa có config -> Badge vàng `"Kết nối ngay"` | Viền đỏ, icon cảnh báo `AlertTriangle` | Viền xanh, pulsing dot, hiển thị số sàn đã kết nối |
| **Modal Config AccessTrade** | Hiển thị thông tin đã mask, danh sách sàn | Nút chuyển spinner `"Đang kiểm tra API..."` | Danh sách sàn trống -> Thông báo chưa nạp | Báo lỗi API 401 hoặc rớt mạng bên dưới input | Toast xanh `"Đã lưu cấu hình & đồng bộ thành công"` |
| **Magic Fill Trong Drawer** | Ô nhập URL trống, nút `"Tự động điền"` sẵn sàng | Thanh tiến trình 4 bước, khóa tạm form để tránh conflict | URL trống khi bấm -> Báo lỗi inline `"Vui lòng nhập link"` | Link chết / Sàn không hỗ trợ -> Thông báo chi tiết | Viền highlight xanh ngọc lướt qua 8 trường vừa điền |
| **Modal AI Trend Radar** | Danh sách dịp lễ & mùa được chọn sẵn mặc định | Thanh tiến trình quét % và danh sách log item | Quét không ra kết quả -> Gợi ý nới lỏng ngân sách | Quá tải / Timeout -> Cho phép bấm `"Thử lại"` | Danh sách thẻ nháp sẵn sàng kèm nút `"Xem hàng đợi"` |
| **Tab Hàng Đợi Duyệt Nháp** | Lưới thẻ nháp kèm checkbox và tag màu | Skeleton thẻ nháp shimmer nhẹ nhàng | Trống nháp -> Illustration hộp quà rỗng + nút Quét ngay | Lỗi duyệt -> Rollback checkbox và báo lỗi cụ thể | Item trượt biến mất mượt mà, toast báo số lượng đã duyệt |

---

## 6. QUY TẮC HIỂN THỊ RESPONSIVE (DESKTOP, TABLET, MOBILE)

### 6.1 Desktop (Màn Hình Lớn $\ge 1280\text{px}$)
- Bố cục container `max-w-7xl` (1280px), padding lề `px-8 py-8`.
- Lưới sản phẩm chính & Lưới hàng đợi nháp: **3 cột cân đối** (`grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6`).
- Floating Bulk Action Bar nổi cố định ở mép dưới màn hình, rộng 640px căn giữa, bo tròn `rounded-2xl`, hiệu ứng kính mờ `backdrop-blur-md bg-stone-900/90 text-white`.

### 6.2 Tablet (Màn Hình Vừa $768\text{px} - 1024\text{px}$)
- Bố cục 2 cột (`grid-cols-2 gap-4`).
- Header chuyển các nút phụ (`Quản lý nền tảng`, `Xem mẫu`) vào dropdown menu gom gọn nếu bề rộng không đủ.
- Drawer mở chiếm `520px` từ mép phải.

### 6.3 Mobile (Màn Hình Nhỏ $< 640\text{px}$)
- Toàn bộ chuyển về **1 cột duy nhất** (`grid-cols-1 gap-4`).
- Drawer và Modal chuyển thành **Bottom Sheet** trượt từ đáy màn hình lên (`fixed inset-x-0 bottom-0 rounded-t-3xl max-h-[90vh] overflow-y-auto`).
- Touch target của mọi nút bấm và checkbox đảm bảo $\ge 44\text{px}$ để thao tác ngón tay thoải mái, không bấm nhầm.
- Nút Magic Fill và ô dán link tự động co giãn 100% bề rộng (Stacked layout).

---

## 7. MÃ NGUỒN MẪU COMPONENT CHUẨN FRONTEND DEV (REACT + TAILWIND CSS)

### 7.1 Cụm Magic Fill Component Mẫu (`MagicFillCard.tsx`)

```tsx
import React, { useState } from "react";
import { Sparkles, Link2, Loader2, CheckCircle2, AlertCircle } from "lucide-react";

interface MagicFillResult {
  title: string;
  platform: string;
  provider: string;
  affiliateUrl: string;
  originalUrl: string;
  imageUrl: string;
  description: string;
  groups: string[];
  tags: { type: "LIKE" | "TABOO"; text: string }[];
}

export function MagicFillCard({ onFilled }: { onFilled: (data: MagicFillResult) => void }) {
  const [urlInput, setUrlInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [stepText, setStepText] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleMagicFill() {
    if (!urlInput.trim()) {
      setError("Vui lòng dán đường link sản phẩm hoặc nhập tên món quà.");
      return;
    }
    setError(null);
    setLoading(true);

    try {
      setStepText("1. Đang bóc tách thông tin sản phẩm...");
      await new Promise(r => setTimeout(r, 600));

      setStepText("2. Đang tạo deep link AccessTrade...");
      await new Promise(r => setTimeout(r, 500));

      setStepText("3. Đang tải ảnh gốc lên S3 kho lưu trữ...");
      await new Promise(r => setTimeout(r, 600));

      setStepText("4. AI đang viết mô tả & gắn tags...");
      
      const res = await fetch("/api/admin/catalog-ai/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urlOrTitle: urlInput.trim() }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || "Không thể tự động bóc tách link này.");
      }

      const data: MagicFillResult = await res.json();
      onFilled(data);
      setUrlInput("");
    } catch (err: any) {
      setError(err.message || "Đã xảy ra lỗi trong quá trình tự động điền.");
    } finally {
      setLoading(false);
      setStepText("");
    }
  }

  return (
    <div className="bg-gradient-to-br from-stone-50 via-emerald-50/20 to-amber-50/20 border border-emerald-200/80 rounded-2xl p-4.5 mb-6 shadow-sm">
      <div className="flex items-center gap-2 mb-1.5">
        <span className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800">
          <Sparkles size={16} className="animate-spin-slow text-[#6C896F]" />
        </span>
        <h4 className="text-sm font-bold text-stone-900 tracking-tight">
          Điền Tự Động Bằng AI & Tạo Link Tiếp Thị (1-Click Magic Fill)
        </h4>
      </div>
      <p className="text-xs text-stone-600 mb-3 leading-relaxed">
        Dán link từ Shopee, Lazada, Tiki, TikTok Shop hoặc gõ tên quà. AI sẽ tự động điền đủ 8 trường thông tin trong 1 chạm.
      </p>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-stone-400">
            <Link2 size={16} />
          </div>
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            disabled={loading}
            placeholder="Dán link sản phẩm (hỗ trợ cả link rút gọn: s.shopee.vn, vt.tiktok.com...)"
            className="w-full h-[42px] pl-9 pr-3 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#6C896F]/30 focus:border-[#6C896F] text-stone-800 shadow-sm transition-all"
          />
        </div>
        <button
          type="button"
          onClick={handleMagicFill}
          disabled={loading}
          className="h-[42px] px-5 bg-[#6C896F] hover:bg-[#5B755E] text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all active:scale-[0.98] disabled:opacity-70 shrink-0"
        >
          {loading ? (
            <>
              <Loader2 size={15} className="animate-spin" />
              <span>{stepText || "Đang xử lý..."}</span>
            </>
          ) : (
            <>
              <Sparkles size={15} />
              <span>Tự động điền</span>
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="mt-2.5 flex items-center gap-1.5 text-xs text-rose-700 bg-rose-50 border border-rose-200/80 rounded-lg p-2">
          <AlertCircle size={14} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
```

### 7.2 Thanh Duyệt Hàng Loạt Mẫu (`BulkActionBar.tsx`)

```tsx
import React from "react";
import { CheckCheck, Trash2, Tag, Loader2 } from "lucide-react";

interface BulkActionBarProps {
  selectedCount: number;
  totalCount: number;
  loading: boolean;
  onApproveAll: () => void;
  onDeleteSelected: () => void;
  onClearSelection: () => void;
}

export function BulkActionBar({
  selectedCount,
  totalCount,
  loading,
  onApproveAll,
  onDeleteSelected,
  onClearSelection,
}: BulkActionBarProps) {
  if (selectedCount === 0) return null;

  return (
    <div className="fixed bottom-6 inset-x-0 z-40 flex justify-center px-4 animate-in fade-in slide-in-from-bottom-4 duration-200 pointer-events-none">
      <div className="bg-stone-900/95 backdrop-blur-md text-white rounded-2xl px-5 py-3 border border-stone-800 shadow-2xl flex flex-wrap items-center justify-between gap-4 max-w-2xl w-full pointer-events-auto">
        <div className="flex items-center gap-3">
          <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs font-medium">
            Đã chọn <strong className="font-bold text-white text-sm">{selectedCount}</strong> / {totalCount} món quà nháp
          </span>
          <button
            type="button"
            onClick={onClearSelection}
            className="text-stone-400 hover:text-stone-200 text-xs underline ml-1"
          >
            Bỏ chọn
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onDeleteSelected}
            disabled={loading}
            className="px-3 py-1.5 rounded-xl text-xs font-medium bg-stone-800 hover:bg-rose-950 hover:text-rose-300 text-stone-300 border border-stone-700 transition-all flex items-center gap-1.5"
          >
            <Trash2 size={13} />
            <span>Xóa bỏ</span>
          </button>

          <button
            type="button"
            onClick={onApproveAll}
            disabled={loading}
            className="px-4 py-1.5 rounded-xl text-xs font-bold bg-[#6C896F] hover:bg-[#5B755E] text-white shadow-md transition-all flex items-center gap-1.5 active:scale-95 disabled:opacity-60"
          >
            {loading ? <Loader2 size={14} className="animate-spin" /> : <CheckCheck size={15} />}
            <span>Duyệt & Xuất bản ({selectedCount})</span>
          </button>
        </div>
      </div>
    </div>
  );
}
```

---

## 8. TIÊU CHÍ NGHIỆM THU ĐẦU RA UI/UX (DEFINITION OF DONE & QA CHECKLIST)

- [x] **AC-01 (AccessTrade Connection Status)**: Trên header `/catalog`, hiển thị đúng 3 trạng thái của AccessTrade (Chưa kết nối, Đã kết nối có badge số sàn, Lỗi token). Bấm vào mở `AccessTradeConfigModal`.
- [x] **AC-02 (Token Masking & Zero-Log UI)**: Không bao giờ hiển thị Access Key thô, chỉ hiển thị dạng `****...xxxx`. Cho phép nạp key mới và bấm nút *"Kiểm tra & Đồng bộ Chiến dịch"*.
- [x] **AC-03 (Magic Fill 1-Click)**: Trong `GiftDrawer`, cụm Magic Fill nhận diện đúng URL của 4 sàn TMĐT (`Shopee`, `Lazada`, `Tiki`, `TikTok Shop`) và các link rút gọn, tự động điền đầy đủ 8 trường thông tin và highlight trực quan.
- [x] **AC-04 (S3 Image Mirroring Indication)**: Ảnh sản phẩm được bóc tách và hiển thị huy hiệu *"Đã mirror sang S3"*, có nút thay ảnh nếu muốn.
- [x] **AC-05 (AI Trend Radar Modal)**: Modal cho phép chọn Dịp lễ, Mùa, Nhóm người nhận và số lượng (5–20 món) hoặc dán 10–50 links hàng loạt. Có thanh tiến trình batch rõ ràng.
- [x] **AC-06 (Staging Queue Tab)**: Chuyển đổi mượt mà giữa Tab *Danh mục chính thức* và Tab *Hàng đợi duyệt nháp*. Hiển thị badge số lượng nháp đang chờ duyệt.
- [x] **AC-07 (Bulk Selection & Floating Bar)**: Khi tick chọn $\ge 1$ thẻ nháp, Floating Bar xuất hiện ở mép dưới cho phép *"Duyệt & Xuất bản"* hoặc *"Xóa bỏ nháp"* hàng loạt.
- [x] **AC-08 (Single 1-Click Approve)**: Từng thẻ nháp có nút *"⚡ Duyệt 1-chạm"*, khi bấm thẻ lập tức trượt mờ và chuyển sang danh mục chính thức.
- [x] **AC-09 (Responsive Fidelity)**: Đảm bảo hiển thị hoàn hảo trên Desktop (1280px+), Tablet (768px) và Mobile (< 640px bottom sheet).
- [x] **AC-10 (Design Consistency)**: 100% tuân thủ bảng màu Warm Editorial (`#FAF9F6`, `#6C896F`, `#C25E3E`, `#EBE7DF`), chiều cao nút chuẩn `h-[42px]`, bo góc `12px - 24px`.
