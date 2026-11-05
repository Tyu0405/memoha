-- Starry Night Dates: tenant scoped journeys, stops and staged media.
IF NOT EXISTS (SELECT 1 FROM sys.security_policies WHERE name=N'TenantPolicy' AND schema_id=SCHEMA_ID(N'dbo'))
  THROW 51060, 'V026 requires dbo.TenantPolicy.', 1;
IF OBJECT_ID(N'dbo.TenantAccess', N'IF') IS NULL
  THROW 51060, 'V026 requires dbo.TenantAccess.', 1;
IF OBJECT_ID(N'dbo.Relatives', N'U') IS NULL OR OBJECT_ID(N'dbo.GiftDeliveries', N'U') IS NULL
  OR OBJECT_ID(N'dbo.UserUploadCleanup', N'U') IS NULL
  THROW 51060, 'V026 requires V003, V015 and V025.', 1;

CREATE TABLE dbo.DateJourneys (
  journey_id uniqueidentifier NOT NULL CONSTRAINT DF_DateJourneys_id DEFAULT NEWSEQUENTIALID(),
  user_id varchar(36) NOT NULL,
  title nvarchar(120) NOT NULL,
  journey_date date NOT NULL,
  status varchar(16) NOT NULL CONSTRAINT DF_DateJourneys_status DEFAULT 'PLANNED',
  star_theme varchar(24) NOT NULL CONSTRAINT DF_DateJourneys_theme DEFAULT 'GOLDEN_SUN',
  takeaway_notes nvarchar(max) NULL,
  canvas_x decimal(12,3) NULL,
  canvas_y decimal(12,3) NULL,
  created_at datetime2(3) NOT NULL CONSTRAINT DF_DateJourneys_created DEFAULT SYSUTCDATETIME(),
  updated_at datetime2(3) NOT NULL CONSTRAINT DF_DateJourneys_updated DEFAULT SYSUTCDATETIME(),
  row_version rowversion NOT NULL,
  CONSTRAINT PK_DateJourneys PRIMARY KEY (journey_id),
  CONSTRAINT UQ_DateJourneys_user_journey UNIQUE (user_id, journey_id),
  CONSTRAINT FK_DateJourneys_user FOREIGN KEY (user_id) REFERENCES dbo.[user](id),
  CONSTRAINT CK_DateJourneys_title CHECK (LEN(TRIM(title)) BETWEEN 2 AND 120),
  CONSTRAINT CK_DateJourneys_status CHECK (status IN ('PLANNED','ONGOING','COMPLETED','CANCELLED')),
  CONSTRAINT CK_DateJourneys_theme CHECK (star_theme IN ('GOLDEN_SUN','NEBULA_PURPLE','AMBER_GLOW','EMERALD_AURORA')),
  CONSTRAINT CK_DateJourneys_notes CHECK (takeaway_notes IS NULL OR LEN(takeaway_notes) <= 5000),
  CONSTRAINT CK_DateJourneys_canvas_pair CHECK ((canvas_x IS NULL AND canvas_y IS NULL) OR (canvas_x IS NOT NULL AND canvas_y IS NOT NULL))
);
CREATE INDEX IX_DateJourneys_user_date ON dbo.DateJourneys(user_id, journey_date DESC, journey_id DESC)
  INCLUDE (title, status, star_theme, canvas_x, canvas_y, updated_at);
CREATE INDEX IX_DateJourneys_user_status_date ON dbo.DateJourneys(user_id, status, journey_date DESC, journey_id DESC)
  INCLUDE (title, star_theme, canvas_x, canvas_y);

