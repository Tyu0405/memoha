# ĐẶC TẢ YÊU CẦU NGHIỆP VỤ (BA SPECIFICATION)
## Màn hình Quản lý Người Thương (Master-Detail) & Nhóm Quan Hệ (Relationship Groups)

- **Mã tài liệu**: `SPEC-RELATIONSHIP-GROUPS`
- **Phiên bản**: 1.4 (Đồng bộ quy tắc sinh avatar BR-REL-04 theo BR-AVATAR-01 thống nhất; chuẩn hóa phụ đề Linh ở AC-02.2 thành 'Bạn thân · Cún Bông' khớp seed fixture REL-QA-01 và AC-05.1)
- **Trạng thái**: ĐÃ DUYỆT (APPROVED BY PO & ALIGNED WITH ARCHITECTURE)
- **Tác giả**: Chuyên viên Phân tích Nghiệp vụ (BA Memoha)
- **Căn cứ nghiệp vụ & kỹ thuật**:
  - Ảnh thiết kế đính kèm từ PO: `image.png` (Màn Người Thương Master-Detail)
  - Quyết định PO qua `openbot.ask_user` ngày 01/11/2026 (GRP-DECISION-01, GRP-DECISION-02, GRP-DECISION-03)
  - Kiến trúc hệ thống: `docs/arch/ARCH-RELATIONSHIP-GROUPS.md`
  - Đặc tả hệ thống: `docs/MEMOHA-SRS-V3.7.md`, `docs/MEMOHA-TDD-V1.2.md`
  - Schema hiện tại: `migrations/V003__relationships.sql`, `src/features/relationships/types.ts`
  - Quy tắc vận hành: `AGENTS.md`, `rule.md`

---

## 1. TỔNG QUAN VÀ BA QUYẾT ĐỊNH CỦA CHỦ DỰ ÁN (PO) ĐÃ PHÊ DUYỆT

### 1.1 Mục tiêu
1. **Nâng cấp giao diện Người Thương (`/relationships`)**: Chuyển từ giao diện dạng lưới thẻ (Grid) và trang chi tiết tách rời (`relationships/[id]`) sang bố cục **Danh sách – Chi tiết tích hợp (Master-Detail 2 cột trên Desktop, chuyển đổi linh hoạt trên Mobile)** theo đúng ảnh thiết kế được PO phê duyệt.
2. **Mở rộng tính năng Nhóm Quan Hệ (Relationship Groups CRUD theo User)**: Cho phép từng người dùng **Xem, Thêm, Sửa tên, và Xóa nhóm quan hệ riêng của mình** (Tenant-isolated CRUD), đáp ứng nhu cầu tạo các nhóm thực tế như "Thầy cô" (được thể hiện trong ảnh thiết kế) thay vì chỉ bó hẹp trong 4 nhãn tĩnh cũ.

### 1.2 Ba quyết định của Chủ dự án (PO) đã chốt ngày 01/11/2026
Theo phản hồi chính thức từ Chủ dự án qua công cụ quyết định:
1. **GRP-DECISION-01 (ĐÃ CHỐT)**: **Chặn xóa nhóm nếu nhóm còn người thân (`relativesCount > 0`)**. Người dùng bắt buộc phải chuyển từng hồ sơ người thân sang nhóm khác trước khi thực hiện xóa nhóm. Tuyệt đối không xóa hồ sơ người thân (`Relatives`) như một tác dụng phụ của việc xóa nhóm.
2. **GRP-DECISION-02 (ĐÃ CHỐT)**: **Cho phép người dùng xóa cả 4 nhóm mặc định ban đầu nếu nhóm đó rỗng (`relativesCount === 0`)**. 4 nhóm ban đầu ("Gia đình", "Người thương", "Bạn thân", "Bạn bè") chỉ đóng vai trò dữ liệu khởi tạo (seed) khi tạo tài khoản; sau đó người dùng có toàn quyền sửa tên hoặc xóa nếu nhóm không chứa người thân nào.
3. **GRP-DECISION-03 (ĐÃ CHỐT)**: **Nhóm tự tạo nhận gợi ý quà chung, không có bước chọn loại quan hệ nền tảng; Tính đủ điều kiện Warmth kích hoạt qua mã hệ thống bất biến `systemCode = 'CLOSE_FRIEND'`**. Form tạo nhóm mới tối giản, chỉ yêu cầu nhập Tên nhóm. Người thân thuộc các nhóm mới tự tạo (`systemCode = null` như "Thầy cô", "Đồng nghiệp") sẽ nhận gợi ý quà tặng từ danh mục chung (`CatalogGifts` không gán nhóm, `relationship_group IS NULL`) và không nhận gợi ý hâm nóng tình cảm (Warmth). Thuật toán Warmth (`shouldSuggestWarmth`) được kích hoạt dựa trên mã hệ thống bất biến `systemCode = 'CLOSE_FRIEND'` từ nhóm mặc định khởi tạo ban đầu, hoàn toàn KHÔNG dựa trên chuỗi tên hiển thị. Do đó, việc người dùng đổi tên nhóm (ví dụ từ "Bạn thân" thành "Tri kỷ") không làm mất tính đủ điều kiện Warmth vì `systemCode` được giữ nguyên. Nếu người dùng xóa nhóm mặc định này khi nhóm rỗng (theo GRP-DECISION-02), tài khoản đó sẽ không còn nhóm `CLOSE_FRIEND` nào, hệ thống sẽ không sinh gợi ý Warmth cho nhóm đó nữa.

