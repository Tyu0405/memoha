-- Feedback, protected admin APIs, and account deletion cleanup.
CREATE TABLE dbo.[feedback] (
  id uniqueidentifier NOT NULL CONSTRAINT PK_feedback PRIMARY KEY DEFAULT NEWID(),
  userId varchar(36) NOT NULL,
  userName nvarchar(255) NOT NULL,
  userEmail nvarchar(320) NOT NULL,
  userAvatar nvarchar(2048) NULL,
  category varchar(24) NOT NULL,
  title nvarchar(120) NOT NULL,
  description nvarchar(2000) NOT NULL,
  attachmentUrl nvarchar(256) NULL,
  attachment_storage_key nvarchar(512) NULL,
  status varchar(16) NOT NULL CONSTRAINT DF_feedback_status DEFAULT ('NEW'),
  internalNotes nvarchar(2000) NULL,
  createdAt datetime2(3) NOT NULL CONSTRAINT DF_feedback_createdAt DEFAULT SYSUTCDATETIME(),
  updatedAt datetime2(3) NOT NULL CONSTRAINT DF_feedback_updatedAt DEFAULT SYSUTCDATETIME(),
  CONSTRAINT FK_feedback_user FOREIGN KEY (userId) REFERENCES dbo.[user](id),
  CONSTRAINT CK_feedback_category CHECK (category IN ('SYSTEM_BUG', 'UIUX_ISSUE', 'FEATURE_REQUEST')),
  CONSTRAINT CK_feedback_status CHECK (status IN ('NEW', 'IN_PROGRESS', 'RESOLVED')),
  CONSTRAINT CK_feedback_title CHECK (LEN(LTRIM(RTRIM(title))) BETWEEN 5 AND 120),
  CONSTRAINT CK_feedback_description CHECK (LEN(LTRIM(RTRIM(description))) BETWEEN 10 AND 2000),
  CONSTRAINT CK_feedback_attachment_pair CHECK (
    (attachmentUrl IS NULL AND attachment_storage_key IS NULL) OR
    (attachmentUrl IS NOT NULL AND attachment_storage_key IS NOT NULL)
  )
);
CREATE INDEX IX_feedback_status_createdAt ON dbo.[feedback](status, createdAt DESC, id);
CREATE INDEX IX_feedback_userId_createdAt ON dbo.[feedback](userId, createdAt DESC, id);

-- Opaque file keys only; the queue deliberately contains no account identifiers or feedback text.
CREATE TABLE dbo.FeedbackAttachmentCleanup (
  id uniqueidentifier NOT NULL CONSTRAINT PK_FeedbackAttachmentCleanup PRIMARY KEY DEFAULT NEWID(),
  storage_key nvarchar(512) NOT NULL CONSTRAINT UQ_FeedbackAttachmentCleanup_storage_key UNIQUE,
  attempt_count int NOT NULL CONSTRAINT DF_FeedbackAttachmentCleanup_attempt_count DEFAULT (0),
  available_at datetime2(3) NOT NULL CONSTRAINT DF_FeedbackAttachmentCleanup_available_at DEFAULT SYSUTCDATETIME(),
  locked_until datetime2(3) NULL
);
CREATE INDEX IX_FeedbackAttachmentCleanup_available ON dbo.FeedbackAttachmentCleanup(available_at, locked_until, id);

