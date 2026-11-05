# TÀI LIỆU ĐẶC TẢ YÊU CẦU NGHIỆP VỤ (BUSINESS REQUIREMENTS SPECIFICATION)

## TÍNH NĂNG: MÀN HÌNH QUẢN LÝ TÀI KHOẢN NGƯỜI DÙNG DÀNH CHO ADMIN (ADMIN ACCOUNT MANAGEMENT)
- **Mã tài liệu**: `SPEC-ADMIN-ACCOUNT-MANAGEMENT.md`
- **Ticket nguồn**: Linear `NHA-24` (Nhiệm vụ BA con của Epic `NHA-23`)
- **Phiên bản**: v1.0
- **Ngày phát hành**: 03/11/2026
- **Tác giả**: BA Agent (@agent-ba)
- **Đối tượng bàn giao**: UI/UX Designer (@agent-designer), Solution Architect (@agent-sa), Developer (@agent-developer), QA Tester (@agent-tester)
- **Tài liệu & Căn cứ tham chiếu**:
  1. Ticket Epic Linear `NHA-23`: Màn hình Quản lý tài khoản người dùng (`ADMIN-ACCOUNTS`).
  2. Ticket Linear `NHA-24`: Acceptance Criteria quản lý tài khoản (`ADMIN-ACCOUNTS-BA`).
  3. Hiện trạng CSDL:
     - `dbo.[user]`: `id`, `name`, `email`, `emailVerified`, `image`, `createdAt`, `updatedAt`, `account_status` (`PENDING_EMAIL`, `PENDING_CONSENT`, `ACTIVE`, `DELETION_PENDING`, `DISABLED`), `app_role` (`USER`, `CATALOG_ADMIN`).
     - `dbo.[session]`: `id`, `expiresAt`, `token`, `createdAt`, `updatedAt`, `ipAddress`, `userAgent`, `userId`.
     - `dbo.Relatives`, `dbo.SchedulesEvents`: Dữ liệu phân lập theo RLS (`dbo.TenantPolicy`).
     - Stored Procedure `dbo.RequestAndDeleteAccount` (`V010__account_lifecycle.sql`): Chuyển `account_status = 'DELETION_PENDING'` rồi thực hiện cascade purge.
  4. Chuẩn mực UI/Design System: `src/app/(admin)/catalog/page.tsx` (tiền lệ phân trang 10 món/trang, bộ lọc, stats cards, drawer, toast và modal confirm).
  5. Cơ chế phân quyền: `src/server/auth/require-user.ts` (`requireCatalogAdmin` bắt buộc `app_role = 'CATALOG_ADMIN'`).

---

## 1. TỔNG QUAN & NGUYÊN TẮC THIẾT KẾ NGHIỆP VỤ (BUSINESS RULES & GUARDRAILS)

### 1.1 Mục tiêu và Giá trị Nghiệp vụ
Cung cấp cho Quản trị viên hệ thống (Admin với vai trò `CATALOG_ADMIN`) một màn hình chuyên biệt để giám sát, tìm kiếm, xem chi tiết và thực thi các biện pháp quản trị tài khoản (khóa, mở khóa, xóa tài khoản theo yêu cầu). Giao diện tuân thủ phong cách **Warm Minimalist / Editorial** đồng bộ với hệ thống Memoha hiện tại.

### 1.2 Các Nguyên tắc Bất biến (Guardrails & Anti-Jobs)
1. **Phân quyền tuyệt đối (Server-side RBAC)**:
   - Toàn bộ trang `/admin/accounts` (hoặc `/accounts` trong phân hệ admin) và các API liên quan bắt buộc phải được bảo vệ ở tầng máy chủ bởi `requireCatalogAdmin`.
   - Người dùng có vai trò `USER` hoặc người dùng chưa đăng nhập khi truy cập đường dẫn này phải bị chuyển hướng (`redirect("/home")`) hoặc trả về mã lỗi `403 Forbidden` / `401 Unauthorized`. Tuyệt đối không dựa vào việc ẩn/hiện UI để bảo vệ dữ liệu.
2. **Không mở rộng ngoài phạm vi (Scope Boundaries)**:
   - **KHÔNG** cung cấp chức năng phân quyền / thay đổi vai trò (Role Management) từ `USER` sang `CATALOG_ADMIN` hoặc ngược lại trong sprint này.
   - **KHÔNG** cung cấp chức năng chỉnh sửa Email, Đổi mật khẩu hoặc mạo danh người dùng (Impersonation).
   - Hồ sơ tài khoản chỉ xem (Read-only); việc đổi tên hiển thị thuộc quyền cá nhân của chính người dùng tại `/settings`.
3. **Cơ chế Xóa tài khoản hai pha (Account Lifecycle Compliance)**:
   - Thao tác xóa tài khoản từ Admin **KHÔNG PHẢI** là thao tác hard-delete tức thời một bảng duy nhất mà phải tuân theo vòng đời tài khoản hiện hữu: Chuyển trạng thái sang `DELETION_PENDING` và gọi thủ tục dọn dẹp dữ liệu (`RequestAndDeleteAccount` / Purge Worker).
   - Nếu việc dọn dẹp gặp tranh chấp giao dịch tạm thời, trạng thái vẫn duy trì là `DELETION_PENDING` (chờ xử lý tiếp) và thông báo trung thực cho Admin, không gây mất mát dữ liệu hoặc crash hệ thống.
4. **Cơ chế Tự bảo vệ & Bảo vệ Admin cuối cùng (Self-Protection & Last-Admin Guard)**:
   - Admin đang đăng nhập **tuyệt đối không thể tự khóa hoặc tự xóa tài khoản của chính mình** (`targetUserId !== currentAdminId`).
   - Hệ thống **tuyệt đối chặn khóa hoặc xóa tài khoản Quản trị viên cuối cùng** còn hoạt động trong hệ thống.
5. **Phân định rõ ràng nguồn dữ liệu & Phụ thuộc kiến trúc (SA Dependencies)**:
   - Dữ liệu tài khoản cơ bản (`name`, `email`, `createdAt`, `app_role`, `account_status`) có sẵn trong bảng `dbo.[user]`.
   - Dữ liệu phiên đăng nhập gần nhất (`ipAddress`, `userAgent`, `updatedAt`) lấy từ `dbo.[session]`.
   - Lịch sử đăng nhập toàn diện theo dòng thời gian (Login Audit Trail) và Tổng số sự kiện / người thân (Cross-tenant Aggregation) là các trường phụ thuộc cần Solution Architect (SA) phê duyệt contract bypass RLS hoặc bổ sung bảng ghi nhận lịch sử.

---

## 2. ĐẶC TẢ CHI TIẾT CÁC THÀNH PHẦN GIAO DIỆN & TƯƠNG TÁC (UI/UX SPECIFICATION)

### 2.1 Tiêu đề trang & Thẻ Thống Kê Tổng Quan (Header & Summary Stats)
- **Tiêu đề trang**: Cụm tiêu đề nổi bật:
  - Header: **"Quản lý người dùng"** (Font heading đậm, thanh lịch).
  - Subtitle: *"Theo dõi, quản trị tài khoản và bảo vệ an toàn cho cộng đồng Memoha."*