---

## 2. BẢNG ĐỐI CHIẾU MẪU THIẾT KẾ VS HỆ THỐNG THỰC TẾ MEMOHA

| Thành phần | Mẫu thiết kế (`image.png`) | Hiện trạng mã nguồn / CSDL hiện tại | Xử lý nghiệp vụ chuẩn hóa đã duyệt |
|---|---|---|---|
| **Bố cục màn hình** | Master-Detail 2 cột: Cột trái là danh sách tìm kiếm & chọn người thân; Cột phải là chi tiết hồ sơ người đang chọn | Trang `page.tsx` hiển thị Grid; trang chi tiết nằm ở route riêng `[id]/page.tsx` | Hợp nhất thành màn Master-Detail trên `/relationships`, giữ route `[id]` để deep-link trực tiếp. |
| **Nút "Nhóm quan hệ"** | Nút bấm có icon nhóm người ở góc trên bên phải tiêu đề `Người Thương` | Chưa có nút này trên UI hiện tại | Nhấp nút này mở **Modal Quản lý nhóm quan hệ**. UI/UX thiết kế Modal dựa trên đặc tả đơn trị của BA. |
| **Nhãn nhóm quan hệ** | Mục thứ 4 trong danh sách hiển thị: `Cô Hạnh - Thầy cô · Cô giáo` | CSDL (`V003`) có ràng buộc `CHECK (relationship_group IN ('Gia đình', 'Người thương', 'Bạn thân', 'Bạn bè'))` | Gỡ bỏ CHECK cứng; lưu nhóm theo từng user trong bảng `RelationshipGroups`. Hỗ trợ nhóm tùy biến như `Thầy cô`. |
| **Tìm kiếm** | Ô tìm kiếm `🔍 Tìm người thương...` nằm ngay đầu cột danh sách | Hiện tại chỉ có dropdown lọc theo 4 nhóm cố định | Tìm kiếm theo tên và biệt danh không phân biệt hoa thường, không phân biệt dấu tiếng Việt. |
| **Chi tiết hồ sơ** | Avatar, Tên (Biệt danh), Badge nhóm, Nút "Sửa", Ghi chú riêng tư, Ngày sinh, Sở thích & Kiêng kỵ, Lần tương tác cuối, Nút "Xóa hồ sơ" | Đã có đầy đủ các trường trong bảng `Relatives` và `RelativeTags` | Map chính xác 100% dữ liệu thực tế vào thẻ chi tiết; loại bỏ dữ liệu demo/mock. |

---

## 3. CÁC QUY TẮC NGHIỆP VỤ BẮT BUỘC (BUSINESS RULES)

### 3.1 Quy tắc Nhóm Quan Hệ (Relationship Groups)
- **BR-GRP-01 (Định danh & Cô lập dữ liệu - Multi-Tenant Isolation)**:
  - Mỗi nhóm quan hệ gắn liền với `userId` của người tạo.
  - Người dùng A tuyệt đối không thể nhìn thấy, truy cập, chỉnh sửa, xóa hoặc gán nhóm quan hệ của người dùng B.
- **BR-GRP-02 (Ràng buộc Tên nhóm)**:
  - Tên nhóm là chuỗi ký tự hợp lệ, độ dài từ 1 đến 64 ký tự sau khi cắt tỉa khoảng trắng đầu cuối (trim).
  - Không được để trống hoặc chỉ chứa toàn khoảng trắng.
  - Không chứa các thẻ HTML, script hoặc ký tự điều khiển nguy hiểm.
- **BR-GRP-03 (Kiểm tra Trùng tên không phân biệt hoa thường)**:
  - Trong phạm vi 1 tài khoản người dùng, tên nhóm không được trùng lặp.
  - So khớp trùng lặp: Không phân biệt chữ hoa/chữ thường (Case-insensitive) và chuẩn hóa khoảng trắng (Ví dụ: Đã có "Đồng nghiệp" thì không được tạo thêm "đồng nghiệp" hoặc "ĐỒNG NGHIỆP").
- **BR-GRP-04 (Tác động khi Đổi tên nhóm)**:
  - Khi người dùng đổi tên nhóm (ví dụ: đổi "Bạn thân" thành "Tri kỷ"):
    - Tên nhóm mới cập nhật ngay trong danh sách nhóm.
    - Toàn bộ hồ sơ người thân đang thuộc nhóm đó tự động hiển thị theo tên nhóm mới ngay lập tức mà không làm mất dữ liệu hay thay đổi ID người thân.
    - Mã hệ thống `systemCode` (nếu có, ví dụ `CLOSE_FRIEND`) được giữ nguyên bất biến, đảm bảo tính đủ điều kiện Warmth và phân loại gợi ý quà tặng không bị gián đoạn hay ảnh hưởng bởi chuỗi tên hiển thị.
