# SPEC-MEMORY-BOOK: Đặc tả Nghiệp vụ Sổ Kỷ Niệm (Memory Book) - MVP Digital PDF Export & Vòng đời Mua Một Lần

- **Mã tài liệu:** `SPEC-MEMORY-BOOK`
- **Phiên bản:** v1.0
- **Ngày cập nhật:** 03/11/2026
- **Trạng thái:** READY FOR UX & SA REVIEW
- **Tác giả:** BA Agent (Memoha Core Team)
- **Ticket liên quan:** `NHA-30` (GROWTH-BA · Đặc tả chia sẻ danh sách quà và sổ kỷ niệm), `NHA-29` (GROWTH · Chia sẻ quà và Sổ kỷ niệm mua một lần)
- **Tài liệu liên quan:** `terms.vi.md`, `privacy-policy.vi.md`, `export.ts`, `SPEC-GIFT-LIFECYCLE.md`

---

## 1. TỔNG QUAN & NGUYÊN TẮC THIẾT KẾ NGHIỆP VỤ (BUSINESS RULES & GUARDRAILS)

### 1.1 Mục tiêu và Giá trị Nghiệp vụ
Tính năng **Sổ Kỷ Niệm (Memory Book)** là sản phẩm giá trị gia tăng (Value-add Product) mang tính cảm xúc cao của Memoha. Tính năng này cho phép người dùng tổng hợp, chọn lọc các khoảnh khắc, câu chuyện, ghi chú tương tác (`InteractionNotes`), hình ảnh kỷ niệm, sự kiện quan trọng và các món quà đã trao tặng cho một người thân cụ thể để biên tập thành một ấn phẩm số (Digital Memory Book) tuyệt đẹp theo phong cách **Warm Minimalist / Editorial**. 

Người dùng có thể xem trước toàn bộ nội dung miễn phí (với Watermark) và thanh toán **mua một lần (One-time Purchase)** để xuất file PDF chất lượng cao (300 DPI) lưu trữ trọn đời hoặc tự in ấn cá nhân.

### 1.2 Các Nguyên tắc Bất biến (Guardrails & Anti-Jobs)
1. **Mô hình Mua Một Lần – Tuyệt đối KHÔNG có Thuê bao (One-Time Purchase Only, Zero Subscription)**:
   - Dịch vụ cốt lõi của Memoha (quản lý quan hệ, sự kiện, ghi chú, nhắc nhở, gợi ý quà) **hoàn toàn miễn phí trọn đời**.
   - Sổ kỷ niệm là giao dịch thương mại số mua một lần theo từng cuốn sách được xuất bản.
   - Tuyệt đối **KHÔNG** áp dụng mô hình thuê bao (recurring subscription), không tự động gia hạn, không khóa tính năng miễn phí sau paywall.
2. **Không lặp lại chức năng Xuất dữ liệu kỹ thuật (Anti-Duplication of Technical Export)**:
   - Hệ thống đã có chức năng xuất dữ liệu kỹ thuật toàn bộ tài khoản dạng JSON/CSV tại `src/features/account/export.ts` phục vụ sao lưu cá nhân.
   - Memory Book **KHÔNG PHẢI** là bản dump dữ liệu, mà là một **ấn phẩm kỷ niệm được biên tập có định hướng nghệ thuật** (curated emotional artifact) với bìa sách, lời đề tựa, typography tinh tế, bố cục ảnh và niên biểu được người dùng tự tay chọn lọc.
3. **An toàn Thanh toán & Môi trường Stub/Mock (Zero Payment Credentials Liability)**:
   - Memoha **tuyệt đối không thu thập, không nhập và không lưu trữ thông tin thẻ tín dụng / CVV / tài khoản ngân hàng** của người dùng trên bất kỳ giao diện hay cơ sở dữ liệu nào (Zero PCI-DSS Scope).
   - Thanh toán được thực hiện hoàn toàn thông qua việc chuyển hướng đến cổng thanh toán đối tác hoặc hiển thị mã VietQR động có chữ ký số.
   - **Chính sách phát triển/Beta**:
     - Do cổng thanh toán trong nước (như payOS) không có môi trường sandbox tách biệt hoàn toàn với production (dễ gây rủi ro giao dịch tiền thật trong kiểm thử), và cổng quốc tế (như Stripe) chưa hỗ trợ merchant tại Việt Nam, nên trong giai đoạn phát triển và Beta, hệ thống **bắt buộc sử dụng Mock/Stub Payment Gateway**.
     - Tuyệt đối không tích hợp thanh toán thật khi chưa có tài khoản doanh nghiệp chính thức, giấy phép thương mại điện tử và phê duyệt bằng văn bản của PO.
