# TÀI LIỆU ĐẶC TẢ YÊU CẦU NGHIỆP VỤ (BUSINESS REQUIREMENTS SPECIFICATION)

## MODULE: QUẢN LÝ TÀI KHOẢN, PHẢN HỒI NGƯỜI DÙNG & BẢO VỆ PHÂN QUYỀN ADMIN
- **Mã tài liệu**: `SPEC-ADMIN-USERS-FEEDBACK.md`
- **Phiên bản**: v1.0
- **Ngày phát hành**: 04/11/2026
- **Tác giả**: Chuyên viên BA (@agent-ba)
- **Đối tượng bàn giao**: Solution Architect (@agent-sa), UI/UX Designer (@agent-designer), Developer (@agent-developer), QA Tester (@agent-tester), Project Manager (@agent-pm)
- **Tài liệu & Căn cứ tham chiếu**:
  1. Chỉ đạo trực tiếp từ PM (@agent-pm) ngày 04/11/2026 về 3 tính năng trọng tâm và middleware phân quyền.
  2. Triết lý thiết kế hệ thống Memoha: **Warm Minimalist / Editorial** tinh tế, ấm áp, liền mạch.
  3. CSDL hiện hữu:
     - `dbo.[user]`: `id`, `name`, `email`, `emailVerified`, `image`, `createdAt`, `updatedAt`, `account_status` (`PENDING_EMAIL`, `PENDING_CONSENT`, `ACTIVE`, `DELETION_PENDING`, `DISABLED`), `app_role` (`USER`, `CATALOG_ADMIN`).
     - `dbo.[session]`: `id`, `expiresAt`, `token`, `createdAt`, `updatedAt`, `ipAddress`, `userAgent`, `userId`.
     - Stored Procedure `dbo.RequestAndDeleteAccount` (`V010__account_lifecycle.sql`): Chuyển `account_status = 'DELETION_PENDING'` rồi thực hiện cascade purge.
  4. AppShell & Sidebar: `src/components/app-shell.tsx` (Chân Sidebar có User Profile Popover và nút Đăng xuất).
  5. Cơ chế phân quyền hiện hữu: `src/server/auth/require-user.ts`, `src/server/auth/require-page-user.ts` (kiểm tra `app_role === 'CATALOG_ADMIN'`).

---

## 1. TỔNG QUAN & NGUYÊN TẮC NGHIỆP VỤ (BUSINESS OVERVIEW & GUARDRAILS)

### 1.1 Mục tiêu & Tầm nhìn Nghiệp vụ
Tài liệu này chuẩn hóa nghiệp vụ cho 3 thành phần cốt lõi mở rộng năng lực vận hành và gắn kết cộng đồng người dùng của Memoha:
1. **Quản lý Tài khoản Người dùng (`/admin/users`)**: Cung cấp cho Admin góc nhìn toàn cảnh về tài khoản người dùng trong hệ thống (Avatar, Tên, Email, Ngày đăng ký, Vai trò, Trạng thái), tra cứu nhanh chóng, xem thông tin chi tiết qua Slide-over Drawer, khóa/mở khóa tài khoản an toàn và xóa tài khoản có xác nhận bảo vệ.
2. **Form Góp ý & Báo lỗi (User Feedback)**: Điểm chạm lắng nghe phản hồi của người dùng tích hợp ngay tại Sidebar (gần nút Đăng xuất), cho phép gửi phân loại (Lỗi hệ thống, Giao diện UI/UX, Đề xuất tính năng mới), tiêu đề, mô tả và ảnh đính kèm minh họa.
3. **Quản lý Feedback dạng Kanban (`/admin/feedbacks`)**: Bảng Kanban 3 cột trực quan ('Tiếp nhận mới', 'Đang xử lý', 'Đã hoàn tất') với tương tác kéo thả mượt mà, xem chi tiết và cập nhật tiến độ xử lý bằng ghi chú nội bộ.
4. **Bảo mật Phân quyền Admin Route Guard (`/admin/*`)**: Middleware chặn truy cập trái phép tầng Edge/Server, đảm bảo chỉ người dùng có quyền Quản trị viên (`CATALOG_ADMIN`) mới có thể truy cập các route và API quản trị.

### 1.2 Các Nguyên tắc Bất biến & Ranh giới Cấm (Guardrails & Anti-Jobs)
1. **Bảo vệ Phân quyền Tuyệt đối (Server-Side RBAC Guard)**:
   - Mọi route `/admin/*` và `/api/admin/*` bắt buộc phải được bảo vệ bằng middleware kiểm tra phân quyền.
   - Tuyệt đối không dựa dẫm vào việc ẩn/hiện nút trên UI phía Client để đảm bảo an toàn.
   - Người dùng chưa đăng nhập khi vào `/admin/*` chuyển hướng về `/login?redirect=...`.
   - Người dùng có vai trò `USER` khi vào `/admin/*` bị chặn ngay lập tức (redirect về `/home` hoặc trả HTTP 403 Forbidden).
2. **Tự bảo vệ & Bảo vệ Admin cuối cùng (Self-Protection & Last-Admin Guard)**:
   - Admin đang đăng nhập **tuyệt đối không thể tự khóa hoặc tự xóa tài khoản của chính mình** (`targetUserId !== currentAdminId`).
   - Hệ thống **tuyệt đối chặn khóa hoặc xóa Admin duy nhất còn lại** trong hệ thống nhằm ngăn ngừa sự cố mất quyền kiểm soát toàn bộ ứng dụng.
3. **Quy trình Xóa hai pha (Safe Deletion Compliance)**:
   - Thao tác xóa tài khoản từ Admin **không phải** là hard-delete tức thời một bảng mà tuân thủ quy trình vòng đời: chuyển sang `DELETION_PENDING`, vô hiệu hóa phiên đăng nhập, sau đó thực hiện Stored Procedure xóa liên đới (cascade purge) dữ liệu cá nhân theo đúng chính sách bảo vệ dữ liệu người dùng.
4. **Kéo thả An toàn & Optimistic UI Rollback (Kanban Integrity)**:
   - Khi kéo thả card feedback trên Kanban, giao diện cập nhật ngay lập tức (Optimistic UI) để mang lại trải nghiệm mượt mà.
   - Nếu gọi API cập nhật trạng thái thất bại (lỗi mạng, server 500), hệ thống **bắt buộc phải tự động hoàn tác vị trí thẻ (revert/rollback)** về cột ban đầu và bắn Toast thông báo lỗi rõ ràng cho Admin.
5. **Ranh giới Cấm của BA (Anti-Jobs)**:
   - Không tự ý sinh thêm tính năng đổi mật khẩu, impersonate (mạo danh) người dùng.
   - Không can thiệp code ứng dụng; giữ vững vai trò bàn giao đặc tả chuẩn mực cho SA, Designer, Developer và QA.

---

## 2. MIỀN DỮ LIỆU & MÔ HÌNH TRẠNG THÁI (DOMAIN MODEL & STATE MACHINE)

### 2.1 Mô hình Dữ liệu Thực thể (Entity Definition)

