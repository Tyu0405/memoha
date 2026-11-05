# ĐẶC TẢ THIẾT KẾ UI/UX: MÀN HÌNH QUẢN LÝ TÀI KHOẢN NGƯỜI DÙNG (ADMIN ACCOUNT MANAGEMENT)

- **Mã công việc (Linear Issue)**: [NHA-27 (ADMIN-ACCOUNTS-UX · Thiết kế màn hình quản lý tài khoản)](https://linear.app/hoangdn/issue/NHA-27/admin-accounts-ux-thiet-ke-man-hinh-quan-ly-tai-khoan)
- **Thuộc Epic**: [NHA-23 (ADMIN-ACCOUNTS · Màn hình quản lý tài khoản người dùng)](https://linear.app/hoangdn/issue/NHA-23/admin-accounts-man-hinh-quan-ly-tai-khoan-nguoi-dung)
- **Tài liệu căn cứ nghiệp vụ**: `docs/specs/SPEC-ADMIN-ACCOUNT-MANAGEMENT.md` (BA Spec v1.0, 30 ACs, 7 User Stories)
- **Phân quyền truy cập (RBAC)**: Chỉ dành riêng cho Quản trị viên hệ thống (`app_role === 'CATALOG_ADMIN'`)
- **Quy chuẩn thiết kế**: Emil Kowalski UI Polish (`emil-design-eng`), Apple Human Interface Guidelines (`apple-design`), W3C WCAG 2.1 AA

---

## 1. TỔNG QUAN & TRIẾT LÝ THIẾT KẾ (EMOTIONAL & SAFE ADMIN EXPERIENCE)

### 1.1 Triết Lý Thiết Kế: "Quản Trị Ấm Áp, Trách Nhiệm & An Toàn Tuyệt Đối"
Giao diện quản trị tài khoản người dùng trong Memoha không chỉ là một bảng dữ liệu khô cứng mà là công cụ để bảo vệ sự bình yên, quyền riêng tư và trải nghiệm của từng gia đình, người thương trong khu vườn Memoha:
1. **Ấm áp & Nhất quán với Memoha (Warm-Minimalist Design)**: Kế thừa trọn vẹn ngôn ngữ thiết kế từ trang Quản trị Danh mục quà tặng (`DESIGN-GIFT-CATALOG-ADMIN.md` / NHA-22) với tone màu giấy mộc ấm áp, typography thanh lịch, các góc bo tròn (`rounded-2xl / rounded-3xl`) và khoảng thở rộng rãi.
2. **Read-only Account Profile (Không Vượt Quyền Nghiệp Vụ)**:
   - Hồ sơ người dùng trong Drawer được thiết kế **hoàn toàn ở chế độ xem (Read-only)**.
   - **Tuyệt đối không có**: Chức năng đổi vai trò (Role editing), đổi email, đổi mật khẩu, cấp lại token hay đóng giả người dùng (Impersonation). Mọi hành động can thiệp vào tài khoản được giới hạn nghiêm ngặt ở 2 tác vụ vận hành: Khóa/Mở khóa tài khoản vi phạm và Tiếp nhận xóa tài khoản theo yêu cầu bảo vệ quyền riêng tư.
3. **Cơ Chế Bảo Vệ Kép Bất Biến (Zero Self-Harm & Last-Admin Guard)**:
   - **Tự bảo vệ (Self-Protection)**: Admin đang đăng nhập không bao giờ có thể tự khóa hoặc tự xóa tài khoản của chính mình.
   - **Bảo vệ Quản trị viên cuối cùng (Last-Admin Guard)**: Không thể khóa hoặc xóa Quản trị viên duy nhất còn lại của hệ thống, triệt tiêu hoàn toàn nguy cơ mất quyền quản trị.
4. **Quy Trình Xóa An Toàn 2 Pha (DELETION_PENDING Lifecycle)**:
   - Tuyệt đối không xóa thô tức thì (Hard-delete); yêu cầu nhập đúng email để xác nhận và chuyển sang trạng thái `DELETION_PENDING` trước khi dọn dẹp dữ liệu theo đúng vòng đời tài khoản Memoha.
5. **Minh Bạch Ranh Giới Kỹ Thuật (SA Boundaries)**:
   - Xác định rõ ràng dữ liệu phiên làm việc từ Better-Auth `dbo.[session]` (phiên active) khác với nhật ký toàn diện (Login Audit Trail); số lượng sự kiện/người thân cross-tenant cần contract an toàn từ SA.

---

## 2. BỐ CỤC TỔNG THỂ TRANG QUẢN TRỊ TÀI KHOẢN (/admin/accounts)

### 2.1 Wireframe Toàn Trang Desktop (1185px+)

```
+----------------------------------------------------------------------------------------------------------------------+
| [Logo] Memoha                                                                                  [👁️ Privacy Shield]  |
|----------------------------------------------------------------------------------------------------------------------|
| [Sidebar]          QUẢN TRỊ HỆ THỐNG                                                                                 |
| 🎁 Danh mục quà     Quản lý người dùng                                                                               |
| 👥 Tài khoản        Theo dõi, quản trị tài khoản và bảo vệ an toàn cho cộng đồng Memoha.                              |
|                                                                                                                      |
|                    +------------------------+ +------------------------+ +-----------------------------+             |
|                    | TỔNG TÀI KHOẢN         | | NGƯỜI DÙNG MỚI TUẦN NÀY| | ĐANG KHÓA                   |             |
|                    | 42                     | | 8                      | | 2                           |             |
|                    | Tất cả tài khoản       | | Từ Thứ Hai tuần này    | | Tài khoản bị tạm ngưng      |             |
|                    +------------------------+ +------------------------+ +-----------------------------+             |
|                                                                                                                      |
|                    +-----------------------------------------------------------------------------------------------+ |
|                    | [🔍 Tìm kiếm theo tên hoặc email...]    [Trạng thái: Tất cả ▾]   [Vai trò: Tất cả ▾]          | |
|                    +-----------------------------------------------------------------------------------------------+ |
|                                                                                                                      |
|                    +-----------------------------------------------------------------------------------------------+ |
|                    | NGƯỜI DÙNG             | EMAIL                 | NGÀY THAM GIA | VAI TRÒ      | TRẠNG THÁI | THAO TÁC | |
|                    |------------------------+-----------------------+---------------+--------------+------------+----------| |
|                    | [Avatar] Hoàng Đặng    | hoang@memoha.app      | 28/10/2026    | [Admin]      | [Hoạt động]| [ ⋮ ]    | |
|                    |          (Bạn)         | 🛡️ Đã xác minh        |               | (Tím)        | (Xanh)     |          | |
|                    |------------------------+-----------------------+---------------+--------------+------------+----------| |
|                    | [Avatar] Lan Nguyễn    | lan.nguyen@gmail.com  | 30/10/2026    | [Thành viên] | [Hoạt động]| [ ⋮ ]    | |
|                    |                        | 🛡️ Đã xác minh        |               | (Xanh xám)   | (Xanh)     |          | |
|                    |------------------------+-----------------------+---------------+--------------+------------+----------| |
|                    | [Avatar] Tuấn Minh     | tuan.minh@outlook.com | 01/11/2026    | [Thành viên] | [Đã khóa]  | [ ⋮ ]    | |
|                    |                        | 🛡️ Đã xác minh        |               | (Xanh xám)   | (Đỏ mờ)    |          | |
|                    |------------------------+-----------------------+---------------+--------------+------------+----------| |
|                    | [Avatar] Mai Anh       | maianh.test@gmail.com | 02/11/2026    | [Thành viên] | [Chờ xóa]  | [ ⋮ ]    | |
|                    |                        | Chưa xác minh         |               | (Xanh xám)   | (Cam)      |          | |
|                    +-----------------------------------------------------------------------------------------------+ |
|                    Hiển thị 1–10 trên 42 người dùng                      [← Trước]  [ 1 ]  [ 2 ]  [ 3 ]  [Sau →]     |
+----------------------------------------------------------------------------------------------------------------------+
```

---

## 3. ĐẶC TẢ CHI TIẾT CÁC THÀNH PHẦN GIAO DIỆN

### 3.1 Header Trang & Hệ Thống 3 Thẻ Thống Kê Tổng Quan (Summary Stats Cards)
- **Header Section**:
  - Eyebrow: `QUẢN TRỊ HỆ THỐNG` (font size 11px, tracking-widest, uppercase, màu xanh mầm cây đậm `text-emerald-700 dark:text-emerald-400`).
  - Heading 1: **"Quản lý người dùng"** (font serif thanh lịch, `text-2xl md:text-3xl font-semibold text-stone-900 dark:text-stone-100`).
  - Subtitle: *"Theo dõi, quản trị tài khoản và bảo vệ an toàn cho cộng đồng Memoha."* (`text-sm text-stone-500`).
- **3 Thẻ Thống Kê (Stats Cards Grid)**:
  - Bố cục: 3 cột đều nhau trên Desktop (`grid-cols-3 gap-5`), xếp chồng 1 cột trên Mobile 375px (`grid-cols-1 gap-3`).
  - Thẻ được thiết kế bo tròn mượt mà (`rounded-2xl border border-stone-200/70 bg-white/80 dark:bg-stone-900/60 p-5 shadow-xs backdrop-blur-xs`).
  - **Thẻ 1 - Tổng tài khoản (`AC-01.3`)**:
    - Nhãn: `TỔNG TÀI KHOẢN`
    - Số liệu: `COUNT(*)` từ bảng `dbo.[user]` (hiển thị font số lớn `text-3xl font-bold text-stone-900`).
    - Phụ đề: *"Tất cả tài khoản trong hệ thống"*.
    - Icon minh họa: Biểu tượng nhóm người dùng màu xanh ngọc (`UsersIcon`).
  - **Thẻ 2 - Người dùng mới tuần này (`AC-01.3`, `AC-01.4`)**:
    - Nhãn: `NGƯỜI DÙNG MỚI TUẦN NÀY`
    - **Quy tắc tính toán chuẩn mực**: Xác định mốc thời gian từ `00:00:00.000` ngày Thứ Hai của tuần hiện tại (theo múi giờ địa phương `Asia/Ho_Chi_Minh` UTC+7) đến thời điểm hiện tại:
      `createdAt >= startOfCurrentWeekMonday`.
    - Phụ đề: *"Từ Thứ Hai tuần này"*.
    - Icon minh họa: Biểu tượng mầm cây / người dùng mới màu xanh lá (`UserPlusIcon`).
  - **Thẻ 3 - Đang khóa (`AC-01.3`)**:
    - Nhãn: `ĐANG KHÓA`
    - Số liệu: Đếm số lượng tài khoản có trạng thái `account_status = 'DISABLED'`.
    - Phụ đề: *"Tài khoản bị tạm ngưng"*.
    - Icon minh họa: Biểu tượng ổ khóa màu hổ phách / đất nung (`LockClosedIcon`).

---

### 3.2 Thanh Công Cụ Tìm Kiếm & Bộ Lọc Đa Tiêu Chí (Toolbar, Search & Filters)
- **Vị trí**: Nằm ngay trên bảng dữ liệu, tạo thành khối điều khiển liền mạch.
- **Thành phần**:
  1. **Ô Tìm Kiếm (`Search Input - AC-02.1`)**:
     - Chiếm tỷ trọng lớn (`flex-1 min-w-[280px]`).
     - Placeholder: *"Tìm kiếm theo tên hoặc email..."*
     - Icon kính lúp ở đầu ô, nút xóa nhanh `×` ở cuối ô khi có ký tự nhập.
     - **Thuật toán tìm kiếm**: Không phân biệt chữ hoa/thường (case-insensitive), chuẩn hóa tiếng Việt có dấu và không dấu (`normalizeSearchQuery`), hỗ trợ tìm khớp từng phần trên cả trường Tên (`name`) và Email (`email`).
     - **Debounce**: 300ms giảm tải truy vấn server khi gõ liên tục.
  2. **Bộ Lọc Trạng Thái (`Status Filter - AC-02.2`)**:
     - Dropdown select bo góc mềm mại:
       - `Tất cả trạng thái` (`ALL` - Mặc định)
       - `Đang hoạt động` (`ACTIVE`)
       - `Đã khóa` (`DISABLED`)
       - `Đang chờ xóa` (`DELETION_PENDING`)
       - `Chưa kích hoạt` (`PENDING_ONBOARDING` - gồm PENDING_EMAIL, PENDING_CONSENT theo đề xuất PO-Q2)
  3. **Bộ Lọc Vai Trò (`Role Filter - AC-02.3`)**:
     - Dropdown select bo góc:
       - `Tất cả vai trò` (`ALL` - Mặc định)
       - `Thành viên` (`USER`)
       - `Quản trị viên` (`CATALOG_ADMIN`)
- **Đồng Bộ URL Query Parameters & Reset Trang (`AC-02.4`, `AC-03.5`)**:
  - URL biểu diễn đầy đủ trạng thái: `/admin/accounts?page=1&search=lan&status=ACTIVE&role=ALL`.
  - **Quy tắc Reset**: Bất kỳ thay đổi nào ở ô tìm kiếm hoặc dropdown lọc đều tự động đặt lại số trang về trang 1 (`page=1`).
  - **Bảo toàn khi chuyển trang**: Bấm sang trang 2, 3... bảo toàn 100% từ khóa và các bộ lọc đang chọn.
- **Trạng Thái Rỗng Do Bộ Lọc (`Empty Filter State - AC-02.5`)**:
  - Khi không tìm thấy tài khoản nào khớp: Hiển thị icon Kính lúp ấm áp, tiêu đề *"Không tìm thấy tài khoản nào phù hợp"*, mô tả *"Thử thay đổi từ khóa tìm kiếm hoặc đặt lại các bộ lọc"* cùng nút CTA nổi bật `Xóa bộ lọc` (đưa toàn bộ về mặc định).

---

### 3.3 Bảng Danh Sách Tài Khoản & Phân Trang (Data Table & Pagination)

#### A. Cấu Trúc Bảng Dữ Liệu (`AC-03.1, AC-03.2`)
| Cột | Dữ liệu hiển thị | Chi tiết trình bày & Styling |
| :--- | :--- | :--- |
| **Người dùng** | Avatar + Tên hiển thị | - **Avatar**: Kích thước 40×40px, bo tròn `rounded-full`. Nếu có ảnh thật: load ảnh an toàn `referrerPolicy="no-referrer"`. Nếu không có ảnh hoặc ảnh lỗi: hiển thị khung tròn chứa chữ cái đầu (Initials) với nền pastel dịu nhẹ (ví dụ: "HĐ" cho Hoàng Đặng).<br>- **Tên hiển thị**: Font medium, màu stone-900. Nếu dòng đó chính là Admin đang đăng nhập: gắn thêm badge phụ nhỏ gọn `(Bạn)` (`bg-emerald-100 text-emerald-800 text-[10px] px-1.5 py-0.5 rounded-md font-semibold ml-2`). |
| **Email** | Địa chỉ email + Trạng thái verify | - Font monospace sạch sẽ, dễ đọc.<br>- Nếu `emailVerified = true`: Icon khiên xanh tích nhỏ hoặc badge nhã nhặn *"Đã xác minh"*. Nếu chưa verify: nhãn xám *"Chưa xác minh"*. |
| **Ngày tham gia** | Ngày tạo tài khoản | Định dạng chuẩn thân thiện: `DD/MM/YYYY` (ví dụ: `28/10/2026`). |
| **Vai trò** | `app_role` | - `USER`: Badge màu xanh xám nhạt (`bg-stone-100 text-stone-700 border-stone-200`) với nhãn *"Thành viên"*.<br>- `CATALOG_ADMIN`: Badge màu tím pastel hoàng gia (`bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300`) với nhãn *"Quản trị viên"*. |
| **Trạng thái** | `account_status` | - `ACTIVE`: Badge xanh lá mầm cây (`bg-emerald-50 text-emerald-700 border-emerald-200`) có chấm tròn xanh nhịp thở nhãn *"Hoạt động"*.<br>- `DISABLED`: Badge đỏ đất nung mờ (`bg-rose-50 text-rose-700 border-rose-200`) nhãn *"Đã khóa"*.<br>- `DELETION_PENDING`: Badge màu cam đất (`bg-amber-50 text-amber-800 border-amber-200`) nhãn *"Chờ xóa"*.<br>- `PENDING_ONBOARDING`: Badge vàng nhạt nhãn *"Chưa kích hoạt"*. |
| **Thao tác** | Nút Kebab Menu | Nút icon 3 chấm dọc (`⋮`), kích thước 36×36px, hover nền `bg-stone-100`, click mở Dropdown Menu ngữ cảnh. |

#### B. Phân Trang Chuẩn Mực 10 Tài Khoản / Trang (`AC-03.3, AC-03.4`)
- **Quy mô trang cố định**: `pageSize = 10`, đồng bộ hoàn toàn với tiền lệ trang Admin Catalog (`NHA-22`) và Wishlist người dùng (`NHA-12`).
- **Counter rõ ràng**: `Hiển thị 1–10 trên tổng số 42 người dùng`.
- **Nút điều hướng**:
  - Nút `← Trước`: Tự động `disabled` (`opacity-50 cursor-not-allowed aria-disabled="true"`) khi đang ở Trang 1.
  - Các nút số trang `[ 1 ] [ 2 ] ... [ N ]`: Bấm trực tiếp để chuyển trang, trang hiện tại nổi bật với nền màu `primary` chữ trắng và cờ `aria-current="page"`.
  - Nút `Sau →`: Tự động `disabled` khi đang ở Trang cuối cùng.
  - Khi tổng số tài khoản $le 10$: Thanh phân trang hiển thị tĩnh hoặc ẩn nút số trang để tránh thừa thãi.

---

### 3.4 Menu Hành Động Kebab Dòng & Quy Tắc Bảo Vệ Kép (Row Actions Menu)

#### A. Cấu Trúc Menu Ngữ Cảnh (`AC-04.1`)
Khi admin click vào nút Kebab (`⋮`) trên một dòng tài khoản, menu xổ xuống hiển thị các lựa chọn:
1. **👁️ Xem chi tiết**: Mở Drawer chi tiết hồ sơ người dùng (luôn luôn khả dụng cho mọi tài khoản).
2. **🔒 Khóa tài khoản**: Chỉ hiển thị khi tài khoản đang ở trạng thái `ACTIVE`. Click mở Modal xác nhận khóa.
3. **🔓 Mở khóa tài khoản**: Chỉ hiển thị khi tài khoản đang ở trạng thái `DISABLED`. Click mở Modal xác nhận mở khóa.
4. **🗑️ Xóa tài khoản**: Hiển thị với chữ màu đỏ cảnh báo (`text-rose-600`). Click mở Modal cảnh báo xóa an toàn.

#### B. Hiện Thực Hóa Quy Tắc Bảo Vệ Kép (Self-Protection & Last-Admin Guard - `AC-07.1, AC-07.2`)
```
+-------------------------------------------------------------------------+
| QUY TẮC 1: SELF-PROTECTION (BẢO VỆ CHÍNH BẢN THÂN ADMIN ĐANG ĐĂNG NHẬP) |
| - Điều kiện: targetUser.id === currentAdmin.id                          |
| - Hiển thị menu Kebab:                                                  |
|   • [👁️ Xem chi tiết        ] -> Hoạt động bình thường                  |
|   • [🔒 Khóa tài khoản (🔒)  ] -> VÔ HIỆU HÓA (Disabled, xám mờ)        |
|   • [🗑️ Xóa tài khoản (🔒)   ] -> VÔ HIỆU HÓA (Disabled, xám mờ)        |
| - Tooltip giải thích: "Bạn không thể tự khóa hoặc xóa tài khoản của    |
|   chính mình để tránh mất quyền truy cập hệ thống."                     |
+-------------------------------------------------------------------------+
| QUY TẮC 2: LAST-ADMIN GUARD (BẢO VỆ QUẢN TRỊ VIÊN DUY NHẤT CỦA HỆ THỐNG)|
| - Điều kiện: targetUser.app_role === 'CATALOG_ADMIN' &&                 |
|              totalActiveAdminsCount <= 1                                |
| - Hiển thị menu Kebab:                                                  |
|   • [👁️ Xem chi tiết        ] -> Hoạt động bình thường                  |
|   • [🔒 Khóa tài khoản (⚠️)  ] -> VÔ HIỆU HÓA (Disabled, xám mờ)        |
|   • [🗑️ Xóa tài khoản (⚠️)   ] -> VÔ HIỆU HÓA (Disabled, xám mờ)        |
| - Tooltip giải thích: "Không thể khóa hoặc xóa Quản trị viên duy nhất   |
|   còn lại. Hệ thống bắt buộc phải có ít nhất 1 Quản trị viên hoạt động."|
+-------------------------------------------------------------------------+
```

---

### 3.5 Drawer Chi Tiết Người Dùng (Read-Only User Detail Drawer - `AC-04.2..04.5`)

Drawer trượt êm dịu từ mép phải màn hình (`translate-x-full → 0` trong 300ms), phủ nền mờ `backdrop-blur-sm bg-black/30`, độ rộng cố định `520px` trên Desktop và `100%` trên Mobile 375px.

```
+-------------------------------------------------------------------------+
| [✕ Đóng]  Hồ sơ người dùng                                              |
|           Thông tin chi tiết tài khoản và lịch sử hoạt động             |
|-------------------------------------------------------------------------|
| (Vùng cuộn nội dung mượt mà)                                            |
|                                                                         |
| [  Avatar lớn  ]  HOÀNG ĐẶNG                           [Admin - Tím]    |
| [  64×64px     ]  hoang@memoha.app                     [Hoạt động - Xanh]|
|                   ID: usr_8f3a9c... [📋 Copy]                           |
|                                                                         |
| ── 1. THÔNG TIN TÀI KHOẢN (READ-ONLY) ────────────────────────────────── |
| • Trạng thái xác thực email: 🛡️ Đã xác minh (Verified)                  |
| • Ngày tạo tài khoản: 28/10/2026 14:32                                   |
| • Lần cập nhật hồ sơ gần nhất: 01/11/2026 09:15                         |
| • Phương thức đăng nhập: Email / Mật khẩu Better-Auth                   |
| ℹ️ Toàn bộ thông tin tài khoản ở chế độ chỉ đọc để bảo vệ danh tính.    |
|                                                                         |
| ── 2. HOẠT ĐỘNG ĐĂNG NHẬP (ACTIVE SESSIONS) ──────────────────────────── |
| • Thời điểm hoạt động gần nhất: 10 phút trước (02/11/2026 23:45)         |
| • Thiết bị & Trình duyệt: Chrome 130.0 / Windows 11                     |
| • Địa chỉ IP phiên làm việc: 14.161.xx.xx (TP. Hồ Chí Minh)             |
| ℹ️ Dữ liệu lấy từ phiên hoạt động (dbo.session). Chưa hỗ trợ audit log.  |
|                                                                         |
| ── 3. THỐNG KÊ SỬ DỤNG ỨNG DỤNG (USAGE METRICS) ──────────────────────── |
| +------------------------------------+ +------------------------------+ |
| | [👥 Icon] 12 người thương đã lưu   | | [📅 Icon] 8 sự kiện kỷ niệm  | |
| +------------------------------------+ +------------------------------+ |
| ℹ️ Số liệu tổng hợp phục vụ hỗ trợ người dùng và quản trị hệ thống.     |
|-------------------------------------------------------------------------|
| (Sticky Footer cố định đáy Drawer)                                      |
| [ Đóng (Esc) ]                  [ 🔒 Khóa tài khoản ] [ 🗑️ Xóa tài khoản]|
+-------------------------------------------------------------------------+
```

#### Quy Chuẩn Đặc Biệt Cho Drawer:
- **Nguyên tắc Read-only tuyệt đối**: Không có bất kỳ ô `<input>`, nút đổi mật khẩu hay công tắc phân quyền nào.
- **Copy UUID nhanh**: Bên cạnh ID tài khoản có nút copy nhỏ, click vào hiển thị icon tích xanh `Copied` trong 2 giây.
- **Tương tác thoát chuẩn mực**: Đóng bằng phím `Escape`, click ra vùng backdrop ngoài, hoặc bấm nút `✕` trên header.

---

### 3.6 Các Modal Xác Nhận Hành Động Nguy Hiểm (Confirmation Modals)

#### A. Modal Khóa Tài Khoản (`AC-05.1, AC-05.2`)
- **Tiêu đề**: *"Khóa tài khoản người dùng?"*
- **Visual**: Icon ổ khóa màu hổ phách/cam trong vòng tròn viền mềm.
- **Nội dung cảnh báo**:
  *"Tài khoản của **[Tên người dùng]** ([Email]) sẽ bị khóa ngay lập tức. Mọi phiên đăng nhập hiện tại sẽ bị thu hồi và người dùng này sẽ không thể tiếp tục truy cập ứng dụng cho đến khi được mở khóa."*
- **Hành động**:
  - Nút `Hủy bỏ` (`variant="outline"`, đóng modal, không có tác dụng phụ).
  - Nút `Xác nhận khóa` (`variant="destructive"`, màu cam đậm/đỏ).
- **Phản hồi sau khi khóa thành công**:
  - Modal đóng lại, hiển thị Toast xanh mầm cây: *"Đã khóa tài khoản [Tên người dùng] thành công."*
  - Dòng tài khoản trên bảng lập tức cập nhật status badge sang *"Đã khóa"* (`DISABLED`).
  - Menu Kebab của dòng đó tự động đổi từ "Khóa tài khoản" sang "Mở khóa tài khoản".

#### B. Modal Mở Khóa Tài Khoản (`AC-05.3, AC-05.4`)
- **Tiêu đề**: *"Mở khóa tài khoản người dùng?"*
- **Visual**: Icon mở khóa màu xanh lá mầm cây (`emerald`).
- **Nội dung thông báo**:
  *"Khôi phục trạng thái hoạt động cho tài khoản **[Tên người dùng]** ([Email]). Người dùng sẽ có thể đăng nhập và tiếp tục sử dụng ứng dụng bình thường."*
- **Hành động**:
  - Nút `Hủy bỏ`.
  - Nút `Mở khóa tài khoản` (`variant="primary"`, màu xanh mầm cây đậm).
- **Phản hồi sau khi mở khóa thành công**:
  - Modal đóng lại, hiển thị Toast xanh: *"Đã mở khóa tài khoản [Tên người dùng] thành công."*
  - Badge trạng thái chuyển thành *"Hoạt động"* (`ACTIVE`).

#### C. Modal Xóa Tài Khoản An Toàn (Destructive Deletion Modal - `AC-06.1..06.4`)
```
+-------------------------------------------------------------------------+
| [⚠️ Icon Đỏ] XÁC NHẬN XÓA TÀI KHOẢN VĨNH VIỄN?                          |
|                                                                         |
| Hành động này sẽ đánh dấu tài khoản sang trạng thái 'Chờ xóa'           |
| (DELETION_PENDING) và kích hoạt quy trình xóa bỏ toàn bộ dữ liệu        |
| cá nhân, danh sách người thân, sự kiện và quà tặng.                     |
|                                                                         |
| ⚠️ CẢNH BÁO: HÀNH ĐỘNG NÀY KHÔNG THỂ HOÀN TÁC!                          |
|                                                                         |
| Để xác nhận, vui lòng nhập chính xác địa chỉ email của tài khoản này:   |
| [ lan.nguyen@gmail.com                                                ] |
|                                                                         |
| Nhập lại email:                                                         |
| [ lan.nguyen@gmail.com                                                ] |
|                                                                         |
| [ Hủy bỏ ]                                   [ 🗑️ Xóa vĩnh viễn tài khoản]|
+-------------------------------------------------------------------------+
```
- **Cơ chế bảo vệ gõ email (Email Matcher Guard - `AC-06.2`)**:
  - Nút `Xóa vĩnh viễn tài khoản` ban đầu ở trạng thái **vô hiệu hóa hoàn toàn** (`disabled`, mờ 50%, `cursor-not-allowed`).
  - Chỉ khi admin nhập chuỗi ký tự khớp 100% với địa chỉ email của tài khoản đó (không phân biệt hoa thường sau khi trim), nút xóa mới sáng lên màu đỏ thẫm.
- **Xử lý phản hồi 2 pha (`AC-06.3`)**:
  - *Nếu thủ tục dọn dẹp (Purge) hoàn tất ngay*: Toast xanh *"Đã xóa vĩnh viễn tài khoản [Tên] thành công."* và dòng tài khoản biến mất khỏi bảng.
  - *Nếu thủ tục dọn dẹp cần xử lý bất đồng bộ (tranh chấp khóa)*: Toast thông báo *"Đã tiếp nhận yêu cầu xóa tài khoản [Tên]. Dữ liệu đang được tiến hành dọn dẹp."* và dòng tài khoản hiển thị badge *"Chờ xóa"* (`DELETION_PENDING`).

---

## 4. CÁC TRẠNG THÁI GIAO DIỆN (UI STATES & EDGE CASES)

1. **Trạng thái Đang tải (Loading Skeleton)**:
   - Header và 3 Stats Cards hiển thị khối placeholder nhấp nháy mượt mà (`animate-pulse`).
   - Bảng dữ liệu hiển thị 5 dòng table skeleton mô phỏng Avatar tròn, thanh text email và badge vai trò.
2. **Trạng thái Rỗng (Empty States)**:
   - *Hệ thống chưa có tài khoản nào*: Hiển thị hộp thoại nhẹ nhàng *"Chưa có tài khoản nào trong hệ thống"*.
   - *Rỗng do tìm kiếm / lọc*: Hiển thị icon Kính lúp rỗng kèm nút `Xóa bộ lọc` (`AC-02.5`).
3. **Trạng thái Lỗi Kết Nối / Server (Error State)**:
   - Banner màu đỏ đất nung nhã nhặn: *"Không thể tải danh sách tài khoản do sự cố kết nối máy chủ"* kèm nút `Thử lại`.
4. **Phản Hồi Lỗi An Toàn (Safe Error Responses - `AC-07.3`)**:
   - Nếu admin cố tình gọi API vi phạm quy tắc Self-protection hoặc Last-admin: Server trả về message thân thiện (ví dụ: *"Không thể tự khóa hoặc xóa tài khoản đang đăng nhập."*), hiển thị Toast đỏ rõ ràng, **tuyệt đối không để lộ stack trace hay cấu trúc database**.

---

## 5. KHẢ NĂNG TIẾP CẬN (A11Y) & ĐÁP ỨNG TRÊN MOBILE 375PX

### 5.1 Khả Năng Tiếp Cận (Accessibility - WCAG 2.1 AA)
- **Tương tác bàn phím (Keyboard Navigation)**:
  - Phím `Tab` di chuyển tuần tự qua Stats -> Toolbar Search -> Filters -> Table Rows -> Kebab Buttons.
  - Kebab menu hỗ trợ phím `Mũi tên lên/xuống`, phím `Enter` để chọn hành động, phím `Escape` để đóng.
  - Phím `Escape` đóng ngay lập tức Drawer hoặc bất kỳ Confirmation Modal nào đang mở.
- **Focus Trap & ARIA**:
  - Bẫy tiêu điểm hoàn toàn bên trong Modal và Drawer khi mở.
  - Bảng dữ liệu có đầy đủ `<caption>`, `<th> scope="col"`, `<td>`.
  - Các nút icon (Kebab, Copy, Close) đều có nhãn `aria-label` ngữ nghĩa tường minh.

### 5.2 Tối Ưu Hóa Màn Hình Di Động Nhỏ 375px (iPhone SE Viewport)
- **Stats Cards**: Chuyển từ 3 cột ngang sang 1 cột dọc xếp chồng (`grid-cols-1`), tối ưu khoảng cách chạm.
- **Toolbar**: Ô tìm kiếm chiếm 100% chiều ngang, 2 dropdown bộ lọc xếp thành 2 cột 50% bên dưới.
- **Table Chuyển Đổi Sang Card List**:
  - Trên màn hình di động $< 768	ext{px}$, bảng dữ liệu tự động chuyển thành danh sách các Card bo góc mềm mại (`rounded-2xl border p-4 bg-white/90 mb-3`).
  - Hàng 1: Avatar + Tên + Badge (Bạn) bên trái, Nút Kebab bên phải.
  - Hàng 2: Email + Badge xác minh.
  - Hàng 3: Badge Vai trò + Badge Trạng thái + Ngày tham gia.
  - Touch target nút Kebab và nút điều hướng phân trang đảm bảo $ge 44 	imes 44	ext{px}$, **không có bất kỳ thanh cuộn ngang ngoài ý muốn nào (Zero Horizontal Overflow)**.
- **Pagination Mobile**: Co thành dạng compact `[ ← Trước ] Trang 1 / 5 [ Sau → ]`.
- **Drawer Mobile**: Chiếm toàn màn hình `w-full h-full`, sticky header và footer giúp thao tác một tay dễ dàng.

---

## 6. MA TRẬN TRUY VẾT YÊU CẦU ĐẦY ĐỦ (30/30 ACCEPTANCE CRITERIA)

| Mã AC | Tiêu chí nghiệm thu (Scenario) | Thành phần UI / Flow đáp ứng | Đánh giá đạt chuẩn |
| :--- | :--- | :--- | :---: |
| **AC-01.1** | Bảo vệ quyền truy cập Admin (Server-side RBAC) | Middleware & Page Guard `requireAdmin` | **ĐẠT (Mục 1.1)** |
| **AC-01.2** | Chặn User thường và Khách vãng lai (403/Redirect) | Redirection flow về `/home` hoặc `/login` | **ĐẠT (Mục 1.1)** |
| **AC-01.3** | Hiển thị Header & 3 Thẻ thống kê tổng quan | Header block + 3 Stats Cards (Total, New, Locked) | **ĐẠT (Mục 3.1)** |
| **AC-01.4** | Định nghĩa chuẩn xác "Người dùng mới tuần này" | Mốc Thứ Hai 00:00:00 local time UTC+7 | **ĐẠT (Mục 3.1)** |
| **AC-02.1** | Tìm kiếm theo Tên hoặc Email (Case-insensitive, Tiếng Việt) | Ô search Debounce 300ms + normalizeSearchQuery | **ĐẠT (Mục 3.2)** |
| **AC-02.2** | Lọc theo Trạng thái tài khoản (Status Filter) | Dropdown Status (All, Active, Disabled, Pending) | **ĐẠT (Mục 3.2)** |
| **AC-02.3** | Lọc theo Vai trò (Role Filter) | Dropdown Role (All, User, Catalog Admin) | **ĐẠT (Mục 3.2)** |
| **AC-02.4** | Kết hợp đồng thời Tìm kiếm, Lọc trạng thái và Vai trò | Multi-filter Toolbar + URL Query Parameters Sync | **ĐẠT (Mục 3.2)** |
| **AC-02.5** | Trạng thái rỗng do bộ lọc & Nút xóa bộ lọc | Empty Filter State graphic + CTA "Xóa bộ lọc" | **ĐẠT (Mục 3.2)** |
| **AC-03.1** | Hiển thị các cột thông tin chuẩn mực trên bảng | Data Table 6 cột (User, Email, Date, Role, Status, Act) | **ĐẠT (Mục 3.3)** |
| **AC-03.2** | Render Avatar kèm fallback Initials chuẩn xác | Rounded avatar + pastel fallback chữ cái đầu | **ĐẠT (Mục 3.3)** |
| **AC-03.3** | Phân trang danh sách 10 tài khoản mỗi trang | `pageSize = 10` cố định toàn hệ thống | **ĐẠT (Mục 3.3)** |
| **AC-03.4** | Điều hướng phân trang và kiểm soát biên (Previous/Next) | Nút Trước/Sau tự động disabled tại trang 1 và cuối | **ĐẠT (Mục 3.3)** |
| **AC-03.5** | Bảo toàn bộ lọc khi chuyển trang, reset trang 1 khi lọc mới | URL query params sync logic (`page=1` on filter change) | **ĐẠT (Mục 3.2, 3.3)** |
| **AC-04.1** | Menu Kebab hiển thị đúng ngữ cảnh trạng thái | Contextual Actions Menu (Xem, Khóa/Mở, Xóa) | **ĐẠT (Mục 3.4)** |
| **AC-04.2** | Mở Drawer chi tiết hồ sơ người dùng | Right Slide-over Drawer (520px desktop, full mobile) | **ĐẠT (Mục 3.5)** |
| **AC-04.3** | Hiển thị phiên đăng nhập gần nhất (Login Activity) | Khối hiển thị thiết bị, IP, thời điểm từ dbo.session | **ĐẠT (Mục 3.5)** |
| **AC-04.4** | Hiển thị tổng số sự kiện và người thân (Usage Metrics) | 2 thẻ counter tóm tắt usage trong Drawer | **ĐẠT (Mục 3.5)** |
| **AC-04.5** | Đóng Drawer bằng nút đóng, click overlay hoặc phím Escape | A11y Drawer listeners + backdrop click handler | **ĐẠT (Mục 3.5)** |
| **AC-05.1** | Mở Modal xác nhận khi bấm "Khóa tài khoản" | LockAccountConfirmModal cảnh báo thu hồi phiên | **ĐẠT (Mục 3.6)** |
| **AC-05.2** | Khóa tài khoản thành công, cập nhật giao diện & Toast | `account_status = 'DISABLED'` + Toast xanh mầm cây | **ĐẠT (Mục 3.6)** |
| **AC-05.3** | Mở Modal xác nhận khi bấm "Mở khóa tài khoản" | UnlockAccountConfirmModal thông báo khôi phục quyền | **ĐẠT (Mục 3.6)** |
| **AC-05.4** | Mở khóa tài khoản thành công, cập nhật giao diện & Toast | `account_status = 'ACTIVE'` + Toast xanh mầm cây | **ĐẠT (Mục 3.6)** |
| **AC-06.1** | Mở Modal cảnh báo xác nhận xóa tài khoản nguy hiểm | DeleteAccountConfirmModal cảnh báo không thể hoàn tác | **ĐẠT (Mục 3.6)** |
| **AC-06.2** | Xác thực email người dùng trước khi bật nút xóa | Email matcher guard (nút xóa chỉ sáng khi khớp 100%) | **ĐẠT (Mục 3.6)** |
| **AC-06.3** | Chuyển trạng thái DELETION_PENDING và kích hoạt Purge | Quy trình 2 pha: DELETION_PENDING -> Purge procedure | **ĐẠT (Mục 3.6)** |
| **AC-06.4** | Xử lý khi có lỗi xảy ra trong quá trình xóa | Error boundary + Toast lỗi an toàn không crash UI | **ĐẠT (Mục 3.6)** |
| **AC-07.1** | Chặn Admin tự khóa hoặc tự xóa chính mình (Self-protection) | Disabled action + lock icon + tooltip giải thích rõ | **ĐẠT (Mục 3.4)** |
| **AC-07.2** | Chặn khóa hoặc xóa Admin cuối cùng (Last-Admin Guard) | Check active admins count <= 1 -> disabled action | **ĐẠT (Mục 3.4)** |
| **AC-07.3** | Phản hồi lỗi thân thiện và an toàn từ máy chủ | Server error response mapping không lộ stack trace | **ĐẠT (Mục 4)** |

---

## 7. ĐẶC TẢ RANH GIỚI VÀ PHỤ THUỘC KỸ THUẬT VỚI SOLUTION ARCHITECT (SA DEPENDENCIES)

Để bảo đảm tính trung thực tuyệt đối trong kỹ thuật, tài liệu thiết kế xác định rõ 3 điểm phụ thuộc kiến trúc từ SA và thiết kế giao diện theo phương án an toàn nhất:

```
+-------------------------------------------------------------------------------------------------------+
| SA-D1: PHIÊN ĐĂNG NHẬP GẦN NHẤT (ACTIVE SESSIONS) VS LỊCH SỬ KIỂM TOÁN (LOGIN AUDIT TRAIL)            |
| - Phân tích: Bảng Better-Auth dbo.[session] chỉ lưu trữ các phiên đang còn hiệu lực (active sessions) |
|   và sẽ tự động bị xóa khi đăng xuất hoặc hết hạn. Hiện hệ thống chưa có bảng UserLoginAudit lưu lịch |
|   sử đầy đủ theo dòng thời gian.                                                                      |
| - Giải pháp thiết kế an toàn:                                                                         |
|   • Giai đoạn 1: Drawer chỉ hiển thị "Phiên hoạt động gần nhất" (MAX session.updatedAt, IP, Browser)  |
|     kèm chú thích minh bạch: "Dữ liệu lấy từ phiên hoạt động hiện thời".                              |
|   • Trạng thái Fallback: Nếu không có session nào, hiển thị "Chưa ghi nhận phiên đăng nhập gần đây".  |
|   • Khi SA bổ sung bảng Audit Log: UI sẵn sàng mở rộng hiển thị timeline danh sách mà không vỡ layout.|
+-------------------------------------------------------------------------------------------------------+
| SA-D2: CƠ CHẾ ĐẾM SỐ LƯỢNG CROSS-TENANT (TOTAL_EVENTS, TOTAL_RELATIVES)                               |
| - Phân tích: Các bảng dbo.Relatives và dbo.SchedulesEvents đang được bảo vệ bởi Row-Level Security     |
|   (RLS dbo.TenantPolicy). Khi Admin xem tài khoản khác, truy vấn thông thường sẽ bị RLS lọc về 0.     |
| - Giải pháp thiết kế an toàn:                                                                         |
|   • UI hiển thị 2 khối counter với trạng thái skeleton loading khi đang nạp.                          |
|   • Yêu cầu SA cung cấp Stored Procedure an toàn chạy elevated (WITH EXECUTE AS OWNER) để đếm         |
|     số lượng tổng quát mà không cần tắt TenantPolicy.                                                 |
|   • Trạng thái Fallback: Nếu API trả về null hoặc lỗi phân quyền, hiển thị gạch ngang "-" nhẹ nhàng.  |
+-------------------------------------------------------------------------------------------------------+
| SA-D3: QUY TRÌNH ADMIN XÓA TÀI KHOẢN NGƯỜI DÙNG KHÁC (ADMIN DELETE ACCOUNT PROCEDURE)                 |
| - Phân tích: Thủ tục dbo.RequestAndDeleteAccount hiện tại kiểm tra SESSION_CONTEXT('user_id') == @id  |
|   (chỉ cho phép chính chủ tự xóa tài khoản).                                                          |
| - Giải pháp thiết kế an toàn:                                                                         |
|   • UI hoàn thiện Modal cảnh báo nhập email và chuyển sang trạng thái DELETION_PENDING.                |
|   • Yêu cầu SA bổ sung thủ tục chuyên biệt cho quản trị viên: dbo.AdminDeleteAccount @admin_id, @uid  |
|     để ghi nhận audit log người thực hiện xóa và tiến hành purge dữ liệu hợp lệ.                      |
+-------------------------------------------------------------------------------------------------------+
```

---

## 8. KẾ HOẠCH BÀN GIAO KỸ THUẬT (TECHNICAL HAND-OFF)

1. **Bàn giao cho Solution Architect (SA)**:
   - Thẩm định 3 điểm phụ thuộc tại Mục 7 (`SA-D1`, `SA-D2`, `SA-D3`).
   - Cung cấp API contract cho `GET /api/admin/accounts`, `GET /api/admin/accounts/:id`, `PATCH /api/admin/accounts/:id/status`, và `DELETE /api/admin/accounts/:id`.
2. **Bàn giao cho Frontend Developer**:
   - Dựng trang `/admin/accounts/page.tsx` bám sát wireframe Mục 2 và cấu trúc component Mục 3.
   - Tái sử dụng component phân trang (`PaginationBar`) và các badge tokens từ Admin Catalog.
   - Hiện thực hóa đầy đủ Self-protection & Last-admin guard trên Kebab menu.
3. **Bàn giao cho QA Engineer**:
   - Dựa trên Ma trận truy vết Mục 6 (30/30 ACs) để lập Test Plan và Test Cases tự động (E2E & Component tests).