4. **Phân kỳ Sách in vật lý (Physical Printed Book Deferral)**:
   - MVP Phase 1 **chỉ tập trung hoàn thiện Digital PDF Book Export**.
   - Phân hệ Sách in vật lý (in bìa cứng, giao hàng tận nơi) được hoãn lại sang Phase 2 sau khi ký kết thỏa thuận đối tác in ấn (Fulfillment Partner), kiểm toán kinh tế đơn vị (Unit Economics) và xử lý quy trình logistics hoàn hàng.

---

## 2. SO SÁNH PHÂN KỲ: DIGITAL PDF (PHASE 1 MVP) VS SÁCH IN VẬT LÝ (PHASE 2)

Để giải trình cho quyết định tập trung vào bản PDF số trong MVP, dưới đây là phân tích chi tiết về sự phụ thuộc vận hành và cơ cấu chi phí:

| Tiêu chí phân tích | Digital PDF Export (Phase 1 - MVP) | Sách in vật lý (Phase 2 - Phân kỳ sau) |
| :--- | :--- | :--- |
| **Bản chất sản phẩm** | File số PDF chất lượng cao (300 DPI, vector font, CMYK preview). | Cuốn sách vật lý hoàn chỉnh (Bìa cứng/mềm, giấy mỹ thuật, đóng gáy keo nhiệt). |
| **Phụ thuộc bên ngoài (External Dependencies)** | **Không phụ thuộc**. Tự động hóa 100% bằng worker server-side (Puppeteer / Chromium Headless / Typst / React-PDF). | **Rất cao**: Cần tích hợp xưởng in ấn theo yêu cầu (Print-on-demand - POD), đơn vị đóng gói và đơn vị chuyển phát nhanh. |
| **Thời gian giao hàng (Fulfillment SLA)** | **Tức thời (1 - 3 phút)** sau khi thanh toán thành công. | **3 - 7 ngày làm việc** (in ấn 1-2 ngày, vận chuyển 2-4 ngày). |
| **Cơ cấu chi phí (Cost Categories)** | - Chi phí hạ tầng CPU/Memory render PDF (~100 - 300đ / lần render).<br>- Lưu trữ S3 / Cloud Storage (~50đ / cuốn / tháng).<br>- Phí cổng thanh toán (1-2%). | - Giá in ấn theo trang (COGS: ~80.000đ - 180.000đ / cuốn).<br>- Chi phí bao bì, hộp đựng quà (~15.000đ).<br>- Phí vận chuyển liên tỉnh / nội thành (~25.000đ - 45.000đ).<br>- Phí quản lý đơn hàng & cổng thanh toán. |
| **Rủi ro vận hành (Operational Risks)** | - Render timeout hoặc lỗi font chữ tiếng Việt (xử lý tự động bằng retry/queue). | - In sai màu, lệch mép cắt (bleed margin), rách/hỏng trong vận chuyển.<br>- Giao hàng không thành công (Bom hàng, sai địa chỉ).<br>- Chi phí in lại và xử lý khiếu nại hoàn tiền. |
| **Biên lợi nhuận & Định giá** | **Siêu cao (> 95%)**. Giá bán dự kiến: 49.000đ - 99.000đ / bản PDF. | **Thấp - Trung bình (20 - 35%)**. Giá bán dự kiến: 250.000đ - 450.000đ / cuốn. |
| **Kết luận chiến lược** | **TRIỂN KHAI NGAY TRONG MVP** để xác thực nhu cầu và tạo dòng tiền ban đầu. | **HOÃN LẠI SANG PHASE 2** sau khi đạt ngưỡng sản lượng và có đối tác POD cam kết SLA. |

---

## 3. ĐẶC TẢ CHI TIẾT CHỨC NĂNG & LUỒNG NGHIỆP VỤ (FUNCTIONAL SPECIFICATIONS)

### 3.1 Nguồn Dữ liệu & Quy trình Tuyển chọn (Curation Flow)
1. **Điểm xuất phát (Entry Point)**:
   - Nút *"Tạo Sổ kỷ niệm"* tại chi tiết hồ sơ người thân `/relationships/[id]` hoặc tại menu chính `/memory-books`.