CREATE TABLE dbo.JourneyStops (
  stop_id uniqueidentifier NOT NULL CONSTRAINT DF_JourneyStops_id DEFAULT NEWSEQUENTIALID(),
  user_id varchar(36) NOT NULL,
  journey_id uniqueidentifier NOT NULL,
  order_index int NOT NULL,
  time_slot varchar(16) NOT NULL CONSTRAINT DF_JourneyStops_time_slot DEFAULT 'CUSTOM',
  specific_time time(0) NULL,
  location_name nvarchar(150) NOT NULL,
  location_address nvarchar(500) NULL,
  expense_amount decimal(12,0) NOT NULL CONSTRAINT DF_JourneyStops_expense DEFAULT 0,
  expense_currency char(3) NOT NULL CONSTRAINT DF_JourneyStops_currency DEFAULT 'VND',
  paid_by_type varchar(16) NOT NULL CONSTRAINT DF_JourneyStops_paid_by DEFAULT 'USER',
  paid_by_relative_id uniqueidentifier NULL,
  paid_by_name_snapshot nvarchar(255) NULL,
  payer_label nvarchar(80) NULL,
  expense_note nvarchar(255) NULL,
  stop_notes nvarchar(2000) NULL,
  created_at datetime2(3) NOT NULL CONSTRAINT DF_JourneyStops_created DEFAULT SYSUTCDATETIME(),
  updated_at datetime2(3) NOT NULL CONSTRAINT DF_JourneyStops_updated DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_JourneyStops PRIMARY KEY (stop_id),
  CONSTRAINT UQ_JourneyStops_user_stop UNIQUE (user_id, stop_id),
  CONSTRAINT UQ_JourneyStops_user_journey_order UNIQUE (user_id, journey_id, order_index),
  CONSTRAINT FK_JourneyStops_journey FOREIGN KEY (user_id, journey_id) REFERENCES dbo.DateJourneys(user_id, journey_id) ON DELETE CASCADE,
  CONSTRAINT FK_JourneyStops_paid_relative FOREIGN KEY (user_id, paid_by_relative_id) REFERENCES dbo.Relatives(user_id, relative_id),
  CONSTRAINT CK_JourneyStops_order CHECK (order_index >= 0),
  CONSTRAINT CK_JourneyStops_time_slot CHECK (time_slot IN ('MORNING','NOON','AFTERNOON','EVENING','LATE_NIGHT','CUSTOM')),
  CONSTRAINT CK_JourneyStops_location CHECK (LEN(TRIM(location_name)) BETWEEN 2 AND 150),
  CONSTRAINT CK_JourneyStops_expense CHECK (expense_amount BETWEEN 0 AND 999999999),
  CONSTRAINT CK_JourneyStops_currency CHECK (expense_currency = UPPER(expense_currency)),
  CONSTRAINT CK_JourneyStops_paid_by CHECK (
    (paid_by_type='PARTICIPANT' AND paid_by_name_snapshot IS NOT NULL AND payer_label IS NULL)
    OR (paid_by_type IN ('USER','SPLIT') AND paid_by_relative_id IS NULL AND paid_by_name_snapshot IS NULL AND payer_label IS NULL)
    OR (paid_by_type='OTHER' AND paid_by_relative_id IS NULL AND paid_by_name_snapshot IS NULL AND NULLIF(TRIM(payer_label),N'') IS NOT NULL)
  ),
  CONSTRAINT CK_JourneyStops_stop_notes CHECK (stop_notes IS NULL OR LEN(stop_notes) <= 2000)
);
CREATE INDEX IX_JourneyStops_user_journey_order ON dbo.JourneyStops(user_id, journey_id, order_index)
  INCLUDE (time_slot, specific_time, location_name, expense_amount, expense_currency);
CREATE INDEX IX_JourneyStops_user_payer ON dbo.JourneyStops(user_id, paid_by_relative_id) WHERE paid_by_relative_id IS NOT NULL;

