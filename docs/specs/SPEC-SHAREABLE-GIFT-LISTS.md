# SPEC-SHAREABLE-GIFT-LISTS: Đặc tả Nghiệp vụ Danh sách Quà tặng Chia sẻ Riêng tư (Private Shareable Gift Lists)

- **Mã tài liệu:** `SPEC-SHAREABLE-GIFT-LISTS`
- **Phiên bản:** v1.0
- **Ngày cập nhật:** 03/11/2026
- **Trạng thái:** READY FOR UX & SA REVIEW
- **Tác giả:** BA Agent (Memoha Core Team)
- **Ticket liên quan:** `NHA-30` (GROWTH-BA · Đặc tả chia sẻ danh sách quà và sổ kỷ niệm), `NHA-29` (GROWTH · Chia sẻ quà và Sổ kỷ niệm mua một lần)
- **Tài liệu liên quan:** `SPEC-GIFT-LIFECYCLE.md` (v1.3), `SPEC-EVENTS-GIFTS.md`, `privacy-policy.vi.md`, `terms.vi.md`

---

## 1. TỔNG QUAN & NGUYÊN TẮC THIẾT KẾ NGHIỆP VỤ (BUSINESS RULES & GUARDRAILS)

### 1.1 Mục tiêu và Giá trị Nghiệp vụ
Cho phép người dùng Memoha chọn lọc các ý tưởng quà tặng (từ kho quà cá nhân hoặc catalog gợi ý) để tạo thành **Danh sách quà tặng chia sẻ riêng tư (Private Shareable Gift List)** dành cho một người thân hoặc một dịp sự kiện cụ thể (Sinh nhật, Đám cưới, Tân gia, Thôi nôi, Giáng sinh,...). Danh sách này có thể gửi cho bạn bè, người thân hoặc khách mời thông qua một đường liên kết bảo mật duy nhất (Secure Tokenized Link) để họ tham khảo và lựa chọn quà tặng phù hợp mà không gây trùng lặp, không làm lộ bí mật ngạc nhiên, và tuyệt đối không vi phạm quyền riêng tư.

### 1.2 Các Nguyên tắc Bất biến (Guardrails & Anti-Jobs)
1. **Bảo vệ Riêng tư Tuyệt đối & Không rò rỉ dữ liệu (Zero-Data-Leakage Privacy Policy)**:
   - **Dữ liệu CẤM chia sẻ mặc định (Strictly Prohibited Fields)**:
     - Ghi chú cá nhân (`InteractionNotes`, trường `notes` riêng tư của người dùng).
     - Thông tin người thân nhạy cảm: Họ tên thật đầy đủ của người thân, ngày sinh chính xác, số điện thoại, địa chỉ, các thẻ kiêng kỵ (`Taboo tags`), thẻ phân loại nội bộ (`Khác`).
     - Những người liên quan hoặc sự kiện khác của tài khoản: Tuyệt đối không được hiển thị bất kỳ liên kết nào tới các mối quan hệ khác của chủ tài khoản.
     - Danh tính người tạo (`User Identity`): Mặc định ẩn email, User ID thật. Chỉ hiển thị biệt danh/tên gọi nếu chính người dùng chủ động tick chọn hiển thị ("Hiển thị tên người chia sẻ").
2. **Không xây dựng lại các tính năng cốt lõi đã có (Anti-Duplication)**:
   - **KHÔNG** viết lại thuật toán gợi ý quà (recommendation matching) đã có trong `src/features/recommendations/`.
   - **KHÔNG** thay đổi hay tạo mới kho catalog quà (`CatalogGifts`, `CatalogGiftTags`).
   - **KHÔNG** thay thế chức năng xuất dữ liệu tài khoản JSON/CSV hiện có ở `src/features/account/export.ts`.
   - **KHÔNG** tạo mạng xã hội công khai hay danh mục các wishlist công cộng cho phép cào dữ liệu / search engine index.
3. **Truy cập không cần tài khoản (Recipient Without Account Flow)**:
   - Người nhận link (khách mời, người thân) có thể xem danh sách trực tiếp trên trình duyệt di động hoặc desktop mà **không bắt buộc phải đăng nhập hoặc đăng ký tài khoản Memoha**.
   - Giao diện người xem (Guest View) cực kỳ tối giản, tập trung vào trình bày hình ảnh, tên món quà, link mua sắm (nếu có) và thông tin ngữ cảnh của dịp tặng.
