# BẢN THIẾT KẾ CHI TIẾT GIAO DIỆN & TRẢI NGHIỆM NGƯỜI DÙNG: QUẢN LÝ QUÀ TẶNG & VÒNG ĐỜI TRAO GỬI (GIFT LIFECYCLE REDESIGN)
## Mã tài liệu: `DESIGN-GIFT-LIFECYCLE.md` | Sprint Task: `GIFT-01-UX`
**Dự án**: Memoha — Khu vườn ký ức & nhắc nhở ngày đặc biệt cho người bạn thương  
**Tác giả**: UI/UX Designer Agent (Memoha Team)  
**Tài liệu tham chiếu chuẩn**:
- Định hướng Nghiệp vụ PO (BRD 02/11/2026): Quà tặng là thực thể độc lập; đa người nhận, đa sự kiện; vòng đời và phản ứng theo từng lần tặng; không tự động chuyển trạng thái khi sự kiện kết thúc.
- Đặc tả yêu cầu kỹ thuật & nghiệp vụ BA: [SPEC-GIFT-LIFECYCLE.md](file:///D:/Project_hoangdn/memoha/docs/specs/SPEC-GIFT-LIFECYCLE.md) (21 Acceptance Criteria, 7 User Stories)
- Kế hoạch nhiệm vụ Sprint: [tasks/TASK-GIFT-LIFECYCLE.md](file:///D:/Project_hoangdn/memoha/tasks/TASK-GIFT-LIFECYCLE.md)
- Kế thừa thiết kế: `docs/design/DESIGN-EVENTS-GIFTS.md` (EVT-05), `DESIGN-EVENTS-UX-TYPES.md` (EVT-06), `DESIGN-EVENTS-FOLLOWUP.md` (EVT-07-UX)
- Quy chuẩn thiết kế: Emil Kowalski UI Polish (`emil-design-eng`), Apple Human Interface Guidelines (`apple-design`), W3C WCAG 2.1 AA

---

## 1. TỔNG QUAN & TẦM NHÌN TRẢI NGHIỆM (EMOTIONAL GIFTING VISION)

### 1.1 Triết Lý Tái Thiết Kế: "Quà Tặng Là Tâm Ý Trao Gửi, Không Phải Một Dòng To-do"
Trong quan hệ tình cảm đời thực, việc tặng quà chứa đựng cả một hành trình chu đáo: từ việc lắng nghe sở thích ngẫu nhiên của người thân, ghi chú kích thước áo hay gu đồ uống, tìm kiếm món quà phù hợp, lên kế hoạch chuẩn bị và quan sát nụ cười khi họ nhận được món quà.  
Sprint `GIFT-01` chuyển đổi module Quà Tặng từ mô hình cứng nhắc "1 quà chỉ gắn vào 1 sự kiện và 1 người" thành mô hình linh hoạt, chân thực và đầy tinh tế:
1. **Quà là Thực thể Độc lập (Independent Gift Entity)**: Người dùng có thể ghi nhanh một ý tưởng quà hoặc lưu đường link sản phẩm vào **Wishlist** của một người thân bất kỳ lúc nào mà không bắt buộc phải có sự kiện sắp diễn ra.
2. **Quan hệ Đa Chiều (1 Quà - Nhiều Người Nhận & Nhiều Sự Kiện)**: Một món quà (như giỏ quà Tết, vé xem kịch, hoặc album gia đình) có thể tặng chung cho nhiều người thân và gắn vào nhiều cột mốc kỷ niệm liên quan.
3. **Phân Lập Trạng Thái & Ghi Nhận Phản Ứng Từng Người (Delivery Lifecycle & Reactions)**: Mỗi người nhận có một tiến trình nhận quà riêng biệt (`IDEA` → `PREPARING` → `GIFTED`). Khi trao tặng, người dùng có thể lưu lại cảm xúc thực tế (Rất thích / Bình thường / Không dùng đến) và ngày trao quà thực tế.
4. **Đồng Hành Tinh Tế, Không Tự Động Hóa Giả Tạo (Empathetic Soft Prompt)**: Khi một sự kiện qua đi mà quà chưa kịp trao, hệ thống **tuyệt đối KHÔNG tự động chuyển thành Đã tặng**. Thay vào đó, một lời hỏi thăm lịch thiệp (Soft Prompt) mở ra 3 lựa chọn: xác nhận đã tặng, báo quà đến trễ (nhắc lại sau 2 ngày), hoặc gỡ liên kết sự kiện.
5. **Trợ Lý Thông Minh (Informed Gifting)**: Bảng thông số (Panel size áo, hãng giày, đồ uống, điều kiêng kỵ) hiển thị trực diện ngay khi chọn quà; hệ thống tự động cảnh báo nếu người dùng định tặng lại món quà hoặc nhóm quà đã từng trao trong quá khứ.

---

## 2. KHUNG GIẢ ĐỊNH ĐỀ XUẤT AN TOÀN (SAFETY BASELINE CHO 3 CÂU HỎI CHỜ PO)

Để tiến trình thiết kế UI/UX và kiến trúc không bị đình trệ, nhóm thiết kế xây dựng khung **Giả Định Đề Xuất An Toàn** cho 3 vấn đề BA đã ghi nhận trong `PO Decision Log`. 
> [!IMPORTANT]
> **Tuyên bố Ranh giới Thiết kế**: Các nội dung dưới đây là **giả định đề xuất mang tính kỹ thuật an toàn** từ UI/UX & BA nhằm bảo toàn dữ liệu người dùng và trải nghiệm nhất quán; **hoàn toàn không được gán là quyết định chính thức của PO** cho đến khi có văn bản xác nhận từ PO.

```
+-------------------------------------------------------------------------------------------------------+
| GIẢ ĐỊNH 1: XỬ LÝ XÓA QUÀ GỐC ĐÃ CÓ LỊCH SỬ GIFTED                                                   |
| - Hành vi đề xuất: Áp dụng cơ chế Soft-delete / Archive (Lưu trữ lịch sử).                           |
| - Giao diện: Khi bấm Xóa một món quà đã có ít nhất 1 người nhận ở trạng thái GIFTED:                |
|   Hệ thống hiển thị thông báo: "Món quà này đã được trao tặng trong quá khứ. Memoha sẽ chuyển vào    |
|   Lưu trữ để giữ trọn vẹn nhật ký tặng quà và dữ liệu cảnh báo trùng lặp."                            |
| - Cơ sở an toàn: Giữ vững lịch sử kỷ niệm, không làm đứt gãy tính năng Cảnh báo trùng quà (US-05).   |
+-------------------------------------------------------------------------------------------------------+
| GIẢ ĐỊNH 2: CƠ CHẾ LƯU THÔNG SỐ CÁ NHÂN (SIZE, THƯƠNG HIỆU, ĐỒ UỐNG)                                 |
| - Hành vi đề xuất: Sử dụng các Tag thông số có tiền tố chuẩn hóa (`SIZE:`, `DRINK:`, `BRAND:`)        |
|   kết hợp các thuộc tính mở rộng (Extended Attributes).                                              |
| - Giao diện: Người dùng có thể thêm nhanh thẻ thông số ngay trên Panel hoặc trong hồ sơ Người Thương  |
|   (ví dụ: `Size áo: M`, `Giày: 38`, `Đồ uống: Matcha Latte`, `Thương hiệu: Uniqlo`).                 |
| - Cơ sở an toàn: Không làm phình to bảng Relatives cố định, thích ứng linh hoạt với mọi loại thông số.|
+-------------------------------------------------------------------------------------------------------+
| GIẢ ĐỊNH 3: PHẠM VI HIỂN THỊ SOFT PROMPT NHẮC NHỞ SAU SỰ KIỆN                                         |
| - Hành vi đề xuất: Chỉ hiển thị Soft Prompt tại chỗ bên trong ứng dụng:                              |
|   1. Khối thông báo thanh lịch đầu trang Quà Tặng (`/gifts`).                                         |
|   2. Khối ghi chú nhắc nhở trên thẻ sự kiện tương ứng tại trang Sự kiện (`/events`).                 |
| - Ranh giới an toàn: TUYỆT ĐỐI CHƯA gửi email hay push notification tự động để tránh gây phiền hà.   |
+-------------------------------------------------------------------------------------------------------+
```

---

## 3. DESIGN TOKENS, BẢNG MÀU NGỮ NGHĨA & PHẢN HỒI VẬT LÝ (MEMOHA GIFT TOKENS)

Kế thừa bảng màu thiên nhiên ấm áp của Memoha và các nguyên tắc chuyển động tinh tế của Emil Kowalski:

### 3.1 Bảng Màu Ngữ Nghĩa Vòng Đời Quà Tặng (Gift Semantic Color Tokens)

| Token Name | Hex / OKLCH | Ứng dụng ngữ nghĩa trong Module Quà Tặng |
|---|---|---|
| `gift-canvas` | `#FAF8F5` (`oklch(98.2% 0.006 75)`) | Nền không gian trang Quà Tặng |
| `gift-surface` | `#FFFFFF` (`oklch(100% 0 0)`) | Nền thẻ quà tặng trong Kanban, nền dialog/panel |
| `gift-surface-muted` | `#F5F2EB` (`oklch(96.0% 0.012 75)`) | Nền cột trạng thái, nền khối thông số người nhận |
| `status-idea-bg` | `#F1EFEA` (`oklch(95% 0.008 70)`) | Nền cột / badge trạng thái **Ý tưởng (IDEA)** |
| `status-idea-fg` | `#5C6460` (`oklch(52% 0.012 160)`) | Chữ trạng thái Ý tưởng (trầm tĩnh, trung tính) |
| `status-prep-bg` | `#FEF3C7` (`oklch(94% 0.08 85)`) | Nền cột / badge **Đang chuẩn bị / Đã đặt hàng (PREPARING)** |
| `status-prep-fg` | `#92400E` (`oklch(48% 0.12 65)`) | Chữ trạng thái Đang chuẩn bị (Hổ phách ấm áp) |
| `status-gifted-bg` | `#E8EFEA` (`oklch(94.5% 0.022 145)`) | Nền cột / badge **Đã trao tặng (GIFTED)** |
| `status-gifted-fg` | `#2D5A38` (`oklch(42% 0.08 145)`) | Chữ trạng thái Đã trao tặng (Sage Green tự hào) |
| `reaction-loved` | `#E11D48` (`oklch(58% 0.22 15)`) | Màu biểu tượng phản ứng **Rất thích (LOVED)** |
| `reaction-neutral` | `#D97706` (`oklch(66% 0.16 65)`) | Màu biểu tượng phản ứng **Bình thường (NEUTRAL)** |
| `reaction-unused` | `#64748B` (`oklch(55% 0.03 240)`) | Màu biểu tượng phản ứng **Không dùng đến (UNUSED)** |
| `warning-amber-bg` | `#FFFBEB` (`oklch(98% 0.03 85)`) | Nền Banner cảnh báo quà tặng trùng lặp |
| `warning-amber-border`| `#FDE68A` (`oklch(91% 0.08 85)`) | Viền Banner cảnh báo quà tặng trùng lặp |
| `warning-amber-fg` | `#B45309` (`oklch(52% 0.14 65)`) | Chữ/Icon cảnh báo quà tặng trùng lặp |
| `taboo-terracotta` | `#A3523B` (`oklch(52% 0.12 35)`) | Màu thẻ tag điều kiêng kỵ (Taboos) |

### 3.2 Quy Chuẩn Chuyển Động & Hiệu Ứng (Micro-interactions & Physics)
- **Nút bấm phản hồi xúc giác (`:active`)**: Áp dụng `transform: scale(0.97)` cho toàn bộ các nút hành động (Thêm quà, Đánh dấu đã tặng, Gỡ quà) trong `120ms cubic-bezier(0.23, 1, 0.32, 1)`.
- **Kéo thả / Chuyển cột Kanban**: Khi di chuyển thẻ quà giữa các cột `IDEA` → `PREPARING` → `GIFTED`, thẻ phóng to nhẹ `scale(1.02)`, đổ bóng `shadow-md` và chuyển đổi mượt trong `180ms ease-out`.
- **Hiệu ứng Mừng Hoàn Thành Trao Quà (Warm Confetti Particles)**: Khi bấm "Lưu phản ứng" để chuyển sang `GIFTED`, một luồng hạt giấy hoa màu pastel nhẹ nhàng (Sage green, Amber, Rose) bung nhẹ trong `1.2s`, mang lại niềm hân hoan trọn vẹn cho người dùng. Tự động tắt nếu bật `prefers-reduced-motion`.
- **Panel Thông Số Trượt Mượt (Preference Drawer Transition)**: Panel xuất hiện với hiệu ứng trượt êm ái `translateX(0)` kết hợp `backdrop-blur-sm`, không giật khung hình.

---

## 4. BẢNG SO SÁNH TRƯỚC & SAU CẢI TIẾN (BEFORE / AFTER MATRIX)

| Yếu tố chức năng | Thiết kế cũ (EVT-05) | Thiết kế mới (GIFT-01-UX) | Giá trị trải nghiệm (Why) |
|---|---|---|---|
| **Mô hình Quà tặng** | Quà phụ thuộc vào 1 sự kiện và 1 người thân duy nhất | Quà là thực thể độc lập (`Gift Item`), có thể gắn vào 0, 1 hoặc nhiều người nhận; 0, 1 hoặc nhiều sự kiện | Tự do lưu ý tưởng quà bất kỳ lúc nào, mua quà chung cho nhiều người thân |
| **Quản lý Wishlist** | Danh sách bảng hoặc card phẳng đơn giản | Bố cục Kanban 3 cột trực quan (`IDEA`, `PREPARING`, `GIFTED`) lọc theo từng người thân | Giúp theo dõi từng giai đoạn chuẩn bị quà như một kế hoạch chu đáo |
| **Bảng thông số người nhận** | Không có; người dùng phải mở tab Người Thương để xem lại size/gu | `RecipientPreferencePanel` hiển thị ngay cạnh form chọn quà (size, brand, drink, taboo) | Ra quyết định chọn quà chuẩn xác ngay tức thì, không bị sai kích thước |
| **Trạng thái khi tặng quà chung** | Đổi trạng thái quà là đổi tất cả người nhận | Độc lập tuyệt đối theo từng `Gift Delivery`: Ba đã nhận (`GIFTED`), Mẹ đang chờ (`PREPARING`) | Phản ánh đúng thực tế chuẩn bị quà trong gia đình hoặc bạn bè |
| **Ghi nhận phản ứng** | Không có; chỉ có nút tick đã tặng | Popup ghi nhận ngày tặng thực tế và 3 mức phản ứng (`LOVED`, `NEUTRAL`, `UNUSED`) kèm ghi chú | Giữ kỷ niệm cảm xúc, giúp rút kinh nghiệm cho các dịp tặng quà năm sau |
| **Cảnh báo trùng quà** | Không có; người dùng dễ mua trùng món quà năm ngoái | Banner cảnh báo thông minh: phát hiện trùng tên/từ khóa hoặc cùng danh mục với lịch sử `GIFTED` | Tránh tình huống khó xử hoặc nhàm chán khi tặng quà lặp lại |
| **Xử lý sau sự kiện** | Quà bị treo hoặc dễ bị tự động chuyển sang đã tặng | Soft Prompt 3 lựa chọn lịch sự: Đã tặng / Quà đến trễ (nhắc lại 2 ngày) / Gỡ sự kiện | Tôn trọng sự thật, không tạo dữ liệu ảo khi quà chưa thực sự đến tay |

---

## 5. KIẾN TRÚC TRẢI NGHIỆM & ĐẶC TẢ CHI TIẾT GIAO DIỆN (WIREFRAME SPEC)

### 5.1 Kiến Trúc Trang Quà Tặng Tổng Thể `/gifts` (Desktop & Mobile)

```
+---------------------------------------------------------------------------------------------------------+
| [Memoha Logo]                                                                         (O) Privacy Shield|
|---------------------------------------------------------------------------------------------------------|
| (Sidebar)         MÓN QUÀ THƯƠNG GỬI                                                                    |
| - Góc Bình Yên    Quà Tặng                                                      [+ Thêm ý tưởng quà]    |
| - Người Thương    Chăm chút từng món quà, gửi trọn tâm ý đến người bạn thương.                          |
| - Sự kiện/dịp lễ                                                                                        |
| - Quà Tặng        [ Lọc theo người thân:  (Tất cả)  (Ba)  *(Mẹ Lan)*  (Bé An)  (Bạn Lan) ]              |
| - Ký Ức                                                                                                 |
| - Cài đặt         [!] 🔔 Sự kiện 'Sinh nhật Mẹ' đã qua. Bạn đã trao món quà 'Khăn lụa tơ tằm' chưa?     |
|                       [ Đã tặng quà ]    [ Chưa tặng / Đến trễ ]    [ Hủy / Gỡ gắn ] (Soft Prompt)     |
|                                                                                                         |
|                   +------------------------+ +------------------------+ +-----------------------------+ |
|                   | Ý TƯỞNG (3)            | | ĐANG CHUẨN BỊ (2)      | | ĐÃ TRAO TẶNG (4)            | |
|                   |------------------------| |------------------------| |-----------------------------| |
|                   | [Thẻ quà: Nồi chiên]   | | [Thẻ quà: Áo len cổ lọ]| | [Thẻ quà: Trà sen Tây Hồ]   | |
|                   | Người: Mẹ Lan          | | Người: Mẹ Lan          | | Người: Mẹ Lan (8/3/2026)    | |
|                   | Sự kiện: (Chưa gắn)    | | Sự kiện: Vu Lan        | | Phản ứng: [❤️ Rất thích]    | |
|                   | [Chuyển Chuẩn bị ->]   | | [Đánh dấu Đã tặng]     | | Note: Mẹ khen trà rất thơm  | |
|                   +------------------------+ +------------------------+ +-----------------------------+ |
+---------------------------------------------------------------------------------------------------------+
```

#### Các thành phần chính trên trang:
1. **Thanh Bộ Lọc Người Thân (Recipient Filter Bar)**:
   - Dạng thanh cuộn ngang các chip bo tròn (`rounded-full px-4 py-2 text-sm`).
   - Tùy chọn đầu tiên: `Tất cả người thân` (`ALL`).
   - Các tùy chọn tiếp theo: Từng người thân trong danh bạ kèm avatar nhỏ và số lượng quà đang có trong Wishlist.
   - Khi chọn một người (ví dụ: `Mẹ Lan`), toàn bộ 3 cột bên dưới tự động lọc theo Wishlist của riêng người đó.
2. **Khu vực Soft Prompt Sau Sự Kiện (Sự kiện đã qua mà quà chưa tặng)**:
   - Nằm nổi bật ở đầu trang, chỉ xuất hiện khi có sự kiện gắn quà đã kết thúc (`occurrenceDate < now`) mà quà vẫn ở `IDEA` hoặc `PREPARING` và chưa bị snooze.
3. **Bố Cục 3 Cột Kanban Trạng Thái Quà Tặng (Desktop)**:
   - Cột 1: **Ý tưởng (`IDEA`)** — Nơi lưu giữ nhanh các gợi ý, link sản phẩm, quà dự định.
   - Cột 2: **Đang chuẩn bị / Đã đặt hàng (`PREPARING`)** — Quà đã chốt mua, đang giao hoặc đang gói.
   - Cột 3: **Đã trao tặng (`GIFTED`)** — Lịch sử quà đã tặng thành công kèm ngày tháng và huy hiệu phản ứng cảm xúc.
4. **Bố Cục Mobile 375px (Responsive View)**:
   - Thay vì 3 cột ép chật chội, Mobile sử dụng **Segmented Control Tabs** ở đầu màn hình:  
     `[ Ý tưởng (3) ] | [ Đang chuẩn bị (2) ] | [ Đã tặng (4) ]`.
   - Người dùng lướt vuốt (Swipe) mượt mà hoặc bấm tab để chuyển đổi trạng thái xem mà không bị tràn ngang màn hình.

---

### 5.2 Form Thêm Ý Tưởng Quà & Tích Hợp Link Sản Phẩm, Ghi Chú Text (Drawer / Modal Form)

```
+-------------------------------------------------------------------------+
| <- Quay lại                                                             |
| Thêm quà tặng mới                                                       |
|                                                                         |
| Tên món quà *                                                           |
| [ Áo len cashmere màu be                                              ] |
|                                                                         |
| Đường dẫn sản phẩm (Link mua quà - không bắt buộc)                      |
| [ https://shopee.vn/ao-len-cashmere-cao-cap...                   [🔗] ] |
| ℹ️ Nhập đường dẫn hợp lệ (http:// hoặc https://) để bấm xem nhanh shop   |
|                                                                         |
| Ghi chú chi tiết (notes - không bắt buộc)                               |
| +---------------------------------------------------------------------+ |
| | Form rộng vừa phải, mẹ thích màu be nhạt hoặc kem sữa.              | |
| | Shop ở Q.1, có thể đặt hỏa tốc trước 2 ngày. Size áo M chuẩn.       | |
| +---------------------------------------------------------------------+ |
| (Bộ đếm: 124/1000 ký tự)                                                |
|                                                                         |
| Người nhận quà * (Có thể chọn nhiều người)                              |
| +---------------------------------------------------------------------+ |
| | [Mẹ Lan x]  [Chị Mai x]  | Tìm và chọn người thân...                | |
| +---------------------------------------------------------------------+ |
|                                                                         |
| Gắn vào sự kiện (không bắt buộc - có thể chọn nhiều dịp)                |
| [x] Sinh nhật Mẹ (15/11/2026)      [x] Ngày Nhà giáo (20/11/2026)       |
|                                                                         |
| [!] ⚠️ CẢNH BÁO TRÙNG LẶP QUÀ TẶNG:                                     |
|     Bạn đã từng tặng 'Áo len dệt kim' cho Mẹ Lan vào dịp Mùa đông 2025. |
|     [Vẫn giữ lựa chọn này]      [Đổi ý tưởng khác]                      |
|                                                                         |
| [!] ℹ️ BẢNG THÔNG SỐ CỦA MẸ LAN:                                        |
|     • Size áo: M (Form rộng)    • Màu ưa thích: Be, Trầm, Tím pastel   |
|     • Kiêng kỵ: Dị ứng len xơ thô                                       |
|                                                                         |
| Trạng thái ban đầu                                                      |
| (•) Ý tưởng (Wishlist)         ( ) Đang chuẩn bị / Đã đặt hàng           |
|                                                                         |
| [ Lưu vào Wishlist ]                                                    |
+-------------------------------------------------------------------------+
```

#### Đặc tả chi tiết 2 trường dữ liệu PO bổ sung:
1. **Trường Đường dẫn sản phẩm (`direct_product_url`)**:
   - **Mục đích**: Lưu trữ liên kết mua sắm trực tiếp (Shopee, Tiki, Lazada, website cửa hàng).
   - **Nhập liệu & Trải nghiệm**: Input dạng `type="url"`, placeholder `https://shopee.vn/... hoặc link website mua hàng`.
   - **Validation quy chuẩn**:
     - Cho phép để trống (nếu người dùng chỉ lưu tên quà hoặc đồ tự làm).
     - Nếu có nhập, bắt buộc bắt đầu bằng giao thức hợp lệ (`http://` hoặc `https://`), độ dài tối đa 2048 ký tự.
     - Báo lỗi tức thì khi blur/submit nếu sai cú pháp: *"Vui lòng nhập đường dẫn URL hợp lệ (bắt đầu bằng http:// hoặc https://)"*.
   - **Hành vi hiển thị trên Thẻ quà (Card) & Chi tiết (Detail)**:
     - Trên thẻ quà (`/gifts/library` và `/gifts/board`), nếu quà có `direct_product_url`:
       - Hiển thị badge / nút icon nhỏ gọn: `[ 🔗 Mở link ↗ ]` nằm cạnh tên nơi bán hoặc góc trên thẻ.
       - Khi click vào nút link: Mở trang mua hàng trong tab mới (`target="_blank" rel="noopener noreferrer`), đồng thời ngăn chặn sự kiện click thẻ (`e.stopPropagation()`) để không làm kích hoạt drawer/modal xem chi tiết.
       - A11y: Thêm `aria-label="Mở liên kết sản phẩm {Tên quà} trong tab mới (mở trang ngoài)"`.
2. **Trường Ghi chú chi tiết (`notes`)**:
   - **Mục đích**: Ghi lại các chi tiết cá nhân hóa như kích cỡ, màu sắc, địa chỉ cửa hàng, dặn dò đóng gói hoặc lý do chọn quà.
   - **Nhập liệu & Trải nghiệm**: Textarea đa dòng, tự động co giãn chiều cao (`min-h-[80px] max-h-[180px] resize-y`), placeholder: *"Ghi chú màu sắc, kích cỡ, địa chỉ cửa hàng hoặc lưu ý giao hàng..."*.
   - **Giới hạn & Validation**: Tối đa 1000 ký tự; hiển thị bộ đếm ký tự chân thực (`{length}/1000`).
   - **Hành vi hiển thị trên Thẻ quà (Card) & Chi tiết (Detail)**:
     - Trên thẻ quà, hiển thị đoạn trích ghi chú ngắn gọn với định dạng dịu dàng: `line-clamp-2 text-xs text-muted-foreground italic` kèm biểu tượng sổ nhỏ `📝`.
     - Khi nội dung ghi chú dài hơn 2 dòng: Người dùng click vào thẻ hoặc rê chuột (hover tooltip) để xem toàn văn ghi chú mà không làm vỡ bố cục thẻ.

#### Quy tắc tương tác & Bố cục khác:
- **Hỗ trợ chọn người nhận**: Tích hợp component chọn người thân (chọn 1 hoặc nhiều người theo mô hình đã thống nhất).
- **Mobile 375px**:
  - Toàn bộ Drawer/Modal hiển thị full màn hình 100% chiều rộng.
  - Textarea ghi chú có cỡ chữ tối thiểu 16px để ngăn iOS Safari tự động phóng to màn hình khi focus.
  - Nút bấm `[ 🔗 Mở link ↗ ]` trên thẻ quà có touch target tối thiểu 44 × 44px.

---

### 5.3 Bảng Thông Số & Sở Thích Người Nhận (`RecipientPreferencePanel`)

```
+-------------------------------------------------------------------------+
| [Avatar] MẸ LAN                                            (Nhóm: Mẹ yêu)|
|                                                                         |
| 🌿 SỞ THÍCH & GU THƯỜNG NGÀY                                            |
| [Trà sen] [Màu pastel] [Hoa lan hồ điệp] [Đọc sách sức khỏe]            |
|                                                                         |
| 📏 THÔNG SỐ CÁ NHÂN                                                     |
| • Size áo: M (Vừa vặn, thích form suông nhẹ)                            |
| • Size giày: 37                                                         |
| • Đồ uống ưa thích: Trà gạo lứt rang, Nước ép táo                       |
| • Thương hiệu hay dùng: Nem, Elise, Routine                             |
|                                                                         |
| ⚠️ ĐIỀU CẦN TRÁNH / KIÊNG KỴ (TABOOS)                                   |
| [Dị ứng hải sản có vỏ] [Kiêng hoa ly trắng] [Không ăn ngọt sau 8h tối]  |
|                                                                         |
| [✏️ Chỉnh sửa thông số trong hồ sơ Người Thương]                         |
+-------------------------------------------------------------------------+
```

#### Đặc tả hiển thị & Trạng thái:
1. **Tự động xuất hiện**: Ngay khi người dùng nhấp chọn một người thân trong form thêm quà hoặc khi xem chi tiết thẻ quà.
2. **Trường hợp người thân chưa có dữ liệu (`Empty Preference State - AC-02.2`)**:
   - Khối hiển thị thông điệp ấm áp: *"Chưa có thông số hoặc sở thích nào được ghi chú cho người thân này."*
   - Kèm nút bấm trực quan: `+ Thêm thông số / sở thích ngay` (mở popup cập nhật nhanh thông tin người thân).
3. **Bảo vệ thị giác (Privacy Shield - `AC-02.3`)**:
   - Khi bật Privacy Shield, toàn bộ các dòng thông số cá nhân, size, tên thương hiệu và ghi chú riêng tư được phủ lớp làm mờ mềm mại `.memoha-sensitive`.

---

### 5.4 Đề Xuất Quà Thông Minh (Smart Suggestions Engine)
- **Nguồn dữ liệu đề xuất**: Kho quà tặng chuẩn bị sẵn trong danh mục (`CatalogGifts`) kết hợp với các Like Tags và Nhóm quan hệ của người nhận.
- **Thuật toán lọc an toàn (`AC-03.1`)**:
  - **Ưu tiên cao**: Quà có tag trùng với Like Tags của người nhận (ví dụ: `Thích cà phê` -> gợi ý Bộ phin mạ vàng hoặc Hạt cà phê Arabica Cầu Đất).
  - **LOẠI TRỪ TUYỆT ĐỐI**: Bất kỳ món quà nào có tag trùng với Taboo Tags của người nhận (ví dụ: người thân kiêng đồ ngọt -> không bao giờ gợi ý Bánh sô-cô-la hay Kẹo hạt).
- **Thao tác 1 chạm (`AC-03.2`)**:
  - Nút `+ Lưu vào Wishlist`: Đưa ngay món quà vào cột `IDEA` của người thân đó.
  - Nút `🔗 Gắn vào sự kiện`: Mở nhanh danh sách các ngày kỷ niệm sắp tới của người thân đó để liên kết ngay lập tức.

---

### 5.5 Popup Đánh Dấu Đã Tặng & Ghi Nhận Phản Ứng (Reaction Dialog)

```
+-------------------------------------------------------------------------+
| Đánh dấu đã trao quà                                                [X] |
| Bạn đã gửi món quà 'Khăn lụa tơ tằm' đến Mẹ Lan.                        |
|                                                                         |
| Ngày trao quà thực tế                                                   |
| [ 02 / 11 / 2026                                                     📅]|
|                                                                         |
| Mẹ Lan cảm thấy thế nào về món quà này? *                               |
| +-------------------+  +-------------------+  +-------------------+     |
| |       ❤️          |  |        😊         |  |        🤔         |     |
| |    Rất thích      |  |    Bình thường    |  |  Không dùng đến   |     |
| |     (LOVED)       |  |     (NEUTRAL)     |  |     (UNUSED)      |     |
| +-------------------+  +-------------------+  +-------------------+     |
|                                                                         |
| Ghi chú cảm xúc / kỷ niệm (không bắt buộc)                              |
| [ Mẹ rất xúc động vì đúng màu tím hoa cà mẹ thích từ lâu...          ] |
|                                                                         |
|                                         [ Hủy ]    [ Lưu khoảnh khắc ]  |
+-------------------------------------------------------------------------+
```

#### Chi tiết tương tác:
- **3 Mức phản ứng trực quan**:
  1. `LOVED` ("Rất thích"): Trái tim bừng sáng, viền đỏ hồng nhẹ.
  2. `NEUTRAL` ("Bình thường"): Nụ cười ấm, viền hổ phách nhẹ.
  3. `UNUSED` ("Không dùng đến / Chưa phù hợp"): Biểu tượng suy ngẫm, viền xám đá nhạt.
- **Hiệu ứng sau khi lưu**: Kích hoạt hiệu ứng chúc mừng (Warm Confetti) bay nhẹ trong 1.2s; thẻ quà chuyển sang cột `GIFTED` và gắn badge phản ứng tương ứng.
- **Tính độc lập khi quà có nhiều người nhận (`AC-04.3`)**: Khi đánh dấu đã tặng cho Mẹ Lan, chỉ có bản ghi trao tặng của Mẹ Lan chuyển sang `GIFTED`; các người nhận khác (ví dụ: Chị Mai) vẫn giữ nguyên trạng thái `PREPARING` trong Wishlist của họ.

---

### 5.6 Cơ Chế Cảnh Báo Trùng Lặp Quà Tặng (Duplicate Warning Banner)

```
+-------------------------------------------------------------------------+
| ⚠️ LƯU Ý: NGUY CƠ TRÙNG LẶP MÓN QUÀ                                     |
|                                                                         |
| Bạn đang chọn món: "Áo khoác gió Uniqlo" cho Nam                        |
| • Lịch sử ghi nhận: Bạn đã từng tặng "Áo khoác thể thao" cho Nam vào dịp|
|   Sinh nhật năm 2025 (Phản ứng: Rất thích).                             |
| • Danh mục áo khoác đã được tặng 2 lần trong 2 năm qua.                 |
|                                                                         |
| Bạn có muốn tiếp tục hay đổi sang ý tưởng mới?                          |
|                     [ Xem gợi ý khác ]        [ Vẫn tiếp tục chọn ]     |
+-------------------------------------------------------------------------+
```

- **Cảnh báo theo tên / từ khóa (`AC-05.1`)**: Hệ thống so khớp từ khóa không dấu giữa tên món quà mới và lịch sử các món đã `GIFTED` của người đó. Nếu trùng từ khóa chính (ví dụ: "Cà phê", "Áo len"), banner cảnh báo sẽ hiển thị chi tiết tên món cũ, dịp tặng và năm tặng.
- **Cảnh báo theo nhóm / danh mục (`AC-05.2`)**: Nếu một danh mục quà (ví dụ: Khăn, Áo) đã được tặng >= 2 lần cho cùng một người, hệ thống đưa ra lời nhắc nhở nhẹ nhàng để người dùng cân nhắc đổi mới ý tưởng.
- **Quyền quyết định thuộc về người dùng**: Cảnh báo mang tính thông tin hỗ trợ; người dùng vẫn có quyền bấm *"Vẫn tiếp tục chọn"* nếu có chủ đích mua lại món đó.

---

### 5.7 Soft Prompt Xử Lý Sau Sự Kiện (Sự Kiện Kết Thúc Mà Quà Chưa Trao)

```
+---------------------------------------------------------------------------------------------+
| 🌿 NHẮC NHỞ TÂM Ý                                                                           |
| Sự kiện 'Kỷ niệm 5 năm ngày cưới' (ngày 01/11/2026) đã diễn ra.                             |
| Món quà 'Dây chuyền ngọc trai' dự định gửi đến Vợ yêu đã được trao gửi chưa?               |
|                                                                                             |
| [ ❤️ Đã tặng quà ]            [ ⏳ Chưa tặng / Quà đến trễ ]         [ ✕ Hủy / Gỡ liên kết ]|
| (Mở popup ghi nhận phản ứng)    (Giữ quà, nhắc lại sau 2 ngày)        (Gỡ khỏi sự kiện này) |
+---------------------------------------------------------------------------------------------+
```

#### Quy tắc xử lý 3 lựa chọn (`AC-06.3`, `AC-06.4`, `AC-06.5`):
1. **Lựa chọn 1: "Đã tặng quà"**:
   - Mở ngay Popup ghi nhận ngày trao quà và phản ứng (Mục 5.5). Sau khi lưu, quà chuyển sang `GIFTED`.
2. **Lựa chọn 2: "Chưa tặng / Quà đến trễ"**:
   - Trạng thái quà tiếp tục được **giữ nguyên ở `PREPARING`** (hoặc `IDEA`).
   - Hệ thống tự động thiết lập thời gian nhắc lại sau 2 ngày (`snooze_until = now + 48 hours`).
   - Trong suốt 48 giờ này, Soft Prompt sẽ tạm ẩn đi, không làm phiền người dùng. Khi hết 48 giờ, nếu quà vẫn chưa tặng, Soft Prompt sẽ xuất hiện lại.
3. **Lựa chọn 3: "Hủy / Gỡ liên kết"**:
   - Hủy bỏ mối liên kết giữa món quà và sự kiện đã qua.
   - Món quà **vẫn tồn tại nguyên vẹn trong Wishlist** của người thân để dành cho các dịp sau.

---

### 5.8 Phân Trang Danh Sách Ý Tưởng Quà Tặng (/gifts/library - Linear NHA-12)

```
+---------------------------------------------------------------------------------------------------------+
| DANH SÁCH Ý TƯỞNG (Hiển thị 1–10 trên 24 ý tưởng)                                                        |
|                                                                                                         |
| [ Thẻ quà 1 ]   [ Thẻ quà 2 ]   [ Thẻ quà 3 ]   [ Thẻ quà 4 ]                                           |
| [ Thẻ quà 5 ]   [ Thẻ quà 6 ]   [ Thẻ quà 7 ]   [ Thẻ quà 8 ]                                           |
| [ Thẻ quà 9 ]   [ Thẻ quà 10]                                                                           |
|                                                                                                         |
|                                     [← Trước]  [1]  [2]  [3]  [Sau →]                                   |
+---------------------------------------------------------------------------------------------------------+
```

#### Quy tắc thiết kế & Tương tác phân trang:
1. **Kích thước trang (Page Size)**: Cố định 10 ý tưởng quà tặng của người dùng trên mỗi trang (`pageSize = 10`).
2. **Bộ điều khiển phân trang (Pagination Controls)**:
   - Thanh điều hướng gồm: Nút `← Trước` (`Previous`), các nút số trang `[ 1 ] [ 2 ] ... [ N ]`, và nút `Sau →` (`Next`).
   - **Trạng thái Trang đầu (First-page state)**: Khi đang ở trang 1, nút `← Trước` bị vô hiệu hóa (`disabled`, `aria-disabled="true"`, độ mờ 50%, con trỏ `cursor-not-allowed`).
   - **Trạng thái Trang cuối (Last-page state)**: Khi đang ở trang cuối cùng, nút `Sau →` bị vô hiệu hóa tương tự.
   - **Chuyển trang trực tiếp**: Nhấp vào số trang bất kỳ để nhảy ngay tới trang đó. Trang hiện tại được làm nổi bật với nền `primary`, chữ trắng tương phản cao và gắn cờ `aria-current="page"`.
3. **Bảo toàn trạng thái Tìm kiếm & Lọc (Search & Filter Persistence)**:
   - Trạng thái phân trang được đồng bộ chặt chẽ với URL query parameters: `/gifts/library?page=1&search={query}&relativeId={id}`.
   - **Reset về trang 1**: Khi người dùng thay đổi từ khóa tìm kiếm (`search`) hoặc đổi người thân trong dropdown bộ lọc (`relativeId`), hệ thống tự động đưa về trang 1 (`page=1`) để hiển thị các kết quả đầu tiên.
   - **Giữ nguyên bộ lọc khi chuyển trang**: Khi bấm sang trang 2, 3..., toàn bộ từ khóa tìm kiếm và người thân đã lọc được giữ nguyên 100%.
4. **Trạng thái Trống (Empty State)**:
   - Khi kết quả lọc hoặc tìm kiếm trả về 0 món quà (`totalItems === 0`):
     - Ẩn hoàn toàn thanh điều khiển phân trang.
     - Hiển thị khối Empty State nhẹ nhàng: Icon hộp quà mở ấm áp, tiêu đề *"Không tìm thấy ý tưởng quà tặng nào"*, kèm thông điệp *"Hãy thử tìm với từ khóa khác hoặc xóa bộ lọc để xem tất cả."* và nút CTA `Xóa bộ lọc` hoặc `+ Thêm ý tưởng mới`.
5. **Khả năng tiếp cận (A11y) & Mobile 375px**:
   - **A11y**: Toàn bộ cụm điều khiển được bao bọc trong thẻ `<nav aria-label="Điều hướng phân trang danh sách ý tưởng quà">`.
   - Mỗi nút số trang có `aria-label="Đến trang {N}"`. Hỗ trợ phím `Tab` di chuyển tuần tự và phím `Enter` kích hoạt.
   - **Mobile 375px (Responsive)**:
     - Trên màn hình nhỏ <= 375px, thanh phân trang tự động chuyển sang bố cục rút gọn: `[ ← Trước ] Trang {current} / {total} [ Sau → ]` để tránh bị tràn ngang màn hình.
     - Kích thước vùng bấm (touch target) của nút `← Trước` và `Sau →` đảm bảo tối thiểu 44 × 44px.

---

## 6. KHẢ NĂNG TIẾP CẬN (A11Y) & TRẢI NGHIỆM TRÊN MOBILE 375PX

### 6.1 Chuẩn Hóa Khả Năng Tiếp Cận (Accessibility Standards)
- **Độ tương phản màu sắc (WCAG 2.1 AA/AAA)**: Toàn bộ chữ chính có tỷ lệ tương phản >= 7:1; chữ phụ và badge trạng thái có tỷ lệ tương phản >= 4.5:1 trên nền tương ứng.
- **Tương tác bàn phím toàn diện**:
  - Phím `Tab` di chuyển tuần tự qua các thẻ quà và nút tác vụ.
  - Phím `Mũi tên (← / →)` chuyển đổi giữa các cột Kanban hoặc giữa các tab Segmented Control trên Mobile.
  - Phím `Space / Enter` kích hoạt mở chi tiết thẻ quà hoặc đánh dấu đã tặng.
  - Phím `Escape` đóng ngay lập tức bất kỳ Popup, Drawer hoặc Panel nào đang mở.
- **Đầu đọc màn hình (Screen Reader ARIA Attributes)**:
  - Cột Kanban có `role="region"` và `aria-label="Cột Ý tưởng / Đang chuẩn bị / Đã tặng"`.
  - Các nút phản ứng có nhãn rõ ràng: `aria-label="Mức độ phản ứng: Rất thích"`.
  - Privacy Shield có thông báo `aria-live="polite"` khi bật/tắt.

### 6.2 Tối Ưu Hóa Màn Hình Di Động Nhỏ 375px (iPhone SE Viewport)
- **Zero Horizontal Overflow**: Không có bất kỳ thanh cuộn ngang ngoài ý muốn trên toàn trang.
- **Kích thước vùng chạm cảm ứng (Apple Touch Target >= 44×44px)**: Mọi nút bấm, icon xóa, icon đóng và chip chọn người thân đều đạt diện tích chạm tối thiểu 44px, tránh việc ngón tay cái bấm trượt.
- **Drawer thích ứng linh hoạt**: Trên mobile, Drawer chuyển thành Bottom Sheet trượt từ đáy màn hình lên với thanh kéo (Drag Handle) thân thiện, dễ dàng vuốt xuống để đóng.

---

## 7. MA TRẬN TRUY VẾT 21/21 ACCEPTANCE CRITERIA (AC TRACEABILITY MATRIX)

Bảng ma trận đối soát 1:1 toàn bộ 21 tiêu chí chấp nhận từ tài liệu đặc tả `SPEC-GIFT-LIFECYCLE.md`:

| Mã AC | Tên tiêu chí chấp nhận (Gherkin Scenario) | Vị trí trong bản thiết kế | Giải pháp UI/UX & Tương tác chi tiết |
|---|---|---|---|
| **AC-01.1** | Xem Wishlist theo từng người thân | Mục 5.1 | Thanh lọc Recipient Filter Bar; Kanban 3 cột phân loại rõ `IDEA`, `PREPARING`, `GIFTED`. |
| **AC-01.2** | Thêm thủ công ý tưởng quà bằng Tên / Link | Mục 5.2 | Form thêm quà hỗ trợ nhập Tên hoặc URL sản phẩm; lưu vào Wishlist với status `IDEA`. |
| **AC-01.3** | Thêm một món quà cho nhiều người nhận | Mục 5.2 | Selector đa chọn người nhận; tạo 1 Gift Item và phân bổ độc lập cho từng người nhận. |
| **AC-01.4** | Validation dữ liệu khi thêm ý tưởng quà | Mục 5.2 | Chặn rỗng cả tên lẫn link, giới hạn 255 ký tự tên, validate link hợp lệ tối đa 2048 ký tự. |
| **AC-02.1** | Hiển thị Panel thông số người nhận khi mở form | Mục 5.3 | `RecipientPreferencePanel` hiển thị đầy đủ Likes, Taboos, Size áo/giày, Gu đồ uống, Thương hiệu. |
| **AC-02.2** | Panel khi người thân chưa có thông tin | Mục 5.3 | Trạng thái nhẹ nhàng kèm nút hành động nhanh `+ Thêm thông số / sở thích ngay`. |
| **AC-02.3** | Ẩn thông tin nhạy cảm trên Panel khi bật Privacy Shield | Mục 3.1, Mục 5.3 | Tự động kích hoạt lớp phủ làm mờ `.memoha-sensitive` lên thông số và tên người thân. |
| **AC-03.1** | Gợi ý quà phù hợp theo Like Tags & Nhóm quan hệ | Mục 5.4 | Thuật toán đối soát sở thích từ CatalogGifts; loại trừ tuyệt đối các món dính Taboo tags. |
| **AC-03.2** | Thao tác 1 chạm: Thêm Wishlist / Gắn Event | Mục 5.4 | Hai nút bấm nhanh trên thẻ gợi ý: "Lưu vào Wishlist" và "Gắn vào sự kiện". |
| **AC-04.1** | Chuyển đổi trạng thái IDEA → PREPARING | Mục 5.1 | Chuyển cột trực quan hoặc nút bấm trạng thái; đổi badge sang màu hổ phách ấm áp. |
| **AC-04.2** | Đánh dấu ĐÃ TẶNG & Ghi nhận 3 mức phản ứng | Mục 5.5 | Reaction Dialog ghi nhận ngày trao quà, 3 mức phản ứng (LOVED, NEUTRAL, UNUSED) & Confetti. |
| **AC-04.3** | Độc lập trạng thái khi 1 món tặng nhiều người | Mục 5.2, Mục 5.5 | Trạng thái và phản ứng gắn theo từng `Gift Delivery`; người A đã nhận không làm đổi trạng thái người B. |
| **AC-05.1** | Cảnh báo trùng tên/từ khóa với lịch sử GIFTED | Mục 5.6 | Amber Warning Banner hiển thị chi tiết tên món cũ, năm tặng và dịp kỷ niệm đã trao. |
| **AC-05.2** | Cảnh báo theo danh mục / nhóm quà tặng | Mục 5.6 | Phát hiện tặng cùng nhóm >= 2 lần; nhắc nhở cân nhắc đổi mới ý tưởng quà tặng. |
| **AC-06.1** | Gắn một món quà vào nhiều sự kiện khác nhau | Mục 5.2 | Hộp chọn đa sự kiện; hiển thị đồng thời món quà trong mục quà tặng của các sự kiện đó. |
| **AC-06.2** | Gỡ quà khỏi sự kiện không làm mất Wishlist | Mục 5.7 | Nút Gỡ gắn chỉ hủy liên kết event; giữ nguyên vẹn 100% món quà trong Wishlist người thân. |
| **AC-06.3** | Tuyệt đối KHÔNG tự động chuyển sang GIFTED | Mục 1.1, Mục 5.7 | Khóa nguyên tắc: Quà luôn giữ `PREPARING` khi event kết thúc, không tự ý tạo dữ liệu ảo. |
| **AC-06.4** | Soft Prompt 3 lựa chọn khi sự kiện đã qua | Mục 5.7 | Cung cấp đúng 3 nút: "Đã tặng quà", "Chưa tặng / Quà đến trễ", "Hủy / Gỡ liên kết". |
| **AC-06.5** | Cơ chế nhắc lại sau 2 ngày khi chọn Đến trễ | Mục 5.7 | Ẩn Soft Prompt 48 giờ (`snooze_until = now + 2d`); hiện lại sau 48h nếu quà chưa hoàn thành. |
| **AC-07.1** | Tương thích ngược dữ liệu quà cũ từ EVT-05 | Mục 8.2 | Ánh xạ 100% quà cũ từ bảng `UserGifts` sang cấu trúc mới không mất dữ liệu. |
| **AC-07.2** | Phân lập dữ liệu đa người dùng (Tenant Isolation) | Mục 8.2 | RLS và UserContext bảo đảm tuyệt đối dữ liệu quà và phản ứng giữa các tài khoản độc lập. |

---

## 8. ĐÁNH GIÁ RỦI RO & KẾ HOẠCH BÀN GIAO KỸ THUẬT (TECHNICAL HAND-OFF)

### 8.1 Nhận Diện Rủi Ro & Giải Pháp Phòng Ngừa
1. **Rủi ro Xung Đột Trạng Thái Khi Đa Người Nhận (Multi-recipient Desync)**:
   - *Nguy cơ*: Nếu dev gắn trực tiếp trạng thái `status` vào bảng quà gốc `gifts`, khi 1 người nhận quà sẽ vô tình đổi trạng thái của tất cả người còn lại.
   - *Giải pháp UI/UX & Kiến trúc*: Bàn giao rõ cho SA rằng trạng thái `status`, `givenAt`, `reaction`, `reactionNote` bắt buộc phải nằm ở bảng liên kết người nhận (`gift_deliveries` hoặc `gift_recipients`), bảng `gifts` chỉ lưu thông tin món quà gốc.
2. **Rủi ro Spam Thông Báo Soft Prompt Sau Sự Kiện**:
   - *Nguy cơ*: Người dùng có nhiều sự kiện qua đi cùng lúc, mở app bị choáng ngợp bởi hàng loạt Soft Prompt.
   - *Giải pháp UI/UX*: Gom nhóm các lời nhắc thành 1 thanh thông báo cuộn ngang mượt mà (Carousel/List) hoặc ưu tiên hiển thị sự kiện gần nhất, tối đa 1 thông báo tại một thời điểm trên header.
3. **Rủi ro Cảnh Báo Trùng Quà Bắt Nhầm Từ Khóa (False Positive)**:
   - *Nguy cơ*: Từ khóa quá chung (ví dụ: "Áo", "Quà") gây cảnh báo sai cho mọi món đồ.
   - *Giải pháp*: Thuật toán lọc bỏ stop-words tiếng Việt phổ biến, chỉ so khớp các danh từ riêng hoặc cụm từ khóa có ý nghĩa (>= 2 từ có nghĩa).

### 8.2 Bàn Giao Theo Vai Trò Kỹ Thuật (Next Steps):
- **Bàn giao Kiến trúc (SA - System Architect)**:
  - Tiếp nhận tài liệu thiết kế để hoàn thiện `docs/arch/ARCH-GIFT-LIFECYCLE.md`.
  - Thiết kế lược đồ DB: Tách bảng `gifts` (quà gốc) và `gift_deliveries` (lần trao tặng theo người nhận và sự kiện); bảng `gift_events` (liên kết nhiều sự kiện).
  - Thiết kế trường `snooze_until` hỗ trợ tính năng nhắc lại sau 2 ngày.
- **Bàn giao Lập trình (Frontend & Backend Developer)**:
  - Xây dựng component `RecipientPreferencePanel` và `ReactionDialog` có Confetti.
  - Chuyển đổi giao diện `/gifts` sang dạng Kanban 3 cột trên Desktop và Tabs vuốt trên Mobile.
- **Bàn giao Kiểm thử (QA Engineer)**:
  - Bám sát Ma trận truy vết 21/21 AC tại Mục 7 để xây dựng kịch bản test case và kiểm thử tự động.


---

## 9. PHỤ LỤC DELTA: ĐỐI CHIẾU RUNTIME PROTOTYPE (LOVABLE) VS SPEC-GIFT-LIFECYCLE (21 AC) & CÁC ĐIỂM CHỜ PO CHỐT

> **Thời điểm thẩm định**: 02/11/2026  
> **Nguồn đối chiếu**: Prototype runtime trực tiếp tại `https://shared-memory-garden.lovable.app` (Module Quà Tặng: `/gifts/library`, Modal Thêm ý tưởng mới, `/gifts/board`).  
> **Tài liệu căn cứ**: `docs/specs/SPEC-GIFT-LIFECYCLE.md` (21 AC) & `docs/design/DESIGN-GIFT-LIFECYCLE.md`.

---

### 9.1 Bảng Đối Chiếu Hiện Trạng Runtime Prototype với 21 AC

| Nhóm Tính Năng (User Story) | Tiêu Chí (AC) | Trạng Thái Trên Prototype | Quan Sát Runtime Thực Tế Trên Prototype | Đánh Giá Độ Lệch (Gap / Mismatch) |
| :--- | :--- | :---: | :--- | :--- |
| **US-01: Wishlist & Nhập liệu độc lập** | **AC-01.1** (Xem Wishlist theo người thân) | **Đạt một phần (Partial)** | Trang `/gifts/library` có combobox lọc "Người liên quan" (Mẹ, Ba, Linh, Cô Hạnh, Bà Ngoại). Tuy nhiên không chia cột theo trạng thái mà hiển thị danh sách phẳng kèm tag trạng thái. Phân cột trạng thái được tách sang trang riêng `/gifts/board`. | Phù hợp chia tách 2 view (Library vs Board), nhưng chưa gom nhóm Wishlist rõ nét theo từng người. |
| | **AC-01.2** (Thêm quà bằng Tên / Link) | **Đạt một phần (Partial)** | Modal có ô "Tên quà *" và ô "Nguồn". Lưu được quà độc lập không cần gắn sự kiện ("Không gắn sự kiện"). | Trường "Nguồn" là text tự do (`textbox`), chưa có trường riêng cho `directProductUrl` có validate URL hay hyperlink mở ra ngoài. |
| | **AC-01.3** (Multi-recipient N:N) | **Chưa có (Not implemented)** | Dropdown "Người nhận" là single-select `<select>` / combobox (chỉ chọn được 1 người). | **LỆCH SPEC**: Không hỗ trợ tặng chung 1 món cho nhiều người nhận. Mỗi gift item chỉ gắn với 1 người nhận duy nhất. |
| | **AC-01.4** (Validation dữ liệu) | **Đạt một phần (Partial)** | Có validation bắt buộc `Tên quà *`. | Chưa validate định dạng URL `http/https` hay độ dài tối đa 2048 ký tự cho link nguồn. |
| **US-02: Bảng thông số & Sở thích** | **AC-02.1** (Hiển thị Preference Panel) | **Đạt một phần (Partial)** | Khi chọn người nhận (Mẹ / Ba), panel "Sở thích của [Tên]" xuất hiện kèm text tóm tắt (ví dụ: "Thích túi xách, màu trắng...") và 3 thẻ gợi ý nhà tài trợ (Shopee/Tiki/Lazada). | **LỆCH SPEC**: Chưa có cấu trúc thông số chi tiết (Size áo, Size giày, Gu đồ uống, Thương hiệu yêu thích) và nhãn cảnh báo Kiêng kỵ (Taboo tags). |
| | **AC-02.2** (Panel khi chưa có dữ liệu) | **Chưa kiểm thử được** | Dữ liệu mẫu trên prototype có sẵn sở thích cho tất cả người thân. | Chưa có nút CTA `+ Thêm thông số / sở thích ngay` khi hồ sơ rỗng. |
| | **AC-02.3** (Ẩn thông tin khi bật Privacy Shield) | **Chưa có (Not implemented)** | Có nút toggle "Privacy Shield" trên header, nhưng bật lên không làm mờ thông số sở thích hay tên người thân trong form quà. | Cần bổ sung class `.memoha-sensitive` và filter blur 8px. |
| **US-03: Đề xuất thông minh** | **AC-03.1** (Gợi ý quà theo Like Tags) | **Đạt (Pass)** | Khối "Khám phá thêm quà" và "Nhắc nhở Sinh nhật Ba" hiển thị các sản phẩm gợi ý sát với text sở thích của người nhận (ví dụ: Trà, Túi xách, Dầu cá). | Đã có danh mục gợi ý kèm giá, nơi bán (Shopee Mall, Tiki, Lazada) và nhãn "Sponsor". |
| | **AC-03.2** (Thao tác 1 chạm: Lưu / Gắn) | **Đạt (Pass)** | Trên từng thẻ gợi ý có nút `Lưu vào ý tưởng` (1 chạm lưu ngay vào danh sách) và link `Xem nơi bán`. | Rất mượt mà, đúng tinh thần giảm ma sát người dùng. |
| **US-04: Vòng đời quà & Phản ứng** | **AC-04.1** (Chuyển IDEA -> PREPARING) | **Đạt (Pass)** | Trên `/gifts/board`, người dùng có thể đổi trạng thái qua combobox trên card hoặc kéo thả (Drag & Drop) giữa 3 cột "Ý tưởng", "Đang chuẩn bị", "Đã trao". | Hoạt động trực quan, phản hồi tức thì. |
| | **AC-04.2** (Đánh dấu GIFTED & Ghi nhận phản ứng) | **Chưa có (Not implemented)** | Khi bấm "Đã tặng" hoặc chuyển card sang cột "Đã trao", thẻ lập tức chuyển cột mà **KHÔNG HIỂN THỊ POPUP PHẢN ỨNG**. Thẻ ở cột "Đã trao" cũng không hiển thị badge cảm xúc (LOVED/NEUTRAL/UNUSED). | **LỆCH SPEC**: Bỏ qua hoàn toàn bước thu thập cảm xúc (3 mức), ghi chú và ngày trao thực tế `givenAt`. |
| | **AC-04.3** (Độc lập trạng thái N:N) | **Chưa có (Not implemented)** | Do không có mô hình Multi-recipient, mỗi thẻ chỉ có 1 trạng thái duy nhất. | Phụ thuộc vào việc PO quyết định có làm N:N hay giữ 1:1. |
| **US-05: Cảnh báo trùng lặp** | **AC-05.1** (Cảnh báo trùng tên/từ khóa với GIFTED) | **Chưa có (Not implemented)** | Đã test nhập đúng tên món `Album ảnh gia đình` (món Mẹ đã nhận ở cột "Đã trao"): **Không có bất kỳ cảnh báo nào xuất hiện**, form vẫn cho lưu bình thường. | **LỆCH SPEC**: Chưa có logic đối chiếu lịch sử trao tặng để cảnh báo trùng lặp. |
| | **AC-05.2** (Cảnh báo theo danh mục) | **Chưa có (Not implemented)** | Chưa hỗ trợ. | Chưa phân loại category quà để cảnh báo clashing. |
| **US-06: Gắn sự kiện & Soft Prompt sau sự kiện** | **AC-06.1** (Gắn 1 món vào nhiều sự kiện) | **Chưa có (Not implemented)** | Dropdown "Sự kiện liên quan" trong modal chỉ chọn được 1 sự kiện duy nhất (hoặc "Không gắn sự kiện"). | Chỉ hỗ trợ quan hệ 1:1 giữa quà và sự kiện. |
| | **AC-06.2** (Gỡ quà khỏi sự kiện bảo toàn Wishlist) | **Đạt (Pass)** | Quà có thể tồn tại ở trạng thái "Không gắn sự kiện" độc lập trong danh sách. | Phù hợp nguyên tắc Zero Data Loss. |
| | **AC-06.3** (KHÔNG tự động chuyển GIFTED khi event qua) | **Đạt (Pass)** | Khi sự kiện "Thăm Bà Ngoại · 31/10/2026" đã trôi qua (hôm nay là 01/11/2026), món "Trà sen cho buổi chiều" vẫn giữ nguyên ở cột "Đang chuẩn bị", có banner hỏi thăm. | Đúng 100% nguyên tắc tôn trọng thực tế của Memoha. |
| | **AC-06.4** (Soft Prompt 3 lựa chọn) | **Đạt một phần (Partial - Thiếu 1 nút)** | Card hiển thị thông điệp: *"Sự kiện đã qua, quà đã tới tay chưa?"* kèm **2 nút**: `Đã tặng` và `Đợi thêm`. | **LỆCH SPEC**: Thiếu nút thứ 3: `Hủy / Gỡ liên kết` để người dùng gỡ quà khỏi dịp đã qua mà vẫn giữ trong Wishlist. Nút `Đã tặng` cũng không mở popup phản ứng. |
| | **AC-06.5** (Cơ chế nhắc lại sau 2 ngày - Snooze) | **Đạt (Pass)** | Đã test bấm nút `Đợi thêm`: banner nhắc nhở ẩn đi và card hiển thị nhãn: `Nhắc lại 03/11/2026` (đúng 2 ngày kể từ mốc 01/11). | Hoạt động chính xác và tinh tế theo đúng tinh thần giảm áp lực. |
| **US-07: Bảo toàn dữ liệu & Phân lập** | **AC-07.1** (Tương thích ngược EVT-05) | **Đạt** | Các trường dữ liệu cơ bản (Tên, Người nhận, Nơi bán/Nguồn, Giá, Sự kiện) tương thích tốt với cấu trúc hiện hành. | Đảm bảo tính kế thừa. |
| | **AC-07.2** (Tenant Isolation) | **Đạt** | Quy chuẩn hệ thống. | Bảo vệ dữ liệu người dùng. |

---

### 9.2 Tổng Hợp Độ Phủ (Coverage Summary) & 5 Điểm Sai Khác Lớn (Major Mismatches)

1. **Những điểm Prototype Lovable đã thể hiện xuất sắc**:
   - Tách biệt rõ nét 2 góc nhìn: **Danh sách ý tưởng & Thư viện gợi ý (`/gifts/library`)** và **Bảng trạng thái tiến độ (`/gifts/board`)**.
   - Trải nghiệm Kanban 3 cột trực quan (`Ý tưởng` -> `Đang chuẩn bị` -> `Đã trao`) có hỗ trợ drag-and-drop và combobox chuyển nhanh.
   - Thao tác 1 chạm lưu gợi ý tài trợ vào ý tưởng (`Lưu vào ý tưởng`).
   - Giữ nguyên trạng thái `Đang chuẩn bị` khi sự kiện qua đi, không tự ý chuyển `GIFTED` (`AC-06.3`).
   - Nút `Đợi thêm` (Snooze 2 ngày) hoạt động hoàn hảo, hiển thị rõ ngày nhắc lại (`AC-06.5`).

2. **5 Điểm Sai Khác / Khoảng Trống Nghiệp Vụ Cần Xử Lý So Với SPEC**:
   - **Khoảng trống 1 (Multi-recipient N:N)**: Prototype là **1:1 thuần túy** (1 quà -> 1 người nhận, 1 sự kiện). Chưa có khái niệm 1 món quà tặng cho nhiều người hay gắn nhiều sự kiện.
   - **Khoảng trống 2 (Ghi nhận Phản ứng - Reaction Dialog)**: Prototype nhảy thẳng sang "Đã trao" khi bấm "Đã tặng", thiếu hoàn toàn popup ghi nhận 3 mức cảm xúc (`LOVED`, `NEUTRAL`, `UNUSED`), ghi chú và ngày trao thực tế.
   - **Khoảng trống 3 (Cảnh báo trùng lặp - Duplicate Warning)**: Chưa có cảnh báo khi người dùng nhập trùng quà đã từng tặng trong quá khứ.
   - **Khoảng trống 4 (Lựa chọn thứ 3 của Soft Prompt)**: Card Soft Prompt chỉ có 2 nút ("Đã tặng", "Đợi thêm"), thiếu nút "Hủy / Gỡ liên kết".
   - **Khoảng trống 5 (Bảng thông số chi tiết & Link nguồn)**: Panel mới dừng ở text mô tả chung + gợi ý sponsor; thiếu các thông số kích thước cụ thể (size áo, giày, gu đồ uống, điều kiêng kỵ) và trường URL sản phẩm riêng biệt.

---

### 9.3 Bảng Kiến Nghị Quyết Định Cần PO Chốt (PO Decision Points)

Để triển khai Sprint GIFT-01 mượt mà và tránh đứt gãy giữa thiết kế, đặc tả và prototype, đề xuất PM trình PO xem xét và chốt các điểm sau:

```
+------------------------------------------------------------------------------------------------------------------+
| CÂU HỎI 1 (MÔ HÌNH QUAN HỆ QUÀ TẶNG: 1:1 HAY N:N MULTI-RECIPIENT)                                               |
| - Hiện trạng: SPEC v1.0 yêu cầu N:N (1 quà tặng nhiều người), Prototype Lovable hiện chỉ làm 1:1.                |
| - Lựa chọn A (Khuyên nghị cho MVP): Chốt mô hình 1:1 như Prototype cho Sprint GIFT-01 để dev làm nhanh,         |
|   đáp ứng 90% nhu cầu người dùng cá nhân; dời mô hình N:N sang sprint sau.                                       |
| - Lựa chọn B: Giữ nguyên N:N theo SPEC; yêu cầu làm lại form MultiSelect người nhận và bảng phân rã Deliveries.  |
+------------------------------------------------------------------------------------------------------------------+
| CÂU HỎI 2 (LUỒNG GHI NHẬN PHẢN ỨNG REACTION KHI ĐÃ TẶNG)                                                         |
| - Hiện trạng: SPEC yêu cầu bắt buộc mở ReactionDialog; Prototype chuyển thẳng sang Đã trao không hỏi.            |
| - Lựa chọn A (Khuyên nghị - Trải nghiệm cảm xúc): Giữ ReactionDialog khi bấm "Đã tặng" (cho phép bỏ qua/Skip),   |
|   đồng thời hiển thị badge cảm xúc trên card Đã trao. Đây là "linh hồn" gắn kết tình cảm của Memoha.             |
| - Lựa chọn B: Chuyển nhanh sang Đã trao như Prototype, cho phép bấm vào card để bổ sung phản ứng sau.            |
+------------------------------------------------------------------------------------------------------------------+
| CÂU HỎI 3 (NÚT THỨ 3 CỦA SOFT PROMPT: HỦY / GỠ LIÊN KẾT)                                                         |
| - Hiện trạng: Prototype chỉ có "Đã tặng" và "Đợi thêm"; thiếu "Hủy / Gỡ liên kết".                               |
| - Khuyên nghị: Bổ sung thêm nút thứ 3 ("Gỡ khỏi dịp" / "Hủy") để người dùng xử lý dứt điểm quà không trao được   |
|   mà không bị mất món quà trong Wishlist.                                                                        |
+------------------------------------------------------------------------------------------------------------------+
| CÂU HỎI 4 (BẢN CHẤT TRƯỜNG "NGUỒN" & LINK SẢN PHẨM)                                                              |
| - Hiện trạng: Prototype dùng 1 ô text "Nguồn" (Cửa hàng, thương hiệu hoặc tự làm). SPEC yêu cầu directProductUrl. |
| - Khuyên nghị: Giữ 1 ô "Nguồn / Nơi bán", nhưng nếu người dùng paste link URL (bắt đầu bằng http:// hoặc https://)|
|   thì hệ thống tự nhận diện và hiển thị icon link mở ra ngoài trên thẻ quà.                                      |
+------------------------------------------------------------------------------------------------------------------+
| CÂU HỎI 5 (CẢNH BÁO TRÙNG LẶP QUÀ TẶNG)                                                                          |
| - Hiện trạng: Prototype chưa có cảnh báo trùng.                                                                  |
| - Khuyên nghị: Bổ sung Amber Warning Banner nhẹ nhàng dưới ô Tên quà khi trùng từ khóa với quà trong quá khứ      |
|   (không chặn lưu, chỉ cảnh báo để người dùng cân nhắc).                                                         |
+------------------------------------------------------------------------------------------------------------------+
```


### 9.4 Đối Chiếu Yêu Cầu Bổ Sung Của PO (Trường Link Sản Phẩm & Ghi Chú Text)

> **Yêu cầu bổ sung từ PO (02/11/2026)**:
> 1. Form "Thêm ý tưởng mới" phải có trường link sản phẩm người dùng tự nhập được (`direct_product_url`), hiển thị trên thẻ và click mở được ra tab mới.
> 2. Form phải có trường ghi chú dạng text (`notes`).
> 3. Kiểm tra trực tiếp trên prototype xem đã có hay chưa, trạng thái nhập/sửa/hiển thị ở thẻ hoặc chi tiết, tương thích mobile và a11y.

#### Bảng Đối Chiếu Hiện Trạng Runtime Prototype vs Yêu Cầu Bổ Sung

| Hạng mục kiểm tra | Yêu cầu bổ sung của PO | Hiện trạng thực tế trên Prototype Lovable | Đánh giá & Khoảng trống (Gap) |
| :--- | :--- | :--- | :--- |
| **Trường Link sản phẩm trong Form** | Ô nhập riêng cho đường dẫn URL sản phẩm, validate http/https. | Modal chỉ có ô `Nguồn` dạng text đơn (`textbox` placeholder *"Cửa hàng, thương hiệu hoặc tự làm"*). Không có ô link URL riêng. | **Chưa có (Missing)**: Người dùng không có trường riêng để dán link sản phẩm chuẩn URL. |
| **Click mở Link sản phẩm từ Thẻ quà** | Link sản phẩm hiển thị trên thẻ quà, click vào mở ra trang mua hàng trong tab mới (`target="_blank"`). | Trên thẻ quà của người dùng (như *Một bó cúc trắng, Bộ tách gốm, Trà sen*), text Nguồn hiển thị dạng text tĩnh, **KHÔNG THỂ CLICK MỞ ĐƯỢC**. Chỉ có thẻ Sponsor do hệ thống đề xuất mới có nút link `Xem nơi bán` mở ra Shopee/Tiki. | **Lệch yêu cầu (Gap lớn)**: Quà người dùng tự tạo hoàn toàn không bấm mở link sản phẩm được. |
| **Trường Ghi chú (notes) trong Form** | Textarea đa dòng cho phép ghi chú kích cỡ, màu sắc, địa chỉ shop, tối đa 1000 ký tự. | Trong modal "Thêm ý tưởng mới", **HOÀN TOÀN KHÔNG CÓ** trường Ghi chú (`notes`). | **Chưa có (Missing)**: Thiếu trường nhập liệu ghi chú. |
| **Hiển thị Ghi chú trên Thẻ quà** | Hiển thị đoạn trích ghi chú ngắn (`line-clamp-2`) trên thẻ quà hoặc khi mở chi tiết. | Thẻ quà chỉ hiển thị: Tên quà, Tên người nhận, Nơi bán, Giá tiền, Sự kiện. Không có phần hiển thị ghi chú. | **Chưa có (Missing)**: Thẻ quà chưa hiển thị nội dung ghi chú. |
| **Thao tác Xem chi tiết / Sửa quà** | Bấm vào thẻ quà mở Drawer/Modal xem toàn văn ghi chú, link và chỉnh sửa. | Bấm vào bất kỳ thẻ quà nào trên prototype đều **không có phản hồi (noop)**, không mở modal chi tiết hay trang chỉnh sửa. | **Chưa có (Missing)**: Chưa có cơ chế tương tác xem chi tiết thẻ quà người dùng. |
| **Phân trang Danh sách Ý tưởng (Linear NHA-12)** | Phân trang 10 món/trang, điều khiển trang rõ ràng, first/last page disabled, giữ filter/search, mobile rút gọn. | Prototype hiện tại chỉ có 6 món quà mẫu, hiển thị danh sách phẳng 1 trang, **HOÀN TOÀN CHƯA CÓ PHÂN TRANG**. | **Chưa có (Missing)**: Cần bổ sung component phân trang theo đặc tả Mục 5.8. |
| **Tương thích Mobile 375px & A11y** | Touch target nút link >= 44x44px; `aria-label` rõ ràng; textarea không bị zoom font 16px. | Do chưa có nút link và textarea trên quà người dùng, các tiêu chuẩn này chưa được hiện thực hóa trên prototype. | **Cần thiết kế chuẩn hóa**: Đã bổ sung đầy đủ token CSS và a11y spec vào Mục 5.2. |

#### Kiến nghị Phối Hợp với BA:
- **Cập nhật `SPEC-GIFT-LIFECYCLE.md`**:
  - Bổ sung rõ ràng trong `AC-01.2` & `AC-01.4`: Trường `direct_product_url` là input URL độc lập bên cạnh trường Tên quà, bắt buộc validate `http/https` khi người dùng nhập; trường `notes` là textarea tối đa 1000 ký tự.
  - Bổ sung tiêu chí hiển thị thẻ quà: Nút icon liên kết ngoài `[ 🔗 Mở link ↗ ]` mở tab mới an toàn (`rel="noopener noreferrer"`) và hiển thị đoạn trích ghi chú `notes` 2 dòng trên thẻ card.


---

## 10. ĐẶC TẢ QUẢN TRỊ DANH MỤC QUÀ TẶNG ADMIN (ADMIN CATALOG GIFTS - LINEAR NHA-22)

> **Tài liệu đặc tả chuyên sâu**: [`docs/design/DESIGN-GIFT-CATALOG-ADMIN.md`](./DESIGN-GIFT-CATALOG-ADMIN.md)  
> **Nhiệm vụ Linear**: [NHA-22 (Refactor Trang Danh Mục Quà Tặng Admin)](https://linear.app/hoangdn/issue/NHA-22/gift-admin-ui-refactor-trang-danh-muc-qua-tang)  
> **Quyền hạn truy cập**: Dành riêng cho `CATALOG_ADMIN`.

### 10.1 Tóm Tắt Các Cải Tiến Thiết Kế Đột Phá:
1. **Thay thế Form Thô Bằng Slide-over Drawer Trượt Phải**:
   - Loại bỏ hoàn toàn khối form nhập liệu choán toàn màn hình ở trang cũ (`image.png`).
   - Mở form Thêm / Sửa sản phẩm bằng Side Drawer phủ mờ (`backdrop-blur-sm`) độ rộng 560px trên Desktop và 100% trên Mobile.
   - Bố cục 2 cột cho các trường ngắn (Tên, Nền tảng), Sticky Footer cố định với 2 nút Hủy và Lưu.
2. **Bộ Nhập Liệu Thẻ Tag Thông Minh & Multi-select Nhóm Phù Hợp**:
   - Thay thế việc gõ dấu phẩy bằng **TagInput** (nhấn `Enter` hoặc `,` để tạo chip tag riêng biệt, bấm `Backspace` để xóa).
   - Phân biệt màu sắc: Thẻ sở thích màu xanh mầm cây (`emerald`), Thẻ cần tránh/kiêng kỵ màu hổ phách (`amber`) kèm biểu tượng `⊘`.
   - Nhóm phù hợp dạng Chip chọn nhiều nhóm (`Gia đình`, `Người thương`, `Bạn thân`, `Bạn bè`).
3. **Data Table Chuyên Nghiệp Kèm Switch Toggle Từng Dòng**:
   - Header tinh gọn, thanh Toolbar tích hợp tìm kiếm live search và bộ lọc Nền tảng (Shopee, Tiki, Lazada, Khác).
   - Bảng dữ liệu có thumbnail vuông bo góc `56×56px` (bảo mật zero SSRF, chỉ render link ảnh trực tiếp phía client), badge nền tảng, số liệu lượt xem/click/CTR.
   - **Per-row Visibility Toggle**: Gạt Switch chuyển trạng thái Ẩn/Hiện ngay lập tức với Optimistic UI và Dialog xác nhận cho sản phẩm hiệu quả cao.
   - Tự động chuyển đổi sang Card List thân thiện trên Mobile 375px.

4. **Phân Trang 10 Quà/Trang Nhất Quán Toàn Hệ Thống (NHA-12 & NHA-22)**:
   - Đồng bộ trải nghiệm phân trang 10 sản phẩm/trang giữa kho quà người dùng (`/gifts/library`) và kho quà admin (`/admin/gifts`).
   - Counter chuẩn xác: `Hiển thị {start}–{end} trên tổng số {total} sản phẩm tiếp thị`.
   - Vô hiệu hóa nút `← Trước` ở trang 1 và nút `Sau →` ở trang cuối; chuyển trang trực tiếp qua số trang.
   - Đồng bộ URL query params (`?page=2&search=...&platform=...`), tự động reset về trang 1 khi đổi tìm kiếm hoặc bộ lọc, bảo toàn bộ lọc khi chuyển trang.
   - Đáp ứng Mobile 375px dạng compact `[← Trước] Trang 1/3 [Sau →]` (touch target $\ge 44\text{px}$) và chuẩn A11y WCAG 2.1 AA.