- **Hệ thống 3 thẻ thống kê thời gian thực (Stats Cards)**:
  1. **Thẻ 1 - Tổng tài khoản (Total Accounts)**:
     - Giá trị: Đếm tổng số lượng tài khoản trong cơ sở dữ liệu (`COUNT(*) FROM dbo.[user]`).
     - Ghi chú phụ: *"Tất cả tài khoản trong hệ thống"*
  2. **Thẻ 2 - Người dùng mới tuần này (New Users This Week)**:
     - Giá trị: Đếm số lượng tài khoản được tạo từ đầu tuần hiện tại đến nay.
     - **Quy tắc tính toán (Baseline)**: Tính từ `00:00:00` Thứ Hai của tuần hiện tại (theo múi giờ địa phương `Asia/Ho_Chi_Minh` UTC+7) đến thời điểm hiện tại (`createdAt >= startOfCurrentWeek`).
     - Ghi chú phụ: *"Từ Thứ Hai tuần này"*
  3. **Thẻ 3 - Đang khóa (Locked Accounts)**:
     - Giá trị: Đếm số lượng tài khoản có trạng thái bị vô hiệu hóa (`account_status = 'DISABLED'`).
     - Ghi chú phụ: *"Tài khoản bị tạm ngưng"*

### 2.2 Thanh Công Cụ Tìm Kiếm & Bộ Lọc (Toolbar, Search & Filters)
Bố cục thanh công cụ nằm ngay trên bảng dữ liệu, hỗ trợ tương tác mượt mà và đồng bộ trạng thái vào URL query parameters:
- **Ô tìm kiếm (Search Input)**:
  - Placeholder: *"Tìm kiếm theo tên hoặc email..."*
  - Icon kính lúp bên trái, nút xóa nhanh `×` bên phải khi có văn bản.
  - Hỗ trợ tìm kiếm theo Họ tên (`name`) hoặc Địa chỉ email (`email`).
  - Tìm kiếm không phân biệt chữ hoa/chữ thường (case-insensitive) và hỗ trợ tiếng Việt có dấu lẫn không dấu.
  - Cơ chế Debounce: 300ms sau khi người dùng ngừng gõ phím.
- **Bộ lọc Trạng thái (Status Filter)**:
  - Dropdown hoặc pill tabs với các tùy chọn:
    1. `Tất cả trạng thái` (`ALL` - mặc định)
    2. `Đang hoạt động` (`ACTIVE`)
    3. `Đã khóa` (`DISABLED`)
    4. `Đang chờ xóa` (`DELETION_PENDING`)
- **Bộ lọc Vai trò (Role Filter)**:
  - Dropdown hoặc pill tabs với các tùy chọn:
    1. `Tất cả vai trò` (`ALL` - mặc định)
    2. `Thành viên` (`USER`)
    3. `Quản trị viên` (`CATALOG_ADMIN`)
- **Đồng bộ URL & Đặt lại trang (URL Sync & Reset Page)**:
  - Khi người dùng nhập từ khóa tìm kiếm hoặc thay đổi bất kỳ bộ lọc nào, hệ thống tự động đẩy tham số vào URL: `?search=...&status=...&role=...&page=1`.
  - Tự động đặt lại trang hiện tại về Trang 1 (`page = 1`) để tránh lỗi trang rỗng do số lượng kết quả mới ít hơn vị trí trang trước đó.

### 2.3 Bảng Danh Sách Tài Khoản (Accounts Data Table)
Bảng hiển thị danh sách người dùng với các cột chuẩn mực:
1. **Cột 1: Người dùng (User)**:
   - Avatar tròn: Hiển thị hình ảnh từ URL `image` nếu có. Nếu không có hình ảnh hoặc hình ảnh lỗi, hiển thị khung tròn chữ cái đầu (Initials fallback) với màu nền pastel trang nhã.
   - Tên hiển thị (`name`): In đậm, cỡ chữ vừa vặn.
2. **Cột 2: Email**:
   - Địa chỉ email (`email`): Hiển thị rõ nét, kèm nhãn nhỏ hoặc icon tích xanh *"Đã xác minh"* nếu `emailVerified = 1`.
3. **Cột 3: Ngày tham gia**:
   - Định dạng chuẩn ngày tháng: `DD/MM/YYYY` (ví dụ: `28/10/2026`).
4. **Cột 4: Vai trò (Role Badge)**:
   - `USER`: Badge màu xanh dương xám nhẹ với nhãn *"Thành viên"*.
   - `CATALOG_ADMIN`: Badge màu tím pastel / hổ phách với nhãn *"Quản trị viên"*.
5. **Cột 5: Trạng thái (Status Badge)**:
   - `ACTIVE`: Badge xanh lá dịu *"Hoạt động"*.
   - `DISABLED`: Badge đỏ/xám *"Đã khóa"*.
   - `DELETION_PENDING`: Badge cam *"Chờ xóa"*.
   - `PENDING_EMAIL` / `PENDING_CONSENT`: Badge vàng hổ phách *"Chưa kích hoạt"*.
6. **Cột 6: Hành động (Actions - Kebab Menu)**:
   - Nút 3 chấm dọc (`⋮` - Kebab menu button) mở danh sách hành động ngữ cảnh (Context Menu).

### 2.4 Menu Hành Động Kebab Dòng (Row Actions Menu)
Khi người dùng nhấp vào nút Kebab trên một dòng tài khoản:
- **Xem chi tiết (View Details)**: Mở Drawer chi tiết hồ sơ người dùng.
- **Khóa tài khoản (Lock Account)**: Hiển thị khi tài khoản đang ở trạng thái `ACTIVE`. Nhấp vào sẽ mở Modal xác nhận khóa.
- **Mở khóa tài khoản (Unlock Account)**: Hiển thị khi tài khoản đang ở trạng thái `DISABLED`. Nhấp vào sẽ mở Modal xác nhận mở khóa.
- **Xóa tài khoản (Delete Account)**: Nhấp vào sẽ mở Modal xác nhận xóa an toàn.
- **Xử lý đặc biệt đối với chính tài khoản Admin hiện tại**:
  - Nếu dòng tài khoản trùng với Admin đang đăng nhập: Mục "Khóa tài khoản" và "Xóa tài khoản" bị vô hiệu hóa (`disabled`) kèm chú thích: *"Bạn không thể tự khóa hoặc xóa tài khoản của chính mình."*

### 2.5 Phân Trang Chuẩn Mực (Pagination Controls)
- **Quy mô trang (Page Size)**: Cố định 10 tài khoản mỗi trang (`pageSize = 10`), tương thích hoàn toàn với tiền lệ trang quản trị Catalog.
- **Thanh điều hướng phân trang (Pagination Bar)**:
  - Hiển thị chỉ số trang rõ ràng: *"Trang X trên Y"* cùng tổng số tài khoản tìm thấy (ví dụ: *"Hiển thị 1–10 trên tổng số 42 người dùng"*).
  - Nút "Trang trước" (Previous) và nút "Trang sau" (Next) dạng icon mũi tên bo góc nhẹ.
  - **Kiểm soát biên (Boundary Conditions)**:
    - Khi ở Trang 1: Nút "Trang trước" bị vô hiệu hóa (`disabled`).
    - Khi ở Trang cuối: Nút "Trang sau" bị vô hiệu hóa (`disabled`).
  - Khi danh sách có từ 0 đến 10 kết quả (chỉ có duy nhất 1 trang): Thanh phân trang được ẩn hoặc hiển thị tĩnh với cả 2 nút điều hướng bị vô hiệu hóa.