2. **Lựa chọn phạm vi & Người thân**:
   - Chọn người thân trung tâm của cuốn sách (ví dụ: "Mẹ", "Vợ yêu", "Con gái Bơ").
   - Chọn khoảng thời gian: *"Tất cả kỷ niệm"*, *"Năm vừa qua (2026)"*, hoặc *"Tùy chỉnh khoảng ngày"*.
3. **Danh sách nội dung được đưa vào biên tập**:
   - **Cột mốc & Sự kiện**: Các sự kiện đã hoàn thành (`SchedulesEvents` + `EventCompletions`), kỷ niệm ngày gặp, sinh nhật.
   - **Ghi chú kỷ niệm (`InteractionNotes`)**: Các khoảnh khắc ấm áp, lời chúc, tâm sự của người dùng.
   - **Hình ảnh đính kèm**: Toàn bộ ảnh kỷ niệm gắn liền với các ghi chú đó.
   - **Quà tặng đã trao (`UserGifts` có trạng thái `GIFTED`)**: Danh sách những món quà ý nghĩa đã gửi tặng kèm ngày tặng và phản hồi.
4. **Bộ lọc riêng tư & Kiểm soát người dùng (Privacy Curation)**:
   - Giao diện cung cấp danh sách checkbox cho từng câu chuyện/ghi chú.
   - Mặc định tick chọn các ghi chú có cảm xúc tích cực (`warmth` cao) hoặc có ảnh.
   - **Mặc định loại trừ (Unchecked)** các ghi chú có gắn tag `Nhạy cảm`, `Tài chính`, hoặc ghi chú không có tiêu đề rõ ràng.
   - Người dùng có toàn quyền bật/tắt từng mục cụ thể trước khi ấn phẩm được tạo.

### 3.2 Biên tập & Xem trước Trực quan (WYSIWYG Editorial Preview)
1. **Tùy biến Bìa & Thông điệp (Cover & Dedication)**:
   - **Mẫu bìa (Cover Templates)**: 4 phong cách nghệ thuật chuẩn Editorial:
     1. *Khu Vườn Kỷ Niệm (Warm Botanical)*: Tông màu be ấm, hoa lá thảo mộc tối giản.
     2. *Tối Giản Thanh Lịch (Editorial Minimalist)*: Typography chữ serif cổ điển, khoảng trắng tinh tế.
     3. *Hoài Niệm (Classic Nostalgia)*: Tông màu nâu ấm sepia, phong cách nhật ký xưa.
     4. *Hiện Đại Tươi Sáng (Modern Pastel)*: Tông màu pastel nhẹ nhàng, hiện đại.
   - **Tiêu đề sách (Book Title)**: Cho phép nhập tối đa 80 ký tự (Ví dụ: *"Năm Tháng Bên Mẹ"*, *"Hành Trình 5 Năm Của Chúng Mình"*).
   - **Lời đề tựa (Dedication Message)**: Textarea cho phép viết bức thư ngắn mở đầu cuốn sách (tối đa 500 ký tự).
2. **Trải nghiệm Xem trước (Interactive Book Preview)**:
   - Trình xem lật trang trực quan (Page-flip preview) mô phỏng chính xác kích thước chuẩn khổ A5 nằm ngang hoặc vuông (210x148mm hoặc 200x200mm).
   - Dàn trang tự động: Trang bìa -> Trang lời tựa -> Niên biểu các cột mốc -> Các chương câu chuyện kèm ảnh -> Trang kết ấm áp.
   - **Cơ chế Watermark Xem trước (Preview Watermark)**:
     - Trên toàn bộ các trang xem trước hiển thị dòng chữ Watermark mờ chéo góc 45 độ: *"Memoha Preview – Mua một lần để tải bản PDF chất lượng cao không watermark"*.
     - Watermark được render trực tiếp từ server nhằm chống chụp màn hình thay thế ấn phẩm gốc.

### 3.3 Vòng đời Đơn hàng & Thanh toán Một lần (Order & Payment Lifecycle)

```mermaid
stateDiagram-v2
    [*] --> DRAFT : Người dùng biên tập nội dung
    DRAFT --> PENDING_PAYMENT : Bấm "Mua bản PDF"
    PENDING_PAYMENT --> PAID : Webhook thanh toán thành công
    PENDING_PAYMENT --> CANCELLED : Hết hạn 15 phút / Người dùng hủy
    PAID --> GENERATING : Trigger background PDF render worker
    GENERATING --> COMPLETED : Render thành công, sinh Signed URL
    GENERATING --> FAILED : Lỗi render kỹ thuật quá 3 lần
    FAILED --> REFUND_PENDING : Kích hoạt hỗ trợ hoàn tiền
    REFUND_PENDING --> REFUNDED : Đã hoàn trả tiền cho khách
    COMPLETED --> [*]
```

