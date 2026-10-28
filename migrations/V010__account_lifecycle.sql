EXEC(N'CREATE PROCEDURE dbo.DeleteRelative
  @user_id varchar(36),
  @relative_id uniqueidentifier
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @context_user varchar(36) = CONVERT(varchar(36), SESSION_CONTEXT(N''user_id''));
  IF @context_user IS NULL OR LOWER(@context_user) <> LOWER(@user_id)
    THROW 51010, ''Relative owner does not match session context'', 1;

  DECLARE @owns_transaction bit = 0;
  IF @@TRANCOUNT = 0 BEGIN BEGIN TRANSACTION; SET @owns_transaction = 1; END
  ELSE SAVE TRANSACTION DeleteRelativeSave;
  BEGIN TRY
    DELETE dbo.InteractionNotes WHERE user_id=@user_id AND relative_id=@relative_id;
    DELETE dbo.UserGifts WHERE user_id=@user_id AND relative_id=@relative_id;
    DELETE dbo.EventParticipants WHERE user_id=@user_id AND relative_id=@relative_id;
    DELETE dbo.RelativeTags WHERE user_id=@user_id AND relative_id=@relative_id;
    DELETE dbo.Relatives WHERE user_id=@user_id AND relative_id=@relative_id;
    IF @owns_transaction = 1 COMMIT TRANSACTION;
  END TRY
  BEGIN CATCH
    IF @owns_transaction = 1 AND XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    ELSE IF @owns_transaction = 0 AND XACT_STATE() = 1 ROLLBACK TRANSACTION DeleteRelativeSave;
    THROW;
  END CATCH;
END');
GRANT EXECUTE ON dbo.DeleteRelative TO memoha_runtime;

EXEC(N'CREATE PROCEDURE dbo.RequestAndDeleteAccount
  @user_id varchar(36)
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @context_user varchar(36) = CONVERT(varchar(36), SESSION_CONTEXT(N''user_id''));
  IF @context_user IS NULL OR LOWER(@context_user) <> LOWER(@user_id)
    THROW 51011, ''Account owner does not match session context'', 1;
  IF @@TRANCOUNT <> 0
    THROW 51012, ''Account deletion requires an autocommit request'', 1;

  UPDATE dbo.[user] SET account_status=''DELETION_PENDING''
  WHERE id=@user_id AND account_status<>''DELETION_PENDING'';
  IF NOT EXISTS (SELECT 1 FROM dbo.[user] WHERE id=@user_id)
  BEGIN SELECT CAST(''DELETED'' AS varchar(16)) AS status; RETURN; END;

  BEGIN TRY
    BEGIN TRANSACTION;
    DELETE dbo.UserGifts WHERE user_id=@user_id;
    DELETE dbo.InteractionNotes WHERE user_id=@user_id;
    DELETE dbo.EventParticipants WHERE user_id=@user_id;
    DELETE dbo.EventCompletions WHERE user_id=@user_id;
    DELETE dbo.ReminderDeliveries WHERE user_id=@user_id;
    DELETE dbo.SchedulesEvents WHERE user_id=@user_id;
    DELETE dbo.RelativeTags WHERE user_id=@user_id;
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
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    SELECT CAST(''PENDING'' AS varchar(16)) AS status;
  END CATCH;
END');
GRANT EXECUTE ON dbo.RequestAndDeleteAccount TO memoha_runtime;