4. **An toàn Token & Kiểm soát Vòng đời Link (Cryptographic Token & OWASP Compliance)**:
   - Token chia sẻ phải được sinh ngẫu nhiên bằng thuật toán mật mã an toàn (Cryptographically Secure Pseudo-Random Number Generator - CSPRNG), độ dài tối thiểu 128-bit (16-32 bytes hex/base64url), không thể suy đoán (unguessable).
   - Tuyệt đối không dùng sequential integer ID, Auto-increment, hoặc MD5/SHA của User ID làm token.
   - Headers trả về bắt buộc có: `X-Robots-Tag: noindex, nofollow`, `Referrer-Policy: no-referrer`, `Cache-Control: private, no-cache, no-store, must-revalidate`.
   - Hỗ trợ thu hồi tức thời (Revoke) và cài đặt thời hạn tự động hết hạn (Expiration: 7 ngày, 30 ngày, 90 ngày, hoặc Vô thời hạn cho đến khi thu hồi).
5. **Minh bạch Tiếp thị liên kết (Affiliate Link Disclosure)**:
   - Khi danh sách có chứa link sản phẩm thuộc catalog tiếp thị liên kết (Affiliate link) của Memoha, giao diện bắt buộc phải có dòng công bố minh bạch (Affiliate Disclosure): *"Liên kết tiếp thị: Memoha có thể nhận một phần hoa hồng nhỏ khi bạn mua qua liên kết này mà không làm tăng giá sản phẩm của bạn."*
   - Toàn bộ các click chuyển hướng đường link mua sản phẩm phải chạy qua bộ kiểm tra an toàn (`validate-url.ts` chỉ nhận `http:`/`https:`) và mở bằng `rel="noopener noreferrer" target="_blank"`.

---

## 2. TÁC NHÂN & KỊCH BẢN NGƯỜI DÙNG (ACTORS & USER SCENARIOS)

### 2.1 Các tác nhân chính
1. **Chủ danh sách (Owner / Registered User)**: Người dùng Memoha đã đăng nhập, có quyền tạo, lựa chọn món quà, cấu hình quyền riêng tư, tạo link chia sẻ, và thu hồi/hủy link.
2. **Người xem / Người nhận link (Recipient / Guest)**: Bạn bè, người thân của chủ danh sách. Không cần tài khoản Memoha. Mở link để xem các gợi ý quà tặng, nhấp vào link mua hoặc đánh dấu giữ chỗ (nếu bật chế độ claim).
3. **Quản trị viên (Admin)**: Không can thiệp vào nội dung chia sẻ riêng tư, nhưng có thể khóa token vi phạm hoặc xem log truy cập ẩn danh để ngăn chặn tấn công DoS/Brute-force.

### 2.2 Kịch bản người dùng điển hình (User Scenarios)
- **Kịch bản 1: Chia sẻ Wishlist sinh nhật con gái cho họ hàng**:
  - Chị Lan có bé Bơ 3 tuổi, sắp đến sinh nhật. Chị Lan chọn 5 món đồ chơi giáo dục từ kho ý tưởng quà trên Memoha.
  - Chị Lan tạo link chia sẻ với tiêu đề: *"Gợi ý quà sinh nhật 3 tuổi cho bé Bơ"*, thông điệp: *"Cô bác, cô chú tham khảo các món bé Bơ thích nha, không cần mua quà đắt tiền đâu ạ!"*.
  - Chị Lan chọn thời hạn 30 ngày. Hệ thống sinh link `https://memoha.vn/share/w/v7x9k2mP...`.
  - Chị gửi link qua Zalo cho cả gia đình. Mọi người mở xem ngay, không ai thấy ghi chú riêng của chị Lan về tài chính hay các bất hòa gia đình khác.
- **Kịch bản 2: Thu hồi link sau khi đã nhận đủ quà**:
  - Sau tiệc sinh nhật, chị Lan vào Memoha bấm *"Thu hồi link" (Revoke Link)*.
  - Link trước đó lập tức bị vô hiệu hóa. Bất kỳ ai bấm lại vào link Zalo sẽ thấy thông báo *"Danh sách này đã đóng hoặc không còn tồn tại"*.
- **Kịch bản 3: Quà gốc bị xóa hoặc ẩn trong quá trình chia sẻ**:
  - Trong 5 món quà, chị Lan bấm xóa 1 món khỏi Memoha do phát hiện không còn bán.
  - Người xem link bên ngoài F5 lại trang chỉ thấy 4 món còn lại, trang không bị lỗi và không bị crash.