1. **Khởi tạo Đơn hàng (Checkout Creation)**:
   - Khi người dùng hài lòng với bản preview và bấm *"Mua bản PDF (49.000 đ)"*:
   - Hệ thống khóa cấu hình biên tập (Snapshot snapshot_data) và tạo bản ghi `MemoryBookOrder` ở trạng thái `PENDING_PAYMENT`.
   - Sinh mã đơn hàng duy nhất: `MB-YYYYMMDD-XXXXX`.
   - Thời hạn thanh toán: 15 phút.
2. **Tích hợp Thanh toán (Payment Gateway Stub / Mock in Dev & Beta)**:
   - Màn hình thanh toán hiển thị:
     - Tên ấn phẩm, người nhận, số trang, giá thanh toán cố định.
     - Mã VietQR động (chứa nội dung chuyển khoản là mã đơn hàng) hoặc nút chuyển tiếp tới cổng thanh toán.
   - **Cơ chế Mock Provider**:
     - Trong môi trường phát triển / staging / beta, hệ thống cung cấp giao diện giả lập thanh toán (Mock Checkout Panel) với 3 nút:
       1. `[Giả lập] Thanh toán Thành công`: Gửi Webhook hợp lệ có chữ ký số giả lập tới `/api/webhooks/payment` với payload `status: "PAID"`.
       2. `[Giả lập] Hủy thanh toán`: Gửi webhook `status: "CANCELLED"`.
       3. `[Giả lập] Lỗi giao dịch`: Gửi webhook `status: "FAILED"`.
     - Tuyệt đối không gọi tới API live của ngân hàng hay cổng thanh toán khi chưa có tài khoản merchant chính thức.
3. **Quy trình Xử lý Webhook (Webhook Ingestion & Idempotency)**:
   - Webhook endpoint `/api/webhooks/payment` kiểm tra chữ ký HMAC-SHA256 của payload.
   - Đảm bảo tính Idempotent (không xử lý trùng nếu cổng thanh toán gửi lại webhook nhiều lần).
   - Chuyển trạng thái đơn hàng sang `PAID` và kích hoạt ngay tiến trình Background Worker render PDF.
4. **Xử lý Hết hạn & Thất bại (Timeout & Failure Handling)**:
   - Nếu sau 15 phút không nhận được thanh toán thành công, cronjob / scheduled task tự động chuyển đơn hàng sang `CANCELLED`.
   - Nếu Worker render PDF bị lỗi kỹ thuật (thiếu font, timeout bộ nhớ):
     - Hệ thống tự động thử lại tối đa 3 lần (Exponential backoff: 30s, 2m, 5m).
     - Nếu sau 3 lần vẫn thất bại: Chuyển trạng thái sang `FAILED`, tự động tạo yêu cầu `REFUND_PENDING` và gửi thông báo lỗi trung thực tới người dùng kèm hướng dẫn hỗ trợ.

### 3.4 Quản lý Bản xuất PDF & Quyền riêng tư (PDF Delivery & Data Retention)
1. **Thông số kỹ thuật của File PDF xuất bản (PDF Specs)**:
   - Chuẩn in ấn High-Resolution: 300 DPI, hình ảnh được nén lossless không vỡ hạt.
   - Kích thước chuẩn: Khổ A5 ngang (210 x 148 mm) có chừa lề cắt xén (bleed 3mm) nếu người dùng muốn mang ra tiệm in cá nhân.
   - Nhúng font toàn diện (Full Font Embedding): Phông chữ tiếng Việt chuẩn đẹp, không bị lỗi hiển thị trên bất kỳ thiết bị nào.
   - Xóa bỏ 100% Watermark của bản xem trước.
2. **Cung cấp File tải an toàn (Secure Delivery via Signed URL)**:
   - Sau khi render xong, file PDF được lưu trữ trong kho lưu trữ riêng tư (Private Object Storage / S3).
   - Đường link tải được sinh dưới dạng **Signed URL có thời hạn hiệu lực 7 ngày**.
   - Người dùng có thể vào lại mục *"Sổ kỷ niệm của tôi"* bất kỳ lúc nào trong vòng 30 ngày để yêu cầu sinh lại link tải mới mà không phải trả thêm phí.