### 2.6 Drawer Chi Tiết Người Dùng (User Detail Drawer)
Drawer trượt từ cạnh phải màn hình với bề rộng 480px–540px trên màn hình máy tính (full-width trên mobile), có lớp overlay làm mờ nền:
1. **Header Drawer**: Tiêu đề *"Hồ sơ người dùng"*, nút `X` đóng drawer, hỗ trợ phím `Escape`.
2. **Phần 1 - Thông tin định danh & Tài khoản (Profile & Identity)**:
   - Avatar kích thước lớn, Tên hiển thị, Email, ID tài khoản (UUID rút gọn kèm nút copy).
   - Vai trò tài khoản (`app_role`), Trạng thái tài khoản (`account_status`).
   - Ngày tạo tài khoản (`createdAt` định dạng `DD/MM/YYYY HH:mm`).
   - Trạng thái xác thực email (`emailVerified`).
   - *(Toàn bộ trường dữ liệu này ở chế độ Read-only, không cho phép chỉnh sửa)*.
3. **Phần 2 - Lịch sử đăng nhập & Thiết bị (Login Activity)**:
   - **Phiên đăng nhập gần nhất**: Hiển thị thời điểm hoạt động gần nhất (`last_login_at` dựa trên `MAX(session.updatedAt)`).
   - **Chi tiết thiết bị & Mạng**: Trình duyệt / Thiết bị (`userAgent`) và Địa chỉ IP (`ipAddress`) của các phiên làm việc đang lưu trong bảng `dbo.[session]`.
   - **Trường hợp chưa có dữ liệu**: Hiển thị dòng thông báo nhẹ nhàng *"Chưa ghi nhận phiên đăng nhập nào gần đây."*
4. **Phần 3 - Thống kê sử dụng ứng dụng (App Usage Overview)**:
   - Tổng số người thân đã lưu (`total_relatives`).
   - Tổng số sự kiện kỷ niệm đã tạo (`total_events`).
   - *(Dữ liệu tổng hợp qua dịch vụ quản trị an toàn, có fallback hiển thị `0` hoặc `-` nếu đang tải)*.
5. **Footer Drawer**: Nút đóng và các nút hành động nhanh (Khóa / Mở khóa / Xóa tài khoản tương ứng với quyền hạn).

### 2.7 Các Modal Xác Nhận Hành Động Nguy Hiểm (Confirmation Modals)
Mọi hành động tác động đến trạng thái tài khoản bắt buộc phải qua Modal xác nhận tường minh:
1. **Modal Khóa Tài Khoản (Lock Account Modal)**:
   - Tiêu đề: *"Khóa tài khoản người dùng?"*
   - Nội dung cảnh báo: *"Tài khoản của **[Tên người dùng]** ([Email]) sẽ bị khóa ngay lập tức. Mọi phiên đăng nhập hiện tại sẽ bị thu hồi và người dùng này sẽ không thể tiếp tục truy cập ứng dụng."*
   - Hành động: Nút "Hủy bỏ" (nút phụ) và nút "Xác nhận khóa" (nút cảnh báo tone màu cam đậm/đỏ).
2. **Modal Mở Khóa Tài Khoản (Unlock Account Modal)**:
   - Tiêu đề: *"Mở khóa tài khoản người dùng?"*
   - Nội dung thông báo: *"Khôi phục trạng thái hoạt động cho tài khoản **[Tên người dùng]** ([Email]). Người dùng sẽ có thể đăng nhập và sử dụng ứng dụng bình thường."*
   - Hành động: Nút "Hủy bỏ" (nút phụ) và nút "Mở khóa tài khoản" (nút chính màu xanh lá / primary).
3. **Modal Xóa Tài Khoản (Delete Account Modal - Destructive)**:
   - Tiêu đề: *"Xác nhận xóa tài khoản vĩnh viễn?"*
   - Nội dung cảnh báo nghiêm trọng: *"Hành động này sẽ đánh dấu tài khoản **[Tên người dùng]** ([Email]) sang trạng thái 'Chờ xóa' (DELETION_PENDING) và kích hoạt quy trình xóa bỏ toàn bộ dữ liệu cá nhân, danh sách người thân, sự kiện và quà tặng. Hành động này không thể hoàn tác."*
   - Cơ chế bảo vệ chống bấm nhầm (Safety Guard): Ô nhập liệu yêu cầu Admin gõ lại chính xác địa chỉ email của tài khoản cần xóa. Nút "Xác nhận xóa" chỉ sáng lên khi email nhập vào khớp 100%.
   - Hành động: Nút "Hủy bỏ" và nút "Xóa tài khoản vĩnh viễn" (nút nguy hiểm tone đỏ thẫm).

### 2.8 Trạng Thái Rỗng, Đang Tải & Thông Báo Lỗi (Empty, Loading & Toast Feedback)
- **Trạng thái đang tải (Loading Skeleton)**: Hiển thị 5 dòng placeholder dạng skeleton nhấp nháy nhẹ nhàng khi đang fetch dữ liệu.
- **Trạng thái rỗng do bộ lọc (Empty Filter State)**:
  - Khi không tìm thấy tài khoản nào khớp với từ khóa hoặc bộ lọc: Hiển thị icon người dùng rỗng, tiêu đề *"Không tìm thấy tài khoản nào phù hợp"*, kèm dòng phụ *"Thử thay đổi từ khóa tìm kiếm hoặc đặt lại các bộ lọc"* và nút bấm `Xóa bộ lọc`.
- **Thông báo phản hồi (Toast Feedback)**:
  - Khóa tài khoản thành công: Toast màu xanh lá *"Đã khóa tài khoản [Tên người dùng] thành công."*
  - Mở khóa tài khoản thành công: Toast màu xanh lá *"Đã mở khóa tài khoản [Tên người dùng] thành công."*
  - Yêu cầu xóa tài khoản thành công: Toast màu xanh lá *"Đã tiếp nhận yêu cầu xóa tài khoản [Tên người dùng]."*
  - Lỗi mạng hoặc lỗi server: Toast màu đỏ hiển thị thông báo lỗi cụ thể từ máy chủ.

---

## 3. DANH SÁCH USER STORIES & TIÊU CHÍ NGHIỆM THU (ACCEPTANCE CRITERIA)

### US-01: Header, Phân Quyền Admin & Thống Kê Tổng Quan (Header, RBAC & Summary Stats)
*Là một Quản trị viên hệ thống (Admin),*  
*Tôi muốn xem tiêu đề trang "Quản lý người dùng" cùng 3 chỉ số thống kê tổng quan (Tổng tài khoản, Người dùng mới tuần này, Đang khóa),*  
*Để tôi nắm bắt nhanh chóng quy mô và tình trạng người dùng trong toàn hệ thống.*

#### Scenario AC-01.1: Bảo vệ quyền truy cập Admin (Server-side RBAC)
- **Given** người dùng đăng nhập vào hệ thống với vai trò Quản trị viên (`app_role = 'CATALOG_ADMIN'`) và trạng thái tài khoản đang hoạt động (`account_status = 'ACTIVE'`)
- **When** người dùng truy cập trang Quản lý tài khoản (`/admin/accounts`)
- **Then** hệ thống cho phép truy cập và tải toàn bộ giao diện quản trị người dùng
- **And** gán ngữ cảnh giao diện phù hợp với quyền hạn quản trị.

#### Scenario AC-01.2: Chặn truy cập trái phép đối với User thường và Khách vãng lai
- **Given** người dùng chưa đăng nhập hoặc đăng nhập với vai trò người dùng thông thường (`app_role = 'USER'`)
- **When** người dùng cố tình truy cập trực tiếp vào URL `/admin/accounts` hoặc gọi API `/api/admin/accounts`
- **Then** hệ thống chặn hoàn toàn yêu cầu:
  - Đối với giao diện trang web: Chuyển hướng người dùng về trang chủ cá nhân `/home` (nếu đã đăng nhập) hoặc trang đăng nhập `/login` (nếu chưa đăng nhập)
  - Đối với API: Trả về mã lỗi `403 Forbidden` (kèm message: *"Tài khoản chưa có quyền truy cập."*) hoặc `401 Unauthorized`.