---

## 3. ĐẶC TẢ CHI TIẾT CHỨC NĂNG & LUỒNG NGHIỆP VỤ (FUNCTIONAL SPECIFICATIONS)

### 3.1 Luồng Tạo và Quản lý Danh sách Chia sẻ (Share List Creation Flow)
1. **Điểm bắt đầu (Entry Points)**:
   - Nút công cụ *"Chia sẻ danh sách"* (Share Wishlist) tại trang `/gifts` hoặc trong chi tiết hồ sơ người thân `/relationships/[id]`.
2. **Modal / Form cấu hình chia sẻ (Share Configuration Sheet/Modal)**:
   - **Bước 1: Chọn món quà (Curated Gift Selection)**:
     - Hiển thị danh sách các món quà hiện có ở trạng thái `IDEA` hoặc `PREPARING` của người thân được chọn (hoặc toàn bộ kho quà của user).
     - Checkbox cho phép user tick chọn từng món (mặc định tick chọn tất cả món của người thân đó, nhưng cho phép bỏ tick).
     - Mỗi item hiển thị: Tên món quà, hình ảnh, link sản phẩm (nếu có), khoảng giá dự kiến. Tuyệt đối KHÔNG hiển thị ghi chú riêng tư trong danh sách cấu hình.
   - **Bước 2: Thông tin ngữ cảnh hiển thị (Context & Header Settings)**:
     - Tiêu đề danh sách (Title): Cho phép nhập tối đa 100 ký tự (Mặc định: *"Gợi ý quà cho [Biệt danh người thân]"*).
     - Lời nhắn gửi (Optional note to recipients): Textarea tối đa 300 ký tự (Mặc định trống).
     - Tùy chọn danh tính: Checkbox *"Hiển thị tên tôi là người gửi danh sách"* (Mặc định: `UNCHECKED` - ẩn danh tính, chỉ hiện tiêu đề). Nếu tick, cho phép nhập Display Name.
   - **Bước 3: Thiết lập thời hạn và quyền truy cập (Access & Expiry)**:
     - Thời hạn liên kết (Expiry options):
       - `7 ngày` (1 tuần)
       - `30 ngày` (1 tháng - Mặc định)
       - `90 ngày` (3 tháng)
       - `Không thời hạn` (Cho đến khi tự thu hồi)
     - Chế độ tương tác (Interaction Mode - PO Decision):
       - `Chỉ xem (View-only)` - Mặc định MVP v1.0.
       - `Cho phép giữ chỗ / nhận tặng (Claim / Reserve)` - Xem phân tích ở Mục 3.3.
3. **Kết quả sinh link (Link Generation Result)**:
   - Khi bấm *"Tạo liên kết chia sẻ"*, server sinh một bản ghi `SharedWishlist` với token CSPRNG duy nhất.
   - Hiển thị URL hoàn chỉnh: `https://[domain]/share/w/[token]`.
   - Cung cấp nút:
     - *"Sao chép liên kết"* (Copy Link với Toast phản hồi mượt mà).
     - *"Xem thử giao diện khách"* (Preview in new tab).
     - QR Code nhanh để quét trên di động.

### 3.2 Giao diện Người nhận không cần tài khoản (Public Recipient View: `/share/w/[token]`)
Giao diện được thiết kế theo triết lý **Warm Minimalist / Editorial Garden**, sang trọng, tinh tế, tối đa hóa trải nghiệm trên Mobile Web:
1. **Thành phần Header**:
   - Logo Memoha nhỏ trang nhã kèm slogan: *"Memoha – Nhớ người thân yêu, gửi trọn yêu thương"*.
   - Tiêu đề danh sách (Title do user đặt).
   - Lời nhắn của người tạo (nếu có).
   - Nhãn ngày hết hạn (nếu có): *"Liên kết có hiệu lực đến ngày DD/MM/YYYY"*.