#### 1. Thực thể Phản hồi Người dùng (`Feedback`)
| Trường dữ liệu | Kiểu dữ liệu | Bắt buộc | Diễn giải nghiệp vụ |
| :--- | :--- | :---: | :--- |
| `id` | UUID / String | Có | Khóa chính định danh phản hồi |
| `userId` | UUID / String | Có | Người gửi phản hồi (liên kết bảng `[user]`) |
| `userName` | String | Có | Tên hiển thị người gửi tại thời điểm tạo |
| `userEmail` | String | Có | Email người gửi để tiện liên hệ phản hồi |
| `userAvatar` | String (URL) | Không | Ảnh đại diện của người gửi |
| `category` | Enum | Có | Phân loại: `SYSTEM_BUG`, `UIUX_ISSUE`, `FEATURE_REQUEST` |
| `title` | String (5–120) | Có | Tiêu đề tóm tắt phản hồi |
| `description` | String (10–2000)| Có | Mô tả chi tiết vấn đề hoặc đề xuất |
| `attachmentUrl` | String (URL) | Không | Đường dẫn ảnh chụp màn hình minh họa (tối đa 5MB) |
| `status` | Enum | Có | Trạng thái Kanban: `NEW`, `IN_PROGRESS`, `RESOLVED` |
| `internalNotes` | String (0–2000) | Không | Ghi chú nội bộ của Admin về tiến độ, nguyên nhân, link fix |
| `createdAt` | Datetime (UTC) | Có | Thời điểm gửi phản hồi |
| `updatedAt` | Datetime (UTC) | Có | Thời điểm cập nhật trạng thái hoặc ghi chú gần nhất |

#### 2. Danh mục Phân loại Phản hồi (`FeedbackCategory`)
- `SYSTEM_BUG`: Lỗi hệ thống (Chức năng không chạy, crash, lỗi dữ liệu). Badge: **Đỏ / Hồng** (`bg-rose-50 text-rose-700 border-rose-200`).
- `UIUX_ISSUE`: Giao diện UI/UX (Màu sắc, phông chữ, bố cục, khoảng cách, trải nghiệm vuốt chạm). Badge: **Tím / Lam** (`bg-indigo-50 text-indigo-700 border-indigo-200`).
- `FEATURE_REQUEST`: Đề xuất tính năng mới (Mong muốn tính năng/cải tiến mới). Badge: **Hổ phách / Vàng ấm** (`bg-amber-50 text-amber-700 border-amber-200`).

#### 3. Mô hình Vòng đời Feedback Kanban (`FeedbackStatus`)
```mermaid
stateDiagram-v2
    [*] --> NEW: User gửi phản hồi từ Sidebar
    NEW --> IN_PROGRESS: Admin kéo sang cột 'Đang xử lý'
    IN_PROGRESS --> RESOLVED: Admin kéo sang cột 'Đã hoàn tất' (hoặc fix xong)
    RESOLVED --> IN_PROGRESS: Admin phát hiện tái lỗi / cần xử lý thêm
    IN_PROGRESS --> NEW: Admin hoàn trả về hàng đợi mới
    NEW --> RESOLVED: Admin đánh dấu đã hoàn tất trực tiếp
```

---

## 3. DANH SÁCH USER STORIES & TIÊU CHÍ NGHIỆM THU (ACCEPTANCE CRITERIA)

### PHẦN 1: MÀN HÌNH QUẢN LÝ TÀI KHOẢN (ADMIN - `/admin/users`)

#### US-01: Bảng Dữ liệu Tài khoản & Phân trang (Data Table & Pagination)
> **As a** Quản trị viên hệ thống (Admin),  
> **I want** xem danh sách toàn bộ tài khoản người dùng dưới dạng bảng dữ liệu rõ ràng, có phân trang,  
> **So that** tôi có thể nắm bắt quy mô người dùng và tra cứu tài khoản một cách tiện lợi.

- **`AC-01.1` (Cấu trúc Bảng dữ liệu người dùng)**:
  - **Given** Admin truy cập vào đường dẫn `/admin/users`,
  - **When** trang tải dữ liệu thành công,
  - **Then** hệ thống hiển thị bảng dữ liệu gồm 7 cột chuẩn mực:
    1. **Người dùng (Avatar & Tên)**: Avatar tròn (hoặc chữ cái đầu tên trên nền màu nếu không có ảnh) kèm họ tên hiển thị.
    2. **Email**: Địa chỉ email của người dùng (kèm icon tick xanh nếu `emailVerified = true`).
    3. **Ngày tham gia**: Định dạng ngày tháng `DD/MM/YYYY` (ví dụ: `28/10/2026`).
    4. **Vai trò**: Badge màu phân biệt:
       - `Admin` (`CATALOG_ADMIN`): Badge tím phong cách Editorial (`bg-purple-50 text-purple-700 border-purple-200`).
       - `User` (`USER`): Badge xám nhạt trung tính (`bg-gray-100 text-gray-700 border-gray-200`).
    5. **Trạng thái**: Badge màu rõ ràng:
       - `Hoạt động` (`ACTIVE`): Badge xanh ngọc (`bg-emerald-50 text-emerald-700 border-emerald-200`).
       - `Đã khóa` (`DISABLED`): Badge đỏ đất (`bg-rose-50 text-rose-700 border-rose-200`).
       - `Chờ xóa` (`DELETION_PENDING`): Badge vàng cảnh báo (`bg-amber-50 text-amber-700 border-amber-200`).
       - `Chưa kích hoạt` (`PENDING_EMAIL` / `PENDING_CONSENT`): Badge xám bạc (`bg-slate-100 text-slate-600`).
    6. **Hành động**: Nút 3 chấm thẳng hàng (`kebab menu` - `MoreVertical`) mở Action Menu ngữ cảnh.

- **`AC-01.2` (Phân trang 10 người dùng mỗi trang)**:
  - **Given** hệ thống có số lượng người dùng vượt quá 10,
  - **When** bảng dữ liệu hiển thị,
  - **Then** mỗi trang hiển thị tối đa 10 người dùng (`pageSize = 10`),
  - **And** thanh phân trang ở chân bảng hiển thị rõ số trang hiện tại, tổng số trang (ví dụ: *"Trang 1 / 5 (Tổng số 48 người dùng)"*),
  - **And** nút "Trang trước" bị vô hiệu hóa khi ở Trang 1; nút "Trang sau" bị vô hiệu hóa khi ở trang cuối cùng,
  - **And** khi chuyển trang, giữ nguyên các tham số tìm kiếm và bộ lọc đang chọn trên thanh URL query parameters (`page`, `search`, `status`, `role`).

---

#### US-02: Thanh Công cụ Tìm kiếm & Lọc Đa tiêu chí (Toolbar Search & Filters)
> **As a** Quản trị viên hệ thống (Admin),  
> **I want** tìm kiếm theo tên/email và lọc theo vai trò, trạng thái,  
> **So that** tôi nhanh chóng tìm ra tài khoản cần quản lý mà không phải duyệt từng trang.

