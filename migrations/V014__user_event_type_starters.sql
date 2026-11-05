-- The five starter types become tenant-owned rows. The marker prevents reseeding after deletion.
ALTER TABLE dbo.UserEventTypes ADD seed_code varchar(16) NULL;
-- The runner sends one batch, so compile references to the new column after ALTER TABLE executes.
EXEC(N'CREATE UNIQUE INDEX UX_UserEventTypes_User_SeedCode ON dbo.UserEventTypes(user_id,seed_code) WHERE seed_code IS NOT NULL');

CREATE TABLE dbo.UserEventTypeSeedState (
  user_id varchar(36) NOT NULL CONSTRAINT PK_UserEventTypeSeedState PRIMARY KEY,
  seeded_at datetime2(3) NOT NULL CONSTRAINT DF_UserEventTypeSeedState_Seeded DEFAULT SYSUTCDATETIME(),
  CONSTRAINT FK_UserEventTypeSeedState_User FOREIGN KEY (user_id) REFERENCES dbo.[user](id)
);

EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.UserEventTypeSeedState,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.UserEventTypeSeedState AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.UserEventTypeSeedState AFTER UPDATE');
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.UserEventTypeSeedState TO memoha_runtime;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.UserEventTypeSeedState TO memoha_auth;

-- RLS is active during backfill: set tenant context for each account on this migration connection.
DECLARE @seed_user_id varchar(36);
DECLARE seed_users CURSOR LOCAL FAST_FORWARD FOR SELECT id FROM dbo.[user] WHERE account_status='ACTIVE';
OPEN seed_users;
FETCH NEXT FROM seed_users INTO @seed_user_id;
WHILE @@FETCH_STATUS = 0
BEGIN
  EXEC sys.sp_set_session_context @key=N'user_id', @value=@seed_user_id;
  IF EXISTS (
    SELECT 1 FROM (VALUES (N'Sinh nhật'),(N'Kỷ niệm'),(N'Cuộc hẹn'),(N'Ngày lễ'),(N'Khác')) starter(name)
    JOIN dbo.UserEventTypes t ON t.user_id=@seed_user_id AND t.normalized_name=starter.name
  ) THROW 51401, 'Starter event type name collides with an existing user type', 1;

  INSERT dbo.UserEventTypeSeedState(user_id) VALUES(@seed_user_id);
  EXEC sys.sp_executesql N'
    INSERT dbo.UserEventTypes(user_id,display_name,normalized_name,seed_code)
    SELECT @seed_user_id,starter.name,starter.name,starter.code FROM (VALUES
      (''BIRTHDAY'',N''Sinh nhật''),(''ANNIVERSARY'',N''Kỷ niệm''),(''MEETING'',N''Cuộc hẹn''),
      (''HOLIDAY'',N''Ngày lễ''),(''OTHER'',N''Khác'')
    ) starter(code,name);

    UPDATE e SET event_type_id=t.event_type_id
    FROM dbo.SchedulesEvents e
    JOIN dbo.UserEventTypes t ON t.user_id=e.user_id AND t.seed_code=UPPER(e.event_type)
    WHERE e.user_id=@seed_user_id AND e.event_type_id IS NULL;
  ', N'@seed_user_id varchar(36)', @seed_user_id=@seed_user_id;
  FETCH NEXT FROM seed_users INTO @seed_user_id;
END;
CLOSE seed_users;
DEALLOCATE seed_users;
EXEC sys.sp_set_session_context @key=N'user_id', @value=NULL;

EXEC(N'CREATE OR ALTER PROCEDURE dbo.RequestAndDeleteAccount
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
    DELETE dbo.UserEventTypes WHERE user_id=@user_id;
    DELETE dbo.UserEventTypeSeedState WHERE user_id=@user_id;
    DELETE dbo.UserReminderOffsets WHERE user_id=@user_id;
    DELETE dbo.RelativeTags WHERE user_id=@user_id;
    DELETE dbo.Relatives WHERE user_id=@user_id;
    DELETE dbo.RelationshipGroups WHERE user_id=@user_id;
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