2. **Thành phần Danh sách Quà (Gift Grid / Cards)**:
   - Hiển thị dưới dạng lưới thẻ (Card grid) 1 cột (Mobile) hoặc 2-3 cột (Tablet/Desktop).
   - Mỗi thẻ quà bao gồm:
     - Hình ảnh sản phẩm (Featured image) với hiệu ứng bo góc nhẹ, tỷ lệ 1:1 hoặc 4:3. Nếu không có ảnh, hiển thị illustration hộp quà trang nhã pastel.
     - Tên món quà: In đậm, font thanh lịch.
     - Khoảng giá tham khảo (nếu có).
     - Nhãn phân loại / Danh mục (ví dụ: Đồ chơi giáo dục, Thời trang, Sách,...).
     - Nút hành động:
       - Nếu có link sản phẩm: Nút *"Xem nơi bán"* / *"Mở liên kết"* (mở tab mới với `target="_blank" rel="noopener noreferrer"`).
       - Nếu là chế độ Claim (nếu được bật): Nút *"Tôi sẽ tặng món này"* (xem chi tiết ở 3.3).
3. **Thành phần Footer & Minh bạch (Affiliate Disclosure & Brand)**:
   - Dòng công bố tiếp thị liên kết (nếu trong danh sách có ít nhất 1 link catalog có gắn mã affiliate):
     *"Minh bạch: Các liên kết mua sắm có thể là liên kết tiếp thị (affiliate). Memoha có thể nhận hoa hồng nhỏ giúp duy trì nền tảng khi bạn mua qua liên kết này mà không phát sinh thêm bất kỳ chi phí nào."*
   - Khung giới thiệu nhẹ: *"Bạn cũng muốn tạo danh sách quà và quản lý các dịp kỷ niệm của riêng mình? [Trải nghiệm Memoha miễn phí]"*.

### 3.3 Phân tích Quyết định PO: Chỉ xem (View-only) vs Giữ chỗ / Nhận tặng (Claim/Reserve)
- **Bối cảnh**: Khi chia sẻ danh sách cho nhiều người, có nguy cơ 2 người cùng mua 1 món quà nếu không biết người kia đã chọn.
- **So sánh giữa hai mô hình**:

| Tiêu chí | Mô hình 1: Chỉ xem (View-only - MVP Đề xuất) | Mô hình 2: Cho phép giữ chỗ (Anonymous Claim) |
| :--- | :--- | :--- |
| **Độ phức tạp kỹ thuật** | **Rất thấp / An toàn tuyệt đối**. Stateless, chỉ đọc (Read-only), không cần quản lý trạng thái tranh chấp. | **Trung bình / Phức tạp**. Cần xử lý Concurrency, Locking, Race condition khi 2 người cùng bấm claim 1 món. |
| **Nguy cơ phá hoại (Abuse/Troll)** | **Không có**. Người xem không thể tác động làm thay đổi dữ liệu. | **Có nguy cơ cao**. Ai có link cũng có thể bấm claim hết các món để phá hoại hoặc bấm nhầm mà không hủy được. |
| **Xác thực người claim** | Không cần. | Phải yêu cầu nhập tên/email của guest, hoặc sinh Passcode để guest có thể hủy claim sau đó. |
| **Trải nghiệm người nhận** | Nhanh, gọn, không gượng ép. | Rõ ràng tránh trùng lặp quà, nhưng có thể gây ngượng ngùng nếu chủ danh sách biết ai đã chọn món nào. |

- **Khuyến nghị của BA cho PO**:
  1. **Phase 1 (MVP v1.0)**: Triển khai hoàn toàn **Chỉ xem (View-only)**. Đây là lựa chọn an toàn nhất, triển khai nhanh, không lỗi concurrency, hoàn toàn đáp ứng nhu cầu gợi ý quà cho khách.
  2. **Phase 2 (v1.1)**: Bổ sung tùy chọn Claim nếu người tạo chủ động bật (*"Cho phép người xem đánh dấu món đã mua"*). Khi bật, người xem bấm claim chỉ cần nhập tên hiển thị; hệ thống che món đó thành *"Đã có người chọn"* để người khác không mua trùng, nhưng **giữ bí mật với người tạo danh sách** để bảo toàn sự kiện bất ngờ.

### 3.4 Xử lý các trường hợp Quà bị xóa, ẩn, hoặc danh sách rỗng (Empty/Deleted Handling)
1. **Quà gốc bị người dùng xóa hoặc ẩn (`is_archived = 1`)**:
   - Khi người dùng xóa 1 món quà trong `/gifts`, hệ thống tự động loại món đó khỏi các danh sách chia sẻ liên quan (Cascade unbind / filter out).
   - Khi người xem truy cập link, API chỉ trả về các item hợp lệ (`is_archived = 0` và chưa bị xóa).