- **`AC-02.1` (Tìm kiếm Debounce theo Tên hoặc Email)**:
  - **Given** Admin đang ở trang `/admin/users`,
  - **When** Admin nhập từ khóa vào ô input "Tìm theo tên hoặc email...",
  - **Then** hệ thống tự động debounce 300ms rồi thực hiện truy vấn lọc theo điều kiện không phân biệt hoa thường và không phân biệt dấu tiếng Việt (insensitively matches `name` OR `email`),
  - **And** hệ thống tự động đưa số trang về Trang 1 (`page = 1`).

- **`AC-02.2` (Lọc theo Trạng thái tài khoản)**:
  - **Given** Admin chọn dropdown "Trạng thái",
  - **When** Admin chọn một giá trị:
    - `Tất cả` (`ALL`): Hiển thị mọi trạng thái.
    - `Hoạt động` (`ACTIVE`): Chỉ hiển thị tài khoản đang hoạt động bình thường.
    - `Đã khóa` (`DISABLED`): Chỉ hiển thị tài khoản đang bị khóa.
  - **Then** bảng dữ liệu làm mới ngay lập tức theo đúng trạng thái được chọn và reset về trang 1.

- **`AC-02.3` (Lọc theo Vai trò tài khoản)**:
  - **Given** Admin chọn dropdown "Vai trò",
  - **When** Admin chọn một giá trị:
    - `Tất cả` (`ALL`): Hiển thị mọi vai trò.
    - `Quản trị viên` (`CATALOG_ADMIN`): Chỉ hiển thị các tài khoản có quyền Admin.
    - `Người dùng` (`USER`): Chỉ hiển thị tài khoản người dùng tiêu chuẩn.
  - **Then** bảng dữ liệu lọc chính xác theo vai trò đã chọn.

- **`AC-02.4` (Trạng thái Rỗng - Empty State khi tìm kiếm không có kết quả)**:
  - **Given** Admin tìm kiếm từ khóa hoặc áp dụng bộ lọc không khớp với bất kỳ tài khoản nào,
  - **When** bảng dữ liệu trả về 0 kết quả,
  - **Then** hệ thống hiển thị khối Empty State trang nhã ở giữa bảng với icon kính lúp, thông điệp: *"Không tìm thấy tài khoản người dùng nào phù hợp"* kèm nút phụ *"Xóa bộ lọc"* để đưa tất cả tiêu chí về mặc định.

---

#### US-03: Xem Chi tiết Tài khoản qua Slide-over Drawer (Account Detail Drawer)
> **As a** Quản trị viên hệ thống (Admin),  
> **I want** xem chi tiết hồ sơ tài khoản và thống kê sử dụng qua một ngăn kéo trượt (Drawer) từ bên phải,  
> **So that** tôi có đầy đủ bối cảnh về người dùng mà không bị mất trang hiện tại.

- **`AC-03.1` (Mở Drawer từ Action Menu dòng)**:
  - **Given** Admin nhấp vào nút 3 chấm (`kebab menu`) ở một dòng tài khoản,
  - **When** Admin chọn mục `Xem chi tiết`,
  - **Then** một Slide-over Drawer trượt êm ái từ mép phải màn hình sang (`transition-transform duration-300 ease-in-out`),
  - **And** nền màn hình phía sau có lớp phủ mờ nhẹ (`bg-black/30 backdrop-blur-sm`).

- **`AC-03.2` (Nội dung thông tin hiển thị trong Drawer)**:
  - **Given** Drawer mở ra,
  - **Then** hiển thị đầy đủ các trường thông tin:
    1. **Header Drawer**: Avatar lớn, Họ tên, Badge Vai trò và Badge Trạng thái hiện tại.
    2. **Thông tin định danh**: Email, Trạng thái xác thực email (`Đã xác thực` / `Chưa xác thực`), ID tài khoản.
    3. **Thời gian**: Ngày tạo tài khoản (`createdAt` định dạng `DD/MM/YYYY HH:mm`), Thời điểm cập nhật gần nhất.
    4. **Hoạt động đăng nhập**: Lần đăng nhập gần nhất (`lastLoginAt` - từ bảng `[session]`), Địa chỉ IP đăng nhập gần nhất và Trình duyệt/Thiết bị (`userAgent`).
    5. **Thống kê hoạt động cá nhân CRM**: Tổng số người thân đã tạo (`totalRelatives`), Tổng số sự kiện đã lên lịch (`totalEvents`).
    6. **Nút đóng Drawer**: Nút icon `X` ở góc trên bên phải và cho phép đóng bằng phím `Escape` hoặc nhấp vào vùng backdrop mờ.

---

#### US-04: Khóa & Mở khóa Tài khoản (Account Lock & Unlock Guard)
> **As a** Quản trị viên hệ thống (Admin),  
> **I want** khóa tài khoản vi phạm hoặc mở khóa cho tài khoản đã khắc phục,  
> **So that** tôi kiểm soát được quyền truy cập vào hệ thống một cách chủ động và an toàn.

- **`AC-04.1` (Khóa tài khoản đang hoạt động)**:
  - **Given** tài khoản đích đang có trạng thái `Hoạt động` (`ACTIVE`) và không phải là tài khoản của chính Admin đang thao tác,
  - **When** Admin chọn hành động `Khóa tài khoản` từ menu 3 chấm,
  - **Then** hệ thống hiển thị Modal xác nhận với tiêu đề *"Khóa tài khoản người dùng"*, cảnh báo rõ: *"Người dùng này sẽ bị đăng xuất ngay lập tức và không thể đăng nhập vào Memoha cho đến khi được mở khóa lại."*,
  - **When** Admin nhấn xác nhận *"Khóa tài khoản"*,
  - **Then** nút xác nhận chuyển sang trạng thái Loading (Spinner),
  - **And** hệ thống gọi API cập nhật `account_status = 'DISABLED'`, hủy toàn bộ session hiện hoạt của người dùng đó trong bảng `[session]`,
  - **And** đóng modal, đổi tức thời badge của dòng đó sang `Đã khóa` (`bg-rose-50 text-rose-700`), bắn Toast thông báo thành công: *"Đã khóa tài khoản thành công."*.

- **`AC-04.2` (Mở khóa tài khoản đang bị khóa)**:
  - **Given** tài khoản đích đang có trạng thái `Đã khóa` (`DISABLED`),
  - **When** Admin chọn hành động `Mở khóa tài khoản`,
  - **Then** hệ thống hiển thị Modal xác nhận mở khóa,
  - **When** Admin xác nhận, hệ thống cập nhật `account_status = 'ACTIVE'`, badge đổi thành `Hoạt động` (`bg-emerald-50 text-emerald-700`), và bắn Toast: *"Đã mở khóa tài khoản thành công."*.

- **`AC-04.3` (Ranh giới Tự bảo vệ - Self-Protection Guard)**:
  - **Given** dòng tài khoản hiển thị trên bảng chính là tài khoản của Admin đang đăng nhập (`account.id === currentAdmin.id`),
  - **Then** mục `Khóa tài khoản` trong menu 3 chấm bị làm mờ và vô hiệu hóa (`disabled`), kèm tooltip giải thích: *"Bạn không thể tự khóa tài khoản của chính mình"*,
  - **And** nếu Admin cố tình gửi request trực tiếp qua API, backend trả mã lỗi `400 Bad Request` với message: `"Không thể khóa tài khoản của chính bạn"`.

