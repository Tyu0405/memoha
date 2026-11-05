# TÀI LIỆU ĐẶC TẢ YÊU CẦU NGHIỆP VỤ (BUSINESS REQUIREMENTS SPECIFICATION)

## TÍNH NĂNG: QUẢN LÝ VÒNG ĐỜI QUÀ TẶNG ĐỘC LẬP & LỊCH SỬ TRAO GỬI (GIFT LIFECYCLE & INDEPENDENT GIFTING DOMAIN)
- **Mã tài liệu**: `SPEC-GIFT-LIFECYCLE.md`
- **Ticket nguồn**: `GIFT-01` / `GIFT-01-BA` (`tasks/TASK-GIFT-LIFECYCLE.md`)
- **Phiên bản**: v1.3 (Đồng bộ 3 quyết định PO đã chốt NHA-16: Quà đã tặng chỉ archive/ẩn; size/brand/đồ uống dùng tag chung duy nhất Khác; soft prompt in-app only)
- **Ngày phát hành**: 03/11/2026
- **Tác giả**: BA Agent (@agent-ba)
- **Đối tượng bàn giao**: UI/UX Designer (@agent-designer), Solution Architect (@agent-sa), Developer (@agent-developer), QA Tester (@agent-tester)
- **Tài liệu & Căn cứ tham chiếu**:
  1. Chỉ đạo trực tiếp từ Chủ dự án (PO) ngày 02/11/2026: Quà là thực thể độc lập với sự kiện; hỗ trợ N:N giữa Quà, Người nhận và Sự kiện.
  2. Báo cáo nghiệm thu EVT-05: `docs/specs/SPEC-EVENTS-GIFTS.md` (35/35 ACs PASS).
  3. Báo cáo nghiệm thu EVT-06: `docs/specs/SPEC-EVENTS-UX-TYPES.md` (30/30 ACs PASS).
  4. Đặc tả giao diện sự kiện & follow-up: `docs/specs/SPEC-EVENTS-FOLLOWUP.md` (EVT-07).
  5. Hiện trạng mã nguồn quà tặng & người thân: `src/features/gifts/`, `src/features/relationships/`, `src/app/(app)/gifts/page.tsx`.
  6. Migration CSDL hiện hữu: `V004__events.sql`, `V009__gifts_catalog.sql`, `V012__event_gift_links.sql`.
  7. Quyết định chính thức từ Chủ dự án (PO) ngày 03/11/2026 trên Linear `NHA-16`: (1) Quà đã tặng chỉ ẩn/archive, không xóa; (2) Size/brand/đồ uống dùng một tag chung duy nhất `Khác`, không lưu giá trị riêng; (3) Soft prompt nhắc quà in-app only.

---

## 1. TỔNG QUAN & CÁC NGUYÊN TẮC CỐT LÕI TỪ CHỦ DỰ ÁN (PO DECISIONS)

### 1.1 Sự chuyển dịch mô hình nghiệp vụ (Paradigm Shift: Quà là Thực thể Độc lập)
Trong các sprint trước (EVT-05), quà tặng được thiết kế phụ thuộc chặt chẽ vào một người nhận cụ thể (`relative_id` đơn lẻ) và tối đa một sự kiện (`event_id` đơn lẻ hoặc null).
Theo BRD mới ngày 02/11/2026 của PO:
1. **Quà tặng là một thực thể độc lập (Independent Entity)**: Món quà có thể bắt đầu từ một ý tưởng chung, một đường link sản phẩm, hoặc một mục trong danh mục gợi ý trước khi quyết định tặng cho ai và vào dịp nào.
2. **Quan hệ Đa - Đa (Many-to-Many - N:N)**:
   - Một người nhận có thể có nhiều món quà (Wishlist cá nhân).
   - **Một món quà có thể dành cho nhiều người nhận** (Ví dụ: Mua 1 giỏ quà Tết tặng chung cho cả gia đình gồm Ba, Mẹ, Em gái; hoặc mua 5 hộp bánh trung thu cùng loại tặng cho 5 người bạn).
   - **Một món quà có thể gắn vào nhiều sự kiện** (Ví dụ: Giỏ quà Tết vừa gắn vào sự kiện "Tết Nguyên Đán 2027", vừa gắn vào buổi "Họp mặt gia đình cuối năm").
3. **Tách biệt Thực thể Món quà (Gift Item) và Lần trao tặng (Gift Delivery / Recipient Assignment)**:
   - Trạng thái vòng đời (`IDEA` → `PREPARING`/`ORDERED` → `GIFTED`), ngày trao (`givenAt`) và phản ứng ghi nhận (`reaction`) thuộc về **từng người nhận cụ thể trong từng lần trao tặng**, không đánh đồng làm sai lệch trạng thái của người khác khi cùng chia sẻ một món quà.
4. **Tuyệt đối KHÔNG tự động chuyển sang `GIFTED` khi sự kiện kết thúc & Soft Prompt In-app Only (PO decision NHA-16)**:
   - Khi một sự kiện trôi qua ngày diễn ra mà các món quà gắn kèm vẫn đang ở trạng thái `IDEA` hoặc `PREPARING`/`ORDERED`, hệ thống **tuyệt đối không được tự động chuyển sang `GIFTED`**.
   - Hệ thống cung cấp cơ chế nhắc nhở nhẹ nhàng (Soft Prompt) **hoàn toàn nội bộ trong ứng dụng (In-app only: Soft Prompt Card trên trang `/gifts` và thẻ sự kiện tương ứng tại `/events`), tuyệt đối không gửi email, SMS hay thông báo bên ngoài**.
   - Cung cấp 3 lựa chọn minh bạch để người dùng chủ động quyết định:
     1. *Đã tặng*: Ghi nhận thời gian và phản ứng người nhận.
     2. *Chưa tặng / Đến trễ*: Giữ nguyên trạng thái `PREPARING` và hẹn nhắc lại sau 2 ngày.
     3. *Hủy / Gỡ liên kết*: Hủy ý định tặng hoặc gỡ khỏi sự kiện đã qua.
5. **Cảnh báo tặng trùng thông minh (Duplicate Gift Warning)**:
   - Khi chọn/thêm quà cho một người nhận, hệ thống tự động đối chiếu lịch sử các món quà đã ở trạng thái `GIFTED` của người đó theo từ khóa (`keyword`) hoặc danh mục (`category`), hiển thị cảnh báo kèm thông tin cụ thể: *"Bạn đã từng tặng món này/dịp này vào năm [N]"* để tránh trùng lặp gây ngượng ngùng.