2. **Toàn bộ quà trong danh sách bị xóa (Empty Share List)**:
   - Nếu tất cả món quà bị xóa, link vẫn hợp lệ nhưng hiển thị Empty State tinh tế:
     *"Danh sách hiện chưa có món quà nào hoặc đã được người tạo cập nhật. Hãy quay lại sau nhé!"*
   - Không bao giờ trả về lỗi 500 hoặc trang trắng.
3. **Link bị thu hồi (Revoked) hoặc bị hết hạn (Expired)**:
   - Nếu link đã bị chủ tài khoản bấm thu hồi (`is_revoked = 1`):
     - Hiển thị trang thông báo sang trọng: *"Liên kết chia sẻ này đã đóng bởi người tạo."*
   - Nếu link đã quá thời gian hết hạn (`expires_at < CURRENT_TIMESTAMP`):
     - Hiển thị trang thông báo: *"Liên kết chia sẻ này đã hết hạn truy cập."*
   - Cả hai trường hợp đều trả về HTTP Status `404 Not Found` hoặc `410 Gone`, tuyệt đối không lộ bất kỳ dữ liệu quà hay thông tin người tạo nào.

### 3.5 Theo dõi Click & Minh bạch Affiliate (Click Tracking & Security)
- Hệ thống kế thừa module theo dõi traffic catalog hiện có (`src/features/catalog/click.ts`):
  1. Khi người xem bấm vào link sản phẩm trên trang chia sẻ, request gửi tới endpoint redirect an toàn: `/api/share/click?token=[token]&item_id=[id]`.
  2. Server kiểm tra token hợp lệ, ghi nhận tổng số lượng click ẩn danh (không lưu IP, không lưu User-Agent cá nhân của guest).
  3. Chuyển hướng HTTP 302 tới link gốc với thuộc tính `rel="noopener noreferrer"`.
  4. Ngăn chặn mọi hành vi chèn scheme nguy hiểm như `javascript:`, `data:`, `file:`.

---

## 4. MÔ HÌNH DỮ LIỆU & KẾ THỪA HỆ THỐNG (DATA MODEL & MAPPINGS)

### 4.1 Bảng dữ liệu liên quan hiện có
- `dbo.UserGifts`: Quà của người dùng (`user_id`, `relative_id`, `gift_name`, `price`, `product_url`, `notes`, `status`, `is_archived`).
- `dbo.CatalogGifts`: Quà mẫu trong catalog chung (`id`, `title`, `affiliate_url`, `price`, `image_url`).
- `dbo.Relatives`: Hồ sơ người thân (`id`, `user_id`, `name`, `relationship_type`).
- `dbo.TenantPolicy`: RLS chính sách phân lập dữ liệu theo `SESSION_CONTEXT(N'user_id')`.

### 4.2 Thực thể Nghiệp vụ Đề xuất cho SA (Logical Entities)
*Lưu ý BA: BA không thiết kế physical SQL migration, dưới đây là mô hình thực thể nghiệp vụ (Logical Entity Model) bàn giao cho SA.*

1. **Thực thể `SharedWishlist` (Bản ghi danh sách chia sẻ)**:
   - `id`: Định danh duy nhất (UUID).
   - `user_id`: Chủ sở hữu danh sách (liên kết `dbo.[user].id`).
   - `share_token`: Chuỗi mã CSPRNG duy nhất không đoán được (128+ bit, UNIQUE, Indexed).
   - `relative_id`: Người thân được nhắm tới (Optional, Nullable nếu chia sẻ tổng hợp).
   - `title`: Tiêu đề hiển thị của danh sách (Varchar 100).
   - `message`: Lời nhắn người gửi (Nvarchar 300, Nullable).
   - `show_sender_name`: Boolean (0: Ẩn tên, 1: Hiện tên người gửi).
   - `sender_display_name`: Tên hiển thị người gửi (Nvarchar 50, Nullable).
   - `interaction_mode`: Enum (`VIEW_ONLY`, `RESERVE_ALLOWED` - Default `VIEW_ONLY`).
   - `is_revoked`: Boolean (Default 0).
   - `revoked_at`: Timestamp khi thu hồi.
   - `expires_at`: Timestamp khi link hết hạn (Nullable nếu vô thời hạn).
   - `view_count`: Số lượng lượt xem link ẩn danh.
   - `created_at`, `updated_at`: Timestamps.

