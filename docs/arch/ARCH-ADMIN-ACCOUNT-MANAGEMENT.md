# ARCH-ADMIN-ACCOUNT-MANAGEMENT — Quản lý tài khoản người dùng dành cho Quản trị viên

- **Mã tài liệu:** `ARCH-ADMIN-ACCOUNT-MANAGEMENT.md`
- **Ticket nguồn:** Linear `NHA-28` (Nhiệm vụ SA con của Epic `NHA-23`)
- **Tài liệu căn cứ:** `docs/specs/SPEC-ADMIN-ACCOUNT-MANAGEMENT.md` v1.0 (30 ACs; BA `NHA-24` Done) và `docs/design/DESIGN-ADMIN-ACCOUNT-MANAGEMENT.md` v1.0 (UI/UX `NHA-27` Done).
- **Trạng thái:** Technical Architecture Contract (Bản khóa hợp đồng kỹ thuật cho Developer `NHA-25` và QA `NHA-26`).
- **Phạm vi tác động:** Thiết kế kiến trúc, mô hình dữ liệu, migration cộng dồn V016, hợp đồng API và kiểm soát bảo mật. Không trực tiếp sửa code hay chạy migration trong phiên SA này.

---

## 1. TỔNG QUAN HỆ THỐNG VÀ RANH GIỚI BẢO MẬT (SYSTEM BOUNDARIES & RBAC)

### 1.1 Mục tiêu kiến trúc
Cung cấp phân hệ quản trị tài khoản người dùng an toàn, chuẩn mực cho Quản trị viên hệ thống (`CATALOG_ADMIN`), bao gồm:
1. Giám sát tổng quan quy mô người dùng (Tổng tài khoản, Người dùng mới tuần này, Tài khoản đang khóa).
2. Tra cứu, tìm kiếm đa tiêu chí (Họ tên, Email), lọc trạng thái (`ACTIVE`, `DISABLED`, `DELETION_PENDING`, `PENDING_EMAIL`, `PENDING_CONSENT`) và lọc vai trò (`USER`, `CATALOG_ADMIN`), phân trang chuẩn 10 dòng/trang.
3. Xem chi tiết hồ sơ tài khoản (Read-only User Detail Drawer) kèm thông tin phiên hoạt động gần nhất và tổng số lượng dữ liệu sử dụng (`total_relatives`, `total_events`).
4. Khóa (`DISABLED`) / Mở khóa (`ACTIVE`) tài khoản kèm thu hồi phiên làm việc tức thời (`Session Revocation`).
5. Xóa tài khoản quản trị 2 pha (`DELETION_PENDING` -> Purge) bảo toàn ràng buộc toàn vẹn dữ liệu, kèm xác thực email người dùng và ghi nhật ký kiểm toán (`AdminAuditLog`).
6. Cơ chế tự bảo vệ (`Self-protection`) và bảo vệ Quản trị viên cuối cùng (`Last-Admin Guard`) an toàn trước điều kiện tranh chấp đồng thời (`Concurrency-Safe`).

### 1.2 Ranh giới cấm & Phân lập vai trò (Anti-Jobs & Role Isolation)
- **Server-side RBAC tuyệt đối:** Mọi route quản trị (`/admin/accounts`, `/api/admin/accounts/*`) bắt buộc phải xác thực thông qua `requireCatalogAdmin(request.headers)`. Tài khoản không hợp lệ, vai trò `USER` hoặc khách chưa đăng nhập phải bị chặn từ máy chủ (`401 UNAUTHORIZED` hoặc `403 FORBIDDEN`).
- **Không mở rộng ngoài phạm vi (Scope Boundaries):**
  - Tuyệt đối **KHÔNG** cung cấp API phân quyền/thay đổi vai trò (`Role Management`) giữa `USER` và `CATALOG_ADMIN` trong sprint này.
  - Tuyệt đối **KHÔNG** cung cấp API sửa Email, Đổi mật khẩu, Reset mật khẩu hộ hoặc Mạo danh người dùng (`Impersonation`).
  - Toàn bộ thông tin định danh và hồ sơ người dùng trên Drawer là chế độ **Chỉ xem (Read-only)**.
- **Phân lập tài khoản kết nối CSDL (Connection Pool & Role Boundaries):**
  - Phân hệ quản trị tài khoản thao tác trực tiếp với các bảng định danh `dbo.[user]`, `dbo.[session]`, `dbo.account`, `dbo.AdminAuditLog` do vai trò CSDL `memoha_auth` (hoặc thủ tục quản trị `WITH EXECUTE AS OWNER`) quản lý.
  - Vai trò CSDL `memoha_runtime` tiếp tục bị áp đặt chính sách `DENY SELECT, INSERT, UPDATE, DELETE` đối với các bảng định danh (`dbo.[user]`, `dbo.[session]`, `dbo.account`) như đã quy định tại `V002__identity_and_rls.sql`.

---

## 2. GIẢI QUYẾT 3 ĐIỂM PHỤ THUỘC KỸ THUẬT CỦA SA (SA TECHNICAL DEPENDENCIES)

Tài liệu này chính thức phê duyệt và chốt phương án kiến trúc cho 3 phụ thuộc kỹ thuật được nêu tại Mục 5.2 của `SPEC-ADMIN-ACCOUNT-MANAGEMENT.md` và Mục 7 của `DESIGN-ADMIN-ACCOUNT-MANAGEMENT.md`:

### 2.1 SA-D1: Phiên hoạt động gần nhất (Active Sessions) vs Lịch sử kiểm toán đăng nhập (Login Audit Trail)
- **Hiện trạng thực tế:** Bảng `dbo.[session]` của Better-Auth chỉ lưu giữ các phiên đang hoạt động hợp lệ (`active sessions`) và sẽ tự động xóa bản ghi khi người dùng đăng xuất hoặc khi phiên hết hạn (`expiresAt < now`). Hệ thống hiện chưa có bảng lưu vết toàn bộ lịch sử đăng nhập theo thời gian (`UserLoginAudit`).
- **Quyết định kiến trúc:**
  - **Giai đoạn 1 (Sprint NHA-28 / NHA-23):** Giữ nguyên tắc trung thực kỹ thuật. Drawer chỉ hiển thị phân khu **"Phiên hoạt động gần nhất" (Most Recent Active Session)** lấy từ bản ghi có `MAX(updatedAt)` trong bảng `dbo.[session]` của người dùng (gồm: thời gian `updatedAt`, `ipAddress`, `userAgent`).
  - **Trường hợp không có phiên hoạt động:** Nếu người dùng đã đăng xuất hoặc mọi phiên đã hết hạn, API trả về `session: null`. UI hiển thị thông báo trung thực: *"Chưa có dữ liệu phiên đăng nhập gần đây"* (đúng theo thiết kế UX Mục 3.5 và AC-04.3). Tuyệt đối không sinh dữ liệu giả lập.
  - **Đề xuất tương lai (Phase 2):** Khi nghiệp vụ có yêu cầu tuân thủ kiểm toán đăng nhập toàn diện, SA sẽ thiết kế migration bổ sung bảng `dbo.UserLoginAudit` và hook vào luồng Better-Auth sau.

### 2.2 SA-D2: Cơ chế đếm số lượng Cross-Tenant Aggregation (`total_events`, `total_relatives`)
- **Hiện trạng thực tế:** Các bảng `dbo.Relatives` và `dbo.SchedulesEvents` đang được bảo vệ bởi Row-Level Security (`dbo.TenantPolicy`). Hàm bảo mật `dbo.TenantAccess(user_id)` yêu cầu `SESSION_CONTEXT(N'user_id')` phải khớp chính xác với `user_id` của dòng dữ liệu, nếu không truy vấn sẽ lọc về 0 dòng.
- **Quyết định kiến trúc:**
  - **KHÔNG** tắt RLS, **KHÔNG** gỡ `dbo.TenantPolicy`, và **KHÔNG** bypass RLS trên toàn bộ kết nối.
  - **Cung cấp Stored Procedure quản trị an toàn:** Tạo thủ tục `dbo.AdminGetAccountMetrics @target_user_id` định nghĩa `WITH EXECUTE AS OWNER`.
  - **Cơ chế hoạt động:**
    1. Thủ tục chạy dưới ngữ cảnh của `dbo`.
    2. Thiết lập tạm thời `EXEC sys.sp_set_session_context @key=N'user_id', @value=@target_user_id;` trong phạm vi thủ tục để thỏa mãn hàm `TenantAccess` một cách hợp lệ.
    3. Thực hiện đếm:
       ```sql
       SELECT @total_relatives = COUNT(1) FROM dbo.Relatives WHERE user_id = @target_user_id;
       SELECT @total_events = COUNT(1) FROM dbo.SchedulesEvents WHERE user_id = @target_user_id;
       ```
    4. Trong khối `FINALLY` / trước khi trả kết quả, gọi `EXEC sys.sp_set_session_context @key=N'user_id', @value=NULL;` để dọn dẹp sạch sẽ ngữ cảnh phiên kết nối.
  - **Kết quả:** Đảm bảo đếm chính xác số liệu sử dụng phục vụ hiển thị trên Drawer (`AC-04.4`) mà vẫn giữ 100% ranh giới cách ly dữ liệu giữa các tenant.

### 2.3 SA-D3: Thủ tục Admin xóa tài khoản người dùng (`dbo.AdminDeleteAccount`)
- **Hiện trạng thực tế:** Thủ tục `dbo.RequestAndDeleteAccount` hiện hữu (`V010__account_lifecycle.sql`) kiểm tra ràng buộc `@context_user == @user_id`, chỉ cho phép chính chủ tự thực hiện xóa tài khoản của mình.
- **Quyết định kiến trúc:**
  - Tạo thủ tục quản trị chuyên biệt: `dbo.AdminDeleteAccount @admin_user_id varchar(36), @target_user_id varchar(36), @reason nvarchar(500) = NULL` định nghĩa `WITH EXECUTE AS OWNER`.
  - **Kiểm soát bảo vệ nghiêm ngặt trước khi xóa:**
    1. Kiểm tra `@admin_user_id` có quyền `app_role = 'CATALOG_ADMIN'` và `account_status = 'ACTIVE'`.
    2. **Self-protection:** Kiểm tra `@admin_user_id <> @target_user_id` (ngăn chặn tự xóa, ném mã lỗi 51020).
    3. **Last-Admin Guard (Concurrency-Safe):** Nếu tài khoản đích có `app_role = 'CATALOG_ADMIN'`, kiểm tra số lượng Admin hoạt động còn lại bằng khóa đọc độc quyền:
       ```sql
       SELECT COUNT(1) FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK)
       WHERE app_role = 'CATALOG_ADMIN' AND account_status = 'ACTIVE' AND id <> @target_user_id;
       ```
       Nếu số lượng < 1, lập tức `THROW 51021, N'Hệ thống phải có ít nhất một Quản trị viên đang hoạt động.', 1;`.
  - **Thực thi 2 pha:**
    - **Pha 1 (State & Session):** Đánh dấu `account_status = 'DELETION_PENDING'`, cập nhật `updatedAt = SYSUTCDATETIME()`. Xóa toàn bộ phiên làm việc của user đích: `DELETE FROM dbo.[session] WHERE userId = @target_user_id;`.
    - **Pha 2 (Cascade Purge):** Thực hiện xóa dữ liệu liên kết theo đúng thứ tự phụ thuộc khóa ngoại từ con đến cha (bao gồm các bảng Gift Lifecycle mới và bảng hệ thống).
    - **Audit Log:** Ghi bản ghi kiểm toán vào bảng `dbo.AdminAuditLog` (`action = 'DELETE_ACCOUNT'`).
    - Trả kết quả: Trả về trạng thái `'DELETED'` nếu purge thành công trọn vẹn, hoặc `'PENDING'` nếu có tranh chấp cần xử lý nền.

---

## 3. THỐNG NHẤT 3 QUYẾT ĐỊNH NGHIỆP VỤ PO (PO DECISION LOG ALIGNMENT)