6. **Bảng sở thích người nhận & Thẻ tag chung duy nhất `Khác` (PO decision NHA-16)**:
   - Ngay trên giao diện thêm hoặc chọn quà, hệ thống hiển thị bảng thông tin sở thích (Like tags), điều kiêng kỵ (Taboo tags), và **thẻ tag chung duy nhất là `Khác`** (nếu người dùng có gắn thẻ này cho người thân) cùng thông tin giới tính/độ tuổi (nếu có).
   - **Quy tắc PO đã chốt (NHA-16)**: Đối với kích thước (size áo/quần/giày), thương hiệu ưa thích và đồ uống yêu thích, hệ thống **dùng một tag chung duy nhất là `Khác`, tuyệt đối KHÔNG tạo các trường thuộc tính riêng biệt trong CSDL và KHÔNG lưu trữ các giá trị cụ thể** cho size/brand/đồ uống.
7. **Bảo toàn dữ liệu cũ & Phân lập người dùng (Tenant Isolation & Data Integrity)**:
   - Toàn bộ quà tặng hiện hữu từ EVT-05 phải được bảo toàn 100%, không mất mát dữ liệu.
   - Thao tác gỡ quà khỏi sự kiện không làm mất quà trong Wishlist của người nhận.
   - Dữ liệu hoàn toàn phân lập giữa các tài khoản người dùng theo cơ chế SQL Row-Level Security (RLS) và Tenant Context.
8. **Link sản phẩm có thể click mở an toàn & Ghi chú (Note) cho ý tưởng quà**:
   - Form thêm ý tưởng quà cho phép người dùng nhập liên kết sản phẩm (`direct_product_url`) và ghi chú dạng văn bản (`notes`).
   - Đường link sản phẩm phải hiển thị trực quan và nhấp chuột (click) mở được trên một tab mới (`target="_blank"`), bắt buộc có thuộc tính bảo mật `rel="noopener noreferrer"`.
   - Áp dụng quy tắc kiểm tra link an toàn: chỉ chấp nhận URL hợp lệ có giao thức `http://` hoặc `https://`, chặn tuyệt đối các scheme không an toàn (như `javascript:`, `data:`, `vbscript:`, `file:`) và hiển thị thông báo lỗi validation rõ ràng khi link không hợp lệ.
   - Trường ghi chú dạng text cho phép ghi lại kích cỡ, màu sắc, nơi bán, hoặc dặn dò khi mua quà và được hiển thị rõ ràng trên thẻ quà tặng.
9. **Phân trang Wishlist 10 ý tưởng quà mỗi trang & Kiểm soát trạng thái (Pagination Rules - NHA-11)**:
   - Danh sách ý tưởng quà tặng (Wishlist) của người dùng được phân trang với kích thước cố định tối đa 10 món mỗi trang (`pageSize = 10`).
   - Xử lý các kịch bản số lượng kết quả: 0 món (hiển thị Empty state, ẩn phân trang), 1–10 món (trang duy nhất 1/1, phân trang ẩn hoặc vô hiệu hóa điều hướng), 11+ món (chia thành `Math.ceil(total/10)` trang với chỉ số trang rõ ràng).
   - Kiểm soát biên chuyển trang (Boundary Conditions): Vô hiệu hóa nút "Trang trước" khi ở Trang 1; vô hiệu hóa nút "Trang sau" khi ở Trang cuối.
   - Bảo toàn trạng thái bộ lọc người nhận (`relativeId`), trạng thái quà (`status`) và từ khóa tìm kiếm (`searchQuery`) khi chuyển trang; tự động đặt lại về Trang 1 (`page = 1`) khi người dùng thay đổi điều kiện lọc hoặc từ khóa tìm kiếm mới.
10. **Quà đã trao tặng chỉ Ẩn / Lưu trữ (Archive), tuyệt đối KHÔNG xóa cứng (PO decision NHA-16)**:
   - Món quà hoặc lần trao quà đã đạt trạng thái `GIFTED` khi người dùng bấm xóa thì hệ thống **chỉ ẩn / lưu trữ (archive / soft-delete: `is_archived = 1`)**, tuyệt đối không xóa cứng (hard-delete) khỏi cơ sở dữ liệu.
   - Mục đích bảo toàn:
     1. Giữ nguyên vẹn lịch sử kỷ niệm và nhật ký tình cảm đã trao.
     2. Cung cấp dữ liệu lịch sử chuẩn xác cho cơ chế Cảnh báo tặng trùng quà thông minh (`Duplicate Gift Warning` ở US-05).
   - Chỉ cho phép xóa cứng (hard-delete) khi món quà ở trạng thái ý tưởng (`IDEA`) và chưa từng được trao tặng cho bất kỳ ai.

---

## 2. KIẾN TRÚC MIỀN NGHIỆP VỤ & MÔ HÌNH DỮ LIỆU ĐỀ XUẤT (DOMAIN MODEL)

```
+-----------------------------------------------------------------------------------+
|                                  GIFT DOMAIN                                      |
+-----------------------------------------------------------------------------------+
|  [Gift Idea / Item]                                                               |
|  - gift_id (UUID)                                                                 |
|  - user_id (Tenant)                                                               |
|  - title / gift_name_snapshot                                                     |
|  - direct_product_url / catalog_item_id                                           |
|  - estimated_price / notes                                                        |
+-----------------------------------------+-----------------------------------------+
                                          |
                        +-----------------+-----------------+
                        | 1:N                               | 1:N
                        v                                   v
+-----------------------------------------------+   +-------------------------------+
| [Gift Recipient Delivery]                     |   | [Gift Event Association]      |
| - delivery_id (UUID)                          |   | - link_id (UUID)              |
| - gift_id (FK)                                |   | - gift_id (FK)                |
| - relative_id (FK)                            |   | - event_id (FK)               |
| - status: IDEA -> PREPARING -> GIFTED         |   | - user_id (Tenant)            |
| - is_archived (Bit/Boolean: 0=Active, 1=Hidden)|   +-------------------------------+
| - given_at (Date)                             |
| - reaction: LOVED | NEUTRAL | UNUSED          |
| - reaction_note (Text)                        |
| - snooze_until (Date) [Nhắc lại sau 2 ngày]   |
+-----------------------------------------------+
```

---

## 3. DANH SÁCH USER STORIES & TIÊU CHÍ NGHIỆM THU (ACCEPTANCE CRITERIA)

