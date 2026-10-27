CREATE TABLE dbo.Relatives (
  relative_id uniqueidentifier NOT NULL PRIMARY KEY DEFAULT NEWID(),
  user_id varchar(36) NOT NULL REFERENCES dbo.[user](id),
  full_name nvarchar(255) NOT NULL,
  nickname nvarchar(255) NULL,
  relationship_group nvarchar(64) NOT NULL,
  private_note nvarchar(max) NULL,
  introduced_by_note nvarchar(500) NULL,
  birthday_calendar varchar(16) NULL,
  solar_month tinyint NULL,
  solar_day tinyint NULL,
  lunar_day tinyint NULL,
  lunar_month tinyint NULL,
  lunar_is_leap_month bit NULL,
  last_contact_at datetime2(3) NULL,
  created_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  updated_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT CK_Relatives_group CHECK (relationship_group IN (N'Gia đình', N'Người thương', N'Bạn thân', N'Bạn bè')),
  CONSTRAINT CK_Relatives_birthday CHECK (
    (birthday_calendar IS NULL AND solar_month IS NULL AND solar_day IS NULL AND lunar_day IS NULL AND lunar_month IS NULL AND lunar_is_leap_month IS NULL)
    OR (birthday_calendar = 'SOLAR' AND solar_month BETWEEN 1 AND 12 AND solar_day BETWEEN 1 AND 31 AND lunar_day IS NULL AND lunar_month IS NULL AND lunar_is_leap_month IS NULL)
    OR (birthday_calendar = 'LUNAR' AND lunar_day BETWEEN 1 AND 30 AND lunar_month BETWEEN 1 AND 12 AND lunar_is_leap_month IS NOT NULL AND solar_month IS NULL AND solar_day IS NULL)
  ),
  CONSTRAINT UQ_Relatives_user_relative UNIQUE (user_id, relative_id)
);

CREATE INDEX IX_Relatives_user_group ON dbo.Relatives(user_id, relationship_group);
CREATE INDEX IX_Relatives_user_last_contact ON dbo.Relatives(user_id, last_contact_at);

CREATE TABLE dbo.RelativeTags (
  tag_id uniqueidentifier NOT NULL PRIMARY KEY DEFAULT NEWID(),
  user_id varchar(36) NOT NULL,
  relative_id uniqueidentifier NOT NULL,
  tag_type varchar(16) NOT NULL CHECK (tag_type IN ('LIKE', 'TABOO')),
  tag_text nvarchar(128) NOT NULL,
  normalized_tag nvarchar(128) NOT NULL,
  created_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT FK_RelativeTags_Relatives FOREIGN KEY (user_id, relative_id) REFERENCES dbo.Relatives(user_id, relative_id) ON DELETE CASCADE
);

CREATE INDEX IX_RelativeTags_user_relative_type ON dbo.RelativeTags(user_id, relative_id, tag_type);

CREATE TABLE dbo.InteractionNotes (
  interaction_id uniqueidentifier NOT NULL PRIMARY KEY DEFAULT NEWID(),
  user_id varchar(36) NOT NULL,
  relative_id uniqueidentifier NOT NULL,
  event_id uniqueidentifier NULL,
  interaction_type nvarchar(64) NOT NULL,
  occurred_at_utc datetime2(3) NOT NULL,
  note nvarchar(max) NOT NULL,
  created_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT FK_InteractionNotes_Relatives FOREIGN KEY (user_id, relative_id) REFERENCES dbo.Relatives(user_id, relative_id) ON DELETE CASCADE
);

CREATE INDEX IX_InteractionNotes_user_relative_occurred ON dbo.InteractionNotes(user_id, relative_id, occurred_at_utc DESC);

EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.Relatives,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.Relatives AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.Relatives AFTER UPDATE,
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.RelativeTags,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.RelativeTags AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.RelativeTags AFTER UPDATE,
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.InteractionNotes,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.InteractionNotes AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.InteractionNotes AFTER UPDATE;');

GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.Relatives TO memoha_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.RelativeTags TO memoha_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.InteractionNotes TO memoha_runtime;

DENY SELECT, INSERT, UPDATE, DELETE ON dbo.Relatives TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.RelativeTags TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.InteractionNotes TO memoha_auth;