#### Scenario AC-01.3: Hiển thị Header "Quản lý người dùng" & 3 thẻ thống kê tổng quan
- **Given** Admin truy cập thành công vào trang Quản lý tài khoản
- **When** trang tải xong dữ liệu
- **Then** tiêu đề trang hiển thị rõ ràng: "Quản lý người dùng"
- **And** 3 thẻ thống kê (Stats Cards) hiển thị chính xác các chỉ số:
  - Thẻ 1: **"Tổng tài khoản"** hiển thị tổng số tài khoản hiện có trong hệ thống (`COUNT(id)`)
  - Thẻ 2: **"Người dùng mới tuần này"** hiển thị số tài khoản có ngày tạo từ Thứ Hai tuần hiện tại đến nay
  - Thẻ 3: **"Đang khóa"** hiển thị số tài khoản có trạng thái `DISABLED`.

#### Scenario AC-01.4: Định nghĩa và tính toán chuẩn xác chỉ số "Người dùng mới tuần này"
- **Given** thời điểm hiện tại rơi vào một ngày trong tuần (ví dụ: Thứ Tư ngày 04/11/2026)
- **When** hệ thống tính toán chỉ số "Người dùng mới tuần này"
- **Then** mốc thời gian bắt đầu được xác định là `00:00:00.000` của ngày Thứ Hai trong tuần đó (theo múi giờ `Asia/Ho_Chi_Minh` UTC+7)
- **And** đếm tất cả các tài khoản có `createdAt >= startOfCurrentWeek`
- **And** các tài khoản tạo trước `00:00:00.000` ngày Thứ Hai của tuần hiện tại tuyệt đối không được tính vào chỉ số này.

---

### US-02: Thanh Công Cụ Tìm Kiếm & Bộ Lọc Đa Tiêu Chí (Search & Multi-Filter Toolbar)
*Là một Quản trị viên hệ thống,*  
*Tôi muốn tìm kiếm tài khoản theo Tên/Email và lọc theo Trạng thái (Hoạt động/Đã khóa/Tất cả) và Vai trò (User/Admin),*  
*Để tôi nhanh chóng định vị chính xác tài khoản cần quản lý trong danh sách lớn.*

#### Scenario AC-02.1: Tìm kiếm tài khoản theo Họ tên hoặc Email (Case-insensitive & Vietnamese support)
- **Given** Admin đang ở trang Quản lý tài khoản với danh sách người dùng hiển thị
- **When** Admin nhập từ khóa vào ô tìm kiếm (ví dụ: "hoang" hoặc "admin@memoha.com")
- **Then** sau khoảng thời gian debounce 300ms, danh sách tài khoản tự động lọc lại
- **And** chỉ hiển thị các tài khoản có Họ tên (`name`) hoặc Địa chỉ email (`email`) chứa chuỗi từ khóa tìm kiếm
- **And** việc tìm kiếm không phân biệt chữ hoa/chữ thường và hỗ trợ tiếng Việt có dấu lẫn không dấu.

#### Scenario AC-02.2: Lọc danh sách theo Trạng thái tài khoản (Status Filter)
- **Given** danh sách người dùng chứa nhiều tài khoản ở các trạng thái khác nhau (`ACTIVE`, `DISABLED`, `DELETION_PENDING`)
- **When** Admin chọn bộ lọc trạng thái:
  - Chọn **"Hoạt động"**: Hệ thống chỉ hiển thị các tài khoản có `account_status = 'ACTIVE'`
  - Chọn **"Đã khóa"**: Hệ thống chỉ hiển thị các tài khoản có `account_status = 'DISABLED'`
  - Chọn **"Tất cả trạng thái"**: Hệ thống hiển thị toàn bộ tài khoản bất kể trạng thái.

#### Scenario AC-02.3: Lọc danh sách theo Vai trò (Role Filter)
- **Given** danh sách người dùng chứa cả người dùng thông thường (`USER`) và quản trị viên (`CATALOG_ADMIN`)
- **When** Admin chọn bộ lọc vai trò:
  - Chọn **"Thành viên"**: Hệ thống chỉ hiển thị các tài khoản có `app_role = 'USER'`
  - Chọn **"Quản trị viên"**: Hệ thống chỉ hiển thị các tài khoản có `app_role = 'CATALOG_ADMIN'`
  - Chọn **"Tất cả vai trò"**: Hệ thống hiển thị toàn bộ tài khoản bất kể vai trò.

#### Scenario AC-02.4: Kết hợp đồng thời Tìm kiếm, Lọc trạng thái và Lọc vai trò
- **Given** Admin nhập từ khóa tìm kiếm "nguyen", chọn trạng thái "Hoạt động" và chọn vai trò "Thành viên"
- **When** hệ thống xử lý bộ lọc
- **Then** danh sách kết quả trả về bắt buộc phải thỏa mãn đồng thời cả 3 điều kiện (quan hệ `AND`):
  - Tên hoặc email chứa "nguyen"
  - `account_status = 'ACTIVE'`
  - `app_role = 'USER'`.

#### Scenario AC-02.5: Trạng thái không có kết quả phù hợp (Empty Filter State) & Nút xóa bộ lọc
- **Given** Admin nhập từ khóa hoặc chọn bộ lọc mà không có tài khoản nào trong hệ thống thỏa mãn
- **When** kết quả trả về rỗng (0 bản ghi)
- **Then** hệ thống hiển thị giao diện trạng thái rỗng ấm áp: "Không tìm thấy tài khoản nào phù hợp"
- **And** cung cấp nút hành động "Xóa bộ lọc"
- **When** Admin nhấp vào "Xóa bộ lọc"
- **Then** ô tìm kiếm được xóa trắng, các bộ lọc trạng thái và vai trò được đặt lại về `Tất cả`, và danh sách hiển thị trở lại bình thường.

---

### US-03: Bảng Danh Sách Tài Khoản & Phân Trang Chuẩn Mực (Accounts Table & Pagination)
*Là một Quản trị viên hệ thống,*  
*Tôi muốn danh sách người dùng hiển thị dưới dạng bảng rõ ràng (Avatar, Tên, Email, Ngày tham gia, Role, Trạng thái, Kebab) và có phân trang 10 dòng/trang,*  
*Để tôi dễ dàng duyệt danh sách một cách khoa học mà không bị quá tải thông tin.*

#### Scenario AC-03.1: Hiển thị các cột thông tin chuẩn mực trên bảng danh sách
- **Given** trang Quản lý tài khoản tải thành công danh sách người dùng
- **When** quan sát bảng dữ liệu
- **Then** bảng hiển thị đúng 6 cột thông tin theo thứ tự:
  1. **Người dùng**: Khung tròn Avatar (hình ảnh hoặc 2 chữ cái đầu Initials) kèm Họ tên (`name`)
  2. **Email**: Địa chỉ email (`email`) kèm nhãn/icon "Đã xác minh" nếu `emailVerified = 1`
  3. **Ngày tham gia**: Ngày tạo tài khoản định dạng `DD/MM/YYYY` (ví dụ: `25/09/2026`)
  4. **Vai trò**: Badge trực quan "Thành viên" (cho `USER`) hoặc "Quản trị viên" (cho `CATALOG_ADMIN`)
  5. **Trạng thái**: Badge trực quan "Hoạt động" (xanh lá), "Đã khóa" (đỏ/xám), hoặc "Chờ xóa" (cam)
  6. **Hành động**: Nút Kebab 3 chấm dọc (`⋮`).

