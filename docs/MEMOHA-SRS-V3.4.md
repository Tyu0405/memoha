# ĐẶC TẢ YÊU CẦU PHẦN MỀM

## Memoha — Personal Relationship CRM

**Mã tài liệu:** MEMOHA-SRS-V3.4  
**Phiên bản:** 3.4 — MVP beta công khai, danh mục affiliate nhập thủ công  
**Ngày cập nhật:** 27-10-2026  
**Trạng thái:** Bản dự thảo để rà soát sản phẩm  
**Thay thế:** MEMOHA-SRS-V3.3 sau khi được duyệt  
**Tài liệu tham chiếu:** BRD Memoha; TDD Memoha v3.0; Memoha Healing Design System; [Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15](https://vanban.chinhphu.vn/?classid=1&docid=214590&pageid=27160&typegroup=) và [Nghị định 356/2025/NĐ-CP](https://vanban.chinhphu.vn/?classid=1&docid=216387&pageid=27160).

> SRS này là nguồn chuẩn cho phạm vi và hành vi sản phẩm MVP. TDD v3.0 chưa được cập nhật theo các yêu cầu mới trong tài liệu này; các mục cần đồng bộ được ghi ở Phần 7.

---

## 1. Mục tiêu và phạm vi

### 1.1 Mục tiêu sản phẩm

Memoha giúp người dùng lưu hồ sơ, sở thích, điều cần tránh, tương tác và dịp quan trọng của những người họ quan tâm; nhắc người dùng đúng lúc và gợi ý quà từ danh mục sản phẩm do quản trị viên tự nhập.

Thiết kế hướng tới cảm giác nhẹ nhàng, riêng tư và ít thao tác. Đây là công cụ cá nhân, không phải mạng xã hội hay hệ thống chia sẻ danh bạ.

### 1.2 Đối tượng và hình thức beta

- Beta có nhiều tài khoản, mở đăng ký công khai, không cần thư mời.
- Độ tuổi tối thiểu theo chính sách sản phẩm là **13 tuổi**.
- Onboarding phải có bước xác nhận tuổi và xử lý sự đồng ý phù hợp với độ tuổi, mục đích xử lý và pháp luật hiện hành. Không kích hoạt các hoạt động xử lý cần sự đồng ý bổ sung cho đến khi có đủ trạng thái đồng ý tương ứng.
- Cách xác định tuổi, xác minh người đại diện khi cần, bằng chứng cần lưu và thời hạn lưu là **điều kiện phải được rà soát pháp lý trước khi mở đăng ký công khai**. Chỉ thu thập ngày sinh hoặc giấy tờ nếu được xác định là cần thiết.
- Mỗi hồ sơ, ghi chú, sự kiện, sở thích và kế hoạch quà chỉ chủ tài khoản tạo ra mới xem được. Beta không có chia sẻ hồ sơ giữa các tài khoản.

### 1.3 Trong phạm vi MVP

1. Đăng nhập bằng Google OAuth; đăng ký công khai từ 13 tuổi theo luồng tuổi và đồng ý đã được duyệt.
2. Dashboard, hồ sơ quan hệ, ghi chú tương tác nhanh, lịch/sự kiện và dòng thời gian cá nhân.
3. Hỗ trợ ngày dương lịch và ngày âm lịch Việt Nam; gửi email nhắc lịch có thể bật/tắt.
4. Kế hoạch quà cá nhân không có trường ngân sách và lịch sử quà đã tặng.
5. Đề xuất từ danh mục quà do quản trị viên nhập thủ công. Link affiliate là bắt buộc; link sản phẩm gốc là tùy chọn.
6. Trang quản trị tối giản để thêm, sửa, bật/tắt sản phẩm và xem tổng lượt nhấp theo sản phẩm.
7. Xuất dữ liệu, xóa tài khoản, chính sách riêng tư và các lựa chọn đồng ý cần thiết.

### 1.4 Ngoài phạm vi MVP

- AI quét TikTok/YouTube, thu thập xu hướng hoặc tự tạo nội dung sản phẩm.
- AI tự gắn thẻ sở thích/kiêng kỵ hoặc tự xuất bản sản phẩm.
- API Shopee/TikTok để tự sinh link affiliate; quản trị viên tự dán affiliate link có sẵn.
- Bot tự kiểm tra tồn kho, giá, HTTP status hoặc tự ẩn link lỗi.
- Bản đồ nhu cầu sở thích, bảng xếp hạng quà trong kế hoạch hoặc báo cáo dựa trên dữ liệu hồ sơ riêng của người dùng.
- Chia sẻ hồ sơ giữa người dùng; danh bạ xã hội; nhắn tin trong ứng dụng.
- Đăng nhập mật khẩu, TOTP/2FA, SMS, Zalo OA/ZNS và ứng dụng native.
- Theo dõi ngân sách hoặc chi phí quà tặng.

### 1.5 Thuật ngữ

| Thuật ngữ | Định nghĩa |
|---|---|
| Hồ sơ quan hệ | Hồ sơ cá nhân mà một người dùng tạo để ghi nhớ thông tin về người thân, bạn bè hoặc người yêu. |
| Sở thích | Điều người dùng ghi nhận là người trong hồ sơ quan tâm hoặc thích. |
| Điều cần tránh | Thông tin người dùng muốn nhớ khi lên kế hoạch; có thể chứa dữ liệu sức khỏe như dị ứng nên cần bảo vệ như dữ liệu riêng tư. |
| Tương tác | Cuộc gặp, cuộc gọi hoặc ghi chú hỏi thăm đã xảy ra; không bao gồm sự kiện tương lai chưa hoàn thành. |
| Danh mục quà | Sản phẩm công khai do quản trị viên nhập thủ công, có link affiliate được cung cấp sẵn. |
| Zero-Budget | Không yêu cầu người dùng nhập hoặc theo dõi ngân sách quà; không có nghĩa sản phẩm hay hạ tầng không phát sinh chi phí. |
| Quick Blur | Biện pháp che nội dung trên màn hình khi người dùng chủ động bật; không thay thế xác thực, phân quyền hay mã hóa. |

---

## 2. Mô tả tổng quan

### 2.1 Vai trò

| Vai trò | Quyền |
|---|---|
| Người dùng | Quản lý dữ liệu thuộc tài khoản mình; xem đề xuất quà công khai; quản lý đồng ý, xuất hoặc yêu cầu xóa dữ liệu. |
| Quản trị viên danh mục | Quản lý sản phẩm và affiliate link; xem tổng lượt nhấp theo sản phẩm. Không có màn hình hoặc API để xem hồ sơ, ghi chú, thẻ, lịch hay kế hoạch quà riêng của người dùng. |

Quyền quản trị ứng dụng không đồng nghĩa với quyền vận hành máy chủ hoặc cơ sở dữ liệu. Quyền vận hành hạ tầng phải được giới hạn, ghi nhận và quản lý riêng trong TDD.

### 2.2 Bản đồ màn hình MVP

| Mã | Màn hình | Nội dung chính |
|---|---|---|
| SCR-U01 | Góc bình yên | Sự kiện sắp tới, lời nhắc nhẹ nhàng, người cần hỏi thăm và Quick Note. |
| SCR-U02 | Mối quan hệ | Hồ sơ theo 4 nhóm, sở thích, điều cần tránh, ghi chú riêng và Quick Blur. |
| SCR-U03 | Lịch và dòng thời gian | Lịch âm/dương, sự kiện có nhiều người tham gia, tương tác đã xảy ra và trạng thái nhắc. |
| SCR-U04 | Kế hoạch và lịch sử quà | Quà theo trạng thái IDEA/ORDERED/READY/GIVEN; không có ngân sách. |
| SCR-U05 | Gợi ý quà | Sản phẩm phù hợp, lý do gợi ý, nhãn affiliate và hành động lưu kế hoạch hoặc mở link. |
| SCR-A01 | Quản lý danh mục quà | CRUD sản phẩm thủ công, gắn nhóm/thẻ, nhập link affiliate, nhập link gốc tùy chọn, bật/tắt sản phẩm, tổng lượt nhấp. |

### 2.3 Nguyên tắc vận hành dữ liệu

- Dữ liệu cá nhân được cô lập theo user_id ở mọi thao tác đọc và ghi.
- Không dùng dữ liệu hồ sơ, ghi chú hoặc thẻ của người dùng để tạo báo cáo quản trị trong MVP.
- Dữ liệu từ Google chỉ dùng cho xác thực và địa chỉ email đã được người dùng cho phép dùng để nhận thông báo; Memoha không đọc hộp thư Gmail.
- Thẻ điều cần tránh có thể chứa thông tin sức khỏe. Chỉ dùng để phục vụ chính tài khoản đó; không đưa vào email nhắc, affiliate URL, log phân tích hoặc công cụ AI trong MVP.
- Email nhắc sự kiện là thông báo dịch vụ. Nội dung tiếp thị/gợi ý affiliate qua email chỉ được gửi khi người dùng bật lựa chọn riêng tương ứng.

---

## 3. Yêu cầu chức năng

### 3.1 Tài khoản, tuổi, đồng ý và quyền riêng tư

**FR-01 — Đăng ký công khai và xác thực**

- Người dùng có thể đăng nhập/đăng ký bằng Google OAuth.
- Luồng đăng ký phải chặn tài khoản khai báo dưới 13 tuổi.
- Luồng cho người dùng từ 13 đến 17 tuổi phải thực hiện bước đồng ý/xác minh người đại diện nếu kết quả rà soát pháp lý yêu cầu.
- Memoha lưu phiên bản thông báo/chính sách, mục đích đồng ý, thời điểm và trạng thái rút lại. Chỉ lưu bằng chứng tối thiểu cần thiết.
- Không yêu cầu quyền truy cập Gmail mailbox. Không yêu cầu mật khẩu Memoha hoặc 2FA trong MVP.

**FR-02 — Cài đặt riêng tư và lựa chọn affiliate**

- Dữ liệu người dùng mặc định là riêng tư theo tài khoản.
- Người dùng có thể bật/tắt email nhắc dịch vụ độc lập với lựa chọn nhận gợi ý/tiếp thị affiliate.
- Đồng ý cho xử lý dữ liệu để cá nhân hóa gợi ý affiliate phải tách biệt, giải thích rõ và mặc định tắt. Người dùng có thể rút lại trong Cài đặt; khi tắt, không dùng thẻ hồ sơ của họ để cá nhân hóa quà.
- Người dùng vẫn có thể duyệt danh mục quà chung khi không bật cá nhân hóa.

**FR-03 — Quick Blur**

- Nút trên giao diện bật/tắt che nội dung nhạy cảm hiển thị như tên, biệt danh và ghi chú.
- Quick Blur áp dụng đồng nhất trên các màn hình chính và không làm thay đổi dữ liệu đã lưu.
- Màn hình giải thích ngắn rằng Quick Blur chỉ che giao diện, không khóa phiên đăng nhập.

**FR-04 — Xuất và xóa dữ liệu**

- Người dùng có thể yêu cầu xuất các dữ liệu thuộc tài khoản mình ở dạng JSON; dữ liệu dạng bảng có thể xuất CSV.
- Người dùng có thể yêu cầu xóa tài khoản và dữ liệu liên kết. Giao diện phải cho biết dữ liệu nào sẽ bị xóa, dữ liệu nào còn lưu trong bản sao lưu theo chính sách lưu giữ đã công bố, và khi nào việc xóa hoàn tất.
- Xóa một hồ sơ phải xử lý dữ liệu phụ thuộc theo quy tắc nhất quán: thẻ, ghi chú, người tham gia sự kiện và kế hoạch quà gắn với hồ sơ đó.

### 3.2 Hồ sơ, thẻ và tương tác

**FR-05 — Hồ sơ quan hệ**

- Tạo, xem, sửa, xóa hồ sơ gồm tên, biệt danh tùy chọn, nhóm quan hệ, ghi chú riêng và ngày sinh nếu người dùng muốn lưu.
- Bốn nhóm cố định: Gia đình, Người thương, Bạn thân, Bạn bè.
- Quan hệ bắc cầu được lưu trong nhóm Bạn bè; người giới thiệu là trường riêng, không ghép vào ghi chú tự do.
- Hồ sơ chỉ thuộc tài khoản tạo hồ sơ.

**FR-06 — Sở thích và điều cần tránh**

- Mỗi hồ sơ có thể có nhiều thẻ LIKE (sở thích) và TABOO (điều cần tránh).
- Người dùng có thể thêm, sửa, xóa thẻ; thẻ TABOO được hiển thị nổi bật nhưng dùng màu và nội dung không gây cảm giác trách phạt.
- Không suy luận hoặc tự tạo thẻ về một người. Quản trị viên danh mục không xem được thẻ của hồ sơ.

**FR-07 — Ghi chú tương tác nhanh**

- Người dùng có thể chọn hồ sơ, loại tương tác/thẻ và nhập ghi chú từ Dashboard hoặc hồ sơ.
- Luồng Quick Note có tối đa 3 thao tác chạm chính, không tính thao tác nhập văn bản, và hoàn tất trong 15 giây ở bài kiểm tra khả dụng.
- Khi ghi nhận tương tác đã xảy ra, hệ thống cập nhật ngày tương tác gần nhất của hồ sơ.
- Ghi chú được lưu theo chủ tài khoản và không gửi qua email mặc định.

### 3.3 Sự kiện, dòng thời gian và nhắc lịch

**FR-08 — Sự kiện và người tham gia**

- Tạo, xem, sửa, xóa sự kiện; sự kiện có thể gắn với không, một hoặc nhiều hồ sơ thuộc cùng tài khoản.
- Khi thêm người tham gia, giao diện hiển thị các thẻ TABOO hiện tại để chủ tài khoản tham khảo; không sao chép thẻ thành dữ liệu công khai hay gửi qua email.
- Sự kiện tương lai không được tính là tương tác gần nhất cho đến khi người dùng đánh dấu đã diễn ra hoặc tạo ghi chú tương tác.

**FR-09 — Timeline**

- Timeline hiển thị ghi chú tương tác và sự kiện đã diễn ra theo thời gian, có thể lọc theo hồ sơ.
- Mục timeline chỉ hiển thị cho chủ tài khoản. Có trạng thái rỗng khi chưa có tương tác.
- Hình thức đường cong, ảnh và hiệu ứng chuyển động là yêu cầu thẩm mỹ; việc nghiệm thu dựa trên khả năng đọc, điều hướng và hiển thị responsive, không chấm theo tiêu chí chủ quan như “mềm mại”.

**FR-10 — Nhắc mối quan hệ cần chăm sóc**

- Dashboard hiển thị gợi ý hỏi thăm khi hồ sơ thuộc nhóm Bạn thân chưa có tương tác trong hơn 30 ngày.
- Ngày tương tác được tính từ lần tương tác đã ghi nhận gần nhất; sự kiện tương lai không làm mới bộ đếm.
- Mỗi gợi ý có thể đóng hoặc bỏ qua; không dùng màu đỏ, chữ “quá hạn” hoặc ngôn từ gây tội lỗi.
- Các nhóm khác không bị gắn trạng thái nguội lạnh trong MVP.

**FR-11 — Ngày dương lịch, ngày âm lịch và lặp hằng năm**

- Hồ sơ và sự kiện hỗ trợ ngày dương lịch và ngày âm lịch Việt Nam theo múi giờ Asia/Ho_Chi_Minh.
- Dữ liệu ngày âm phải lưu ngày, tháng và cờ tháng nhuận; không chỉ lưu chuỗi hiển thị.
- Sự kiện khai báo rõ một lần, lặp hằng năm theo dương lịch hoặc lặp hằng năm theo âm lịch.
- Nếu ngày âm là ngày 30 nhưng tháng đích chỉ có 29 ngày, ngày nhắc dùng ngày cuối tháng đó.
- Nếu sinh nhật được ghi ở tháng nhuận nhưng năm đích không có tháng nhuận tương ứng, dùng tháng thường cùng số; giao diện cho người dùng biết quy tắc này.

**FR-12 — Lịch gửi và chống gửi trùng**

- Email nhắc mặc định tắt cho đến khi người dùng chủ động bật trong onboarding hoặc Cài đặt; người dùng có thể tắt bất cứ lúc nào.
- Mốc nhắc mặc định là 14, 7 và 1 ngày trước sự kiện, chạy theo giờ Việt Nam lúc 08:00.
- Mỗi lần lặp của sự kiện được nhận diện bằng ngày diễn ra cụ thể và mốc nhắc. Gửi lại do lỗi không được tạo email trùng cho cùng một sự kiện, ngày diễn ra và mốc.
- Lỗi gửi được ghi nhận để thử lại có giới hạn; trạng thái nhắc thể hiện được gửi, đang chờ, thất bại hoặc đã tắt.

**FR-13 — Nội dung email**

- Email nhắc dịch vụ chỉ chứa thông tin tối thiểu cần thiết, có đường dẫn quay lại Memoha và không chứa ghi chú riêng tư hoặc thẻ TABOO.
- Email có lựa chọn quản lý/tắt nhắc lịch.
- Không chèn CTA affiliate vào email dịch vụ khi người dùng chưa bật lựa chọn affiliate email riêng.
- Việc gửi email phụ thuộc nhà cung cấp SMTP/API đã cấu hình; không cam kết dịch vụ gửi email luôn miễn phí.

### 3.4 Quà tặng và affiliate

**FR-14 — Kế hoạch và lịch sử quà**

- Người dùng tạo kế hoạch quà gắn với một hồ sơ; hồ sơ nhận quà là bắt buộc.
- Trạng thái: IDEA, ORDERED, READY, GIVEN.
- Khi chuyển sang GIVEN, ghi nhận ngày/năm tặng và phản hồi tùy chọn; có thể xem lịch sử để tránh gợi ý lặp lại.
- Không có trường ngân sách, chi phí hoặc mục tiêu chi tiêu.

**FR-15 — Quản trị danh mục quà thủ công**

- Chỉ quản trị viên được tạo/sửa/bật/tắt sản phẩm công khai.
- Form sản phẩm gồm tên, mô tả tùy chọn, ảnh tùy chọn, nền tảng, nhóm người nhận, thẻ LIKE phù hợp, thẻ TABOO cần loại trừ, affiliate link và link gốc tùy chọn.
- Affiliate link là bắt buộc để xuất bản; link gốc chỉ dùng nội bộ để đối chiếu và có thể để trống.
- Người quản trị tự tạo affiliate link bên ngoài Memoha rồi dán vào form. MVP không gọi Shopee/TikTok API để tạo hoặc biến đổi link.
- Chỉ chấp nhận URL HTTPS hợp lệ thuộc nền tảng/host đã được quản trị viên cho phép. Link không hợp lệ không được xuất bản.
- Sản phẩm có thể chuyển sang không khả dụng thủ công. MVP không xác nhận tồn kho hoặc giá tự động.

**FR-16 — Gợi ý quà**

- Khi người dùng chọn một hồ sơ, Memoha có thể hiển thị sản phẩm công khai khớp sở thích, nhóm quan hệ hoặc dịp; chỉ cá nhân hóa từ thẻ khi người dùng đã đồng ý riêng.
- Mọi sản phẩm khớp thẻ TABOO của hồ sơ đều bị loại khỏi kết quả, kể cả nhóm gợi ý dự phòng.
- Nếu không có kết quả khớp, hệ thống có thể hiển thị sản phẩm chung theo dịp/nhóm quan hệ nếu không vi phạm TABOO; nếu không có thì hiển thị trạng thái rỗng hữu ích.
- Gợi ý hiển thị lý do ngắn dựa trên dữ liệu sản phẩm công khai, không đưa tên/ghi chú hồ sơ vào hệ thống affiliate.
- Người dùng có thể lưu sản phẩm vào kế hoạch quà hoặc mở trang bán hàng.

**FR-17 — Công khai affiliate và đo lượt nhấp**

- Mọi hành động mở link affiliate có nhãn dễ thấy “Liên kết tiếp thị”.
- Thống kê MVP chỉ đếm lượt mở theo mã sản phẩm để chủ sản phẩm đánh giá danh mục; không lưu tên người dùng, hồ sơ nhận quà hoặc ghi chú cùng lượt nhấp.
- Affiliate URL và tracking parameter chỉ dùng mã sản phẩm/chiến dịch; không chứa user_id, relative_id, email, sở thích hoặc ghi chú.
- Hệ thống không được chuyển dữ liệu hồ sơ sang sàn thương mại điện tử.

---

## 4. Yêu cầu phi chức năng

**NFR-01 — Cô lập dữ liệu**

- Với mọi API đọc/ghi dữ liệu cá nhân, server phải xác minh quyền sở hữu theo tài khoản hiện tại; không tin user_id do client gửi lên.
- Admin app role không được đọc hồ sơ, thẻ, sự kiện, ghi chú, kế hoạch quà hoặc đồng ý của người dùng. Beta không cung cấp view tổng hợp từ các dữ liệu này.
- Tiêu chí nghiệm thu: truy cập chéo ID giữa hai tài khoản bị từ chối ở cả API và giao diện; thao tác CRUD của tài khoản A không làm thay đổi dữ liệu tài khoản B.

**NFR-02 — Bảo vệ dữ liệu khi truyền và lưu**

- Kết nối trình duyệt tới dịch vụ dùng TLS 1.2 trở lên.
- Dữ liệu lưu trữ và bản sao lưu phải được mã hóa bằng cơ chế nền tảng được triển khai; khóa không nằm trong mã nguồn hoặc database backup.
- Tài khoản ứng dụng database theo nguyên tắc đặc quyền tối thiểu; tài khoản migration/vận hành tách khỏi tài khoản runtime.
- Quick Blur không được mô tả như một cơ chế bảo mật dữ liệu.

**NFR-03 — Tối thiểu hóa và minh bạch**

- Chính sách riêng tư nêu loại dữ liệu, mục đích, thời hạn lưu, nhà cung cấp xử lý, luồng xuyên biên giới nếu có, quyền rút đồng ý/xóa và địa chỉ liên hệ.
- Đồng ý nhận affiliate cá nhân hóa tách khỏi điều khoản sử dụng và có thể rút lại.
- Log ứng dụng không ghi nội dung ghi chú, thẻ TABOO, token OAuth, mật khẩu ứng dụng hoặc affiliate secret.
- Giao diện nhắc người dùng chỉ nhập thông tin cần thiết về người khác.

**NFR-04 — Khả dụng và truy cập**

- Giao diện responsive từ chiều rộng 360 px đến desktop.
- Thao tác chính có thể dùng bàn phím; trạng thái không chỉ được phân biệt bằng màu.
- Tỷ lệ tương phản chữ thường tối thiểu 4.5:1; chữ lớn và thành phần giao diện tối thiểu 3:1.
- Cặp màu tham chiếu: charcoal #2C3531 trên vanilla #FAF8F5; deep sage #3A4F40 trên sage light #EBF2ED; deep terracotta #8A4635 trên peach light #FDF1EE. Sage/terracotta sáng chỉ dùng làm nền/trang trí, không làm màu chữ nhỏ trên nền sáng.

**NFR-05 — Hiệu năng**

- Trên môi trường nghiệm thu với 20 phiên người dùng đồng thời và bộ dữ liệu mẫu 50 hồ sơ, 500 ghi chú, 200 sự kiện mỗi tài khoản: API đọc/ghi nội bộ có p95 không quá 800 ms, không tính Google OAuth và nhà cung cấp email.
- Dashboard đạt LCP p75 không quá 2.5 giây trên cấu hình kiểm thử mobile được ghi lại trong biên bản nghiệm thu.
- Tác vụ gửi email chạy nền; thời gian phản hồi thao tác người dùng không phụ thuộc thời gian phản hồi SMTP/API.

**NFR-06 — Tính nhất quán**

- Ghi nhận ReminderDeliveries phải duy nhất theo event_id + occurrence_date + offset_days.
- Việc xóa hồ sơ phải không để lại ghi chú, thẻ hoặc kế hoạch quà có thể truy cập được.
- Trạng thái sản phẩm không khả dụng không xuất hiện trong gợi ý mới.

**NFR-07 — Khôi phục và vòng đời dữ liệu**

- Trước beta phải xác định lịch sao lưu, thời gian lưu bản sao lưu, cách khôi phục và quy trình hoàn tất xóa theo chính sách đã công bố.
- Thao tác xuất/xóa phải có phản hồi trạng thái rõ ràng; lỗi không được báo thành công giả.

---

## 5. Ràng buộc và phụ thuộc

### 5.1 Ràng buộc đã chọn

- CSDL theo tài liệu kỹ thuật hiện tại: Microsoft SQL Server 2022.
- Môi trường phát triển/triển khai được đóng gói Docker; chi tiết hình ảnh, secrets, migration, reverse proxy và cấu hình AWS thuộc TDD.
- Không ghi cứng giả định “chi phí vận hành 0 đồng”. Nhà cung cấp email, lưu trữ, tên miền và hạ tầng có thể phát sinh phí.
- Không lưu ngân sách/chi phí quà.

### 5.2 Phụ thuộc MVP

- Google OAuth cho đăng nhập.
- Nhà cung cấp SMTP hoặc API email do chủ sản phẩm cấu hình.
- Affiliate link do quản trị viên tạo thủ công tại nền tảng affiliate mà họ tham gia.
- Danh mục sản phẩm do quản trị viên duy trì.
- Không phụ thuộc API Shopee/TikTok, API AI hoặc crawler trong MVP.

### 5.3 Điều kiện trước khi mở beta công khai

1. Rà soát pháp lý cho đăng ký từ 13 tuổi, phân loại người chưa thành niên, phương thức đồng ý/xác minh người đại diện khi áp dụng, và bằng chứng cần lưu.
2. Hoàn tất chính sách riêng tư, điều khoản sử dụng, cơ chế rút đồng ý, xuất và xóa dữ liệu.
3. Chốt nội dung/đối tượng của lựa chọn đồng ý affiliate và cách tắt nhận email tiếp thị.
4. Kiểm tra bảo mật phân quyền liên tài khoản và xác nhận dữ liệu profile không xuất hiện trong log hoặc tracking link.
5. Xác nhận chương trình affiliate đã duyệt tài khoản và các link được phép sử dụng.

---

## 6. Mô hình dữ liệu logic và quy tắc

Tên bảng giữ theo TDD hiện có; tên cột chuẩn hóa dạng snake_case. TDD phải bổ sung các thực thể còn thiếu trước khi triển khai.

| Thực thể | Dữ liệu và quy tắc bắt buộc |
|---|---|
| Users | Định danh, email, tên hiển thị, Google ID, trạng thái tài khoản và thời điểm tạo/cập nhật. Không cần password_hash hay TOTP trong MVP. |
| ConsentRecords | Tài khoản, mục đích, phiên bản thông báo/chính sách, thời điểm đồng ý/rút lại và metadata tối thiểu của xác nhận người đại diện nếu cần. |
| Relatives | user_id sở hữu; tên/biệt danh; ghi chú riêng; relationship_group; introduced_by_note; ngày sinh dương hoặc lunar_day/lunar_month/lunar_is_leap_month; last_contact_date. |
| RelativeTags | relative_id; tag_type chỉ nhận LIKE hoặc TABOO; nội dung; thời điểm tạo. |
| SchedulesEvents | user_id; tiêu đề; loại sự kiện; recurrence_type; ngày dương hoặc ngày âm có cờ tháng nhuận; địa điểm tùy chọn; trạng thái. |
| EventParticipants | Nối một sự kiện với 0..n hồ sơ. Mọi hồ sơ tham gia phải thuộc cùng user_id với sự kiện. |
| InteractionNotes | user_id; relative_id; loại tương tác; thời điểm đã xảy ra; nội dung riêng tư; event_id tùy chọn. |
| ReminderDeliveries | event_id; occurrence_date; offset_days chỉ nhận 14/7/1; trạng thái; thời điểm gửi. Có unique key trên event_id + occurrence_date + offset_days. |
| UserGifts | user_id; relative_id bắt buộc; gift_name; gift_status; target_occasion; direct_product_url tùy chọn; given_at/year và reaction_note tùy chọn. Không có budget/cost. |
| CatalogGifts | Tên/mô tả/ảnh; nền tảng; nhóm và thẻ phù hợp; thẻ TABOO loại trừ; affiliate_url bắt buộc; original_url tùy chọn; trạng thái hoạt động; tổng lượt nhấp. |

### 6.1 Quy ước enum sản phẩm

- relationship_group: Gia đình, Người thương, Bạn thân, Bạn bè.
- tag_type: LIKE, TABOO.
- gift_status: IDEA, ORDERED, READY, GIVEN.
- reminder offset: 14, 7, 1 ngày.
- TDD phải định nghĩa event recurrence và loại sự kiện tương thích với yêu cầu lặp ngày âm/dương.

---

## 7. Ma trận truy vết và nghiệm thu MVP

| Yêu cầu | Màn hình | Tiêu chí nghiệm thu |
|---|---|---|
| FR-01 | Đăng ký | Đăng nhập Google hoạt động; dưới 13 bị chặn; trường hợp cần đồng ý bổ sung chưa đủ trạng thái thì không kích hoạt xử lý liên quan; không xin quyền đọc Gmail. |
| FR-02–04 | Cài đặt, toàn hệ thống | Hồ sơ mặc định riêng tư; lựa chọn affiliate tắt/bật/rút được độc lập; Quick Blur chỉ che UI; xuất/xóa cho biết trạng thái và phạm vi. |
| FR-05–06 | SCR-U02 | CRUD hồ sơ và thẻ hoạt động; nhóm chỉ nhận 4 giá trị; tài khoản khác và admin không đọc được. |
| FR-07 | SCR-U01, SCR-U02 | Bài kiểm tra khả dụng hoàn tất ghi nhanh trong 15 giây và tối đa 3 thao tác chạm chính; lưu xong cập nhật lần tương tác gần nhất. |
| FR-08–09 | SCR-U03 | Một sự kiện gắn được nhiều hồ sơ cùng tài khoản; không thể gắn hồ sơ tài khoản khác; timeline lọc theo hồ sơ và không hiển thị dữ liệu người dùng khác. |
| FR-10 | SCR-U01 | Chỉ Bạn thân quá 30 ngày từ tương tác đã ghi nhận mới hiện gợi ý; có thể đóng/bỏ qua. |
| FR-11 | SCR-U02, SCR-U03 | Bộ ca kiểm thử lịch âm/dương bao gồm năm nhuận, tháng thiếu, tháng nhuận và ngày 30 rơi vào tháng 29 ngày. |
| FR-12–13 | SCR-U03, Cài đặt, email | Mỗi occurrence gửi tối đa một email cho mỗi offset; email có thể tắt; không chứa ghi chú/TABOO; nội dung affiliate bị ẩn nếu chưa bật lựa chọn affiliate email riêng. |
| FR-14 | SCR-U04 | Người dùng tạo/cập nhật đủ 4 trạng thái, chuyển sang GIVEN và xem lịch sử; dữ liệu không có budget/cost. |
| FR-15 | SCR-A01 | Quản trị viên nhập được affiliate URL bắt buộc và original URL tùy chọn; URL sai không thể xuất bản; có thể tắt sản phẩm. |
| FR-16–17 | SCR-U05 | TABOO luôn loại sản phẩm; có gợi ý chung hoặc empty state; CTA có nhãn affiliate; click chỉ tăng tổng theo sản phẩm và không gửi ID cá nhân sang bên ngoài. |
| NFR-01–03 | Toàn hệ thống | Kiểm thử chéo hai tài khoản; admin role không đọc dữ liệu cá nhân; rà soát không có ghi chú, token hay thẻ nhạy cảm trong log/tracking link. |
| NFR-04–07 | Toàn hệ thống | Kiểm tra responsive/keyboard/contrast; đo hiệu năng theo cấu hình ghi lại; kiểm tra quy trình backup, restore, export và delete. |

---

## 8. Các việc phải đồng bộ trong TDD trước khi code

Tài liệu TDD v3.0 hiện có các điểm chưa phù hợp với SRS này. Chưa coi các mục dưới đây là đã triển khai:

1. Chọn một cách đặt tên nhất quán; giữ tên bảng hiện có và dùng snake_case cho cột.
2. Thêm EventParticipants, InteractionNotes, ReminderDeliveries và ConsentRecords.
3. Thêm dữ liệu ngày âm có cờ tháng nhuận và cách biểu diễn sự kiện lặp hằng năm.
4. Đổi UserGifts.relative_id thành bắt buộc; bỏ các cột/trạng thái không dùng trong MVP.
5. Bỏ luồng tạo affiliate URL bằng Shopee API; thay bằng affiliate_url nhập thủ công bắt buộc và original_url tùy chọn.
6. Bỏ AI crawler, thống kê tag/ý tưởng quà và bot link health khỏi MVP.
7. Rà soát lại predicate RLS trong TDD: biểu thức hiện tại có nhánh có thể cho phép truy cập rộng; phải kiểm tra fail-closed và áp dụng cho mọi bảng dữ liệu cá nhân.
8. Tách credentials runtime/migration, không dùng SA cho ứng dụng, không publish cổng SQL Server ra Internet, và không đặt secrets trong tài liệu cấu hình.
9. Chọn một nguồn schema/migration duy nhất; không trộn DDL thủ công với quy trình Prisma db push chưa được định nghĩa rõ.
10. Xác định phiên bản runtime và license SQL Server hợp lệ cho môi trường production.

---

## 9. Hướng mở rộng sau MVP

Chỉ xem xét sau khi luồng beta và affiliate thủ công hoạt động ổn định:

- AI gợi ý tag từ mô tả sản phẩm công khai; quản trị viên xem và duyệt trước khi lưu.
- Trợ lý nghiên cứu xu hướng từ nguồn được phép sử dụng; không tự thu thập dữ liệu nền tảng khi chưa xác minh quyền truy cập.
- API affiliate hoặc nhà cung cấp tracking sau khi xác minh điều kiện chương trình, quyền API, chi phí và điều khoản.
- Báo cáo nhu cầu tổng hợp chỉ sau khi có mục đích, ngưỡng ẩn danh và đánh giá nguy cơ tái nhận dạng.

AI trong tương lai không được tự tạo hoặc suy luận dữ liệu nhạy cảm về người trong hồ sơ, không tự xuất bản sản phẩm và không gửi dữ liệu riêng tư sang nhà cung cấp AI nếu chưa có căn cứ và lựa chọn đồng ý phù hợp.