3. **Tuân thủ Quyền riêng tư & Xóa tài khoản (Account Deletion Compliance)**:
   - Khi người dùng gửi yêu cầu xóa tài khoản (`RequestAndDeleteAccount`):
     - Toàn bộ các file PDF đã xuất và dữ liệu cấu hình Memory Book của người dùng đó phải được xóa vĩnh viễn (hard purge) khỏi kho lưu trữ trong chu kỳ dọn dẹp dữ liệu.
     - Bản ghi đơn hàng kế toán (`MemoryBookOrder`) được ẩn danh hóa (xóa PII, chỉ giữ mã đơn hàng và số tiền phục vụ nghĩa vụ quyết toán thuế theo luật định).

---

## 4. MÔ HÌNH DỮ LIỆU & ÁNH XẠ THỰC THỂ (DATA MODEL & MAPPINGS)

### 4.1 Bảng dữ liệu hiện có trong Memoha
- `dbo.Relatives`: Hồ sơ người thân (`id`, `name`, `relationship_type`).
- `dbo.InteractionNotes`: Nhật ký tương tác & ghi chú cảm xúc (`id`, `relative_id`, `content`, `created_at`).
- `dbo.SchedulesEvents`: Sự kiện đã lên lịch (`id`, `title`, `event_date`).
- `dbo.EventCompletions`: Sự kiện đã hoàn thành (`event_id`, `completed_at`).
- `dbo.UserGifts`: Quà tặng (`id`, `gift_name`, `status = 'GIFTED'`, `given_at`).

### 4.2 Thực thể Nghiệp vụ Đề xuất cho SA (Logical Entities)
*Lưu ý: Dưới đây là mô hình thực thể nghiệp vụ (Logical Domain Model), SA sẽ hiện thực hóa thành SQL Schema phù hợp với kiến trúc CSDL hiện tại.*

1. **Thực thể `MemoryBook` (Dự án Sổ kỷ niệm)**:
   - `id`: Định danh duy nhất (UUID).
   - `user_id`: Chủ tài khoản sở hữu (FK -> `dbo.[user].id`).
   - `relative_id`: Người thân được chọn làm chủ đề (FK -> `dbo.Relatives.id`).
   - `title`: Tiêu đề cuốn sách (Nvarchar 100).
   - `cover_template`: Tên template bìa (`BOTANICAL`, `MINIMALIST`, `NOSTALGIA`, `PASTEL`).
   - `dedication_message`: Lời tựa (Nvarchar 500, Nullable).
   - `status`: Enum (`DRAFT`, `PURCHASED`, `ARCHIVED`).
   - `page_count`: Số trang dự kiến (Integer).
   - `snapshot_data`: JSON payload lưu toàn bộ nội dung đã chọn và thứ tự dàn trang tại thời điểm chốt mua.
   - `created_at`, `updated_at`: Timestamps.

2. **Thực thể `MemoryBookOrder` (Đơn hàng mua một lần)**:
   - `id`: Định danh duy nhất (UUID).
   - `order_code`: Mã đơn hàng đối ngoại (`MB-YYYYMMDD-XXXXX`, UNIQUE).
   - `user_id`: Người mua (FK -> `dbo.[user].id`).
   - `memory_book_id`: Sổ kỷ niệm được mua (FK -> `MemoryBook.id`).
   - `amount`: Số tiền thanh toán (Decimal/Integer VND, ví dụ 49000).
   - `currency`: Đơn vị tiền tệ (Default `'VND'`).
   - `payment_method`: Phương thức thanh toán (`VIETQR`, `MOCK_STUB`, `GATEWAY`).
   - `payment_status`: Enum (`PENDING_PAYMENT`, `PAID`, `CANCELLED`, `REFUND_PENDING`, `REFUNDED`).
   - `pdf_status`: Enum (`NOT_STARTED`, `GENERATING`, `COMPLETED`, `FAILED`).
   - `pdf_storage_key`: Khóa đường dẫn file PDF trên S3/Storage (Nullable).
   - `pdf_file_size`: Dung lượng file (Bytes).
   - `retry_count`: Số lần thử render lại (Integer, Default 0).
   - `expires_at`: Thời hạn hết hạn thanh toán đơn hàng (Timestamp).
   - `paid_at`: Thời điểm thanh toán thành công.
   - `created_at`, `updated_at`: Timestamps.