- **BR-GRP-05 (Quy tắc Xóa nhóm an toàn - GRP-DECISION-01 ĐÃ CHỐT)**:
  - Tuyệt đối cấm hành vi xóa hàng loạt (Cascade Delete) làm mất hồ sơ người thân khi xóa một nhóm.
  - Nếu nhóm có `relativesCount > 0`, hệ thống **chặn lệnh xóa** và hiển thị hộp thoại cảnh báo: *"Không thể xóa nhóm đang có {count} người thân. Vui lòng chuyển những người này sang nhóm khác trước khi xóa."*
  - Chỉ cho phép xóa khi nhóm có `relativesCount === 0`.
- **BR-GRP-06 (Khởi tạo Onboarding & Xóa nhóm mặc định - GRP-DECISION-02 ĐÃ CHỐT)**:
  - Khi một tài khoản người dùng mới được tạo, hệ thống tự động khởi tạo sẵn 4 nhóm mặc định kèm mã hệ thống bất biến tương ứng (`ARCH-RELATIONSHIP-GROUPS.md`): `"Gia đình"` (`FAMILY`), `"Người thương"` (`ROMANTIC`), `"Bạn thân"` (`CLOSE_FRIEND`), `"Bạn bè"` (`ACQUAINTANCE`).
  - Người dùng có toàn quyền sửa tên hoặc **xóa bất kỳ nhóm nào trong 4 nhóm mặc định này nếu nhóm đó không còn người thân nào** (`relativesCount === 0`).
  - Nếu người dùng xóa nhóm mặc định có `systemCode = 'CLOSE_FRIEND'` khi rỗng, tài khoản đó sẽ không còn nhóm nào mang mã `'CLOSE_FRIEND'`, nên hệ thống sẽ không sinh gợi ý Warmth nữa (và onboarding không tự động tái seed sau khi người dùng đã chủ động xóa).
  - Nếu người dùng xóa hết toàn bộ các nhóm: Giao diện Modal nhóm hiển thị trạng thái rỗng hướng dẫn tạo nhóm mới. Khi thêm người thân mới, giao diện form người thân hiển thị cảnh báo yêu cầu tạo ít nhất một nhóm quan hệ trước.
- **BR-GRP-07 (Gợi ý quà cho nhóm tùy biến & Tính đủ điều kiện Warmth - GRP-DECISION-03 ĐÃ CHỐT)**:
  - Form tạo nhóm mới chỉ có duy nhất trường Tên nhóm, không có bước phân loại nhóm cha hay chọn loại quan hệ nền tảng; mọi nhóm do người dùng tự tạo đều có `systemCode = null`.
  - Người thân thuộc các nhóm tự tạo (`systemCode = null`, ví dụ: "Thầy cô", "Đồng nghiệp") sẽ nhận gợi ý quà tặng từ danh mục quà chung (`CatalogGifts` không giới hạn nhóm, `relationship_group IS NULL`), áp dụng sở thích/kiêng kỵ và đồng thuận dữ liệu như thông lệ, và không nhận gợi ý hâm nóng tình cảm (Warmth).
  - Thuật toán gợi ý hâm nóng tình cảm (Warmth - `shouldSuggestWarmth`) được kích hoạt dựa trên mã hệ thống bất biến `systemCode === 'CLOSE_FRIEND'` của nhóm khởi tạo ban đầu, hoàn toàn KHÔNG dựa trên so khớp chuỗi tên hiển thị:
    - Khi đổi tên nhóm từ "Bạn thân" sang tên khác (ví dụ "Tri kỷ"), `systemCode` vẫn là `'CLOSE_FRIEND'`, do đó người thân thuộc nhóm này vẫn giữ nguyên tính đủ điều kiện nhận gợi ý Warmth.
    - Nhóm tự tạo mới (`systemCode = null`) không bao giờ kích hoạt gợi ý Warmth.
    - Nếu người dùng xóa nhóm mặc định `CLOSE_FRIEND` (chỉ thực hiện được khi nhóm rỗng theo GRP-DECISION-02), tài khoản đó sẽ không còn nhóm nào có mã `'CLOSE_FRIEND'`, nên hệ thống không sinh bất kỳ gợi ý Warmth nào.

### 3.2 Quy tắc Màn hình Người Thương (Master-Detail)
- **BR-REL-01 (Hiển thị Master-Detail trên Desktop)**:
  - Viewport >= 1024px: Cột trái (Master List, chiếm ~35% - 40%) hiển thị ô tìm kiếm và danh sách cuộn các người thân. Cột phải (Detail Pane, chiếm ~60% - 65%) hiển thị toàn bộ chi tiết hồ sơ của người thân đang được chọn.
  - Mặc định khi vào màn hình: Tự động chọn người thân đầu tiên trong danh sách (theo thứ tự sắp xếp họ tên A-Z).
  - Nếu danh sách rỗng: Cột chi tiết hiển thị trạng thái rỗng hướng dẫn thêm người thân mới.
