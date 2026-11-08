-- =============================================================================
-- Migration V032: Onboarding Guided Tour (TOUR-01)
-- Lưu trạng thái hướng dẫn sử dụng 6 chặng (NOT_STARTED | COMPLETED | SKIPPED)
-- =============================================================================

SET XACT_ABORT ON;
IF OBJECT_ID(N'dbo.UserSettings', N'U') IS NULL
  THROW 51132, 'V032 requires dbo.UserSettings.', 1;
IF COL_LENGTH(N'dbo.UserSettings', N'onboarding_tour_status') IS NOT NULL
  OR COL_LENGTH(N'dbo.UserSettings', N'onboarding_tour_updated_at') IS NOT NULL
  THROW 51132, 'Unexpected partial V032 schema; reconcile migration ledger.', 1;

ALTER TABLE dbo.UserSettings ADD
  onboarding_tour_status varchar(16) NOT NULL
    CONSTRAINT DF_UserSettings_onboarding_tour_status DEFAULT ('NOT_STARTED') WITH VALUES,
  onboarding_tour_updated_at datetime2(3) NULL;

-- New columns referenced in a separate dynamic batch, compatible with migrate.ts.
EXEC(N'ALTER TABLE dbo.UserSettings WITH CHECK ADD
  CONSTRAINT CK_UserSettings_OnboardingTourStatus
  CHECK (onboarding_tour_status IN (''NOT_STARTED'',''COMPLETED'',''SKIPPED''));');

DECLARE @previous_context sql_variant = SESSION_CONTEXT(N'user_id');
DECLARE @tour_user_id varchar(36);
DECLARE tour_existing_users CURSOR LOCAL FAST_FORWARD FOR
  SELECT id FROM dbo.[user] ORDER BY id;
BEGIN TRY
  OPEN tour_existing_users;
  FETCH NEXT FROM tour_existing_users INTO @tour_user_id;
  WHILE @@FETCH_STATUS = 0
  BEGIN
    EXEC sys.sp_set_session_context @key = N'user_id', @value = @tour_user_id;
    EXEC sys.sp_executesql N'
      IF EXISTS (SELECT 1 FROM dbo.UserSettings WITH (UPDLOCK,HOLDLOCK) WHERE user_id=@id)
        UPDATE dbo.UserSettings SET onboarding_tour_status=''SKIPPED'',
          onboarding_tour_updated_at=NULL WHERE user_id=@id;
      ELSE
        INSERT dbo.UserSettings(user_id,onboarding_tour_status,onboarding_tour_updated_at)
        VALUES(@id,''SKIPPED'',NULL);', N'@id varchar(36)', @id = @tour_user_id;
    FETCH NEXT FROM tour_existing_users INTO @tour_user_id;
  END;
  CLOSE tour_existing_users;
  DEALLOCATE tour_existing_users;
  EXEC sys.sp_set_session_context @key = N'user_id', @value = @previous_context;
END TRY
BEGIN CATCH
  IF CURSOR_STATUS('local', 'tour_existing_users') >= 0 CLOSE tour_existing_users;
  IF CURSOR_STATUS('local', 'tour_existing_users') > -3 DEALLOCATE tour_existing_users;
  EXEC sys.sp_set_session_context @key = N'user_id', @value = @previous_context;
  THROW;
END CATCH;