CREATE TABLE dbo.JourneyStopParticipants (
  participant_id uniqueidentifier NOT NULL CONSTRAINT DF_JourneyStopParticipants_id DEFAULT NEWSEQUENTIALID(),
  user_id varchar(36) NOT NULL,
  stop_id uniqueidentifier NOT NULL,
  relative_id uniqueidentifier NULL,
  relative_name_snapshot nvarchar(255) NOT NULL,
  participant_role varchar(16) NOT NULL CONSTRAINT DF_JourneyStopParticipants_role DEFAULT 'COMPANION',
  created_at datetime2(3) NOT NULL CONSTRAINT DF_JourneyStopParticipants_created DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_JourneyStopParticipants PRIMARY KEY (participant_id),
  CONSTRAINT UQ_JourneyStopParticipants_user_participant UNIQUE (user_id, participant_id),
  CONSTRAINT FK_JourneyStopParticipants_stop FOREIGN KEY (user_id, stop_id) REFERENCES dbo.JourneyStops(user_id, stop_id) ON DELETE CASCADE,
  CONSTRAINT FK_JourneyStopParticipants_relative FOREIGN KEY (user_id, relative_id) REFERENCES dbo.Relatives(user_id, relative_id),
  CONSTRAINT CK_JourneyStopParticipants_snapshot CHECK (LEN(TRIM(relative_name_snapshot)) > 0),
  CONSTRAINT CK_JourneyStopParticipants_role CHECK (participant_role IN ('MAIN','COMPANION'))
);
CREATE UNIQUE INDEX UX_JourneyStopParticipants_relative ON dbo.JourneyStopParticipants(user_id, stop_id, relative_id) WHERE relative_id IS NOT NULL;
CREATE INDEX IX_JourneyStopParticipants_user_relative ON dbo.JourneyStopParticipants(user_id, relative_id, stop_id) WHERE relative_id IS NOT NULL;

CREATE TABLE dbo.JourneyStopGifts (
  gift_link_id uniqueidentifier NOT NULL CONSTRAINT DF_JourneyStopGifts_id DEFAULT NEWSEQUENTIALID(),
  user_id varchar(36) NOT NULL,
  stop_id uniqueidentifier NOT NULL,
  delivery_id uniqueidentifier NOT NULL,
  created_at datetime2(3) NOT NULL CONSTRAINT DF_JourneyStopGifts_created DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_JourneyStopGifts PRIMARY KEY (gift_link_id),
  CONSTRAINT UQ_JourneyStopGifts_user_delivery UNIQUE (user_id, delivery_id),
  CONSTRAINT FK_JourneyStopGifts_stop FOREIGN KEY (user_id, stop_id) REFERENCES dbo.JourneyStops(user_id, stop_id) ON DELETE CASCADE,
  CONSTRAINT FK_JourneyStopGifts_delivery FOREIGN KEY (user_id, delivery_id) REFERENCES dbo.GiftDeliveries(user_id, delivery_id)
);
CREATE INDEX IX_JourneyStopGifts_user_stop ON dbo.JourneyStopGifts(user_id, stop_id) INCLUDE (delivery_id);

CREATE TABLE dbo.JourneyStopMedia (
  media_id uniqueidentifier NOT NULL CONSTRAINT DF_JourneyStopMedia_id DEFAULT NEWSEQUENTIALID(),
  user_id varchar(36) NOT NULL,
  stop_id uniqueidentifier NULL,
  media_kind varchar(8) NOT NULL,
  mime_type varchar(32) NOT NULL,
  file_name nvarchar(64) NOT NULL,
  thumbnail_file_name nvarchar(64) NULL,
  size_bytes bigint NOT NULL,
  duration_seconds decimal(6,3) NULL,
  caption nvarchar(200) NULL,
  sort_order tinyint NULL,
  state varchar(8) NOT NULL,
  staged_expires_at datetime2(3) NULL,
  created_at datetime2(3) NOT NULL CONSTRAINT DF_JourneyStopMedia_created DEFAULT SYSUTCDATETIME(),
  updated_at datetime2(3) NOT NULL CONSTRAINT DF_JourneyStopMedia_updated DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_JourneyStopMedia PRIMARY KEY (media_id),
  CONSTRAINT UQ_JourneyStopMedia_user_media UNIQUE (user_id, media_id),
  CONSTRAINT UQ_JourneyStopMedia_user_file UNIQUE (user_id, file_name),
  CONSTRAINT FK_JourneyStopMedia_stop FOREIGN KEY (user_id, stop_id) REFERENCES dbo.JourneyStops(user_id, stop_id) ON DELETE CASCADE,
  CONSTRAINT CK_JourneyStopMedia_kind CHECK (media_kind='IMAGE'),
  CONSTRAINT CK_JourneyStopMedia_type_size CHECK (mime_type IN ('image/jpeg','image/png','image/webp','image/heic') AND size_bytes BETWEEN 1 AND 10485760 AND duration_seconds IS NULL),
  CONSTRAINT CK_JourneyStopMedia_state CHECK (
    (state='STAGED' AND stop_id IS NULL AND sort_order IS NULL AND staged_expires_at IS NOT NULL)
    OR (state='ATTACHED' AND stop_id IS NOT NULL AND sort_order IS NOT NULL AND sort_order BETWEEN 0 AND 4 AND staged_expires_at IS NULL)
  ),
  CONSTRAINT CK_JourneyStopMedia_caption CHECK (caption IS NULL OR LEN(caption) <= 200)
);
CREATE UNIQUE INDEX UX_JourneyStopMedia_stop_order ON dbo.JourneyStopMedia(user_id, stop_id, sort_order) WHERE stop_id IS NOT NULL;
CREATE INDEX IX_JourneyStopMedia_staged_expiry ON dbo.JourneyStopMedia(staged_expires_at, user_id, media_id)
  INCLUDE (file_name, thumbnail_file_name) WHERE state='STAGED';