- **BR-REL-02 (Quy tắc Responsive trên Mobile)**:
  - Viewport < 768px: Hiển thị chế độ chuyển trang (Drill-down).
  - Trạng thái 1: Hiển thị Master List toàn màn hình.
  - Trạng thái 2: Khi nhấp vào một người thân, trượt sang Detail Pane toàn màn hình kèm nút quay lại `← Danh sách người thân`.
- **BR-REL-03 (Tìm kiếm tức thì - Live Search)**:
  - Ô tìm kiếm lọc danh sách tức thì (real-time debounce 200ms) trên client hoặc API theo cả 2 trường: `fullName` và `nickname`.
  - Không phân biệt chữ hoa chữ thường và không phân biệt dấu tiếng Việt (Accent-insensitive, ví dụ gõ "hanh" tìm được cả "Hạnh", "Hành", "Hanh").
- **BR-REL-04 (Sinh Avatar Initials)**:
  - Tuân thủ quy tắc `BR-AVATAR-01` (thống nhất toàn hệ thống theo ảnh thiết kế):
    - Nếu tên có từ 2 từ trở lên (`parts.length >= 2`): Lấy chữ cái đầu của từ đầu tiên và chữ cái đầu của từ cuối cùng viết hoa (Ví dụ: "Cô Hạnh" -> "CH").
    - Nếu tên chỉ có 1 từ (`parts.length === 1`): Lấy đúng 1 chữ cái đầu tiên của từ đó viết hoa (Ví dụ: "Ba" -> "B", "Mẹ" -> "M", "Linh" -> "L").
    - Khớp 100% với ảnh giao diện thực tế và các kịch bản nghiệm thu AC-01.1, AC-01.2, AC-01.3, AC-07.1.
- **BR-PRIVACY-02 (Áp dụng Privacy Shield)**:
  - Khi Privacy Shield BẬT (`cookie memoha.quick-blur=1`):
    - Làm mờ (class `sensitive-content memoha-sensitive`):
      - Tên người thân trong danh sách bên trái và tiêu đề bên phải.
      - Biệt danh người thân.
      - Chữ viết tắt trong avatar.
      - Nội dung ghi chú riêng tư.
      - Ngày sinh chi tiết.
      - Tên các thẻ sở thích & kiêng kỵ.
    - Không làm mờ: Tên nhóm quan hệ chung (Gia đình, Bạn bè...), nhãn cố định và các nút bấm.

---

## 4. DANH SÁCH 24 TIÊU CHÍ NGHIỆM THU ĐƠN TRỊ (GHERKIN)

Tất cả 24 kịch bản nghiệm thu dưới đây được chuẩn hóa **đơn trị tuyệt đối** (đúng 1 kết quả đầu ra duy nhất cho mỗi kịch bản), khớp 100% với 3 quyết định PO đã chốt.

---

### US-01: Bố cục Master-Detail màn hình Người Thương (4 ACs)

> **Là một** người dùng Memoha,  
> **Tôi muốn** xem danh sách người thân ở cột bên trái và chi tiết hồ sơ ở cột bên phải trên cùng một màn hình,  
> **Để** tôi tra cứu, xem thông tin và chuyển đổi giữa những người bạn thương nhanh chóng mà không phải tải lại trang.

#### Acceptance Criteria

