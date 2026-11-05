# DỰ THẢO NỘI BỘ — Chính sách quyền riêng tư Memoha

> **Chưa được duyệt pháp lý và không dùng làm chính sách công bố.** G-01/G-02 đang OPEN. Chủ sản phẩm cần điền các mục `[CẦN CHỐT]`, xác nhận nhà cung cấp/vị trí xử lý dữ liệu và nhờ tư vấn phù hợp rà soát trước khi đưa ra người dùng.

- **Phiên bản dự thảo:** 0.1 — 2026-10-28
- **Đơn vị kiểm soát dữ liệu / liên hệ:** `[CẦN CHỐT: tên pháp nhân/cá nhân, địa chỉ, email liên hệ]`
- **Ngày hiệu lực dự kiến:** `[CẦN CHỐT SAU KHI DUYỆT]`

## Dữ liệu Memoha xử lý

Theo tính năng hiện tại, tài khoản cung cấp tên hiển thị, email và mật khẩu (lưu dưới dạng hash); hệ thống tạo session và token xác minh/reset. Người dùng có thể nhập tên/biệt danh, nhóm quan hệ, sinh nhật, sở thích/điều cần tránh, ghi chú tương tác, sự kiện/người tham gia, lựa chọn nhận email và kế hoạch quà. Consent và trạng thái gửi reminder cũng được lưu. Cookie/session, thời điểm truy cập và log lỗi kỹ thuật có thể phát sinh khi vận hành.

Memoha không cần nhập danh bạ điện thoại để hoạt động. Dữ liệu người thân/bạn bè do chủ tài khoản tự nhập; cần xác định cơ sở, thông báo và quyền phù hợp trước khi beta, đặc biệt khi dữ liệu liên quan đến người chưa đủ tuổi hoặc thông tin nhạy cảm.

## Mục đích sử dụng

Tạo tài khoản; hiển thị hồ sơ, lịch/timeline; gửi reminder khi người dùng chủ động bật; quản lý cài đặt/đồng ý; lưu/xuất/xóa dữ liệu; vận hành, bảo mật và xử lý lỗi. Tùy chọn cá nhân hóa quà và email affiliate độc lập, mặc định tắt. Gợi ý sản phẩm hiện dựa trên catalog do quản trị viên nhập thủ công; không có Shopee API hoặc AI tự động trong MVP.

## Chia sẻ và bên xử lý

- Beta dự kiến chạy trên AWS, nhưng region, dịch vụ, tài khoản, subprocessors và luồng xuyên biên giới **chưa được xác nhận**.
- SMTP/Mailpit hiện là sink kiểm thử local. Nhà cung cấp gửi thư production **chưa chọn/xác minh**.
- Link affiliate được quản trị viên nhập; click chỉ là tổng đếm, thiết kế hiện tại không lưu người click. Điều này cần được xác nhận lại khi tích hợp nhà cung cấp thật.
- Không chia sẻ ghi chú hoặc tag TABOO với người dùng khác trong thiết kế beta hiện tại.

## Lưu trữ, quyền và bảo mật

- Thời hạn lưu dữ liệu chính, log, bản sao lưu, thời hạn xóa bản backup và RPO/RTO: **[CẦN CHỐT]**. Retention S3 14 ngày trong tài liệu triển khai chỉ là đề xuất, chưa chứng minh trên AWS.
- Khi tài khoản được purge, các hàng `AdminAuditLog` gắn với tài khoản đó ở vai trò người thực hiện hoặc đối tượng được xóa trong cùng giao dịch. Thư mục upload trên storage đang hoạt động được đưa vào hàng đợi dọn bất đồng bộ; việc xóa bản sao lưu và thời hạn lưu trữ vẫn **[CẦN CHỐT]**.
- Màn Cài đặt hiện hỗ trợ thay đổi lựa chọn riêng tư; người dùng có thể yêu cầu xuất hoặc xóa tài khoản. Hãy kiểm tra kết quả và lịch lưu backup trước khi công bố cam kết thời gian.
- Theo thiết kế Gift Lifecycle đang chuẩn bị triển khai, thao tác xóa riêng một người thân khi vẫn còn bất kỳ bản ghi quà liên kết nào, kể cả quà đã ẩn/lưu trữ, chỉ ẩn người thân khỏi các danh sách thông thường. Hồ sơ người thân, liên kết quà, tên người nhận lưu tại thời điểm tặng và dữ liệu liên quan vẫn nằm trong tài khoản để giữ lịch sử; chúng được đưa vào bản xuất dữ liệu và bị xóa khi xóa toàn bộ tài khoản. Khi không còn bản ghi quà liên kết mới xóa cứng người thân. Thao tác ẩn không phải là xóa dữ liệu cá nhân; nội dung này cần được rà soát cùng quy trình yêu cầu xóa và thời hạn lưu bản sao lưu trước khi công bố.
- Hệ thống có kiểm tra quyền theo tài khoản trong ứng dụng và Row-Level Security ở SQL Server; điều này không thay thế xác minh bảo mật trên hạ tầng beta.
- Quick Blur chỉ làm mờ nội dung trên màn hình trong tab hiện tại; **không mã hóa dữ liệu, khóa session hoặc thay thế đăng xuất**.

## Tuổi và yêu cầu của người dùng

MVP dự kiến cho người từ 16 tuổi; cách xác minh tuổi, xử lý người dùng 16–17 tuổi và dữ liệu người khác cần được tư vấn/phê duyệt trước khi mở beta (G-01). Kênh tiếp nhận yêu cầu truy cập, sửa, rút đồng ý, xóa hoặc khiếu nại: `[CẦN CHỐT]`.

## Các mục bắt buộc hoàn tất trước công bố

Xác định đơn vị chịu trách nhiệm, liên hệ, căn cứ/mục đích, nhà cung cấp và quốc gia xử lý, retention từng loại dữ liệu/backup/log, quy trình yêu cầu của người dùng, quy trình sự cố và ngày hiệu lực. Ghi evidence vào `docs/reports/beta-gates.json`; không đổi G-01/G-02 sang PASS chỉ dựa trên bản dự thảo này.