### US-01: Wishlist Quà Tặng Theo Từng Người Thân, Link Sản Phẩm & Ghi Chú Ý Tưởng
*Là một người dùng Memoha,*  
*Tôi muốn có một danh sách Wishlist quà tặng dành riêng cho từng người thân, có thể nhập tên món quà, dán link sản phẩm (click mở được an toàn) và ghi chú chi tiết bất kỳ lúc nào,*  
*Để tôi lưu giữ ý tưởng quà tặng kịp thời, tra cứu lại thông tin/link mua sắm nhanh chóng mà không bắt buộc phải gắn ngay vào sự kiện nào.*

#### Scenario AC-01.1: Xem Wishlist theo từng người thân
- **Given** người dùng truy cập trang Quà Tặng (`/gifts`)
- **When** người dùng chọn một người thân từ danh sách bộ lọc người nhận
- **Then** hệ thống hiển thị danh sách Wishlist các món quà dành riêng cho người thân đó
- **And** phân loại rõ ràng theo các cột/nhóm trạng thái: Ý tưởng (`IDEA`), Đang chuẩn bị / Đã đặt hàng (`PREPARING`), Đã trao tặng (`GIFTED`).

#### Scenario AC-01.2: Thêm thủ công ý tưởng quà với Tên, Link sản phẩm và Ghi chú (Note)
- **Given** người dùng đang ở giao diện hoặc modal thêm ý tưởng quà tặng cho người thân "Nguyễn Văn Ba"
- **When** người dùng nhập Tên món quà (ví dụ: "Áo sơ mi lụa tơ tằm"), dán đường dẫn sản phẩm (`directProductUrl`: "https://shopee.vn/ao-so-mi-lua-xyz") và nhập ghi chú (`note`: "Màu be pastel, mua đợt sale 11/11")
- **And** bấm "Lưu vào Wishlist" (hoặc "Lưu ý tưởng")
- **Then** món quà mới được tạo với trạng thái ban đầu là `IDEA`
- **And** toàn bộ thông tin gồm Tên, Link sản phẩm và Ghi chú được lưu trữ thành công vào cơ sở dữ liệu
- **And** món quà hiển thị ngay trong danh sách Wishlist của "Nguyễn Văn Ba" mà không cần gán vào sự kiện nào.

#### Scenario AC-01.3: Thêm một món quà cho nhiều người nhận cùng lúc (Multi-recipient Gifting)
- **Given** người dùng muốn mua chung một loại quà (ví dụ: "Hộp quà bánh Trung thu Bảo Phương") cho 3 người bạn: "Lan", "Hương", "Tuấn"
- **When** tại form tạo quà, người dùng chọn cả 3 người bạn trong danh sách người nhận
- **And** nhập đầy đủ thông tin quà, link sản phẩm hoặc ghi chú nếu có
- **And** bấm "Lưu quà tặng"
- **Then** hệ thống tạo bản ghi món quà độc lập và gán quyền nhận quà cho cả 3 người
- **And** món quà xuất hiện đồng thời trong Wishlist của cả "Lan", "Hương" và "Tuấn".

#### Scenario AC-01.4: Validation dữ liệu & Xử lý link không hợp lệ (Invalid / Unsafe URL)
- **Given** người dùng đang ở form thêm ý tưởng quà
- **When** xảy ra một trong các trường hợp dữ liệu không hợp lệ sau:
  1. Để trống cả Tên món quà lẫn Link sản phẩm
  2. Tên món quà vượt quá 255 ký tự
  3. Ghi chú (`note`) vượt quá 1000 ký tự
  4. Link sản phẩm vượt quá 2048 ký tự
  5. Link sản phẩm sai định dạng URL hoặc chứa scheme không an toàn (ví dụ: `javascript:...`, `data:...`, `vbscript:...`, `file:...`, chuỗi văn bản không có scheme `http://` hoặc `https://`)
- **Then** hệ thống chặn gửi form (không lưu vào cơ sở dữ liệu)
- **And** hiển thị thông báo lỗi cụ thể ngay dưới trường nhập liệu tương ứng:
  - Nếu tên trống: "Tên món quà không được để trống (hoặc cần cung cấp link sản phẩm)."
  - Nếu tên quá dài: "Tên món quà tối đa 255 ký tự."
  - Nếu ghi chú quá dài: "Ghi chú tối đa 1000 ký tự."
  - Nếu link sai format hoặc scheme không an toàn: "Đường dẫn sản phẩm không hợp lệ. Vui lòng nhập link web bắt đầu bằng http:// hoặc https://."
  - Nếu link quá dài: "Đường dẫn sản phẩm không được vượt quá 2048 ký tự."

#### Scenario AC-01.5: Render và mở liên kết sản phẩm an toàn (Safe External Link Opening)
- **Given** món quà trong danh sách Wishlist hoặc chi tiết quà có lưu đường dẫn sản phẩm hợp lệ (`https://...` hoặc `http://...`)
- **When** người dùng quan sát thẻ quà tặng (Gift Card) trên giao diện
- **Then** hệ thống hiển thị đường link sản phẩm dưới dạng siêu liên kết trực quan (hoặc nút/biểu tượng "Xem sản phẩm" / "Mở link" kèm icon External Link ↗)
- **And** khi người dùng nhấp chuột (click) vào liên kết:
  - Hệ thống mở trang web đích trên một tab trình duyệt mới (`target="_blank"`)
  - Thẻ `<a>` bắt buộc phải có thuộc tính bảo mật `rel="noopener noreferrer"` để ngăn chặn lỗ hổng bảo mật ngược (Tabnabbing / Window Opener hijacking)
  - Giữ nguyên trạng thái phiên làm việc hiện tại trên ứng dụng Memoha.

#### Scenario AC-01.6: Lưu và hiển thị trường ghi chú (Note) trên thẻ quà tặng
- **Given** người dùng đã nhập nội dung ghi chú (`note`) khi tạo hoặc chỉnh sửa ý tưởng quà tặng
- **When** món quà được hiển thị trên thẻ quà (Gift Card) trong danh sách Wishlist hoặc bảng Kanban
- **Then** nội dung ghi chú được hiển thị rõ ràng bên dưới tên món quà (dưới dạng text ghi chú phong cách Warm Minimalist, có xử lý xuống dòng hoặc rút gọn văn bản `line-clamp` kèm tooltip/modal xem đầy đủ nếu nội dung dài)
- **And** nếu món quà không có ghi chú (`note` là null hoặc rỗng), hệ thống ẩn phân khu ghi chú này một cách gọn gàng, không để lại khoảng trống thừa thãi hay placeholder vô nghĩa.

