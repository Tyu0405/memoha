# ARCH-STARRY-NIGHT-DATES — Kiến trúc & API Contract

- **Dự án:** Memoha Personal CRM
- **Căn cứ nghiệp vụ:** [`PRD-STARRY-NIGHT-DATES.md`](PRD-STARRY-NIGHT-DATES.md) v1.0.0, APPROVED, 40 AC, 05/11/2026
- **Trạng thái:** Contract kỹ thuật đề xuất cho Developer; migration V026 chưa được tạo hoặc áp dụng.
- **Phạm vi:** Tài liệu kiến trúc duy nhất trong task này. Không sửa code/schema hiện tại, không chạy migration/DB/test, không dựng web server. Mọi phát triển và QA sau này dùng cùng ứng dụng tại `:3000`; không tạo server/port QA thứ hai.

## 1. Kết luận kiến trúc

Dùng aggregate cha–con trong SQL Server: `dbo.DateJourneys` → `dbo.JourneyStops` → các bảng quan hệ participants, gift links và media. API luôn lấy `user_id` từ actor đã xác thực; mọi truy vấn SQL chạy trong `withUserContext` và chịu RLS `dbo.TenantAccess`. Không đưa tổng chi phí hay file upload vào một dịch vụ riêng.

Bầu trời sao dùng **SVG thuần + Framer Motion hiện có**. Dữ liệu cuộc hẹn/chặng là nút và đường SVG; nền sao tĩnh/CSS tránh animation JavaScript liên tục. Dùng pan/zoom pointer và touch có giới hạn, điều khiển bàn phím, `prefers-reduced-motion`, và nút đổi sang timeline. Không thêm React Flow, X6, WebGL hay canvas framework cho MVP.

Ảnh/video lưu trong volume `uploads` đang dùng, dưới thư mục hash theo owner; media mới chỉ truy cập qua endpoint có kiểm tra row trong DB. Upload một file mỗi request, validate byte thực tế, rồi tạo bản ghi `STAGED`; lúc lưu hành trình mới gắn media vào stop trong transaction. Không lưu URL public hoặc đường dẫn filesystem trong DB.

## 2. Đối chiếu PRD với repo và quyết định dùng cho contract

| Chủ đề | PRD v1.0 | Hiện trạng Memoha | Contract |
|---|---|---|---|
| Tên bảng/ID | `DateJourney`, `JourneyStop`, UUID | SQL Server, `user_id varchar(36)`, PK UUID; các migration gần nhất đến V025 | Chuẩn hóa tên bảng thành `dbo.DateJourneys` và `dbo.JourneyStops`; ID UUID, user ID varchar(36). Migration đề xuất là V026. |
| Ngày/giờ | Parent `journey_date`; stop `time_slot` + `specific_time` | Không có module cuộc hẹn | Lưu ngày lịch `date`, giờ địa phương `time(0)` riêng. Không tự đổi múi giờ hoặc suy ra thời điểm UTC. |
| Gift | PRD ghi `dbo.UserGifts`, trạng thái `READY`/`GIVEN` | V015 đã chuyển luồng chuẩn sang `GiftItems` + `GiftDeliveries`; trạng thái là `IDEA`, `PREPARING`, `ORDERED`, `GIFTED`, `CANCELLED`; `GIFTED` thông thường cần `given_at` và reaction | Chỉ dùng `GiftDeliveries`, không ghi vào `UserGifts` legacy. Map `READY` → `PREPARING`, `GIVEN` → `GIFTED`. Quy tắc reaction khi hoàn tất cần PO chốt (mục 12). |
| Contacts | `dbo.Relatives`; giữ snapshot nếu contact bị xóa | `DeleteRelative` ở V015 ẩn contact khi còn quà, nếu không thì xóa cứng | Chỉ cho chọn relative thuộc tenant và chưa ẩn. Lưu tên snapshot; trước hard delete thì null FK trong participant/payer và giữ snapshot. Quy trình xóa Relative phải được cập nhật cùng V026. |
| Media | JPG/PNG/WEBP/HEIC ≤10MB; MP4/MOV ≤30MB, ≤30 giây; tối đa 5/stop | `/api/uploads` hiện giới hạn 5MB và PNG/JPG/WEBP/GIF; storage owner-hash và lease upload đã có; chưa thấy HEIC/video probe/thumbnail processor | Không nới endpoint chung. Tạo route dates riêng, giới hạn multipart 30MiB + overhead; xác minh actual size và MIME. Cần đưa processor có HEIC/MP4/MOV probe/thumbnail vào cùng app image trước khi bật các định dạng đó. |
| Dữ liệu biểu diễn | `total_cost`, cover URL, tọa độ canvas | Không có bảng | Không lưu tổng tiền hay public URL. Tính tổng lúc đọc; cover thumbnail suy ra từ media đầu tiên. Lưu tọa độ chòm sao do layout khởi tạo; pan/zoom là state giao diện. |
| Bản nháp | PRD lưu toàn bộ aggregate khi form hợp lệ | Không có autosave draft contract | Giữ form draft phía client; POST/PUT aggregate all-or-nothing. Không thêm server draft table khi chưa có AC. |
| Một môi trường | Chỉ đạo PM: một web môi trường `:3000` | Repo đã có ứng dụng/worker hiện hữu | Mọi thao tác sau này dùng app đang chạy trên `:3000`; không dựng cổng QA khác. Worker hiện có có thể xử lý dọn media nhưng không mở HTTP port mới. |

**Xung đột nghiệp vụ cần biết trước khi code:** AC-10.3 yêu cầu tự chuyển quà sang `GIVEN`, nhưng trạng thái chuẩn trong V015 là `GIFTED` và có invariant reaction. Contract không cho phép bypass V015 hoặc tự gán reaction giả. Cần câu trả lời PO tại mục 12.

## 3. Thành phần và luồng dữ liệu

1. Next.js App Router cung cấp `/dates`, `/dates/new`, `/dates/[id]/edit` và `/api/dates/*`; không có ứng dụng/server mới.
2. Route API gọi `requireActiveActor`, lấy ID từ session, mở `createCrmPool`, rồi chạy transaction qua helper context `withUserContext` (đặt `SESSION_CONTEXT('user_id')`). Không tin `userId` từ JSON, URL query hoặc multipart.
3. SQL Server RLS kiểm soát từng bảng có `user_id`; composite FK `(user_id, ...)` ngăn liên kết chéo tenant ngay cả khi lỗi service.
4. Upload giữ file trong volume `uploads` hiện có, dùng `uploadDirectory(userId)` và `withActiveUserUploadLease`. Tên file do server tạo bằng UUID; tên client chỉ dùng để hiển thị lỗi, không được dùng làm path.
5. `/api/dates/media/{mediaId}/content` phải tìm metadata qua context/RLS trước khi đọc file. Không trả path, storage key, URL không xác thực hoặc dùng lại endpoint generic chỉ kiểm tra tên file.
6. Xóa journey/stop/media xóa metadata trong transaction và enqueue tên file vào `dbo.DateMediaCleanup`; worker dọn file idempotent, retry được. Xóa tài khoản giữ cơ chế enqueue cả thư mục ở V025 và xóa rows dates trước relatives.

```mermaid
erDiagram
  USER ||--o{ DATEJOURNEYS : owns
  DATEJOURNEYS ||--|{ JOURNEYSTOPS : contains
  JOURNEYSTOPS ||--o{ JOURNEYSTOPPARTICIPANTS : records
  RELATIVES o|--o{ JOURNEYSTOPPARTICIPANTS : snapshot_link
  JOURNEYSTOPS ||--o{ JOURNEYSTOPGIFTS : links
  GIFTDELIVERIES ||--o{ JOURNEYSTOPGIFTS : selected_delivery
  JOURNEYSTOPS ||--o{ JOURNEYSTOPMEDIA : contains
  USER ||--o{ JOURNEYSTOPMEDIA : stages
```