- **`AC-04.4` (Ranh giới Bảo vệ Admin duy nhất - Last-Admin Guard)**:
  - **Given** hệ thống chỉ còn duy nhất 1 tài khoản có vai trò `CATALOG_ADMIN`,
  - **When** bất kỳ hành động khóa tài khoản Admin đó được gọi,
  - **Then** hệ thống chặn hoàn toàn và trả thông báo lỗi: *"Hệ thống phải có ít nhất một Quản trị viên hoạt động. Không thể khóa Quản trị viên cuối cùng."*.

---

#### US-05: Xóa Tài khoản An toàn với Modal Xác nhận (Safe Account Deletion)
> **As a** Quản trị viên hệ thống (Admin),  
> **I want** xóa tài khoản theo yêu cầu hoặc xử lý tài khoản vi phạm nghiêm trọng với modal làm mờ nền xác thực cẩn thận,  
> **So that** loại bỏ triệt để nguy cơ xóa nhầm dữ liệu người dùng.

- **`AC-05.1` (Modal Xác nhận Xóa Tài khoản có Backdrop Blur)**:
  - **Given** Admin chọn `Xóa tài khoản` từ menu 3 chấm của một người dùng (khác với tài khoản Admin hiện tại),
  - **When** Modal mở ra ở chính giữa màn hình,
  - **Then** toàn bộ phông nền phía sau bị làm mờ rõ rệt (`backdrop-blur-md bg-black/50`),
  - **And** Modal hiển thị biểu tượng cảnh báo nguy hiểm màu đỏ (`AlertTriangle`), nêu rõ tên và email của tài khoản sắp xóa,
  - **And** cảnh báo: *"Hành động này sẽ đưa tài khoản vào quy trình xóa vĩnh viễn dữ liệu. Mọi người thân, sự kiện và tương tác liên quan sẽ bị xóa sạch theo chính sách dữ liệu."*,
  - **And** yêu cầu Admin nhập chữ xác nhận (ví dụ: gõ lại đúng email của tài khoản đó hoặc nhập chữ `"XOA"`) trước khi nút *"Xác nhận xóa"* được sáng lên (`disabled = false`).

- **`AC-05.2` (Vòng đời Xóa hai pha qua Stored Procedure)**:
  - **Given** Admin đã nhập đúng chữ xác nhận và nhấn *"Xác nhận xóa"*,
  - **When** hệ thống xử lý,
  - **Then** backend thực hiện chuyển `account_status = 'DELETION_PENDING'`, thu hồi toàn bộ token đăng nhập và kích hoạt thủ tục `RequestAndDeleteAccount` để dọn dẹp dữ liệu,
  - **And** bắn Toast: *"Tài khoản đã được đưa vào tiến trình xóa vĩnh viễn thành công."*,
  - **And** bảng dữ liệu làm mới lại danh sách người dùng.

- **`AC-05.3` (Chặn xóa tài khoản của chính mình & Admin cuối cùng)**:
  - **Given** tài khoản được chọn là chính Admin hiện tại hoặc Admin duy nhất còn lại,
  - **Then** nút `Xóa tài khoản` bị vô hiệu hóa hoàn toàn, chặn cả ở tầng giao diện lẫn API backend.

---

### PHẦN 2: FORM GÓP Ý & BÁO LỖI (USER FEEDBACK - INTEGRATED SIDEBAR)

#### US-06: Điểm Kích hoạt Modal Góp ý trên Sidebar (Sidebar Feedback Trigger)
> **As a** Người dùng ứng dụng Memoha,  
> **I want** nhìn thấy nút 'Góp ý' ngay trên Sidebar giao diện,  
> **So that** tôi có thể gửi ý kiến phản hồi hoặc báo lỗi bất cứ lúc nào một cách nhanh nhất.

- **`AC-06.1` (Vị trí Nút Góp ý trên Sidebar Desktop)**:
  - **Given** người dùng đang ở bất kỳ trang nào thuộc phân hệ App (`/home`, `/relationships`, `/events`, `/interactions`, `/gifts`, v.v.),
  - **When** nhìn vào chân Sidebar phía dưới bên trái màn hình Desktop,
  - **Then** xuất hiện nút `Góp ý` (icon `MessageSquareHeart` hoặc `MessageSquarePlus`) được bố trí ngay phía trên khối User Profile / nút Đăng xuất,
  - **And** thiết kế nút tinh tế, hòa hợp với phong cách Warm Minimalist (`text-muted-foreground hover:text-foreground hover:bg-black/5 rounded-xl px-3 py-2.5 flex items-center gap-3 transition-colors text-sm font-medium`).

- **`AC-06.2` (Vị trí trên Menu Mobile / Tablet)**:
  - **Given** người dùng sử dụng thiết bị di động (màn hình nhỏ < 768px),
  - **When** mở Bottom Sheet điều hướng hoặc menu tài khoản ở Mobile Navigation,
  - **Then** mục `Góp ý & Báo lỗi` hiển thị rõ ràng, dễ bấm bằng ngón tay cái (`touch target >= 44px`).

- **`AC-06.3` (Mở Centered Modal khi nhấp nút)**:
  - **Given** người dùng nhấp vào nút `Góp ý`,
  - **When** sự kiện click được kích hoạt,
  - **Then** một Modal hiển thị ngay chính giữa màn hình (Centered Modal),
  - **And** nền phía sau phủ mờ (`bg-black/40 backdrop-blur-sm`), tiêu đề Modal ghi: *"Góp ý & Báo lỗi cho Memoha"*, đi kèm phụ đề ấm áp: *"Ý kiến chân thành của bạn giúp chúng tôi hoàn thiện ngôi nhà ấm cúng này từng ngày."*.

---

#### US-07: Nhập liệu, Validate Form & Tải ảnh đính kèm (Feedback Form Fields & Validation)
> **As a** Người dùng ứng dụng Memoha,  
> **I want** điền phân loại, tiêu đề, nội dung mô tả chi tiết và đính kèm ảnh minh họa tùy chọn,  
> **So that** tôi truyền tải chính xác vấn đề mình gặp phải đến đội ngũ phát triển.

