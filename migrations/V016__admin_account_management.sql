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

  BEGIN TRANSACTION;
  BEGIN TRY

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

    UPDATE dbo.[user]
    SET account_status = @new_status, updatedAt = SYSUTCDATETIME()
    WHERE id = @target_user_id;
    SELECT updatedAt AS updatedAt FROM dbo.[user] WHERE id = @target_user_id;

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

  BEGIN TRANSACTION;
  BEGIN TRY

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

  COMMIT TRANSACTION;
  END TRY
  BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
  END CATCH;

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