#### Scenario AC-01.7: Phân trang danh sách Wishlist 10 ý tưởng/trang & Hiển thị theo số lượng kết quả (0, 1, 10, 11+)
- **Given** người dùng đang xem danh sách ý tưởng quà tặng (Wishlist) tại trang `/gifts`
- **When** số lượng ý tưởng quà tặng thỏa mãn điều kiện lọc/tìm kiếm có các mốc số lượng sau:
  1. **Trường hợp 0 kết quả (0 items)**:
     - Hệ thống hiển thị giao diện trạng thái rỗng (Empty State) với thông điệp ấm áp: "Chưa có ý tưởng quà tặng nào phù hợp" kèm nút gợi ý "+ Thêm ý tưởng mới"
     - Thanh phân trang (Pagination Bar) được ẩn hoàn toàn để không gây rối giao diện.
  2. **Trường hợp từ 1 đến 10 kết quả (1–10 items)**:
     - Hệ thống hiển thị toàn bộ các ý tưởng quà trên một trang duy nhất (`Trang 1 / 1`)
     - Thanh điều hướng phân trang được ẩn hoặc hiển thị ở trạng thái tĩnh với cả 2 nút "Trang trước" và "Trang sau" đều bị vô hiệu hóa (`disabled`).
  3. **Trường hợp từ 11 kết quả trở lên (11+ items)**:
     - Hệ thống tự động phân chia danh sách thành nhiều trang với kích thước cố định đúng 10 món mỗi trang (`pageSize = 10`)
     - Tổng số trang được tính bằng công thức: `totalPages = Math.ceil(totalItems / 10)` (ví dụ: 11 món -> 2 trang; 25 món -> 3 trang)
     - Trang 1 hiển thị 10 món đầu tiên; trang 2 hiển thị các món tiếp theo
     - Thanh phân trang hiển thị rõ ràng chỉ số trang hiện tại và tổng số trang (ví dụ: "Trang 1 / 2" hoặc thanh số trang 1, 2, ...).

#### Scenario AC-01.8: Điều hướng chuyển trang, kiểm soát biên đầu/cuối & Bảo toàn bộ lọc/tìm kiếm
- **Given** danh sách ý tưởng quà tặng có từ 11 kết quả trở lên và đang hiển thị thanh phân trang
- **When** người dùng ở **Trang đầu tiên (Trang 1)**:
  - Nút "Trang trước" (Previous) bắt buộc ở trạng thái vô hiệu hóa (`disabled`, không thể click)
  - Nút "Trang sau" (Next) ở trạng thái khả dụng (`enabled`, có thể click)
- **When** người dùng ở **Trang cuối cùng (Trang Y)**:
  - Nút "Trang sau" (Next) bắt buộc ở trạng thái vô hiệu hóa (`disabled`, không thể click)
  - Nút "Trang trước" (Previous) ở trạng thái khả dụng (`enabled`, có thể click)
- **When** người dùng nhấp vào nút "Trang sau", "Trang trước" hoặc chọn một số trang cụ thể:
  - Hệ thống tải và render danh sách 10 món tương ứng với trang được chọn
  - Cuộn nhẹ danh sách lên đầu để người dùng dễ theo dõi
- **And** nếu người dùng đang áp dụng bộ lọc người thân (`relativeId`), bộ lọc trạng thái (`status`), hoặc nhập từ khóa tìm kiếm (`searchQuery`):
  - Toàn bộ tham số lọc và tìm kiếm được bảo toàn nguyên vẹn 100% khi chuyển giữa các trang
- **When** người dùng thay đổi giá trị bộ lọc (ví dụ: chọn người thân khác) hoặc nhập từ khóa tìm kiếm mới:
  - Hệ thống tự động đặt lại trang hiện tại về Trang 1 (`currentPage = 1`) để tránh lỗi rỗng trang do số lượng kết quả mới ít hơn vị trí trang trước đó.

---

### US-02: Bảng Sở Thích Người Nhận & Thẻ Tag Chung `Khác` (Recipient Preference Panel)
*Là một người dùng Memoha,*  
*Tôi muốn nhìn thấy ngay sở thích (Likes), điều kiêng kỵ (Taboos) và nhãn `Khác` của người thân ngay khi đang chọn quà cho họ,*  
*Để tôi lựa chọn được món quà tinh tế, phù hợp mà không phải chuyển qua lại giữa nhiều trang.*

#### Scenario AC-02.1: Hiển thị Panel sở thích người nhận & Thẻ tag chung duy nhất `Khác` (PO Decision NHA-16)
- **Given** người dùng mở form thêm quà hoặc chọn quà cho người thân "Mẹ Lan"
- **When** người nhận "Mẹ Lan" được chọn
- **Then** một panel thông tin sở thích (Recipient Preference Panel) lập tức xuất hiện ngay cạnh/bên dưới form, hiển thị:
  - **Sở thích (Likes)**: Danh sách thẻ tag màu xanh lá dịu (ví dụ: `Thích trà sen`, `Màu tím pastel`).
  - **Điều kiêng kỵ (Taboos)**: Danh sách thẻ tag màu hồng/đỏ cảnh báo (ví dụ: `Dị ứng phấn hoa`, `Kiêng đồ ngọt`).
  - **Thẻ tag chung duy nhất `Khác`**: Hiển thị thẻ tag `Khác` (màu xám dịu) nếu người thân có gắn tag này; **hệ thống tuyệt đối KHÔNG hiển thị hay lưu trữ các trường dữ liệu riêng lẻ cho size áo/quần/giày, thương hiệu hay đồ uống yêu thích** (tuân thủ chỉ đạo PO NHA-16).
  - **Thông tin cơ bản**: Nhóm quan hệ, giới tính, độ tuổi ước tính (dựa trên ngày sinh đã lưu nếu có).

#### Scenario AC-02.2: Trạng thái Panel khi người thân chưa có tag sở thích
- **Given** người thân được chọn chưa được người dùng thêm bất kỳ tag sở thích, kiêng kỵ hay tag `Khác` nào
- **When** quan sát Panel sở thích
- **Then** panel hiển thị trạng thái nhẹ nhàng: "Chưa có tag sở thích hoặc ghi chú nào cho người thân này."
- **And** cung cấp nút liên kết nhanh: `+ Thêm tag sở thích` mở popup cập nhật tag người thân.

#### Scenario AC-02.3: Ẩn thông tin nhạy cảm trên Panel khi Privacy Shield kích hoạt
- **Given** chế độ Privacy Shield đang bật
- **When** người dùng xem Panel thông số người nhận
- **Then** các trường thông số cá nhân, ghi chú riêng tư và tên người thân được tự động áp dụng bộ lọc che mờ (`.memoha-sensitive`) để bảo mật thị giác.

---