```gherkin
Scenario: AC-01.1 - Hiển thị bố cục 2 cột trên Desktop và chọn mặc định người đầu tiên
  Given người dùng đã đăng nhập và có 4 người thân: "Ba", "Mẹ", "Linh", "Cô Hạnh"
  And người dùng truy cập trang "/relationships" trên màn hình Desktop (độ rộng 1185px)
  When trang tải hoàn tất
  Then giao diện chia thành 2 cột rõ ràng (Master-Detail)
  And danh sách bên trái hiển thị đúng 4 người thân với số đếm "4" ở tiêu đề
  And thẻ đầu tiên ("Ba") có viền xanh lá nhạt thể hiện trạng thái đang chọn
  And cột bên phải hiển thị đầy đủ chi tiết hồ sơ của "Ba" (Avatar "B", Tên "Ba", Nhóm "Gia đình")

Scenario: AC-01.2 - Chọn một người thân khác từ danh sách cập nhật chi tiết tức thì
  Given người dùng đang ở trang "/relationships" và hồ sơ của "Ba" đang được chọn
  When người dùng nhấp chuột vào thẻ của "Cô Hạnh" trong danh sách bên trái
  Then thẻ của "Cô Hạnh" chuyển sang trạng thái được chọn (nền xanh lá nhạt)
  And thẻ của "Ba" trở về trạng thái bình thường (nền trắng)
  And khung chi tiết ở cột phải cập nhật ngay lập tức sang thông tin của "Cô Hạnh":
    - Avatar chữ: "CH"
    - Tên hiển thị: "Cô Hạnh"
    - Huy hiệu nhóm: "Thầy cô"
    - Biệt danh: "Cô giáo"

Scenario: AC-01.3 - Hiển thị đầy đủ các trường thông tin trong khung chi tiết
  Given hồ sơ của "Ba" có thông tin:
    - Họ tên: "Ba", Biệt danh: "Ba"
    - Nhóm: "Gia đình"
    - Ghi chú riêng tư: "Ba thích cà phê rang xay và đọc sách."
    - Ngày sinh: 18 tháng 11 Dương lịch
    - Sở thích: "Cà phê rang xay", Kiêng kỵ: chưa có
    - Lần tương tác gần nhất: "21/10/2026"
  When người dùng xem khung chi tiết của "Ba"
  Then khung chi tiết hiển thị chính xác các thành phần:
    - Khối tiêu đề: Avatar "B", tên "Ba (Ba)", badge "Gia đình", nút "Chỉnh sửa"
    - Khối Ghi chú riêng tư: icon ghi chú và văn bản "Ba thích cà phê rang xay và đọc sách."
    - Khối Ngày sinh: văn bản "Ngày 18 tháng 11 (Dương lịch)"
    - Khối Sở thích & Kiêng kỵ: nút "+ Thêm mới", nhãn "Điều kiêng kỵ: Chưa có điều kiêng kỵ nào.", nhãn "Sở thích" kèm thẻ pill "Cà phê rang xay"
    - Khối Chân trang: văn bản "Lần tương tác gần nhất: 21/10/2026" và nút "Xóa hồ sơ" màu đỏ

Scenario: AC-01.4 - Chuyển đổi linh hoạt trên Mobile (Viewport 375px)
  Given người dùng truy cập "/relationships" trên điện thoại (độ rộng 375px)
  When trang tải lần đầu
  Then chỉ hiển thị danh sách người thân (Master List) toàn màn hình
  And khung chi tiết bị ẩn
  When người dùng nhấp vào thẻ "Linh"
  Then màn hình chuyển sang hiển thị khung chi tiết của "Linh" toàn màn hình
  And xuất hiện nút điều hướng "← Danh sách người thân" ở góc trên bên trái
  When người dùng nhấp nút "← Danh sách người thân"
  Then màn hình quay trở lại danh sách người thân toàn màn hình
```

---

### US-02: Tìm kiếm và lọc người thân trong danh sách (3 ACs)

> **Là một** người dùng có nhiều người thân trong danh bạ,  
> **Tôi muốn** gõ tên hoặc biệt danh vào ô tìm kiếm để lọc nhanh danh sách,  
> **Để** tôi tìm thấy đúng người cần tra cứu trong vòng 2 giây.

#### Acceptance Criteria

```gherkin
Scenario: AC-02.1 - Tìm kiếm không phân biệt hoa thường và không dấu
  Given danh sách người thân có "Ba", "Mẹ", "Linh", "Cô Hạnh"
  When người dùng nhập chuỗi "hanh" vào ô "Tìm người thương..."
  Then danh sách cột trái lọc tức thì chỉ hiển thị duy nhất 1 thẻ là "Cô Hạnh"
  And khung chi tiết bên phải tự động chuyển sang hiển thị hồ sơ của "Cô Hạnh"

Scenario: AC-02.2 - Tìm kiếm theo biệt danh
  Given người thân "Linh" có biệt danh là "Cún Bông" (thuộc nhóm "Bạn thân" theo seed REL-QA-01)
  When người dùng nhập chuỗi "cun" vào ô tìm kiếm
  Then danh sách hiển thị thẻ của "Linh"
  And dòng phụ đề thẻ hiển thị "Bạn thân · Cún Bông"

Scenario: AC-02.3 - Trạng thái tìm kiếm không có kết quả (Search Empty State)
  Given người dùng nhập chuỗi "XYZ123" vào ô tìm kiếm
  When không có người thân nào khớp với từ khóa
  Then danh sách cột trái hiển thị thông báo: "Không tìm thấy người thân phù hợp với 'XYZ123'."
  And khung chi tiết cột phải hiển thị trạng thái rỗng "Chọn một người thân để xem chi tiết."
  When người dùng xóa trắng ô tìm kiếm
  Then danh sách hiển thị lại đầy đủ 4 người thân ban đầu
```

---

### US-03: Xem danh sách Nhóm quan hệ trong Modal (2 ACs)

> **Là một** người dùng,  
> **Tôi muốn** nhấp vào nút "Nhóm quan hệ" để mở Modal xem danh sách các nhóm hiện có kèm số lượng người trong từng nhóm,  
> **Để** tôi quản lý cách phân loại các mối quan hệ của mình.

#### Acceptance Criteria