## 4. Schema V026 — DDL contract SQL Server

Bản migration đề xuất: `migrations/V026__date_journeys.sql`. Đây là contract DDL để Developer triển khai; file migration chưa được tạo/applied trong task này. Thực thi phụ thuộc V002 (RLS + user), V003 (`Relatives`), V015 (`GiftDeliveries`), V025 (upload cleanup). Timestamps dùng UTC `datetime2(3)`. Các bảng nghiệp vụ không có FK `ON DELETE CASCADE` từ `dbo.[user]`; `PurgeUserAccount` phải xóa tường minh.

### 4.1 Parent

```sql
CREATE TABLE dbo.DateJourneys (
  journey_id uniqueidentifier NOT NULL CONSTRAINT DF_DateJourneys_id DEFAULT NEWSEQUENTIALID(),
  user_id varchar(36) NOT NULL,
  title nvarchar(120) NOT NULL,
  journey_date date NOT NULL,
  status varchar(16) NOT NULL CONSTRAINT DF_DateJourneys_status DEFAULT 'PLANNED',
  star_theme varchar(24) NOT NULL CONSTRAINT DF_DateJourneys_theme DEFAULT 'GOLDEN_SUN',
  takeaway_notes nvarchar(5000) NULL,
  canvas_x decimal(12,3) NULL,
  canvas_y decimal(12,3) NULL,
  created_at datetime2(3) NOT NULL CONSTRAINT DF_DateJourneys_created DEFAULT SYSUTCDATETIME(),
  updated_at datetime2(3) NOT NULL CONSTRAINT DF_DateJourneys_updated DEFAULT SYSUTCDATETIME(),
  row_version rowversion NOT NULL,
  CONSTRAINT PK_DateJourneys PRIMARY KEY (journey_id),
  CONSTRAINT UQ_DateJourneys_user_journey UNIQUE (user_id, journey_id),
  CONSTRAINT FK_DateJourneys_user FOREIGN KEY (user_id) REFERENCES dbo.[user](id),
  CONSTRAINT CK_DateJourneys_title CHECK (LEN(TRIM(title)) BETWEEN 2 AND 120),
  CONSTRAINT CK_DateJourneys_status CHECK (status IN ('PLANNED','ONGOING','COMPLETED','CANCELLED')),
  CONSTRAINT CK_DateJourneys_theme CHECK (star_theme IN ('GOLDEN_SUN','NEBULA_PURPLE','AMBER_GLOW','EMERALD_AURORA')),
  CONSTRAINT CK_DateJourneys_notes CHECK (takeaway_notes IS NULL OR LEN(takeaway_notes) <= 5000),
  CONSTRAINT CK_DateJourneys_canvas_pair CHECK ((canvas_x IS NULL AND canvas_y IS NULL) OR (canvas_x IS NOT NULL AND canvas_y IS NOT NULL))
);
CREATE INDEX IX_DateJourneys_user_date
  ON dbo.DateJourneys(user_id, journey_date DESC, journey_id DESC)
  INCLUDE (title, status, star_theme, canvas_x, canvas_y, updated_at);
CREATE INDEX IX_DateJourneys_user_status_date
  ON dbo.DateJourneys(user_id, status, journey_date DESC, journey_id DESC)
  INCLUDE (title, star_theme, canvas_x, canvas_y);
```

`total_cost` không lưu: API tính `SUM(expense_amount)` và nhóm theo currency trên các stops. Tọa độ canvas do server layout khởi tạo khi tạo journey; không có endpoint ghi tọa độ kéo thả vì PRD chưa có AC reposition.

### 4.2 Stops, participants, gift links

```sql
CREATE TABLE dbo.JourneyStops (
  stop_id uniqueidentifier NOT NULL CONSTRAINT DF_JourneyStops_id DEFAULT NEWSEQUENTIALID(),
  user_id varchar(36) NOT NULL,
  journey_id uniqueidentifier NOT NULL,
  order_index int NOT NULL,
  time_slot varchar(16) NOT NULL CONSTRAINT DF_JourneyStops_time_slot DEFAULT 'CUSTOM',
  specific_time time(0) NULL,
  location_name nvarchar(150) NOT NULL,
  location_address nvarchar(500) NULL,
  expense_amount decimal(12,0) NOT NULL CONSTRAINT DF_JourneyStops_expense DEFAULT 0,
  expense_currency char(3) NOT NULL CONSTRAINT DF_JourneyStops_currency DEFAULT 'VND',
  paid_by_type varchar(16) NOT NULL CONSTRAINT DF_JourneyStops_paid_by DEFAULT 'USER',
  paid_by_relative_id uniqueidentifier NULL,
  paid_by_name_snapshot nvarchar(255) NULL,
  payer_label nvarchar(80) NULL,
  expense_note nvarchar(255) NULL,
  stop_notes nvarchar(2000) NULL,
  created_at datetime2(3) NOT NULL CONSTRAINT DF_JourneyStops_created DEFAULT SYSUTCDATETIME(),
  updated_at datetime2(3) NOT NULL CONSTRAINT DF_JourneyStops_updated DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_JourneyStops PRIMARY KEY (stop_id),
  CONSTRAINT UQ_JourneyStops_user_stop UNIQUE (user_id, stop_id),
  CONSTRAINT UQ_JourneyStops_user_journey_order UNIQUE (user_id, journey_id, order_index),
  CONSTRAINT FK_JourneyStops_journey FOREIGN KEY (user_id, journey_id)
    REFERENCES dbo.DateJourneys(user_id, journey_id) ON DELETE CASCADE,
  CONSTRAINT FK_JourneyStops_paid_relative FOREIGN KEY (user_id, paid_by_relative_id)
    REFERENCES dbo.Relatives(user_id, relative_id),
  CONSTRAINT CK_JourneyStops_order CHECK (order_index >= 0),
  CONSTRAINT CK_JourneyStops_time_slot CHECK (time_slot IN ('MORNING','NOON','AFTERNOON','EVENING','LATE_NIGHT','CUSTOM')),
  CONSTRAINT CK_JourneyStops_location CHECK (LEN(TRIM(location_name)) BETWEEN 2 AND 150),
  CONSTRAINT CK_JourneyStops_expense CHECK (expense_amount BETWEEN 0 AND 999999999),
  CONSTRAINT CK_JourneyStops_currency CHECK (expense_currency = UPPER(expense_currency)),
  CONSTRAINT CK_JourneyStops_paid_by CHECK (
    (paid_by_type = 'PARTICIPANT' AND paid_by_relative_id IS NOT NULL AND paid_by_name_snapshot IS NOT NULL AND payer_label IS NULL)
    OR (paid_by_type IN ('USER','SPLIT') AND paid_by_relative_id IS NULL AND paid_by_name_snapshot IS NULL AND payer_label IS NULL)
    OR (paid_by_type = 'OTHER' AND paid_by_relative_id IS NULL AND paid_by_name_snapshot IS NULL AND NULLIF(TRIM(payer_label),N'') IS NOT NULL)
  ),
  CONSTRAINT CK_JourneyStops_stop_notes CHECK (stop_notes IS NULL OR LEN(stop_notes) <= 2000)
);
CREATE INDEX IX_JourneyStops_user_journey_order
  ON dbo.JourneyStops(user_id, journey_id, order_index)
  INCLUDE (time_slot, specific_time, location_name, expense_amount, expense_currency);
CREATE INDEX IX_JourneyStops_user_payer
  ON dbo.JourneyStops(user_id, paid_by_relative_id) WHERE paid_by_relative_id IS NOT NULL;

CREATE TABLE dbo.JourneyStopParticipants (
  participant_id uniqueidentifier NOT NULL CONSTRAINT DF_JourneyStopParticipants_id DEFAULT NEWSEQUENTIALID(),
  user_id varchar(36) NOT NULL,
  stop_id uniqueidentifier NOT NULL,
  relative_id uniqueidentifier NULL,
  relative_name_snapshot nvarchar(255) NOT NULL,
  participant_role varchar(16) NOT NULL CONSTRAINT DF_JourneyStopParticipants_role DEFAULT 'COMPANION',
  created_at datetime2(3) NOT NULL CONSTRAINT DF_JourneyStopParticipants_created DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_JourneyStopParticipants PRIMARY KEY (participant_id),
  CONSTRAINT UQ_JourneyStopParticipants_user_participant UNIQUE (user_id, participant_id),
  CONSTRAINT FK_JourneyStopParticipants_stop FOREIGN KEY (user_id, stop_id)
    REFERENCES dbo.JourneyStops(user_id, stop_id) ON DELETE CASCADE,
  CONSTRAINT FK_JourneyStopParticipants_relative FOREIGN KEY (user_id, relative_id)
    REFERENCES dbo.Relatives(user_id, relative_id),
  CONSTRAINT CK_JourneyStopParticipants_snapshot CHECK (LEN(TRIM(relative_name_snapshot)) > 0),
  CONSTRAINT CK_JourneyStopParticipants_role CHECK (participant_role IN ('MAIN','COMPANION'))
);
CREATE UNIQUE INDEX UX_JourneyStopParticipants_relative
  ON dbo.JourneyStopParticipants(user_id, stop_id, relative_id) WHERE relative_id IS NOT NULL;
CREATE INDEX IX_JourneyStopParticipants_user_relative
  ON dbo.JourneyStopParticipants(user_id, relative_id, stop_id) WHERE relative_id IS NOT NULL;

CREATE TABLE dbo.JourneyStopGifts (
  gift_link_id uniqueidentifier NOT NULL CONSTRAINT DF_JourneyStopGifts_id DEFAULT NEWSEQUENTIALID(),
  user_id varchar(36) NOT NULL,
  stop_id uniqueidentifier NOT NULL,
  delivery_id uniqueidentifier NOT NULL,
  created_at datetime2(3) NOT NULL CONSTRAINT DF_JourneyStopGifts_created DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_JourneyStopGifts PRIMARY KEY (gift_link_id),
  CONSTRAINT UQ_JourneyStopGifts_user_delivery UNIQUE (user_id, delivery_id),
  CONSTRAINT FK_JourneyStopGifts_stop FOREIGN KEY (user_id, stop_id)
    REFERENCES dbo.JourneyStops(user_id, stop_id) ON DELETE CASCADE,
  CONSTRAINT FK_JourneyStopGifts_delivery FOREIGN KEY (user_id, delivery_id)
    REFERENCES dbo.GiftDeliveries(user_id, delivery_id)
);
CREATE INDEX IX_JourneyStopGifts_user_stop ON dbo.JourneyStopGifts(user_id, stop_id) INCLUDE (delivery_id);
```