### US-03: Đề Xuất Quà Thông Minh Dựa Trên Tags & Hồ Sơ Người Thân
*Là một người dùng Memoha,*  
*Tôi muốn hệ thống tự động gợi ý các món quà phù hợp với sở thích, độ tuổi và giới tính của người thân,*  
*Để tôi có thêm ý tưởng quà tặng độc đáo mà không tốn nhiều thời gian suy nghĩ.*

#### Scenario AC-03.1: Gợi ý quà phù hợp theo Like Tags và Nhóm quan hệ
- **Given** người thân "Ba" có tag sở thích là `Cà phê` và thuộc nhóm `Gia đình`
- **When** người dùng xem khu vực "Gợi ý quà tặng cho Ba"
- **Then** hệ thống ưu tiên hiển thị các món quà trong danh mục (`CatalogGifts`) có gắn tag liên quan đến `Cà phê` hoặc nhóm `Gia đình`
- **And** tuyệt đối loại trừ các món quà có chứa tag trùng với điều kiêng kỵ (`TABOO`) của người đó.

#### Scenario AC-03.2: Thao tác 1 chạm: Thêm đề xuất vào Wishlist hoặc Gắn vào sự kiện
- **Given** một món quà đề xuất hiển thị trên danh sách gợi ý
- **When** người dùng nhấp nút:
  - Trường hợp 1: "Lưu vào Wishlist" -> Món quà được thêm vào Wishlist của người thân với trạng thái `IDEA`.
  - Trường hợp 2: "Gắn vào sự kiện" -> Hệ thống mở danh sách các sự kiện sắp tới của người thân đó để người dùng chọn và gắn liên kết ngay.

---

### US-04: Vòng Đời Quà Tặng & Ghi Nhận Phản Ứng Từng Người (Delivery Lifecycle & Reactions)
*Là một người dùng Memoha,*  
*Tôi muốn quản lý trạng thái từ lúc lên ý tưởng, đặt hàng, đến khi trao quà và ghi lại phản ứng thực tế của từng người nhận,*  
*Để tôi theo dõi tiến độ chuẩn bị quà và nhớ được mức độ hài lòng của họ cho các lần tặng sau.*

#### Scenario AC-04.1: Chuyển đổi trạng thái IDEA → PREPARING/ORDERED
- **Given** món quà đang ở trạng thái `IDEA` trong Wishlist
- **When** người dùng quyết định mua hoặc bắt đầu chuẩn bị và chọn chuyển sang "Đang chuẩn bị / Đã đặt hàng" (`PREPARING`)
- **Then** món quà được chuyển sang cột `PREPARING`
- **And** hiển thị huy hiệu trạng thái rõ ràng giúp người dùng biết món quà đang trong quá trình thực hiện.

#### Scenario AC-04.2: Đánh dấu ĐÃ TẶNG (GIFTED) và ghi nhận phản ứng người nhận
- **Given** món quà đang ở trạng thái `PREPARING` hoặc `IDEA`
- **When** người dùng bấm "Đánh dấu đã tặng"
- **Then** hệ thống mở popup ghi nhận kết quả trao quà, bao gồm:
  - **Ngày tặng (`givenAt`)**: Mặc định là ngày hiện tại, cho phép sửa lại nếu đã tặng trước đó.
  - **Mức độ phản ứng (`reaction`)**: Cho phép chọn 1 trong 3 mức:
    1. `LOVED`: "Rất thích" (Icon trái tim tỏa sáng)
    2. `NEUTRAL`: "Bình thường" (Icon nụ cười nhẹ)
    3. `UNUSED`: "Không dùng đến / Không hợp" (Icon cân nhắc)
  - **Ghi chú chi tiết (`reactionNote`)**: Ô nhập văn bản tùy chọn (tối đa 1000 ký tự) để ghi nhớ chi tiết cảm xúc hoặc lý do.
- **And** sau khi lưu, trạng thái chuyển sang `GIFTED`, đồng thời kích hoạt hiệu ứng chúc mừng (Warm Confetti).

#### Scenario AC-04.3: Độc lập trạng thái khi 1 món quà tặng cho nhiều người (Independent Delivery States)
- **Given** món quà "Hộp quà Tết Hoàng Gia" được tặng chung cho cả "Ba" và "Mẹ"
- **When** người dùng đánh dấu đã tặng cho "Ba" với phản ứng `LOVED` nhưng chưa kịp tặng cho "Mẹ"
- **Then** trạng thái của "Ba" là `GIFTED` kèm phản ứng `LOVED`
- **And** trạng thái của "Mẹ" vẫn duy trì nguyên bản là `PREPARING`
- **And** hai luồng phản ứng hoàn toàn độc lập, không bị ghi đè lẫn nhau.

#### Scenario AC-04.4: Ẩn / Lưu trữ (Archive) quà đã trao tặng thay vì xóa cứng (PO Decision NHA-16)
- **Given** món quà hoặc lần trao quà đã ở trạng thái `GIFTED` (đã trao tặng thành công)
- **When** người dùng bấm nút xóa hoặc chọn "Ẩn khỏi danh sách" trên món quà đã tặng
- **Then** hệ thống **tuyệt đối KHÔNG thực hiện xóa cứng (hard-delete)** bản ghi trong cơ sở dữ liệu
- **And** cập nhật trạng thái lưu trữ/ẩn (`is_archived = 1`) cho lần trao quà đó
- **And** món quà được ẩn khỏi giao diện Wishlist mặc định để giữ danh sách gọn gàng
- **And** toàn bộ dữ liệu lịch sử trao quà (tên quà, người nhận, ngày tặng, phản ứng) được bảo toàn nguyên vẹn trong CSDL để phục vụ:
  1. Kiểm tra và hiển thị cảnh báo tặng trùng lặp quà (`Duplicate Gift Warning` ở US-05)
  2. Người dùng xem lại lịch sử quà đã tặng khi bật bộ lọc "Đã lưu trữ" / "Lịch sử quà"
- **When** món quà đang ở trạng thái `IDEA` và chưa từng trao tặng cho bất kỳ ai:
  - Hệ thống cho phép người dùng xóa hoàn toàn bản ghi khỏi Wishlist.

---

### US-05: Cảnh Báo Trùng Lặp Quà Tặng Theo Lịch Sử (Duplicate Gift Warning)
*Là một người dùng Memoha,*  
*Tôi muốn hệ thống cảnh báo nếu tôi định chọn một món quà hoặc chủng loại tương tự món đã từng tặng cho người đó trong quá khứ,*  
*Để tránh việc tặng lặp lại quà gây nhàm chán hoặc khó xử.*