- **`AC-07.1` (Cấu trúc các trường nhập liệu trong Form)**:
  - **Given** Modal Góp ý đang mở,
  - **Then** Form bao gồm 4 khối trường nhập liệu:
    1. **Dropdown 'Phân loại' (Bắt buộc)**: Dropdown lựa chọn với 3 giá trị mặc định rõ ràng:
       - 🐞 *Lỗi hệ thống* (`SYSTEM_BUG`) - Lỗi chức năng, bấm không ăn, văng ứng dụng.
       - 🎨 *Giao diện UI/UX* (`UIUX_ISSUE`) - Bố cục, phông chữ, hiển thị trên thiết bị.
       - 💡 *Đề xuất tính năng mới* (`FEATURE_REQUEST`) - Ý tưởng, mong muốn tính năng mới.
       - Giá trị mặc định khi mở form: `SYSTEM_BUG`.
    2. **Input 'Tiêu đề' (Bắt buộc)**:
       - Placeholder: *"Tóm tắt ngắn gọn vấn đề hoặc ý tưởng của bạn..."*.
       - Giới hạn: Bắt buộc từ 5 đến 120 ký tự.
    3. **Textarea 'Mô tả chi tiết' (Bắt buộc)**:
       - Placeholder: *"Vui lòng mô tả chi tiết các bước xảy ra lỗi hoặc kỳ vọng của bạn..."*.
       - Giới hạn: Bắt buộc từ 10 đến 2000 ký tự.
       - Hiển thị bộ đếm ký tự thời gian thực ở góc dưới (ví dụ: `45/2000`).
    4. **Upload ảnh minh họa (Tùy chọn - Optional Attachment)**:
       - Vùng kéo thả hoặc nút bấm *"Tải ảnh minh họa (tối đa 5MB, định dạng PNG/JPG/WEBP)"*.

- **`AC-07.2` (Kiểm soát và Xem trước Ảnh đính kèm - Image Preview & Removal)**:
  - **Given** người dùng chọn một file ảnh để tải lên,
  - **When** file được chọn:
    - Nếu dung lượng file > 5MB: Hiển thị thông báo lỗi ngay dưới vùng upload: *"Dung lượng ảnh không được vượt quá 5MB. Vui lòng chọn ảnh khác."* và không nhận file.
    - Nếu định dạng file không thuộc `image/jpeg`, `image/png`, `image/webp`: Hiển thị lỗi: *"Định dạng ảnh không hợp lệ. Vui lòng chọn ảnh PNG, JPG hoặc WEBP."*.
    - Nếu file hợp lệ: Hiển thị khung xem trước (Thumbnail Preview) thu nhỏ kèm tên file và dung lượng, có nút icon `X` đỏ ở góc để người dùng dễ dàng xóa bỏ ảnh đã chọn trước khi gửi.

- **`AC-07.3` (Validate Form phía Client trước khi gửi)**:
  - **Given** người dùng bấm nút "Gửi góp ý",
  - **When** Tiêu đề < 5 ký tự hoặc trống: Viền input chuyển đỏ và xuất hiện dòng thông báo: *"Vui lòng nhập tiêu đề tối thiểu 5 ký tự."*,
  - **When** Mô tả chi tiết < 10 ký tự hoặc trống: Xuất hiện dòng thông báo: *"Vui lòng mô tả chi tiết tối thiểu 10 ký tự để chúng tôi hỗ trợ tốt nhất."*,
  - **Then** hệ thống chặn gửi dữ liệu và focus vào trường lỗi đầu tiên.

---

#### US-08: Gửi Phản hồi, Loading State, Toast Thành công & Xử lý Lỗi (Submit & Feedback UX)
> **As a** Người dùng ứng dụng Memoha,  
> **I want** thấy trạng thái xử lý khi gửi và nhận được lời cảm ơn kèm việc đóng modal tự động,  
> **So that** tôi yên tâm rằng phản hồi của mình đã được hệ thống tiếp nhận trọn vẹn.

- **`AC-08.1` (Trạng thái Loading & Chống Gửi trùng lặp)**:
  - **Given** Form đã điền đầy đủ và hợp lệ,
  - **When** người dùng nhấn nút *"Gửi góp ý"*,
  - **Then** nút bấm ngay lập tức chuyển sang trạng thái Loading (hiển thị biểu tượng Spinner xoay tròn và chữ *"Đang gửi..."*),
  - **And** nút bấm và toàn bộ form bị vô hiệu hóa (`disabled`) để ngăn chặn triệt để hành vi double click hoặc spam request.

- **`AC-08.2` (Toast Thành công & Tự động Đóng Modal)**:
  - **Given** yêu cầu gửi phản hồi thành công (API trả về HTTP `201 Created`),
  - **Then** hệ thống tự động đóng Modal ngay lập tức,
  - **And** hiển thị Toast Notification màu xanh ấm áp ở góc màn hình: *"Cảm ơn bạn đã góp ý! Ý kiến của bạn giúp Memoha ngày càng hoàn thiện hơn."* (tự ẩn sau 4 giây),
  - **And** form được reset sạch sẽ về trạng thái ban đầu để sẵn sàng cho lần góp ý tiếp theo.

- **`AC-08.3` (Xử lý Ngoại lệ khi Gửi Thất bại - Graceful Error Handling)**:
  - **Given** quá trình gửi gặp lỗi (lỗi mạng, server trả về mã lỗi 500 hoặc 413 do ảnh quá tải),
  - **Then** Modal **không được tự động đóng**,
  - **And** nút bấm quay trở lại trạng thái bình thường (kết thúc loading),
  - **And** hiển thị thanh cảnh báo lỗi màu đỏ ở đầu form: *"Không thể gửi góp ý lúc này. Vui lòng kiểm tra lại kết nối mạng và thử lại."*,
  - **And** toàn bộ nội dung tiêu đề, mô tả và ảnh mà người dùng vừa nhập **được giữ nguyên vẹn 100%**, tuyệt đối không làm mất dữ liệu của người dùng.

---

### PHẦN 3: MÀN HÌNH QUẢN LÝ FEEDBACK (ADMIN - `/admin/feedbacks`)

#### US-09: Bảng Kanban 3 Cột & Hiển thị Thẻ Feedback (Admin Feedback Kanban Board)
> **As a** Quản trị viên hệ thống (Admin),  
> **I want** xem toàn bộ phản hồi của người dùng phân bổ trực quan trên bảng Kanban 3 cột,  
> **So that** tôi theo dõi dòng chảy tiếp nhận và tiến độ xử lý lỗi/tính năng một cách tập trung.

- **`AC-09.1` (Cấu trúc Bảng Kanban 3 Cột Trạng thái)**:
  - **Given** Admin truy cập trang `/admin/feedbacks`,
  - **Then** hệ thống hiển thị bảng Kanban gồm 3 cột theo chiều ngang:
    1. **Cột 1: Tiếp nhận mới (`NEW`)**: Header hiển thị badge số lượng thẻ (ví dụ: `5`), icon tia sét hoặc hộp thư, màu viền xanh lam nhạt.
    2. **Cột 2: Đang xử lý (`IN_PROGRESS`)**: Header hiển thị badge số lượng thẻ (ví dụ: `2`), icon cờ lê hoặc đồng hồ cát, màu viền hổ phách/vàng ấm.
    3. **Cột 3: Đã hoàn tất (`RESOLVED`)**: Header hiển thị badge số lượng thẻ (ví dụ: `18`), icon tick xanh hoàn thành, màu viền ngọc bích.
  - **And** mỗi cột hỗ trợ cuộn độc lập theo chiều dọc (`overflow-y-auto max-h-[calc(100vh-200px)]`) khi danh sách thẻ dài.