Khóa các phương án kỹ thuật theo khuyến nghị của BA (Mục 5.1 trong `SPEC-ADMIN-ACCOUNT-MANAGEMENT.md`):

1. **PO-Q1: Mốc tính "Người dùng mới tuần này" (New users this week - AC-01.4):**
   - **Quy chuẩn:** Xác định từ `00:00:00.000` ngày Thứ Hai của tuần hiện tại theo múi giờ làm việc Việt Nam (`Asia/Ho_Chi_Minh`, UTC+7).
   - **Xử lý phía máy chủ:** API service tính toán mốc `startOfCurrentWeekUtc` chính xác từ Thứ Hai và truyền vào câu truy vấn SQL:
     ```sql
     SELECT COUNT(1) AS new_users_this_week
     FROM dbo.[user]
     WHERE createdAt >= @startOfCurrentWeekUtc;
     ```
2. **PO-Q2: Hiển thị tài khoản chưa hoàn tất Onboarding (AC-02.2):**
   - Tài khoản có trạng thái `PENDING_EMAIL` hoặc `PENDING_CONSENT` vẫn xuất hiện trong danh sách khi lọc "Tất cả".
   - Status badge hiển thị màu hổ phách/vàng nhạt với nhãn *"Chưa kích hoạt"*.
   - Không gộp tài khoản chưa kích hoạt vào bộ lọc "Hoạt động" (`ACTIVE`).
3. **PO-Q3: Modal xác nhận Mở khóa tài khoản (AC-05.3):**
   - Duy trì Modal xác nhận mở khóa tài khoản để bảo đảm an toàn vận hành, tránh việc Admin bấm nhầm chuột trên bảng điều khiển.

---

## 4. MÔ HÌNH DỮ LIỆU & MIGRATION V016 (DATABASE SCHEMA CHANGES)

Tạo file migration cộng dồn `migrations/V016__admin_account_management.sql` (không chỉnh sửa bất kỳ migration cũ nào từ V001 đến V015).