`order_index` must be dense `0..N-1` at transaction commit; API caps stops at 100. It is intentionally not capped in a DB check so reorder can move all values to a temporary positive range under the transaction before writing dense values without violating the unique key. A participant insert must have an active tenant-owned relative and snapshot its display name. `paid_by_type=PARTICIPANT` must reference a relative already in that stop’s participants; enforce in the same transaction because SQL CHECK cannot inspect another table.

### 4.3 Media metadata and cleanup queue

```sql
CREATE TABLE dbo.JourneyStopMedia (
  media_id uniqueidentifier NOT NULL CONSTRAINT DF_JourneyStopMedia_id DEFAULT NEWSEQUENTIALID(),
  user_id varchar(36) NOT NULL,
  stop_id uniqueidentifier NULL,
  media_kind varchar(8) NOT NULL,
  mime_type varchar(32) NOT NULL,
  file_name nvarchar(64) NOT NULL,
  thumbnail_file_name nvarchar(64) NULL,
  size_bytes bigint NOT NULL,
  duration_seconds decimal(6,3) NULL,
  caption nvarchar(200) NULL,
  sort_order tinyint NULL,
  state varchar(8) NOT NULL,
  staged_expires_at datetime2(3) NULL,
  created_at datetime2(3) NOT NULL CONSTRAINT DF_JourneyStopMedia_created DEFAULT SYSUTCDATETIME(),
  updated_at datetime2(3) NOT NULL CONSTRAINT DF_JourneyStopMedia_updated DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_JourneyStopMedia PRIMARY KEY (media_id),
  CONSTRAINT UQ_JourneyStopMedia_user_media UNIQUE (user_id, media_id),
  CONSTRAINT UQ_JourneyStopMedia_user_file UNIQUE (user_id, file_name),
  CONSTRAINT FK_JourneyStopMedia_stop FOREIGN KEY (user_id, stop_id)
    REFERENCES dbo.JourneyStops(user_id, stop_id) ON DELETE CASCADE,
  CONSTRAINT CK_JourneyStopMedia_kind CHECK (media_kind IN ('IMAGE','VIDEO')),
  CONSTRAINT CK_JourneyStopMedia_type_size CHECK (
    (media_kind='IMAGE' AND mime_type IN ('image/jpeg','image/png','image/webp','image/heic')
      AND size_bytes BETWEEN 1 AND 10485760 AND duration_seconds IS NULL)
    OR
    (media_kind='VIDEO' AND mime_type IN ('video/mp4','video/quicktime')
      AND size_bytes BETWEEN 1 AND 31457280 AND duration_seconds IS NOT NULL AND duration_seconds > 0 AND duration_seconds <= 30)
  ),
  CONSTRAINT CK_JourneyStopMedia_state CHECK (
    (state='STAGED' AND stop_id IS NULL AND sort_order IS NULL AND staged_expires_at IS NOT NULL)
    OR (state='ATTACHED' AND stop_id IS NOT NULL AND sort_order IS NOT NULL AND sort_order BETWEEN 0 AND 4 AND staged_expires_at IS NULL)
  ),
  CONSTRAINT CK_JourneyStopMedia_caption CHECK (caption IS NULL OR LEN(caption) <= 200)
);
CREATE UNIQUE INDEX UX_JourneyStopMedia_stop_order
  ON dbo.JourneyStopMedia(user_id, stop_id, sort_order) WHERE stop_id IS NOT NULL;
CREATE INDEX IX_JourneyStopMedia_staged_expiry
  ON dbo.JourneyStopMedia(staged_expires_at, user_id, media_id)
  INCLUDE (file_name, thumbnail_file_name) WHERE state='STAGED';
CREATE INDEX IX_JourneyStopMedia_user_stop
  ON dbo.JourneyStopMedia(user_id, stop_id, sort_order) INCLUDE (media_id, media_kind, mime_type, caption)
  WHERE stop_id IS NOT NULL;

CREATE TABLE dbo.DateMediaCleanup (
  cleanup_id uniqueidentifier NOT NULL CONSTRAINT DF_DateMediaCleanup_id DEFAULT NEWSEQUENTIALID(),
  user_hash char(64) NOT NULL,
  file_name nvarchar(64) NOT NULL,
  thumbnail_file_name nvarchar(64) NULL,
  attempt_count int NOT NULL CONSTRAINT DF_DateMediaCleanup_attempt DEFAULT 0,
  available_at datetime2(3) NOT NULL CONSTRAINT DF_DateMediaCleanup_available DEFAULT SYSUTCDATETIME(),
  locked_until datetime2(3) NULL,
  lease_token uniqueidentifier NULL,
  created_at datetime2(3) NOT NULL CONSTRAINT DF_DateMediaCleanup_created DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_DateMediaCleanup PRIMARY KEY (cleanup_id),
  CONSTRAINT UQ_DateMediaCleanup_file UNIQUE (user_hash, file_name),
  CONSTRAINT CK_DateMediaCleanup_hash CHECK (DATALENGTH(user_hash)=64 AND user_hash COLLATE Latin1_General_100_BIN2 NOT LIKE '%[^0-9a-f]%'),
  CONSTRAINT CK_DateMediaCleanup_path CHECK (CHARINDEX('/',file_name)=0 AND CHARINDEX(CHAR(92),file_name)=0
    AND (thumbnail_file_name IS NULL OR (CHARINDEX('/',thumbnail_file_name)=0 AND CHARINDEX(CHAR(92),thumbnail_file_name)=0))),
  CONSTRAINT CK_DateMediaCleanup_attempt CHECK (attempt_count >= 0)
);
CREATE INDEX IX_DateMediaCleanup_claim ON dbo.DateMediaCleanup(available_at, locked_until, cleanup_id)
  INCLUDE (attempt_count, user_hash, file_name, thumbnail_file_name);
```