- **`AC-09.2` (Cấu trúc Thẻ Feedback Card trên Kanban)**:
  - **Given** một phản hồi tồn tại trong cột,
  - **Then** thẻ hiển thị dạng Card phẳng với phong cách Warm Editorial:
    - **Header thẻ**: Tag màu phân loại rõ nét:
      * `Lỗi hệ thống`: Tag đỏ (`bg-rose-50 text-rose-700`).
      * `Giao diện UI/UX`: Tag tím (`bg-indigo-50 text-indigo-700`).
      * `Đề xuất tính năng`: Tag vàng ấm (`bg-amber-50 text-amber-700`).
    - **Nội dung thẻ**: Tiêu đề phản hồi in đậm, hiển thị tối đa 2 dòng (`line-clamp-2 text-foreground font-medium text-sm`).
    - **Footer thẻ**:
      * Tên người gửi kèm Avatar chữ cái nhỏ.
      * Thời gian gửi tương đối (ví dụ: *"15 phút trước"*, *"2 giờ trước"*, *"Hôm qua"*).
      * Icon kẹp giấy đính kèm (`Paperclip` hoặc `ImageIcon`) nếu phản hồi có ảnh đính kèm.
      * Icon ghi chú (`MessageSquareCode`) nếu phản hồi đã có ghi chú nội bộ của Admin.
    - **Hiệu ứng**: Hover nâng nhẹ (`hover:shadow-md hover:border-accent-200 transition-all cursor-pointer`).

- **`AC-09.3` (Trạng thái Cột Rỗng - Column Empty State)**:
  - **Given** một cột trạng thái không có bất kỳ phản hồi nào,
  - **Then** hiển thị khung nét đứt mờ (`border-dashed border-gray-200 rounded-xl p-6 text-center`),
  - **And** hiển thị dòng chữ dịu nhẹ: *"Chưa có phản hồi nào trong mục này"*.

---

#### US-10: Tương tác Kéo Thả Chuyển Trạng thái & Xử lý Hoàn tác Lỗi (Drag & Drop with Rollback)
> **As a** Quản trị viên hệ thống (Admin),  
> **I want** dùng chuột kéo thả thẻ phản hồi giữa các cột để chuyển trạng thái nhanh,  
> **So that** tối ưu hóa tốc độ cập nhật tiến độ mà không cần mở form phức tạp.

- **`AC-10.1` (Tương tác Kéo thả mượt mà - Smooth Drag & Drop Interaction)**:
  - **Given** Admin nhấn giữ chuột trên một thẻ Feedback bất kỳ,
  - **When** Admin bắt đầu kéo,
  - **Then** thẻ chuyển sang trạng thái nâng (`shadow-xl rotate-1 scale-[1.02] opacity-90 cursor-grabbing`),
  - **And** cột mục tiêu được highlight viền nhạt để báo hiệu vùng có thể thả (`ring-2 ring-accent-400 bg-accent-50/20`),
  - **When** Admin thả thẻ vào cột mới:
    - Thẻ rơi vào vị trí mới êm ái.
    - Số lượng đếm trên header của cả 2 cột (cột đi và cột đến) tự động cập nhật ngay tức thì (Optimistic UI).

- **`AC-10.2` (Gọi API Cập nhật Trạng thái phía Sau)**:
  - **Given** thẻ đã được thả sang cột mới có trạng thái đích khác trạng thái cũ,
  - **When** giao diện đã cập nhật Optimistic,
  - **Then** hệ thống gửi yêu cầu `PATCH /api/admin/feedbacks/[id]` với `{ status: targetStatus }` lên backend,
  - **And** khi backend xác nhận thành công (HTTP 200), hiển thị thông báo Toast nhỏ ở góc dưới: *"Đã chuyển phản hồi sang [Tên cột mới]"*.

- **`AC-10.3` (Xử lý Hoàn tác khi Kéo thả Thất bại - Drag & Drop Failure Rollback)**:
  - **Given** Admin vừa thả thẻ sang cột mới nhưng API cập nhật gặp lỗi (mất mạng, server timeout 504 hoặc trả mã lỗi 500),
  - **When** hệ thống bắt được lỗi,
  - **Then** thẻ **tự động bay ngược trở lại cột ban đầu (Rollback Animation)** với hiệu ứng mượt mà,
  - **And** số lượng đếm trên header 2 cột được hoàn tác chính xác về trạng thái trước khi kéo,
  - **And** bắn Toast cảnh báo màu đỏ: *"Không thể cập nhật trạng thái do lỗi kết nối. Thẻ đã được hoàn tác về vị trí cũ."*.

---

#### US-11: Modal Xem Chi tiết & Cập nhật Ghi chú Nội bộ (Detail Modal & Internal Notes)
> **As a** Quản trị viên hệ thống (Admin),  
> **I want** nhấp vào thẻ để mở Modal xem toàn bộ nội dung, ảnh đính kèm và lưu ghi chú nội bộ,  
> **So that** lưu vết trao đổi kỹ thuật, tiến độ fix lỗi hoặc lý do chấp nhận/từ chối tính năng.

- **`AC-11.1` (Mở Modal Chi tiết Phản hồi)**:
  - **Given** Admin nhấp chuột (click) vào một thẻ Feedback trên Kanban (không phải thao tác kéo),
  - **When** sự kiện kích hoạt,
  - **Then** Modal Chi tiết Phản hồi mở ra ở giữa màn hình với nền làm mờ (`backdrop-blur-sm bg-black/40`),
  - **And** hiển thị đầy đủ thông tin:
    1. Tag Phân loại và Badge Trạng thái hiện tại.
    2. Họ tên người gửi, Email, và Ngày gửi chi tiết (`DD/MM/YYYY HH:mm:ss`).
    3. Tiêu đề đầy đủ của phản hồi.
    4. Toàn bộ nội dung Mô tả chi tiết (giữ nguyên ngắt dòng, khoảng trắng nguyên bản).
    5. Dropdown cho phép đổi trạng thái trực tiếp ngay trong Modal (tiện lợi khi sử dụng bàn phím hoặc thiết bị cảm ứng).

- **`AC-11.2` (Hiển thị Ảnh đính kèm & Phóng to Lightbox)**:
  - **Given** phản hồi có đính kèm ảnh (`attachmentUrl != null`),
  - **Then** trong Modal hiển thị khung ảnh thu nhỏ có bo góc tinh tế,
  - **When** Admin nhấp vào ảnh,
  - **Then** ảnh được phóng to toàn màn hình dạng Lightbox xem chi tiết, có nút đóng và nút mở tab mới xem ảnh gốc.

- **`AC-11.3` (Trường Ghi chú Nội bộ - Internal Notes Management)**:
  - **Given** Modal Chi tiết đang mở,
  - **Then** hệ thống cung cấp một khối riêng biệt có tiêu đề: *"Ghi chú nội bộ dành cho Admin"* (kèm nhãn bảo mật: *"Chỉ Quản trị viên mới thấy ghi chú này, không gửi cho người dùng"*),
  - **And** Textarea cho phép Admin nhập ghi chú (ví dụ: *"Đã ghi nhận, ticket Dev INT-02 đang xử lý, dự kiến release v1.4"* hoặc *"Lỗi do phiên bản Safari cũ, đã hướng dẫn user qua email"*),
  - **When** Admin nhấn nút *"Lưu ghi chú"*,
  - **Then** hệ thống gọi API lưu `internalNotes` vào CSDL, hiển thị trạng thái đã lưu kèm dấu thời gian `updatedAt` gần nhất và bắn Toast xác nhận thành công.