```sql
-- =========================================================================
-- V016__admin_account_management.sql
-- Module: Admin Account Management (NHA-28 / NHA-23)
-- =========================================================================

-- 1. BẢNG NHẬT KÝ KIỂM TOÁN QUẢN TRỊ (Admin Audit Log)
IF OBJECT_ID('dbo.AdminAuditLog', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.AdminAuditLog (
    id uniqueidentifier NOT NULL PRIMARY KEY DEFAULT NEWID(),
    admin_id varchar(36) NOT NULL,
    target_id varchar(36) NOT NULL,
    action varchar(32) NOT NULL, -- 'LOCK_ACCOUNT', 'UNLOCK_ACCOUNT', 'DELETE_ACCOUNT'
    reason nvarchar(500) NULL,
    metadata_json nvarchar(max) NULL,
    created_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_AdminAuditLog_Admin FOREIGN KEY (admin_id) REFERENCES dbo.[user](id),
    CONSTRAINT CK_AdminAuditLog_action CHECK (action IN ('LOCK_ACCOUNT', 'UNLOCK_ACCOUNT', 'DELETE_ACCOUNT'))
  );

  CREATE INDEX IX_AdminAuditLog_target_created ON dbo.AdminAuditLog(target_id, created_at DESC);
  CREATE INDEX IX_AdminAuditLog_admin_created ON dbo.AdminAuditLog(admin_id, created_at DESC);
END;

-- 2. THỦ TỤC TRUY XUẤT CHỈ SỐ SỬ DỤNG (Cross-Tenant Metrics)
EXEC(N'CREATE OR ALTER PROCEDURE dbo.AdminGetAccountMetrics
  @target_user_id varchar(36),
  @total_relatives int OUTPUT,
  @total_events int OUTPUT
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  -- Thiết lập tạm thời session_context để thỏa mãn RLS dbo.TenantAccess
  EXEC sys.sp_set_session_context @key=N''user_id'', @value=@target_user_id;
  BEGIN TRY
    SELECT @total_relatives = COUNT(1) FROM dbo.Relatives WHERE user_id = @target_user_id;
    SELECT @total_events = COUNT(1) FROM dbo.SchedulesEvents WHERE user_id = @target_user_id;
    EXEC sys.sp_set_session_context @key=N''user_id'', @value=NULL;
  END TRY
  BEGIN CATCH
    EXEC sys.sp_set_session_context @key=N''user_id'', @value=NULL;
    THROW;
  END CATCH;
END');

-- 3. THỦ TỤC CẬP NHẬT TRẠNG THÁI TÀI KHOẢN (Lock / Unlock with Guardrails)
EXEC(N'CREATE OR ALTER PROCEDURE dbo.AdminSetAccountStatus
  @admin_user_id varchar(36),
  @target_user_id varchar(36),
  @new_status varchar(16),
  @reason nvarchar(500) = NULL
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  IF @new_status NOT IN (''ACTIVE'', ''DISABLED'')
    THROW 51022, N''Trạng thái cập nhật không hợp lệ.'', 1;

  -- 1. Self-protection check
  IF LOWER(@admin_user_id) = LOWER(@target_user_id)
    THROW 51020, N''Không thể tự khóa hoặc mở khóa tài khoản của chính mình.'', 1;

  -- 2. Concurrency-Safe Last-Admin Guard khi Khóa tài khoản Admin
  IF @new_status = ''DISABLED''
  BEGIN
    DECLARE @target_role varchar(16);
    DECLARE @target_current_status varchar(16);
    SELECT @target_role = app_role, @target_current_status = account_status
    FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK)
    WHERE id = @target_user_id;

    IF @target_role = ''CATALOG_ADMIN'' AND @target_current_status = ''ACTIVE''
    BEGIN
      DECLARE @active_admins int;
      SELECT @active_admins = COUNT(1)
      FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK)
      WHERE app_role = ''CATALOG_ADMIN'' AND account_status = ''ACTIVE'' AND id <> @target_user_id;

      IF @active_admins < 1
        THROW 51021, N''Hệ thống phải có ít nhất một Quản trị viên đang hoạt động. Không thể khóa Quản trị viên cuối cùng.'', 1;
    END;
  END;

  BEGIN TRANSACTION;
  BEGIN TRY
    UPDATE dbo.[user]
    SET account_status = @new_status, updatedAt = SYSUTCDATETIME()
    WHERE id = @target_user_id;

    -- Thu hồi toàn bộ phiên nếu Khóa tài khoản
    IF @new_status = ''DISABLED''
    BEGIN
      DELETE FROM dbo.[session] WHERE userId = @target_user_id;
    END;

    -- Ghi nhật ký kiểm toán
    DECLARE @action varchar(32) = CASE WHEN @new_status = ''DISABLED'' THEN ''LOCK_ACCOUNT'' ELSE ''UNLOCK_ACCOUNT'' END;
    INSERT INTO dbo.AdminAuditLog (admin_id, target_id, action, reason)
    VALUES (@admin_user_id, @target_user_id, @action, @reason);

    COMMIT TRANSACTION;
  END TRY
  BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
  END CATCH;
END');

-- 4. THỦ TỤC ADMIN XÓA TÀI KHOẢN (2-Phase & Cascade Purge)
EXEC(N'CREATE OR ALTER PROCEDURE dbo.AdminDeleteAccount
  @admin_user_id varchar(36),
  @target_user_id varchar(36),
  @reason nvarchar(500) = NULL
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;

  -- 1. Self-protection check
  IF LOWER(@admin_user_id) = LOWER(@target_user_id)
    THROW 51020, N''Không thể tự xóa tài khoản của chính mình.'', 1;

  -- 2. Concurrency-Safe Last-Admin Guard
  DECLARE @target_role varchar(16);
  SELECT @target_role = app_role FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK) WHERE id = @target_user_id;

  IF @target_role = ''CATALOG_ADMIN''
  BEGIN
    DECLARE @active_admins int;
    SELECT @active_admins = COUNT(1)
    FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK)
    WHERE app_role = ''CATALOG_ADMIN'' AND account_status = ''ACTIVE'' AND id <> @target_user_id;

    IF @active_admins < 1
      THROW 51021, N''Hệ thống phải có ít nhất một Quản trị viên đang hoạt động. Không thể xóa Quản trị viên cuối cùng.'', 1;
  END;

  -- Pha 1: Đánh dấu DELETION_PENDING và thu hồi phiên
  UPDATE dbo.[user]
  SET account_status = ''DELETION_PENDING'', updatedAt = SYSUTCDATETIME()
  WHERE id = @target_user_id;

  DELETE FROM dbo.[session] WHERE userId = @target_user_id;

  -- Pha 2: Dọn dẹp dữ liệu con (Child-first Purge)
  BEGIN TRY
    BEGIN TRANSACTION;

    -- Xóa các bảng liên quan đến quà tặng (hỗ trợ cả V015 Gift Lifecycle lẫn V009/V012)
    IF OBJECT_ID(''dbo.GiftFollowups'', ''U'') IS NOT NULL
      DELETE FROM dbo.GiftFollowups WHERE user_id = @target_user_id;
    IF OBJECT_ID(''dbo.GiftDeliveryEvents'', ''U'') IS NOT NULL
      DELETE FROM dbo.GiftDeliveryEvents WHERE user_id = @target_user_id;
    IF OBJECT_ID(''dbo.GiftDeliveries'', ''U'') IS NOT NULL
      DELETE FROM dbo.GiftDeliveries WHERE user_id = @target_user_id;
    IF OBJECT_ID(''dbo.GiftItems'', ''U'') IS NOT NULL
      DELETE FROM dbo.GiftItems WHERE user_id = @target_user_id;
    IF OBJECT_ID(''dbo.UserGifts'', ''U'') IS NOT NULL
      DELETE FROM dbo.UserGifts WHERE user_id = @target_user_id;

    -- Xóa tương tác, sự kiện và nhắc lịch
    DELETE FROM dbo.InteractionNotes WHERE user_id = @target_user_id;
    DELETE FROM dbo.EventParticipants WHERE user_id = @target_user_id;
    DELETE FROM dbo.EventCompletions WHERE user_id = @target_user_id;
    DELETE FROM dbo.ReminderDeliveries WHERE user_id = @target_user_id;
    DELETE FROM dbo.SchedulesEvents WHERE user_id = @target_user_id;
    IF OBJECT_ID(''dbo.UserEventTypes'', ''U'') IS NOT NULL
      DELETE FROM dbo.UserEventTypes WHERE user_id = @target_user_id;

    -- Xóa người thân và nhóm
    DELETE FROM dbo.RelativeTags WHERE user_id = @target_user_id;
    IF OBJECT_ID(''dbo.RelationshipGroups'', ''U'') IS NOT NULL
      DELETE FROM dbo.RelationshipGroups WHERE user_id = @target_user_id;
    DELETE FROM dbo.Relatives WHERE user_id = @target_user_id;

    -- Xóa cấu hình và sự đồng thuận
    DELETE FROM dbo.ConsentRecords WHERE user_id = @target_user_id;
    DELETE FROM dbo.UserSettings WHERE user_id = @target_user_id;

    -- Ghi nhật ký kiểm toán trước khi xóa user cha
    INSERT INTO dbo.AdminAuditLog (admin_id, target_id, action, reason)
    VALUES (@admin_user_id, @target_user_id, ''DELETE_ACCOUNT'', @reason);

    -- Xóa bản ghi định danh Better-Auth
    DELETE FROM dbo.account WHERE userId = @target_user_id;
    DELETE FROM dbo.verification WHERE value = @target_user_id;
    DELETE FROM dbo.[session] WHERE userId = @target_user_id;
    DELETE FROM dbo.[user] WHERE id = @target_user_id;

    COMMIT TRANSACTION;
    SELECT CAST(''DELETED'' AS varchar(16)) AS status;
  END TRY
  BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    -- Nếu tranh chấp khóa hoặc lỗi purge, giữ trạng thái DELETION_PENDING
    SELECT CAST(''PENDING'' AS varchar(16)) AS status;
  END CATCH;
END');

-- 5. PHÂN QUYỀN TRUY CẬP CHO ROLES CSDL
GRANT SELECT, INSERT ON dbo.AdminAuditLog TO memoha_auth;
GRANT EXECUTE ON dbo.AdminGetAccountMetrics TO memoha_auth;
GRANT EXECUTE ON dbo.AdminSetAccountStatus TO memoha_auth;
GRANT EXECUTE ON dbo.AdminDeleteAccount TO memoha_auth;

DENY SELECT, INSERT, UPDATE, DELETE ON dbo.AdminAuditLog TO memoha_runtime;
```