Rows trong cleanup queue không có `user_id`, bật RLS không áp dụng được; runtime/auth/worker/catalog không có quyền SELECT/INSERT/UPDATE/DELETE trực tiếp. Chỉ stored procedure owner-executed được enqueue/claim/complete. Procedure nhận `media_id` hoặc `journey_id` đã kiểm tra context, tự đọc filename từ metadata và tự tính owner hash; tuyệt đối không nhận raw path/hash từ client.

### 4.4 RLS, grants và liên kết tenant

Thêm filter predicate và block predicate sau INSERT/UPDATE cho **năm** bảng có `user_id`: `DateJourneys`, `JourneyStops`, `JourneyStopParticipants`, `JourneyStopGifts`, `JourneyStopMedia`.

```sql
ALTER SECURITY POLICY dbo.TenantPolicy
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.DateJourneys,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.DateJourneys AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.DateJourneys AFTER UPDATE,
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.JourneyStops,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.JourneyStops AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.JourneyStops AFTER UPDATE,
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.JourneyStopParticipants,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.JourneyStopParticipants AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.JourneyStopParticipants AFTER UPDATE,
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.JourneyStopGifts,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.JourneyStopGifts AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.JourneyStopGifts AFTER UPDATE,
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.JourneyStopMedia,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.JourneyStopMedia AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.JourneyStopMedia AFTER UPDATE;

GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.DateJourneys TO memoha_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.JourneyStops TO memoha_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.JourneyStopParticipants TO memoha_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.JourneyStopGifts TO memoha_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.JourneyStopMedia TO memoha_runtime;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.DateJourneys TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.JourneyStops TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.JourneyStopParticipants TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.JourneyStopGifts TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.JourneyStopMedia TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.DateMediaCleanup TO memoha_runtime;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.DateMediaCleanup TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.DateMediaCleanup TO memoha_worker;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.DateMediaCleanup TO memoha_catalog;
GRANT EXECUTE ON dbo.EnqueueDateMediaCleanup TO memoha_runtime;
GRANT EXECUTE ON dbo.ClaimDateMediaCleanup TO memoha_worker;
GRANT EXECUTE ON dbo.CompleteDateMediaCleanup TO memoha_worker;
GRANT EXECUTE ON dbo.ExpireStagedDateMedia TO memoha_worker;
```

`dbo.TenantAccess` lọc theo `SESSION_CONTEXT(N'user_id')` (V002). Mọi API connection phải dùng `withUserContext`; không chạy truy vấn tenant trong pool không thiết lập context. RLS không thay thế xác thực, role check hay composite FK. Migration thêm predicates vào `dbo.TenantPolicy` hiện có, không tạo policy thứ hai.

### 4.5 Stored procedures/lifecycle phải sửa cùng migration

- `dbo.PurgeUserAccount` (V025): trong cùng transaction sau khi enqueue `dbo.UserUploadCleanup`, xóa `DateJourneys` (cascade stops/participants/gifts/media), xóa `JourneyStopParticipants`/`JourneyStops` phòng trường hợp cascade bị tắt, và xóa `DateMediaCleanup` theo hash owner trước khi xóa relatives. Không enqueue từng file khi đã có queue xóa toàn thư mục. Retry sau commit vẫn idempotent theo semantics V025.
- `dbo.DeleteRelative` (V015): giữ quyết định PO hiện hành: nếu còn GiftDeliveries/UserGifts thì chỉ ẩn Relative, không xóa dữ liệu; bỏ relative khỏi các picker. Nếu không có gift reference, trước hard delete cập nhật `JourneyStopParticipants.relative_id=NULL` và `JourneyStops.paid_by_relative_id=NULL`, giữ `relative_name_snapshot`/`paid_by_name_snapshot`; sau đó tiếp tục xóa Relative. Journey lịch sử còn nguyên. Đây là yêu cầu FK để bảo toàn snapshot, không đổi quy tắc gift.
- Xóa journey/stop/media: API mở transaction, khóa metadata cần xóa, gọi `dbo.EnqueueDateMediaCleanup` theo selector đúng một trong journey/stop/media, xóa metadata/parent trong cùng transaction. Stored proc enqueue upsert idempotent. Nếu không commit thì cả queue và metadata rollback; nếu commit nhưng file delete lỗi, worker retry.
- Worker hiện có thêm `ClaimDateMediaCleanup`, `CompleteDateMediaCleanup`, `ExpireStagedDateMedia`. Claim dùng `READPAST, UPDLOCK, ROWLOCK`, lease 5 phút; `ENOENT` tính là success; lỗi dùng retry exponential, trần 1 giờ. Worker chỉ resolve `uploads/<user_hash>/<server_filename>` sau regex allowlist, đảm bảo resolved path nằm dưới owner directory. Không mở port HTTP.
- Staged media hết hạn sau 24 giờ: `ExpireStagedDateMedia` lock rows, enqueue filename, xóa metadata cùng transaction. Thời hạn là cleanup kỹ thuật cho file chưa gắn, không phải thời hạn lưu nội dung cuộc hẹn.

## 5. Quy tắc giao dịch và quyền riêng tư

- Tạo: validate toàn bộ aggregate và quyền sở hữu relative/gifts/media trước khi ghi; transaction tạo parent, stops, participant links, gift links, attach media; commit hoặc rollback tất cả. Tối thiểu một stop hợp lệ; tối đa 100 stops.
- Sửa: `PUT /api/dates/{id}` là thay thế aggregate đầy đủ, có `If-Match` phiên bản parent; giữ ID stop cũ hợp lệ, tạo ID mới, xóa stop/media bị bỏ (enqueue trước), xác nhận không mất stop cuối cùng. Conflict trả `409 STALE_VERSION`.
- Reorder: gửi đúng toàn bộ stop IDs hiện có một lần. Khóa parent `UPDLOCK,HOLDLOCK`; so sánh If-Match; xác thực permutation chính xác; nâng order hiện tại sang vùng số dương tạm không giao nhau, ghi lại 0..N-1; tăng `updated_at` để rowversion đổi; commit cùng một transaction. Mọi mutation con khác cũng khóa parent, so sánh cùng ETag và chạm `DateJourneys.updated_at` trong transaction để các client không ghi đè lẫn nhau.
- Attach media: kiểm tra owner, state `STAGED` hoặc đã thuộc chính aggregate đang sửa, chưa hết hạn; khóa stop và media rows; tổng attached + incoming không quá 5; cấp sort order liền nhau. File đang upload/lỗi upload chặn thao tác Lưu ở UI; server chỉ nhận media state READY/STAGED đã qua kiểm tra.
- Tổng tiền parent được tính từ con theo từng `expense_currency`, không lưu tổng. Không cộng VND với USD hoặc tự đổi tỷ giá. `expense_amount` là số nguyên không âm, tối đa 999,999,999; mặc định VND. Currency code viết hoa 3 chữ.
- Markdown takeaway là dữ liệu untrusted: không render HTML raw, sanitize link `https:`; không chứa script. `location_address` chỉ là text/link được kiểm tra; server không fetch địa chỉ/URL. Không lưu GPS tọa độ chính xác.
- No public sharing, email, payment, external link token hay quyền người nhận trong scope kỹ thuật này. PRD có nhắc “Chia sẻ chòm sao” ở phần mô tả Drawer nhưng không có AC cụ thể; không triển khai endpoint công khai khi chưa có privacy spec.

