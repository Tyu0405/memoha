# ĐẶC TẢ THIẾT KẾ UI/UX: REFACTOR TRANG QUẢN TRỊ DANH MỤC QUÀ TẶNG (ADMIN CATALOG GIFTS)

- **Mã công việc (Linear Task)**: [NHA-22](https://linear.app/hoangdn/issue/NHA-22/gift-admin-ui-refactor-trang-danh-muc-qua-tang)
- **Tài liệu tham chiếu**: `docs/specs/SPEC-GIFT-LIFECYCLE.md`, `docs/design/DESIGN-GIFT-LIFECYCLE.md`
- **Phân quyền truy cập (RBAC)**: Chỉ dành riêng cho vai trò quản trị viên nội dung (`app_role === 'CATALOG_ADMIN'`)
- **Quy chuẩn thiết kế**: Emil Kowalski UI Polish (`emil-design-eng`), Apple Human Interface Guidelines (`apple-design`), W3C WCAG 2.1 AA

---

## 1. TỔNG QUAN & BỐI CẢNH REFACTOR (PROBLEM & OBJECTIVE)

### 1.1 Hiện Trạng Cũ (As-is)
Theo ảnh chụp hiện trạng đính kèm (`image.png`), trang Quản trị Danh mục quà tặng (`/admin/gifts`) bộc lộ các hạn chế trải nghiệm nghiêm trọng:
1. **Form nhập liệu choán toàn bộ màn hình**: Khối form thô kệch nằm cố định ngay trên thân trang, chiếm trọn tầm nhìn và đẩy danh sách sản phẩm xuống tít bên dưới.
2. **Nhập liệu thủ công kém linh hoạt**:
   - Thẻ sở thích và thẻ cần tránh phải gõ thủ công phân tách bằng dấu phẩy (`trà xanh, cắm trại`), dễ sai sót chính tả, không có phản hồi trực quan dạng chip tag.
   - Nhóm phù hợp hiển thị dạng khung checkbox viền thô có thanh cuộn nhỏ bên trong.
3. **Danh sách sản phẩm thiếu thấu đáo**:
   - Mỗi sản phẩm hiển thị dạng một card chữ thô rất to ("Đã nhập thủ công"), không có ảnh thumbnail thu nhỏ, không có bố cục bảng (Data Table) để quản lý hàng loạt.
   - Nút "Ẩn sản phẩm" chiếm trọn một thanh ngang dài, dễ bấm nhầm và không có trạng thái chuyển đổi trực quan (Switch toggle).
   - Thiếu hoàn toàn công cụ tìm kiếm, lọc theo Nền tảng (Shopee/Tiki/Lazada) và thống kê hiệu quả (Lượt xem, Lượt click).

### 1.2 Mục Tiêu Thiết Kế Mới (To-be)
1. **Header & Thống kê Tinh Gọn**: Eyebrow `QUẢN TRỊ NỘI DUNG`, tiêu đề `Danh mục quà tặng` trang nhã, bổ sung hàng chỉ số thống kê nhanh (Tổng sản phẩm, Đang hiển thị, Đang ẩn, Tổng xem/click).
2. **Thanh Công Cụ (Toolbar) Đầy Đủ**: Ô tìm kiếm live search đa năng, dropdown lọc nền tảng, dropdown lọc trạng thái hiển thị, và nút CTA chính `+ Thêm sản phẩm` ở góc phải.
3. **Bảng Dữ Liệu Chuyên Nghiệp (Data Table Desktop & Responsive Card Mobile)**:
   - Thumbnail vuông bo tròn bo viền an toàn (`56×56px`).
   - Tên sản phẩm, link tiếp thị mở tab mới an toàn (`rel="noopener noreferrer"`).
   - Badge nền tảng đặc trưng theo màu thương hiệu (Shopee cam, Tiki xanh, Lazada tím).
   - Thống kê lượt xem và lượt click formatted rõ nét.
   - Switch toggle Ẩn/Hiện trực tiếp trên từng dòng với Optimistic UI và Dialog xác nhận an toàn.
   - Nút hành động nhanh: Sửa (Pencil) và Xóa an toàn.
4. **Side Drawer Trượt Phải (Slide-over Form)**:
   - Chuyển toàn bộ form thêm mới / chỉnh sửa sang Side Drawer trượt phải phủ mờ nền (`backdrop-blur-sm`).
   - Bố cục 2 cột gọn gàng cho các trường ngắn (Tên, Nền tảng).
   - Bộ chọn Multi-select chip cho "Nhóm phù hợp" (chọn nhiều nhóm linh hoạt).
   - Input Tags nhập bằng phím `Enter` hoặc dấu phẩy `,` cho Thẻ sở thích (Like tags) và Thẻ cần tránh (Taboo tags).
   - Sticky Footer cố định với 2 nút `Hủy` và `Lưu sản phẩm`.
5. **Bảo Mật Tuyệt Đối & RBAC**:
   - Kiểm tra vai trò `CATALOG_ADMIN` nghiêm ngặt phía server.
   - Ảnh thumbnail chỉ nhận URL HTTPS an toàn hoặc placeholder nội bộ; **TUYỆT ĐỐI KHÔNG** fetch URL tùy ý từ server để triệt tiêu nguy cơ lỗ hổng SSRF.

---

## 2. BỐ CỤC TRANG QUẢN TRỊ CHÍNH (ADMIN CATALOG DASHBOARD)

### 2.1 Wireframe Bố Cục Desktop (1185px+)

```
+----------------------------------------------------------------------------------------------------------------------+
| [Logo] Memoha                                                                                  [👁️ Privacy Shield]  |
|----------------------------------------------------------------------------------------------------------------------|
| [Sidebar]          QUẢN TRỊ NỘI DUNG                                                                                 |
| 🎁 Danh mục quà     Danh mục quà tặng                                                                                |
|                    Quản lý kho quà mẫu tiếp thị và đề xuất cho người thương. Không có trường giá hay tự tạo affiliate.|
|                                                                                                                      |
|                    [ Tổng sản phẩm: 28 ]  [ Đang hiển thị: 24 ]  [ Đang ẩn: 4 ]  [ Lượt xem: 3.4k ]  [ Click: 412 ]   |
|                                                                                                                      |
|                    +-----------------------------------------------------------------------------------------------+ |
|                    | [🔍 Tìm kiếm tên quà, thẻ tag, shop...]  [Nền tảng: Tất cả ▾] [Trạng thái: Tất cả ▾]   [+ Thêm quà] | |
|                    +-----------------------------------------------------------------------------------------------+ |
|                                                                                                                      |
|                    +-----------------------------------------------------------------------------------------------+ |
|                    | SẢN PHẨM               | NỀN TẢNG  | NHÓM PHÙ HỢP     | HIỆU QUẢ        | TRẠNG THÁI | THAO TÁC | |
|                    |------------------------+-----------+------------------+-----------------+------------+----------| |
|                    | [Img] Hộp trà an giấc  | [Shopee]  | [Gia đình] [Mẹ]  | 👁️ 1.2k  🖱️ 185 | (•) Hiện   | [✎] [🗑️] | |
|                    |       🔗 shopee.vn/... | (Cam)     |                  | CTR: 15.4%      |            |          | |
|                    |------------------------+-----------+------------------+-----------------+------------+----------| |
|                    | [Img] Ví da nam thủ công| [Lazada]  | [Người thương]   | 👁️ 840   🖱️ 92  | (•) Hiện   | [✎] [🗑️] | |
|                    |       🔗 lazada.vn/... | (Tím)     | [Ba]             | CTR: 10.9%      |            |          | |
|                    |------------------------+-----------+------------------+-----------------+------------+----------| |
|                    | [Img] Dầu cá Omega-3   | [Tiki]    | [Gia đình] [Ba]  | 👁️ 420   🖱️ 38  | ( ) Ẩn     | [✎] [🗑️] | |
|                    |       🔗 tiki.vn/...   | (Xanh)    |                  | CTR: 9.0%       |            |          | |
|                    +-----------------------------------------------------------------------------------------------+ |
|                    Hiển thị 1–10 trên 28 sản phẩm                       [← Trước]  [1]  [2]  [3]  [Sau →]                |
+----------------------------------------------------------------------------------------------------------------------+
```

---

## 3. FORM THÊM / SỬA SẢN PHẨM: SIDE-OVER DRAWER CHI TIẾT

Toàn bộ form nhập liệu cũ được đưa vào **Right Slide-over Drawer** với chiều rộng cố định `560px` trên Desktop và `100%` trên Mobile.

### 3.1 Wireframe Drawer Chi Tiết

```
+-------------------------------------------------------------------------+
| [✕ Đóng]  Thêm sản phẩm danh mục mới                                    |
|           Nhập liên kết tiếp thị đã tạo sẵn để phục vụ đề xuất thông minh|
|-------------------------------------------------------------------------|
| (Vùng nội dung cuộn mượt mà - Custom Scrollbar)                          |
|                                                                         |
| TÊN SẢN PHẨM *                         NỀN TẢNG *                       |
| [ Hộp trà thảo mộc an giấc          ]  [ Shopee Mall                  ▾]|
|                                                                         |
| LIÊN KẾT TIẾP THỊ (AFFILIATE URL) *                                     |
| [ https://shopee.vn/universal-link-affiliate-id...                 [🔗] ]|
| ℹ️ Bắt buộc bắt đầu bằng https://. Link này sẽ được mở khi user click mua.|
|                                                                         |
| LIÊN KẾT GỐC SẢN PHẨM (TÙY CHỌN)                                        |
| [ https://shopee.vn/hop-tra-thao-moc-an-giac-chinh-hang...             ]|
|                                                                         |
| ẢNH SẢN PHẨM (HTTPS URL)               XEM TRƯỚC HÌNH ẢNH                |
| +------------------------------------+ +------------------------------+ |
| | [ https://cf.shopee.vn/file/...  ] | | [  Hình ảnh sản phẩm vuông   ] | |
| | ℹ️ Nhập URL ảnh an toàn.          | | [  80×80px, bo góc 12px      ] | |
| +------------------------------------+ +------------------------------+ |
|                                                                         |
| NHÓM PHÙ HỢP (Chọn một hoặc nhiều nhóm)                                  |
| [✓ Gia đình]    [✓ Người thương]    [+ Bạn thân]    [+ Bạn bè]          |
|                                                                         |
| THẺ SỞ THÍCH (LIKE TAGS - Gõ từ khóa và bấm Enter)                      |
| +---------------------------------------------------------------------+ |
| | [trà thảo mộc ×]  [an giấc ×]  [chăm sóc sức khỏe ×]                | |
| | Nhập thêm thẻ sở thích...                                           | |
| +---------------------------------------------------------------------+ |
|                                                                         |
| THẺ CẦN TRÁNH / KIÊNG KỴ (TABOO TAGS - Gõ từ khóa và bấm Enter)         |
| +---------------------------------------------------------------------+ |
| | [⊘ hương liệu nhân tạo ×]  [⊘ chất bảo quản ×]                       | |
| | Nhập thêm thẻ kiêng kỵ...                                           | |
| +---------------------------------------------------------------------+ |
|                                                                         |
| MÔ TẢ NGẮN GỌN VỀ SẢN PHẨM                                              |
| +---------------------------------------------------------------------+ |
| | Trà thảo mộc gồm hoa cúc, tim sen và táo đỏ, giúp thư thái và ngủ ngon.|
| | Phù hợp làm quà tặng sức khỏe cho Ba Mẹ hoặc người lớn tuổi.        | |
| +---------------------------------------------------------------------+ |
| (142/500 ký tự)                                                         |
|                                                                         |
| TRẠNG THÁI HIỂN THỊ                                                     |
| [•] Cho phép hiển thị ngay trong danh mục đề xuất quà tặng               |
|-------------------------------------------------------------------------|
| (Sticky Footer - Cố định ở đáy Drawer)                                  |
| [ Hủy bỏ (Esc) ]                                   [ Lưu sản phẩm (Enter)]|
+-------------------------------------------------------------------------+
```

---

## 4. QUY CHUẨN COMPONENT & TƯƠNG TÁC CHI TIẾT

### 4.1 Input Tags Nhập Bằng Phím Enter / Dấu Phẩy (TagInput Component)
- **Hành vi người dùng**:
  - Người dùng gõ text vào ô nhập (ví dụ: `trà xanh`).
  - Nhấn phím `Enter` hoặc gõ dấu phẩy `,`: Hệ thống lập tức trim khoảng trắng, kiểm tra trùng lặp và chuyển text thành một **Chip Tag** độc lập.
  - Mỗi Chip Tag có nút icon `×` nhỏ để xóa nhanh khi click.
  - Khi ô nhập rỗng, người dùng nhấn phím `Backspace` sẽ tự động xóa chip tag cuối cùng.
- **Phân định thị giác**:
  - **Thẻ sở thích (Like Tags)**: Bo tròn `rounded-full px-3 py-1 text-xs`, nền xanh mầm cây dịu nhẹ (`bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300`).
  - **Thẻ cần tránh (Taboo Tags)**: Nền hổ phách/đất nung cảnh báo (`bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300`), có tiền tố biểu tượng gạch chéo `⊘`.

### 4.2 Multi-select Chip Cho "Nhóm Phù Hợp"
- Thay thế hoàn toàn cụm checkbox thô cũ bằng dãy nút Chip có thể bật/tắt (Toggle Chips):
  - Trạng thái chưa chọn: Viền nét đứt nhẹ, chữ xám mờ, icon `+` (ví dụ: `[+ Bạn bè]`).
  - Trạng thái đã chọn: Nền màu thương hiệu `primary`, chữ trắng nổi bật, icon đổi thành dấu tích `✓`, scale nhẹ 1.02.
  - Phím điều khiển: Phím `Tab` di chuyển giữa các chip, phím `Space` bật/tắt lựa chọn.

### 4.3 Công Tắc Ẩn/Hiện Từng Dòng (Per-row Visibility Toggle)
- **Trực quan**: Component `Switch` chuẩn phong cách iOS/Apple, bo tròn mềm mại.
  - Bật (`visible = true`): Thanh gạt màu xanh mầm cây `bg-emerald-600`, nhãn `Đang hiển thị`.
  - Tắt (`visible = false`): Thanh gạt màu xám trầm `bg-stone-300`, nhãn `Đang ẩn`.
- **Cơ chế Optimistic Update**:
  - Khi người dùng gạt switch, UI lập tức chuyển đổi trạng thái màu sắc và nhãn (phản hồi trong 0ms).
  - Hệ thống gửi request API nền `PATCH /api/admin/gifts/:id/visibility`.
  - Nếu API thành công: Hiển thị Warm Toast nhẹ ở góc dưới bên phải (*"Đã ẩn sản phẩm thành công"*).
  - Nếu API thất bại (lỗi mạng hoặc 500): Tự động gạt switch trở lại trạng thái cũ (Rollback) và hiển thị Toast lỗi màu đỏ (*"Không thể cập nhật trạng thái, vui lòng thử lại"*).
- **Hộp thoại xác nhận an toàn (Safety Dialog)**:
  - Nếu sản phẩm đang có $ge 50$ lượt click trong 30 ngày qua hoặc đang là sản phẩm đề xuất nổi bật: Khi gạt tắt, hệ thống mở một Confirm Dialog nhỏ để tránh thao tác nhầm:
    *"Sản phẩm '{Tên}' đang có lượng click cao ({count} lượt). Bạn có chắc chắn muốn ẩn khỏi danh mục gợi ý?"*
    [ Hủy giữ nguyên ]  [ Xác nhận ẩn ]

### 4.4 Thẻ Nền Tảng (Platform Badges)
Định nghĩa bảng màu nhận diện cho từng nền tảng thương mại điện tử:
- **SHOPEE**: `bg-[#EE4D2D]/10 text-[#EE4D2D] border-[#EE4D2D]/20 font-medium px-2.5 py-0.5 rounded-full text-xs`
- **TIKI**: `bg-[#1A94FF]/10 text-[#1A94FF] border-[#1A94FF]/20 font-medium px-2.5 py-0.5 rounded-full text-xs`
- **LAZADA**: `bg-[#0F146D]/10 text-[#0F146D] border-[#0F146D]/20 dark:bg-purple-950/40 dark:text-purple-300 font-medium px-2.5 py-0.5 rounded-full text-xs`
- **KHÁC**: `bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800 dark:text-stone-300 font-medium px-2.5 py-0.5 rounded-full text-xs`

### 4.5 Xử Lý Hình Ảnh An Toàn (Zero SSRF Risk)
- Client chỉ nhận chuỗi URL và render trực tiếp qua thẻ HTML chuẩn:
  ```html
  <img 
    src={imageUrl || '/placeholder-gift.svg'} 
    alt={productTitle} 
    loading="lazy" 
    referrerPolicy="no-referrer"
    className="w-14 h-14 rounded-xl object-cover border border-stone-200/60 bg-stone-100"
    onError={(e) => { e.currentTarget.src = '/placeholder-gift.svg'; }}
  />
  ```
- **Quy tắc bảo mật**: Server Memoha **tuyệt đối không thực hiện tải ảnh trung gian hoặc crawler metadata từ URL do admin nhập**, loại trừ 100% rủi ro tấn công Server-Side Request Forgery (SSRF).

---

### 4.6 Phân Trang Danh Mục Quản Trị (Admin Catalog Pagination - 10 Món/Trang)

Nhất quán với trải nghiệm phân trang danh sách ý tưởng phía người dùng (`NHA-12`), bảng quản trị danh mục quà tặng áp dụng cơ chế phân trang 10 sản phẩm/trang nhằm tối ưu tốc độ tải trang, giảm tải DOM và duy trì sự mạch lạc khi kho quà tăng trưởng:

```
+----------------------------------------------------------------------------------------------------------------------+
| Hiển thị 1–10 trên 28 sản phẩm tiếp thị                         [← Trước]  [ 1 ]  [ 2 ]  [ 3 ]  [Sau →]              |
+----------------------------------------------------------------------------------------------------------------------+
```

#### Quy tắc thiết kế & Cơ chế điều khiển phân trang:
1. **Kích thước trang cố định (`pageSize = 10`)**:
   - Mỗi trang hiển thị đúng 10 dòng sản phẩm tiếp thị.
   - Dòng counter thông tin bên trái: `Hiển thị {start}–{end} trên tổng số {total} sản phẩm tiếp thị` (ví dụ: `Hiển thị 1–10 trên 28 sản phẩm tiếp thị`, hoặc `Hiển thị 11–20 trên 28...`).
2. **Bộ điều khiển trang (Pagination Controls)**:
   - Cụm điều hướng bên phải gồm: Nút `← Trước` (`Previous`), các nút số trang `[ 1 ] [ 2 ] ... [ N ]`, và nút `Sau →` (`Next`).
   - **Trạng thái Trang đầu (First-page state)**: Khi đang ở trang 1, nút `← Trước` tự động vô hiệu hóa (`disabled`, `aria-disabled="true"`, độ mờ 50%, con trỏ `cursor-not-allowed`).
   - **Trạng thái Trang cuối (Last-page state)**: Khi đang ở trang cuối cùng, nút `Sau →` tự động vô hiệu hóa tương tự.
   - **Chuyển trang trực tiếp**: Nhấp vào số trang bất kỳ để chuyển đến trang tương ứng. Trang hiện tại được làm nổi bật với nền màu `primary`, chữ trắng tương phản cao và gắn cờ `aria-current="page"`.
3. **Bảo toàn trạng thái Tìm kiếm & Lọc (Search & Filters Persistence)**:
   - Toàn bộ trạng thái phân trang, tìm kiếm và bộ lọc được đồng bộ hai chiều lên URL Query Parameters:  
     `/admin/gifts?page=2&search={query}&platform={platform}&visibility={status}`
   - **Tự động Reset về Trang 1**:
     - Khi admin thay đổi từ khóa trong ô tìm kiếm (`search`), hệ thống tự động reset về trang 1 (`page=1`).
     - Khi admin thay đổi dropdown Nền tảng (`platform`) hoặc dropdown Trạng thái (`visibility`), hệ thống tự động reset về trang 1 (`page=1`).
   - **Bảo toàn bộ lọc khi chuyển trang**:
     - Khi bấm sang trang 2, 3... hoặc bấm nút `Sau →`, toàn bộ từ khóa tìm kiếm và các giá trị bộ lọc nền tảng/trạng thái đang chọn được giữ nguyên vẹn 100%.
     - Hỗ trợ F5 (Reload) hoặc sao chép/chia sẻ URL mà không làm mất trang và bộ lọc đang xem.
4. **Trạng thái Trống khi Tìm kiếm / Lọc (Empty Search State)**:
   - Khi kết quả lọc trả về 0 sản phẩm (`totalItems === 0`):
     - Ẩn hoàn toàn thanh điều khiển phân trang.
     - Hiển thị khối Empty State nhẹ nhàng kèm icon Kính lúp ấm áp: *"Không tìm thấy sản phẩm tiếp thị nào phù hợp với bộ lọc."* cùng nút CTA `Xóa bộ lọc` để nhanh chóng khôi phục danh sách đầy đủ.
5. **Khả năng tiếp cận (A11y) & Đáp ứng Mobile 375px**:
   - **A11y (WCAG 2.1 AA)**:
     - Toàn bộ thanh phân trang được đặt trong thẻ ngữ nghĩa `<nav aria-label="Điều hướng phân trang danh mục quà tặng admin">`.
     - Mỗi nút số trang có nhãn `aria-label="Đến trang {N}"`. Hỗ trợ phím `Tab` di chuyển tuần tự và phím `Enter` / `Space` kích hoạt.
   - **Mobile 375px (Responsive)**:
     - Trên màn hình nhỏ di động ($le 375	ext{px}$), cụm phân trang tự động co lại thành dạng compact tối giản:  
       `[ ← Trước ] Trang {current} / {total} [ Sau → ]`
     - Kích thước vùng bấm (touch target) của nút `← Trước` và `Sau →` đảm bảo tối thiểu $44 	imes 44	ext{px}$, chống chạm nhầm.

---

## 5. CÁC TRẠNG THÁI GIAO DIỆN (UI STATES & EDGE CASES)

1. **Trạng thái Đang tải (Loading Skeleton)**:
   - Hiển thị 5 dòng table skeleton với hiệu ứng sóng sáng lướt qua (`animate-pulse`), thumbnail xám bo tròn và các thanh text giả lập chiều dài ngẫu nhiên.
2. **Trạng thái Trống (Empty State)**:
   - Khi danh mục chưa có sản phẩm nào: Hiển thị hình minh họa Hộp quà rỗng ấm áp, dòng thông điệp *"Chưa có sản phẩm tiếp thị nào trong danh mục"* và nút CTA nổi bật `+ Thêm sản phẩm đầu tiên`.
   - Khi tìm kiếm / lọc không có kết quả: Hiển thị icon Kính lúp nhẹ nhàng kèm thông điệp *"Không tìm thấy sản phẩm nào khớp với '{query}'. Hãy thử đổi từ khóa hoặc bộ lọc."* và nút `Xóa bộ lọc`.
3. **Trạng thái Lỗi (Error State)**:
   - Banner cảnh báo màu đỏ đất nung: *"Không thể tải danh mục quà tặng do sự cố kết nối máy chủ"* kèm nút bấm `Thử lại`.
4. **Trạng thái Thành công (Success State)**:
   - Toast ấm áp thời lượng 3000ms: *"Đã lưu sản phẩm thành công"*, tự động đóng Drawer và chèn sản phẩm mới lên đầu danh sách mà không cần reload trang.

---

## 6. KHẢ NĂNG TIẾP CẬN (A11Y) & ĐÁP ỨNG TRÊN MOBILE 375PX

### 6.1 Khả Năng Tiếp Cận (Accessibility - WCAG 2.1 AA)
- **Keyboard Traversal**:
  - Phím `Tab` di chuyển mạch lạc qua Toolbar -> Các dòng Table -> Nút Switch toggle -> Nút Sửa/Xóa.
  - Phím `N` (khi không focus vào input): Phím tắt mở nhanh Drawer Thêm sản phẩm.
  - Phím `Escape`: Đóng Drawer ngay lập tức; nếu form đang có dữ liệu nhập dở, hiển thị prompt xác nhận trước khi hủy.
- **Screen Reader (ARIA)**:
  - Table có đầy đủ các thẻ `<caption>`, `<th> scope="col"`, `<td>`.
  - Switch toggle có thuộc tính `role="switch"`, `aria-checked="true|false"`, `aria-label="Chuyển đổi trạng thái hiển thị của {Tên sản phẩm}"`.
  - Drawer sử dụng `role="dialog"`, `aria-modal="true"`, `aria-labelledby="drawer-title"`.

### 6.2 Đáp Ứng Trên Mobile Nhỏ 375px (iPhone SE Viewport)
- **Chuyển đổi Table sang Card List**:
  - Khi màn hình $< 768	ext{px}$, bố cục dạng Table tự động chuyển đổi sang dạng danh sách các thẻ bo góc (`rounded-2xl border p-4 bg-white`).
  - Hàng đầu của Card: Thumbnail bên trái, Tên sản phẩm và Nền tảng ở giữa, Switch toggle nằm gọn ở góc trên bên phải.
  - Hàng thứ hai: Lượt xem, Lượt click và CTR dạng badge nhỏ gọn.
  - Hàng chân Card: Các nút thao tác `Sửa` và `Xóa` với touch target đạt chuẩn $ge 44 	imes 44	ext{px}$.
- **Drawer trên Mobile**: Chiếm toàn màn hình `w-full h-full`, sticky header và footer giúp người dùng dễ dàng thao tác bằng một tay.

---

## 7. BÀN GIAO KỸ THUẬT & PHỐI HỢP LIÊN VAI TRÒ (HAND-OFF)

- **Frontend Developer**:
  - Triển khai component `CatalogGiftsTable` và `CatalogGiftDrawer` theo đúng thiết kế tokens Memoha.
  - Sử dụng component `TagInput` có sẵn hoặc tạo mới với phím `Enter`.
  - Tích hợp Optimistic UI cho nút Switch toggle.
- **Backend / SA**:
  - Bảo toàn API quản trị `/api/admin/gifts` có kiểm tra quyền `requireAdmin` (`app_role === 'CATALOG_ADMIN'`).
  - Bổ sung endpoint `PATCH /api/admin/gifts/:id/visibility` nhận payload `{ isVisible: boolean }`.
- **QA Engineer**:
  - Kiểm thử ma trận: RBAC (chặn user thường truy cập), validation URL HTTPS, thêm/xóa tag bằng phím Enter/Backspace, rollback khi toggle lỗi, hiển thị 375px không tràn ngang.
