CREATE TABLE dbo.SchedulesEvents (
  event_id uniqueidentifier NOT NULL PRIMARY KEY DEFAULT NEWID(),
  user_id varchar(36) NOT NULL,
  title nvarchar(255) NOT NULL,
  event_type nvarchar(64) NOT NULL DEFAULT 'OTHER',
  recurrence_type varchar(16) NOT NULL,
  event_date_solar date NULL,
  solar_month tinyint NULL,
  solar_day tinyint NULL,
  lunar_month tinyint NULL,
  lunar_day tinyint NULL,
  lunar_is_leap_month bit NOT NULL DEFAULT 0,
  location nvarchar(255) NULL,
  is_active bit NOT NULL DEFAULT 1,
  created_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  updated_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT UQ_SchedulesEvents_User_Event UNIQUE (user_id, event_id),
  CONSTRAINT CK_SchedulesEvents_Recurrence CHECK (
    (recurrence_type = 'ONE_TIME' AND event_date_solar IS NOT NULL AND solar_month IS NULL AND solar_day IS NULL AND lunar_month IS NULL AND lunar_day IS NULL)
    OR
    (recurrence_type = 'SOLAR_ANNUAL' AND event_date_solar IS NULL AND solar_month IS NOT NULL AND solar_day IS NOT NULL AND lunar_month IS NULL AND lunar_day IS NULL)
    OR
    (recurrence_type = 'LUNAR_ANNUAL' AND event_date_solar IS NULL AND solar_month IS NULL AND solar_day IS NULL AND lunar_month IS NOT NULL AND lunar_day IS NOT NULL)
  )
);

CREATE INDEX IX_SchedulesEvents_user_active ON dbo.SchedulesEvents(user_id, is_active);

CREATE TABLE dbo.EventParticipants (
  event_id uniqueidentifier NOT NULL,
  user_id varchar(36) NOT NULL,
  relative_id uniqueidentifier NOT NULL,
  created_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_EventParticipants PRIMARY KEY (event_id, relative_id),
  CONSTRAINT FK_EventParticipants_Events FOREIGN KEY (user_id, event_id) REFERENCES dbo.SchedulesEvents(user_id, event_id) ON DELETE CASCADE,
  CONSTRAINT FK_EventParticipants_Relatives FOREIGN KEY (user_id, relative_id) REFERENCES dbo.Relatives(user_id, relative_id)
);

CREATE TABLE dbo.EventCompletions (
  completion_id uniqueidentifier NOT NULL PRIMARY KEY DEFAULT NEWID(),
  user_id varchar(36) NOT NULL,
  event_id uniqueidentifier NOT NULL,
  occurrence_date date NOT NULL,
  completed_at_utc datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT UQ_EventCompletions_Event_Occurrence UNIQUE (event_id, occurrence_date),
  CONSTRAINT FK_EventCompletions_Events FOREIGN KEY (user_id, event_id) REFERENCES dbo.SchedulesEvents(user_id, event_id) ON DELETE CASCADE
);

ALTER TABLE dbo.InteractionNotes
  ADD CONSTRAINT FK_InteractionNotes_Events FOREIGN KEY (event_id) REFERENCES dbo.SchedulesEvents(event_id) ON DELETE SET NULL;

EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.SchedulesEvents,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.SchedulesEvents AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.SchedulesEvents AFTER UPDATE,
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.EventParticipants,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.EventParticipants AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.EventParticipants AFTER UPDATE,
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.EventCompletions,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.EventCompletions AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.EventCompletions AFTER UPDATE;');

GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.SchedulesEvents TO memoha_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.EventParticipants TO memoha_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.EventCompletions TO memoha_runtime;

DENY SELECT, INSERT, UPDATE, DELETE ON dbo.SchedulesEvents TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.EventParticipants TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.EventCompletions TO memoha_auth;