---

### PHẦN 4: PHI CHỨC NĂNG & BẢO MẬT ADMIN ROUTE GUARD

#### US-12: Bảo vệ Route Admin bằng Middleware Phân quyền (Admin Role Guard Middleware)
> **As a** Kiến trúc sư hệ sinh thái Memoha,  
> **I want** toàn bộ các route `/admin/*` và API `/api/admin/*` được bảo vệ nghiêm ngặt ở tầng Middleware,  
> **So that** ngăn chặn hoàn toàn mọi nguy cơ rò rỉ dữ liệu hoặc xâm nhập trái phép từ người dùng phổ thông.

- **`AC-12.1` (Chặn Người dùng Chưa Đăng nhập - Unauthenticated Access Guard)**:
  - **Given** một người dùng vãng lai chưa đăng nhập (không có session cookie hợp lệ),
  - **When** cố tình truy cập vào bất kỳ URL nào có tiền tố `/admin/` (ví dụ: `/admin/users`, `/admin/feedbacks`, `/admin/catalog`),
  - **Then** Middleware chặn ngay lập tức ở tầng Edge và chuyển hướng (redirect) về trang đăng nhập: `/login?redirect=/admin/users`,
  - **And** không có bất kỳ HTML hoặc dữ liệu nội bộ nào của trang Admin bị gửi về client.

- **`AC-12.2` (Chặn Người dùng Phổ thông - Regular User Forbidden Guard)**:
  - **Given** người dùng đã đăng nhập thành công vào Memoha nhưng có vai trò người dùng bình thường (`app_role === 'USER'`),
  - **When** người dùng này gõ trực tiếp URL `/admin/*` trên thanh địa chỉ trình duyệt,
  - **Then** Middleware kiểm tra token/session phát hiện `app_role !== 'CATALOG_ADMIN'`,
  - **And** lập tức chuyển hướng (redirect) an toàn về trang chủ ứng dụng `/home`,
  - **And** kèm theo thông báo hoặc ghi log cảnh báo bảo mật (`SecurityAuditLog: Unauthorized admin route access attempt`).

- **`AC-12.3` (Bảo vệ Tầng API - API Route Guard)**:
  - **Given** một request được gửi tới bất kỳ endpoint nào thuộc `/api/admin/*`,
  - **When** request không có session hoặc `app_role !== 'CATALOG_ADMIN'`,
  - **Then** API lập tức ngắt kết nối và trả về mã lỗi chuẩn HTTP:
    - `401 Unauthorized` nếu chưa đăng nhập: `{ "error": "UNAUTHORIZED", "message": "Yêu cầu đăng nhập để tiếp tục." }`.
    - `403 Forbidden` nếu đã đăng nhập nhưng không phải Admin: `{ "error": "FORBIDDEN", "message": "Bạn không có quyền truy cập tài nguyên Quản trị này." }`.
  - **And** tuyệt đối không thực thi bất kỳ truy vấn CSDL nào phía sau.

---

## 4. MA TRẬN TRUY VẾT YÊU CẦU (REQUIREMENTS TRACEABILITY MATRIX)