EXEC(N'CREATE FUNCTION dbo.FeedbackAccess(@userId varchar(36))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
  SELECT 1 AS allowed
  WHERE (
    @userId = CONVERT(varchar(36), TRY_CONVERT(uniqueidentifier, TRY_CONVERT(nvarchar(4000), SESSION_CONTEXT(N''user_id''))))
    AND DATALENGTH(TRY_CONVERT(nvarchar(4000), SESSION_CONTEXT(N''user_id''))) = 72
  ) OR TRY_CONVERT(bit, SESSION_CONTEXT(N''feedback_admin'')) = 1');

EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy
  ADD FILTER PREDICATE dbo.FeedbackAccess(userId) ON dbo.[feedback],
  ADD BLOCK PREDICATE dbo.FeedbackAccess(userId) ON dbo.[feedback] AFTER INSERT,
  ADD BLOCK PREDICATE dbo.FeedbackAccess(userId) ON dbo.[feedback] AFTER UPDATE,
  ADD BLOCK PREDICATE dbo.FeedbackAccess(userId) ON dbo.[feedback] BEFORE DELETE');

EXEC(N'CREATE OR ALTER PROCEDURE dbo.SubmitFeedback
  @id uniqueidentifier,
  @user_id varchar(36),
  @category varchar(24),
  @title nvarchar(120),
  @description nvarchar(2000),
  @attachment_url nvarchar(256) = NULL,
  @attachment_storage_key nvarchar(512) = NULL
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @context_user varchar(36) = CONVERT(varchar(36), SESSION_CONTEXT(N''user_id''));
  IF @context_user IS NULL OR LOWER(@context_user) <> LOWER(@user_id)
    THROW 51030, N''Feedback owner does not match session context.'', 1;
  IF @category NOT IN (''SYSTEM_BUG'', ''UIUX_ISSUE'', ''FEATURE_REQUEST'')
    THROW 51031, N''Feedback category is invalid.'', 1;
  IF LEN(LTRIM(RTRIM(@title))) NOT BETWEEN 5 AND 120 OR LEN(LTRIM(RTRIM(@description))) NOT BETWEEN 10 AND 2000
    THROW 51032, N''Feedback content is invalid.'', 1;
  IF (@attachment_url IS NULL AND @attachment_storage_key IS NOT NULL) OR (@attachment_url IS NOT NULL AND @attachment_storage_key IS NULL)
    THROW 51032, N''Feedback attachment is invalid.'', 1;
  IF NOT EXISTS (SELECT 1 FROM dbo.[user] WHERE id=@user_id AND account_status=''ACTIVE'' AND emailVerified=1)
    THROW 51033, N''Active account required.'', 1;

  INSERT dbo.[feedback] (id, userId, userName, userEmail, userAvatar, category, title, description, attachmentUrl, attachment_storage_key)
  SELECT @id, id, name, email, image, @category, LTRIM(RTRIM(@title)), LTRIM(RTRIM(@description)), @attachment_url, @attachment_storage_key
  FROM dbo.[user] WHERE id=@user_id;
  SELECT id, status, createdAt FROM dbo.[feedback] WHERE id=@id;
END');

EXEC(N'CREATE OR ALTER PROCEDURE dbo.EnqueueFeedbackAttachmentCleanup
  @user_id varchar(36),
  @storage_key nvarchar(512)
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @context_user varchar(36) = CONVERT(varchar(36), SESSION_CONTEXT(N''user_id''));
  DECLARE @prefix varchar(64) = LOWER(CONVERT(varchar(64), HASHBYTES(''SHA2_256'', CONVERT(varchar(36), @user_id)), 2));
  IF @context_user IS NULL OR LOWER(@context_user) <> LOWER(@user_id) OR LEFT(@storage_key, 65) <> @prefix + ''/''
    THROW 51030, N''Feedback owner does not match session context.'', 1;
  IF NOT EXISTS (SELECT 1 FROM dbo.FeedbackAttachmentCleanup WHERE storage_key=@storage_key)
    INSERT dbo.FeedbackAttachmentCleanup(storage_key) VALUES (@storage_key);
END');

EXEC(N'CREATE OR ALTER PROCEDURE dbo.AdminListFeedback
  @admin_user_id varchar(36)
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  IF NOT EXISTS (SELECT 1 FROM dbo.[user] WHERE id=@admin_user_id AND app_role=''CATALOG_ADMIN'' AND account_status=''ACTIVE'')
    THROW 51036, N''Active administrator required.'', 1;
  BEGIN TRY
    EXEC sys.sp_set_session_context @key=N''feedback_admin'', @value=1;
    SELECT id, category, title, userName, userAvatar, createdAt,
      CONVERT(bit, CASE WHEN attachment_storage_key IS NULL THEN 0 ELSE 1 END) AS hasAttachment,
      CONVERT(bit, CASE WHEN internalNotes IS NULL OR LEN(internalNotes)=0 THEN 0 ELSE 1 END) AS hasInternalNotes
    FROM dbo.[feedback] ORDER BY createdAt DESC, id ASC;
    SELECT status, COUNT(1) AS total FROM dbo.[feedback] GROUP BY status;
    EXEC sys.sp_set_session_context @key=N''feedback_admin'', @value=NULL;
  END TRY
  BEGIN CATCH
    EXEC sys.sp_set_session_context @key=N''feedback_admin'', @value=NULL;
    THROW;
  END CATCH;
END');

EXEC(N'CREATE OR ALTER PROCEDURE dbo.AdminGetFeedback
  @admin_user_id varchar(36),
  @id uniqueidentifier
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  IF NOT EXISTS (SELECT 1 FROM dbo.[user] WHERE id=@admin_user_id AND app_role=''CATALOG_ADMIN'' AND account_status=''ACTIVE'')
    THROW 51036, N''Active administrator required.'', 1;
  BEGIN TRY
    EXEC sys.sp_set_session_context @key=N''feedback_admin'', @value=1;
    IF NOT EXISTS (SELECT 1 FROM dbo.[feedback] WHERE id=@id) THROW 51034, N''Feedback not found.'', 1;
    SELECT id, userId, userName, userEmail, userAvatar, category, title, description, attachmentUrl, status, internalNotes, createdAt, updatedAt
    FROM dbo.[feedback] WHERE id=@id;
    EXEC sys.sp_set_session_context @key=N''feedback_admin'', @value=NULL;
  END TRY
  BEGIN CATCH
    EXEC sys.sp_set_session_context @key=N''feedback_admin'', @value=NULL;
    THROW;
  END CATCH;
END');

EXEC(N'CREATE OR ALTER PROCEDURE dbo.AdminGetFeedbackAttachment
  @admin_user_id varchar(36),
  @id uniqueidentifier
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  IF NOT EXISTS (SELECT 1 FROM dbo.[user] WHERE id=@admin_user_id AND app_role=''CATALOG_ADMIN'' AND account_status=''ACTIVE'')
    THROW 51036, N''Active administrator required.'', 1;
  BEGIN TRY
    EXEC sys.sp_set_session_context @key=N''feedback_admin'', @value=1;
    SELECT attachment_storage_key AS storageKey FROM dbo.[feedback] WHERE id=@id AND attachment_storage_key IS NOT NULL;
    EXEC sys.sp_set_session_context @key=N''feedback_admin'', @value=NULL;
  END TRY
  BEGIN CATCH
    EXEC sys.sp_set_session_context @key=N''feedback_admin'', @value=NULL;
    THROW;
  END CATCH;
END');

EXEC(N'CREATE OR ALTER PROCEDURE dbo.AdminUpdateFeedback
  @admin_user_id varchar(36),
  @id uniqueidentifier,
  @update_status bit,
  @status varchar(16) = NULL,
  @update_notes bit,
  @internal_notes nvarchar(2000) = NULL
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  IF NOT EXISTS (SELECT 1 FROM dbo.[user] WHERE id=@admin_user_id AND app_role=''CATALOG_ADMIN'' AND account_status=''ACTIVE'')
    THROW 51036, N''Active administrator required.'', 1;
  IF @update_status=0 AND @update_notes=0 THROW 51032, N''No feedback changes supplied.'', 1;
  IF @update_status=1 AND @status NOT IN (''NEW'', ''IN_PROGRESS'', ''RESOLVED'') THROW 51032, N''Feedback status is invalid.'', 1;
  IF @update_notes=1 AND @internal_notes IS NOT NULL AND LEN(@internal_notes)>2000 THROW 51032, N''Feedback note is too long.'', 1;

  BEGIN TRY
    EXEC sys.sp_set_session_context @key=N''feedback_admin'', @value=1;
    BEGIN TRANSACTION;
    DECLARE @current_status varchar(16);
    SELECT @current_status=status FROM dbo.[feedback] WITH (UPDLOCK, HOLDLOCK) WHERE id=@id;
    IF @current_status IS NULL THROW 51034, N''Feedback not found.'', 1;
    IF @update_status=1 AND @status<>@current_status AND NOT (
      (@current_status=''NEW'' AND @status IN (''IN_PROGRESS'', ''RESOLVED'')) OR
      (@current_status=''IN_PROGRESS'' AND @status IN (''NEW'', ''RESOLVED'')) OR
      (@current_status=''RESOLVED'' AND @status=''IN_PROGRESS'')
    ) THROW 51035, N''Feedback status transition is invalid.'', 1;

    UPDATE dbo.[feedback]
    SET status=CASE WHEN @update_status=1 THEN @status ELSE status END,
      internalNotes=CASE WHEN @update_notes=1 THEN @internal_notes ELSE internalNotes END,
      updatedAt=SYSUTCDATETIME()
    WHERE id=@id AND (@update_notes=1 OR @status<>@current_status);
    SELECT id, status, internalNotes, updatedAt FROM dbo.[feedback] WHERE id=@id;
    COMMIT TRANSACTION;
    EXEC sys.sp_set_session_context @key=N''feedback_admin'', @value=NULL;
  END TRY
  BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
    EXEC sys.sp_set_session_context @key=N''feedback_admin'', @value=NULL;
    THROW;
  END CATCH;
END');

EXEC(N'CREATE OR ALTER PROCEDURE dbo.ClaimFeedbackAttachmentCleanup
  @batch_size int = 20
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  IF @batch_size<1 OR @batch_size>100 SET @batch_size=20;
  DECLARE @now datetime2(3)=SYSUTCDATETIME();
  ;WITH pending AS (
    SELECT TOP (@batch_size) id
    FROM dbo.FeedbackAttachmentCleanup WITH (READPAST, UPDLOCK, ROWLOCK)
    WHERE available_at<=@now AND (locked_until IS NULL OR locked_until<=@now)
    ORDER BY available_at, id
  )
  UPDATE q SET locked_until=DATEADD(minute, 5, @now), attempt_count=attempt_count+1
  OUTPUT inserted.id, inserted.storage_key AS storageKey, inserted.attempt_count AS attemptCount
  FROM dbo.FeedbackAttachmentCleanup q JOIN pending ON pending.id=q.id;
END');

EXEC(N'CREATE OR ALTER PROCEDURE dbo.CompleteFeedbackAttachmentCleanup
  @id uniqueidentifier,
  @success bit
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  IF @success=1 DELETE dbo.FeedbackAttachmentCleanup WHERE id=@id;
  ELSE UPDATE dbo.FeedbackAttachmentCleanup
    SET available_at=DATEADD(minute, CASE WHEN attempt_count>=7 THEN 60 ELSE POWER(2, attempt_count) END, SYSUTCDATETIME()), locked_until=NULL
    WHERE id=@id;
END');

-- Admin status changes and deletion remain server-side transaction boundaries.
EXEC(N'CREATE OR ALTER PROCEDURE dbo.AdminSetAccountStatus
  @admin_user_id varchar(36),
  @target_user_id varchar(36),
  @new_status varchar(16),
  @reason nvarchar(500)=NULL
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  IF @new_status NOT IN (''ACTIVE'', ''DISABLED'') THROW 51022, N''Trạng thái cập nhật không hợp lệ.'', 1;
  IF LOWER(@admin_user_id)=LOWER(@target_user_id) THROW 51020, N''Không thể tự khóa hoặc mở khóa tài khoản của chính mình.'', 1;
  BEGIN TRY
    BEGIN TRANSACTION;
    IF NOT EXISTS (SELECT 1 FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK) WHERE id=@admin_user_id AND app_role=''CATALOG_ADMIN'' AND account_status=''ACTIVE'')
      THROW 51036, N''Active administrator required.'', 1;
    DECLARE @target_role varchar(16), @current_status varchar(24);
    SELECT @target_role=app_role, @current_status=account_status FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK) WHERE id=@target_user_id;
    IF @current_status IS NULL THROW 51024, N''Account not found.'', 1;
    IF @current_status=@new_status
    BEGIN
      SELECT id, account_status AS accountStatus, updatedAt FROM dbo.[user] WHERE id=@target_user_id;
      COMMIT TRANSACTION; RETURN;
    END;
    IF @current_status NOT IN (''ACTIVE'', ''DISABLED'') THROW 51023, N''Account state transition is invalid.'', 1;
    IF @new_status=''DISABLED'' AND @target_role=''CATALOG_ADMIN''
    BEGIN
      DECLARE @active_admins int;
      SELECT @active_admins=COUNT(1) FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK) WHERE app_role=''CATALOG_ADMIN'' AND account_status=''ACTIVE'';
      IF @active_admins<=1 THROW 51021, N''Hệ thống phải có ít nhất một Quản trị viên đang hoạt động. Không thể khóa Quản trị viên cuối cùng.'', 1;
    END;
    UPDATE dbo.[user] SET account_status=@new_status, updatedAt=SYSUTCDATETIME() WHERE id=@target_user_id;
    IF @new_status=''DISABLED'' DELETE dbo.[session] WHERE userId=@target_user_id;
    INSERT dbo.AdminAuditLog(admin_id,target_id,action,reason)
      VALUES (@admin_user_id,@target_user_id,CASE WHEN @new_status=''DISABLED'' THEN ''LOCK_ACCOUNT'' ELSE ''UNLOCK_ACCOUNT'' END,@reason);
    SELECT id, account_status AS accountStatus, updatedAt FROM dbo.[user] WHERE id=@target_user_id;
    COMMIT TRANSACTION;
  END TRY
  BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
    THROW;
  END CATCH;
END');

EXEC(N'CREATE OR ALTER PROCEDURE dbo.AdminDeleteAccount
  @admin_user_id varchar(36),
  @target_user_id varchar(36),
  @reason nvarchar(500)=NULL
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  IF LOWER(@admin_user_id)=LOWER(@target_user_id) THROW 51020, N''Không thể tự xóa tài khoản của chính mình.'', 1;
  BEGIN TRY
    BEGIN TRANSACTION;
    IF NOT EXISTS (SELECT 1 FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK) WHERE id=@admin_user_id AND app_role=''CATALOG_ADMIN'' AND account_status=''ACTIVE'')
      THROW 51036, N''Active administrator required.'', 1;
    DECLARE @target_role varchar(16), @target_status varchar(24);
    SELECT @target_role=app_role, @target_status=account_status FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK) WHERE id=@target_user_id;
    IF @target_status IS NULL THROW 51024, N''Account not found.'', 1;
    IF @target_role=''CATALOG_ADMIN'' AND @target_status=''ACTIVE''
    BEGIN
      DECLARE @active_admins int;
      SELECT @active_admins=COUNT(1) FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK) WHERE app_role=''CATALOG_ADMIN'' AND account_status=''ACTIVE'';
      IF @active_admins<=1 THROW 51021, N''Hệ thống phải có ít nhất một Quản trị viên đang hoạt động. Không thể xóa Quản trị viên cuối cùng.'', 1;
    END;
    IF @target_status<>''DELETION_PENDING''
    BEGIN
      UPDATE dbo.[user] SET account_status=''DELETION_PENDING'', updatedAt=SYSUTCDATETIME() WHERE id=@target_user_id;
      DELETE dbo.[session] WHERE userId=@target_user_id;
      INSERT dbo.AdminAuditLog(admin_id,target_id,action,reason) VALUES (@admin_user_id,@target_user_id,''DELETE_ACCOUNT'',@reason);
    END;
    COMMIT TRANSACTION;
  END TRY
  BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
    THROW;
  END CATCH;

  BEGIN TRY
    BEGIN TRANSACTION;
    EXEC sys.sp_set_session_context @key=N''user_id'', @value=@target_user_id;
    EXEC sys.sp_set_session_context @key=N''feedback_admin'', @value=1;
    INSERT dbo.FeedbackAttachmentCleanup(storage_key)
      SELECT f.attachment_storage_key FROM dbo.[feedback] f
      WHERE f.userId=@target_user_id AND f.attachment_storage_key IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM dbo.FeedbackAttachmentCleanup q WHERE q.storage_key=f.attachment_storage_key);
    DELETE dbo.[feedback] WHERE userId=@target_user_id;
    EXEC sys.sp_set_session_context @key=N''feedback_admin'', @value=NULL;

    DELETE dbo.GiftFollowups WHERE user_id=@target_user_id;
    DELETE dbo.GiftDeliveryEvents WHERE user_id=@target_user_id;
    DELETE dbo.GiftDeliveries WHERE user_id=@target_user_id;
    DELETE dbo.GiftItems WHERE user_id=@target_user_id;
    DELETE dbo.UserGifts WHERE user_id=@target_user_id;
    DELETE dbo.InteractionNotes WHERE user_id=@target_user_id;
    DELETE dbo.EventParticipants WHERE user_id=@target_user_id;
    DELETE dbo.EventCompletions WHERE user_id=@target_user_id;
    DELETE dbo.ReminderDeliveries WHERE user_id=@target_user_id;
    DELETE dbo.SchedulesEvents WHERE user_id=@target_user_id;
    DELETE dbo.UserEventTypes WHERE user_id=@target_user_id;
    DELETE dbo.UserEventTypeSeedState WHERE user_id=@target_user_id;
    DELETE dbo.UserReminderOffsets WHERE user_id=@target_user_id;
    DELETE dbo.RelativeTags WHERE user_id=@target_user_id;
    DELETE dbo.RelationshipGroups WHERE user_id=@target_user_id;
    DELETE dbo.Relatives WHERE user_id=@target_user_id;
    DELETE dbo.ConsentRecords WHERE user_id=@target_user_id;
    DELETE dbo.UserSettings WHERE user_id=@target_user_id;
    DELETE dbo.account WHERE userId=@target_user_id;
    DELETE dbo.verification WHERE value=@target_user_id;
    DELETE dbo.[session] WHERE userId=@target_user_id;
    DELETE dbo.[user] WHERE id=@target_user_id;
    EXEC sys.sp_set_session_context @key=N''user_id'', @value=NULL;
    COMMIT TRANSACTION;
    SELECT CAST(''DELETED'' AS varchar(16)) AS status;
  END TRY
  BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
    EXEC sys.sp_set_session_context @key=N''feedback_admin'', @value=NULL;
    EXEC sys.sp_set_session_context @key=N''user_id'', @value=NULL;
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
  UPDATE dbo.[user] SET account_status=''DELETION_PENDING'', updatedAt=SYSUTCDATETIME() WHERE id=@user_id AND account_status<>''DELETION_PENDING'';
  IF NOT EXISTS (SELECT 1 FROM dbo.[user] WHERE id=@user_id) BEGIN SELECT CAST(''DELETED'' AS varchar(16)) AS status; RETURN; END;
  DELETE dbo.[session] WHERE userId=@user_id;
  BEGIN TRY
    BEGIN TRANSACTION;
    INSERT dbo.FeedbackAttachmentCleanup(storage_key)
      SELECT f.attachment_storage_key FROM dbo.[feedback] f
      WHERE f.userId=@user_id AND f.attachment_storage_key IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM dbo.FeedbackAttachmentCleanup q WHERE q.storage_key=f.attachment_storage_key);
    DELETE dbo.[feedback] WHERE userId=@user_id;
    DELETE dbo.GiftFollowups WHERE user_id=@user_id;
    DELETE dbo.GiftDeliveryEvents WHERE user_id=@user_id;
    DELETE dbo.GiftDeliveries WHERE user_id=@user_id;
    DELETE dbo.GiftItems WHERE user_id=@user_id;
    DELETE dbo.UserGifts WHERE user_id=@user_id;
    DELETE dbo.InteractionNotes WHERE user_id=@user_id;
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
    DELETE dbo.[user] WHERE id=@user_id;
    COMMIT TRANSACTION;
    SELECT CAST(''DELETED'' AS varchar(16)) AS status;
  END TRY
  BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
    SELECT CAST(''PENDING'' AS varchar(16)) AS status;
  END CATCH;
END');

GRANT EXECUTE ON dbo.SubmitFeedback TO memoha_runtime;
GRANT EXECUTE ON dbo.EnqueueFeedbackAttachmentCleanup TO memoha_runtime;
GRANT EXECUTE ON dbo.AdminListFeedback TO memoha_auth;
GRANT EXECUTE ON dbo.AdminGetFeedback TO memoha_auth;
GRANT EXECUTE ON dbo.AdminGetFeedbackAttachment TO memoha_auth;
GRANT EXECUTE ON dbo.AdminUpdateFeedback TO memoha_auth;
GRANT EXECUTE ON dbo.AdminSetAccountStatus TO memoha_auth;
GRANT EXECUTE ON dbo.AdminDeleteAccount TO memoha_auth;
GRANT EXECUTE ON dbo.ClaimFeedbackAttachmentCleanup TO memoha_worker;
GRANT EXECUTE ON dbo.CompleteFeedbackAttachmentCleanup TO memoha_worker;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.[feedback] TO memoha_runtime;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.[feedback] TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.FeedbackAttachmentCleanup TO memoha_runtime;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.FeedbackAttachmentCleanup TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.FeedbackAttachmentCleanup TO memoha_worker;