2. **Thực thể `SharedWishlistItem` (Chi tiết các món quà trong danh sách chia sẻ)**:
   - `id`: Định danh duy nhất (UUID).
   - `shared_wishlist_id`: Khóa ngoại tới `SharedWishlist.id`.
   - `user_gift_id`: Khóa ngoại tới `UserGifts.id`.
   - `display_order`: Thứ tự hiển thị (Integer).
   - `custom_note`: Ghi chú công khai riêng cho người xem (Nvarchar 200, mặc định trống, KHÔNG lấy từ private note của `UserGifts`).
   - `is_claimed`: Boolean (Default 0 - dùng cho Phase 2 nếu có).
   - `claimed_name`: Tên người claim (Nullable).
   - `created_at`: Timestamp.

---

## 5. TIÊU CHÍ NGHIỆM THU (ACCEPTANCE CRITERIA - GIVEN/WHEN/THEN)

### Nhóm 1: Tạo & Cấu hình Danh sách Chia sẻ (Share Creation & Privacy)

#### AC-SGL-01: Tạo link chia sẻ thành công với các thiết lập mặc định
- **Given**: Người dùng đã đăng nhập vào Memoha, có 5 món quà thuộc người thân "Bé Bơ".
- **When**: Người dùng bấm nút "Chia sẻ danh sách", giữ nguyên các giá trị mặc định (Thời hạn 30 ngày, Chỉ xem, không tick "Hiển thị tên tôi") và bấm "Tạo liên kết".
- **Then**:
  - Hệ thống tạo thành công một `SharedWishlist` mới với token ngẫu nhiên 128-bit.
  - Hiển thị popup kèm đường link chia sẻ `https://.../share/w/[token]`.
  - Hiển thị nút "Sao chép liên kết" và thời hạn chính xác là 30 ngày kể từ ngày tạo.

#### AC-SGL-02: Lựa chọn chọn lọc món quà để chia sẻ
- **Given**: Người dùng có 5 món quà trong danh sách của người thân.
- **When**: Trong modal cấu hình, người dùng bỏ tick 2 món và chỉ giữ lại 3 món, sau đó bấm "Tạo liên kết".
- **Then**:
  - Hệ thống chỉ lưu 3 món quà được chọn vào `SharedWishlistItem`.
  - Khi mở link chia sẻ, giao diện khách chỉ hiển thị đúng 3 món này, 2 món không được tick tuyệt đối không xuất hiện.

#### AC-SGL-03: Bảo vệ tuyệt đối dữ liệu riêng tư (Zero Leakage Check)
- **Given**: Món quà A có trường `notes` nội bộ là *"Quà này mắc tiền quá, phải nhờ chồng góp tiền mua lén"*, và người thân có tag kiêng kỵ là `Dị ứng hải sản`, ngày sinh thật là `15/08/1990`.
- **When**: Link chia sẻ chứa món quà A được truy cập bởi khách hoặc kiểm tra payload JSON của API `/api/share/[token]`.
- **Then**:
  - Payload và giao diện tuyệt đối KHÔNG chứa chuỗi ghi chú nội bộ của món quà.
  - Tuyệt đối KHÔNG chứa thông tin ngày sinh thật, email chủ tài khoản, User ID, hay bất kỳ thẻ kiêng kỵ/tag riêng tư nào.
  - Phản hồi HTTP Header có `X-Robots-Tag: noindex, nofollow` và `Referrer-Policy: no-referrer`.

### Nhóm 2: Vòng đời Link & Kiểm soát Truy cập (Lifecycle & Access Control)

#### AC-SGL-04: Khách truy cập không cần tài khoản thành công
- **Given**: Một người dùng không đăng nhập (Guest) trên trình duyệt di động.
- **When**: Guest mở URL `https://memoha.vn/share/w/[valid_token]`.
- **Then**:
  - Trang hiển thị mượt mà, không chuyển hướng sang trang login (`/login`).
  - Hiển thị tiêu đề danh sách, các thẻ quà gồm hình ảnh, tên món quà, khoảng giá, và nút "Xem nơi bán".
  - Số lượt xem `view_count` của danh sách tăng lên 1.

#### AC-SGL-05: Thu hồi link chia sẻ lập tức (Revoke Link)
- **Given**: Một link chia sẻ đang hoạt động và đang được bạn bè truy cập.
- **When**: Chủ tài khoản vào phần quản lý link chia sẻ và bấm *"Thu hồi liên kết"* và xác nhận trên hộp thoại.
- **Then**:
  - Server cập nhật `is_revoked = 1` và `revoked_at = CURRENT_TIMESTAMP`.
  - Ngay lập tức, bất kỳ request nào gửi tới link đó đều trả về giao diện thông báo *"Liên kết chia sẻ này đã đóng bởi người tạo"* (HTTP Status 404/410).
  - Không còn bất kỳ dữ liệu quà nào được hiển thị.