---

## 5. HỢP ĐỒNG GIAO TIẾP API (API CONTRACT SPECIFICATION)

Toàn bộ endpoint thuộc namespace `/api/admin/accounts` đều bắt buộc:
1. Đăng nhập với `requireCatalogAdmin(request.headers)`.
2. Trả header chuẩn `Content-Type: application/json; charset=utf-8`.
3. Mã lỗi chuẩn hóa định dạng JSON: `{ "code": string, "message": string, "details"?: any }`.

```
+-----------------------------------------------------------------------------------------------------------------------------------------+
| VERB & PATH                           | MÔ TẢ NGHIỆP VỤ                 | REQUEST BODY / QUERY               | PHẢN HỒI THÀNH CÔNG (200/201)     |
+-----------------------------------------------------------------------------------------------------------------------------------------+
| GET /api/admin/accounts/stats         | 3 thẻ thống kê tổng quan        | Không                              | 200 OK: { totalUsers, newUsers,   |
|                                       | (AC-01.3, AC-01.4)              |                                    |   lockedUsers }                   |
+-----------------------------------------------------------------------------------------------------------------------------------------+
| GET /api/admin/accounts               | Danh sách tài khoản phân trang  | ?page=1&limit=10&search=&status=   | 200 OK: { items: AccountItem[],   |
|                                       | đa tiêu chí (US-02, US-03)      | &role=                             |   pagination: { ... } }           |
+-----------------------------------------------------------------------------------------------------------------------------------------+
| GET /api/admin/accounts/{id}          | Chi tiết hồ sơ, phiên & metrics | Không (Param: user id UUID)        | 200 OK: { account, session,       |
|                                       | (Drawer AC-04.2..04.4)          |                                    |   metrics: { totalRel, totalEvt } }|
+-----------------------------------------------------------------------------------------------------------------------------------------+
| PATCH /api/admin/accounts/{id}/status | Khóa / Mở khóa tài khoản        | JSON: { status: "ACTIVE"|"DISABLED"| 200 OK: { success: true,          |
|                                       | (US-05, US-07)                  |   , reason?: string }              |   account_status: string }        |
+-----------------------------------------------------------------------------------------------------------------------------------------+
| DELETE /api/admin/accounts/{id}       | Xóa tài khoản 2 pha an toàn     | JSON: { emailConfirmation: string, | 200 OK: { success: true,          |
|                                       | (US-06, US-07)                  |   reason?: string }                |   status: "DELETED"|"PENDING" }   |
+-----------------------------------------------------------------------------------------------------------------------------------------+
```

### 5.1 `GET /api/admin/accounts/stats`
- **Mục đích:** Cung cấp dữ liệu cho 3 thẻ thống kê Header (`AC-01.3`, `AC-01.4`).
- **Phản hồi mẫu (`200 OK`):**
```json
{
  "totalUsers": 25,
  "newUsersThisWeek": 6,
  "lockedUsers": 2
}
```

### 5.2 `GET /api/admin/accounts`
- **Query Parameters:**
  - `page`: Số trang hiện tại (mặc định `1`, số nguyên `>= 1`).
  - `limit`: Số lượng tài khoản trên trang (mặc định `10`, cố định `10` theo `AC-03.3`, tối đa `50`).
  - `search`: Chuỗi tìm kiếm theo tên hoặc email (`AC-02.1`, tối đa 100 ký tự).
  - `status`: Bộ lọc trạng thái (`ALL` | `ACTIVE` | `DISABLED` | `DELETION_PENDING` | `PENDING_EMAIL` | `PENDING_CONSENT`). Mặc định `ALL`.
  - `role`: Bộ lọc vai trò (`ALL` | `USER` | `CATALOG_ADMIN`). Mặc định `ALL`.
- **Logic xử lý truy vấn phía máy chủ:**
  - Lọc theo `AND` giữa tìm kiếm, trạng thái và vai trò (`AC-02.4`).
  - Tìm kiếm không phân biệt hoa thường: `LOWER(name) LIKE @term OR LOWER(email) LIKE @term`.
  - Sắp xếp tất định: `ORDER BY createdAt DESC, id ASC`.
  - Phân trang SQL Server: `OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`.
- **Phản hồi mẫu (`200 OK`):**
```json
{
  "items": [
    {
      "id": "7f309169-2b17-48a5-8a51-25a4fddf6759",
      "name": "Nguyễn Hoàng",
      "email": "admin@memoha.com",
      "emailVerified": true,
      "image": null,
      "appRole": "CATALOG_ADMIN",
      "accountStatus": "ACTIVE",
      "createdAt": "2026-09-25T08:30:00.000Z",
      "initials": "NH"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "totalItems": 25,
    "totalPages": 3,
    "hasPreviousPage": false,
    "hasNextPage": true
  }
}
```

### 5.3 `GET /api/admin/accounts/{id}`
- **Mục đích:** Cung cấp thông tin đầy đủ cho User Detail Drawer (`US-04`).
- **Phản hồi mẫu (`200 OK`):**
```json
{
  "account": {
    "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "name": "Trần Thị Lan",
    "email": "lan.tran@example.com",
    "emailVerified": true,
    "image": "https://cdn.example.com/avatars/lan.jpg",
    "appRole": "USER",
    "accountStatus": "ACTIVE",
    "createdAt": "2026-10-01T14:15:00.000Z"
  },
  "session": {
    "lastLoginAt": "2026-11-02T10:45:00.000Z",
    "ipAddress": "14.161.20.105",
    "userAgent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0"
  },
  "metrics": {
    "totalRelatives": 8,
    "totalEvents": 14
  }
}
```
*(Lưu ý: Nếu không có active session nào trong `dbo.[session]`, `session` trả về `null` để UI hiển thị thông báo rỗng).*