#### Scenario AC-05.1: Cảnh báo khi trùng lặp tên quà hoặc từ khóa với lịch sử GIFTED
- **Given** người dùng đã từng tặng món "Cà phê Robusta Đắk Lắk" cho "Anh Nam" vào dịp Sinh nhật năm 2025 (trạng thái `GIFTED`)
- **When** năm 2026, người dùng nhập hoặc chọn món quà mới có tên chứa từ khóa "Cà phê" hoặc "Robusta" cho "Anh Nam"
- **Then** hệ thống hiển thị khối cảnh báo màu hổ phách (Amber Warning Banner):
  - Tiêu đề: "⚠️ Lưu ý: Món quà có thể bị trùng lặp"
  - Chi tiết: *"Bạn đã từng tặng 'Cà phê Robusta Đắk Lắk' cho Anh Nam vào dịp Sinh nhật (năm 2025)."*
- **And** người dùng vẫn có quyền xác nhận tiếp tục chọn món này nếu có chủ đích mua lại.

#### Scenario AC-05.2: Cảnh báo theo danh mục / nhóm quà tặng (Category Clashing)
- **Given** người thân "Chị Lan" đã được tặng 2 món quà thuộc danh mục "Khăn len" trong 2 năm gần nhất
- **When** người dùng chọn thêm một món quà thuộc nhóm "Khăn choàng / Khăn len" cho "Chị Lan"
- **Then** hệ thống cảnh báo mức độ tương đồng: *"Chị Lan đã nhận 2 món quà thuộc nhóm Khăn trong các dịp trước. Bạn có muốn đổi sang ý tưởng khác không?"*

---

### US-06: Gắn Nhiều Sự Kiện & Xử Lý Sự Kiện Đã Qua (Soft Prompt 3 Lựa Chọn)
*Là một người dùng Memoha,*  
*Tôi muốn một món quà có thể gắn vào nhiều dịp kỷ niệm liên quan, và khi sự kiện kết thúc mà quà chưa trao thì hệ thống nhắc nhở tôi lựa chọn thay vì tự động đổi trạng thái,*  
*Để dữ liệu quà luôn phản ánh đúng thực tế đời sống của tôi.*

#### Scenario AC-06.1: Gắn một món quà vào nhiều sự kiện khác nhau
- **Given** món quà "Album ảnh kỷ niệm 10 năm" đã được tạo
- **When** người dùng thao tác gắn sự kiện
- **Then** hệ thống cho phép chọn cùng lúc nhiều sự kiện (ví dụ: vừa gắn vào "Kỷ niệm ngày cưới 10/11", vừa gắn vào "Chuyến du lịch gia đình 15/11")
- **And** khi xem chi tiết bất kỳ sự kiện nào trong số đó, món quà đều hiển thị trong khu vực "🎁 Quà tặng dịp này".

#### Scenario AC-06.2: Gỡ quà khỏi sự kiện không làm mất quà trong Wishlist
- **Given** một món quà đang được gắn vào sự kiện "Sinh nhật Ba"
- **When** người dùng bấm nút "Gỡ gắn" quà trên thẻ sự kiện hoặc trên trang quà tặng
- **Then** liên kết giữa quà và sự kiện bị hủy bỏ
- **And** món quà vẫn tồn tại nguyên vẹn trong Wishlist của "Ba" với trạng thái hiện tại, không bị xóa khỏi hệ thống.

#### Scenario AC-06.3: Tuyệt đối KHÔNG tự động chuyển sang GIFTED khi sự kiện đã qua
- **Given** sự kiện "Ngày kỷ niệm" diễn ra vào hôm qua (`occurrenceDate < today`)
- **And** món quà gắn kèm vẫn đang ở trạng thái `PREPARING`
- **When** hệ thống kiểm tra hoặc khi người dùng truy cập lại ứng dụng
- **Then** trạng thái món quà TUYỆT ĐỐI KHÔNG tự động đổi thành `GIFTED` mà vẫn giữ nguyên là `PREPARING`.

#### Scenario AC-06.4: Kích hoạt Soft Prompt 3 lựa chọn trong ứng dụng (In-app Only - PO Decision NHA-16)
- **Given** sự kiện gắn quà đã diễn ra trong quá khứ (`nextOccurrence < now`) nhưng quà vẫn đang ở `IDEA` hoặc `PREPARING`
- **When** người dùng truy cập ứng dụng Memoha tại trang `/events` hoặc trang `/gifts`
- **Then** một thông báo mềm (Soft Prompt Card / Modal) xuất hiện **hoàn toàn nội bộ trong giao diện ứng dụng (In-app only)** với nội dung:
  *"Sự kiện '[Tên sự kiện]' đã diễn ra. Món quà '[Tên quà]' đã được trao gửi chưa?"*
- **And** hệ thống **tuyệt đối KHÔNG gửi email, SMS hay bất kỳ kênh thông báo bên ngoài nào** để tránh làm phiền người dùng
- **And** cung cấp đúng 3 lựa chọn hành động rõ ràng:
  1. **"Đã tặng quà"**: Mở form ghi nhận ngày tặng thực tế và phản ứng (`LOVED`, `NEUTRAL`, `UNUSED`) -> Chuyển sang `GIFTED`.
  2. **"Chưa tặng / Quà đến trễ"**: Giữ nguyên trạng thái `PREPARING`, tự động thiết lập thời gian nhắc lại sau 2 ngày (`snooze_until = now + 2 days`).
  3. **"Hủy / Gỡ liên kết"**: Gỡ món quà khỏi sự kiện đã qua (món quà vẫn giữ lại trong Wishlist hoặc người dùng chọn ẩn/lưu trữ nếu muốn).

#### Scenario AC-06.5: Cơ chế nhắc lại sau 2 ngày khi chọn "Chưa tặng / Đến trễ"
- **Given** người dùng đã chọn "Chưa tặng / Quà đến trễ" cho món quà vào ngày N
- **When** đến trước ngày N + 2
- **Then** hệ thống không hiển thị lại Soft Prompt cho món quà này
- **When** đến ngày N + 2 (sau 48 giờ)
- **Then** nếu món quà vẫn chưa chuyển sang `GIFTED`, Soft Prompt xuất hiện trở lại để tiếp tục đồng hành cùng người dùng.

---

### US-07: Bảo Toàn Dữ Liệu EVT-05, EVT-06, EVT-07 & Tenant Isolation
*Là một người dùng Memoha,*  
*Tôi muốn toàn bộ dữ liệu quà tặng và sự kiện tôi đã tạo từ trước được bảo toàn nguyên vẹn khi nâng cấp lên module mới,*  
*Để không xảy ra tình trạng mất dữ liệu hay xung đột giữa các tài khoản.*