```gherkin
Scenario: AC-03.1 - Mở Modal Quản lý nhóm từ nút trên Header
  Given người dùng đang ở trang "/relationships"
  When người dùng nhấp vào nút "Nhóm quan hệ" ở góc trên bên phải
  Then Modal "Quản lý nhóm quan hệ" hiển thị chính giữa màn hình kèm backdrop mờ
  And hiển thị danh sách các nhóm quan hệ thuộc sở hữu của người dùng hiện tại
  And mỗi dòng nhóm hiển thị:
    - Tên nhóm
    - Số lượng người thân thuộc nhóm (ví dụ: "Gia đình (2 người)", "Bạn bè (1 người)", "Thầy cô (1 người)")
    - Nút icon "Chỉnh sửa" (cây bút)
    - Nút icon "Xóa" (thùng rác)
  And ở chân danh sách hiển thị form "+ Thêm nhóm mới"

Scenario: AC-03.2 - Đảm bảo cô lập dữ liệu tuyệt đối giữa các người dùng (Tenant Isolation)
  Given người dùng A có các nhóm: "Gia đình", "Bạn thân", "Đồng nghiệp công ty X"
  And người dùng B có các nhóm: "Gia đình", "Bạn bè", "Hội đá bóng"
  When người dùng A mở Modal "Quản lý nhóm quan hệ"
  Then người dùng A chỉ nhìn thấy đúng 3 nhóm của mình
  And tuyệt đối KHÔNG nhìn thấy nhóm "Hội đá bóng" của người dùng B
```

---

### US-04: Thêm mới Nhóm quan hệ tối giản [GRP-DECISION-03 ĐÃ CHỐT] (4 ACs)

> **Là một** người dùng,  
> **Tôi muốn** tạo thêm nhóm quan hệ mới chỉ với một thao tác nhập tên đơn giản,  
> **Để** tôi phân loại người thân nhanh chóng mà không phải chọn cấu hình phức tạp.

#### Acceptance Criteria

```gherkin
Scenario: AC-04.1 - Tạo nhóm mới thành công với tên hợp lệ (không chọn loại nền tảng)
  Given Modal Quản lý nhóm đang mở
  When người dùng nhập tên nhóm "Đồng nghiệp" vào ô nhập liệu
  And người dùng nhấn nút "Thêm nhóm"
  Then nhóm "Đồng nghiệp" được tạo thành công với systemCode là null
  And xuất hiện ngay lập tức trong danh sách nhóm với số lượng là "0 người"
  And ô nhập liệu được làm trống để sẵn sàng nhập tiếp
  And dropdown chọn nhóm khi thêm/sửa người thân xuất hiện thêm lựa chọn "Đồng nghiệp"

Scenario: AC-04.2 - Chặn tạo nhóm khi tên bị để trống
  Given Modal Quản lý nhóm đang mở
  When người dùng để trống ô nhập hoặc chỉ nhập toàn dấu cách "   "
  And nhấn nút "Thêm nhóm"
  Then hệ thống không gửi request tạo nhóm
  And hiển thị thông báo lỗi ngay dưới ô nhập: "Tên nhóm không được để trống."

Scenario: AC-04.3 - Chặn tạo nhóm trùng tên (Case-insensitive)
  Given người dùng đã có nhóm "Đồng nghiệp"
  When người dùng nhập vào "đồng nghiệp" hoặc "ĐỒNG NGHIỆP"
  And nhấn nút "Thêm nhóm"
  Then hệ thống ngăn chặn tạo mới
  And hiển thị thông báo lỗi: "Tên nhóm 'Đồng nghiệp' đã tồn tại."

Scenario: AC-04.4 - Ràng buộc độ dài tối đa 64 ký tự đơn trị
  Given Modal Quản lý nhóm đang mở
  When người dùng dán vào ô nhập liệu chuỗi văn bản dài 70 ký tự
  Then ô nhập liệu có thuộc tính maxlength="64" tự động cắt tỉa chuỗi còn đúng 64 ký tự đầu tiên
  And không cho phép người dùng gõ thêm ký tự thứ 65
```

---

### US-05: Sửa / Đổi tên Nhóm quan hệ (3 ACs)

> **Là một** người dùng,  
> **Tôi muốn** đổi tên một nhóm quan hệ đã tạo (ví dụ đổi "Bạn thân" thành "Tri kỷ"),  
> **Để** thông tin phân loại luôn chính xác khi có sự thay đổi.

#### Acceptance Criteria

```gherkin
Scenario: AC-05.1 - Đổi tên nhóm thành công và tự động cập nhật hồ sơ người thân
  Given người dùng có nhóm "Bạn thân" (systemCode = "CLOSE_FRIEND") đang chứa người thân "Linh"
  When người dùng mở Quản lý nhóm và nhấn icon Sửa tại nhóm "Bạn thân"
  And người dùng đổi tên thành "Tri kỷ" và nhấn "Lưu"
  Then tên nhóm trong danh sách cập nhật thành "Tri kỷ"
  And mã hệ thống systemCode của nhóm vẫn được giữ nguyên là "CLOSE_FRIEND" (không làm mất điều kiện gợi ý Warmth)
  And khi quay lại màn Người Thương:
    - Thẻ của "Linh" ở danh sách bên trái hiển thị phụ đề "Tri kỷ · Bạn"
    - Huy hiệu nhóm trong khung chi tiết của "Linh" hiển thị là "Tri kỷ"

Scenario: AC-05.2 - Chặn đổi tên nhóm thành tên bị trùng với nhóm khác
  Given người dùng có 2 nhóm là "Gia đình" và "Đồng nghiệp"
  When người dùng sửa nhóm "Đồng nghiệp" và nhập tên mới là "gia đình"
  And nhấn "Lưu"
  Then hệ thống ngăn chặn lưu
  And hiển thị lỗi: "Tên nhóm 'Gia đình' đã tồn tại."
  And tên nhóm cũ "Đồng nghiệp" được giữ nguyên

Scenario: AC-05.3 - Hủy thao tác sửa tên nhóm
  Given người dùng đang ở chế độ chỉnh sửa tên nhóm "Đồng nghiệp"
  And người dùng gõ vào "Nhóm mới" nhưng sau đó nhấn nút "Hủy" hoặc phím ESC
  Then ô sửa đóng lại và tên nhóm giữ nguyên là "Đồng nghiệp"
```