CREATE INDEX IX_JourneyStopMedia_user_stop ON dbo.JourneyStopMedia(user_id, stop_id, sort_order)
  INCLUDE (media_id, media_kind, mime_type, caption) WHERE stop_id IS NOT NULL;

CREATE TABLE dbo.DateMediaCleanup (
  cleanup_id uniqueidentifier NOT NULL CONSTRAINT DF_DateMediaCleanup_id DEFAULT NEWSEQUENTIALID(),
  user_hash char(64) NOT NULL,
  file_name nvarchar(64) NOT NULL,
  thumbnail_file_name nvarchar(64) NULL,
  attempt_count int NOT NULL CONSTRAINT DF_DateMediaCleanup_attempt DEFAULT 0,
  available_at datetime2(3) NOT NULL CONSTRAINT DF_DateMediaCleanup_available DEFAULT SYSUTCDATETIME(),
  locked_until datetime2(3) NULL,
  lease_token uniqueidentifier NULL,
  created_at datetime2(3) NOT NULL CONSTRAINT DF_DateMediaCleanup_created DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_DateMediaCleanup PRIMARY KEY (cleanup_id),
  CONSTRAINT UQ_DateMediaCleanup_file UNIQUE (user_hash, file_name),
  CONSTRAINT CK_DateMediaCleanup_hash CHECK (DATALENGTH(user_hash)=64 AND user_hash COLLATE Latin1_General_100_BIN2 NOT LIKE '%[^0-9a-f]%'),
  CONSTRAINT CK_DateMediaCleanup_path CHECK (CHARINDEX('/',file_name)=0 AND CHARINDEX(CHAR(92),file_name)=0
    AND (thumbnail_file_name IS NULL OR (CHARINDEX('/',thumbnail_file_name)=0 AND CHARINDEX(CHAR(92),thumbnail_file_name)=0))),
  CONSTRAINT CK_DateMediaCleanup_attempt CHECK (attempt_count >= 0)
);
CREATE INDEX IX_DateMediaCleanup_claim ON dbo.DateMediaCleanup(available_at, locked_until, cleanup_id)
  INCLUDE (attempt_count, user_hash, file_name, thumbnail_file_name);

EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.DateJourneys,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.DateJourneys AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.DateJourneys AFTER UPDATE,
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.JourneyStops,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.JourneyStops AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.JourneyStops AFTER UPDATE,
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.JourneyStopParticipants,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.JourneyStopParticipants AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.JourneyStopParticipants AFTER UPDATE,
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.JourneyStopGifts,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.JourneyStopGifts AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.JourneyStopGifts AFTER UPDATE,
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.JourneyStopMedia,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.JourneyStopMedia AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.JourneyStopMedia AFTER UPDATE;');

GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.DateJourneys TO memoha_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.JourneyStops TO memoha_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.JourneyStopParticipants TO memoha_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.JourneyStopGifts TO memoha_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.JourneyStopMedia TO memoha_runtime;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.DateJourneys TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.JourneyStops TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.JourneyStopParticipants TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.JourneyStopGifts TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.JourneyStopMedia TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.DateMediaCleanup TO memoha_runtime;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.DateMediaCleanup TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.DateMediaCleanup TO memoha_worker;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.DateMediaCleanup TO memoha_catalog;