#### Scenario AC-03.2: Render Avatar kèm fallback Initials chuẩn xác
- **Given** một tài khoản trong danh sách người dùng
- **When** tài khoản có trường `image` hợp lệ:
  - Hệ thống tải và hiển thị hình ảnh avatar bo tròn với thuộc tính `alt="Avatar [Tên]"`
- **When** tài khoản không có trường `image` (hoặc rỗng/null):
  - Hệ thống tự động tạo Avatar tròn với 2 chữ cái đầu của Họ và Tên (ví dụ: "Nguyễn Hoàng" -> "NH") trên nền màu dịu nhẹ, đảm bảo độ tương phản thị giác đạt chuẩn WCAG AA.

#### Scenario AC-03.3: Phân trang danh sách 10 tài khoản mỗi trang (Page Size = 10)
- **Given** hệ thống có tổng cộng 25 tài khoản người dùng
- **When** Admin ở Trang 1
- **Then** bảng chỉ hiển thị tối đa đúng 10 tài khoản đầu tiên
- **And** thanh phân trang hiển thị rõ ràng: "Trang 1 / 3" cùng tổng số 25 tài khoản.

#### Scenario AC-03.4: Điều hướng phân trang và kiểm soát biên đầu/cuối (Boundary Conditions)
- **Given** danh sách người dùng được chia thành 3 trang
- **When** Admin đang ở **Trang 1**:
  - Nút "Trang trước" (Previous) bị vô hiệu hóa (`disabled`, không thể nhấp)
  - Nút "Trang sau" (Next) ở trạng thái khả dụng
- **When** Admin đang ở **Trang 3 (Trang cuối)**:
  - Nút "Trang sau" (Next) bị vô hiệu hóa (`disabled`, không thể nhấp)
  - Nút "Trang trước" (Previous) ở trạng thái khả dụng
- **When** Admin nhấp vào nút "Trang sau":
  - Hệ thống tải dữ liệu của Trang 2 và cuộn nhẹ danh sách lên đầu.

#### Scenario AC-03.5: Bảo toàn tìm kiếm và bộ lọc khi chuyển trang, tự động đặt lại về trang 1 khi lọc mới
- **Given** Admin đang tìm kiếm "lan" và lọc vai trò "Thành viên", kết quả có 15 người dùng (chia làm 2 trang)
- **When** Admin chuyển từ Trang 1 sang Trang 2
- **Then** điều kiện tìm kiếm "lan" và bộ lọc vai trò "Thành viên" được bảo toàn nguyên vẹn trên URL và giao diện
- **When** Admin đổi từ khóa tìm kiếm sang "minh" khi đang đứng ở Trang 2
- **Then** hệ thống tự động đặt lại số trang về Trang 1 (`page = 1`) để hiển thị kết quả mới.

---

### US-04: Menu Thao Tác Kebab & Drawer Chi Tiết Người Dùng (Kebab Actions & User Detail Drawer)
*Là một Quản trị viên hệ thống,*  
*Tôi muốn nhấp vào nút Kebab để xem chi tiết, khóa/mở khóa hoặc xóa tài khoản, và mở Drawer chi tiết hiển thị đầy đủ thông tin hồ sơ, phiên đăng nhập gần nhất, tổng sự kiện và người thân,*  
*Để tôi có cái nhìn toàn diện về hoạt động của người dùng trước khi quyết định xử lý.*

#### Scenario AC-04.1: Menu Kebab hiển thị đúng ngữ cảnh trạng thái tài khoản
- **Given** Admin nhấp vào nút Kebab (`⋮`) của một dòng tài khoản
- **When** tài khoản đang ở trạng thái `ACTIVE`:
  - Menu hiển thị 3 lựa chọn: "Xem chi tiết", **"Khóa tài khoản"**, "Xóa tài khoản"
- **When** tài khoản đang ở trạng thái `DISABLED`:
  - Menu hiển thị 3 lựa chọn: "Xem chi tiết", **"Mở khóa tài khoản"**, "Xóa tài khoản"
- **When** tài khoản đang ở trạng thái `DELETION_PENDING`:
  - Menu hiển thị "Xem chi tiết"; mục "Khóa tài khoản" bị vô hiệu hóa kèm nhãn trạng thái chờ xóa.

#### Scenario AC-04.2: Mở Drawer chi tiết hồ sơ người dùng (User Profile Detail Drawer)
- **Given** Admin nhấp chọn "Xem chi tiết" từ menu Kebab
- **When** Drawer trượt mượt mà từ cạnh phải màn hình
- **Then** Drawer hiển thị đầy đủ các thông tin định danh ở chế độ Read-only:
  - Avatar, Tên hiển thị (`name`), Địa chỉ email (`email`) kèm nhãn xác minh
  - Mã định danh tài khoản (`id` dạng UUID)
  - Vai trò tài khoản (`app_role`: "Thành viên" hoặc "Quản trị viên")
  - Trạng thái tài khoản (`account_status`)
  - Ngày tham gia (`createdAt` định dạng `DD/MM/YYYY HH:mm`)
- **And** tuyệt đối không có ô nhập liệu cho phép sửa email, mật khẩu hay vai trò.

#### Scenario AC-04.3: Hiển thị thông tin phiên đăng nhập gần nhất (Login Activity)
- **Given** Drawer chi tiết người dùng đang mở
- **When** hệ thống truy vấn thông tin phiên từ bảng `dbo.[session]`
- **Then** phân khu "Hoạt động đăng nhập" hiển thị:
  - Thời điểm hoạt động gần nhất (`last_login_at` dựa trên `MAX(updatedAt)`)
  - Thiết bị / Trình duyệt truy cập (`userAgent`)
  - Địa chỉ IP gần nhất (`ipAddress`)
- **And** nếu người dùng chưa có phiên đăng nhập nào được ghi nhận, hiển thị thông báo nhẹ nhàng: *"Chưa có dữ liệu phiên đăng nhập gần đây."*

#### Scenario AC-04.4: Hiển thị tổng số sự kiện và tổng số người thân (Usage Metrics)
- **Given** Drawer chi tiết người dùng đang mở
- **When** hệ thống tải thông số sử dụng của tài khoản đó
- **Then** phân khu "Tổng quan dữ liệu" hiển thị:
  - Tổng số người thân đã lưu (`total_relatives` từ `dbo.Relatives`)
  - Tổng số sự kiện/dịp lễ đã lên lịch (`total_events` từ `dbo.SchedulesEvents`)
- **And** việc đếm số liệu này được thực thi an toàn qua dịch vụ quản trị phía máy chủ mà không làm rò rỉ dữ liệu nhạy cảm ra ngoài.

#### Scenario AC-04.5: Đóng Drawer bằng nút đóng, click ngoài overlay hoặc phím Escape
- **Given** Drawer chi tiết người dùng đang hiển thị
- **When** Admin thực hiện một trong các thao tác:
  1. Nhấp vào nút `X` ở góc trên Drawer
  2. Nhấp vào vùng overlay nền mờ bên ngoài Drawer
  3. Nhấn phím `Escape` trên bàn phím
- **Then** Drawer đóng lại mượt mà và trả lại tiêu điểm (Focus Restoration) cho nút Kebab vừa kích hoạt.

---