---

## 5. TIÊU CHÍ NGHIỆM THU (ACCEPTANCE CRITERIA - GIVEN/WHEN/THEN)

### Nhóm 1: Tuyển chọn & Biên tập Nội dung (Curation & Preview)

#### AC-MB-01: Tuyển chọn nguồn dữ liệu kỷ niệm cho người thân
- **Given**: Người dùng đã đăng nhập, người thân "Mẹ" có 8 ghi chú tương tác (`InteractionNotes`), 3 sự kiện đã hoàn thành và 2 món quà đã tặng (`GIFTED`).
- **When**: Người dùng chọn tạo Sổ kỷ niệm cho "Mẹ" với phạm vi "Tất cả kỷ niệm".
- **Then**:
  - Hệ thống tự động nạp danh sách 8 ghi chú, 3 sự kiện và 2 món quà vào danh sách chọn lọc.
  - Các mục có gắn cờ nhạy cảm được tự động bỏ chọn (unchecked).
  - Cho phép người dùng tick/bỏ tick từng mục tùy ý.

#### AC-MB-02: Xem trước với Watermark và thay đổi mẫu bìa
- **Given**: Người dùng đã hoàn thành việc tick chọn các mẩu kỷ niệm.
- **When**: Người dùng chuyển sang bước "Xem trước" (Preview) và chọn template bìa *"Khu Vườn Kỷ Niệm"*, nhập lời đề tựa: *"Gửi Mẹ yêu dấu"*.
- **Then**:
  - Giao diện hiển thị trình xem lật trang với đầy đủ trang bìa, trang tựa và các câu chuyện theo thứ tự niên biểu.
  - Toàn bộ các trang xem trước đều hiển thị Watermark mờ chống sao chép *"Memoha Preview"*.
  - Người dùng có thể xem lại toàn bộ nội dung mà không bị giới hạn số lần.

### Nhóm 2: Khởi tạo Đơn hàng & Thanh toán Một lần (Order & Payment)

#### AC-MB-03: Khởi tạo đơn hàng mua một lần thành công (No Subscription)
- **Given**: Người dùng đang xem trước cuốn sổ kỷ niệm 16 trang.
- **When**: Người dùng bấm nút "Mua bản PDF (49.000 đ)".
- **Then**:
  - Hệ thống tạo một đơn hàng `MemoryBookOrder` với trạng thái `PENDING_PAYMENT`, số tiền đúng 49.000 VND.
  - Sinh mã đơn hàng dạng `MB-20261103-XXXXX`.
  - Hiển thị màn hình thanh toán với mã VietQR động và thời gian đếm ngược 15 phút.
  - Tuyệt đối KHÔNG có bất kỳ trường nào yêu cầu nhập số thẻ tín dụng hoặc đăng ký gói định kỳ.

#### AC-MB-04: Xử lý thanh toán thành công qua Webhook giả lập / Stub
- **Given**: Đơn hàng đang ở trạng thái `PENDING_PAYMENT`.
- **When**: Hệ thống nhận Webhook thanh toán thành công (hoặc kích hoạt Mock success trong môi trường dev/beta) kèm mã đơn hàng hợp lệ.
- **Then**:
  - Đơn hàng chuyển trạng thái sang `PAID` và ghi nhận `paid_at = CURRENT_TIMESTAMP`.
  - Trạng thái `pdf_status` chuyển sang `GENERATING` và đưa tác vụ vào hàng đợi render.
  - Giao diện người dùng tự động chuyển sang màn hình chờ render kèm thanh tiến trình thân thiện.

#### AC-MB-05: Hết hạn đơn hàng chờ thanh toán sau 15 phút
- **Given**: Đơn hàng ở trạng thái `PENDING_PAYMENT` được tạo lúc 10:00:00.
- **When**: Đến 10:15:01 mà chưa có tín hiệu thanh toán thành công.
- **Then**:
  - Hệ thống tự động cập nhật trạng thái đơn hàng thành `CANCELLED`.
  - Nếu người dùng truy cập lại link thanh toán, hệ thống hiển thị thông báo *"Đơn hàng đã hết hạn thanh toán, vui lòng khởi tạo lại"*.

### Nhóm 3: Xuất File PDF & Phân phối An toàn (PDF Generation & Delivery)

