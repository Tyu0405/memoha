/* V019: Interactions multi-participant and per-user interaction types.
   Additive migration; preserves InteractionNotes IDs and legacy text values. */
SET XACT_ABORT ON;
BEGIN TRANSACTION;

CREATE TABLE dbo.InteractionTypes (
  type_id uniqueidentifier NOT NULL CONSTRAINT DF_InteractionTypes_id DEFAULT NEWID(),
  user_id varchar(36) NOT NULL,
  name nvarchar(50) NOT NULL,
  icon varchar(64) NOT NULL,
  is_system bit NOT NULL CONSTRAINT DF_InteractionTypes_system DEFAULT 0,
  is_active bit NOT NULL CONSTRAINT DF_InteractionTypes_active DEFAULT 1,
  sort_order int NOT NULL CONSTRAINT DF_InteractionTypes_sort DEFAULT 0,
  created_at datetime2(3) NOT NULL CONSTRAINT DF_InteractionTypes_created DEFAULT SYSUTCDATETIME(),
  updated_at datetime2(3) NOT NULL CONSTRAINT DF_InteractionTypes_updated DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_InteractionTypes PRIMARY KEY (user_id,type_id),
  CONSTRAINT FK_InteractionTypes_User FOREIGN KEY (user_id) REFERENCES dbo.[user](id),
  CONSTRAINT CK_InteractionTypes_name CHECK (LEN(LTRIM(RTRIM(name))) BETWEEN 1 AND 50),
  CONSTRAINT CK_InteractionTypes_icon CHECK (LEN(icon) BETWEEN 1 AND 64),
  CONSTRAINT UQ_InteractionTypes_Name UNIQUE (user_id,name)
);
CREATE INDEX IX_InteractionTypes_UserActiveSort ON dbo.InteractionTypes(user_id,is_active,sort_order,name);

/* Keep old single-relative column for rolling compatibility; new writes use participants. */
ALTER TABLE dbo.InteractionNotes ALTER COLUMN relative_id uniqueidentifier NULL;
ALTER TABLE dbo.InteractionNotes ADD CONSTRAINT UQ_InteractionNotes_UserInteraction UNIQUE(user_id,interaction_id);
ALTER TABLE dbo.InteractionNotes ADD interaction_type_id uniqueidentifier NULL;
ALTER TABLE dbo.InteractionNotes ADD CONSTRAINT FK_InteractionNotes_Type FOREIGN KEY(user_id,interaction_type_id) REFERENCES dbo.InteractionTypes(user_id,type_id);
CREATE INDEX IX_InteractionNotes_UserEventDate ON dbo.InteractionNotes(user_id,event_id,occurred_at_utc DESC,interaction_id);

CREATE TABLE dbo.InteractionParticipants (
  user_id varchar(36) NOT NULL,
  interaction_id uniqueidentifier NOT NULL,
  relative_id uniqueidentifier NOT NULL,
  created_at datetime2(3) NOT NULL CONSTRAINT DF_InteractionParticipants_created DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_InteractionParticipants PRIMARY KEY(user_id,interaction_id,relative_id),
  CONSTRAINT FK_InteractionParticipants_Interaction FOREIGN KEY(user_id,interaction_id) REFERENCES dbo.InteractionNotes(user_id,interaction_id) ON DELETE CASCADE,
  CONSTRAINT FK_InteractionParticipants_Relative FOREIGN KEY(user_id,relative_id) REFERENCES dbo.Relatives(user_id,relative_id)
);
CREATE INDEX IX_InteractionParticipants_Relative ON dbo.InteractionParticipants(user_id,relative_id,interaction_id);

/* Backfill legacy one-to-one links idempotently. Existing text type remains authoritative. */
INSERT dbo.InteractionParticipants(user_id,interaction_id,relative_id)
SELECT i.user_id,i.interaction_id,i.relative_id FROM dbo.InteractionNotes i
WHERE i.relative_id IS NOT NULL AND NOT EXISTS (
 SELECT 1 FROM dbo.InteractionParticipants p WHERE p.user_id=i.user_id AND p.interaction_id=i.interaction_id AND p.relative_id=i.relative_id);

EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy
 ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.InteractionTypes,
 ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.InteractionTypes AFTER INSERT,
 ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.InteractionTypes AFTER UPDATE,
 ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.InteractionParticipants,
 ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.InteractionParticipants AFTER INSERT,
 ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.InteractionParticipants AFTER UPDATE;');
GRANT SELECT,INSERT,UPDATE,DELETE ON dbo.InteractionTypes TO memoha_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON dbo.InteractionParticipants TO memoha_runtime;
DENY SELECT,INSERT,UPDATE,DELETE ON dbo.InteractionTypes TO memoha_auth;
DENY SELECT,INSERT,UPDATE,DELETE ON dbo.InteractionParticipants TO memoha_auth;
COMMIT;