### US-05: Khóa & Mở Khóa Tài Khoản Kèm Modal Xác Nhận (Account Lock & Unlock Lifecycle)
*Là một Quản trị viên hệ thống,*  
*Tôi muốn khóa hoặc mở khóa tài khoản người dùng sau khi xác nhận qua Modal cảnh báo,*  
*Để ngăn chặn người dùng vi phạm tiếp tục sử dụng hệ thống, hoặc khôi phục quyền truy cập khi có khiếu nại hợp lệ.*

#### Scenario AC-05.1: Mở Modal xác nhận khi bấm "Khóa tài khoản"
- **Given** Admin chọn "Khóa tài khoản" từ menu Kebab của người dùng "Nguyễn Văn A" (`ACTIVE`)
- **When** Modal xác nhận khóa xuất hiện trên màn hình
- **Then** Modal hiển thị rõ ràng:
  - Tiêu đề: "Khóa tài khoản người dùng?"
  - Nội dung cảnh báo: Nêu rõ tên và email của người dùng sẽ bị khóa, và tất cả phiên làm việc hiện tại sẽ bị hủy bỏ
  - Hai nút hành động: "Hủy bỏ" và "Xác nhận khóa" (màu cam/đỏ).

#### Scenario AC-05.2: Khóa tài khoản thành công, thu hồi phiên làm việc và cập nhật giao diện
- **Given** Modal xác nhận khóa tài khoản đang hiển thị
- **When** Admin nhấp vào nút "Xác nhận khóa"
- **Then** hệ thống gửi yêu cầu cập nhật trạng thái tài khoản sang máy chủ
- **And** máy chủ cập nhật `account_status = 'DISABLED'` trong bảng `dbo.[user]`
- **And** xóa toàn bộ phiên làm việc của người dùng này trong bảng `dbo.[session]` để đăng xuất họ ngay lập tức
- **And** Modal đóng lại, hiển thị Toast xanh lá: *"Đã khóa tài khoản [Tên] thành công."*
- **And** dòng tài khoản trên bảng lập tức đổi status badge sang "Đã khóa" (`DISABLED`) mà không cần tải lại toàn bộ trang.

#### Scenario AC-05.3: Mở Modal xác nhận khi bấm "Mở khóa tài khoản"
- **Given** Admin chọn "Mở khóa tài khoản" từ menu Kebab của người dùng đang bị khóa (`DISABLED`)
- **When** Modal xác nhận mở khóa xuất hiện
- **Then** Modal hiển thị thông điệp khôi phục quyền truy cập cho người dùng
- **And** cung cấp hai nút hành động: "Hủy bỏ" và "Mở khóa tài khoản" (màu xanh lá / primary).

#### Scenario AC-05.4: Mở khóa tài khoản thành công và khôi phục quyền truy cập
- **Given** Modal xác nhận mở khóa tài khoản đang hiển thị
- **When** Admin nhấp vào nút "Mở khóa tài khoản"
- **Then** máy chủ cập nhật `account_status = 'ACTIVE'` trong bảng `dbo.[user]`
- **And** Modal đóng lại, hiển thị Toast xanh lá: *"Đã mở khóa tài khoản [Tên] thành công."*
- **And** dòng tài khoản trên bảng lập tức đổi status badge sang "Hoạt động" (`ACTIVE`) và người dùng có thể đăng nhập lại bình thường.

---

### US-06: Quy Trình Xóa Tài Khoản An Toàn (Safe Account Deletion Lifecycle)
*Là một Quản trị viên hệ thống,*  
*Tôi muốn xóa tài khoản người dùng thông qua quy trình xác nhận an toàn cao và chuyển sang trạng thái DELETION_PENDING rồi dọn dẹp dữ liệu,*  
*Để tuân thủ quy chuẩn quyền riêng tư và vòng đời tài khoản hiện hữu của Memoha mà không gây lỗi phân tán dữ liệu.*

#### Scenario AC-06.1: Mở Modal cảnh báo xác nhận xóa tài khoản nguy hiểm
- **Given** Admin chọn "Xóa tài khoản" từ menu Kebab của một người dùng
- **When** Modal xác nhận xóa xuất hiện
- **Then** Modal hiển thị cảnh báo mức độ nghiêm trọng:
  - Tiêu đề: "Xác nhận xóa tài khoản vĩnh viễn?"
  - Cảnh báo: Nêu rõ toàn bộ dữ liệu cá nhân, danh sách người thân, sự kiện và quà tặng sẽ bị xóa bỏ vĩnh viễn và không thể khôi phục
  - Ô nhập liệu bảo vệ: Yêu cầu Admin gõ lại chính xác địa chỉ email của người dùng cần xóa
  - Nút "Xác nhận xóa" ban đầu ở trạng thái vô hiệu hóa (`disabled`).

#### Scenario AC-06.2: Xác thực email người dùng trước khi kích hoạt nút xóa
- **Given** Modal xác nhận xóa đang mở cho người dùng có email `user@example.com`
- **When** Admin nhập email vào ô xác nhận:
  - Nếu email nhập vào chưa khớp (ví dụ: `user@examp`): Nút "Xác nhận xóa" vẫn bị vô hiệu hóa
  - Nếu email nhập vào khớp chính xác `user@example.com`: Nút "Xác nhận xóa" sáng lên và cho phép nhấp.

#### Scenario AC-06.3: Chuyển trạng thái DELETION_PENDING và kích hoạt quy trình xóa dữ liệu (Purge)
- **Given** Admin đã nhập đúng email và nhấp vào nút "Xác nhận xóa"
- **When** hệ thống gửi yêu cầu xóa tài khoản lên máy chủ
- **Then** máy chủ cập nhật trạng thái tài khoản sang `account_status = 'DELETION_PENDING'`
- **And** gọi thủ tục dọn dẹp dữ liệu tự động (`dbo.RequestAndDeleteAccount`)
- **And** nếu quy trình dọn dẹp hoàn tất thành công:
  - Hệ thống thông báo Toast: *"Đã xóa vĩnh viễn tài khoản [Tên] thành công."*
  - Tài khoản được gỡ bỏ khỏi bảng danh sách hiển thị
- **And** nếu quy trình dọn dẹp gặp tranh chấp cần xử lý bất đồng bộ (trả về trạng thái `PENDING`):
  - Hệ thống thông báo Toast: *"Đã tiếp nhận yêu cầu xóa tài khoản [Tên]. Dữ liệu đang được tiến hành dọn dẹp."*
  - Dòng tài khoản hiển thị badge trạng thái "Chờ xóa" (`DELETION_PENDING`).

#### Scenario AC-06.4: Xử lý khi có lỗi xảy ra trong quá trình xóa
- **Given** hệ thống đang xử lý yêu cầu xóa tài khoản
- **When** xảy ra lỗi kết nối mạng hoặc lỗi cơ sở dữ liệu nghiêm trọng
- **Then** hệ thống không crash, hiển thị Toast thông báo lỗi rõ ràng: *"Không thể xử lý yêu cầu xóa tài khoản lúc này. Vui lòng thử lại sau."*
- **And** trạng thái tài khoản được giữ an toàn, không bị xóa dở dang.

---

### US-07: Cơ Chế Tự Bảo Vệ & Ngăn Chặn Mất Quản Trị Viên Cuối Cùng (Self-Protection & Last-Admin Guard)
*Là một Quản trị viên hệ thống,*  
*Tôi muốn hệ thống tự động ngăn chặn hành động tự khóa/tự xóa tài khoản của chính mình và ngăn chặn khóa/xóa Admin cuối cùng,*  
*Để đảm bảo an toàn tuyệt đối cho quyền quản trị hệ thống, không bao giờ rơi vào trạng thái mất quyền truy cập Admin.*

