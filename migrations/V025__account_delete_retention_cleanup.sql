-- Correct account purge audit/FK handling and queue deletion of user upload directories.
IF OBJECT_ID(N'dbo.AdminAuditLog', N'U') IS NULL
  THROW 51050, 'V025 requires dbo.AdminAuditLog from V016.', 1;
IF COL_LENGTH(N'dbo.AdminAuditLog', N'admin_id') IS NULL OR COL_LENGTH(N'dbo.AdminAuditLog', N'target_id') IS NULL
  THROW 51050, 'V025 requires the V016 AdminAuditLog columns.', 1;
IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id=OBJECT_ID(N'dbo.AdminAuditLog') AND name=N'admin_id' AND is_nullable=1)
  THROW 51050, 'V025 requires AdminAuditLog.admin_id to remain NOT NULL.', 1;
IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id=OBJECT_ID(N'dbo.AdminAuditLog') AND name=N'target_id' AND is_nullable=1)
  THROW 51050, 'V025 requires AdminAuditLog.target_id to remain NOT NULL.', 1;
IF NOT EXISTS (
  SELECT 1 FROM sys.foreign_keys fk
  JOIN sys.foreign_key_columns fkc ON fkc.constraint_object_id=fk.object_id
  JOIN sys.columns pc ON pc.object_id=fk.parent_object_id AND pc.column_id=fkc.parent_column_id
  JOIN sys.columns rc ON rc.object_id=fk.referenced_object_id AND rc.column_id=fkc.referenced_column_id
  WHERE fk.name=N'FK_AdminAuditLog_Admin'
    AND fk.parent_object_id=OBJECT_ID(N'dbo.AdminAuditLog')
    AND fk.referenced_object_id=OBJECT_ID(N'dbo.user')
    AND pc.name=N'admin_id' AND rc.name=N'id'
    AND fk.delete_referential_action=0
)
  THROW 51050, 'V025 requires FK_AdminAuditLog_Admin with NO ACTION.', 1;
IF OBJECT_ID(N'dbo.FeedbackAttachmentCleanup', N'U') IS NULL
  OR OBJECT_ID(N'dbo.feedback', N'U') IS NULL
  OR OBJECT_ID(N'dbo.InteractionTypes', N'U') IS NULL
  OR COL_LENGTH(N'dbo.InteractionTypes', N'user_id') IS NULL
  OR OBJECT_ID(N'dbo.AdminDeleteAccount', N'P') IS NULL
  OR OBJECT_ID(N'dbo.RequestAndDeleteAccount', N'P') IS NULL
  THROW 51050, 'V025 requires the V019 and V024 schema and purge procedures.', 1;

-- V016 has no target FK, so remove historical rows left behind by purges predating V025.
DELETE audit
FROM dbo.AdminAuditLog AS audit
WHERE NOT EXISTS (SELECT 1 FROM dbo.[user] AS target WHERE target.id=audit.target_id);

CREATE TABLE dbo.UserUploadCleanup (
  id uniqueidentifier NOT NULL CONSTRAINT PK_UserUploadCleanup PRIMARY KEY DEFAULT NEWID(),
  user_hash char(64) NOT NULL CONSTRAINT UQ_UserUploadCleanup_user_hash UNIQUE,
  attempt_count int NOT NULL CONSTRAINT DF_UserUploadCleanup_attempt_count DEFAULT (0),
  available_at datetime2(3) NOT NULL CONSTRAINT DF_UserUploadCleanup_available_at DEFAULT SYSUTCDATETIME(),
  locked_until datetime2(3) NULL,
  lease_token uniqueidentifier NULL,
  created_at datetime2(3) NOT NULL CONSTRAINT DF_UserUploadCleanup_created_at DEFAULT SYSUTCDATETIME(),
  CONSTRAINT CK_UserUploadCleanup_user_hash CHECK (
    DATALENGTH(user_hash)=64
    AND user_hash COLLATE Latin1_General_100_BIN2 NOT LIKE '%[^0-9a-f]%'
  )
);
CREATE INDEX IX_UserUploadCleanup_available ON dbo.UserUploadCleanup(available_at, locked_until, id)
  INCLUDE (attempt_count, created_at);