#### AC-SGL-06: Tự động hết hạn link theo thời gian cấu hình (Expired Link)
- **Given**: Link chia sẻ được cấu hình thời hạn 7 ngày kể từ ngày tạo.
- **When**: Khách truy cập link vào ngày thứ 8 (`CURRENT_TIMESTAMP > expires_at`).
- **Then**:
  - Hệ thống chặn truy cập, trả về giao diện thông báo sang trọng: *"Liên kết chia sẻ này đã hết hạn truy cập."*
  - Không hiển thị danh sách quà.

#### AC-SGL-07: Chặn truy cập token không hợp lệ hoặc giả mạo (Brute-Force & IDOR Guard)
- **Given**: Kẻ xấu cố truy cập thử các chuỗi token không tồn tại hoặc truy cập liên tiếp hàng trăm token trong 1 phút.
- **When**: Request gửi tới `/share/w/invalid_token_123`.
- **Then**:
  - Server phản hồi chuẩn 404 Not Found trong thời gian cố định (ngăn timing attack).
  - Hệ thống rate-limiting ngăn chặn IP gửi quá 60 request/phút vào endpoint public token.

### Nhóm 3: Xử lý Dữ liệu Biên & Thay đổi Quà (Edge Cases & Fallbacks)

#### AC-SGL-08: Một món quà bị xóa hoặc archive trong kho của chủ sở hữu
- **Given**: Danh sách chia sẻ có 4 món quà: A, B, C, D.
- **When**: Chủ tài khoản bấm xóa món quà B khỏi kho quà của mình (`is_archived = 1` hoặc hard-delete).
- **Then**:
  - Khi người xem F5 lại link chia sẻ, danh sách chỉ còn hiển thị 3 món: A, C, D.
  - Giao diện hoạt động hoàn toàn bình thường, không gây lỗi Null reference hoặc gián đoạn.

#### AC-SGL-09: Toàn bộ món quà trong danh sách bị gỡ bỏ (Empty State)
- **Given**: Danh sách chia sẻ có 2 món quà, sau đó cả 2 món đều bị xóa hoặc bị gỡ khỏi danh sách.
- **When**: Khách mở link chia sẻ còn hiệu lực.
- **Then**:
  - Giao diện hiển thị thông báo rỗng tinh tế (Empty State): *"Danh sách này hiện chưa có món quà nào hoặc đã được người tạo cập nhật."*
  - Không bị crash giao diện, có nút quay về trang chủ hoặc nút khám phá Memoha.

### Nhóm 4: Minh bạch Affiliate & Chuyển hướng An toàn (Affiliate & Clicks)

#### AC-SGL-10: Hiển thị công bố tiếp thị liên kết minh bạch (Affiliate Disclosure)
- **Given**: Trong danh sách chia sẻ có chứa ít nhất 1 món quà có link sản phẩm affiliate từ catalog của Memoha.
- **When**: Khách truy cập trang danh sách chia sẻ.
- **Then**:
  - Phía dưới danh sách hiển thị rõ ràng khối công bố Affiliate Disclosure chuẩn mực.
  - Món quà có thẻ nhãn nhỏ *"Liên kết đối tác"* cạnh link sản phẩm.

#### AC-SGL-11: Chuyển hướng link an toàn và ghi nhận click ẩn danh
- **Given**: Khách nhấp vào nút "Xem nơi bán" của một món quà có URL hợp lệ `https://shopee.vn/product/...`.
- **When**: Trình duyệt thực hiện chuyển tiếp qua endpoint click.
- **Then**:
  - Hệ thống kiểm tra an toàn URL (chỉ nhận `http` và `https`, chặn `javascript:` và các scheme lạ).
  - Tăng bộ đếm click thống kê ẩn danh của catalog.
  - Mở liên kết trên tab mới với đối tượng `rel="noopener noreferrer"`.

---

## 6. MA TRẬN TRUY XUẤT YÊU CẦU (TRACEABILITY MATRIX)