#### Scenario AC-07.1: Tương thích ngược dữ liệu quà cũ từ sprint EVT-05 (Backward Compatibility)
- **Given** các bản ghi quà tặng đã được tạo trong bảng `UserGifts` ở sprint EVT-05 (chứa `relative_id` đơn và `event_id` đơn)
- **When** nâng cấp lên mô hình quan hệ mới
- **Then** toàn bộ dữ liệu cũ được giữ nguyên vẹn 100%, tự động ánh xạ tương thích vào mô hình mới
- **And** người dùng vẫn xem lại được lịch sử các món quà đã lưu mà không bị gián đoạn.

#### Scenario AC-07.2: Phân lập dữ liệu đa người dùng (Multi-tenant Security)
- **Given** Người dùng A lưu danh sách quà và phản ứng riêng tư cho người thân của họ
- **When** Người dùng B đăng nhập vào hệ thống
- **Then** Người dùng B tuyệt đối không thể truy vấn, xem, sửa hoặc xóa bất kỳ món quà, người nhận, sự kiện hay phản ứng nào thuộc sở hữu của Người dùng A
- **And** chính sách RLS (`TenantPolicy`) bảo vệ nghiêm ngặt ở tầng cơ sở dữ liệu.

---

## 4. MA TRẬN TRUY VẾT YÊU CẦU (TRACEABILITY MATRIX)

| Yêu cầu từ PO & BRD GIFT-01 | Tiêu chí Nghiệm thu (AC) | Thành phần UI / API / Data tương ứng | Phương thức Kiểm thử Xác minh |
|---|---|---|---|
| **Wishlist quà theo từng người thân** | **AC-01.1** | `gifts/page.tsx` (Recipient filter & Wishlist view) | Lọc theo người thân, kiểm tra hiển thị 3 cột Kanban |
| **Thêm ý tưởng quà: Tên, Link & Note** | **AC-01.2** | Form thêm quà & `POST /api/gifts` | Nhập tên, link, note; kiểm tra quà vào Wishlist với status `IDEA` và đầy đủ thuộc tính |
| **Một món quà cho nhiều người nhận** | **AC-01.3** | Multi-recipient selector & Data assignment | Chọn 3 người nhận, kiểm tra quà hiện ở cả 3 Wishlist |
| **Validation dữ liệu & Xử lý link invalid** | **AC-01.4** | Client & Server validation | Nhập link invalid/unsafe, vượt ký tự; kiểm tra chặn và hiển thị lỗi cụ thể |
| **Render & Mở link sản phẩm an toàn** | **AC-01.5** | Thẻ quà tặng & External Link Handler | Kiểm tra thẻ `<a>` có `target="_blank"`, `rel="noopener noreferrer"`, click mở tab mới an toàn |
| **Lưu & Hiển thị trường ghi chú (Note)** | **AC-01.6** | Thẻ quà tặng & Wishlist View | Kiểm tra ghi chú hiển thị đẹp mắt dưới tên quà, ẩn gọn khi rỗng |
| **Phân trang Wishlist 10 món & Mốc kết quả** | **AC-01.7** | Wishlist Pagination & PageSize control | Kiểm tra 0 món ẩn phân trang, 1-10 món 1 trang, 11+ món chia trang |
| **Chuyển trang, Boundary & Giữ Filter/Search** | **AC-01.8** | Pagination Boundary & Search/Filter state | Kiểm tra disabled nút ở trang 1/cuối, giữ search/filter khi đổi trang, reset page khi lọc mới |
| **Panel sở thích & Tag chung `Khác` (PO chốt)** | **AC-02.1** | `RecipientPreferencePanel` component | Chọn người thân, kiểm tra hiển thị Likes, Taboos, tag `Khác`; không lưu riêng size/brand/drink |
| **Panel khi người thân chưa có tag sở thích** | **AC-02.2** | Empty preference state | Chọn người chưa có tag, kiểm tra hiện text nhẹ nhàng & CTA thêm tag |
| **Bảo mật Privacy Shield trên Panel** | **AC-02.3** | QuickBlur & `.memoha-sensitive` | Bật Shield, kiểm tra mờ thông số và tên trên Panel |
| **Đề xuất quà theo Tags & Nhóm quan hệ** | **AC-03.1** | Smart Suggestion Engine & Catalog filter | Kiểm tra quà gợi ý khớp với Like tags, loại trừ Taboo tags |
| **Thao tác 1 chạm thêm Wishlist/gắn Event** | **AC-03.2** | Quick action buttons trên suggestion cards | Bấm nút, kiểm tra quà vào Wishlist hoặc liên kết Event |
| **Chuyển trạng thái IDEA → PREPARING** | **AC-04.1** | `PATCH /api/gifts/[id]` status update | Chuyển trạng thái, kiểm tra cập nhật giao diện & DB |
| **Đánh dấu GIFTED & Ghi nhận 3 mức phản ứng** | **AC-04.2** | Reaction Dialog & `givenAt`, `reaction` | Chọn Rất thích/Bình thường/Không dùng, kiểm tra lưu và Confetti |
| **Độc lập trạng thái khi quà có nhiều người nhận** | **AC-04.3** | Recipient-specific delivery tracking | Tặng người A không đổi status người B, kiểm tra độc lập |
| **Quà đã tặng chỉ Archive/ẩn, không xóa (PO chốt)**| **AC-04.4** | Archive Gift Handler & `is_archived` | Bấm xóa quà GIFTED, kiểm tra ẩn khỏi Wishlist nhưng bảo toàn dữ liệu cho cảnh báo trùng |
| **Cảnh báo trùng tên/từ khóa với lịch sử GIFTED** | **AC-05.1** | Duplicate check logic & Amber Warning Banner | Nhập quà trùng với món đã GIFTED, kiểm tra hiện cảnh báo dịp/năm |
| **Cảnh báo trùng theo danh mục/nhóm quà** | **AC-05.2** | Category clashing detection | Chọn quà cùng nhóm đã tặng nhiều lần, kiểm tra gợi ý đổi ý tưởng |
| **Một món quà gắn vào nhiều sự kiện** | **AC-06.1** | Multi-event gift association | Gắn 1 quà vào 2 event, kiểm tra hiển thị ở cả 2 event |
| **Gỡ quà khỏi sự kiện không làm mất Wishlist** | **AC-06.2** | Unlink event handler | Bấm Gỡ gắn, kiểm tra quà vẫn còn trong Wishlist người nhận |
| **KHÔNG tự động chuyển GIFTED khi event kết thúc** | **AC-06.3** | Event completion lifecycle check | Đánh dấu sự kiện qua ngày, kiểm tra quà vẫn giữ PREPARING |
| **Soft Prompt 3 lựa chọn In-app Only (PO chốt)** | **AC-06.4** | Soft Prompt Dialog / Card (In-app only) | Kiểm tra hiện 3 nút trong app, tuyệt đối không gửi email/kênh ngoài |
| **Nhắc lại sau 2 ngày khi chọn Chưa tặng/Đến trễ** | **AC-06.5** | Snooze logic (`snooze_until = now + 2d`) | Chọn đến trễ, kiểm tra ẩn prompt 48h và hiện lại đúng hẹn |
| **Tương thích ngược quà cũ từ EVT-05** | **AC-07.1** | Data migration & Fallback contract | Kiểm tra các quà cũ từ sprint EVT-05 đọc và thao tác tốt |
| **Bảo đảm Tenant Isolation tuyệt đối** | **AC-07.2** | TenantPolicy & UserContext | Kiểm tra User B không xem/sửa được quà của User A |