#### Scenario AC-07.1: Chặn Admin tự khóa hoặc tự xóa tài khoản của chính mình (Self-protection)
- **Given** Admin A đang đăng nhập vào hệ thống và duyệt danh sách tài khoản
- **When** quan sát dòng tài khoản của chính mình (có `id` trùng với ID của Admin A):
  - Nút Kebab vẫn hiển thị mục "Xem chi tiết"
  - Mục **"Khóa tài khoản"** và **"Xóa tài khoản"** bị vô hiệu hóa (`disabled`) trên menu, kèm biểu tượng ổ khóa và tooltip giải thích: *"Bạn không thể tự khóa hoặc xóa tài khoản của chính mình."*
- **When** có yêu cầu gọi API trực tiếp nhằm khóa/xóa chính mình:
  - Máy chủ kiểm tra `targetUserId === currentAdminId` và từ chối yêu cầu với mã lỗi `400 Bad Request` kèm thông điệp: *"Không thể tự khóa hoặc xóa tài khoản đang đăng nhập."*

#### Scenario AC-07.2: Chặn khóa hoặc xóa tài khoản Quản trị viên cuối cùng (Last-Admin Guard)
- **Given** hệ thống hiện chỉ còn duy nhất 1 Quản trị viên đang hoạt động (`COUNT(app_role = 'CATALOG_ADMIN' AND account_status = 'ACTIVE') === 1`)
- **When** có thao tác hoặc yêu cầu API nhằm khóa hoặc xóa tài khoản Quản trị viên duy nhất này
- **Then** hệ thống lập tức từ chối hành động và hiển thị cảnh báo nghiêm ngặt:
  - *"Hệ thống phải có ít nhất một Quản trị viên đang hoạt động. Không thể khóa hoặc xóa Quản trị viên cuối cùng."*
- **And** trạng thái tài khoản Admin đó được bảo toàn nguyên vẹn.

#### Scenario AC-07.3: Phản hồi lỗi thân thiện và an toàn từ máy chủ
- **Given** một hành vi vi phạm quy tắc bảo vệ xảy ra
- **When** máy chủ trả về lỗi vi phạm bảo vệ (`Self-protection` hoặc `Last-Admin Guard`)
- **Then** giao diện hiển thị hộp thoại cảnh báo lịch sự, không lộ chi tiết kỹ thuật nhạy cảm hay stack trace ra ngoài.

---

## 4. MA TRẬN TRUY VẾT YÊU CẦU (TRACEABILITY MATRIX)

| Yêu cầu từ Epic NHA-23 & Nhiệm vụ NHA-24 | Tiêu chí Nghiệm thu (AC) | Thành phần UI / API / Data tương ứng | Phương thức Kiểm thử Xác minh |
|---|---|---|---|
| **Bảo vệ quyền truy cập Admin (Server-side RBAC)** | **AC-01.1** | `src/app/(admin)/accounts/page.tsx` & `requireCatalogAdmin` | Đăng nhập Admin, kiểm tra vào trang thành công |
| **Chặn truy cập trái phép đối với User thường/Khách** | **AC-01.2** | Layout guard & API HTTP middleware | Đăng nhập User thường / không đăng nhập, kiểm tra redirect hoặc 403 |
| **Header "Quản lý người dùng" & 3 thẻ Stats** | **AC-01.3** | Header Component & Stats Cards Grid | Kiểm tra hiển thị đúng tiêu đề và số liệu 3 thẻ |
| **Định nghĩa chỉ số "User mới tuần này" (từ Thứ Hai)** | **AC-01.4** | Stats Calculation Query (`createdAt >= Monday`) | Tạo user trước/sau Thứ Hai, kiểm tra số đếm tăng chính xác |
| **Tìm kiếm theo Tên hoặc Email (Debounce, Case-insensitive)** | **AC-02.1** | Search Input Toolbar & Query Handler | Nhập tên/email hoa thường, không dấu, kiểm tra lọc đúng |
| **Bộ lọc Trạng thái (Tất cả / Hoạt động / Đã khóa)** | **AC-02.2** | Status Filter Dropdown / Tabs | Chọn từng trạng thái, kiểm tra danh sách lọc tương ứng |
| **Bộ lọc Vai trò (Tất cả / Thành viên / Quản trị viên)** | **AC-02.3** | Role Filter Dropdown / Tabs | Chọn User/Admin, kiểm tra danh sách hiển thị đúng role |
| **Kết hợp đồng thời Search + Filter Status + Filter Role** | **AC-02.4** | Multi-filter Pipeline | Kết hợp cả 3 điều kiện, kiểm tra logic AND chuẩn xác |
| **Trạng thái rỗng không có kết quả & Nút xóa bộ lọc** | **AC-02.5** | Empty Filter State Component | Nhập từ khóa không khớp, kiểm tra hiện empty và nút xóa |
| **Cột thông tin chuẩn mực trên bảng (6 cột)** | **AC-03.1** | Accounts Table Structure | Kiểm tra đầy đủ 6 cột: User, Email, Ngày, Role, Status, Kebab |
| **Render Avatar kèm fallback chữ cái đầu (Initials)** | **AC-03.2** | UserAvatar Component & Initials generator | Kiểm tra tài khoản có/không có ảnh avatar |
| **Phân trang danh sách 10 dòng/trang (PageSize = 10)** | **AC-03.3** | Pagination Controller (`pageSize = 10`) | Kiểm tra danh sách hiển thị tối đa 10 dòng/trang |
| **Điều hướng phân trang & Kiểm soát biên đầu/cuối** | **AC-03.4** | Pagination Prev/Next Buttons | Kiểm tra disabled nút ở Trang 1 và Trang cuối |
| **Bảo toàn Search/Filter khi chuyển trang & Reset page** | **AC-03.5** | URL SearchParams Sync | Chuyển trang giữ search/filter, đổi filter reset về page 1 |
| **Menu Kebab per-row hiển thị đúng ngữ cảnh** | **AC-04.1** | Kebab Context Menu Component | Kiểm tra menu hiện Khóa với Active, Mở khóa với Disabled |
| **Mở Drawer chi tiết hồ sơ người dùng (Read-only)** | **AC-04.2** | UserDetailDrawer Component | Bấm Xem chi tiết, kiểm tra Drawer trượt ra với info read-only |
| **Hiển thị phiên đăng nhập gần nhất (Login Activity)** | **AC-04.3** | Drawer Login Section (`dbo.[session]`) | Kiểm tra thời gian, IP, User Agent của phiên gần nhất |
| **Hiển thị tổng số sự kiện và tổng số người thân** | **AC-04.4** | Drawer Usage Stats Section | Kiểm tra số lượng sự kiện/người thân hiển thị chuẩn xác |
| **Đóng Drawer bằng nút X, overlay hoặc phím Escape** | **AC-04.5** | Drawer Keyboard & Overlay Handlers | Kiểm tra đóng drawer bằng phím Esc và click outside |
| **Modal xác nhận Khóa tài khoản** | **AC-05.1** | LockAccountConfirmModal | Bấm Khóa tài khoản, kiểm tra hiện modal cảnh báo |
| **Khóa tài khoản thành công & Thu hồi phiên** | **AC-05.2** | `PATCH /api/admin/accounts/[id]` (Lock) | Xác nhận khóa, kiểm tra status DISABLED và phiên bị xóa |
| **Modal xác nhận Mở khóa tài khoản** | **AC-05.3** | UnlockAccountConfirmModal | Bấm Mở khóa, kiểm tra hiện modal xác nhận nhẹ nhàng |
| **Mở khóa tài khoản thành công** | **AC-05.4** | `PATCH /api/admin/accounts/[id]` (Unlock) | Xác nhận mở khóa, kiểm tra status ACTIVE trở lại |
| **Modal cảnh báo xóa tài khoản (Nhập email xác nhận)** | **AC-06.1** | DeleteAccountConfirmModal | Bấm Xóa, kiểm tra modal nguy hiểm và ô nhập email |
| **Validation email xác thực trước khi bật nút xóa** | **AC-06.2** | Client-side email matcher | Nhập sai email nút tắt, nhập đúng email nút sáng |
| **Chuyển DELETION_PENDING và thực thi quy trình Purge** | **AC-06.3** | `DELETE /api/admin/accounts/[id]` | Kiểm tra quy trình xóa 2 pha và phản hồi Toast |
| **Xử lý lỗi mạng / lỗi server khi xóa** | **AC-06.4** | Error Boundary & Toast Feedback | Giả lập lỗi server, kiểm tra dữ liệu an toàn và hiện thông báo |
| **Chặn Admin tự khóa hoặc tự xóa chính mình** | **AC-07.1** | Self-protection Guard (UI & API) | Kiểm tra disabled action trên dòng của mình và chặn ở API |
| **Chặn khóa hoặc xóa Admin cuối cùng (Last-Admin Guard)**| **AC-07.2** | Last-Admin Integrity Check | Thử khóa Admin duy nhất, kiểm tra chặn và thông báo lỗi |
| **Phản hồi lỗi bảo vệ thân thiện từ máy chủ** | **AC-07.3** | Server Error Response Handler | Kiểm tra mã lỗi và thông điệp không làm lộ stack trace |

