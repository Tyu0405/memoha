CREATE TABLE dbo.RelationshipGroups (
  group_id uniqueidentifier NOT NULL CONSTRAINT PK_RelationshipGroups PRIMARY KEY DEFAULT NEWID(),
  user_id varchar(36) NOT NULL,
  name nvarchar(64) NOT NULL,
  system_code varchar(32) NULL,
  created_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  updated_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT FK_RelationshipGroups_User FOREIGN KEY (user_id) REFERENCES dbo.[user](id) ON DELETE CASCADE,
  CONSTRAINT UQ_RelationshipGroups_User_Group UNIQUE (user_id, group_id),
  CONSTRAINT UQ_RelationshipGroups_User_Name UNIQUE (user_id, name),
  CONSTRAINT CK_RelationshipGroups_Name CHECK (LEN(TRIM(name)) BETWEEN 1 AND 64),
  CONSTRAINT CK_RelationshipGroups_Code CHECK
    (system_code IS NULL OR system_code IN ('FAMILY','ROMANTIC','CLOSE_FRIEND','ACQUAINTANCE'))
);

CREATE UNIQUE INDEX UX_RelationshipGroups_User_Code
  ON dbo.RelationshipGroups(user_id, system_code) WHERE system_code IS NOT NULL;

-- Seed canonical default groups for all existing users BEFORE turning on security policy
INSERT INTO dbo.RelationshipGroups (group_id, user_id, name, system_code)
SELECT NEWID(), u.id, g.name, g.system_code
FROM dbo.[user] u
CROSS JOIN (
  VALUES
    (N'Gia đình', 'FAMILY'),
    (N'Người thương', 'ROMANTIC'),
    (N'Bạn thân', 'CLOSE_FRIEND'),
    (N'Bạn bè', 'ACQUAINTANCE')
) g(name, system_code)
WHERE NOT EXISTS (
  SELECT 1 FROM dbo.RelationshipGroups rg WHERE rg.user_id = u.id AND rg.system_code = g.system_code
);

-- Add group_id to Relatives and backfill from existing relationship_group
ALTER TABLE dbo.Relatives ADD group_id uniqueidentifier NULL;

-- Temporarily disable TenantPolicy so backfill on Relatives can update all tenants
EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy WITH (STATE = OFF);');

EXEC(N'UPDATE r
SET r.group_id = rg.group_id
FROM dbo.Relatives r
JOIN dbo.RelationshipGroups rg ON rg.user_id = r.user_id AND (
  (r.relationship_group = N''Gia đình'' AND rg.system_code = ''FAMILY'') OR
  (r.relationship_group = N''Người thương'' AND rg.system_code = ''ROMANTIC'') OR
  (r.relationship_group = N''Bạn thân'' AND rg.system_code = ''CLOSE_FRIEND'') OR
  (r.relationship_group = N''Bạn bè'' AND rg.system_code = ''ACQUAINTANCE'')
);');

ALTER TABLE dbo.Relatives DROP CONSTRAINT CK_Relatives_group;
ALTER TABLE dbo.Relatives ALTER COLUMN relationship_group nvarchar(64) NULL;

ALTER TABLE dbo.Relatives ADD CONSTRAINT FK_Relatives_RelationshipGroups
  FOREIGN KEY (user_id, group_id) REFERENCES dbo.RelationshipGroups(user_id, group_id);

CREATE INDEX IX_Relatives_user_group_id ON dbo.Relatives(user_id, group_id);

-- Attach RelationshipGroups to TenantPolicy and re-enable TenantPolicy
EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.RelationshipGroups,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.RelationshipGroups AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.RelationshipGroups AFTER UPDATE;');

EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy WITH (STATE = ON);');

GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.RelationshipGroups TO memoha_runtime;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.RelationshipGroups TO memoha_auth;

-- Update RequestAndDeleteAccount to delete RelationshipGroups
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
