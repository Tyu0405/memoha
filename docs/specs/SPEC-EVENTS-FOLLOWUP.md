# TÀI LIỆU ĐẶC TẢ YÊU CẦU NGHIỆP VỤ (BUSINESS REQUIREMENTS SPECIFICATION)

## TÍNH NĂNG: TỐI ƯU GIAO DIỆN SỰ KIỆN, QUẢN LÝ LOẠI DỊP BAN ĐẦU & SỬA LUỒNG TẠO MỚI (EVENTS UX POLISH, USER-LEVEL SEED OCCASION TYPES & CREATION FLOW FIX)
- **Mã tài liệu**: `SPEC-EVENTS-FOLLOWUP.md`
- **Ticket nguồn**: `EVT-07` / `EVT-07-BA` (`tasks/TASK-EVENTS-FOLLOWUP.md`)
- **Phiên bản**: v1.0
- **Ngày phát hành**: 02/11/2026
- **Tác giả**: BA Agent (@agent-ba)
- **Đối tượng bàn giao**: UI/UX Designer (@agent-designer), Solution Architect (@agent-sa), Developer (@agent-developer), QA Tester (@agent-tester)
- **Tài liệu & Căn cứ tham chiếu**:
  1. Yêu cầu chỉ đạo trực tiếp từ Chủ dự án (PO) ngày 02/11/2026 và 3 ảnh thực tế tại `C:\Users\Admin\OpenBot\Shared\Transfers\da527db5-5de4-4f24-a045-c4b5ebe0025a\` (`image.png`, `image-2.png`, `image-3.png`)
  2. Báo cáo nghiệm thu EVT-05: 39/39 tests PASS, 35/35 ACs PASS (`docs/specs/SPEC-EVENTS-GIFTS.md`)
  3. Báo cáo nghiệm thu EVT-06: 30/30 ACs PASS (`docs/specs/SPEC-EVENTS-UX-TYPES.md`)
  4. Hiện trạng mã nguồn trang Sự kiện: `src/app/(app)/events/page.tsx` và `src/app/(app)/events/new/new-event-form.tsx`
  5. Hiện trạng quản lý loại dịp lễ: `src/features/events/event-types.ts`, `src/app/api/event-types/`
  6. Migration database hiện hữu: `V004__events.sql`, `V012__event_gift_links.sql`, `V013__events_ux_types_settings.sql`

---

## 1. TỔNG QUAN & CÁC QUYẾT ĐỊNH CỦA CHỦ DỰ ÁN (PO DECISIONS)

### 1.1 Bối cảnh & Các quyết định mới từ Chủ dự án (PO)
Trong quá trình trải nghiệm thực tế phiên bản EVT-06 trên giao diện web, Chủ dự án (PO) đã gửi 3 ảnh chụp màn hình (`image.png`, `image-2.png`, `image-3.png`) và chỉ đạo điều chỉnh 5 nội dung trọng yếu:

1. **PO-DECISION-EVT07-01 (Đảo quyết định 5 loại dịp mặc định - Cho phép User sửa/xóa)**:
   - **Thay đổi so với EVT-06**: Trước đây 5 loại dịp (`Sinh nhật`, `Kỷ niệm`, `Cuộc hẹn`, `Ngày lễ`, `Khác`) được định nghĩa là "Hệ thống cố định" (immutable). PO quyết định 5 loại này **chỉ là gợi ý ban đầu (starter/seed templates)** cho từng tài khoản người dùng.
   - **Quyền hạn người dùng**: Người dùng có toàn quyền đổi tên hoặc xóa bất kỳ loại nào trong 5 loại ban đầu này tương tự như các loại dịp tự tạo, phục vụ cá nhân hóa tối đa.
   - **Nguyên tắc an toàn**: Đảm bảo **Tenant Isolation** (thao tác của User A không làm thay đổi hay mất dữ liệu của User B) và **không làm mất/sai lệch phân loại sự kiện** của người dùng.

2. **PO-DECISION-EVT07-02 (Quy tắc Chặn xóa loại dịp đang có sự kiện - Không tự động Remap)**:
   - Tiếp tục duy trì nguyên tắc an toàn dữ liệu: **Tuyệt đối chặn xóa** nếu loại dịp đó (kể cả 5 loại ban đầu lẫn loại tự tạo) đang có ít nhất 1 sự kiện của người dùng sử dụng (`usedEventsCount > 0`).
   - Hệ thống hiển thị thông báo chặn rõ ràng, yêu cầu người dùng chuyển hoặc sửa các sự kiện liên quan sang loại dịp khác trước khi thực hiện xóa.
   - Không tự động chuyển (auto-remap) sang loại khác để tránh làm xáo trộn ý định phân loại ban đầu của người dùng.

3. **PO-DECISION-EVT07-03 (Bộ lọc thời gian mặc định là "Trong tháng này" & Xử lý Empty State)**:
   - Khi người dùng truy cập màn hình `/events`, bộ lọc thời gian mặc định phải là **"Trong tháng này"** (`MONTH`) thay vì "Tất cả thời gian" (`ALL`).
   - Nếu trong tháng hiện tại không có sự kiện nào diễn ra: Hiển thị giao diện Empty State chuyên biệt, thông báo rõ ràng "Không có sự kiện nào trong tháng này", đồng thời cung cấp gợi ý chuyển bộ lọc sang "Tất cả thời gian" hoặc nút "+ Thêm sự kiện".

4. **PO-DECISION-EVT07-04 (Thu nhỏ nút "Loại dịp lễ" & Tinh chỉnh Typography màn `/events`)**:
   - Nút "Loại dịp lễ" hiện tại kích thước quá lớn, chiếm dụng thị giác; cần thu nhỏ lại (compact size), tinh tế, hài hòa với thanh công cụ lọc và nút chính "+ Thêm sự kiện".
   - Cải thiện Typography toàn trang `/events`: font chữ, kích thước, độ đậm, khoảng cách dòng (line-height) và độ tương phản màu sắc đảm bảo dễ đọc, trang nhã theo phong cách Warm Minimalist của Memoha.

5. **PO-DECISION-EVT07-05 (Chuyển đổi Tag Người liên quan sang Searchable Multi-select Dropdown)**:
   - Thay thế hoàn toàn dàn nút pill trải dài hiện tại bằng **Searchable Multi-select Dropdown**:
     - Cho phép tìm kiếm người thân theo tên đầy đủ (`fullName`) và biệt danh (`nickname`).
     - Hỗ trợ tìm kiếm tiếng Việt không dấu (accent-insensitive) và không phân biệt chữ hoa/thường (case-insensitive).
     - Cho phép chọn nhiều người thân (Multi-select), hiển thị danh sách người đã chọn dạng thẻ tag chip có nút xóa (x).
     - Duy trì cảnh báo Điều kiêng kỵ (Taboo warnings) khi người thân được chọn có gắn tag kiêng kỵ.
     - Hỗ trợ thao tác bàn phím chuẩn A11y và responsive tốt trên mobile (375px).

6. **PO-DECISION-EVT07-06 (Khắc phục lỗi luồng tạo mới sự kiện & Phản hồi trạng thái Lưu)**:
   - Form tạo sự kiện (cả trên Drawer và trang trực tiếp `/events/new`) phải lưu thành công vào cơ sở dữ liệu (`SchedulesEvents`, `EventParticipants`, đồng bộ `ReminderDeliveries`).
   - Khi lưu thành công: Đóng Drawer/chuyển hướng về `/events`, danh sách sự kiện lập tức cập nhật sự kiện mới (re-fetch/update state, không yêu cầu người dùng F5), hiển thị Toast thông báo thành công.
   - Khi lưu thất bại: Giữ nguyên toàn bộ dữ liệu người dùng đã nhập, hiển thị thông báo lỗi rõ ràng, nút submit trở lại trạng thái sẵn sàng để người dùng thử lại.

---

## 2. PHÂN TÍCH HIỆN TRẠNG & BẰNG CHỨNG (CURRENT STATE & GAPS)

| Hạng mục | Hiện trạng (EVT-06) | Điểm hạn chế / Yêu cầu mới từ PO (EVT-07) | Bằng chứng / Tham chiếu |
|---|---|---|---|
| **Bộ lọc thời gian mặc định** | Mặc định là `ALL` ("Tất cả thời gian") | Mặc định phải là `MONTH` ("Trong tháng này"). Cần empty state riêng khi tháng này không có sự kiện. | `image.png`, `src/app/(app)/events/page.tsx:32` |
| **Nút "Loại dịp lễ"** | Nút viền trắng bo tròn kích thước lớn ngang ngửa nút chính `+ Thêm sự kiện`. | Cần thu nhỏ kích thước (compact), giảm độ nổi bật so với nút CTA chính. | `image.png`, `events/page.tsx` |
| **Typography trang `/events`** | Font chữ tiêu đề và nội dung thẻ có chỗ khó đọc, phân cấp thị giác chưa thật sự sắc nét. | Cải thiện font chữ, line-height, độ tương phản giúp đọc lướt nhanh và thẩm mỹ cao. | `image.png`, phản ánh của PO |
| **5 Loại dịp ban đầu** | Bị khóa cứng là "Hệ thống cố định", không có nút sửa hay xóa. | 5 loại ban đầu chỉ là gợi ý; người dùng có thể sửa tên hoặc xóa (nếu không có sự kiện dùng). | `image-2.png`, `event-types.ts`, `events/page.tsx:280` |
| **Form chọn người liên quan** | Dàn hàng ngang các button pill `Ba (Gia đình) +`, `Mẹ (Gia đình) +`... | Khi có nhiều người (>10), giao diện bị kéo dài, vỡ layout. Cần dropdown tìm kiếm chọn nhiều. | `image-3.png`, `new-event-form.tsx:180` |
| **Luồng lưu sự kiện mới** | Người dùng phản ánh không thêm được sự kiện; Drawer đóng bằng `router.back()` không làm reload danh sách `/events`. | Lỗi lưu sự kiện; cần đảm bảo dữ liệu ghi vào DB, giao diện cập nhật ngay, có Toast/Error feedback. | Phản ánh PO, `new-event-form.tsx:88` |

---

## 3. ĐẶC TẢ CHI TIẾT NGHIỆP VỤ & DANH SÁCH USER STORIES

### US-01: Cải thiện Typography, Nút "Loại dịp lễ" và Bộ lọc Mặc định "Trong tháng này"
*Là một người dùng Memoha,*  
*Tôi muốn trang Sự kiện có giao diện đẹp, chữ dễ đọc, nút công cụ gọn gàng và ưu tiên hiển thị các sự kiện diễn ra trong tháng hiện tại,*  
*Để tôi có thể nắm bắt ngay những ngày đặc biệt sắp tới mà không bị rối mắt bởi quá nhiều thông tin.*

#### Scenario AC-01.1: Cải thiện Typography & độ tương phản trên trang `/events`
- **Given** người dùng truy cập trang `/events`
- **When** trang sự kiện tải hoàn tất
- **Then** các thành phần văn bản (tiêu đề trang, nhãn lọc, tên sự kiện, ngày diễn ra, mốc nhắc lịch) được áp dụng bộ kiểu chữ rõ ràng, phân cấp thị giác mạch lạc, line-height chuẩn mực và màu sắc có độ tương phản tối thiểu 4.5:1 (WCAG AA).

#### Scenario AC-01.2: Thu nhỏ kích thước nút "Loại dịp lễ"
- **Given** người dùng đang ở phần tiêu đề trang `/events`
- **When** quan sát khu vực tác vụ phía trên bên phải
- **Then** nút "Loại dịp lễ" có kích thước nhỏ gọn (compact: padding vừa phải, font-size nhỏ hơn hoặc bằng 0.875rem, icon `Tag` thanh mảnh)
- **And** không lấn át nút hành động chính "+ Thêm sự kiện".

#### Scenario AC-01.3: Bộ lọc thời gian mặc định là "Trong tháng này"
- **Given** người dùng truy cập vào `/events` lần đầu trong phiên làm việc
- **When** dữ liệu sự kiện được tải xong
- **Then** ô chọn bộ lọc thời gian hiển thị giá trị mặc định là "Trong tháng này" (`MONTH`)
- **And** danh sách thẻ bên dưới chỉ hiển thị các sự kiện có lần xuất hiện tiếp theo (`nextOccurrence`) nằm trong tháng và năm dương lịch hiện tại.

#### Scenario AC-01.4: Hiển thị Empty State khi "Trong tháng này" không có sự kiện
- **Given** bộ lọc thời gian đang chọn "Trong tháng này"
- **And** người dùng không có sự kiện nào diễn ra trong tháng hiện tại
- **When** trang kết thúc quá trình lọc
- **Then** hệ thống hiển thị khu vực Empty State chuyên biệt với:
  - Icon minh họa lịch nhẹ nhàng
  - Tiêu đề thông báo: "Không có sự kiện nào trong tháng này"
  - Nội dung phụ: "Bạn có thể chuyển bộ lọc sang 'Tất cả thời gian' hoặc thêm sự kiện mới để không bỏ lỡ ngày đặc biệt."
  - Nút hành động nhanh: "Xem tất cả sự kiện" (chuyển filter sang `ALL`) và nút "+ Thêm sự kiện".

#### Scenario AC-01.5: Chuyển đổi linh hoạt giữa các mốc thời gian
- **Given** người dùng đang ở trang `/events`
- **When** người dùng thay đổi bộ lọc thời gian sang "30 ngày tới" hoặc "Tất cả thời gian"
- **Then** danh sách sự kiện được lọc lại tức thì theo mốc đã chọn mà không cần tải lại toàn bộ trang
- **And** số lượng đếm trên tiêu đề "Tất cả sự kiện (N)" cập nhật chính xác theo số lượng kết quả hiển thị.

---

### US-02: Quản lý & Sửa/Xóa Loại Dịp Ban Đầu Theo Từng Người Dùng (User-level Seed Types)
*Là một người dùng Memoha,*  
*Tôi muốn có thể đổi tên hoặc xóa các loại dịp mặc định ban đầu nếu chúng không phù hợp với nhu cầu cá nhân,*  
*Để danh sách loại dịp hoàn toàn thuộc quyền sở hữu của tôi mà vẫn bảo vệ an toàn các sự kiện tôi đã lưu.*

#### Scenario AC-02.1: Hiển thị danh sách loại dịp có thể chỉnh sửa
- **Given** người dùng bấm nút "Loại dịp lễ" trên trang `/events`
- **When** popup "Loại dịp lễ trong Memoha" mở ra
- **Then** tất cả các loại dịp (bao gồm 5 loại gợi ý ban đầu: Sinh nhật, Kỷ niệm, Cuộc hẹn, Ngày lễ, Khác và các loại tự tạo) đều hiển thị nút chức năng Sửa (Pencil) và Xóa (Trash)
- **And** không còn hiển thị nhãn "Hệ thống cố định" không thể chỉnh sửa.

#### Scenario AC-02.2: Đổi tên một loại dịp ban đầu thành công
- **Given** người dùng đang mở popup loại dịp và chọn Sửa một loại dịp ban đầu (ví dụ: "Sinh nhật" thành "Sinh nhật người thương")
- **When** người dùng nhập tên mới hợp lệ (1–64 ký tự, đã trim, không chứa ký tự cấm `<>` hoặc mã điều khiển) và bấm "Lưu"
- **Then** tên loại dịp được cập nhật thành công trong cơ sở dữ liệu của người dùng
- **And** giao diện popup cập nhật tên mới ngay lập tức.

#### Scenario AC-02.3: Tự động đồng bộ tên hiển thị trên các sự kiện liên quan khi đổi tên loại dịp
- **Given** người dùng có 3 sự kiện đang gắn loại dịp "Sinh nhật"
- **When** người dùng đổi tên loại dịp này thành "Sinh nhật người thương"
- **Then** nhãn loại dịp trên cả 3 thẻ sự kiện tại trang `/events` được cập nhật đồng bộ thành "Sinh nhật người thương"
- **And** trong dropdown chọn loại dịp khi lọc hoặc tạo sự kiện cũng cập nhật tên mới.

#### Scenario AC-02.4: Chặn xóa loại dịp khi đang có sự kiện sử dụng
- **Given** một loại dịp (ban đầu hoặc tự tạo) đang có ít nhất 1 sự kiện của người dùng sử dụng (`usedEventsCount > 0`)
- **When** người dùng bấm biểu tượng Xóa của loại dịp đó
- **Then** hệ thống chặn hành động xóa và hiển thị thông báo lỗi/cảnh báo rõ ràng: "Không thể xóa loại dịp vì đang có N sự kiện sử dụng. Vui lòng chuyển các sự kiện này sang loại khác trước khi xóa."
- **And** hệ thống tuyệt đối không tự động chuyển sự kiện sang `Khác` hay bất kỳ loại nào ngoài ý muốn của người dùng.

#### Scenario AC-02.5: Xóa thành công loại dịp rỗng không có sự kiện sử dụng
- **Given** một loại dịp (ban đầu hoặc tự tạo) không có bất kỳ sự kiện nào đang sử dụng (`usedEventsCount === 0`)
- **When** người dùng bấm biểu tượng Xóa và xác nhận
- **Then** hệ thống thực hiện xóa loại dịp khỏi danh sách của người dùng
- **And** loại dịp này không còn xuất hiện trong popup quản lý cũng như trong các dropdown lựa chọn loại dịp.

#### Scenario AC-02.6: Đảm bảo phân lập người dùng (Tenant Isolation) tuyệt đối
- **Given** Người dùng A đổi tên "Sinh nhật" thành "Ngày sinh" và xóa loại dịp "Cuộc hẹn"
- **When** Người dùng B đăng nhập vào tài khoản của mình
- **Then** Người dùng B vẫn nhìn thấy các loại dịp độc lập thuộc tài khoản B (không bị ảnh hưởng bởi thay đổi của Người dùng A)
- **And** người dùng mới đăng ký vẫn được khởi tạo đầy đủ 5 loại gợi ý ban đầu nguyên bản.

---

### US-03: Khắc phục & Đảm bảo Luồng Lưu Form Tạo Sự Kiện Mới
*Là một người dùng Memoha,*  
*Tôi muốn khi điền thông tin và bấm "Lưu sự kiện", sự kiện chắc chắn được lưu vào hệ thống và hiển thị ngay trên danh sách,*  
*Để tôi an tâm không bị mất dữ liệu hay nghi ngờ sự kiện chưa được tạo.*

#### Scenario AC-03.1: Lưu sự kiện mới thành công qua Drawer trượt từ phải
- **Given** người dùng mở form tạo sự kiện dưới dạng Drawer từ trang `/events`
- **When** người dùng điền đầy đủ tiêu đề, chọn loại dịp, chọn ngày hợp lệ và bấm "Lưu sự kiện"
- **Then** hệ thống gửi yêu cầu `POST /api/events` và nhận phản hồi HTTP 201 Created
- **And** Drawer tự động đóng lại
- **And** trang danh sách `/events` tự động cập nhật hiển thị ngay sự kiện vừa tạo (không yêu cầu người dùng phải F5 tải lại trang).

#### Scenario AC-03.2: Lưu sự kiện mới thành công khi truy cập trực tiếp `/events/new`
- **Given** người dùng mở form tạo sự kiện qua đường dẫn trực tiếp `/events/new`
- **When** người dùng điền dữ liệu hợp lệ và bấm "Lưu sự kiện"
- **Then** hệ thống lưu sự kiện thành công vào cơ sở dữ liệu
- **And** trình duyệt điều hướng về trang `/events` kèm sự kiện mới xuất hiện trên danh sách.

#### Scenario AC-03.3: Hiển thị phản hồi Toast thành công sau khi lưu
- **Given** sự kiện mới được tạo thành công
- **When** Drawer đóng lại hoặc trang `/events` hiển thị
- **Then** một thông báo Toast dạng nhẹ nhàng (Warm Toast) xuất hiện ở góc màn hình: "Đã tạo sự kiện '[Tên sự kiện]' thành công." trong khoảng 3 giây.

#### Scenario AC-03.4: Xử lý lỗi khi lưu thất bại từ server hoặc mất mạng
- **Given** người dùng đang điền form tạo sự kiện
- **When** người dùng bấm "Lưu sự kiện" nhưng server trả về mã lỗi (HTTP 400, 409, 500) hoặc mất kết nối mạng
- **Then** Drawer/Form KHÔNG được đóng lại
- **And** toàn bộ dữ liệu người dùng đã nhập (tiêu đề, ngày, địa điểm, người liên quan) được giữ nguyên vẹn
- **And** thông báo lỗi cụ thể (ví dụ: "Ngày sự kiện không tồn tại trong lịch", "Tiêu đề không được vượt quá 255 ký tự") hiển thị nổi bật phía trên form
- **And** nút "Lưu sự kiện" trở lại trạng thái kích hoạt bình thường (không bị kẹt spinner vô hạn) để người dùng sửa và bấm lưu lại.

#### Scenario AC-03.5: Kiểm tra tính hợp lệ dữ liệu đầu vào (Form Validation) trước khi gửi
- **Given** người dùng đang ở form tạo sự kiện
- **When** người dùng để trống ô tiêu đề hoặc nhập tiêu đề toàn dấu cách và bấm "Lưu sự kiện"
- **Then** form chặn gửi request lên server
- **And** trường Tiêu đề hiển thị cảnh báo yêu cầu nhập thông tin bắt buộc.

---

### US-04: Dropdown Tìm Kiếm Chọn Nhiều Người Liên Quan (Searchable Multi-select)
*Là một người dùng Memoha,*  
*Tôi muốn tìm kiếm và chọn nhiều người thân gắn vào sự kiện thông qua một ô chọn gọn gàng có tìm kiếm thông minh,*  
*Để tôi có thể thao tác nhanh chóng ngay cả khi danh bạ người thân có hàng chục người mà không làm dài trang.*

#### Scenario AC-04.1: Hiển thị Dropdown tìm kiếm chọn nhiều người liên quan
- **Given** người dùng đang ở form tạo sự kiện tại mục "Người liên quan"
- **When** quan sát giao diện
- **Then** dàn nút pill trải ngang cũ được thay thế bằng một ô nhập tìm kiếm tích hợp Dropdown đa chọn (Searchable Multi-select Picker)
- **And** có placeholder gợi ý: "Tìm và chọn người thân...".

#### Scenario AC-04.2: Tìm kiếm thông minh không phân biệt dấu và hỗ trợ biệt danh
- **Given** danh bạ người thân của người dùng có:
  - "Nguyễn Văn Ba" (Biệt danh: "Ba yêu")
  - "Trần Thị Lan" (Biệt danh: "Mẹ Lan")
  - "Lê Văn Tuấn" (Không có biệt danh)
- **When** người dùng gõ vào ô tìm kiếm:
  - Trường hợp 1: "ba" hoặc "Ba" -> Danh sách lọc ra "Nguyễn Văn Ba (Ba yêu)"
  - Trường hợp 2: "lan" hoặc "Lan" -> Danh sách lọc ra "Trần Thị Lan (Mẹ Lan)"
  - Trường hợp 3: "tuan" (không dấu) -> Danh sách lọc ra "Lê Văn Tuấn"
- **Then** kết quả lọc hiển thị chính xác tên người thân kèm nhóm quan hệ trong danh sách thả xuống.

#### Scenario AC-04.3: Chọn nhiều người thân và hiển thị dạng Chip Tag có nút xóa
- **Given** danh sách gợi ý đang hiển thị các kết quả tìm kiếm
- **When** người dùng nhấp chọn một người thân
- **Then** người thân đó được thêm vào danh sách đã chọn và hiển thị thành một thẻ Chip Tag phía trên/trong ô chọn
- **And** trên mỗi Chip Tag hiển thị Tên, Biệt danh (nếu có) và nút xóa nhanh `×`
- **And** người dùng có thể tiếp tục tìm kiếm và nhấp chọn thêm các người thân khác (Multi-select không giới hạn số lượng).

#### Scenario AC-04.4: Hủy chọn người thân nhanh chóng
- **Given** người dùng đã chọn 2 người thân: "Ba (Ba yêu)" và "Mẹ (Mẹ Lan)"
- **When** người dùng bấm vào nút `×` trên chip "Ba (Ba yêu)" hoặc bấm lại vào dòng người đó trong danh sách dropdown
- **Then** người thân đó bị loại bỏ khỏi danh sách đã chọn
- **And** chip tag tương ứng biến mất khỏi giao diện
- **And** danh sách ID gửi lên API (`participantRelativeIds`) được cập nhật tương ứng.

#### Scenario AC-04.5: Hiển thị cảnh báo Điều kiêng kỵ (Taboo Warnings) theo người được chọn
- **Given** người thân "Mẹ (Mẹ Lan)" có gắn tag điều kiêng kỵ là "Dị ứng phấn hoa", còn "Ba" không có
- **When** người dùng chọn "Mẹ (Mẹ Lan)" vào sự kiện
- **Then** khối cảnh báo màu vàng nhạt "⚠️ Lưu ý điều kiêng kỵ của người liên quan" tự động xuất hiện bên dưới form, hiển thị tag "Dị ứng phấn hoa"
- **When** người dùng hủy chọn "Mẹ (Mẹ Lan)"
- **Then** khối cảnh báo tự động ẩn đi nếu không còn người nào được chọn có tag kiêng kỵ.

#### Scenario AC-04.6: Trải nghiệm bàn phím chuẩn A11y và tối ưu trên Mobile
- **Given** người dùng sử dụng bàn phím hoặc truy cập trên màn hình điện thoại (375px)
- **When** tương tác với Searchable Multi-select Dropdown
- **Then** người dùng có thể dùng phím `Tab` để focus vào ô tìm kiếm, dùng phím mũi tên `↓`/`↑` để di chuyển giữa các người thân trong danh sách, bấm `Enter` để chọn, bấm `Escape` để đóng dropdown
- **And** trên màn hình mobile 375px, popup danh sách dropdown tự co giãn vừa vặn chiều rộng màn hình, không tràn ngang (no horizontal overflow), các mục chạm có chiều cao tối thiểu 44px đạt chuẩn cảm ứng.

---

### US-05: Bảo Toàn Tính Năng EVT-05, EVT-06 & Không Gây Lỗi Hồi Quy (Regression-free)
*Là một người dùng Memoha,*  
*Tôi muốn các tính năng đã hoàn thiện ở sprint trước (liên kết quà, privacy shield, animation, settings) tiếp tục hoạt động ổn định,*  
*Để quá trình nâng cấp giao diện không làm gián đoạn trải nghiệm thường ngày của tôi.*

#### Scenario AC-05.1: Bảo toàn tính năng Quà tặng gắn với sự kiện (EVT-05)
- **Given** một sự kiện đang có các món quà được liên kết (từ sprint EVT-05)
- **When** xem thẻ sự kiện trên `/events`
- **Then** khu vực "🎁 Quà tặng dịp này" vẫn hiển thị đầy đủ danh sách quà (tên quà, người nhận, trạng thái)
- **And** các nút "Ghi chú quà" (chuyển sang `/gifts?eventId=...`) và nút "Gỡ gắn" quà vẫn hoạt động chính xác.

#### Scenario AC-05.2: Bảo toàn cơ chế Privacy Shield (Che mờ thông tin nhạy cảm)
- **Given** người dùng kích hoạt tính năng Privacy Shield trên thanh điều hướng
- **When** xem trang `/events` hoặc mở form tạo sự kiện
- **Then** toàn bộ các phần tử chứa thông tin nhạy cảm (tên người thân, biệt danh, tên quà tặng có class `.memoha-sensitive`) được làm mờ (blur)
- **And** khi tắt Privacy Shield, các thông tin lại hiển thị rõ ràng bình thường.

#### Scenario AC-05.3: Bảo toàn hiệu ứng Stagger Motion và tôn trọng `prefers-reduced-motion`
- **Given** người dùng truy cập trang `/events`
- **When** thiết bị bật chế độ `prefers-reduced-motion: reduce` trong cài đặt hệ thống
- **Then** danh sách sự kiện và Drawer tạo mới xuất hiện ngay lập tức, không có bất kỳ hiệu ứng chuyển động trượt hay fade trễ nào.

#### Scenario AC-05.4: Bảo toàn cấu trúc điều hướng và toàn vẹn cơ sở dữ liệu
- **Given** toàn bộ các chức năng của sprint EVT-07 được triển khai
- **When** kiểm tra hệ thống
- **Then** không có bất kỳ migration cũ nào (`V001` đến `V013`) bị chỉnh sửa
- **And** tab "Quà Tặng" trên Sidebar và Mobile Dock vẫn nằm ngay dưới tab "Sự kiện/dịp lễ"
- **And** đường dẫn `/events/new` vẫn truy cập trực tiếp độc lập được.

---

## 4. CÁC QUY TẮC NGHIỆP VỤ & XỬ LÝ NGOẠI LỆ (BUSINESS RULES & EDGE CASES)

### 4.1 Quy tắc nghiệp vụ cho 5 loại dịp ban đầu (Seed Occasion Types)
1. **Khởi tạo (Per-user Seeding)**:
   - Mỗi người dùng mới khi đăng ký tài khoản sẽ được khởi tạo 5 loại dịp mặc định:
     - `Sinh nhật` (Gợi ý mặc định cho ngày sinh)
     - `Kỷ niệm` (Ngày cưới, ngày yêu nhau...)
     - `Cuộc hẹn` (Lịch gặp gỡ, họp mặt...)
     - `Ngày lễ` (Tết, Giáng sinh, Quốc khánh...)
     - `Khác` (Các dịp đặc biệt khác)
   - 5 loại này được quản lý độc lập theo từng `user_id`.
2. **Đổi tên loại dịp**:
   - Tên mới phải có độ dài từ 1 đến 64 ký tự (sau khi trim).
   - Không chứa ký tự HTML nguy hiểm (`<`, `>`) hoặc ký tự điều khiển ASCII (`\u0000` đến `\u001f`, `\u007f`).
   - Không được trùng lặp với tên loại dịp khác của cùng người dùng (so sánh không phân biệt hoa thường và chuẩn hóa NFC).
   - Khi đổi tên, tất cả sự kiện của người dùng đang gắn `event_type_id` này sẽ tự động hiển thị theo tên mới.
3. **Chặn xóa khi đang sử dụng**:
   - Nếu `usedEventsCount > 0`: API trả về lỗi HTTP 409 `EVENT_TYPE_IN_USE` kèm thông báo: "Không thể xóa loại dịp vì đang có [N] sự kiện sử dụng. Vui lòng chuyển các sự kiện này sang loại khác trước khi xóa."
   - Hệ thống không thực hiện bất kỳ thao tác xóa vật lý nào đối với loại dịp đang có ràng buộc dữ liệu.
4. **Xóa khi không sử dụng**:
   - Nếu `usedEventsCount === 0`: Cho phép xóa thành công (HTTP 204 No Content).

### 4.2 Quy tắc tìm kiếm trong Multi-select Dropdown Người liên quan
1. **Chuẩn hóa chuỗi tìm kiếm (Vietnamese Diacritics Normalization)**:
   - Sử dụng hàm chuẩn hóa bỏ dấu tiếng Việt: loại bỏ các ký tự dấu thanh, chuyển về chữ thường.
   - Ví dụ: `Lan` khớp với `Lan`, `Lân`, `Làn`; `Hoa` khớp với `Hoa`, `Hòa`, `Hóa`.
2. **Phạm vi đối soát**:
   - Từ khóa được so khớp (substring match) đồng thời trên cả 2 trường: `fullName` và `nickname` của người thân.
3. **Danh sách mặc định khi chưa gõ từ khóa**:
   - Hiển thị danh sách tất cả người thân của người dùng, sắp xếp theo thứ tự bảng chữ cái A-Z theo tên hiển thị.
4. **Trường hợp không tìm thấy kết quả**:
   - Hiển thị thông báo nhỏ trong khung dropdown: "Không tìm thấy người thân phù hợp".

### 4.3 Quy tắc hiển thị Bộ lọc và Empty State
1. **Mặc định khi vào trang**:
   - `timeFilter` khởi tạo bằng `"MONTH"`.
   - `typeFilter` khởi tạo bằng `"ALL"`.
   - `search` khởi tạo bằng `""`.
2. **Xác định sự kiện "Trong tháng này"**:
   - Sự kiện được coi là "Trong tháng này" khi ngày diễn ra lần tới (`nextOccurrence(event.date, now)`) có tháng và năm trùng khớp với tháng và năm hiện tại của ngày hệ thống (`now.getMonth() === nextDate.getMonth() && now.getFullYear() === nextDate.getFullYear()`).
3. **Hành vi nút "Xem tất cả sự kiện" trên Empty State**:
   - Nhấp vào nút sẽ tự động chuyển `timeFilter` về `"ALL"`, giúp người dùng nhìn thấy toàn bộ các sự kiện của các tháng khác ngay lập tức.

---

## 5. MA TRẬN TRUY VẾT & ĐỘ PHỦ YÊU CẦU (TRACEABILITY MATRIX)

| Yêu cầu từ PO & Task EVT-07 | Tiêu chí Nghiệm thu (AC) | Thành phần UI / API tương ứng | Phương thức Kiểm thử Xác minh |
|---|---|---|---|
| **Cải thiện Typography màn `/events`** | **AC-01.1** | `events/page.tsx` (Typography classes & CSS) | Kiểm tra font-family, font-size, line-height, contrast ratio |
| **Thu nhỏ nút "Loại dịp lễ"** | **AC-01.2** | `events/page.tsx` (`.events-type-button`) | Kiểm tra kích thước compact, padding và font-size của nút |
| **Mặc định filter thời gian "Trong tháng này"** | **AC-01.3** | `events/page.tsx` (`timeFilter = "MONTH"`) | Kiểm tra state khởi tạo và giá trị select hiển thị |
| **Empty state khi tháng này không có sự kiện** | **AC-01.4** | `events/page.tsx` (`.events-empty`) | Giả lập user không có event tháng này, kiểm tra text & CTA |
| **Chuyển đổi bộ lọc thời gian linh hoạt** | **AC-01.5** | `events/page.tsx` (Filter logic) | Thay đổi dropdown thời gian, kiểm tra cập nhật danh sách |
| **Hiển thị 5 loại ban đầu sửa/xóa được** | **AC-02.1** | `events/page.tsx` (Popup `EventTypesModal`) | Mở popup, kiểm tra 5 loại ban đầu có icon sửa/xóa |
| **Đổi tên loại dịp ban đầu thành công** | **AC-02.2** | `PATCH /api/event-types/[id]` | Đổi tên loại ban đầu, kiểm tra API lưu và UI cập nhật |
| **Đồng bộ tên hiển thị trên sự kiện** | **AC-02.3** | `PATCH /api/event-types/[id]` & `events/page.tsx` | Đổi tên loại đang dùng, kiểm tra thẻ sự kiện cập nhật tên mới |
| **Chặn xóa loại dịp đang có sự kiện (bỏ auto-remap)** | **AC-02.4** | `DELETE /api/event-types/[id]` | Xóa loại có `usedEventsCount > 0`, kiểm tra lỗi 409 & thông báo |
| **Xóa thành công loại dịp rỗng** | **AC-02.5** | `DELETE /api/event-types/[id]` | Xóa loại có `usedEventsCount === 0`, kiểm tra xóa thành công 204 |
| **Phân lập Tenant Isolation cho loại dịp** | **AC-02.6** | Multi-tenant context & SQL tables | User A sửa/xóa loại dịp, kiểm tra User B không bị thay đổi |
| **Lưu sự kiện thành công qua Drawer** | **AC-03.1** | `new-event-form.tsx` & `POST /api/events` | Tạo event qua drawer, kiểm tra đóng drawer và /events cập nhật |
| **Lưu sự kiện thành công qua URL trực tiếp `/events/new`** | **AC-03.2** | `events/new/page.tsx` & `POST /api/events` | Tạo event trực tiếp, kiểm tra chuyển hướng về /events |
| **Hiển thị Toast thành công sau khi lưu** | **AC-03.3** | `events/page.tsx` / Toast notification | Kiểm tra toast xuất hiện sau khi tạo sự kiện thành công |
| **Xử lý lỗi lưu thất bại (giữ form, báo lỗi, reset submit)** | **AC-03.4** | `new-event-form.tsx` (Error state handling) | Giả lập lỗi API, kiểm tra dữ liệu form giữ nguyên, hiện lỗi rõ |
| **Kiểm tra hợp lệ dữ liệu form trước khi gửi** | **AC-03.5** | `new-event-form.tsx` (Client validation) | Để trống tiêu đề, kiểm tra chặn submit và cảnh báo |
| **Dropdown tìm kiếm chọn nhiều người liên quan** | **AC-04.1** | `new-event-form.tsx` (MultiSelectRelativePicker) | Kiểm tra hiển thị input tìm kiếm thay cho dàn pill cũ |
| **Tìm kiếm không dấu và theo biệt danh** | **AC-04.2** | MultiSelectRelativePicker search filter | Gõ từ khóa không dấu/biệt danh, kiểm tra kết quả lọc đúng |
| **Chọn nhiều người thân và hiển thị dạng Chip Tag** | **AC-04.3** | MultiSelectRelativePicker chips display | Chọn nhiều người, kiểm tra hiển thị chip kèm nút xóa `×` |
| **Hủy chọn người thân nhanh chóng** | **AC-04.4** | MultiSelectRelativePicker remove handler | Bấm `×` trên chip, kiểm tra người thân được gỡ khỏi danh sách |
| **Hiển thị cảnh báo Điều kiêng kỵ theo người chọn** | **AC-04.5** | `new-event-form.tsx` (Taboo warning block) | Chọn người có taboo, kiểm tra hiện khối cảnh báo điều kiêng kỵ |
| **Tương tác bàn phím A11y & Responsive Mobile 375px** | **AC-04.6** | MultiSelectRelativePicker styling & keys | Thao tác bằng phím Tab/Enter/Escape, kiểm tra hiển thị 375px |
| **Bảo toàn Quà tặng gắn dịp (EVT-05)** | **AC-05.1** | `events/page.tsx` (`.event-gifts`) | Kiểm tra danh sách quà, nút Ghi chú quà và nút Gỡ gắn quà |
| **Bảo toàn Privacy Shield** | **AC-05.2** | QuickBlur & `.memoha-sensitive` | Bật Privacy Shield, kiểm tra mờ tên người thân và quà tặng |
| **Bảo toàn Stagger Animation & Reduced Motion** | **AC-05.3** | Framer motion & useReducedMotion | Bật reduced motion, kiểm tra tắt toàn bộ hiệu ứng chuyển động |
| **Bảo toàn Điều hướng & CSDL hiện có** | **AC-05.4** | `app-shell.tsx` & migrations | Kiểm tra tab Quà Tặng đứng thứ 4, migration cũ không bị sửa |

---

## 6. DANH SÁCH QUYẾT ĐỊNH CẦN XÁC NHẬN CỦA PO (PO DECISION LOG)

| STT | Vấn đề / Câu hỏi cần PO xác nhận | Đề xuất khuyến nghị của BA | Trạng thái |
|---|---|---|---|
| **Q1** | **Xử lý khi người dùng xóa hết tất cả các loại dịp**: Nếu người dùng xóa hết cả 5 loại ban đầu và không tạo loại mới nào, khi tạo sự kiện hệ thống có cho phép tạo không có loại dịp, hay bắt buộc phải có ít nhất 1 loại (hoặc fallback về một loại mặc định hệ thống)? | **Khuyến nghị**: Nên cho phép xóa hết 5 loại nhưng khi danh sách rỗng, popup có nút gợi ý "Khôi phục loại dịp mặc định", hoặc trong form tạo sự kiện nếu danh sách rỗng sẽ hiển thị ô tạo nhanh loại dịp mới. | **ĐỀ XUẤT CHỜ PO** |
| **Q2** | **Số lượng hiển thị ban đầu trong Dropdown Người liên quan**: Khi người dùng bấm vào ô tìm kiếm nhưng chưa gõ ký tự nào, danh sách thả xuống nên hiển thị tối đa bao nhiêu người (ví dụ: tất cả cuộn được, hay top 10 người tương tác gần nhất)? | **Khuyến nghị**: Hiển thị danh sách cuộn được (max-height ~240px) sắp xếp A-Z theo tên hiển thị, kèm phân nhóm quan hệ để dễ tìm. | **ĐÃ CHỐT THEO THIẾT KẾ** |
| **Q3** | **Báo cáo tái hiện lỗi lưu từ QA (EVT-07-DIAG)**: QA đang tái hiện chi tiết lỗi form save. Báo cáo này sẽ được SA và Developer dùng để sửa triệt để nguyên nhân gốc (root cause). | **Khuyến nghị**: BA đã xây dựng sẵn các kịch bản AC-03.1..03.5 bao quát cả happy path lẫn error handling; sẵn sàng cập nhật bổ sung mã lỗi chi tiết nếu QA phát hiện case đặc thù. | **THEO DÕI TỪ QA** |

---

## 7. ĐỊNH NGHĨA HOÀN THÀNH CỦA BA (DEFINITION OF DONE - DOD)
- [x] Đã thể hiện đầy đủ 100% các chỉ đạo mới của PO từ 3 ảnh thực tế (`image.png`, `image-2.png`, `image-3.png`) và ticket `EVT-07`.
- [x] Đã đảo quyết định đối với 5 loại dịp ban đầu: chuyển từ loại cố định thành gợi ý ban đầu cho phép user sửa/xóa theo tài khoản cá nhân (`AC-02.1..02.6`).
- [x] Khóa chặt nguyên tắc an toàn dữ liệu: Chặn xóa loại dịp đang có sự kiện sử dụng (`usedEventsCount > 0`), không auto-remap làm sai lệch dữ liệu người dùng (`AC-02.4`).
- [x] Đổi mặc định bộ lọc thời gian thành "Trong tháng này" và thiết kế chi tiết Empty State khi tháng không có sự kiện (`AC-01.3`, `AC-01.4`).
- [x] Đặc tả hoàn chỉnh Searchable Multi-select Dropdown thay thế dàn pill: tìm không dấu, biệt danh, multi-select chip tags, cảnh báo taboo, A11y & mobile 375px (`AC-04.1..04.6`).
- [x] Đặc tả chuẩn mực luồng lưu form tạo sự kiện (Drawer & Direct), xử lý lỗi và cập nhật giao diện không cần F5 (`AC-03.1..03.5`).
- [x] Đạt độ phủ ma trận truy vết 26/26 ACs chuẩn Gherkin đơn trị (Given/When/Then), kiểm thử tự động được ngay bởi QA.
- [x] Bảo toàn trọn vẹn kết quả sprint EVT-05 và EVT-06, không sửa mã nguồn, không sửa migration cũ, bảo toàn worktree.