---

### US-06: Xóa Nhóm quan hệ an toàn [GRP-DECISION-01 & GRP-DECISION-02 ĐÃ CHỐT] (3 ACs)

> **Là một** người dùng,  
> **Tôi muốn** xóa các nhóm không còn sử dụng (kể cả nhóm mặc định nếu đã hết người) và được bảo vệ không bị mất hồ sơ người thân,  
> **Để** danh sách nhóm của tôi luôn gọn gàng và an toàn tuyệt đối.

#### Acceptance Criteria

```gherkin
Scenario: AC-06.1 - Xóa thành công nhóm tùy biến rỗng không có người thân nào
  Given người dùng có nhóm "Dự án cũ" và số lượng người thân là 0
  When người dùng nhấn nút Xóa (icon thùng rác) tại nhóm "Dự án cũ"
  Then một hộp thoại xác nhận xuất hiện: "Bạn có chắc muốn xóa nhóm 'Dự án cũ'?"
  When người dùng nhấn nút "Xác nhận xóa"
  Then nhóm "Dự án cũ" biến mất khỏi danh sách nhóm
  And một Toast thông báo hiển thị: "Đã xóa nhóm 'Dự án cũ'."

Scenario: AC-06.2 - Chặn xóa nhóm đang chứa người thân [GRP-DECISION-01 ĐÃ CHỐT]
  Given nhóm "Gia đình" đang có 2 người thân ("Ba", "Mẹ")
  When người dùng nhấn nút Xóa tại nhóm "Gia đình"
  Then hệ thống hiển thị hộp thoại cảnh báo:
    "Không thể xóa nhóm đang có 2 người thân. Vui lòng chuyển những người này sang nhóm khác trước khi xóa."
  And hệ thống TUYỆT ĐỐI KHÔNG thực hiện lệnh xóa nhóm
  And hồ sơ của "Ba" và "Mẹ" hoàn toàn được bảo toàn nguyên vẹn

Scenario: AC-06.3 - Xóa thành công nhóm mặc định ban đầu khi nhóm đó rỗng [GRP-DECISION-02 ĐÃ CHỐT]
  Given nhóm "Bạn bè" là nhóm mặc định ban đầu nhưng hiện tại có số lượng người thân là 0
  When người dùng nhấn nút Xóa (icon thùng rác) tại nhóm "Bạn bè"
  Then hộp thoại xác nhận xuất hiện: "Bạn có chắc muốn xóa nhóm 'Bạn bè'?"
  When người dùng nhấn nút "Xác nhận xóa"
  Then nhóm "Bạn bè" được xóa thành công và biến mất khỏi danh sách nhóm
  And Toast thông báo hiển thị: "Đã xóa nhóm 'Bạn bè'."
```

---

### US-07: Tương tác Privacy Shield trên màn Người Thương (2 ACs)

> **Là một** người dùng,  
> **Tôi muốn** toàn bộ thông tin cá nhân và nhạy cảm của người thân được che giấu khi bật Privacy Shield,  
> **Để** tôi có thể mở màn Người Thương ở nơi công cộng mà không lo lộ thông tin riêng tư.

#### Acceptance Criteria

```gherkin
Scenario: AC-07.1 - Làm mờ thông tin người thân khi Privacy Shield BẬT
  Given người dùng đang ở trang "/relationships" và Privacy Shield đang BẬT (cookie memoha.quick-blur=1)
  When màn hình render
  Then các thông tin sau bị làm mờ bằng CSS blur (có class sensitive-content memoha-sensitive):
    - Tên người thân "Ba", "Mẹ", "Linh", "Cô Hạnh" ở cột danh sách trái
    - Chữ viết tắt trong avatar "B", "M", "L", "CH"
    - Biệt danh "Ba", "Cô giáo"
    - Tên người thân "Ba (Ba)" ở cột chi tiết phải
    - Nội dung "Ba thích cà phê rang xay và đọc sách." trong Ghi chú riêng tư
    - Chi tiết ngày sinh "18 tháng 11"
    - Tên thẻ sở thích "Cà phê rang xay"
  And tên nhóm quan hệ ("Gia đình", "Bạn bè", "Thầy cô") và các nút bấm vẫn hiển thị rõ ràng

Scenario: AC-07.2 - Tắt Privacy Shield khôi phục hiển thị rõ nét
  Given Privacy Shield đang BẬT
  When người dùng nhấp nút "Privacy Shield" trên Header để TẮT
  Then toàn bộ các vùng làm mờ trở lại trạng thái sắc nét bình thường ngay lập tức
```