## 6. API Contract — OpenAPI 3.1

Base URL là cùng origin Memoha. Tất cả API yêu cầu session người dùng đang hoạt động; `Content-Type: application/json` trừ upload. API dates không chấp nhận `userId`. Cross-tenant ID trả `404` để không tiết lộ sự tồn tại. Mutations thay aggregate/stops dùng `ETag: "<base64(row_version)>"` và yêu cầu `If-Match`; thiếu trả `428`, cũ trả `409 STALE_VERSION`.

| Method & path | Request | Thành công | Ghi chú |
|---|---|---|---|
| `GET /api/dates?view=sky|timeline&from&to&status&cursor&limit` | query; limit mặc định 30, max 100 | `200 DateJourneyPage` | Cursor ổn định theo journey_date desc + journey_id desc. Trả tọa độ và summary stops cho cả sky/timeline. |
| `POST /api/dates` | `CreateJourneyRequest` | `201 JourneyDetail`, ETag | Tạo parent + toàn bộ stops trong một transaction; request không hợp lệ trả `422`. |
| `GET /api/dates/{journeyId}` | — | `200 JourneyDetail`, ETag | Drawer/editor detail; media URLs là relative authenticated endpoints. |
| `PUT /api/dates/{journeyId}` | `ReplaceJourneyRequest`, `If-Match` | `200 JourneyDetail`, ETag | Thay thế aggregate parent + children all-or-nothing. |
| `PATCH /api/dates/{journeyId}` | `JourneyPatchRequest`, `If-Match` | `200 JourneyDetail`, ETag | Parent fields/title/date/theme/notes hoặc status không phải COMPLETED. Hoàn tất dùng endpoint riêng. |
| `DELETE /api/dates/{journeyId}` | `If-Match` | `204` | Queue media cleanup rồi xóa cascade metadata trong transaction. |
| `POST /api/dates/{journeyId}/stops` | `CreateStopRequest`, `If-Match` | `201 JourneyStopDetail`, ETag | Tạo cuối danh sách; max 100. |
| `PATCH /api/dates/{journeyId}/stops/{stopId}` | `StopPatchRequest`, `If-Match` | `200 JourneyStopDetail`, ETag | Patch fields; nếu gửi participants/gifts/mediaIds thì thay toàn bộ set tương ứng của stop. |
| `DELETE /api/dates/{journeyId}/stops/{stopId}` | `If-Match` | `204` | Không xóa stop cuối; xóa kèm media metadata và enqueue file; renumber còn lại. |
| `PUT /api/dates/{journeyId}/stops/reorder` | `ReorderStopsRequest`, `If-Match` | `200 { stopIds }`, ETag | Danh sách phải là permutation đầy đủ của stops hiện tại. |
| `POST /api/dates/upload-media` | multipart field `file`, một file/request | `201 StagedMedia` | `10 MiB` ảnh; `30 MiB` video; multipart body cap `30 MiB + 64 KiB`; synchronous probe/thumbnail, không trả READY trước validation. |
| `PATCH /api/dates/media/{mediaId}` | `MediaPatchRequest`, `If-Match` | `200 StagedMedia` | Sửa caption tối đa 200 ký tự và/hoặc sort order 0..4 cho media đã attach. |
| `DELETE /api/dates/media/{mediaId}` | `If-Match` | `204` | Chỉ media của tenant; enqueue file cleanup rồi xóa row. |
| `GET /api/dates/media/{mediaId}/content?variant=original|thumbnail` | — | `200` bytes | Owner-only, `private, no-store`, `nosniff`; hỗ trợ Range cho video. Không trả filesystem path. |
| `POST /api/dates/{journeyId}/complete` | `CompleteJourneyRequest`, `If-Match` | `200 JourneyDetail`, ETag | Transaction đổi trạng thái và xử lý GiftDeliveries theo mục 8; reaction là điểm chờ PO. |
| `POST /api/dates/{journeyId}/cancel` | empty JSON `{}`, `If-Match` | `200 JourneyDetail`, ETag | Chuyển trạng thái CANCELLED theo giá trị enum; không xóa dữ liệu. |

### 6.1 Lỗi chuẩn

JSON lỗi: `{ "error": { "code": "VALIDATION_FAILED", "message": "...", "fieldErrors": { "title": ["..."] }, "requestId": "..." } }`.

| HTTP | `code` | Khi nào |
|---|---|---|
| 400 | `INVALID_REQUEST` | Query/path/body không parse được hoặc body có field không biết |
| 401 | `UNAUTHENTICATED` | Không có session hợp lệ |
| 403 | `FORBIDDEN` | Actor không có role `USER` hoặc tài khoản bị khóa |
| 404 | `NOT_FOUND` | Journey/stop/media không tồn tại trong tenant |
| 409 | `STALE_VERSION`, `STALE_REORDER`, `MEDIA_LIMIT_REACHED`, `INVALID_STATE_TRANSITION`, `GIFT_NOT_ELIGIBLE` | Conflict/lifecycle |
| 413 | `FILE_TOO_LARGE` | Multipart vượt body cap hoặc file vượt giới hạn loại |
| 415 | `UNSUPPORTED_MEDIA` | MIME/format không nằm trong allowlist hoặc processor không hỗ trợ |
| 422 | `VALIDATION_FAILED`, `GIFT_REACTION_REQUIRED` | Field validation hoặc thiếu reaction bắt buộc để hoàn tất gift |
| 428 | `PRECONDITION_REQUIRED` | Mutation thiếu `If-Match` |
| 503 | `STORAGE_UNAVAILABLE` | Volume hoặc media processor chưa sẵn sàng; không tạo link media dangling |
| 500 | `INTERNAL_ERROR` | Lỗi không phân loại; response không lộ SQL/path |

## 7. Zod request/response schema

`zod` hiện không được khai báo trực tiếp trong `package.json`; nếu Developer chọn schema-first, thêm đúng phiên bản đang lock thành dependency trực tiếp (không dựa vào transitive dependency). Cùng bộ schema sinh OpenAPI 3.1 qua generator đã chọn trong repo; không duy trì hai định nghĩa độc lập. Ví dụ dưới mô tả contract, không phải file code runtime.