| Mã AC | Yêu cầu Nghiệp vụ (Business Requirement) | Thực thể / API liên quan | Loại Kiểm thử |
| :--- | :--- | :--- | :--- |
| **AC-SGL-01** | Tạo token CSPRNG và cấu hình mặc định | `POST /api/share/wishlists` | Integration Test |
| **AC-SGL-02** | Chọn lọc món quà theo allowlist | `SharedWishlistItem` | Unit / API Test |
| **AC-SGL-03** | Không rò rỉ ghi chú riêng và PII nhạy cảm | Security Payload Verification | Security / Pen Test |
| **AC-SGL-04** | Người nhận không cần login xem mượt mà | `GET /share/w/[token]` | E2E Spec |
| **AC-SGL-05** | Thu hồi link tức thời | `POST /api/share/wishlists/[id]/revoke` | E2E Spec |
| **AC-SGL-06** | Tự động hết hạn link theo thời gian | Query `expires_at` check | Unit Test |
| **AC-SGL-07** | Rate limit & Chặn IDOR token lỗi | Rate Limiter Middleware | Security Test |
| **AC-SGL-08** | Quà gốc bị xóa tự động loại khỏi shared list | Query join `is_archived = 0` | Unit Test |
| **AC-SGL-09** | Xử lý Empty state khi hết quà | UI Empty State Component | E2E Spec |
| **AC-SGL-10** | Hiển thị công bố Affiliate Disclosure | Footer Disclosure Component | E2E Spec |
| **AC-SGL-11** | Chuyển hướng an toàn và ghi nhận click | `GET /api/share/click` | Unit / Integration Test |

---

## 7. KHOẢNG TRỐNG PHÁP LÝ & CHÍNH SÁCH (POLICY & TERMS GAPS)

Qua rà soát `docs/terms.vi.md` và `docs/privacy-policy.vi.md`, BA phát hiện các khoảng trống sau cần PO và bộ phận pháp lý bổ sung trước khi ra mắt chính thức:
1. **Điều khoản chia sẻ công khai qua liên kết (Public Sharing Clause)**:
   - Hiện tại `terms.vi.md` chỉ quy định *"Mỗi tài khoản có không gian riêng trong MVP"*.
   - **Khoảng trống**: Chưa có điều khoản nào quy định về trách nhiệm của người dùng khi chủ động tạo link công khai và chia sẻ cho bên thứ ba, cũng như giới hạn trách nhiệm của Memoha nếu người dùng tự gửi nhầm link cho người khác.
2. **Tuân thủ Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân trẻ em**:
   - Khi chia sẻ danh sách quà của con nhỏ hoặc người thân, dù đã che ngày sinh thật và họ tên, biệt danh của người thân vẫn có thể xem là thông tin liên quan đến cá nhân. Cần bổ sung cam kết người tạo link đã có sự đồng ý của người nhận quà (hoặc cha mẹ/người giám hộ nếu là trẻ em).
3. **Chính sách lưu trữ và xóa token khi xóa tài khoản (Data Retention & Account Purge)**:
   - Khi người dùng thực hiện `RequestAndDeleteAccount`: Toàn bộ các `SharedWishlist` và `SharedWishlistItem` liên quan bắt buộc phải bị thu hồi ngay lập tức và xóa sạch sẽ trong quy trình purge dữ liệu.

---

## 8. QUYẾT ĐỊNH MỞ DÀNH CHO PO & BÀN GIAO SA / UI-UX

1. **Quyết định PO 1 - Chế độ Claim (Giữ chỗ)**:
   - PO xác nhận giữ nguyên `VIEW_ONLY` cho MVP v1.0, hay cần thử nghiệm luồng Claim ẩn danh ngay trong sprint tiếp theo?
2. **Quyết định PO 2 - Thời gian hết hạn mặc định (Default Expiry)**:
   - Đề xuất BA: 30 ngày là chuẩn tối ưu cho các dịp sự kiện. PO có muốn thêm lựa chọn "Hết hạn vào ngày diễn ra sự kiện" không?
3. **Bàn giao cho UI/UX Designer**:
   - Thiết kế giao diện Sheet/Modal cấu hình chia sẻ trên web desktop & mobile.
   - Thiết kế layout `/share/w/[token]` cho Guest trên di động theo style Editorial Garden, tối giản, chăm chút typography và khoảng trống.
4. **Bàn giao cho Solution Architect (SA)**:
   - Thiết kế bảng SQL và RLS bypass policy an toàn cho Guest token lookup.
   - Middleware rate-limiting và CSPRNG token generator.
