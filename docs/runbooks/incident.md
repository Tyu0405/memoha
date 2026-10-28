# Runbook xử lý sự cố beta

## Mở đăng ký công khai

Không bật `PUBLIC_SIGNUP_ENABLED` khi còn gate OPEN. Chạy `npm run beta:check` từ source release; chỉ sau khi lệnh PASS và owner đã rà soát đủ evidence mới đặt `PUBLIC_SIGNUP_ENABLED=true` trong Compose env rồi rollout. Cờ mặc định là false và Better Auth cũng chặn request trực tiếp tới signup API.

## 1. Web hoặc SQL không khỏe

1. Kiểm tra `GET /api/health`, `docker compose ps` và log service trong khung thời gian xảy ra sự cố.
2. Không chép request body, ghi chú cá nhân, TABOO, cookie, token hoặc affiliate query vào ticket/chat.
3. Nếu do release mới, dùng image digest trước đó theo `deploy/release.sh`; không chạy down migration.
4. Nếu database hỏng hoặc dữ liệu không nhất quán, giữ nguyên volume và liên hệ owner vận hành trước khi restore.

## 2. Khôi phục dữ liệu

1. Xác nhận snapshot/backup và checksum trong S3; không ghi đè DB hiện tại.
2. Thực hiện `deploy/restore-drill.sh` lên DB tạm và đối chiếu schema/migration count.
3. Chỉ chuyển traffic sau khi owner chấp thuận và đã ghi lại thời điểm, checksum, thời lượng cùng phạm vi mất dữ liệu.
4. Tham chiếu `docs/runbooks/backup-restore.md`; mục tiêu RPO/RTO chưa được coi là đạt cho đến khi AWS drill thật thành công.

## 3. Email ở trạng thái UNKNOWN

- Không retry tự động trạng thái UNKNOWN: nhà cung cấp có thể đã nhận thư trước khi kết nối timeout.
- Đối chiếu provider message id / event log đã được khử dữ liệu; không ghi địa chỉ người nhận hoặc nội dung reminder vào báo cáo công khai.
- Theo dõi G-04 trước khi bật email production.

## 4. Phát hiện rò rỉ dữ liệu/credential

1. Hạn chế quyền truy cập log và rotate credential bị lộ qua SSM/nhà cung cấp tương ứng.
2. Giữ bằng chứng đã khử dữ liệu và thời gian; không sao chép nội dung cá nhân vào log mới.
3. Đánh giá ảnh hưởng cùng cố vấn pháp lý, thông báo người liên quan theo quy định đã được duyệt và cập nhật G-01/G-02.