### 5.4 `PATCH /api/admin/accounts/{id}/status`
- **Request Body:**
```json
{
  "status": "DISABLED",
  "reason": "Vi phạm điều khoản dịch vụ (tài khoản spam)"
}
```
- **Quy tắc kiểm duyệt & Mã lỗi trả về:**
  - Nếu `id === currentAdmin.userId`: Trả về `400 Bad Request` kèm code `SELF_ACTION_NOT_ALLOWED` (*"Không thể tự khóa hoặc mở khóa tài khoản của chính mình."* - `AC-07.1`).
  - Nếu target là `CATALOG_ADMIN` và là admin hoạt động duy nhất: Trả về `400 Bad Request` kèm code `LAST_ADMIN_PROTECTED` (*"Hệ thống phải có ít nhất một Quản trị viên đang hoạt động. Không thể khóa Quản trị viên cuối cùng."* - `AC-07.2`).
  - Nếu thành công: Trả về `200 OK` kèm `{ "success": true, "accountStatus": "DISABLED", "updatedAt": "..." }`.

### 5.5 `DELETE /api/admin/accounts/{id}`
- **Request Body:**
```json
{
  "emailConfirmation": "lan.tran@example.com",
  "reason": "Xóa theo yêu cầu hỗ trợ người dùng qua ticket #1024"
}
```
- **Quy tắc kiểm duyệt & Mã lỗi:**
  - Kiểm tra email xác nhận: Nếu `emailConfirmation.trim().toLowerCase() !== targetUser.email.toLowerCase()`: Trả về `400 Bad Request` (`EMAIL_CONFIRMATION_MISMATCH`).
  - Nếu `id === currentAdmin.userId`: Trả về `400 Bad Request` (`SELF_ACTION_NOT_ALLOWED`).
  - Nếu target là `CATALOG_ADMIN` và là admin cuối cùng: Trả về `400 Bad Request` (`LAST_ADMIN_PROTECTED`).
  - Nếu thành công: Trả về `200 OK` kèm `{ "success": true, "status": "DELETED" }`.

---

## 6. CƠ CHẾ TỰ BẢO VỆ VÀ AN TOÀN ĐỒNG THỜI (SELF-PROTECTION & CONCURRENCY-SAFE LAST-ADMIN GUARD)

Để đáp ứng trọn vẹn yêu cầu `US-07` và bài toán chịu tải phi chức năng:

```
                                  [Admin Yêu Cầu Khóa / Xóa Admin B]
                                                  │
                                                  ▼
                                ┌───────────────────────────────────┐
                                │ Kiểm tra Self-Protection          │
                                │ adminId === targetId?             │
                                └─────────────────┬─────────────────┘
                                       Có         │        Không
                         ┌────────────────────────┴───────────────────────┐
                         ▼                                                ▼
              [400 SELF_ACTION_NOT_ALLOWED]                 ┌───────────────────────────┐
                                                            │ Target có role            │
                                                            │ CATALOG_ADMIN?            │
                                                            └─────────────┬─────────────┘
                                                                 Có       │     Không
                                       ┌──────────────────────────────────┘       │
                                       ▼                                          ▼
                      ┌─────────────────────────────────┐                 [Thực thi bình thường]
                      │ BEGIN TRANSACTION               │
                      │ SELECT COUNT(1) FROM dbo.[user] │
                      │ WITH (UPDLOCK, HOLDLOCK)        │
                      │ WHERE role='CATALOG_ADMIN'      │
                      │   AND status='ACTIVE'           │
                      │   AND id <> targetId            │
                      └────────────────┬────────────────┘
                                       │
                      ┌────────────────┴────────────────┐
                      ▼                                 ▼
                 activeCount < 1                  activeCount >= 1
                      │                                 │
                      ▼                                 ▼
        [ROLLBACK & THROW 51021]            [Thực hiện Lock / Delete]
        [400 LAST_ADMIN_PROTECTED]          [Ghi AdminAuditLog]
                                            [COMMIT TRANSACTION]
```

### 6.1 Giải quyết triệt để xung đột đồng thời (Race Condition Protection)
- **Kịch bản rủi ro:** Hệ thống có 2 Admin A và B. Cùng một thời điểm, Admin A gửi request xóa Admin B, và Admin B gửi request xóa Admin A. Nếu chỉ kiểm tra bằng câu lệnh `SELECT COUNT` thông thường không có khóa, cả 2 tiến trình đều thấy `count = 2`, dẫn đến cả 2 tài khoản đều bị xóa, hệ thống mất sạch quyền Quản trị viên!
- **Giải pháp xử lý:** Sử dụng gợi ý khóa `WITH (UPDLOCK, HOLDLOCK)` trong câu lệnh SQL kiểm tra Admin. Khóa này sẽ khóa phạm vi giao dịch ở cấp độ Serializable, buộc tiến trình thứ 2 phải chờ tiến trình thứ nhất hoàn tất. Khi tiến trình 1 hoàn tất xóa Admin B, tiến trình 2 được đánh thức và kiểm tra lại sẽ thấy số lượng admin còn lại bằng 0, lập tức bị chặn lại và ném lỗi `51021 LAST_ADMIN_PROTECTED`.

---

## 7. QUY TRÌNH XÓA 2 PHA VÀ BẢO TOÀN DỮ LIỆU (2-PHASE DELETION & PURGE LIFECYCLE)

Theo đúng quy chuẩn `US-06`, quy trình xóa tài khoản quản trị diễn ra theo 2 pha tách biệt:

### Pha 1: Chuyển trạng thái & Thu hồi phiên (Immediate Revocation)
1. Cập nhật `dbo.[user].account_status = 'DELETION_PENDING'`.
2. Xóa sạch mọi phiên làm việc `DELETE FROM dbo.[session] WHERE userId = @targetUserId`.
3. Người dùng lập tức bị đăng xuất trên mọi thiết bị; mọi API call tiếp theo đều bị `requireActiveActor` trả về `403 FORBIDDEN`.

### Pha 2: Dọn dẹp dữ liệu con (Child-first Cascade Purge)
Thực hiện trong transaction nguyên tử theo đúng thứ tự phụ thuộc bảng (tránh lỗi xung đột Foreign Key):
1. `dbo.GiftFollowups` (V015)
2. `dbo.GiftDeliveryEvents` (V015)
3. `dbo.GiftDeliveries` (V015)
4. `dbo.GiftItems` (V015)
5. `dbo.UserGifts` (V009/V012)
6. `dbo.InteractionNotes` (V004)
7. `dbo.EventParticipants` (V004)
8. `dbo.EventCompletions` (V004)
9. `dbo.ReminderDeliveries` (V005/V008)
10. `dbo.SchedulesEvents` (V004)
11. `dbo.UserEventTypes` (V013/V014)
12. `dbo.RelativeTags` (V003)
13. `dbo.RelationshipGroups` (V011)
14. `dbo.Relatives` (V003)
15. `dbo.ConsentRecords` (V002)
16. `dbo.UserSettings` (V002)
17. Ghi nhận kiểm toán `dbo.AdminAuditLog`
18. Xóa `dbo.account`, `dbo.verification`, `dbo.[session]` và cuối cùng là `dbo.[user]`.

---

## 8. BẢO MẬT, QUYỀN RIÊNG TƯ & CHECKLIST KIỂM THỬ AN NINH (SECURITY & PRIVACY CONTROLS)

### 8.1 Bảo vệ quyền riêng tư & Ngăn chặn lộ lọt thông tin (PII Protection)
- **Không trả về dữ liệu mật:** API quản trị tuyệt đối không bao giờ trả về trường mật khẩu băm (`password`), mã xác thực email (`verification token`), hoặc nội dung chi tiết các ghi chú nhạy cảm (`InteractionNotes`).
- **Mặt nạ hiển thị thông tin:** Trên giao diện danh sách, email và IP được trình bày rõ ràng cho Admin phục vụ hỗ trợ người dùng, nhưng tuyệt đối không log IP/UserAgent vào console client.
- **Tính bất biến của Audit Log:** Bảng `dbo.AdminAuditLog` chỉ cho phép `INSERT` và `SELECT`, tuyệt đối cấm `UPDATE` và `DELETE` từ các vai trò ứng dụng thông thường.

### 8.2 Phạm vi rà soát bảo mật cho DevSecOps / Security Review (Security Checklist)
| Mã kiểm soát | Nội dung kiểm tra bảo mật bắt buộc | Kỳ vọng nghiệm thu |
|---|---|---|
| **SEC-01** | Kiểm tra phân quyền máy chủ trên toàn bộ API `/api/admin/accounts/*` | Gọi không token -> `401`. Gọi với token `USER` -> `403`. Chỉ `CATALOG_ADMIN` hợp lệ mới truy cập được. |
| **SEC-02** | Thử nghiệm tự khóa và tự xóa chính mình (Self-protection) | Gửi API khóa/xóa với `targetId === currentAdminId` -> Bắt buộc trả về `400 SELF_ACTION_NOT_ALLOWED`. |
| **SEC-03** | Thử nghiệm khóa hoặc xóa Quản trị viên cuối cùng (Last-Admin Guard) | Tạo môi trường chỉ có 1 Admin, gửi request khóa/xóa -> Bắt buộc trả về `400 LAST_ADMIN_PROTECTED`. |
| **SEC-04** | Thử nghiệm tấn công tranh chấp đồng thời (Concurrency Test) | Dùng 2 tiến trình đồng thời gọi xóa chéo 2 Admin cuối -> Đúng 1 tiến trình thành công, tiến trình kia bị chặn. |
| **SEC-05** | Xác minh thu hồi phiên làm việc tức thì (Session Eviction) | Khi tài khoản bị khóa hoặc xóa -> Token phiên cũ gọi vào bất kỳ API nào lập tức bị trả `403 FORBIDDEN` hoặc `401`. |
| **SEC-06** | Kiểm tra xác thực email khi xóa (Email Confirmation Enforcement) | Gửi request `DELETE` với email sai lệch hoặc rỗng -> Bị từ chối ngay lập tức với `400 EMAIL_CONFIRMATION_MISMATCH`. |

---

## 9. MA TRẬN TRUY VẾT YÊU CẦU ĐẦY ĐỦ (30/30 ACCEPTANCE CRITERIA)