---

### US-08: Xử lý Trạng thái Rỗng, Đang tải và Lỗi (3 ACs)

> **Là một** người dùng,  
> **Tôi muốn** nhận được phản hồi trực quan, rõ ràng khi dữ liệu đang tải, khi danh sách rỗng hoặc khi mất kết nối mạng,  
> **Để** tôi luôn hiểu được trạng thái hiện tại của ứng dụng.

#### Acceptance Criteria

```gherkin
Scenario: AC-08.1 - Trạng thái Đang tải (Loading State) của màn Người Thương
  Given API "/api/relatives" đang xử lý và chưa phản hồi
  When người dùng truy cập "/relationships"
  Then cột danh sách bên trái hiển thị 4 khung placeholder Skeleton có hiệu ứng nhấp nháy animate-pulse
  And cột chi tiết bên phải hiển thị khung Skeleton tương ứng
  And không hiển thị thông báo lỗi

Scenario: AC-08.2 - Trạng thái Rỗng khi người dùng mới chưa có người thân nào
  Given người dùng mới đăng ký chưa tạo bất kỳ người thân nào
  When truy cập trang "/relationships"
  Then cột danh sách hiển thị thông báo nhẹ nhàng: "Chưa có người thương nào trong khu vườn của bạn."
  And hiển thị một nút CTA nổi bật: "+ Thêm người thương đầu tiên"
  And cột chi tiết hiển thị hình minh họa ấm áp với câu mời gọi: "Chọn hoặc thêm người bạn thương để lưu giữ những điều quý giá."

Scenario: AC-08.3 - Trạng thái Lỗi kết nối khi gọi API (Error State)
  Given endpoint "/api/relatives" trả về mã lỗi HTTP 500
  When người dùng truy cập trang
  Then hiển thị thông báo: "Không thể tải danh sách người thân. Vui lòng kiểm tra kết nối."
  And có nút "Thử lại" để người dùng thực hiện lại thao tác tải dữ liệu
```

---

## 5. MA TRẬN BÀN GIAO CHO CÁC VAI TRÒ (HANDOFF CHECKLIST)

| Vai trò | File bàn giao | Trách nhiệm bắt buộc |
|---|---|---|
| **Chủ dự án (PO)** | Ticket `TASK-RELATIONSHIP-GROUPS` | Toàn bộ 3 quyết định đã được PO phê duyệt chính thức (GRP-DECISION-01, GRP-DECISION-02, GRP-DECISION-03). Không còn điểm PENDING nào. |
| **UI/UX Designer** | `docs/design/DESIGN-RELATIONSHIP-GROUPS.md` | Thiết kế layout Master-Detail 2 cột Desktop và Drill-down Mobile dựa trên `image.png`; thiết kế giao diện **Modal Quản lý nhóm quan hệ** (Danh sách, Form Thêm/Sửa, Hộp thoại Cảnh báo chặn xóa nhóm còn người theo AC-06.2, Hộp thoại Xác nhận xóa nhóm rỗng theo AC-06.1/AC-06.3). |
| **System Architect (SA)** | `docs/arch/ARCH-RELATIONSHIP-GROUPS.md` | Thiết kế CSDL mới: Bảng `RelationshipGroups (group_id, user_id, name, system_code, created_at)`; migration tự động seed 4 nhóm ban đầu cho user cũ và user mới; bỏ CHECK constraint cũ trên `Relatives.relationship_group`; thiết kế API CRUD `/api/relationship-groups` bảo đảm Tenant Isolation, kiểm tra chặn xóa nhóm còn người (`relativesCount > 0`), giữ nguyên `system_code` bất biến khi rename và xác định tính đủ điều kiện Warmth theo `systemCode = 'CLOSE_FRIEND'`. |
| **Developer** | `src/app/(app)/relationships/page.tsx` & APIs | Lập trình giao diện Master-Detail tích hợp; xây dựng API và modal CRUD nhóm theo đúng 24 AC đơn trị đã khóa; Warmth logic kiểm tra `systemCode === 'CLOSE_FRIEND'`; kiểm tra `npm run build` PASS. |
| **QA Tester** | `tests/e2e/relationship-groups.spec.ts` | Xây dựng test suite tự động kiểm tra 100% 24 kịch bản từ AC-01.1 đến AC-08.3; đặc biệt kiểm thử Tenant Isolation, kiểm tra chặn xóa nhóm còn người (bảo toàn hồ sơ người thân), kiểm tra xóa thành công nhóm mặc định khi rỗng, và kiểm tra đổi tên nhóm mặc định không làm mất gợi ý Warmth. |

---
*Tài liệu được cập nhật và kiểm soát bởi BA Memoha.*