EXEC(N'CREATE OR ALTER PROCEDURE dbo.EnqueueDateMediaCleanup
  @user_id varchar(36), @journey_id uniqueidentifier=NULL, @stop_id uniqueidentifier=NULL, @media_id uniqueidentifier=NULL
WITH EXECUTE AS OWNER AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @context_user varchar(36)=CONVERT(varchar(36),SESSION_CONTEXT(N''user_id''));
  IF @context_user IS NULL OR LOWER(@context_user)<>LOWER(@user_id) THROW 51061, N''Date media owner mismatch.'', 1;
  IF (CASE WHEN @journey_id IS NULL THEN 0 ELSE 1 END)+(CASE WHEN @stop_id IS NULL THEN 0 ELSE 1 END)+(CASE WHEN @media_id IS NULL THEN 0 ELSE 1 END)<>1
    THROW 51062, N''Exactly one cleanup selector is required.'', 1;
  DECLARE @targets TABLE(user_hash char(64),file_name nvarchar(64),thumbnail_file_name nvarchar(64));
  INSERT @targets(user_hash,file_name,thumbnail_file_name)
  SELECT DISTINCT LOWER(CONVERT(char(64),HASHBYTES(''SHA2_256'',CONVERT(varchar(36),m.user_id)),2)),m.file_name,m.thumbnail_file_name
  FROM dbo.JourneyStopMedia m
  LEFT JOIN dbo.JourneyStops s ON s.user_id=m.user_id AND s.stop_id=m.stop_id
  WHERE m.user_id=@user_id AND ((@media_id IS NOT NULL AND m.media_id=@media_id)
    OR (@stop_id IS NOT NULL AND m.stop_id=@stop_id) OR (@journey_id IS NOT NULL AND s.journey_id=@journey_id));
  UPDATE q WITH (UPDLOCK,HOLDLOCK) SET thumbnail_file_name=t.thumbnail_file_name
  FROM dbo.DateMediaCleanup q JOIN @targets t ON t.user_hash=q.user_hash AND t.file_name=q.file_name;
  INSERT dbo.DateMediaCleanup(user_hash,file_name,thumbnail_file_name)
  SELECT t.user_hash,t.file_name,t.thumbnail_file_name FROM @targets t
  WHERE NOT EXISTS (SELECT 1 FROM dbo.DateMediaCleanup q WITH (UPDLOCK,HOLDLOCK) WHERE q.user_hash=t.user_hash AND q.file_name=t.file_name);
END');

EXEC(N'CREATE OR ALTER PROCEDURE dbo.ClaimDateMediaCleanup @limit int=20
WITH EXECUTE AS OWNER AS
BEGIN
  SET NOCOUNT ON;
  IF @limit NOT BETWEEN 1 AND 100 THROW 51063, N''Cleanup batch limit is invalid.'', 1;
  DECLARE @claimed TABLE(cleanup_id uniqueidentifier,user_hash char(64),file_name nvarchar(64),thumbnail_file_name nvarchar(64),lease_token uniqueidentifier,attempt_count int);
  ;WITH due AS (
    SELECT TOP (@limit) cleanup_id FROM dbo.DateMediaCleanup WITH (UPDLOCK,READPAST,ROWLOCK)
    WHERE available_at<=SYSUTCDATETIME() AND (locked_until IS NULL OR locked_until<=SYSUTCDATETIME())
    ORDER BY available_at,cleanup_id
  )
  UPDATE q SET lease_token=NEWID(),locked_until=DATEADD(minute,5,SYSUTCDATETIME())
  OUTPUT inserted.cleanup_id,inserted.user_hash,inserted.file_name,inserted.thumbnail_file_name,inserted.lease_token,inserted.attempt_count INTO @claimed
  FROM dbo.DateMediaCleanup q JOIN due d ON d.cleanup_id=q.cleanup_id;
  SELECT * FROM @claimed;
END');

EXEC(N'CREATE OR ALTER PROCEDURE dbo.CompleteDateMediaCleanup @cleanup_id uniqueidentifier,@lease_token uniqueidentifier,@succeeded bit
WITH EXECUTE AS OWNER AS
BEGIN
  SET NOCOUNT ON;
  IF @succeeded=1 BEGIN DELETE dbo.DateMediaCleanup WHERE cleanup_id=@cleanup_id AND lease_token=@lease_token; RETURN; END;
  UPDATE dbo.DateMediaCleanup SET attempt_count=attempt_count+1,available_at=DATEADD(second,CASE WHEN attempt_count>=7 THEN 3600 ELSE CONVERT(int,POWER(2,attempt_count+1))*5 END,SYSUTCDATETIME()),locked_until=NULL,lease_token=NULL
  WHERE cleanup_id=@cleanup_id AND lease_token=@lease_token;
  IF @@ROWCOUNT=0 THROW 51064, N''Cleanup lease was lost.'', 1;
END');

EXEC(N'CREATE OR ALTER PROCEDURE dbo.ExpireStagedDateMedia @limit int=100
WITH EXECUTE AS OWNER AS
BEGIN
  SET NOCOUNT ON;
  IF @limit NOT BETWEEN 1 AND 500 THROW 51065, N''Expiry batch limit is invalid.'', 1;
  DECLARE @expired_count int=0,@user_id varchar(36),@media_id uniqueidentifier;
  WHILE @expired_count<@limit
  BEGIN
    BEGIN TRANSACTION;
    SELECT TOP (1) @user_id=user_id,@media_id=media_id
      FROM dbo.JourneyStopMedia WITH (UPDLOCK,READPAST,ROWLOCK)
      WHERE state=''STAGED'' AND staged_expires_at<=SYSUTCDATETIME()
      ORDER BY staged_expires_at,media_id;
    IF @media_id IS NULL
    BEGIN
      COMMIT TRANSACTION;
      BREAK;
    END;
    EXEC sys.sp_set_session_context @key=N''user_id'',@value=@user_id;
    BEGIN TRY
      EXEC dbo.EnqueueDateMediaCleanup @user_id=@user_id,@media_id=@media_id;
      DELETE dbo.JourneyStopMedia WHERE user_id=@user_id AND media_id=@media_id AND state=''STAGED'' AND staged_expires_at<=SYSUTCDATETIME();
      IF @@ROWCOUNT=1 SET @expired_count+=1;
      COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
      IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
      EXEC sys.sp_set_session_context @key=N''user_id'',@value=NULL;
      THROW;
    END CATCH;
    EXEC sys.sp_set_session_context @key=N''user_id'',@value=NULL;
    SET @user_id=NULL; SET @media_id=NULL;
  END;
  EXEC sys.sp_set_session_context @key=N''user_id'',@value=NULL;
  SELECT @expired_count AS expired_count;
END');

GRANT EXECUTE ON dbo.EnqueueDateMediaCleanup TO memoha_runtime;
GRANT EXECUTE ON dbo.ClaimDateMediaCleanup TO memoha_worker;
GRANT EXECUTE ON dbo.CompleteDateMediaCleanup TO memoha_worker;
GRANT EXECUTE ON dbo.ExpireStagedDateMedia TO memoha_worker;

EXEC(N'CREATE OR ALTER TRIGGER dbo.TR_JourneyStops_TouchJourney ON dbo.JourneyStops AFTER INSERT,UPDATE,DELETE AS
BEGIN SET NOCOUNT ON;
  UPDATE j SET updated_at=SYSUTCDATETIME() FROM dbo.DateJourneys j
  JOIN (SELECT user_id,journey_id FROM inserted UNION SELECT user_id,journey_id FROM deleted) x ON x.user_id=j.user_id AND x.journey_id=j.journey_id;
END');
EXEC(N'CREATE OR ALTER TRIGGER dbo.TR_JourneyParticipants_TouchJourney ON dbo.JourneyStopParticipants AFTER INSERT,UPDATE,DELETE AS
BEGIN SET NOCOUNT ON;
  UPDATE j SET updated_at=SYSUTCDATETIME() FROM dbo.DateJourneys j JOIN dbo.JourneyStops s ON s.user_id=j.user_id AND s.journey_id=j.journey_id
  JOIN (SELECT user_id,stop_id FROM inserted UNION SELECT user_id,stop_id FROM deleted) x ON x.user_id=s.user_id AND x.stop_id=s.stop_id;
END');
EXEC(N'CREATE OR ALTER TRIGGER dbo.TR_JourneyGifts_TouchJourney ON dbo.JourneyStopGifts AFTER INSERT,UPDATE,DELETE AS
BEGIN SET NOCOUNT ON;
  UPDATE j SET updated_at=SYSUTCDATETIME() FROM dbo.DateJourneys j JOIN dbo.JourneyStops s ON s.user_id=j.user_id AND s.journey_id=j.journey_id
  JOIN (SELECT user_id,stop_id FROM inserted UNION SELECT user_id,stop_id FROM deleted) x ON x.user_id=s.user_id AND x.stop_id=s.stop_id;
END');
EXEC(N'CREATE OR ALTER TRIGGER dbo.TR_JourneyMedia_TouchJourney ON dbo.JourneyStopMedia AFTER INSERT,UPDATE,DELETE AS
BEGIN SET NOCOUNT ON;
  UPDATE j SET updated_at=SYSUTCDATETIME() FROM dbo.DateJourneys j JOIN dbo.JourneyStops s ON s.user_id=j.user_id AND s.journey_id=j.journey_id
  JOIN (SELECT user_id,stop_id FROM inserted UNION SELECT user_id,stop_id FROM deleted) x ON x.user_id=s.user_id AND x.stop_id=s.stop_id WHERE x.stop_id IS NOT NULL;
END');

-- Preserve historical names when a contact is hard deleted.
EXEC(N'CREATE OR ALTER PROCEDURE dbo.DeleteRelative @user_id varchar(36),@relative_id uniqueidentifier
WITH EXECUTE AS OWNER AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @context_user varchar(36)=CONVERT(varchar(36),SESSION_CONTEXT(N''user_id''));
  IF @context_user IS NULL OR LOWER(@context_user)<>LOWER(@user_id) THROW 51010, N''Relative owner does not match session context.'', 1;
  DECLARE @owns_transaction bit=0;
  IF @@TRANCOUNT=0 BEGIN BEGIN TRANSACTION; SET @owns_transaction=1; END ELSE SAVE TRANSACTION DeleteRelativeSave;
  BEGIN TRY
    IF NOT EXISTS(SELECT 1 FROM dbo.Relatives WITH(UPDLOCK,HOLDLOCK) WHERE user_id=@user_id AND relative_id=@relative_id) THROW 51013,N''Relative not found.'',1;
    IF EXISTS(SELECT 1 FROM dbo.GiftDeliveries WITH(UPDLOCK,HOLDLOCK) WHERE user_id=@user_id AND relative_id=@relative_id)
       OR EXISTS(SELECT 1 FROM dbo.UserGifts WITH(UPDLOCK,HOLDLOCK) WHERE user_id=@user_id AND relative_id=@relative_id)
    BEGIN
      UPDATE dbo.Relatives SET is_hidden=1,deleted_at=COALESCE(deleted_at,SYSUTCDATETIME()),updated_at=SYSUTCDATETIME()
      WHERE user_id=@user_id AND relative_id=@relative_id AND is_hidden=0;
      IF @owns_transaction=1 COMMIT TRANSACTION; SELECT CAST(''HIDDEN'' AS varchar(16)) AS status; RETURN;
    END;
    UPDATE dbo.JourneyStopParticipants SET relative_id=NULL WHERE user_id=@user_id AND relative_id=@relative_id;
    UPDATE dbo.JourneyStops SET paid_by_relative_id=NULL
      WHERE user_id=@user_id AND paid_by_relative_id=@relative_id;
    DELETE dbo.InteractionNotes WHERE user_id=@user_id AND relative_id=@relative_id;
    DELETE dbo.EventParticipants WHERE user_id=@user_id AND relative_id=@relative_id;
    DELETE dbo.RelativeTags WHERE user_id=@user_id AND relative_id=@relative_id;
    DELETE dbo.Relatives WHERE user_id=@user_id AND relative_id=@relative_id;
    IF @owns_transaction=1 COMMIT TRANSACTION; SELECT CAST(''DELETED'' AS varchar(16)) AS status;
  END TRY
  BEGIN CATCH
    IF @owns_transaction=1 AND XACT_STATE()<>0 ROLLBACK TRANSACTION;
    ELSE IF @owns_transaction=0 AND XACT_STATE()=1 ROLLBACK TRANSACTION DeleteRelativeSave;
    THROW;
  END CATCH;
END');

-- Account purge already queues the complete owner upload directory, so media rows/queue are removed without per-file enqueue.
EXEC(N'CREATE OR ALTER PROCEDURE dbo.PurgeUserAccount @user_id varchar(36)
WITH EXECUTE AS OWNER AS
BEGIN
  SET NOCOUNT ON;
  IF NOT EXISTS(SELECT 1 FROM dbo.[user] WITH(UPDLOCK,HOLDLOCK) WHERE id=@user_id AND account_status=''DELETION_PENDING'') THROW 51040,N''Pending account required for purge.'',1;
  EXEC sys.sp_set_session_context @key=N''user_id'',@value=@user_id;
  EXEC sys.sp_set_session_context @key=N''feedback_admin'',@value=1;
  EXEC dbo.EnqueueUserUploadCleanup @user_id=@user_id;
  INSERT dbo.FeedbackAttachmentCleanup(storage_key)
    SELECT f.attachment_storage_key FROM dbo.[feedback] f WHERE f.userId=@user_id AND f.attachment_storage_key IS NOT NULL
      AND NOT EXISTS(SELECT 1 FROM dbo.FeedbackAttachmentCleanup q WHERE q.storage_key=f.attachment_storage_key);
  DELETE dbo.[feedback] WHERE userId=@user_id;
  EXEC sys.sp_set_session_context @key=N''feedback_admin'',@value=NULL;
  DELETE dbo.JourneyStopMedia WHERE user_id=@user_id;
  DELETE dbo.JourneyStopGifts WHERE user_id=@user_id;
  DELETE dbo.JourneyStopParticipants WHERE user_id=@user_id;
  DELETE dbo.JourneyStops WHERE user_id=@user_id;
  DELETE dbo.DateJourneys WHERE user_id=@user_id;
  DELETE dbo.DateMediaCleanup WHERE user_hash=LOWER(CONVERT(char(64),HASHBYTES(''SHA2_256'',CONVERT(varchar(36),@user_id)),2));
  DELETE dbo.GiftFollowups WHERE user_id=@user_id;
  DELETE dbo.GiftDeliveryEvents WHERE user_id=@user_id;
  DELETE dbo.GiftDeliveries WHERE user_id=@user_id;
  DELETE dbo.GiftItems WHERE user_id=@user_id;
  DELETE dbo.UserGifts WHERE user_id=@user_id;
  DELETE dbo.InteractionNotes WHERE user_id=@user_id;
  DELETE dbo.InteractionTypes WHERE user_id=@user_id;
  DELETE dbo.EventParticipants WHERE user_id=@user_id;
  DELETE dbo.EventCompletions WHERE user_id=@user_id;
  DELETE dbo.ReminderDeliveries WHERE user_id=@user_id;
  DELETE dbo.SchedulesEvents WHERE user_id=@user_id;
  DELETE dbo.UserEventTypes WHERE user_id=@user_id;
  DELETE dbo.UserEventTypeSeedState WHERE user_id=@user_id;
  DELETE dbo.UserReminderOffsets WHERE user_id=@user_id;
  DELETE dbo.RelativeTags WHERE user_id=@user_id;
  DELETE dbo.RelationshipGroups WHERE user_id=@user_id;
  DELETE dbo.Relatives WHERE user_id=@user_id;
  DELETE dbo.ConsentRecords WHERE user_id=@user_id;
  DELETE dbo.UserSettings WHERE user_id=@user_id;
  DELETE dbo.account WHERE userId=@user_id;
  DELETE dbo.verification WHERE value=@user_id;
  DELETE dbo.[session] WHERE userId=@user_id;
  DELETE dbo.AdminAuditLog WHERE admin_id=@user_id OR target_id=@user_id;
  DELETE dbo.[user] WHERE id=@user_id;
  EXEC sys.sp_set_session_context @key=N''feedback_admin'',@value=NULL;
  EXEC sys.sp_set_session_context @key=N''user_id'',@value=NULL;
END');

GRANT EXECUTE ON dbo.DeleteRelative TO memoha_runtime;