---

## 5. BẢNG THEO DÕI QUYẾT ĐỊNH NGHIỆP VỤ & CÂU HỎI CẦN PO/SA (DECISION LOG & DEPENDENCIES)

### 5.1 Danh sách quyết định nghiệp vụ cần PO xác nhận (PO Decision Log)
| STT | Vấn đề / Câu hỏi nghiệp vụ | Phân tích & Đề xuất Khuyến nghị của BA | Trạng thái |
|---|---|---|---|
| **PO-Q1** | **Định nghĩa mốc "Người dùng mới tuần này"**: Nên tính theo tuần dương lịch từ Thứ Hai (`00:00:00` Thứ Hai đến hiện tại) hay theo khung thời gian trượt 7 ngày gần nhất (`now - 7 days`)? | **Khuyến nghị**: Chọn **từ 00:00:00 Thứ Hai của tuần hiện tại** (theo chuẩn ISO-8601 và văn hóa làm việc Việt Nam). Giúp số liệu đồng bộ với chu kỳ báo cáo tuần của doanh nghiệp. | **BASELINE ĐỀ XUẤT (Chờ PO gật đầu)** |
| **PO-Q2** | **Xử lý hiển thị tài khoản Onboarding (`PENDING_EMAIL`, `PENDING_CONSENT`)**: Người dùng chưa hoàn tất onboarding có nên hiển thị trong danh sách chung không và hiển thị thế nào? | **Khuyến nghị**: Vẫn hiển thị trong tab "Tất cả" với badge màu vàng hổ phách *"Chưa kích hoạt"* để Admin biết được số lượng người dùng đang kẹt ở bước đăng ký. Không gộp vào nhóm "Hoạt động" (`ACTIVE`). | **BASELINE ĐỀ XUẤT** |
| **PO-Q3** | **Thao tác Mở khóa có bắt buộc Modal xác nhận không?**: Thao tác khóa tài khoản là nguy hiểm nên cần confirm, vậy thao tác mở khóa có cần Modal confirm không hay chỉ cần 1 click? | **Khuyến nghị**: **Nên có Modal xác nhận nhẹ nhàng** (`AC-05.3`) để tránh Admin click nhầm làm mở khóa tài khoản đang bị điều tra/xử lý vi phạm. | **ĐÃ THIẾT KẾ BASELINE** |

### 5.2 Danh mục phụ thuộc kỹ thuật cần Solution Architect (SA) xác minh (SA Technical Dependencies)
| STT | Hạng mục phụ thuộc kỹ thuật | Phân tích hiện trạng kiến trúc Memoha | Hành động cần SA xác nhận |
|---|---|---|---|
| **SA-D1** | **Truy xuất Lịch sử đăng nhập (Login History) vs Phiên hoạt động (Active Sessions)** | Bảng `dbo.[session]` của Better-Auth chỉ lưu trữ các phiên đang hoạt động (`active/valid sessions`) và tự xóa khi hết hạn/logout; hiện chưa có bảng `UserLoginAudit` lưu toàn bộ lịch sử đăng nhập theo thời gian. | SA phê duyệt: Giai đoạn 1 hiển thị các phiên gần nhất từ `dbo.[session]`. Nếu cần audit trail đầy đủ, SA sẽ lên migration bổ sung bảng audit log sau. |
| **SA-D2** | **Cơ chế đếm Cross-Tenant Aggregation (`total_events`, `total_relatives`)** | Các bảng `dbo.Relatives` và `dbo.SchedulesEvents` đang bị bảo vệ nghiêm ngặt bởi RLS `dbo.TenantPolicy` (chỉ cho phép user đọc dữ liệu của chính mình thông qua `SESSION_CONTEXT('user_id')`). | SA cung cấp Stored Procedure quản trị (ví dụ: `dbo.AdminGetUserStats @target_user_id`) chạy với quyền `WITH EXECUTE AS OWNER` để đếm an toàn mà không cần tắt RLS. |
| **SA-D3** | **Cơ chế gọi xóa tài khoản Admin (`RequestAndDeleteAccount`)** | Thủ tục `dbo.RequestAndDeleteAccount` hiện tại kiểm tra `SESSION_CONTEXT('user_id') == @user_id` (chỉ cho phép chính user tự xóa). | SA cần tạo thủ tục quản trị riêng: `dbo.AdminDeleteAccount @admin_user_id, @target_user_id` để Admin có quyền kích hoạt quy trình xóa hợp lệ và ghi audit log. |

---

## 6. ĐỊNH NGHĨA HOÀN THÀNH CỦA BA (DEFINITION OF DONE - DOD)
- [x] Đã hoàn thành đặc tả 100% các yêu cầu từ Epic Linear `NHA-23` và nhiệm vụ `NHA-24`.
- [x] Phân rã thành **7 User Stories** độc lập với đầy đủ **30 kịch bản Acceptance Criteria (AC)** chuẩn Gherkin đơn trị (`Given/When/Then`), có thể kiểm thử tự động được ngay.
- [x] Lập Ma trận truy vết (Traceability Matrix) đạt độ phủ **30/30 ACs (100%)**.
- [x] Xác định rõ ràng các ranh giới cấm: Không thêm chức năng phân quyền role, không đổi email/mật khẩu, không hard-delete tức thời.
- [x] Đặc tả chi tiết cơ chế bảo vệ kép: Self-protection (chặn tự khóa/tự xóa) và Last-Admin Guard (bảo vệ Admin cuối cùng).
- [x] Phân biệt minh bạch giữa dữ liệu có sẵn trong hệ thống và các phụ thuộc kỹ thuật cần SA xác minh (Login history, Cross-tenant counts, Admin delete procedure).
- [x] Không sửa mã nguồn ứng dụng, không sửa migration CSDL, bảo toàn nguyên vẹn worktree git.