#### AC-MB-06: Xuất bản PDF chất lượng cao không Watermark sau khi thanh toán
- **Given**: Đơn hàng đã ở trạng thái `PAID` và worker hoàn tất việc dàn trang.
- **When**: File PDF được tạo thành công trên hệ thống.
- **Then**:
  - File PDF đạt chuẩn 300 DPI, hiển thị tiếng Việt trọn vẹn, đúng phông chữ và hình ảnh rõ nét.
  - Toàn bộ Watermark xem trước bị loại bỏ 100%.
  - Trạng thái đơn hàng chuyển sang `COMPLETED`.
  - Người dùng nhận được nút *"Tải Sổ Kỷ Niệm (PDF)"*.

#### AC-MB-07: Xử lý sự cố lỗi kỹ thuật render PDF và cơ chế hoàn tiền
- **Given**: Worker render PDF gặp sự cố crash hoặc thiếu tài nguyên máy chủ.
- **When**: Tác vụ render thất bại liên tiếp 3 lần (`retry_count >= 3`).
- **Then**:
  - Trạng thái `pdf_status` chuyển sang `FAILED` và `payment_status` chuyển sang `REFUND_PENDING`.
  - Giao diện hiển thị thông báo trung thực: *"Rất tiếc, đã xảy ra lỗi trong quá trình xuất bản PDF của bạn. Đội ngũ kỹ thuật đã được thông báo và chúng tôi sẽ hỗ trợ hoàn tiền hoặc xuất lại sách cho bạn."*
  - Gửi cảnh báo lỗi nội bộ cho Admin.

#### AC-MB-08: Tải file an toàn qua Signed URL và kiểm soát thời hạn
- **Given**: Đơn hàng đã `COMPLETED` và file PDF đã sẵn sàng.
- **When**: Người dùng bấm nút "Tải về".
- **Then**:
  - Trình duyệt tải file thông qua một Signed URL có thời hạn hiệu lực 7 ngày.
  - Người dùng khác không thể truy cập trực tiếp vào bucket nếu không có chữ ký hợp lệ.
  - Trong vòng 30 ngày kể từ ngày mua, người dùng vào lại danh sách sách đã mua vẫn có thể yêu cầu sinh link tải mới.

### Nhóm 4: Bảo vệ Dữ liệu & Tuân thủ Vòng đời (Privacy & Lifecycle)

#### AC-MB-09: Xóa dữ liệu Memory Book khi tài khoản bị xóa
- **Given**: Người dùng đã mua 2 cuốn Memory Book và tải về máy.
- **When**: Người dùng thực hiện quy trình xóa tài khoản `RequestAndDeleteAccount` và worker dọn dẹp chạy.
- **Then**:
  - Toàn bộ file PDF lưu trên cloud storage bị xóa vĩnh viễn.
  - Toàn bộ dữ liệu chi tiết snapshot của cuốn sách bị xóa.
  - Dữ liệu đơn hàng được ẩn danh hóa (xóa thông tin cá nhân) để tuân thủ lưu trữ chứng từ kế toán.

#### AC-MB-10: Tuyệt đối không thu thập credentials thanh toán (Zero Credentials)
- **Given**: Người dùng thực hiện quy trình mua sách từ đầu đến cuối.
- **When**: Kiểm tra toàn bộ mã nguồn frontend, form HTML và network requests.
- **Then**:
  - Không có bất kỳ thẻ `<input>` nào thu thập số thẻ tín dụng (PAN), ngày hết hạn (EXP) hay mã bí mật (CVV).
  - Không có dữ liệu nhạy cảm của thẻ được gửi qua API server Memoha.

---

## 6. MA TRẬN TRUY XUẤT YÊU CẦU (TRACEABILITY MATRIX)

| Mã AC | Yêu cầu Nghiệp vụ (Business Requirement) | Thực thể / Module liên quan | Loại Kiểm thử |
| :--- | :--- | :--- | :--- |
| **AC-MB-01** | Tuyển chọn dữ liệu kỷ niệm & loại trừ nhạy cảm | `InteractionNotes`, `Relatives` | Unit / Query Test |
| **AC-MB-02** | Xem trước lật trang kèm Watermark bảo vệ | Preview Component, Watermark Filter | E2E Spec |
| **AC-MB-03** | Tạo đơn hàng mua một lần (Không subscription) | `MemoryBookOrder` API | Integration Test |
| **AC-MB-04** | Nhận Webhook thanh toán thành công (Mock/Live) | `/api/webhooks/payment` | API / Webhook Test |
| **AC-MB-05** | Tự động hủy đơn quá hạn 15 phút | Order Expiry Cron / Scheduled Task | Unit / Integration Test |
| **AC-MB-06** | Render PDF 300 DPI không Watermark | PDF Render Worker / Typst / Puppeteer | Integration Test |
| **AC-MB-07** | Thử lại 3 lần & chuyển cờ `REFUND_PENDING` | Worker Failure Handler | Unit Test |
| **AC-MB-08** | Cung cấp link tải Signed URL 7 ngày | Storage Signed URL Service | Integration Test |
| **AC-MB-09** | Xóa sạch file PDF khi xóa tài khoản | `RequestAndDeleteAccount` Purge | DB & Storage Test |
| **AC-MB-10** | Không lưu trữ thẻ ngân hàng (Zero PCI-DSS) | Security Audit / Form Inspection | Security Test |