EXEC(N'CREATE OR ALTER PROCEDURE dbo.AssertActiveUserUpload
  @user_id varchar(36)
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @context_user varchar(36)=CONVERT(varchar(36),SESSION_CONTEXT(N''user_id'')), @stored_user varchar(36);
  IF @context_user IS NULL OR LOWER(@context_user)<>LOWER(@user_id)
    THROW 51034, N''Upload owner does not match session context.'', 1;
  SELECT @stored_user=id FROM dbo.[user] WITH (HOLDLOCK, ROWLOCK)
  WHERE id=@user_id AND app_role=''USER'' AND account_status=''ACTIVE'';
  IF @stored_user IS NULL THROW 51035, N''Active account required for user upload.'', 1;
END');

-- Intentionally has no direct grants: only the owner-executed purge helper may enqueue.
EXEC(N'CREATE OR ALTER PROCEDURE dbo.EnqueueUserUploadCleanup
  @user_id varchar(36)
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @canonical_id varchar(36), @user_hash char(64), @catalog_hash char(64);
  SELECT @canonical_id=id FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK)
  WHERE id=@user_id AND account_status=''DELETION_PENDING'';
  IF @canonical_id IS NULL THROW 51040, N''Pending account required for upload cleanup.'', 1;
  SET @user_hash=LOWER(CONVERT(char(64),HASHBYTES(''SHA2_256'',CONVERT(varchar(36),@canonical_id)),2));
  SET @catalog_hash=LOWER(CONVERT(char(64),HASHBYTES(''SHA2_256'',CONVERT(varchar(36),''catalog'')),2));
  IF @user_hash=@catalog_hash THROW 51040, N''Reserved upload scope cannot be queued.'', 1;
  IF NOT EXISTS (SELECT 1 FROM dbo.UserUploadCleanup WITH (UPDLOCK, HOLDLOCK) WHERE user_hash=@user_hash)
    INSERT dbo.UserUploadCleanup(user_hash) VALUES (@user_hash);
END');

EXEC(N'CREATE OR ALTER PROCEDURE dbo.ClaimUserUploadCleanup
  @batch_size int=20
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  IF @batch_size<1 OR @batch_size>100 SET @batch_size=20;
  DECLARE @now datetime2(3)=SYSUTCDATETIME();
  ;WITH pending AS (
    SELECT TOP (@batch_size) id FROM dbo.UserUploadCleanup WITH (READPAST, UPDLOCK, ROWLOCK)
    WHERE available_at<=@now AND (locked_until IS NULL OR locked_until<=@now)
    ORDER BY available_at, created_at, id
  )
  UPDATE q SET locked_until=DATEADD(minute,5,@now), lease_token=NEWID(), attempt_count=attempt_count+1
  OUTPUT inserted.id, inserted.user_hash AS userHash, inserted.lease_token AS leaseToken,
    inserted.attempt_count AS attemptCount
  FROM dbo.UserUploadCleanup q JOIN pending ON pending.id=q.id;
END');

EXEC(N'CREATE OR ALTER PROCEDURE dbo.CompleteUserUploadCleanup
  @id uniqueidentifier,
  @lease_token uniqueidentifier,
  @success bit
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  IF @success=1
    DELETE dbo.UserUploadCleanup WHERE id=@id AND lease_token=@lease_token;
  ELSE
    UPDATE dbo.UserUploadCleanup
      SET available_at=DATEADD(second,CASE WHEN attempt_count>=8 THEN 3600 ELSE POWER(2,attempt_count) END,SYSUTCDATETIME()),
        locked_until=NULL, lease_token=NULL
      WHERE id=@id AND lease_token=@lease_token;
  IF @@ROWCOUNT=0 THROW 51041, N''Upload cleanup lease is stale.'', 1;
END');

EXEC(N'CREATE OR ALTER PROCEDURE dbo.GetUserUploadCleanupHealth
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  SELECT COUNT_BIG(1) AS pendingJobs,
    COALESCE(DATEDIFF_BIG(second,MIN(created_at),SYSUTCDATETIME()),0) AS oldestAgeSeconds,
    COALESCE(MAX(attempt_count),0) AS maxAttempts
  FROM dbo.UserUploadCleanup;
END');

-- Existing requests that stalled before V025 must receive the same durable cleanup job on retry.
DECLARE @catalog_hash char(64)=LOWER(CONVERT(char(64),HASHBYTES('SHA2_256',CONVERT(varchar(36),'catalog')),2));
INSERT dbo.UserUploadCleanup(user_hash)
SELECT LOWER(CONVERT(char(64),HASHBYTES('SHA2_256',CONVERT(varchar(36),u.id)),2))
FROM dbo.[user] u
WHERE u.account_status='DELETION_PENDING'
  AND LOWER(CONVERT(char(64),HASHBYTES('SHA2_256',CONVERT(varchar(36),u.id)),2))<>@catalog_hash
  AND NOT EXISTS (SELECT 1 FROM dbo.UserUploadCleanup q
    WHERE q.user_hash=LOWER(CONVERT(char(64),HASHBYTES('SHA2_256',CONVERT(varchar(36),u.id)),2)));

EXEC(N'CREATE OR ALTER PROCEDURE dbo.PurgeUserAccount
  @user_id varchar(36)
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  IF NOT EXISTS (SELECT 1 FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK) WHERE id=@user_id AND account_status=''DELETION_PENDING'')
    THROW 51040, N''Pending account required for purge.'', 1;
  EXEC sys.sp_set_session_context @key=N''user_id'', @value=@user_id;
  EXEC sys.sp_set_session_context @key=N''feedback_admin'', @value=1;
  EXEC dbo.EnqueueUserUploadCleanup @user_id=@user_id;
  INSERT dbo.FeedbackAttachmentCleanup(storage_key)
    SELECT f.attachment_storage_key FROM dbo.[feedback] f
    WHERE f.userId=@user_id AND f.attachment_storage_key IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM dbo.FeedbackAttachmentCleanup q WHERE q.storage_key=f.attachment_storage_key);
  DELETE dbo.[feedback] WHERE userId=@user_id;
  EXEC sys.sp_set_session_context @key=N''feedback_admin'', @value=NULL;

  DELETE dbo.GiftFollowups WHERE user_id=@user_id;
  DELETE dbo.GiftDeliveryEvents WHERE user_id=@user_id;
  DELETE dbo.GiftDeliveries WHERE user_id=@user_id;
  DELETE dbo.GiftItems WHERE user_id=@user_id;
  DELETE dbo.UserGifts WHERE user_id=@user_id;
  DELETE dbo.InteractionNotes WHERE user_id=@user_id;
  DELETE dbo.InteractionTypes WHERE user_id=@user_id;
  DELETE dbo.EventParticipants WHERE user_id=@user_id;
  DELETE dbo.EventCompletions WHERE user_id=@user_id;
  DELETE dbo.ReminderDeliveries WHERE user_id=@user_id;
  DELETE dbo.SchedulesEvents WHERE user_id=@user_id;
  DELETE dbo.UserEventTypes WHERE user_id=@user_id;
  DELETE dbo.UserEventTypeSeedState WHERE user_id=@user_id;
  DELETE dbo.UserReminderOffsets WHERE user_id=@user_id;
  DELETE dbo.RelativeTags WHERE user_id=@user_id;
  DELETE dbo.RelationshipGroups WHERE user_id=@user_id;
  DELETE dbo.Relatives WHERE user_id=@user_id;
  DELETE dbo.ConsentRecords WHERE user_id=@user_id;
  DELETE dbo.UserSettings WHERE user_id=@user_id;
  DELETE dbo.account WHERE userId=@user_id;
  DELETE dbo.verification WHERE value=@user_id;
  DELETE dbo.[session] WHERE userId=@user_id;
  DELETE dbo.AdminAuditLog WHERE admin_id=@user_id OR target_id=@user_id;
  DELETE dbo.[user] WHERE id=@user_id;
  EXEC sys.sp_set_session_context @key=N''feedback_admin'', @value=NULL;
  EXEC sys.sp_set_session_context @key=N''user_id'', @value=NULL;
END');

EXEC(N'CREATE OR ALTER PROCEDURE dbo.AdminDeleteAccount
  @admin_user_id varchar(36),
  @target_user_id varchar(36),
  @reason nvarchar(500)=NULL
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  IF LOWER(@admin_user_id)=LOWER(@target_user_id) THROW 51020, N''Khong the tu xoa tai khoan cua chinh minh.'', 1;
  BEGIN TRY
    BEGIN TRANSACTION;
    IF NOT EXISTS (SELECT 1 FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK) WHERE id=@admin_user_id AND app_role=''CATALOG_ADMIN'' AND account_status=''ACTIVE'')
      THROW 51036, N''Active administrator required.'', 1;
    DECLARE @target_role varchar(16), @target_status varchar(24);
    SELECT @target_role=app_role,@target_status=account_status FROM dbo.[user] WITH (UPDLOCK,HOLDLOCK) WHERE id=@target_user_id;
    IF @target_status IS NULL THROW 51024, N''Account not found.'', 1;
    IF @target_role=''CATALOG_ADMIN'' AND @target_status=''ACTIVE''
    BEGIN
      DECLARE @active_admins int;
      SELECT @active_admins=COUNT(1) FROM dbo.[user] WITH (UPDLOCK,HOLDLOCK) WHERE app_role=''CATALOG_ADMIN'' AND account_status=''ACTIVE'';
      IF @active_admins<=1 THROW 51021, N''At least one active administrator is required.'', 1;
    END;
    IF @target_status<>''DELETION_PENDING''
    BEGIN
      UPDATE dbo.[user] SET account_status=''DELETION_PENDING'',updatedAt=SYSUTCDATETIME() WHERE id=@target_user_id;
      DELETE dbo.[session] WHERE userId=@target_user_id;
      INSERT dbo.AdminAuditLog(admin_id,target_id,action,reason)
        VALUES (@admin_user_id,@target_user_id,''DELETE_ACCOUNT'',@reason);
    END;
    COMMIT TRANSACTION;
  END TRY
  BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
    THROW;
  END CATCH;

  BEGIN TRY
    BEGIN TRANSACTION;
    EXEC dbo.PurgeUserAccount @user_id=@target_user_id;
    COMMIT TRANSACTION;
    SELECT CAST(''DELETED'' AS varchar(16)) AS status;
  END TRY
  BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
    EXEC sys.sp_set_session_context @key=N''feedback_admin'',@value=NULL;
    EXEC sys.sp_set_session_context @key=N''user_id'',@value=NULL;
    SELECT CAST(''PENDING'' AS varchar(16)) AS status;
  END CATCH;
END');

EXEC(N'CREATE OR ALTER PROCEDURE dbo.RequestAndDeleteAccount
  @user_id varchar(36)
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @context_user varchar(36)=CONVERT(varchar(36),SESSION_CONTEXT(N''user_id''));
  IF @context_user IS NULL OR LOWER(@context_user)<>LOWER(@user_id) THROW 51011, ''Account owner does not match session context'', 1;
  IF @@TRANCOUNT<>0 THROW 51012, ''Account deletion requires an autocommit request'', 1;
  UPDATE dbo.[user] SET account_status=''DELETION_PENDING'',updatedAt=SYSUTCDATETIME() WHERE id=@user_id AND account_status<>''DELETION_PENDING'';
  IF NOT EXISTS (SELECT 1 FROM dbo.[user] WHERE id=@user_id) BEGIN SELECT CAST(''DELETED'' AS varchar(16)) AS status; RETURN; END;
  DELETE dbo.[session] WHERE userId=@user_id;
  BEGIN TRY
    BEGIN TRANSACTION;
    EXEC dbo.PurgeUserAccount @user_id=@user_id;
    COMMIT TRANSACTION;
    SELECT CAST(''DELETED'' AS varchar(16)) AS status;
  END TRY
  BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
    EXEC sys.sp_set_session_context @key=N''feedback_admin'',@value=NULL;
    EXEC sys.sp_set_session_context @key=N''user_id'',@value=NULL;
    SELECT CAST(''PENDING'' AS varchar(16)) AS status;
  END CATCH;
END');

GRANT EXECUTE ON dbo.AssertActiveUserUpload TO memoha_runtime;
GRANT EXECUTE ON dbo.ClaimUserUploadCleanup TO memoha_worker;
GRANT EXECUTE ON dbo.CompleteUserUploadCleanup TO memoha_worker;
GRANT EXECUTE ON dbo.GetUserUploadCleanupHealth TO memoha_worker;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.UserUploadCleanup TO memoha_runtime;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.UserUploadCleanup TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.UserUploadCleanup TO memoha_worker;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.UserUploadCleanup TO memoha_catalog;