---

## 5. DANH SÁCH QUYẾT ĐỊNH NGHIỆP VỤ ĐÃ ĐƯỢC PO KHÓA (PO DECISION LOG - NHA-16)

| STT | Vấn đề nghiệp vụ | Phân tích & Quyết định chính thức của PO (03/11/2026 - Linear NHA-16) | Trạng thái & Tác động Contract |
|---|---|---|---|
| **PO-Q1** | **Xử lý khi xóa Món quà đã GIFTED**: Món quà/lần trao quà đã tặng có được xóa cứng không? | **PO ĐÃ CHỐT CHÍNH THỨC**: Quà đã tặng **chỉ ẩn/archive (`is_archived = 1`), tuyệt đối không xóa cứng (hard-delete)**. Điều này đảm bảo: (1) bảo toàn lịch sử kỷ niệm, (2) giữ dữ liệu cho cơ chế cảnh báo trùng lặp quà (`Duplicate Gift Warning` ở US-05). Chỉ xóa cứng khi món quà ở trạng thái `IDEA` và chưa từng trao tặng cho ai. | **ĐÃ CHỐT 100% (NHA-16)**<br>*(Đặc tả tại AC-04.4)* |
| **PO-Q2** | **Cơ chế lưu thông số cá nhân (Size, Brand, Đồ uống)**: Lưu bằng các cột riêng, tag có cấu trúc, hay tag chung? | **PO ĐÃ CHỐT CHÍNH THỨC**: Size, brand, đồ uống **dùng một tag chung duy nhất là `Khác`**, tuyệt đối **không lưu các giá trị riêng rẽ hay tạo schema/cột thuộc tính riêng**. Tag `Khác` là nhãn phân loại chung thuộc bảng `RelativeTags` hiện có. | **ĐÃ CHỐT 100% (NHA-16)**<br>*(Đặc tả tại AC-02.1)* |
| **PO-Q3** | **Kênh hiển thị Soft Prompt nhắc quà sau sự kiện**: Có gửi email/SMS hay nhắc kênh ngoài không? | **PO ĐÃ CHỐT CHÍNH THỨC**: Soft prompt **chỉ nhắc hoàn toàn nội bộ trong ứng dụng (In-app only)** qua Soft Prompt Card trên trang `/gifts` và thẻ sự kiện tương ứng tại `/events`. **Tuyệt đối không thêm kênh nhắc khác** (không gửi email, SMS hay external push). | **ĐÃ CHỐT 100% (NHA-16)**<br>*(Đặc tả tại AC-06.4)* |

---

## 6. ĐỊNH NGHĨA HOÀN THÀNH CỦA BA (DEFINITION OF DONE - DOD)
- [x] Đã thể hiện trọn vẹn 100% các yêu cầu trong BRD ngày 02/11/2026 và ticket `TASK-GIFT-LIFECYCLE.md`.
- [x] Phân định rõ ràng giữa Thực thể Ý tưởng Quà (Gift Item) và Lần trao tặng theo từng người nhận (Gift Delivery), đảm bảo trạng thái và phản ứng của từng người hoàn toàn độc lập (`AC-04.3`).
- [x] Đổi mới toàn diện mô hình: 1 quà cho nhiều người nhận (`AC-01.3`) và 1 quà gắn vào nhiều sự kiện (`AC-06.1`).
- [x] Khóa chặt nguyên tắc: Tuyệt đối KHÔNG tự động chuyển sang `GIFTED` khi sự kiện kết thúc (`AC-06.3`).
- [x] Đặc tả chi tiết Soft Prompt 3 lựa chọn (Đã tặng, Chưa tặng/Đến trễ nhắc sau 2 ngày, Hủy/Gỡ liên kết) (`AC-06.4`, `AC-06.5`).
- [x] Đặc tả cơ chế Cảnh báo trùng quà theo từ khóa và danh mục trong lịch sử `GIFTED` (`AC-05.1`, `AC-05.2`).
- [x] Đặc tả Bảng thông số & sở thích người nhận (Panel) hỗ trợ chọn quà chuẩn xác (`AC-02.1..02.3`).
- [x] Bổ sung đặc tả trường link sản phẩm click mở được an toàn (`AC-01.5`) và trường ghi chú text của ý tưởng quà (`AC-01.6`), cùng cơ chế validate link invalid/unsafe (`AC-01.4`).
- [x] Đặc tả phân trang danh sách Wishlist 10 món/trang với các mốc 0/1/10/11+ kết quả (`AC-01.7`), điều hướng chuyển trang, kiểm soát biên đầu/cuối và bảo toàn bộ lọc/tìm kiếm (`AC-01.8`).
- [x] Đồng bộ toàn diện 3 quyết định PO đã chốt trên Linear `NHA-16`: (1) Quà đã tặng chỉ archive/ẩn (`AC-04.4`), không xóa cứng; (2) Size/brand/đồ uống dùng tag chung duy nhất `Khác` (`AC-02.1`), không lưu giá trị riêng; (3) Soft prompt nhắc quà in-app only (`AC-06.4`), không gửi email/kênh ngoài.
- [x] Đạt độ phủ ma trận truy vết 26/26 ACs chuẩn Gherkin đơn trị (Given/When/Then), kiểm thử tự động được ngay.
- [x] Bảo toàn trọn vẹn kết quả EVT-05, EVT-06, EVT-07, không sửa mã nguồn, không sửa migration cũ, bảo toàn worktree.
