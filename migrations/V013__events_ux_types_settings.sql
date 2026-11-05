CREATE TABLE dbo.UserEventTypes (
  event_type_id uniqueidentifier NOT NULL CONSTRAINT DF_UserEventTypes_Id DEFAULT NEWID(),
  user_id varchar(36) NOT NULL,
  display_name nvarchar(64) NOT NULL,
  normalized_name nvarchar(64) COLLATE Latin1_General_100_CI_AS_SC NOT NULL,
  created_at datetime2(3) NOT NULL CONSTRAINT DF_UserEventTypes_Created DEFAULT SYSUTCDATETIME(),
  updated_at datetime2(3) NOT NULL CONSTRAINT DF_UserEventTypes_Updated DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_UserEventTypes PRIMARY KEY (event_type_id),
  CONSTRAINT FK_UserEventTypes_User FOREIGN KEY (user_id) REFERENCES dbo.[user](id),
  CONSTRAINT UQ_UserEventTypes_User_Id UNIQUE (user_id, event_type_id),
  CONSTRAINT UQ_UserEventTypes_User_Name UNIQUE (user_id, normalized_name),
  CONSTRAINT CK_UserEventTypes_Name CHECK (LEN(LTRIM(RTRIM(display_name))) BETWEEN 1 AND 64)
);

ALTER TABLE dbo.SchedulesEvents ADD event_type_id uniqueidentifier NULL;
ALTER TABLE dbo.SchedulesEvents ADD CONSTRAINT FK_SchedulesEvents_UserEventType
  FOREIGN KEY (user_id, event_type_id) REFERENCES dbo.UserEventTypes(user_id, event_type_id);
CREATE INDEX IX_SchedulesEvents_user_event_type
  ON dbo.SchedulesEvents(user_id, event_type_id);

ALTER TABLE dbo.UserSettings ADD reminder_offsets_configured bit NOT NULL
  CONSTRAINT DF_UserSettings_reminder_offsets_configured DEFAULT (0) WITH VALUES;

CREATE TABLE dbo.UserReminderOffsets (
  user_id varchar(36) NOT NULL,
  offset_days smallint NOT NULL,
  created_at datetime2(3) NOT NULL CONSTRAINT DF_UserReminderOffsets_Created DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_UserReminderOffsets PRIMARY KEY (user_id, offset_days),
  CONSTRAINT FK_UserReminderOffsets_User FOREIGN KEY (user_id) REFERENCES dbo.[user](id),
  CONSTRAINT CK_UserReminderOffsets_Range CHECK (offset_days BETWEEN 1 AND 90)
);

ALTER TABLE dbo.ReminderDeliveries DROP CONSTRAINT CK_ReminderDeliveries_Offset;
ALTER TABLE dbo.ReminderDeliveries ADD CONSTRAINT CK_ReminderDeliveries_Offset
  CHECK (offset_days BETWEEN 1 AND 90);

CREATE TABLE dbo.SystemMailSender (
  singleton_id tinyint NOT NULL CONSTRAINT PK_SystemMailSender PRIMARY KEY,
  sender_email varchar(255) NOT NULL,
  sender_name nvarchar(128) NOT NULL,
  app_password_ciphertext varbinary(512) NOT NULL,
  app_password_nonce binary(12) NOT NULL,
  app_password_tag binary(16) NOT NULL,
  encryption_key_version varchar(32) NOT NULL,
  config_revision uniqueidentifier NOT NULL CONSTRAINT DF_SystemMailSender_Revision DEFAULT NEWID(),
  last_tested_revision uniqueidentifier NULL,
  last_tested_at datetime2(3) NULL,
  last_test_succeeded bit NULL,
  updated_at datetime2(3) NOT NULL CONSTRAINT DF_SystemMailSender_Updated DEFAULT SYSUTCDATETIME(),
  CONSTRAINT CK_SystemMailSender_OneRow CHECK (singleton_id = 1)
);

EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.UserEventTypes,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.UserEventTypes AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.UserEventTypes AFTER UPDATE,
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.UserReminderOffsets,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.UserReminderOffsets AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.UserReminderOffsets AFTER UPDATE');

GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.UserEventTypes TO memoha_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.UserReminderOffsets TO memoha_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.SystemMailSender TO memoha_runtime;
GRANT SELECT ON dbo.SystemMailSender TO memoha_worker;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.UserEventTypes TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.UserReminderOffsets TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.SystemMailSender TO memoha_auth;

