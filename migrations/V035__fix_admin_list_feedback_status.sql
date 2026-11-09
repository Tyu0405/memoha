-- V035: Fix dbo.AdminListFeedback to include status column in item list output (NHA-117)
-- Retains active CATALOG_ADMIN requirement, feedback_admin session context, ordering, permissions.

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
    SELECT id, status, category, title, userName, userAvatar, createdAt,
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

GRANT EXECUTE ON dbo.AdminListFeedback TO memoha_auth;
