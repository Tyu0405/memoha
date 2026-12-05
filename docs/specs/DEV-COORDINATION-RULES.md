# Quy Tắc Điều Phối & Chống Xung Đột 3 Developer (Multi-Dev Isolation Contract)

Áp dụng bắt buộc cho:
- **PM** (`agent-37bee3e6-bf7c-47ab-82b8-9290f0075351`) — Người điều phối & cấp khóa (Lock Coordinator)
- **Developer (Dev 1)** (`agent-1f4377dc-b5d9-4aa0-87ae-21b692333b1c`) — Core Backend, Worker, DB Schema & OpenBot Engine
- **Developer 2 (Dev 2)** (`agent-8707b70a-1739-4034-93c9-f9e28cb8bd45`) — Frontend UI, Next.js Pages/Components & Control Center UI
- **Developer 3 (Dev 3)** (`agent-6f815b11-b5b0-44a6-95e0-f053d72821b1`) — DevOps, Systemd/Docker/Tailscale Infra, Backup/Restore & Health Gate

---

## 1. Phân Vùng Sở Hữu Độc Quyền (Exclusive File & Service Ownership)

| Agent | Miền phụ trách (Primary Domain) | File / Thư mục / Service được quyền sửa mặc định | Cấm tự ý chạm vào khi chưa có khóa từ PM |
| :--- | :--- | :--- | :--- |
| **Developer (Dev 1)** | Core Backend, API Logic, DB & OpenBot Engine | `src/server/**`, `src/worker/**`, `drizzle/**`, `/opt/OpenBot/**` | `src/app/**`, `src/components/**`, `/srv/ops/control-center.py`, `docker-compose.yml` |
| **Developer 2 (Dev 2)** | Frontend UI, Next.js App & Control Center Dashboard | `src/app/**`, `src/components/**`, `ops-control/control-center.py`, `/srv/ops/control-center.py` (`:8888`) | `src/server/**`, `drizzle/**`, `/opt/OpenBot/**`, `/srv/ops/migrate-*.sh` |
| **Developer 3 (Dev 3)** | DevOps, Hạ tầng EC2/Tailscale, Scripts & Health Check | `Dockerfile*`, `docker-compose*`, `/srv/ops/migrate-*.sh`, `/etc/systemd/system/*`, Health verification | Code nghiệp vụ `src/**` hoặc tiến trình đang chạy của Dev 1 / Dev 2 |

---

## 2. Cơ Chế Khóa File & Tiến Trình Khi Giao Task (Task Lock Protocol)

Mọi task do **PM** gửi cho bất kỳ Developer nào bắt buộc phải đính kèm khối phạm vi:
1. **`ALLOWED_PATHS`**: Danh sách chính xác các file, thư mục và service mà Developer đó được phép đọc/ghi/restart trong task.
2. **`FORBIDDEN_PATHS`**: Các file, thư mục, PID hoặc service đang được Developer khác xử lý song song — **tuyệt đối không sửa, không kill, không restart**.
3. **Nguyên tắc Không Giao Chồng (Zero Overlap)**: PM không bao giờ giao 2 Developer cùng sửa 1 file hoặc cùng thao tác trên 1 systemd/docker service tại cùng một thời điểm.

---

## 3. Quy Tắc Một Đầu Mối Build / Deploy / Git (Single-Writer Gate)

1. **Không chạy song song các lệnh biến đổi toàn cục**: Tại một thời điểm chỉ **1 Developer duy nhất** (do PM chỉ định trong task) được phép chạy:
   - `git add` / `git commit` / `git push`
   - `npx drizzle-kit push` / `migrate`
   - `docker compose up -d --build` / `docker compose restart`
2. **Pre-flight Check bắt buộc**: Trước khi sửa file hoặc chạy lệnh trên EC2/Local, Developer phải kiểm tra `git status --short` (trên repo) hoặc `ps aux` (trên EC2) để chắc chắn không ghi đè hay ngắt ngang công việc của Developer khác.
3. **Single Source of Truth**: Cả 3 Developer phải đọc cùng một bản thiết kế của **SA** và **UI/UX** trong `C:\Users\Admin\OpenBot\Shared\specs\`. Không Developer nào được tự ý thay đổi cấu trúc bảng DB, tên biến `.env`, port mạng hay schema JSON trả về.
4. **Post-flight Health Gate**: Mọi thay đổi sau khi hoàn tất phải kiểm chứng `/api/health` trả `HTTP 200` (Local `http://localhost:3000/api/health` và Prod `https://memoha.giaiphapmktvn.id.vn/api/health`) trước khi báo `Status: done` cho PM.