```ts
import { z } from "zod";

const uuid = z.string().uuid();
const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((v) => {
  const d = new Date(`${v}T00:00:00.000Z`);
  return !Number.isNaN(d.valueOf()) && d.toISOString().slice(0, 10) === v;
}, "Expected a real YYYY-MM-DD date");
const timeOnly = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const theme = z.enum(["GOLDEN_SUN", "NEBULA_PURPLE", "AMBER_GLOW", "EMERALD_AURORA"]);
const timeSlot = z.enum(["MORNING", "NOON", "AFTERNOON", "EVENING", "LATE_NIGHT", "CUSTOM"]);
const relativeRole = z.enum(["MAIN", "COMPANION"]);
const giftReaction = z.enum(["LOVED", "NEUTRAL", "UNUSED"]);
const participant = z.object({ relativeId: uuid, role: relativeRole.default("COMPANION") }).strict();
const payer = z.discriminatedUnion("type", [
  z.object({ type: z.enum(["USER", "SPLIT"]) }).strict(),
  z.object({ type: z.literal("PARTICIPANT"), relativeId: uuid }).strict(),
  z.object({ type: z.literal("OTHER"), label: z.string().trim().min(1).max(80) }).strict(),
]);
const stopWrite = z.object({
  stopId: uuid.optional(), orderIndex: z.number().int().min(0).max(99),
  timeSlot, specificTime: timeOnly.nullable().optional(),
  locationName: z.string().trim().min(2).max(150), locationAddress: z.string().max(500).nullable().optional(),
  expenseAmount: z.number().int().min(0).max(999999999).default(0),
  expenseCurrency: z.string().regex(/^[A-Z]{3}$/).default("VND"),
  payer: payer.default({ type: "USER" }), expenseNote: z.string().max(255).nullable().optional(),
  stopNotes: z.string().max(2000).nullable().optional(),
  participants: z.array(participant).max(100).default([]),
  giftDeliveryIds: z.array(uuid).max(100).default([]), mediaIds: z.array(uuid).max(5).default([]),
}).strict().superRefine((s, ctx) => {
  if (s.payer.type === "PARTICIPANT" && !s.participants.some(p => p.relativeId === s.payer.relativeId)) {
    ctx.addIssue({ code: "custom", path: ["payer", "relativeId"], message: "Payer must be a participant on this stop" });
  }
  if (new Set(s.participants.map(p => p.relativeId)).size !== s.participants.length)
    ctx.addIssue({ code: "custom", path: ["participants"], message: "Duplicate relativeId" });
  if (new Set(s.giftDeliveryIds).size !== s.giftDeliveryIds.length || new Set(s.mediaIds).size !== s.mediaIds.length)
    ctx.addIssue({ code: "custom", message: "Duplicate linked IDs" });
});
const stopArray = z.array(stopWrite).min(1).max(100).superRefine((stops, ctx) => {
  const indexes = stops.map(s => s.orderIndex).sort((a,b) => a-b);
  if (indexes.some((value, i) => value !== i)) ctx.addIssue({ code: "custom", message: "orderIndex must be unique and dense from 0" });
  const ids = stops.flatMap(s => s.stopId ? [s.stopId] : []);
  if (new Set(ids).size !== ids.length) ctx.addIssue({ code: "custom", message: "Duplicate stopId" });
});
export const createJourneyRequest = z.object({
  title: z.string().trim().min(2).max(120), journeyDate: dateOnly,
  theme: theme.default("GOLDEN_SUN"), takeawayNotes: z.string().max(5000).nullable().optional(),
  stops: stopArray,
}).strict();
export const replaceJourneyRequest = createJourneyRequest.extend({ status: z.enum(["PLANNED", "ONGOING", "CANCELLED"]).optional() }).strict();
export const journeyPatchRequest = z.object({
  title: z.string().trim().min(2).max(120).optional(), journeyDate: dateOnly.optional(),
  theme: theme.optional(), takeawayNotes: z.string().max(5000).nullable().optional(),
  status: z.enum(["PLANNED", "ONGOING", "CANCELLED"]).optional(),
}).strict().refine(v => Object.keys(v).length > 0);
export const createStopRequest = stopWrite.omit({ stopId: true, orderIndex: true }).strict();
export const stopPatchRequest = stopWrite.omit({ stopId: true, orderIndex: true }).partial().strict().refine(v => Object.keys(v).length > 0);
export const reorderStopsRequest = z.object({ stopIds: z.array(uuid).min(1).max(100) }).strict()
  .refine(v => new Set(v.stopIds).size === v.stopIds.length, "stopIds must be unique");
export const mediaPatchRequest = z.object({ caption: z.string().max(200).nullable().optional(), sortOrder: z.number().int().min(0).max(4).optional() }).strict()
  .refine(v => Object.keys(v).length > 0);
export const completeJourneyRequest = z.object({
  giftReactions: z.array(z.object({ deliveryId: uuid, reaction: giftReaction, reactionNote: z.string().max(1000).nullable().optional() }).strict()).max(100).default([]),
}).strict();
```

Validation bổ sung trong service/transaction: IDs phải thuộc cùng tenant; stops trong PUT phải thuộc journey hiện tại hoặc là stop mới; `mediaIds` là media owner đó và trong state hợp lệ; mỗi gift delivery chỉ được liên kết một lần và recipient phải nằm trong participants của stop; currency thuộc danh sách ISO 4217 mà app hỗ trợ; nếu `timeSlot=CUSTOM` thì yêu cầu `specificTime`; status transition hợp lệ; incomplete upload bị từ chối.

Response OpenAPI (`DateJourneySummary`, `JourneyStopDetail`, `JourneyDetail`, `StagedMedia`) có contract:

```ts
const moneyTotal = z.object({ currency: z.string().regex(/^[A-Z]{3}$/), amount: z.number().int().nonnegative() }).strict();
const mediaSummary = z.object({ mediaId: uuid, kind: z.enum(["IMAGE","VIDEO"]), mimeType: z.string(), caption: z.string().nullable(), sortOrder: z.number().int().min(0).max(4), thumbnailUrl: z.string().startsWith("/api/dates/media/") }).strict();
const stopSummary = z.object({ stopId: uuid, orderIndex: z.number().int(), timeSlot, specificTime: timeOnly.nullable(), locationName: z.string(), participantNames: z.array(z.string()), mediaCount: z.number().int().min(0).max(5), thumbnailUrl: z.string().nullable() }).strict();
const participantDetail = z.object({ relativeId: uuid.nullable(), nameSnapshot: z.string(), role: relativeRole, isHidden: z.boolean() }).strict();
const giftDetail = z.object({ deliveryId: uuid, giftNameSnapshot: z.string(), relativeNameSnapshot: z.string(), status: z.enum(["IDEA","PREPARING","ORDERED","GIFTED","CANCELLED"]), givenAt: dateOnly.nullable(), reaction: giftReaction.nullable() }).strict();
const payerDetail = z.discriminatedUnion("type", [
  z.object({ type: z.enum(["USER","SPLIT"]) }).strict(),
  z.object({ type: z.literal("PARTICIPANT"), relativeId: uuid.nullable(), nameSnapshot: z.string() }).strict(),
  z.object({ type: z.literal("OTHER"), label: z.string() }).strict(),
]);const mediaDetail = mediaSummary.extend({ sizeBytes: z.number().int(), durationSeconds: z.number().nullable(), contentUrl: z.string().startsWith("/api/dates/media/") });
const stopDetailResponse = stopSummary.extend({
  locationAddress: z.string().nullable(), expenseAmount: z.number().int(), expenseCurrency: z.string(),
  payer: payerDetail, expenseNote: z.string().nullable(), stopNotes: z.string().nullable(),
  participants: z.array(participantDetail), gifts: z.array(giftDetail), media: z.array(mediaDetail),
});
const journeyDetailResponse = journeySummary.extend({ takeawayNotes: z.string().nullable(), stops: z.array(stopDetailResponse) });
const journeyPageResponse = z.object({ items: z.array(journeySummary), nextCursor: z.string().nullable() }).strict();
const stagedMediaResponse = z.object({
  mediaId: uuid, kind: z.enum(["IMAGE","VIDEO"]), mimeType: z.string(), sizeBytes: z.number().int(),
  durationSeconds: z.number().nullable(), caption: z.null(), state: z.literal("STAGED"),
  expiresAt: z.string().datetime(), thumbnailUrl: z.string().startsWith("/api/dates/media/"),
}).strict();
const journeySummary = z.object({ journeyId: uuid, title: z.string(), journeyDate: dateOnly, status: z.enum(["PLANNED","ONGOING","COMPLETED","CANCELLED"]), theme, canvasPosition: z.object({x:z.number().nullable(),y:z.number().nullable()}), totals: z.array(moneyTotal), stops: z.array(stopSummary), updatedAt: z.string().datetime() }).strict();
```