| User Story | Mã AC | Tiêu chí nghiệm thu (Acceptance Criteria) | Hiện thực hóa kỹ thuật trong Architecture Contract |
|---|---|---|---|
| **US-01** | AC-01.1 | Bảo vệ quyền truy cập Admin phía Server | `requireCatalogAdmin` trên route layout và API handlers. |
| | AC-01.2 | Chặn User thường và Khách vãng lai | Redirect về `/home` / `/login` trên UI; API trả `401`/`403`. |
| | AC-01.3 | Header & 3 Thẻ thống kê tổng quan | Endpoint `GET /api/admin/accounts/stats` trả `totalUsers`, `newUsers`, `lockedUsers`. |
| | AC-01.4 | Định nghĩa mốc "Người dùng mới tuần này" | Tính từ `00:00:00.000` Thứ Hai tuần hiện tại theo giờ `Asia/Ho_Chi_Minh`. |
| **US-02** | AC-02.1 | Tìm kiếm Tên hoặc Email (Case-insensitive & VN) | Query param `search`, lọc `LOWER(name) LIKE` hoặc `LOWER(email) LIKE`. |
| | AC-02.2 | Lọc theo Trạng thái tài khoản | Query param `status`, hỗ trợ `ALL`, `ACTIVE`, `DISABLED`, `DELETION_PENDING`, `PENDING_EMAIL`. |
| | AC-02.3 | Lọc theo Vai trò | Query param `role`, hỗ trợ `ALL`, `USER`, `CATALOG_ADMIN`. |
| | AC-02.4 | Kết hợp đa tiêu chí Tìm kiếm & Bộ lọc | Áp dụng mệnh đề `AND` giữa search, status và role trong câu lệnh SQL. |
| | AC-02.5 | Trạng thái rỗng & Nút "Xóa bộ lọc" | Trả mảng rỗng `items: []`, `totalItems: 0`; UI render Empty state và reset query. |
| **US-03** | AC-03.1 | Cấu trúc 6 cột chuẩn mực trên bảng | Endpoint `GET /api/admin/accounts` trả đủ 6 trường dữ liệu chuẩn. |
| | AC-03.2 | Render Avatar kèm fallback Initials | API trả trường `initials` được tính sẵn từ 2 chữ cái đầu của Họ và Tên. |
| | AC-03.3 | Phân trang chuẩn 10 dòng / trang | Tham số `limit=10`, tính toán `totalPages = CEILING(totalItems / 10)`. |
| | AC-03.4 | Kiểm soát biên phân trang Previous/Next | Trả cờ `hasPreviousPage` và `hasNextPage` trong đối tượng `pagination`. |
| | AC-03.5 | Bảo toàn bộ lọc và reset về trang 1 khi lọc | Query URL bảo toàn trạng thái; đổi search/filter luôn set `page = 1`. |
| **US-04** | AC-04.1 | Menu Kebab ngữ cảnh theo trạng thái | Trả trường `accountStatus` chuẩn để client render đúng menu action. |
| | AC-04.2 | Mở Drawer chi tiết người dùng (Read-only) | Endpoint `GET /api/admin/accounts/{id}` trả hồ sơ định danh chỉ đọc. |
| | AC-04.3 | Hiển thị phiên đăng nhập gần nhất | Truy vấn `MAX(updatedAt)` từ `dbo.[session]`; trả `null` nếu không có. |
| | AC-04.4 | Hiển thị tổng số sự kiện và người thân | Thủ tục `dbo.AdminGetAccountMetrics` đếm an toàn với RLS. |
| | AC-04.5 | Đóng Drawer mượt mà & Focus restoration | Cơ chế quản lý trạng thái Drawer trên Frontend React. |
| **US-05** | AC-05.1 | Modal xác nhận Khóa tài khoản | Frontend Modal cảnh báo nêu rõ tên, email và thu hồi phiên. |
| | AC-05.2 | Khóa tài khoản thành công & Thu hồi phiên | `PATCH /api/admin/accounts/{id}/status` set `DISABLED` và xóa `[session]`. |
| | AC-05.3 | Modal xác nhận Mở khóa tài khoản | Frontend Modal nhẹ nhàng xác nhận khôi phục quyền truy cập. |
| | AC-05.4 | Mở khóa tài khoản thành công | `PATCH /api/admin/accounts/{id}/status` set `ACTIVE` và cho phép login lại. |
| **US-06** | AC-06.1 | Modal cảnh báo Xóa tài khoản nguy hiểm | Frontend Destructive Modal hiển thị cảnh báo mất vĩnh viễn dữ liệu. |
| | AC-06.2 | Xác thực nhập email người dùng | Client kiểm tra khớp email trước khi enable nút; Server kiểm tra lại bắt buộc. |
| | AC-06.3 | Chuyển DELETION_PENDING và Purge dữ liệu | `DELETE /api/admin/accounts/{id}` gọi `dbo.AdminDeleteAccount` 2 pha. |
| | AC-06.4 | Xử lý lỗi an toàn khi xóa | Quản lý lỗi bằng Transaction, giữ trạng thái an toàn, không xóa dở dang. |
| **US-07** | AC-07.1 | Self-protection (chặn tự khóa/tự xóa) | Kiểm tra `adminId === targetId` ở cả API handler lẫn Stored Procedure. |
| | AC-07.2 | Last-Admin Guard an toàn đồng thời | Khóa `WITH (UPDLOCK, HOLDLOCK)` bảo đảm luôn còn >= 1 Admin hoạt động. |
| | AC-07.3 | Phản hồi lỗi thân thiện và an toàn | Trả mã lỗi JSON chuẩn hóa (`400`), không làm lộ chi tiết SQL/Stack trace. |

---

## 10. KẾ HOẠCH BÀN GIAO & HƯỚNG DẪN TRIỂN KHAI (IMPLEMENTATION RUNBOOK)

1. **Thứ tự thực hiện cho Developer (`NHA-25`):**
   - **Bước 1 (DB Migration):** Tạo file migration `migrations/V016__admin_account_management.sql` chứa bảng `dbo.AdminAuditLog` và các Stored Procedure quản trị.
   - **Bước 2 (Backend Repository & Services):** Tạo `src/features/admin/accounts-repository.ts` kết nối `createAuthPool()` để thực thi các Stored Procedure và truy vấn danh sách.
   - **Bước 3 (API Route Handlers):** Tạo các files:
     - `src/app/api/admin/accounts/stats/route.ts`
     - `src/app/api/admin/accounts/route.ts`
     - `src/app/api/admin/accounts/[id]/route.ts`
     - `src/app/api/admin/accounts/[id]/status/route.ts`
   - **Bước 4 (Frontend UI Page):** Xây dựng `src/app/(admin)/accounts/page.tsx` bám sát wireframe Mục 2 và thiết kế component của UI/UX `NHA-27`. Tái sử dụng các tokens giao diện từ trang Admin Catalog.
2. **Kế hoạch Rollback (Backout Strategy):**
   - Migration V016 là cộng dồn, hoàn toàn không sửa đổi cấu trúc bảng người dùng cũ.
   - Nếu cần rollback tính năng: Chỉ cần tắt điều hướng trên thanh menu Admin và vô hiệu hóa các file API route; CSDL không cần rollback dữ liệu người dùng cũ.
