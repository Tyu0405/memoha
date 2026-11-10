-- V038__activity_place_snapshots.sql
-- NHA-120: Places snapshot, idempotency key, and scoped EventOccurrencePlaces
-- Single-batch, guarded, non-destructive

-- 1. SchedulesEvents snapshot columns, activity_version, and idempotency
IF COL_LENGTH(N'dbo.SchedulesEvents', N'place_source_kind') IS NULL
  ALTER TABLE dbo.SchedulesEvents ADD place_source_kind varchar(8) NULL;

IF COL_LENGTH(N'dbo.SchedulesEvents', N'place_source_id') IS NULL
  ALTER TABLE dbo.SchedulesEvents ADD place_source_id uniqueidentifier NULL;

IF COL_LENGTH(N'dbo.SchedulesEvents', N'place_name_snapshot') IS NULL
  ALTER TABLE dbo.SchedulesEvents ADD place_name_snapshot nvarchar(255) NULL;

IF COL_LENGTH(N'dbo.SchedulesEvents', N'place_address_snapshot') IS NULL
  ALTER TABLE dbo.SchedulesEvents ADD place_address_snapshot nvarchar(500) NULL;

IF COL_LENGTH(N'dbo.SchedulesEvents', N'place_city_snapshot') IS NULL
  ALTER TABLE dbo.SchedulesEvents ADD place_city_snapshot nvarchar(120) NULL;

IF COL_LENGTH(N'dbo.SchedulesEvents', N'place_snapshot_at') IS NULL
  ALTER TABLE dbo.SchedulesEvents ADD place_snapshot_at datetime2(3) NULL;

IF COL_LENGTH(N'dbo.SchedulesEvents', N'activity_version') IS NULL
  ALTER TABLE dbo.SchedulesEvents ADD activity_version rowversion NOT NULL;

IF COL_LENGTH(N'dbo.SchedulesEvents', N'creation_key') IS NULL
  ALTER TABLE dbo.SchedulesEvents ADD creation_key uniqueidentifier NULL;

IF COL_LENGTH(N'dbo.SchedulesEvents', N'creation_request_hash') IS NULL
  ALTER TABLE dbo.SchedulesEvents ADD creation_request_hash binary(32) NULL;