EXEC(N'CREATE PROCEDURE dbo.SyncReminderDeliveriesV2
  @user_id varchar(36),
  @event_id uniqueidentifier,
  @occurrence_date date = NULL,
  @entries nvarchar(max)
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @context_user varchar(36) = CONVERT(varchar(36), SESSION_CONTEXT(N''user_id''));
  IF @context_user IS NULL OR LOWER(@context_user) <> LOWER(@user_id)
    THROW 51300, ''Reminder owner does not match session context'', 1;
  IF @event_id IS NULL OR NOT EXISTS (SELECT 1 FROM dbo.SchedulesEvents WHERE user_id=@user_id AND event_id=@event_id)
    THROW 51301, ''Event owner mismatch'', 1;
  IF ISJSON(@entries) <> 1 THROW 51302, ''Reminder entries must be JSON'', 1;
  IF LEFT(LTRIM(@entries),1) <> ''['' THROW 51302, ''Reminder entries must be a JSON array'', 1;
  IF (SELECT COUNT(*) FROM OPENJSON(@entries)) > 5
    THROW 51303, ''Too many reminder offsets'', 1;

  IF EXISTS (
    SELECT 1 FROM OPENJSON(@entries) AS j
    CROSS APPLY OPENJSON(j.value) WITH (offsetDays nvarchar(32) ''$.offsetDays'', dueAtUtc nvarchar(64) ''$.dueAtUtc'') AS e
    WHERE j.type <> 5 OR TRY_CONVERT(int,e.offsetDays) IS NULL
      OR TRY_CONVERT(decimal(12,4),e.offsetDays) <> TRY_CONVERT(int,e.offsetDays)
      OR TRY_CONVERT(int,e.offsetDays) NOT BETWEEN 1 AND 90
      OR (e.dueAtUtc IS NOT NULL AND TRY_CONVERT(datetime2(3),e.dueAtUtc) IS NULL)
  ) THROW 51304, ''Invalid reminder offset entry'', 1;
  IF EXISTS (
    SELECT e.offsetDays FROM OPENJSON(@entries) AS j
    CROSS APPLY OPENJSON(j.value) WITH (offsetDays int ''$.offsetDays'') AS e
    GROUP BY e.offsetDays HAVING COUNT(*) > 1
  ) THROW 51305, ''Duplicate reminder offset'', 1;

  DECLARE @valid TABLE(offset_days smallint NOT NULL PRIMARY KEY, due_at_utc datetime2(3) NULL);
  INSERT @valid(offset_days,due_at_utc)
    SELECT CONVERT(smallint,e.offsetDays), TRY_CONVERT(datetime2(3),e.dueAtUtc)
    FROM OPENJSON(@entries) AS j
    CROSS APPLY OPENJSON(j.value) WITH (offsetDays int ''$.offsetDays'', dueAtUtc nvarchar(64) ''$.dueAtUtc'') AS e;

  UPDATE dbo.ReminderDeliveries
  SET status=''SKIPPED'', updated_at=SYSUTCDATETIME()
  WHERE user_id=@user_id AND event_id=@event_id AND status=''PENDING''
    AND (@occurrence_date IS NULL OR occurrence_date<>@occurrence_date
      OR NOT EXISTS (SELECT 1 FROM @valid v WHERE v.offset_days=dbo.ReminderDeliveries.offset_days));

  IF @occurrence_date IS NULL RETURN;

  UPDATE d SET due_at_utc=v.due_at_utc, updated_at=SYSUTCDATETIME()
  FROM dbo.ReminderDeliveries d JOIN @valid v ON v.offset_days=d.offset_days
  WHERE d.user_id=@user_id AND d.event_id=@event_id AND d.occurrence_date=@occurrence_date
    AND d.status=''PENDING'' AND v.due_at_utc>SYSUTCDATETIME();

  INSERT dbo.ReminderDeliveries(user_id,event_id,occurrence_date,offset_days,status,due_at_utc)
  SELECT @user_id,@event_id,@occurrence_date,v.offset_days,''PENDING'',v.due_at_utc
  FROM @valid v
  WHERE v.due_at_utc>SYSUTCDATETIME()
    AND NOT EXISTS (SELECT 1 FROM dbo.ReminderDeliveries d WHERE d.user_id=@user_id AND d.event_id=@event_id
      AND d.occurrence_date=@occurrence_date AND d.offset_days=v.offset_days);
END');
GRANT EXECUTE ON dbo.SyncReminderDeliveriesV2 TO memoha_runtime;