Query/path/body support schemas are also part of the shared Zod source:

    export const datesListQuery = z.object({
      view: z.enum(["sky", "timeline"]).default("sky"),
      from: dateOnly.optional(), to: dateOnly.optional(),
      status: z.enum(["PLANNED", "ONGOING", "COMPLETED", "CANCELLED"]).optional(),
      cursor: z.string().max(512).optional(),
      limit: z.coerce.number().int().min(1).max(100).default(30),
    }).strict().refine(q => !q.from || !q.to || q.from <= q.to, "from must be <= to");
    export const journeyPath = z.object({ journeyId: uuid }).strict();
    export const stopPath = journeyPath.extend({ stopId: uuid }).strict();
    export const mediaPath = z.object({ mediaId: uuid }).strict();
    export const mediaContentQuery = z.object({ variant: z.enum(["original", "thumbnail"]).default("original") }).strict();
    export const errorEnvelope = z.object({
      error: z.object({
        code: z.string(), message: z.string(), fieldErrors: z.record(z.string(), z.array(z.string())).optional(),
        requestId: z.string().uuid(),
      }).strict(),
    }).strict();
Full detail extends summary with ordered stops including address, stop notes, payer snapshot, participants `{relativeId|null,nameSnapshot,role,isHidden}`, gift deliveries `{deliveryId,giftNameSnapshot,relativeNameSnapshot,status,givenAt,reaction}`, media `{mediaId,kind,mimeType,sizeBytes,durationSeconds,caption,sortOrder,contentUrl,thumbnailUrl}`, and parent `takeawayNotes`. `StagedMedia` contains `mediaId,kind,mimeType,sizeBytes,durationSeconds,caption:null,state:"STAGED",expiresAt,thumbnailUrl`; never returns `file_name` or owner hash. Page response is `{items: DateJourneySummary[], nextCursor: string|null}`.

## 8. Gift completion contract

Link table stores `delivery_id` from V015, not a duplicate gift status or the legacy `UserGifts.gift_id`. Gift picker reads tenant-owned, unarchived `GiftDeliveries` and `GiftItems`, filtered to selected participants when applicable. New handover links are eligible when delivery is `PREPARING` or `ORDERED`; historical detail may display `GIFTED` deliveries already given on the journey date.

`POST /complete` runs one transaction: lock journey and linked deliveries; validate journey state and every delivery; for each eligible delivery, write canonical status `GIFTED`, `given_at=DateJourneys.journey_date`, reaction and optional reaction note through the existing gift service/repository contract; set journey `COMPLETED`; update timestamps/version. Any invalid gift rolls the full transition back. Do not write `UserGifts`, fake `GiftDeliveryEvents`, or mark a delivery twice. Already `GIFTED` with matching `given_at` is idempotently accepted; `CANCELLED`, archived, or mismatched-date delivery is a conflict.

**Open PO decision:** AC-10.3 does not ask for a user reaction, while V015 disallows a normal `GIFTED` record without reaction. Safe contract is to require explicit `LOVED | NEUTRAL | UNUSED` for each not-yet-gifted linked delivery in completion request and return `422 GIFT_REACTION_REQUIRED` otherwise. PO must confirm this form behavior or decide a legitimate default value in gift domain before implementation.

## 9. Upload rules and runtime prerequisite

- One file per `POST /api/dates/upload-media`; app parses via bounded multipart reader, cap `30 * 1024 * 1024 + 64 * 1024` bytes. Enforce per-file binary cap: image `10,485,760` bytes, video `31,457,280` bytes. `Content-Length` is an early check only; bounded reader and `File.size`/bytes are authoritative.
- MIME is derived from file signature, never client `Content-Type`/extension. Allow JPG/PNG/WEBP/HEIC and MP4/MOV only. Generate a random UUID filename; reject traversal, SVG/HTML, archives, zero-byte and malformed media. Keep storage in the existing hash folder/volume and upload lease; create a `STAGED` metadata row with 24h expiry.
- MP4/MOV duration must be probed server side and reject over 30 seconds before returning 201. HEIC and video thumbnail generation require a decoder/probe available in the same Next app container. Repo currently has no such processor or explicit ffmpeg/ffprobe dependency; add/verify a supported image in deployment before accepting HEIC/video. If unavailable, return `503 STORAGE_UNAVAILABLE`/`415 UNSUPPORTED_MEDIA`; do not claim an upload succeeded. This is a production dependency, not a new port/server.
- Upload error removes partially written files; if cleanup cannot complete, enqueue by ID in `DateMediaCleanup`. Unattached staged files expire through existing worker integration. Deleting an attached media item also queues original and thumbnail; missing file is idempotent success.
- Protected content route checks `state=ATTACHED` and owner under RLS, returns `Content-Type` from allowlist, `X-Content-Type-Options:nosniff`, `Cache-Control:private,no-store`, `Content-Disposition:inline`, and supports byte ranges for MP4/MOV. A file is not readable by guessed filename alone.
- Limit preview to a bounded decoded thumbnail; never buffer unbounded media in memory. Existing volume is mounted for web and worker per current deployment. Do not create `:3100` or any new web/QA server.

## 10. UI/graphics ADR — Custom SVG + Framer Motion

| Tiêu chí | SVG + Framer Motion | React Flow | AntV X6 |
|---|:---:|:---:|:---:|
| Đã có trong dependencies hiện tại | ✓ | — | — |
| Có sẵn pan/zoom/viewport và interaction graph | — | ✓ | ✓ |
| Phù hợp graph editor nhiều node/tooling | — | ✓ | ✓ |
| Ít dependency bytes bổ sung nhất cho MVP | ✓ | — | — |
| Có thể kiểm soát trực tiếp SVG path, tooltip, drawer | ✓ | ✓ | ✓ |

**Quyết định:** SVG + Framer Motion. Memoha đã có Framer Motion; module cần chòm sao và đường nối có thể dựng trực tiếp theo `journeyDate`, `canvas_x/y`, `order_index`, theme và media count. Không cần node editor/handles/selection graph model. Điều này tránh kéo một dependency canvas/editor và giữ DOM accessible. Pan/zoom là một transform layer với pointer capture, pinch (touch), wheel có passive behavior được kiểm soát; anchor center vào vị trí cursor khi zoom. Tooltip hiển thị summary từ page data; click/tap mở Drawer với GET detail. Drawer trap focus, Escape/backdrop close, restore focus về trigger; nodes có accessible name/role/button, keyboard focus/Enter/Space, điều khiển zoom có aria label. Timeline là fallback đầy đủ cho keyboard, reduced-motion, tiết kiệm pin và thiết bị yếu.

**Trade-off:** SVG không tự cung cấp pan/zoom hay spatial index. Giới hạn ban đầu 100 chòm sao/trang với pagination; render viewport gần và giữ controls DOM; khi quan sát hiệu năng thấp, tắt twinkle/flow animation và khuyến nghị Timeline. Không dùng WebGL vì PRD cần node/tooltip/accessibility hơn throughput hạt lớn. 60 FPS là mục tiêu đo trên thiết bị tham chiếu, không phải cam kết cho mọi thiết bị.

