# Portable EC2 stack và Control Center riêng trong tailnet

**Trạng thái:** contract kiến trúc, chưa triển khai. **Ngày:** 2026-11-06. **Owner:** SA; Dev/Ops hiện thực và kiểm chứng. Phạm vi: Memoha, OpenBot, Hermes, ops portal trên một Linux host tại một thời điểm.

## 1. Quyết định và giới hạn cam kết

- Một host Linux `x86_64` chạy Docker Compose cho ứng dụng và SQL Server; systemd quản lý Tailscale, lịch backup và các tiến trình không chạy container. Không thêm Kubernetes, cluster SQL hay dịch vụ sao chép thường trực.
- Control Center (`ops-portal`) **chỉ** nhận kết nối trong tailnet. `100.74.43.13` là IP Tailscale của host hiện tại, không phải địa chỉ portable. Dùng tên DNS nội bộ của tailnet hoặc một alias DNS nội bộ làm URL lâu dài; cập nhật đích sau cutover. Không sao chép `/var/lib/tailscale` sang host thứ hai đang hoạt động: hai node dùng chung khóa có thể trùng IP/identity. [Tailscale: duplicate nodes](https://tailscale.com/docs/reference/troubleshooting/network-configuration/multiple-devices-same-100-x-ip-address).
- **RPO = 0 cho chuyển máy có kế hoạch** chỉ khi chặn mọi nguồn ghi, kết thúc job đang chạy, tạo snapshot cuối có kiểm tra, và giữ host cũ nguyên vẹn đến khi host mới được kiểm chứng. **RTO > 0** vì phải dừng ghi, chuyển dữ liệu, restore và đổi đích truy cập. Không thể cam kết “0% downtime” hoặc RPO 0 khi host cũ chết đột ngột bằng hai script và backup định kỳ. Nếu yêu cầu không gián đoạn ghi/đọc thực sự, phải thiết kế HA/replication riêng và chấp nhận thêm hạ tầng. SQL Server `SIMPLE` không hỗ trợ log backup; kiểm tra recovery model thực tế trước khi hứa PITR. [Microsoft: recovery models](https://learn.microsoft.com/en-us/sql/relational-databases/backup-restore/recovery-models-sql-server?view=sql-server-ver17).
- Hai script `export-stack.sh` và `import-stack.sh` là **interface vận hành cần Dev/Ops hiện thực**, không có sẵn trong repo. Chỉ phát hành khi inventory OpenBot/Hermes và restore drill đạt tiêu chí §7. Không tuyên bố “100% portable” trước bằng chứng đó.

## 2. Bố cục và nguồn dữ liệu chuẩn

| Đường dẫn trên host | Nội dung bền vững | Cách khôi phục |
| --- | --- | --- |
| `/srv/memoha/app` | Git checkout hoặc release bundle, Compose, Caddyfile, migrations; pin commit và image digest | Checkout/bundle đúng phiên bản, không lấy image `latest` |
| `/srv/memoha/data/mssql` | SQL Server data bind mount hiện có | **Không** chép file MDF/LDF nóng; restore từ `.bak` |
| `/srv/memoha/data/uploads` | Nội dung `uploads-data` của web/worker | Archive volume khi web/worker ngừng ghi |
| `/srv/memoha/secrets` | Các file Docker secrets từ `SECRETS_DIR`, `.env.production` | Gói kín, owner root, mode 0700/0600 |
| `/srv/openbot/{app,state,secrets}` | Binary/image/config; Agents, Memories, Shared DB, Skills, routines, attachments và dữ liệu runtime thực tế | Map **mọi** đường dẫn/volume ghi được sau inventory; giữ UID/GID và symlink hợp lệ |
| `/srv/hermes/{app,state,secrets}` | Binary/image/config; history, sessions, skills, DB và dữ liệu runtime thực tế | Map **mọi** đường dẫn/volume ghi được sau inventory |
| `/srv/ops-portal/{app,state,secrets}` | UI/backend quản trị, cấu hình, local state nếu có | Restore sau khi xác nhận host-only bind |
| `/srv/stack-ops/{systemd,cron,manifest,backups}` | Unit/timer, crontab, script, inventory/manifest và staging | Cài lại có chọn lọc; backup staging nằm trên đĩa mã hóa |

Đây là **layout đích**, không phải bằng chứng OpenBot/Hermes hiện ghi tại các path này. Trước khi code script, lập manifest runtime từ `docker compose config`, `docker inspect` mounts, `systemctl list-unit-files`, `systemctl list-timers`, `crontab -l`, process cwd/config và ứng dụng. Mọi path writable phải được phân loại và map một lần; fail closed nếu có path chưa biết. Không đóng gói cache, Docker image layer, node_modules hoặc log có thể tái tạo; giữ history, attachments, uploads, DB, khóa giải mã và config. Không dùng `docker volume prune` trong quy trình.

Memoha hiện dùng `compose.prod.yml`: SQL bind mount `${DATA_DIR}/mssql`; web/worker dùng `uploads-data`; proxy là **Caddy** với `caddy-data`/`caddy-config`, không phải Nginx. `compose.ec2.yml` hiện publish web `127.0.0.1:3000` **và** `100.74.43.13:3000`. Nếu chưa có Tailscale IP lúc Compose chạy, bind thứ hai sẽ fail; đổi sang một cơ chế sau khi Dev kiểm chứng. Nếu triển khai Nginx thay Caddy thì đưa cả config/certs/key vào manifest; không mặc định cả hai tồn tại. Backup hiện tại `deploy/backup.sh` chỉ tạo `.bak` SQL và gửi S3, chưa bảo vệ uploads, Caddy, agent state hay secrets.

## 3. Mạng và quyền truy cập

```mermaid
flowchart LR
  A[Thiết bị quản trị trong tailnet] -->|Tailscale grants| T["tailscale0 / host"]
  T -->|HTTPS nội bộ| P[Ops portal trên loopback]
  P -->|API nội bộ có xác thực| O[OpenBot / Hermes / Memoha ops]
  U[Người dùng Memoha] -->|Theo chính sách public riêng| C[Memoha Caddy]
  C --> W[Memoha web :3000]
  W --> D[(SQL private network)]
```

- **Control Center:** ứng dụng bind `127.0.0.1:<ops-port>`; host dùng `tailscale serve` để xuất HTTPS chỉ trong tailnet, hoặc reverse proxy bind đúng `tailscale0`/IP 100.x sau khi Tailscale sẵn sàng. Chọn **Serve** làm mặc định vì TLS và giới hạn tailnet có sẵn; không bật Funnel. Serve vẫn cần tailnet grants chặn nhóm không được phép. [Tailscale Serve](https://tailscale.com/docs/features/tailscale-serve), [Funnel](https://tailscale.com/docs/features/tailscale-funnel).
- Tailnet grants: chỉ nhóm operator được tới portal port và SSH admin; default deny cho user khác. Portal vẫn cần đăng nhập, RBAC, CSRF protection và audit lệnh quản trị; Tailscale là lớp mạng, không thay thế auth ứng dụng. Không đưa Docker socket vào browser/portal; backend chạy thao tác allowlist với quyền tối thiểu.
- AWS Security Group **không mở ingress TCP 22/3000/ops-port** cho public. Nếu Memoha web vẫn public, chỉ Caddy 80/443 public theo quyết định sản phẩm, tách hoàn toàn vhost/quyền khỏi portal; nếu không cần public, đóng cả 80/443. SG và UFW cùng chặn portal trên public NIC; UFW allow portal chỉ từ `tailscale0`, deny trên NIC public, kiểm tra IPv4 và IPv6. Không dựa vào UFW đơn độc vì Docker published ports có thể đi qua các chain riêng. AWS SG có hiệu lực trước host. [AWS Security Groups](https://docs.aws.amazon.com/vpc/latest/userguide/security-group-rules.html).
- `100.74.43.13` không được copy vào cấu hình portable như hằng số. Sau import, lấy `tailscale ip -4`; cập nhật alias/Serve và kiểm tra từ client tailnet. Nếu cần **giữ đúng IP cũ**, chỉ chuyển node identity sau khi host cũ đã tắt/hủy tham gia tailnet, thực hiện như runbook riêng và kiểm tra nguy cơ trùng node; không thể prewarm song song cùng identity. Đường an toàn mặc định là node mới/IP mới.

## 4. Contract `export-stack.sh`

**Input:** `--output <path>` trên storage mã hóa hoặc đích truyền an toàn; `--mode preseed|final`. **Output:** một bundle versioned gồm `manifest.json`, checksum SHA-256, SQL `.bak`, archives của dữ liệu/volumes và `restore-instructions.md`; exit nonzero nếu thiếu thành phần. Không ghi secret ra stdout/log. Chỉ root/operator chạy.

1. Preflight: dung lượng đích, Docker/SQL healthy, source commit/image digest, recovery model, mount inventory, bản sao config/secrets, unit/timer/cron và version tool; kiểm tra không có đường dẫn ghi ngoài manifest. Giữ cùng major SQL Server và tương thích CPU/OS image ở đích; SQL container hiện pin `linux/amd64`.
2. `preseed` tùy chọn khi source còn chạy: `BACKUP DATABASE [memoha] ... WITH COPY_ONLY, CHECKSUM` bằng cơ chế `deploy/backup.sh`, chuyển bulk data tới máy mới nhưng **không** xem đó là snapshot cuối; volume có ghi chỉ được pre-copy để tiết kiệm thời gian. Bản copy này không được đưa lên phục vụ.
3. `final`: đưa portal/Memoha vào maintenance/read-only, ngăn API ghi và dừng scheduler, worker, queue consumer, OpenBot/Hermes agents/routines. Chờ job in-flight kết thúc hoặc checkpoint có thể retry; xác nhận không còn writer ở SQL, uploads, Shared DB, history. Nếu nguồn ghi ngoài các process này tồn tại, fail closed. Ghi mốc cutover UTC.
4. Tạo SQL `.bak` **sau** write fence, `WITH COPY_ONLY, CHECKSUM`; chạy `RESTORE VERIFYONLY` và hash file. Tùy recovery model `FULL` có thể dùng full + log chain/tail-log, nhưng chỉ khi đã kiểm thử và chain đầy đủ; baseline tối giản là final full backup sau quiesce. Không tar trực tiếp `/srv/memoha/data/mssql`. [Microsoft: copy-only backup](https://learn.microsoft.com/en-us/sql/relational-databases/backup-restore/copy-only-backups-sql-server?view=sql-server-ver17).
5. Khi writers đã dừng, archive `uploads-data`, Caddy volume nếu có, toàn bộ state OpenBot/Hermes/portal và config/unit/timer/cron. Giữ numeric owner, permissions, symlinks; loại trừ socket, PID, cache, transient lock; không loại trừ dữ liệu không rõ nguồn gốc. Tạo checksum từng artifact và manifest (schema version, app version/image digest, DB backup info, volume list, byte count, thời điểm freeze, path map). Docker hỗ trợ archive/restore volume bằng container tạm. [Docker volumes](https://docs.docker.com/engine/storage/volumes/#back-up-restore-or-migrate-data-volumes).
6. Chuyển bundle bằng SSH/Tailscale hoặc storage mã hóa (S3 SSE-KMS); mã hóa secrets cả khi staging, giới hạn quyền đọc, không gửi bằng portal/web. Chỉ báo export thành công sau khi hash kiểm lại tại đích. Host cũ vẫn dừng ghi đến khi import được chấp nhận; khi lỗi, chọn **một** host duy nhất được phép ghi.

## 5. Contract `import-stack.sh`

**Input:** `--bundle <path>` và mapping host/IP mới. **Precondition:** host Linux mới đã cài Docker/Compose, Tailscale, có quyền giải mã; disk đủ chỗ; không có DB/volume có dữ liệu đích trùng tên. Script mặc định từ chối overwrite. Chạy lại trên đích trống hoặc cùng run-id phải idempotent; không tự xóa dữ liệu hiện có.

1. Kiểm manifest version, hash, artifact count, quyền giải mã, version SQL/image/CPU, danh sách mount; restore đúng path `/srv/*`, mode/UID/GID. Tạo Docker volumes bằng tên chính xác và archive vào volume rỗng khi ứng dụng đang dừng. Cài unit/timer/cron ở trạng thái disabled; không khởi chạy agents/job trước khi dữ liệu nhất quán.
2. Khởi động **SQL riêng** và `RESTORE DATABASE [memoha]` từ `.bak` vào path mới, kiểm `DBCC CHECKDB` phù hợp thời gian/budget, migration history và identity DB. Restore secrets trước app; cập nhật những host-specific config (DNS, SMTP callback/OAuth redirect, S3 IAM/KMS, path), không đổi auth/session signing keys nếu muốn giữ phiên đăng nhập.
3. Khởi động Memoha **một web port `:3000`** và worker chỉ sau khi migration đã áp vào DB; kiểm `GET /api/health` HTTP 200, login/read nghiệp vụ, uploads và worker job ở chế độ kiểm soát. Không dựng proxy/QA port phụ trên host test Memoha; Caddy public là hạ tầng production hiện hữu và phải được quyết định tách rõ.
4. Khởi động OpenBot/Hermes với state đã restore, kiểm số agent, memories, Shared DB, skills, histories, attachments, timers; chỉ enable scheduler khi không còn instance cũ ghi. Chạy ops-portal ở loopback, bật Tailscale Serve, tailnet grant và kiểm client được phép truy cập; kiểm public IP/IPv6 **không** vào được portal.
5. Cutover alias DNS nội bộ sang node mới, kiểm từ máy quản trị; sau chấp nhận mới tắt hẳn host cũ. Rollback chỉ mở ghi ở host cũ khi host mới chưa nhận ghi; nếu host mới đã ghi, phải đồng bộ ngược có kiểm chứng, không được tùy tiện bật hai phía.

## 6. Backup thường kỳ và bảo vệ secrets

- Duy trì `deploy/backup.sh` và `memoha-backup.timer` hiện có (hiện WorkingDirectory `/opt/memoha`, cần chuẩn hóa `/srv/memoha/app`). Bổ sung job snapshot nhất quán cho uploads, OpenBot, Hermes, portal và config; backup DB và file phải có cùng mốc quiesce hoặc cơ chế reconcile. Backup thường kỳ có RPO theo lịch, **không** tự bảo đảm RPO 0 khi crash. Giữ S3 private/versioning/SSE-KMS/checksum và restore drill; chính sách 14 ngày hiện có là của Memoha DB, cần quyết định retention cho bundle đa hệ thống theo yêu cầu sản phẩm/privacy.
- Secret files, DB backup, agent history và Shared DB đều là dữ liệu nhạy cảm. Mã hóa storage và bản truyền, phân quyền IAM/KMS tối thiểu, cấm đặt secret trong Git, manifest và logs. Export không mang theo AWS instance-role credentials; cấp role mới ở host mới. Backup khóa mã hóa/TLS private key cần cùng bảo vệ; nếu mất khóa thì không thể restore. Tailscale node key không nằm trong bundle thông thường.
- Định kỳ restore drill vào host cô lập, không phải môi trường Memoha người dùng `:3000`; không gọi drill đó là QA của ứng dụng. Ghi checksum, object key, DB backup timestamp, duration, kết quả health/tenant auth/upload/agent history và lỗi.

## 7. Cổng nghiệm thu trước khi nói “di chuyển 1 chạm”

| Cổng | Bằng chứng bắt buộc |
| --- | --- |
| Inventory | Liệt kê mọi writer và persistent path/volume của 4 hệ thống; không còn path chưa phân loại |
| Isolation | SG không có public ingress portal/SSH/SQL; UFW/tailnet grants đúng; kiểm từ ngoài tailnet bị từ chối, trong tailnet được phép; Funnel tắt |
| Consistency | Final export sau write fence; SQL backup `CHECKSUM`/`VERIFYONLY`, SHA-256; file/DB cùng mốc; source không nhận ghi sau fence |
| Restore | SQL `CHECKDB`/migration count, Memoha `/api/health` 200 trên `:3000`, authenticated read, uploads, worker; OpenBot Agents/Memories/Shared DB/Skills và Hermes History/Skills mở được |
| Cutover | Một writer duy nhất, alias/Serve tới host mới, đo RPO bằng bản ghi cuối trước fence và RTO theo phút thực tế; kiểm rollback drill |

**Điểm còn phải khảo sát trước khi Dev code:** cách OpenBot/Hermes cài và lưu state thực tế trên Linux, loại Shared DB, service manager/cron, job đang chạy, license/activation và API của ops-portal; không được suy ra từ thư mục Windows hiện tại. Nguồn repo Memoha: `compose.prod.yml`, `compose.ec2.yml`, `deploy/backup.sh`, `deploy/memoha-backup.{service,timer}`, `docs/runbooks/backup-restore.md`. Contract này không thay đổi code, DB hay production.
