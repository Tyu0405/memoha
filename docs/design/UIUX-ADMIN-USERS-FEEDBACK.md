# ĐẶC TẢ GIAO DIỆN & UI COMPONENT: SPRINT-03 (ADMIN USERS, FEEDBACK MODAL & KANBAN)
**Tài liệu**: `UIUX-ADMIN-USERS-FEEDBACK.md`  
**Dự án**: Memoha — Nuôi Dưỡng Mối Quan Hệ Cá Nhân & Kỷ Niệm Gia Đình  
**Căn cứ nghiệp vụ**: [`SPEC-ADMIN-USERS-FEEDBACK.md`](file:///D:/Project_hoangdn/memoha/docs/specs/SPEC-ADMIN-USERS-FEEDBACK.md) (BA Spec v1.0, 12 User Stories, 36 ACs)  
**Tác giả**: UI/UX Specialist (Experience First & Design Taste Lead)  
**Tiêu chuẩn thiết kế**: Tailwind CSS Warm Editorial / Minimalist, Emil Kowalski UI Polish, WCAG 2.1 AA  
**Ngày phát hành**: 04/11/2026  

---

## 1. TỔNG QUAN & TRIẾT LÝ THIẾT KẾ (WARM MINIMALIST SYSTEM)

SPRINT-03 hoàn thiện 3 mảnh ghép tương tác cốt lõi trong hệ thống Memoha:
1. **Quản lý Tài khoản Quản trị (`/admin/users`)**: Data Table thoáng đãng rộng 1280px, phân cấp thị giác tinh tế, Slide-over Drawer xem chi tiết hồ sơ (Read-only an toàn), và Modal xác nhận xóa hai pha bảo vệ tuyệt đối dữ liệu người dùng.
2. **Form Góp ý & Báo lỗi Tích hợp (Sidebar Feedback Trigger & Centered Modal)**: Nằm ngay chân Sidebar quen thuộc, hỗ trợ gửi phản hồi nhanh trong 30 giây với bộ đếm ký tự, tải ảnh xem trước và thông báo Toast cảm ơn ấm áp.
3. **Bảng Quản lý Feedback Kanban (`/admin/feedbacks`)**: Bảng Kanban 3 cột trực quan (`Tiếp nhận mới` → `Đang xử lý` → `Đã hoàn tất`) với tương tác kéo thả mượt mà (HTML5 Drag & Drop), tự động hoàn tác mượt mà (Rollback) khi lỗi kết nối, và Modal chi tiết tích hợp khối Ghi chú nội bộ dành riêng cho Admin.

---

## 2. HỆ THỐNG MÀU SẮC, DESIGN TOKENS & TYPOGRAPHY

### 2.1 Bảng Màu Cảm Xúc (Chroma & Semantics)

| Token UI | Mã Màu Hex / Class Tailwind | Ý Nghĩa Sử Dụng Trong Sprint-03 |
| :--- | :--- | :--- |
| **Canvas Background** | `#FAF9F6` (`bg-[#FAF9F6]`) | Màu nền dịu mắt, cảm giác trang giấy thủ công cao cấp. |
| **Card Surface** | `#FFFFFF` (`bg-white`) | Bề mặt thẻ người dùng, cột Kanban, bề mặt Drawer và Modal. |
| **Border Subtle** | `#EBE7DF` (`border-[#EBE7DF]`) | Đường viền mỏng hairline phân tách các khối nội dung. |
| **Primary Brand** | `#6C896F` (`bg-[#6C896F] text-white`) | Nút CTA chính, highlight trạng thái thành công, focus ring. |
| **Primary Brand Hover** | `#58735B` (`hover:bg-[#58735B]`) | Trạng thái hover của nút Primary. |
| **Accent Terracotta** | `#C25E3E` (`text-[#C25E3E]`) | Điểm nhấn chỉ số click, icon báo lỗi quan trọng. |
| **Bug Badge** | `bg-rose-50 text-rose-700 border-rose-200` | Tag phân loại *Lỗi hệ thống* (`SYSTEM_BUG`). |
| **UI/UX Badge** | `bg-indigo-50 text-indigo-700 border-indigo-200`| Tag phân loại *Giao diện UI/UX* (`UIUX_ISSUE`). |
| **Feature Badge** | `bg-amber-50 text-amber-700 border-amber-200` | Tag phân loại *Đề xuất tính năng* (`FEATURE_REQUEST`). |
| **Role Admin** | `bg-purple-50 text-purple-700 border-purple-200`| Badge vai trò Quản trị viên (`CATALOG_ADMIN`). |
| **Role User** | `bg-stone-100 text-stone-700 border-stone-200` | Badge vai trò Thành viên (`USER`). |
| **Status Active** | `bg-emerald-50 text-emerald-700 border-emerald-200`| Trạng thái tài khoản *Hoạt động* (`ACTIVE`). |
| **Status Disabled** | `bg-rose-50 text-rose-700 border-rose-200` | Trạng thái tài khoản *Đã khóa* (`DISABLED`). |
| **Status Pending Del**| `bg-amber-50 text-amber-700 border-amber-200` | Trạng thái tài khoản *Chờ xóa* (`DELETION_PENDING`). |

### 2.2 Typography Scale
- **Tiêu đề trang Quản trị**: `text-2xl md:text-3xl font-serif font-bold text-stone-900 tracking-tight`
- **Tiêu đề Cột / Nhóm**: `text-sm font-semibold uppercase tracking-wider text-stone-500`
- **Tiêu đề Thẻ / Tên người dùng**: `text-[15px] font-semibold text-stone-900 leading-snug`
- **Văn bản nội dung**: `text-sm text-stone-700 leading-relaxed font-normal`
- **Metadata / Thời gian**: `text-xs text-stone-500 font-mono`

---

## 3. MÀN HÌNH 1: QUẢN LÝ TÀI KHOẢN (/admin/users)

### 3.1 Cấu Trúc Toàn Trang & Bảng Dữ Liệu 7 Cột
Container mở rộng chuẩn `max-w-7xl` (1280px), căn giữa, padding `px-6 py-8`:

```
+--------------------------------------------------------------------------------------------------------------------+
|  QUẢN TRỊ HỆ THỐNG                                                                                                 |
|  Quản Lý Tài Khoản                                                                                                 |
|  Theo dõi quy mô người dùng, kiểm soát trạng thái hoạt động và đảm bảo an toàn hệ sinh thái.                       |
|                                                                                                                    |
|  +--------------------+  +--------------------+  +--------------------+  +--------------------+                    |
|  | TỔNG TÀI KHOẢN     |  | THÀNH VIÊN ACTIVE  |  | TÀI KHOẢN ĐANG KHÓA|  | ĐANG CHỜ XÓA       |                    |
|  | 48                 |  | 45                 |  | 2                  |  | 1                  |                    |
|  | Toàn bộ người dùng |  | ● Đang hoạt động   |  | ○ Bị vô hiệu hóa   |  | ⏳ Deletion Pending|                    |
|  +--------------------+  +--------------------+  +--------------------+  +--------------------+                    |
|                                                                                                                    |
|  +---------------------------------------------------------------------------------------------------------------+ |
|  | [🔍 Tìm theo tên hoặc email... (⌘K)]   [Trạng thái: Tất cả ▾]   [Vai trò: Tất cả ▾]        [ 🔄 Làm mới ]      | |
|  +---------------------------------------------------------------------------------------------------------------+ |
|                                                                                                                    |
|  DATA TABLE (7 CỘT CHUẨN MỰC)                                                                                      |
|  +---------------------------------------------------------------------------------------------------------------+ |
|  | NGƯỜI DÙNG            | EMAIL                 | NGÀY THAM GIA | VAI TRÒ    | TRẠNG THÁI  | THAO TÁC           | |
|  |-----------------------+-----------------------+---------------+------------+-------------+--------------------| |
|  | [Avatar] Hoàng Đăng   | hoang@memoha.app      | 28/10/2026    | [Admin]    | [Hoạt động] | [ ⋮ ]              | |
|  |          (Bạn)        | ✓ Đã xác minh         |               | (Tím)      | (Xanh lá)   | Xem chi tiết       | |
|  |                       |                       |               |            |             | Khóa tài khoản (x) | |
|  |                       |                       |               |            |             | Xóa tài khoản (x)  | |
|  |-----------------------+-----------------------+---------------+------------+-------------+--------------------| |
|  | [Avatar] Lan Nguyễn   | lan.nguyen@gmail.com  | 30/10/2026    | [User]     | [Hoạt động] | [ ⋮ ]              | |
|  |                       | ✓ Đã xác minh         |               | (Xám)      | (Xanh lá)   | Xem chi tiết       | |
|  |                       |                       |               |            |             | Khóa tài khoản     | |
|  |                       |                       |               |            |             | Xóa tài khoản      | |
|  |-----------------------+-----------------------+---------------+------------+-------------+--------------------| |
|  | [Avatar] Tuấn Minh    | tuan.minh@outlook.com | 01/11/2026    | [User]     | [Đã khóa]   | [ ⋮ ]              | |
|  |                       |                       |               | (Xám)      | (Đỏ)        | Mở khóa tài khoản  | |
|  +---------------------------------------------------------------------------------------------------------------+ |
|  Hiển thị 1–10 trên tổng số 48 người dùng                                      [ ← Trước ]  [ 1 ]  [ 2 ]  [ Sau → ] |
+--------------------------------------------------------------------------------------------------------------------+
```

#### Quy Tắc Hiển Thị 7 Cột Trong Bảng:
1. **Cột 1: Người dùng (Avatar & Tên)**:
   - Avatar tròn $40 \times 40\text{px}$, bo góc tròn mềm mại (`rounded-full ring-2 ring-white shadow-xs`). Nếu người dùng chưa có ảnh đại diện, tự động sinh Avatar ký tự lồng trên nền gradient ấm (`from-stone-100 to-stone-200 text-stone-700 font-semibold`).
   - Tên hiển thị in đậm (`font-semibold text-stone-900 text-sm`).
   - Nếu là tài khoản của chính Admin đang đăng nhập: Bổ sung nhãn `(Bạn)` màu terracotta nhỏ bên cạnh (`text-xs font-medium text-[#C25E3E] bg-[#FDF2EE] px-1.5 py-0.5 rounded-md`).
2. **Cột 2: Email**:
   - Địa chỉ email dạng `text-sm text-stone-600 font-mono`.
   - Nếu `emailVerified = true`: Hiển thị icon `CheckCircle2` màu ngọc bích nhỏ (`w-3.5 h-3.5 text-emerald-600 inline ml-1.5`).
3. **Cột 3: Ngày tham gia**:
   - Format `DD/MM/YYYY` (ví dụ: `28/10/2026`), font-mono thanh lịch `text-xs text-stone-500`.
4. **Cột 4: Vai trò (Role Badge)**:
   - `Admin` (`CATALOG_ADMIN`): `bg-purple-50 text-purple-700 border border-purple-200 font-semibold text-xs px-2.5 py-1 rounded-full`.
   - `User` (`USER`): `bg-stone-100 text-stone-700 border border-stone-200 font-medium text-xs px-2.5 py-1 rounded-full`.
5. **Cột 5: Trạng thái (Status Badge)**:
   - `Hoạt động` (`ACTIVE`): `bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold px-2.5 py-1 rounded-full flex items-center gap-1.5`. Có chấm xanh phát sáng nhẹ.
   - `Đã khóa` (`DISABLED`): `bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold px-2.5 py-1 rounded-full`.
   - `Chờ xóa` (`DELETION_PENDING`): `bg-amber-50 text-amber-700 border border-amber-200 text-xs font-semibold px-2.5 py-1 rounded-full`.
6. **Cột 6: Thao tác (Kebab Menu `MoreVertical`)**:
   - Nút `h-8 w-8 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 flex items-center justify-center transition-colors`.
   - Khi nhấp mở Popover menu gồm 3 hành động:
     * `👁️ Xem chi tiết`: Mở Slide-over Drawer.
     * `🔒 Khóa tài khoản` / `🔓 Mở khóa tài khoản`: Đổi nhãn động theo trạng thái hiện tại. (Bị disable kèm tooltip nếu là chính mình hoặc Last Admin).
     * `🗑️ Xóa tài khoản`: Mở Modal xóa xác nhận sâu (Bị disable nếu là chính mình hoặc Last Admin).

---

### 3.2 Slide-over Drawer Xem Chi Tiết Hồ Sơ (Read-only Spec)
Trượt êm ái từ mép phải màn hình (`transition-transform duration-300 ease-in-out`), độ rộng `520px` trên Desktop (100% trên Mobile), nền mờ `bg-black/30 backdrop-blur-sm`:

```
+-------------------------------------------------------------------+
|  [✕]  Hồ sơ chi tiết tài khoản                                   |
|       Xem thông tin đăng nhập và thống kê dữ liệu cá nhân.         |
|-------------------------------------------------------------------|
|  [Avatar 64x64]  Hoàng Đăng                                       |
|                  hoang@memoha.app  [✓ Đã xác minh]                |
|                  [Admin]  [Đang hoạt động]                        |
|                                                                   |
|  THÔNG TIN ĐỊNH DANH                                              |
|  - ID Người dùng:    usr_94a7e2b1-381c-4b92-80... [📋 Sao chép]   |
|  - Ngày tham gia:    28/10/2026 09:30:15                          |
|  - Cập nhật gần nhất:02/11/2026 14:22:00                          |
|                                                                   |
|  HOẠT ĐỘNG ĐĂNG NHẬP GẦN NHẤT (dbo.[session])                     |
|  - Phiên làm việc:   14:20 Hôm nay (04/11/2026)                   |
|  - Địa chỉ IP:       118.69.182.42 (Hà Nội, VN)                   |
|  - Thiết bị:         Chrome 130 / Windows 11                      |
|                                                                   |
|  THỐNG KÊ SỬ DỤNG CRM                                             |
|  +------------------------------+ +-----------------------------+ |
|  | NGƯỜI THƯƠNG ĐÃ TẠO          | | SỰ KIỆN ĐÃ LÊN LỊCH         | |
|  | 8 người                      | | 14 sự kiện                  | |
|  +------------------------------+ +-----------------------------+ |
|                                                                   |
|  [Đóng hồ sơ]                                                     |
+-------------------------------------------------------------------+
```

---

### 3.3 Modal Xác Nhận Xóa Tài Khoản (Deep Backdrop Blur Spec)
- **Hiệu ứng nền**: `backdrop-blur-md bg-black/50` tạo chiều sâu tập trung tuyệt đối.
- **Icon**: `AlertTriangle` lớn $48 \times 48\text{px}$ màu đỏ san hô trong vòng tròn đỏ nhạt `bg-rose-100 text-rose-600`.
- **Cơ chế an toàn hai pha**:
  * Hiển thị cảnh báo: *"Hành động này sẽ đưa tài khoản `hoang@memoha.app` vào tiến trình xóa vĩnh viễn dữ liệu sau 30 ngày theo chính sách riêng tư. Mọi người thân, sự kiện và tương tác liên quan sẽ bị xóa sạch."*
  * Yêu cầu nhập chuỗi xác nhận: Ô input yêu cầu gõ chính xác chữ **`XOA`** hoặc gõ đúng địa chỉ email của tài khoản.
  * Nút `Xác nhận xóa`: Bị khóa cứng (`disabled opacity-50 cursor-not-allowed`) cho đến khi chuỗi nhập vào khớp 100%.

---

## 4. MÀN HÌNH 2: FORM GÓP Ý & BÁO LỖI TÍCH HỢP SIDEBAR

### 4.1 Điểm Kích Hoạt Trên Sidebar
Nằm ở chân Sidebar, ngay trên khối User Profile và nút Đăng xuất:
- **Class**: `text-stone-600 hover:text-stone-900 hover:bg-stone-100/80 rounded-xl px-3.5 py-2.5 flex items-center gap-3 transition-colors text-sm font-medium w-full`.
- **Icon**: `MessageSquareHeart` (size 18).
- **Nhãn**: *"Góp ý & Báo lỗi"*.
- **Mobile**: Nút touch target $\ge 48 \times 48\text{px}$ trong Menu điều hướng dưới.

---

### 4.2 Centered Modal Góp Ý & Báo Lỗi
Được căn chính giữa màn hình (`fixed inset-0 z-50 flex items-center justify-center p-4`), nền phủ mờ `bg-black/40 backdrop-blur-sm`:

```
+-------------------------------------------------------------------+
|  [✕]  Góp ý & Báo lỗi cho Memoha                                  |
|       Ý kiến chân thành của bạn giúp chúng tôi hoàn thiện ngôi nhà|
|       ấm cúng này từng ngày.                                      |
|-------------------------------------------------------------------|
|  PHÂN LOẠI *                                                      |
|  (●) 🐞 Lỗi hệ thống    ( ) 🎨 Giao diện UI/UX   ( ) 💡 Tính năng mới |
|                                                                   |
|  TIÊU ĐỀ *                                                        |
|  [ Tóm tắt ngắn gọn vấn đề hoặc ý tưởng của bạn...              ] |
|  * Tối thiểu 5 ký tự, tối đa 120 ký tự                            |
|                                                                   |
|  MÔ TẢ CHI TIẾT *                                                 |
|  +--------------------------------------------------------------+ |
|  | Vui lòng mô tả chi tiết các bước xảy ra lỗi hoặc kỳ vọng...  | |
|  |                                                              | |
|  |                                                    45 / 2000 | |
|  +--------------------------------------------------------------+ |
|                                                                   |
|  ẢNH MINH HỌA (TÙY CHỌN)                                          |
|  +--------------------------------------------------------------+ |
|  | 📷 Kéo thả ảnh vào đây hoặc bấm để chọn ảnh (Tối đa 5MB)      | |
|  | [Ảnh preview: screenshot.png - 1.2MB]                   [ ✕ ]| |
|  +--------------------------------------------------------------+ |
|                                                                   |
|  [Hủy]                                            [ Gửi góp ý 🚀 ]|
+-------------------------------------------------------------------+
```

#### Quy Tắc Tương Tác & Validation:
1. **Radio Group / Segmented Buttons Phân Loại**:
   - `Lỗi hệ thống` (`SYSTEM_BUG`): Active chuyển màu đỏ hồng `bg-rose-50 text-rose-700 border-rose-300`.
   - `Giao diện UI/UX` (`UIUX_ISSUE`): Active chuyển màu tím xanh `bg-indigo-50 text-indigo-700 border-indigo-300`.
   - `Tính năng mới` (`FEATURE_REQUEST`): Active chuyển màu vàng hổ phách `bg-amber-50 text-amber-700 border-amber-300`.
2. **Bộ đếm ký tự trực tiếp**:
   - Vị trí: Góc dưới phải của textarea.
   - Định dạng: `45 / 2000` (đổi màu cam khi $> 1800$ và đỏ khi $= 2000$).
3. **Upload & Xem trước ảnh**:
   - Hỗ trợ định dạng: `PNG`, `JPG`, `WEBP`.
   - Kiểm tra dung lượng: Nếu $> 5\text{MB}$, báo lỗi trực tiếp ngay dưới khung upload: *"Dung lượng ảnh không được vượt quá 5MB. Vui lòng chọn ảnh khác."*
   - Khung xem trước có nút icon `X` đỏ để xóa ảnh đã chọn trước khi gửi.
4. **Trạng thái Gửi (Loading) & Toast Thành Công**:
   - Khi bấm Gửi: Nút chuyển sang `Đang gửi...` kèm spinner, toàn bộ form bị disable chống spam.
   - Thành công: Modal tự đóng trong 0ms, form reset sạch sẽ, hiển thị Toast xanh: *"Cảm ơn bạn đã góp ý! Ý kiến của bạn giúp Memoha ngày càng hoàn thiện hơn."* (tự ẩn sau 4s).
   - Thất bại: Giữ nguyên 100% dữ liệu đã nhập (tiêu đề, mô tả, ảnh), hiển thị banner lỗi đỏ để người dùng bấm thử lại.

---

## 5. MÀN HÌNH 3: BẢNG QUẢN LÝ FEEDBACK KANBAN (/admin/feedbacks)

### 5.1 Bố Cục Kanban 3 Cột (Board Architecture)
Thiết kế theo bố cục 3 cột song song, hỗ trợ cuộn dọc độc lập từng cột `overflow-y-auto max-h-[calc(100vh-220px)]`:

```
+--------------------------------------------------------------------------------------------------------------------+
|  QUẢN TRỊ NỘI DUNG & SẢN PHẨM                                                                                      |
|  Hòm Thư Góp Ý & Báo Lỗi                                           [ 🔍 Tìm feedback... ]  [ Lọc phân loại ▾ ]    |
|  Theo dõi, phân loại và xử lý phản hồi từ người dùng theo thời gian thực.                                          |
|                                                                                                                    |
|  +--------------------------------+ +--------------------------------+ +----------------------------------------+ |
|  | 📥 TIẾP NHẬN MỚI           (5) | | ⏳ ĐANG XỬ LÝ              (2) | | ✅ ĐÃ HOÀN TẤT                    (18) | |
|  |--------------------------------| |--------------------------------| |----------------------------------------| |
|  | +----------------------------+ | | +----------------------------+ | | +------------------------------------+ | |
|  | | [Lỗi hệ thống]         15m | | | | [Giao diện UI/UX]      2h  | | | | [Tính năng mới]               1d | | |
|  | | Nút lưu quà tặng trên iOS  | | | | Lệch khoảng cách thẻ trên  | | | | Cho phép chia sẻ danh sách quà   | | |
|  | | 17 bị che bởi bàn phím ảo  | | | | màn hình iPad Pro 11 inch  | | | | qua Zalo / Facebook Messenger    | | |
|  | |                            | | | |                            | | | |                                  | | |
|  | | 👤 Minh Quân   📎 1 ảnh    | | | | 👤 Lan Nguyễn    💬 1 note | | | | 👤 Hoàng Đăng       💬 2 notes   | | |
|  | +----------------------------+ | | +----------------------------+ | | +------------------------------------+ | |
|  |                                | |                                | |                                        | |
|  | +----------------------------+ | | (Kéo thẻ vào đây để tiếp nhận) | | (Danh sách các phản hồi đã xử lý xong) | |
|  | | [Tính năng mới]         3h | | |                                | |                                        | |
|  | | Thêm tính năng nhắc nhở ly | | |                                | |                                        | |
|  | | cà phê mỗi sáng            | | |                                | |                                        | |
|  | |                            | | |                                | |                                        | |
|  | | 👤 Thu Hà                  | | |                                | |                                        | |
|  | +----------------------------+ | |                                | |                                        | |
|  +--------------------------------+ +--------------------------------+ +----------------------------------------+ |
+--------------------------------------------------------------------------------------------------------------------+
```

---

### 5.2 Cấu Trúc Thẻ Feedback Card Chuẩn Taste
Mỗi thẻ Feedback trên Kanban là một Rich Card bo góc 16px:
- **Kích thước**: Bề ngang 100% cột, đệm lề `p-4`.
- **Nền & Viền**: `bg-white border border-[#EBE7DF] rounded-2xl shadow-xs hover:shadow-md hover:border-stone-300 transition-all duration-200 cursor-pointer`.
- **Thành phần trên thẻ**:
  1. **Header**: Badge phân loại (`bg-rose-50 text-rose-700` / `bg-indigo-50 text-indigo-700` / `bg-amber-50 text-amber-700`) + Thời gian tương đối (`font-mono text-xs text-stone-400`).
  2. **Tiêu đề**: `font-semibold text-stone-900 text-sm line-clamp-2 mt-2 leading-snug`.
  3. **Footer**:
     * Trái: Avatar người gửi nhỏ $24 \times 24\text{px}$ kèm tên in thường thanh nhã `text-xs text-stone-600`.
     * Phải: Icon đính kèm ảnh `Paperclip` (nếu có) và icon ghi chú `MessageSquareText` kèm số lượng ghi chú (nếu Admin đã note).

---

### 5.3 Tương Tác Kéo Thả (Drag & Drop) & Cơ Chế Rollback Thông Minh
- **Khi bắt đầu kéo (`dragstart`)**:
  * Thẻ nhấc nhẹ lên khỏi mặt phẳng: `shadow-xl scale-[1.02] rotate-1 opacity-90 cursor-grabbing`.
  * Cột mục tiêu nhận diện sự kiện `dragover`: Viền cột sáng lên với hiệu ứng `ring-2 ring-[#6C896F]/40 bg-[#6C896F]/5`.
- **Khi thả thẻ vào cột mới (`drop`)**:
  * **Optimistic UI**: Thẻ rơi êm vào cột mới ngay trong 0ms; bộ đếm trên Header của cả 2 cột cập nhật tức thì.
  * Hệ thống phát request ngầm: `PATCH /api/admin/feedbacks/[id]` với `{ status: targetStatus }`.
  * Thành công: Bắn Toast nhỏ góc màn hình *"Đã chuyển phản hồi sang [Tên cột]"*.
- **Xử lý Hoàn tác khi Lỗi (Drag Failure Rollback)**:
  * Nếu request gặp sự cố (mất mạng, server timeout 504, lỗi 500): Thẻ **tự động bay ngược trở lại cột ban đầu (Rollback Animation 300ms cubic-bezier)**.
  * Bộ đếm 2 cột tự động hoàn tác chính xác.
  * Bắn Toast cảnh báo đỏ: *"Không thể cập nhật trạng thái do lỗi kết nối. Thẻ đã được hoàn tác về vị trí cũ."*.

---

### 5.4 Modal Chi Tiết Feedback & Khối Ghi Chú Nội Bộ (Internal Notes)
Khi Admin nhấp chuột (click) vào thẻ trên Kanban, mở Modal chi tiết toàn màn hình:
1. **Thông tin người gửi & Nội dung**: Tên, Email, Ngày giờ chi tiết `DD/MM/YYYY HH:mm:ss`, Tiêu đề và toàn bộ văn bản mô tả (giữ nguyên xuống dòng).
2. **Khung Ảnh Đính Kèm (Lightbox)**: Ảnh thu nhỏ bo góc 12px; bấm vào mở popup phóng to cực đại toàn màn hình để kiểm tra bug hình ảnh.
3. **Dropdown Chuyển Trạng Thái Trực Tiếp**: Cho phép đổi cột ngay trong modal mà không cần kéo thả (tiện cho tablet/mobile).
4. **Khối "Ghi chú nội bộ dành cho Admin" (Internal Notes Block)**:
   - Viền vàng kem nổi bật `bg-[#FFFDF9] border border-[#F4E8D3] rounded-2xl p-4`.
   - Nhãn bảo mật rõ nét: `🔒 Chỉ Quản trị viên mới thấy ghi chú này, không gửi cho người dùng`.
   - Textarea nhập tiến độ xử lý, link commit/ticket dev, nguyên nhân gốc.
   - Nút `Lưu ghi chú`: Hiển thị thời gian cập nhật gần nhất `Cập nhật lúc 15:30 04/11/2026 bởi Admin Hoàng Đăng`.

---

## 6. MÃ NGUỒN TAILWIND CSS & COMPONENT BLUEPRINTS CHO DEVELOPER

### 6.1 Component Thẻ Kanban (`FeedbackKanbanCard.tsx`)
```tsx
import React from 'react';
import { Paperclip, MessageSquareText } from 'lucide-react';

interface FeedbackCardProps {
  id: string;
  category: 'SYSTEM_BUG' | 'UIUX_ISSUE' | 'FEATURE_REQUEST';
  categoryLabel: string;
  title: string;
  userName: string;
  timeAgo: string;
  hasAttachment: boolean;
  hasInternalNotes: boolean;
  onClick: () => void;
  onDragStart: (e: React.DragEvent) => void;
}

const categoryStyles = {
  SYSTEM_BUG: 'bg-rose-50 text-rose-700 border-rose-200/80',
  UIUX_ISSUE: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
  FEATURE_REQUEST: 'bg-amber-50 text-amber-700 border-amber-200/80',
};

export const FeedbackKanbanCard: React.FC<FeedbackCardProps> = ({
  id,
  category,
  categoryLabel,
  title,
  userName,
  timeAgo,
  hasAttachment,
  hasInternalNotes,
  onClick,
  onDragStart,
}) => {
  return (
    <article
      draggable
      onDragStart={onDragStart}
      onClick={onClick}
      className="group relative bg-white p-4 rounded-2xl border border-[#EBE7DF] shadow-[0_2px_8px_-2px_rgba(0,0,0,0.03)] hover:shadow-md hover:border-stone-300 hover:-translate-y-0.5 transition-all duration-200 cursor-grab active:cursor-grabbing flex flex-col justify-between mb-3"
    >
      <div>
        {/* Top: Category Tag & Time */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${categoryStyles[category]}`}>
            {categoryLabel}
          </span>
          <time className="text-[11px] font-mono text-stone-400">{timeAgo}</time>
        </div>

        {/* Content: Title 2-lines clamp */}
        <h4 className="font-semibold text-stone-900 text-sm leading-snug line-clamp-2 group-hover:text-[#6C896F] transition-colors">
          {title}
        </h4>
      </div>

      {/* Footer: User & Indicators */}
      <div className="mt-3 pt-2.5 border-t border-stone-100 flex items-center justify-between text-xs text-stone-500">
        <div className="flex items-center gap-1.5">
          <div className="w-5 h-5 rounded-full bg-stone-100 text-stone-600 font-bold flex items-center justify-center text-[10px]">
            {userName.charAt(0)}
          </div>
          <span className="font-medium text-stone-600 truncate max-w-[120px]">{userName}</span>
        </div>

        <div className="flex items-center gap-2 text-stone-400">
          {hasAttachment && <Paperclip className="w-3.5 h-3.5 text-stone-400" title="Có ảnh đính kèm" />}
          {hasInternalNotes && <MessageSquareText className="w-3.5 h-3.5 text-amber-600" title="Có ghi chú nội bộ" />}
        </div>
      </div>
    </article>
  );
};
```

---

### 6.2 Component Modal Góp Ý Chân Sidebar (`SidebarFeedbackModal.tsx`)
```tsx
import React, { useState } from 'react';
import { X, Image as ImageIcon, Loader2, Sparkles, AlertCircle } from 'lucide-react';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessToast: (msg: string) => void;
}