Bundle delta chính xác chưa đo vì chưa có implementation hoặc build trong lượt này. Trước release, đo chunk route `/dates` sau lazy loading và ghi baseline/cap trong PRD QA; không tự bịa số KB. React Flow docs mô tả React nodes/edges, zoom/pan và viewport controls; X6 docs mô tả graph editor với SVG rendering/interaction; Motion docs hỗ trợ SVG path animation và reduced motion:

- [React Flow API: ReactFlow](https://reactflow.dev/api-reference/react-flow)
- [React Flow: SSR/SSG setup](https://reactflow.dev/learn/advanced-use/ssr-ssg-configuration)
- [AntV X6 Graph API](https://x6.antv.vision/en/docs/api/graph/graph)
- [Motion: SVG animation](https://motion.dev/docs/react-svg-animation)
- [Motion: useReducedMotion](https://motion.dev/docs/react-use-reduced-motion)

## 11. Ghi chú implement cho Developer

1. Thêm migration V026 theo DDL, grants, RLS predicate, procedure changes; migration phụ thuộc V002/V003/V015/V025. Thực hiện có backup và kiểm tra trạng thái policy; rollback chỉ trước khi có user data, sau đó dùng corrective forward migration.
2. Thêm repository/service cho aggregate DateJourney; mọi call qua `withUserContext`, dùng transaction SQL Server. Tạo pagination cursor không dựa offset. Viết OpenAPI 3.1 từ cùng Zod source; trực tiếp khai báo Zod dependency nếu chọn dùng.
3. Tích hợp các routes trong App Router, `/dates` và builder; không sửa server/port QA. API search relatives có thể dùng service/API CRM hiện tại, luôn loại relative `is_hidden=1`; không tạo contact duplicate.
4. Tạo worker job dọn `DateMediaCleanup` trong worker hiện tại, không phục vụ network. V025 purge enqueue thư mục owner và xóa metadata dates/queue theo thứ tự đã mô tả.
5. Bật processor HEIC/video trong chính app image, xác nhận `ffprobe`/decoder khả dụng trước khi mở upload. Giữ `:3000` là môi trường web duy nhất theo PM.

## 12. Quyết định PO/PM còn mở

1. **Reaction quà:** xác nhận yêu cầu `LOVED | NEUTRAL | UNUSED` ngay lúc đánh dấu hoàn tất, hay quyết định một giá trị mặc định có ý nghĩa nghiệp vụ. Không được bỏ invariant V015.
2. **Tiền tệ:** AC-11.3 nói một tổng chi phí nhưng stop cho phép currency VND/USD. Contract hiện trả tổng theo từng currency; xác nhận UI chấp nhận nhóm tổng hoặc chốt một currency cho MVP. Không quy đổi tỷ giá tự động.
3. **Canvas position:** PRD có `canvas_x/y` nhưng không AC kéo chòm sao đổi vị trí. Contract để layout tạo tọa độ ban đầu, pan/zoom không ghi DB; xác nhận nếu người dùng phải kéo rồi lưu layout.
4. **Media runtime:** repo hiện chưa thể xác nhận decoder HEIC/MP4/MOV. Developer/DevOps cần chọn và đưa processor được cấp phép vào app image hiện tại. Nếu không, AC-09.1/09.3/09.4 cho HEIC/video chưa thể triển khai đầy đủ.
5. **Server draft:** contract giữ draft client-side và chỉ ghi khi bấm lưu vì PRD không yêu cầu lưu nháp server. Chỉ thêm API draft nếu BA bổ sung AC cho resume giữa thiết bị.

## 13. Traceability — 40/40 AC

| AC | Contract / xử lý |
|---|---|
| 01.1 | Route `/dates`; link AppShell. |
| 01.2 | `GET /api/dates` cung cấp dữ liệu chung; switch Sky/Timeline là client state, không reload. |
| 01.3 | CTA mở `/dates/new`; POST aggregate. |
| 02.1 | SVG dark surface, CSS starfield/twinkle; reduced-motion fallback. |
| 02.2 | Parent = constellation; list response có theme/date/title/coordinates. |
| 02.3 | Stop theo `order_index`; SVG path được sinh từ API detail/page data. |
| 02.4 | Page `items=[]` cho empty state. |
| 03.1 | Pointer/touch pan trên client canvas. |
| 03.2 | Wheel/pinch zoom với min/max, anchor pointer. |
| 03.3 | Floating zoom/reset controls có aria labels. |
| 04.1 | Tooltip khi hover/focus/tap giữ trên stop node. |
| 04.2 | Page summary có giờ, địa điểm, participants, gift summary, thumbnail. |
| 04.3 | Tooltip reposition/clamp trong viewport; ẩn khi pointer rời, trừ khi focus/interaction. |
| 05.1 | Click parent/stop mở accessible slide-over Drawer. |
| 05.2 | GET detail trả parent, stops, totals theo currency, participants, gift deliveries, notes/media. |
| 05.3 | Content endpoint owner-only; media lightbox, next/prev và video range. |
| 05.4 | Link `/dates/{id}/edit`; đóng bằng X/Escape/backdrop và restore focus. |
| 06.1 | Zod title 2–120; SQL `CK_DateJourneys_title`. |
| 06.2 | `journey_date date`, chấp nhận quá khứ/hôm nay/tương lai, client default today. |
| 06.3 | Theme enum bốn lựa chọn trong DB/API; preview client update tức thời. |
| 07.1 | Client thêm stop ở cuối; create/patch endpoint lưu stop. |
| 07.2 | Accordion là UI state; animation layout có reduced-motion, tránh layout shift. |
| 07.3 | Stop schema chứa time, location, participants, expense, media, gifts. |
| 07.4 | DELETE stop yêu cầu UI confirm; server queue media và renumber transactionally. |
| 08.1 | Drag handle, pointer + keyboard reorder. |
| 08.2 | Client drop indicator; không mutate trước server success lâu dài. |
| 08.3 | PUT reorder kiểm tra permutation, If-Match, dense order 0..N-1; trả version mới. |
| 09.1 | Multipart upload dates riêng, per-file progress ở client. |
| 09.2 | Unique slot 0..4 + row lock kiểm soát tối đa 5 ảnh/video/stop. |
| 09.3 | Bounded parser, signature MIME, actual size, video probe ≤30s; từ chối trước 201. |
| 09.4 | Media ID/thumbnail/content URL; caption tối đa 200; DELETE cleanup queue. |
| 10.1 | Participants multi-select dùng relatives tenant-owned, search name/nickname qua CRM; snapshot history. |
| 10.2 | Gift picker đọc GiftItems/GiftDeliveries V015; liên kết delivery, không ghi UserGifts. |
| 10.3 | `/complete` cập nhật trạng thái gift/date trong transaction; map PREPARING/ORDERED → GIFTED; reaction chờ PO. |
| 11.1 | Số nguyên không âm, max 999,999,999; tiền tệ format client-side. |
| 11.2 | `payer` union USER/PARTICIPANT/SPLIT/OTHER; payer participant phải nằm trong stop. |
| 11.3 | SUM child expenses tức thời qua response theo currency; không persist total. |
| 12.1 | Textarea/markdown 0–5.000 ký tự, schema/SQL bound; không render HTML raw. |
| 12.2 | POST/PUT toàn bộ validate title, >=1 location hợp lệ, media upload hoàn tất trước commit; lỗi 422 có field path. |
| 12.3 | 201 sau commit; frontend phát star burst/Toast và route `/dates` focus vào constellation mới. |

## 14. Giới hạn xác minh trong lượt này

Đã đọc PRD, migrations V015/V025, RLS V002, storage và route upload hiện có, package manifest và worktree. Deliverable này chỉ là tài liệu; chưa tạo V026, chưa sửa code/schema, chưa chạy test, DB, migration hay web server. Dirty worktree hiện có được giữ nguyên.