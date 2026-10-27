CREATE TABLE dbo.ReminderDeliveries (
  reminder_id uniqueidentifier NOT NULL PRIMARY KEY DEFAULT NEWID(),
  user_id varchar(36) NOT NULL,
  event_id uniqueidentifier NOT NULL,
  occurrence_date date NOT NULL,
  offset_days smallint NOT NULL,
  status varchar(16) NOT NULL DEFAULT 'PENDING',
  due_at_utc datetime2(3) NOT NULL,
  attempt_count int NOT NULL DEFAULT 0,
  next_attempt_at datetime2(3) NULL,
  lease_until datetime2(3) NULL,
  sent_at_utc datetime2(3) NULL,
  provider_message_id varchar(255) NULL,
  created_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  updated_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT CK_ReminderDeliveries_Offset CHECK (offset_days IN (14, 7, 1)),
  CONSTRAINT CK_ReminderDeliveries_Status CHECK (status IN ('PENDING', 'PROCESSING', 'SENT', 'FAILED', 'UNKNOWN', 'SKIPPED')),
  CONSTRAINT UQ_ReminderDeliveries_Key UNIQUE (event_id, occurrence_date, offset_days),
  CONSTRAINT FK_ReminderDeliveries_Events FOREIGN KEY (user_id, event_id) REFERENCES dbo.SchedulesEvents(user_id, event_id) ON DELETE CASCADE
);

CREATE INDEX IX_ReminderDeliveries_claim ON dbo.ReminderDeliveries(status, next_attempt_at, due_at_utc);
CREATE INDEX IX_ReminderDeliveries_user_event ON dbo.ReminderDeliveries(user_id, event_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.ReminderDeliveries TO memoha_runtime;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.ReminderDeliveries TO memoha_auth;