IF NOT EXISTS (
  SELECT 1 FROM sys.check_constraints
  WHERE name = N'CK_SchedulesEvents_place_snapshot' AND parent_object_id = OBJECT_ID(N'dbo.SchedulesEvents')
)
  EXEC(N'ALTER TABLE dbo.SchedulesEvents WITH CHECK ADD CONSTRAINT CK_SchedulesEvents_place_snapshot CHECK (
    (place_source_kind IS NULL AND place_source_id IS NULL AND place_name_snapshot IS NULL AND place_address_snapshot IS NULL AND place_city_snapshot IS NULL AND place_snapshot_at IS NULL)
    OR
    (place_source_kind IN (''CATALOG'', ''USER'') AND place_source_id IS NOT NULL AND place_name_snapshot IS NOT NULL AND LTRIM(RTRIM(place_name_snapshot)) <> '''' AND place_snapshot_at IS NOT NULL)
  )');

IF NOT EXISTS (
  SELECT 1 FROM sys.check_constraints
  WHERE name = N'CK_SchedulesEvents_creation_idempotency' AND parent_object_id = OBJECT_ID(N'dbo.SchedulesEvents')
)
  EXEC(N'ALTER TABLE dbo.SchedulesEvents WITH CHECK ADD CONSTRAINT CK_SchedulesEvents_creation_idempotency CHECK (
    (creation_key IS NULL AND creation_request_hash IS NULL)
    OR
    (creation_key IS NOT NULL AND creation_request_hash IS NOT NULL)
  )');

IF NOT EXISTS (
  SELECT 1 FROM sys.indexes
  WHERE name = N'UX_SchedulesEvents_user_creation_key' AND object_id = OBJECT_ID(N'dbo.SchedulesEvents')
)
  EXEC(N'CREATE UNIQUE NONCLUSTERED INDEX UX_SchedulesEvents_user_creation_key
  ON dbo.SchedulesEvents (user_id, creation_key)
  WHERE creation_key IS NOT NULL');

-- 2. InteractionNotes snapshot columns, activity_version, and idempotency
IF COL_LENGTH(N'dbo.InteractionNotes', N'place_source_kind') IS NULL
  ALTER TABLE dbo.InteractionNotes ADD place_source_kind varchar(8) NULL;

IF COL_LENGTH(N'dbo.InteractionNotes', N'place_source_id') IS NULL
  ALTER TABLE dbo.InteractionNotes ADD place_source_id uniqueidentifier NULL;

IF COL_LENGTH(N'dbo.InteractionNotes', N'place_name_snapshot') IS NULL
  ALTER TABLE dbo.InteractionNotes ADD place_name_snapshot nvarchar(255) NULL;

IF COL_LENGTH(N'dbo.InteractionNotes', N'place_address_snapshot') IS NULL
  ALTER TABLE dbo.InteractionNotes ADD place_address_snapshot nvarchar(500) NULL;

IF COL_LENGTH(N'dbo.InteractionNotes', N'place_city_snapshot') IS NULL
  ALTER TABLE dbo.InteractionNotes ADD place_city_snapshot nvarchar(120) NULL;

IF COL_LENGTH(N'dbo.InteractionNotes', N'place_snapshot_at') IS NULL
  ALTER TABLE dbo.InteractionNotes ADD place_snapshot_at datetime2(3) NULL;

IF COL_LENGTH(N'dbo.InteractionNotes', N'activity_version') IS NULL
  ALTER TABLE dbo.InteractionNotes ADD activity_version rowversion NOT NULL;

IF COL_LENGTH(N'dbo.InteractionNotes', N'creation_key') IS NULL
  ALTER TABLE dbo.InteractionNotes ADD creation_key uniqueidentifier NULL;

IF COL_LENGTH(N'dbo.InteractionNotes', N'creation_request_hash') IS NULL
  ALTER TABLE dbo.InteractionNotes ADD creation_request_hash binary(32) NULL;

IF NOT EXISTS (
  SELECT 1 FROM sys.check_constraints
  WHERE name = N'CK_InteractionNotes_place_snapshot' AND parent_object_id = OBJECT_ID(N'dbo.InteractionNotes')
)
  EXEC(N'ALTER TABLE dbo.InteractionNotes WITH CHECK ADD CONSTRAINT CK_InteractionNotes_place_snapshot CHECK (
    (place_source_kind IS NULL AND place_source_id IS NULL AND place_name_snapshot IS NULL AND place_address_snapshot IS NULL AND place_city_snapshot IS NULL AND place_snapshot_at IS NULL)
    OR
    (place_source_kind IN (''CATALOG'', ''USER'', ''EVENT'') AND place_source_id IS NOT NULL AND place_name_snapshot IS NOT NULL AND LTRIM(RTRIM(place_name_snapshot)) <> '''' AND place_snapshot_at IS NOT NULL)
  )');

IF NOT EXISTS (
  SELECT 1 FROM sys.check_constraints
  WHERE name = N'CK_InteractionNotes_creation_idempotency' AND parent_object_id = OBJECT_ID(N'dbo.InteractionNotes')
)
  EXEC(N'ALTER TABLE dbo.InteractionNotes WITH CHECK ADD CONSTRAINT CK_InteractionNotes_creation_idempotency CHECK (
    (creation_key IS NULL AND creation_request_hash IS NULL)
    OR
    (creation_key IS NOT NULL AND creation_request_hash IS NOT NULL)
  )');

IF NOT EXISTS (
  SELECT 1 FROM sys.indexes
  WHERE name = N'UX_InteractionNotes_user_creation_key' AND object_id = OBJECT_ID(N'dbo.InteractionNotes')
)
  EXEC(N'CREATE UNIQUE NONCLUSTERED INDEX UX_InteractionNotes_user_creation_key
  ON dbo.InteractionNotes (user_id, creation_key)
  WHERE creation_key IS NOT NULL');

-- 3. UserPlaces idempotency columns
IF COL_LENGTH(N'dbo.UserPlaces', N'creation_key') IS NULL
  ALTER TABLE dbo.UserPlaces ADD creation_key uniqueidentifier NULL;

IF COL_LENGTH(N'dbo.UserPlaces', N'creation_request_hash') IS NULL
  ALTER TABLE dbo.UserPlaces ADD creation_request_hash binary(32) NULL;

IF NOT EXISTS (
  SELECT 1 FROM sys.check_constraints
  WHERE name = N'CK_UserPlaces_creation_idempotency' AND parent_object_id = OBJECT_ID(N'dbo.UserPlaces')
)
  EXEC(N'ALTER TABLE dbo.UserPlaces WITH CHECK ADD CONSTRAINT CK_UserPlaces_creation_idempotency CHECK (
    (creation_key IS NULL AND creation_request_hash IS NULL)
    OR
    (creation_key IS NOT NULL AND creation_request_hash IS NOT NULL)
  )');

IF NOT EXISTS (
  SELECT 1 FROM sys.indexes
  WHERE name = N'UX_UserPlaces_user_creation_key' AND object_id = OBJECT_ID(N'dbo.UserPlaces')
)
  EXEC(N'CREATE UNIQUE NONCLUSTERED INDEX UX_UserPlaces_user_creation_key
  ON dbo.UserPlaces (user_id, creation_key)
  WHERE creation_key IS NOT NULL');

-- 4. EventOccurrencePlaces sparse table for recurring event place overrides
IF OBJECT_ID(N'dbo.EventOccurrencePlaces', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.EventOccurrencePlaces (
    user_id varchar(36) NOT NULL,
    event_id uniqueidentifier NOT NULL,
    occurrence_date date NOT NULL,
    place_source_kind varchar(8) NULL,
    place_source_id uniqueidentifier NULL,
    place_name_snapshot nvarchar(255) NULL,
    place_address_snapshot nvarchar(500) NULL,
    place_city_snapshot nvarchar(120) NULL,
    place_snapshot_at datetime2(3) NULL,
    created_at datetime2(3) NOT NULL CONSTRAINT DF_EventOccurrencePlaces_created DEFAULT SYSUTCDATETIME(),
    updated_at datetime2(3) NOT NULL CONSTRAINT DF_EventOccurrencePlaces_updated DEFAULT SYSUTCDATETIME(),
    row_version rowversion NOT NULL,
    CONSTRAINT PK_EventOccurrencePlaces PRIMARY KEY (user_id, event_id, occurrence_date),
    CONSTRAINT FK_EventOccurrencePlaces_SchedulesEvents FOREIGN KEY (user_id, event_id)
      REFERENCES dbo.SchedulesEvents(user_id, event_id) ON DELETE CASCADE,
    CONSTRAINT CK_EventOccurrencePlaces_snapshot CHECK (
      (place_source_kind IS NULL AND place_source_id IS NULL AND place_name_snapshot IS NULL AND place_address_snapshot IS NULL AND place_city_snapshot IS NULL AND place_snapshot_at IS NULL)
      OR
      (place_source_kind IN ('CATALOG', 'USER') AND place_source_id IS NOT NULL AND place_name_snapshot IS NOT NULL AND LTRIM(RTRIM(place_name_snapshot)) <> '' AND place_snapshot_at IS NOT NULL)
    )
  );
END;

-- RLS Predicates for EventOccurrencePlaces
IF EXISTS (SELECT 1 FROM sys.security_policies WHERE name = 'TenantPolicy')
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM sys.security_predicates
    WHERE target_object_id = OBJECT_ID(N'dbo.EventOccurrencePlaces')
      AND predicate_type = 0
  )
  BEGIN
    EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.EventOccurrencePlaces');
  END;

  IF NOT EXISTS (
    SELECT 1 FROM sys.security_predicates
    WHERE target_object_id = OBJECT_ID(N'dbo.EventOccurrencePlaces')
      AND predicate_type = 1
      AND operation = 1
  )
  BEGIN
    EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.EventOccurrencePlaces AFTER INSERT');
  END;

  IF NOT EXISTS (
    SELECT 1 FROM sys.security_predicates
    WHERE target_object_id = OBJECT_ID(N'dbo.EventOccurrencePlaces')
      AND predicate_type = 1
      AND operation = 2
  )
  BEGIN
    EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.EventOccurrencePlaces AFTER UPDATE');
  END;
END;

-- Grants & Denies
IF EXISTS (SELECT 1 FROM sys.database_principals WHERE name = 'memoha_runtime')
BEGIN
  GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.EventOccurrencePlaces TO memoha_runtime;
END;

IF EXISTS (SELECT 1 FROM sys.database_principals WHERE name = 'memoha_auth')
BEGIN
  DENY SELECT, INSERT, UPDATE, DELETE ON dbo.EventOccurrencePlaces TO memoha_auth;
END;