export const SidebarFeedbackModal: React.FC<FeedbackModalProps> = ({ isOpen, onClose, onSuccessToast }) => {
  const [category, setCategory] = useState<'SYSTEM_BUG' | 'UIUX_ISSUE' | 'FEATURE_REQUEST'>('SYSTEM_BUG');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Dung lượng ảnh không được vượt quá 5MB. Vui lòng chọn ảnh khác.');
      return;
    }
    setErrorMsg(null);
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 5) {
      setErrorMsg('Vui lòng nhập tiêu đề tối thiểu 5 ký tự.');
      return;
    }
    if (description.trim().length < 10) {
      setErrorMsg('Vui lòng mô tả chi tiết tối thiểu 10 ký tự.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const formData = new FormData();
      formData.append('category', category);
      formData.append('title', title.trim());
      formData.append('description', description.trim());
      if (imageFile) formData.append('attachment', imageFile);

      const res = await fetch('/api/feedback', { method: 'POST', body: formData });
      if (!res.ok) throw new Error('Không thể gửi phản hồi.');

      onClose();
      onSuccessToast('Cảm ơn bạn đã góp ý! Ý kiến của bạn giúp Memoha ngày càng hoàn thiện hơn.');
    } catch (err: any) {
      setErrorMsg('Không thể gửi góp ý lúc này. Vui lòng kiểm tra lại kết nối mạng.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-stone-200/80 relative overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-xl font-serif font-bold text-stone-900 tracking-tight flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#6C896F]" />
              Góp ý & Báo lỗi cho Memoha
            </h3>
            <p className="text-xs text-stone-500 mt-1">
              Ý kiến chân thành của bạn giúp chúng tôi hoàn thiện ngôi nhà ấm cúng này từng ngày.
            </p>
          </div>
          <button onClick={onClose} className="p-1 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Segmented Category Buttons */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5 uppercase tracking-wider">Phân loại *</label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setCategory('SYSTEM_BUG')}
                className={`py-2 px-2.5 rounded-xl text-xs font-semibold border transition-all ${
                  category === 'SYSTEM_BUG' ? 'bg-rose-50 text-rose-700 border-rose-300 shadow-xs' : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                }`}
              >
                🐞 Lỗi hệ thống
              </button>
              <button
                type="button"
                onClick={() => setCategory('UIUX_ISSUE')}
                className={`py-2 px-2.5 rounded-xl text-xs font-semibold border transition-all ${
                  category === 'UIUX_ISSUE' ? 'bg-indigo-50 text-indigo-700 border-indigo-300 shadow-xs' : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                }`}
              >
                🎨 Giao diện UI/UX
              </button>
              <button
                type="button"
                onClick={() => setCategory('FEATURE_REQUEST')}
                className={`py-2 px-2.5 rounded-xl text-xs font-semibold border transition-all ${
                  category === 'FEATURE_REQUEST' ? 'bg-amber-50 text-amber-700 border-amber-300 shadow-xs' : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                }`}
              >
                💡 Tính năng mới
              </button>
            </div>
          </div>

          {/* Title */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1 uppercase tracking-wider">Tiêu đề *</label>
            <input
              type="text"
              value={title}
              maxLength={120}
              placeholder="Tóm tắt ngắn gọn vấn đề hoặc ý tưởng của bạn..."
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-[#6C896F]/20 focus:border-[#6C896F] text-stone-900"
            />
          </div>

          {/* Description */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider">Mô tả chi tiết *</label>
              <span className="text-[11px] font-mono text-stone-400">{description.length}/2000</span>
            </div>
            <textarea
              rows={4}
              value={description}
              maxLength={2000}
              placeholder="Vui lòng mô tả chi tiết các bước xảy ra lỗi hoặc kỳ vọng của bạn..."
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-[#6C896F]/20 focus:border-[#6C896F] text-stone-900 resize-none"
            />
          </div>

          {/* Attachment Upload / Preview */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1 uppercase tracking-wider">Ảnh minh họa (tùy chọn)</label>
            {previewUrl ? (
              <div className="relative inline-block border border-stone-200 rounded-xl p-1 bg-stone-50">
                <img src={previewUrl} alt="Preview" className="h-20 w-auto rounded-lg object-cover" />
                <button
                  type="button"
                  onClick={() => { setImageFile(null); setPreviewUrl(null); }}
                  className="absolute -top-2 -right-2 bg-rose-600 text-white p-1 rounded-full shadow-md hover:bg-rose-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <label className="flex items-center justify-center gap-2 border border-dashed border-stone-300 rounded-xl py-3 px-4 cursor-pointer hover:bg-stone-50 transition-colors text-stone-500 text-xs">
                <ImageIcon className="w-4 h-4 text-stone-400" />
                <span>Chọn ảnh đính kèm (Tối đa 5MB)</span>
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleFileChange} className="hidden" />
              </label>
            )}
          </div>

          {/* Buttons */}
          <div className="pt-2 flex items-center justify-end gap-3">
            <button type="button" onClick={onClose} disabled={loading} className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-100 transition-colors">
              Hủy
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 rounded-xl bg-[#6C896F] hover:bg-[#58735B] text-white text-xs font-semibold shadow-xs flex items-center gap-2 transition-all active:scale-[0.98] disabled:opacity-60"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              <span>{loading ? 'Đang gửi...' : 'Gửi góp ý'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
```

---

## 7. TIÊU CHÍ NGHIỆM THU CHI TIẾT (DEVELOPER & QA CHECKLIST)

| Mã AC | Khu Vực Kiểm Tra | Tiêu Chí Đạt (Pass Criteria) | Trạng Thái |
| :--- | :--- | :--- | :---: |
| **AC-01** | Bảng `/admin/users` | Đủ 7 cột: Avatar/Tên, Email, Ngày tham gia, Vai trò, Trạng thái, Kebab menu; phân trang 10 users/trang. | Ready |
| **AC-02** | Toolbar `/admin/users` | Debounce 300ms tìm theo Tên/Email, 2 dropdown lọc Trạng thái/Vai trò, empty state chuẩn khi 0 kết quả. | Ready |
| **AC-03** | Slide-over Drawer | Trượt từ mép phải 300ms, backdrop blur, hiển thị phiên login gần nhất (`dbo.[session]`) và số lượng CRM (Read-only). | Ready |
| **AC-04** | An toàn Khóa/Mở khóa | Nút Khóa/Mở khóa cập nhật tức thì, vô hiệu hóa nút tự khóa chính mình và Last Admin. | Ready |
| **AC-05** | Modal Xóa 2 Pha | Nền mờ sâu `backdrop-blur-md`, bắt buộc gõ `XOA` hoặc email mới mở nút xóa, chuyển `DELETION_PENDING`. | Ready |
| **AC-06** | Nút Góp ý Sidebar | Hiển thị cạnh nút Đăng xuất trên cả Desktop & Mobile, touch target $\ge 44\text{px}$. | Ready |
| **AC-07** | Form Góp ý Modal | Phân loại 3 nhóm, giới hạn tiêu đề 5–120 ký tự, mô tả 10–2000 ký tự có counter, upload ảnh tối đa 5MB có preview và xóa. | Ready |
| **AC-08** | Gửi Góp ý & Toast | Nút chuyển spinner `Đang gửi...`, toast cảm ơn màu xanh 4s, giữ nguyên nội dung nếu lỗi mạng. | Ready |
| **AC-09** | Bảng Kanban 3 Cột | 3 cột (`Tiếp nhận mới`, `Đang xử lý`, `Đã hoàn tất`) với header đếm số lượng, thẻ card bo góc 16px. | Ready |
| **AC-10** | Kéo thả Kanban | Hiệu ứng kéo (`rotate-1`, `cursor-grabbing`), highlight cột đích, cập nhật Optimistic, **tự động Rollback mượt mà khi API lỗi**. | Ready |
| **AC-11** | Modal Chi tiết Feedback| Xem toàn bộ nội dung, Lightbox phóng to ảnh, Textarea Ghi chú nội bộ cho Admin có nhãn bảo mật. | Ready |
| **AC-12** | Middleware Route Guard | Chặn hoàn toàn người dùng chưa đăng nhập hoặc không phải `CATALOG_ADMIN` truy cập `/admin/*` và `/api/admin/*`. | Ready |

---
**Tài liệu này là đặc tả giao diện chính thức được bàn giao cho Developer và QA để triển khai SPRINT-03.**