---

## 7. KHOẢNG TRỐNG PHÁP LÝ & ĐIỀU KHOẢN DỊCH VỤ (TERMS & POLICY GAPS)

Rà soát `docs/terms.vi.md` và `docs/privacy-policy.vi.md` cho thấy sản phẩm số có thu phí Memory Book yêu cầu bổ sung các điều khoản sau trước khi thương mại hóa:
1. **Chính sách Bán hàng Sản phẩm Số (Digital Goods Sales Policy)**:
   - Cần bổ sung điều khoản về tính chất hàng hóa số: File PDF là nội dung kỹ thuật số được cung cấp ngay sau khi thanh toán.
   - **Quy định hoàn tiền**: Do đặc thù file PDF có thể sao chép sau khi tải, người dùng đồng ý rằng **không áp dụng quyền hủy/trả hàng sau khi file PDF đã được tải về thành công**, trừ trường hợp lỗi kỹ thuật từ hệ thống (hư hỏng file, không mở được) mà đội ngũ hỗ trợ không thể khắc phục trong 48 giờ.
2. **Bản quyền Nội dung & Hình ảnh do Người dùng Tải lên**:
   - Người dùng cam kết sở hữu hoặc có quyền sử dụng hợp pháp đối với toàn bộ hình ảnh và câu chuyện được đưa vào Sổ kỷ niệm; Memoha không chịu trách nhiệm về tranh chấp bản quyền hình ảnh giữa người dùng và bên thứ ba.
3. **Quyền riêng tư Hình ảnh Người thân**:
   - Điều khoản cần ghi rõ việc đưa hình ảnh người thân, đặc biệt là trẻ em, vào ấn phẩm in ấn là quyết định và trách nhiệm của chủ tài khoản.

---

## 8. QUYẾT ĐỊNH MỞ DÀNH CHO PO & BÀN GIAO SA / UI-UX

1. **Quyết định PO 1 - Chiến lược Định giá (Pricing Decision)**:
   - PO cần chốt mức giá bán chính thức cho bản PDF:
     - *Phương án A*: Giá cố định theo cuốn (Ví dụ: 49.000 đ hoặc 69.000 đ / cuốn không phân biệt số trang).
     - *Phương án B*: Giá theo bậc số trang (Ví dụ: 49.000 đ cho sách dưới 20 trang, 79.000 đ cho sách 21-40 trang).
   - Khuyến nghị BA: Áp dụng **Phương án A (Giá cố định 49.000 đ/cuốn)** cho MVP để giảm rào cản thanh toán và đơn giản hóa UX.
2. **Quyết định PO 2 - Nhà cung cấp Cổng Thanh toán Production**:
   - PO quyết định ký hợp đồng với đơn vị nào cho thị trường Việt Nam (payOS, MoMo, VNPay, hoặc ZaloPay) sau khi kết thúc giai đoạn dùng Mock/Stub?
3. **Bàn giao cho UI/UX Designer**:
   - Thiết kế 4 bộ Cover Templates & Typography Guidelines theo phong cách Editorial.
   - Thiết kế luồng Preview lật trang trên Mobile và Desktop có hiển thị Watermark thẩm mỹ.
   - Thiết kế màn hình Thanh toán VietQR & Màn hình chờ render PDF.
4. **Bàn giao cho Solution Architect (SA)**:
   - Lựa chọn công nghệ PDF Render Engine phía Server (React-PDF, Typst, hoặc Puppeteer headless).
   - Thiết kế Schema `MemoryBook` & `MemoryBookOrder`, quy trình Webhook Idempotency và cơ chế lưu trữ Private S3 Signed URL.