| Mã AC | Tên Tiêu chí Nghiệm thu | User Story | Vai trò | Mục tiêu Nghiệm thu |
| :--- | :--- | :---: | :---: | :--- |
| **AC-01.1** | Cấu trúc Bảng dữ liệu người dùng 7 cột | US-01 | Admin | Hiển thị đủ Avatar, Tên, Email, Ngày, Vai trò, Trạng thái, Kebab |
| **AC-01.2** | Phân trang chuẩn 10 người dùng/trang | US-01 | Admin | Phân trang 10 items, kiểm soát biên Prev/Next, giữ query params |
| **AC-02.1** | Tìm kiếm Debounce 300ms Tên/Email | US-02 | Admin | Tìm kiếm không phân biệt hoa thường/dấu, tự động về trang 1 |
| **AC-02.2** | Lọc theo Trạng thái (All/Active/Disabled)| US-02 | Admin | Lọc chính xác theo trạng thái tài khoản |
| **AC-02.3** | Lọc theo Vai trò (All/Admin/User) | US-02 | Admin | Lọc chính xác theo vai trò phân quyền |
| **AC-02.4** | Empty State khi lọc không kết quả | US-02 | Admin | Hiển thị giao diện rỗng trang nhã kèm nút xóa bộ lọc |
| **AC-03.1** | Mở Slide-over Drawer từ Menu dòng | US-03 | Admin | Drawer trượt từ mép phải với animation mượt mà |
| **AC-03.2** | Chi tiết Drawer & Thống kê CRM | US-03 | Admin | Hiển thị login gần nhất, IP, user-agent, tổng người thân & sự kiện |
| **AC-04.1** | Khóa tài khoản đang hoạt động | US-04 | Admin | Modal cảnh báo, thu hồi session, đổi màu badge đỏ |
| **AC-04.2** | Mở khóa tài khoản đã khóa | US-04 | Admin | Modal xác nhận, cập nhật ACTIVE, đổi màu badge xanh |
| **AC-04.3** | Ranh giới Tự bảo vệ (Self-Protection) | US-04 | Admin | Chặn tự khóa tài khoản của chính mình cả trên UI và API |
| **AC-04.4** | Ranh giới Admin cuối cùng (Last-Admin) | US-04 | Admin | Chặn khóa Quản trị viên duy nhất còn lại của hệ thống |
| **AC-05.1** | Modal Xác nhận Xóa có Backdrop Blur | US-05 | Admin | Làm mờ nền chống xóa nhầm, gõ xác nhận trước khi xóa |
| **AC-05.2** | Vòng đời Xóa hai pha Stored Procedure | US-05 | Admin | Chuyển DELETION_PENDING và thực thi cascade purge |
| **AC-05.3** | Chặn xóa Admin hiện tại & Admin cuối | US-05 | Admin | Vô hiệu hóa nút xóa và chặn ở tầng API |
| **AC-06.1** | Nút Góp ý trên Sidebar Desktop | US-06 | User | Đặt gần nút Đăng xuất, thiết kế Warm Minimalist |
| **AC-06.2** | Điểm chạm Góp ý trên Mobile Nav | US-06 | User | Dễ bấm trên menu di động (touch target >= 44px) |
| **AC-06.3** | Mở Centered Modal khi bấm Góp ý | US-06 | User | Modal căn giữa màn hình với phông nền mờ nhẹ |
| **AC-07.1** | Cấu trúc 4 trường Form Góp ý | US-07 | User | Dropdown Phân loại (3 loại), Tiêu đề, Mô tả, Upload ảnh |
| **AC-07.2** | Upload ảnh tùy chọn, kiểm tra 5MB & xem trước | US-07 | User | Chặn file > 5MB, sai định dạng; hiển thị thumbnail và nút xóa |
| **AC-07.3** | Validate Form phía Client | US-07 | User | Bắt buộc Tiêu đề >= 5 ký tự, Mô tả >= 10 ký tự |
| **AC-08.1** | Trạng thái Loading & Chống spam | US-08 | User | Spinner xoay, disable nút gửi để chống double submit |
| **AC-08.2** | Toast Thành công & Tự đóng Modal | US-08 | User | Toast cảm ơn ấm áp, tự đóng modal và reset form |
| **AC-08.3** | Giữ nguyên dữ liệu khi gửi lỗi | US-08 | User | Không đóng modal, không mất chữ khi server lỗi |
| **AC-09.1** | Cấu trúc Bảng Kanban 3 Cột | US-09 | Admin | Tiếp nhận mới, Đang xử lý, Đã hoàn tất; badge số lượng |
| **AC-09.2** | Thẻ Feedback Card chuẩn Editorial | US-09 | Admin | Tiêu đề line-clamp-2, tag phân loại, người gửi, thời gian |
| **AC-09.3** | Trạng thái Cột Kanban Rỗng | US-09 | Admin | Hiển thị khung nét đứt dịu dàng khi cột chưa có thẻ |
| **AC-10.1** | Kéo thả chuyển cột mượt mà | US-10 | Admin | Hiệu ứng nâng thẻ khi kéo, highlight cột nhận |
| **AC-10.2** | Gọi API Cập nhật Trạng thái phía sau | US-10 | Admin | Cập nhật Optimistic UI và gọi PATCH API |
| **AC-10.3** | Tự động Hoàn tác khi Kéo thả Lỗi | US-10 | Admin | Rollback thẻ về vị trí cũ kèm Toast lỗi nếu API thất bại |
| **AC-11.1** | Modal Chi tiết Feedback | US-11 | Admin | Xem toàn bộ nội dung, người gửi, đổi trạng thái trực tiếp |
| **AC-11.2** | Xem ảnh đính kèm & Phóng to Lightbox | US-11 | Admin | Thumbnail bo góc tinh tế, click phóng to toàn màn hình |
| **AC-11.3** | Trường Ghi chú Nội bộ Admin | US-11 | Admin | Textarea ghi chú nội bộ, lưu vết tiến độ fix |
| **AC-12.1** | Chặn Người dùng Chưa Đăng nhập | US-12 | Hệ thống | Redirect về /login?redirect=... ở tầng Middleware |
| **AC-12.2** | Chặn Người dùng Thường vào /admin/* | US-12 | Hệ thống | Chuyển hướng về /home khi role !== CATALOG_ADMIN |
| **AC-12.3** | Bảo vệ Tầng API /api/admin/* | US-12 | Hệ thống | Trả HTTP 401 hoặc 403 Forbidden chuẩn JSON |

---

## 5. BẢNG XỬ LÝ NGOẠI LỆ & TRƯỜNG HỢP BIÊN (EDGE CASES & EXCEPTION HANDLING)

| Kịch bản Ngoại lệ | Hành vi Hệ thống Quy định | Trải nghiệm Người dùng (UX) |
| :--- | :--- | :--- |
| **Admin tự khóa hoặc tự xóa mình** | Backend chặn với mã lỗi `400 Bad Request`. Frontend vô hiệu hóa nút trong menu 3 chấm. | Nút bị làm mờ, tooltip: *"Không thể thao tác trên chính tài khoản của bạn"*. |
| **Khóa/Xóa Admin cuối cùng** | Đếm số lượng Admin có trạng thái `ACTIVE`. Nếu `= 1`, chặn hành động. | Modal cảnh báo đỏ: *"Hệ thống phải có ít nhất 1 Admin hoạt động."*. |
| **Mất kết nối mạng khi kéo thả Kanban** | Frontend phát hiện request `PATCH` thất bại. Tự động kích hoạt cơ chế Rollback về cột gốc. | Thẻ bay ngược về chỗ cũ, Toast đỏ: *"Không thể lưu trạng thái. Đã hoàn tác."*. |
| **User upload ảnh > 5MB hoặc file exe/pdf** | Kiểm tra ngay sự kiện `onChange` của file input trước khi đưa vào form. | Dòng chữ đỏ báo lỗi ngay dưới nút upload, không cho phép đưa file vào form. |
| **Gửi góp ý bị lỗi máy chủ (500)** | Bắt lỗi `catch`, tắt trạng thái loading của nút gửi, giữ nguyên modal. | Giữ nguyên 100% nội dung đã nhập, hiển thị thông báo lỗi rõ ràng. |
| **User thường truy cập trộm link Admin** | Middleware Edge đọc session token, kiểm tra role. Ngắt request trước khi render. | Chuyển hướng tức thì về `/home`, không hiển thị bất kỳ giao diện admin nào. |

---

## 6. HỢP ĐỒNG BÀN GIAO CHO SOLUTION ARCHITECT & UI/UX (HANDOFF CONTRACTS)

### 6.1 Bàn giao cho Solution Architect (@agent-sa)
1. **DB Migration V020**: Tạo bảng `dbo.UserFeedbacks` (`id`, `user_id`, `category`, `title`, `description`, `attachment_url`, `status`, `internal_notes`, `created_at`, `updated_at`).
2. **API Contracts**:
   - `POST /api/feedbacks`: Tiếp nhận phản hồi từ User (multipart/form-data hoặc JSON kèm image storage).
   - `GET /api/admin/users`: Danh sách người dùng, tìm kiếm, lọc, phân trang (chỉ cho `CATALOG_ADMIN`).
   - `PATCH /api/admin/users/[id]/status`: Khóa/mở khóa tài khoản (kèm guard self/last-admin).
   - `DELETE /api/admin/users/[id]`: Đưa vào quy trình xóa an toàn hai pha.
   - `GET /api/admin/feedbacks`: Danh sách feedback gom theo trạng thái Kanban.
   - `PATCH /api/admin/feedbacks/[id]`: Cập nhật trạng thái Kanban hoặc ghi chú nội bộ `internalNotes`.
3. **Middleware Guard**: Cấu hình `src/middleware.ts` kiểm tra phân quyền cho matcher: `['/admin/:path*', '/api/admin/:path*']`.

### 6.2 Bàn giao cho UI/UX Designer (@agent-designer)
1. **Màn hình `/admin/users`**: Data table 7 cột, Toolbar (Search debounce + 2 Filter dropdowns), Right Slide-over Drawer (xem chi tiết và hoạt động), Modal Confirm khóa/xóa có backdrop blur.
2. **Nút Góp ý & Modal `/components/feedback-modal.tsx`**: Nút Sidebar chân trang tinh tế; Centered Modal bo góc `rounded-2xl`, form 4 trường, vùng preview ảnh có nút xóa `X`, Toast cảm ơn ấm áp.
3. **Màn hình `/admin/feedbacks`**: Kanban board 3 cột kéo thả mượt mà, Card thiết kế Editorial có tag màu sắc riêng biệt, Detail Modal hỗ trợ xem ảnh Lightbox và khung ghi chú nội bộ.
