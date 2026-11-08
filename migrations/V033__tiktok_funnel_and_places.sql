-- V033__tiktok_funnel_and_places.sql
-- Milestone: TIKTOK-PLACES-01 (Phase 3A)
-- Schema: CatalogPlaces, UserPlaces, Stored Procs, RLS, Permissions, Full PurgeUserAccount & Seed

SET XACT_ABORT ON;
BEGIN TRANSACTION;

-- 1. CatalogPlaces Table
IF OBJECT_ID(N'dbo.CatalogPlaces', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.CatalogPlaces (
    place_id uniqueidentifier NOT NULL CONSTRAINT PK_CatalogPlaces PRIMARY KEY DEFAULT NEWID(),
    title nvarchar(200) NOT NULL,
    category varchar(16) NOT NULL,
    city nvarchar(120) NOT NULL,
    district nvarchar(120) NULL,
    address nvarchar(500) NULL,
    price_band varchar(24) NOT NULL CONSTRAINT DF_CatalogPlaces_price DEFAULT 'FLEXIBLE',
    avg_price_vnd bigint NULL,
    vibe_tags nvarchar(max) NOT NULL CONSTRAINT DF_CatalogPlaces_vibes DEFAULT N'[]',
    taboo_tags nvarchar(max) NOT NULL CONSTRAINT DF_CatalogPlaces_taboos DEFAULT N'[]',
    summary nvarchar(1000) NULL,
    story_markdown nvarchar(max) NULL,
    dishes_to_try nvarchar(2000) NULL,
    image_url nvarchar(2048) NULL,
    map_url nvarchar(2048) NULL,
    affiliate_booking_url nvarchar(2048) NULL,
    author_display_name nvarchar(80) NULL,
    source_user_place_id uniqueidentifier NULL,
    source_url nvarchar(2048) NULL,
    price_note nvarchar(500) NULL,
    is_featured bit NOT NULL CONSTRAINT DF_CatalogPlaces_featured DEFAULT 0,
    is_active bit NOT NULL CONSTRAINT DF_CatalogPlaces_active DEFAULT 1,
    created_at datetime2(3) NOT NULL CONSTRAINT DF_CatalogPlaces_created DEFAULT SYSUTCDATETIME(),
    updated_at datetime2(3) NOT NULL CONSTRAINT DF_CatalogPlaces_updated DEFAULT SYSUTCDATETIME(),
    row_version rowversion NOT NULL,
    CONSTRAINT CK_CatalogPlaces_category CHECK(category IN ('RESTAURANT','CAFE','ROOFTOP','WORKSHOP','EXPERIENCE')),
    CONSTRAINT CK_CatalogPlaces_price CHECK(price_band IN ('UNDER_300K','FROM_300K_TO_1M','OVER_1M','FLEXIBLE')),
    CONSTRAINT CK_CatalogPlaces_avg CHECK(avg_price_vnd IS NULL OR avg_price_vnd BETWEEN 0 AND 1000000000),
    CONSTRAINT CK_CatalogPlaces_vibes CHECK(ISJSON(vibe_tags,ARRAY)=1),
    CONSTRAINT CK_CatalogPlaces_taboos CHECK(ISJSON(taboo_tags,ARRAY)=1),
    CONSTRAINT CK_CatalogPlaces_title CHECK(LEN(TRIM(title)) BETWEEN 1 AND 200),
    CONSTRAINT CK_CatalogPlaces_city CHECK(LEN(TRIM(city)) BETWEEN 1 AND 120),
    CONSTRAINT CK_CatalogPlaces_story CHECK(story_markdown IS NULL OR LEN(story_markdown)<=20000)
  );
END;

-- 2. UserPlaces Table
IF OBJECT_ID(N'dbo.UserPlaces', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.UserPlaces (
    user_place_id uniqueidentifier NOT NULL CONSTRAINT PK_UserPlaces PRIMARY KEY DEFAULT NEWID(),
    user_id varchar(36) NOT NULL,
    title nvarchar(200) NOT NULL,
    category varchar(16) NOT NULL,
    city nvarchar(120) NOT NULL,
    district nvarchar(120) NULL,
    address nvarchar(500) NULL,
    price_band varchar(24) NOT NULL CONSTRAINT DF_UserPlaces_price DEFAULT 'FLEXIBLE',
    avg_price_vnd bigint NULL,
    favorite_dishes nvarchar(2000) NULL,
    vibe_tags nvarchar(max) NOT NULL CONSTRAINT DF_UserPlaces_vibes DEFAULT N'[]',
    taboo_tags nvarchar(max) NOT NULL CONSTRAINT DF_UserPlaces_taboos DEFAULT N'[]',
    private_notes nvarchar(4000) NULL,
    public_story_markdown nvarchar(max) NULL,
    author_alias nvarchar(80) NULL,
    image_url nvarchar(2048) NULL,
    image_file_name nvarchar(64) NULL,
    map_url nvarchar(2048) NULL,
    share_status varchar(16) NOT NULL CONSTRAINT DF_UserPlaces_share DEFAULT 'PRIVATE',
    published_catalog_place_id uniqueidentifier NULL,
    third_party_consent_attested bit NOT NULL CONSTRAINT DF_UserPlaces_attested DEFAULT 0,
    review_reason nvarchar(500) NULL,
    reviewed_at datetime2(3) NULL,
    created_at datetime2(3) NOT NULL CONSTRAINT DF_UserPlaces_created DEFAULT SYSUTCDATETIME(),
    updated_at datetime2(3) NOT NULL CONSTRAINT DF_UserPlaces_updated DEFAULT SYSUTCDATETIME(),
    row_version rowversion NOT NULL,
    CONSTRAINT FK_UserPlaces_user FOREIGN KEY(user_id) REFERENCES dbo.[user](id),
    CONSTRAINT UQ_UserPlaces_tenant_place UNIQUE(user_id,user_place_id),
    CONSTRAINT CK_UserPlaces_category CHECK(category IN ('RESTAURANT','CAFE','ROOFTOP','WORKSHOP','EXPERIENCE')),
    CONSTRAINT CK_UserPlaces_price CHECK(price_band IN ('UNDER_300K','FROM_300K_TO_1M','OVER_1M','FLEXIBLE')),
    CONSTRAINT CK_UserPlaces_avg CHECK(avg_price_vnd IS NULL OR avg_price_vnd BETWEEN 0 AND 1000000000),
    CONSTRAINT CK_UserPlaces_vibes CHECK(ISJSON(vibe_tags,ARRAY)=1),
    CONSTRAINT CK_UserPlaces_taboos CHECK(ISJSON(taboo_tags,ARRAY)=1),
    CONSTRAINT CK_UserPlaces_share CHECK(share_status IN ('PRIVATE','PENDING_REVIEW','PUBLISHED','REJECTED')),
    CONSTRAINT CK_UserPlaces_title CHECK(LEN(TRIM(title)) BETWEEN 1 AND 200),
    CONSTRAINT CK_UserPlaces_city CHECK(LEN(TRIM(city)) BETWEEN 1 AND 120),
    CONSTRAINT CK_UserPlaces_story CHECK(public_story_markdown IS NULL OR LEN(public_story_markdown)<=20000),
    CONSTRAINT CK_UserPlaces_attested CHECK(share_status NOT IN ('PENDING_REVIEW','PUBLISHED') OR third_party_consent_attested=1),
    CONSTRAINT CK_UserPlaces_published CHECK((share_status='PUBLISHED' AND published_catalog_place_id IS NOT NULL) OR (share_status<>'PUBLISHED' AND published_catalog_place_id IS NULL))
  );
END;

-- 3. Guarded Foreign Keys between CatalogPlaces and UserPlaces
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_CatalogPlaces_source_user_place')
BEGIN
  ALTER TABLE dbo.CatalogPlaces ADD CONSTRAINT FK_CatalogPlaces_source_user_place
    FOREIGN KEY(source_user_place_id) REFERENCES dbo.UserPlaces(user_place_id);
END;

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_UserPlaces_published_catalog_place')
BEGIN
  ALTER TABLE dbo.UserPlaces ADD CONSTRAINT FK_UserPlaces_published_catalog_place
    FOREIGN KEY(published_catalog_place_id) REFERENCES dbo.CatalogPlaces(place_id);
END;

-- 4. Guarded Indexes
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_CatalogPlaces_discovery' AND object_id = OBJECT_ID(N'dbo.CatalogPlaces'))
BEGIN
  CREATE INDEX IX_CatalogPlaces_discovery ON dbo.CatalogPlaces(is_active, city, category, price_band, place_id)
    INCLUDE (title, is_featured, avg_price_vnd, updated_at);
END;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UX_CatalogPlaces_source' AND object_id = OBJECT_ID(N'dbo.CatalogPlaces'))
BEGIN
  CREATE UNIQUE INDEX UX_CatalogPlaces_source ON dbo.CatalogPlaces(source_user_place_id)
    WHERE source_user_place_id IS NOT NULL;
END;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_UserPlaces_owner' AND object_id = OBJECT_ID(N'dbo.UserPlaces'))
BEGIN
  CREATE INDEX IX_UserPlaces_owner ON dbo.UserPlaces(user_id, updated_at DESC, user_place_id)
    INCLUDE (title, category, share_status, city);
END;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_UserPlaces_review' AND object_id = OBJECT_ID(N'dbo.UserPlaces'))
BEGIN
  CREATE INDEX IX_UserPlaces_review ON dbo.UserPlaces(share_status, updated_at, user_place_id)
    INCLUDE (title, city) WHERE share_status = 'PENDING_REVIEW';
END;

-- 5. Seed CatalogPlatforms with TIKTOK_SHOP
IF NOT EXISTS (SELECT 1 FROM dbo.CatalogPlatforms WHERE platform_code = N'TIKTOK_SHOP')
BEGIN
  INSERT dbo.CatalogPlatforms(platform_code, name, is_active)
  VALUES (N'TIKTOK_SHOP', N'TikTok Shop', 1);
END;

-- 6. Attach UserPlaces to dbo.TenantPolicy (FILTER + BLOCK)
IF NOT EXISTS (
  SELECT 1 FROM sys.security_predicates
  WHERE target_object_id = OBJECT_ID(N'dbo.UserPlaces')
    AND predicate_type = 1
)
BEGIN
  EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.UserPlaces');
END;

IF NOT EXISTS (
  SELECT 1 FROM sys.security_predicates
  WHERE target_object_id = OBJECT_ID(N'dbo.UserPlaces')
    AND predicate_type = 2
    AND operation = 1
)
BEGIN
  EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.UserPlaces AFTER INSERT');
END;

IF NOT EXISTS (
  SELECT 1 FROM sys.security_predicates
  WHERE target_object_id = OBJECT_ID(N'dbo.UserPlaces')
    AND predicate_type = 2
    AND operation = 2
)
BEGIN
  EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.UserPlaces AFTER UPDATE');
END;

-- 7. Table Grants & Denies
GRANT SELECT ON dbo.CatalogPlaces TO memoha_runtime, memoha_catalog;
GRANT INSERT, UPDATE, DELETE ON dbo.CatalogPlaces TO memoha_catalog;
DENY INSERT, UPDATE, DELETE ON dbo.CatalogPlaces TO memoha_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.UserPlaces TO memoha_runtime;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.UserPlaces TO memoha_auth, memoha_catalog, memoha_worker;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.CatalogPlaces TO memoha_auth, memoha_worker;

-- 8. Stored Procedures

-- 8.1 dbo.ActivatePublicQuizClaim
EXEC(N'CREATE OR ALTER PROCEDURE dbo.ActivatePublicQuizClaim
  @user_id varchar(36), @policy_version varchar(64)
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  IF @@TRANCOUNT=0 THROW 51333, N''Quiz claim requires caller transaction.'', 1;
  DECLARE @context nvarchar(4000) = TRY_CONVERT(nvarchar(4000), SESSION_CONTEXT(N''user_id''));
  IF TRY_CONVERT(uniqueidentifier, @context) IS NULL
     OR LOWER(CONVERT(varchar(36), TRY_CONVERT(uniqueidentifier, @context))) <> LOWER(@user_id)
     OR @policy_version <> ''2026-11-v1''
     THROW 51333, N''Invalid claim actor or policy.'', 1;
  IF NOT EXISTS (SELECT 1 FROM dbo.[user] WITH(UPDLOCK,HOLDLOCK)
    WHERE id = @user_id AND emailVerified = 1 AND app_role = ''USER''
      AND account_status IN (''ACTIVE'', ''PENDING_CONSENT''))
    THROW 51333, N''Verified eligible user required.'', 1;
  DECLARE @granted int;
  ;WITH latest AS (
    SELECT purpose, policy_version, status,
      ROW_NUMBER() OVER(PARTITION BY purpose ORDER BY captured_at DESC, consent_id DESC) AS rn
    FROM dbo.ConsentRecords
    WHERE user_id = @user_id AND purpose IN
      (''TERMS_OF_SERVICE'', ''PERSONAL_DATA_PROCESSING'', ''SERVICE_REMINDERS'')
  )
  SELECT @granted = COUNT(*) FROM latest
  WHERE rn = 1 AND status = ''GRANTED'' AND policy_version = @policy_version;
  IF @granted <> 3 THROW 51333, N''Separate current consent records required.'', 1;
  UPDATE dbo.[user] SET account_status = ''ACTIVE''
  WHERE id = @user_id AND account_status = ''PENDING_CONSENT''
    AND emailVerified = 1 AND app_role = ''USER'';
END');
GRANT EXECUTE ON dbo.ActivatePublicQuizClaim TO memoha_runtime;
DENY EXECUTE ON dbo.ActivatePublicQuizClaim TO memoha_auth, memoha_catalog, memoha_worker;

-- 8.2 dbo.ReservePlaceImageCleanup
EXEC(N'CREATE OR ALTER PROCEDURE dbo.ReservePlaceImageCleanup
  @user_id varchar(36),
  @user_place_id uniqueidentifier,
  @expected_version binary(8),
  @new_file_name nvarchar(64)
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @context nvarchar(4000) = TRY_CONVERT(nvarchar(4000), SESSION_CONTEXT(N''user_id''));
  IF TRY_CONVERT(uniqueidentifier, @context) IS NULL
     OR LOWER(CONVERT(varchar(36), TRY_CONVERT(uniqueidentifier, @context))) <> LOWER(@user_id)
     THROW 51334, N''Unauthorized user context.'', 1;
  IF @new_file_name IS NULL OR LEN(@new_file_name) <> 41 OR @new_file_name NOT LIKE ''%.webp''
     OR CHARINDEX(''/'', @new_file_name) > 0 OR CHARINDEX(CHAR(92), @new_file_name) > 0
     THROW 51334, N''Invalid image filename.'', 1;
  
  IF NOT EXISTS (
    SELECT 1 FROM dbo.UserPlaces WITH(UPDLOCK, HOLDLOCK)
    WHERE user_place_id = @user_place_id AND user_id = @user_id
      AND share_status IN (''PRIVATE'', ''REJECTED'')
      AND row_version = @expected_version
  )
  BEGIN
    IF EXISTS (SELECT 1 FROM dbo.UserPlaces WHERE user_place_id = @user_place_id AND user_id = @user_id)
      THROW 51412, N''Stale place version or invalid share status.'', 1;
    ELSE
      THROW 51404, N''Place not found.'', 1;
  END;

  DECLARE @user_hash char(64) = LOWER(CONVERT(char(64), HASHBYTES(''SHA2_256'', CONVERT(varchar(36), @user_id)), 2));
  DECLARE @available_at datetime2(3) = DATEADD(hour, 24, SYSUTCDATETIME());

  IF EXISTS (SELECT 1 FROM dbo.DateMediaCleanup WHERE user_hash = @user_hash AND file_name = @new_file_name)
  BEGIN
    UPDATE dbo.DateMediaCleanup
    SET available_at = @available_at, locked_until = SYSUTCDATETIME(), attempt_count = 0
    WHERE user_hash = @user_hash AND file_name = @new_file_name;
  END
  ELSE
  BEGIN
    INSERT dbo.DateMediaCleanup (user_hash, file_name, thumbnail_file_name, attempt_count, available_at, locked_until, created_at)
    VALUES (@user_hash, @new_file_name, NULL, 0, @available_at, SYSUTCDATETIME(), SYSUTCDATETIME());
  END;
END');
GRANT EXECUTE ON dbo.ReservePlaceImageCleanup TO memoha_runtime;
DENY EXECUTE ON dbo.ReservePlaceImageCleanup TO memoha_auth, memoha_catalog, memoha_worker;

-- 8.3 dbo.AttachPlaceImage
EXEC(N'CREATE OR ALTER PROCEDURE dbo.AttachPlaceImage
  @user_id varchar(36),
  @user_place_id uniqueidentifier,
  @expected_version binary(8),
  @new_file_name nvarchar(64)
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  IF @@TRANCOUNT = 0 THROW 51335, N''AttachPlaceImage requires transaction.'', 1;
  DECLARE @context nvarchar(4000) = TRY_CONVERT(nvarchar(4000), SESSION_CONTEXT(N''user_id''));
  IF TRY_CONVERT(uniqueidentifier, @context) IS NULL
     OR LOWER(CONVERT(varchar(36), TRY_CONVERT(uniqueidentifier, @context))) <> LOWER(@user_id)
     THROW 51335, N''Unauthorized user context.'', 1;

  DECLARE @old_file_name nvarchar(64);
  SELECT @old_file_name = image_file_name
  FROM dbo.UserPlaces WITH(UPDLOCK, HOLDLOCK)
  WHERE user_place_id = @user_place_id AND user_id = @user_id
    AND share_status IN (''PRIVATE'', ''REJECTED'')
    AND row_version = @expected_version;

  IF @@ROWCOUNT = 0
  BEGIN
    IF EXISTS (SELECT 1 FROM dbo.UserPlaces WHERE user_place_id = @user_place_id AND user_id = @user_id)
      THROW 51412, N''Stale place version or invalid share status.'', 1;
    ELSE
      THROW 51404, N''Place not found.'', 1;
  END;

  DECLARE @user_hash char(64) = LOWER(CONVERT(char(64), HASHBYTES(''SHA2_256'', CONVERT(varchar(36), @user_id)), 2));

  -- Verify reservation exists
  IF NOT EXISTS (SELECT 1 FROM dbo.DateMediaCleanup WHERE user_hash = @user_hash AND file_name = @new_file_name)
    THROW 51335, N''Cleanup reservation not found.'', 1;

  -- Dequeue new reservation
  DELETE FROM dbo.DateMediaCleanup WHERE user_hash = @user_hash AND file_name = @new_file_name;

  -- Enqueue old file for cleanup if present and different
  IF @old_file_name IS NOT NULL AND @old_file_name <> @new_file_name
  BEGIN
    IF EXISTS (SELECT 1 FROM dbo.DateMediaCleanup WHERE user_hash = @user_hash AND file_name = @old_file_name)
      UPDATE dbo.DateMediaCleanup SET available_at = SYSUTCDATETIME(), locked_until = SYSUTCDATETIME(), attempt_count = 0
      WHERE user_hash = @user_hash AND file_name = @old_file_name;
    ELSE
      INSERT dbo.DateMediaCleanup (user_hash, file_name, thumbnail_file_name, attempt_count, available_at, locked_until, created_at)
      VALUES (@user_hash, @old_file_name, NULL, 0, SYSUTCDATETIME(), SYSUTCDATETIME(), SYSUTCDATETIME());
  END;

  DECLARE @new_url nvarchar(2048) = N''/api/places/'' + CONVERT(nvarchar(36), @user_place_id) + N''/image'';
  UPDATE dbo.UserPlaces
  SET image_file_name = @new_file_name,
      image_url = @new_url,
      updated_at = SYSUTCDATETIME()
  WHERE user_place_id = @user_place_id AND user_id = @user_id;

  SELECT row_version FROM dbo.UserPlaces WHERE user_place_id = @user_place_id AND user_id = @user_id;
END');
GRANT EXECUTE ON dbo.AttachPlaceImage TO memoha_runtime;
DENY EXECUTE ON dbo.AttachPlaceImage TO memoha_auth, memoha_catalog, memoha_worker;

-- 8.4 dbo.ReadPublishedPlaceImage
EXEC(N'CREATE OR ALTER PROCEDURE dbo.ReadPublishedPlaceImage
  @place_id uniqueidentifier
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  SELECT u.user_id, u.image_file_name
  FROM dbo.CatalogPlaces c
  JOIN dbo.UserPlaces u ON u.user_place_id = c.source_user_place_id
  WHERE c.place_id = @place_id
    AND c.is_active = 1
    AND u.share_status = ''PUBLISHED''
    AND u.image_file_name IS NOT NULL;
END');
GRANT EXECUTE ON dbo.ReadPublishedPlaceImage TO memoha_runtime;
DENY EXECUTE ON dbo.ReadPublishedPlaceImage TO memoha_auth, memoha_worker;

-- 8.5 dbo.ReadSubmissionPlaceImage
EXEC(N'CREATE OR ALTER PROCEDURE dbo.ReadSubmissionPlaceImage
  @admin_id varchar(36),
  @user_place_id uniqueidentifier
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @ctx nvarchar(4000) = TRY_CONVERT(nvarchar(4000), SESSION_CONTEXT(N''catalog_admin_id''));
  IF TRY_CONVERT(uniqueidentifier, @ctx) IS NULL
     OR LOWER(CONVERT(varchar(36), TRY_CONVERT(uniqueidentifier, @ctx))) <> LOWER(@admin_id)
     THROW 51336, N''Unauthorized admin context.'', 1;
  IF NOT EXISTS (SELECT 1 FROM dbo.[user] WHERE id = @admin_id AND app_role = ''CATALOG_ADMIN'' AND account_status = ''ACTIVE'' AND emailVerified = 1)
     THROW 51336, N''Active catalog admin required.'', 1;

  SELECT u.user_id, u.image_file_name
  FROM dbo.UserPlaces u
  WHERE u.user_place_id = @user_place_id
    AND u.share_status = ''PENDING_REVIEW''
    AND u.image_file_name IS NOT NULL;
END');
GRANT EXECUTE ON dbo.ReadSubmissionPlaceImage TO memoha_catalog;
DENY EXECUTE ON dbo.ReadSubmissionPlaceImage TO memoha_auth, memoha_worker, memoha_runtime;

-- 8.6 dbo.WithdrawUserPlace
EXEC(N'CREATE OR ALTER PROCEDURE dbo.WithdrawUserPlace
  @user_id varchar(36),
  @user_place_id uniqueidentifier,
  @expected_version binary(8),
  @delete bit = 0
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  IF @@TRANCOUNT = 0 THROW 51337, N''WithdrawUserPlace requires transaction.'', 1;
  DECLARE @context nvarchar(4000) = TRY_CONVERT(nvarchar(4000), SESSION_CONTEXT(N''user_id''));
  IF TRY_CONVERT(uniqueidentifier, @context) IS NULL
     OR LOWER(CONVERT(varchar(36), TRY_CONVERT(uniqueidentifier, @context))) <> LOWER(@user_id)
     THROW 51337, N''Unauthorized user context.'', 1;

  DECLARE @share_status varchar(16), @image_file_name nvarchar(64);
  SELECT @share_status = share_status, @image_file_name = image_file_name
  FROM dbo.UserPlaces WITH(UPDLOCK, HOLDLOCK)
  WHERE user_place_id = @user_place_id AND user_id = @user_id
    AND row_version = @expected_version;

  IF @@ROWCOUNT = 0
  BEGIN
    IF EXISTS (SELECT 1 FROM dbo.UserPlaces WHERE user_place_id = @user_place_id AND user_id = @user_id)
      THROW 51412, N''Stale place version.'', 1;
    ELSE
      THROW 51404, N''Place not found.'', 1;
  END;

  -- Delete public catalog snapshot if exists
  DELETE FROM dbo.CatalogPlaces WHERE source_user_place_id = @user_place_id;

  IF @delete = 1
  BEGIN
    -- If place has image, enqueue cleanup
    IF @image_file_name IS NOT NULL
    BEGIN
      DECLARE @user_hash char(64) = LOWER(CONVERT(char(64), HASHBYTES(''SHA2_256'', CONVERT(varchar(36), @user_id)), 2));
      IF EXISTS (SELECT 1 FROM dbo.DateMediaCleanup WHERE user_hash = @user_hash AND file_name = @image_file_name)
        UPDATE dbo.DateMediaCleanup SET available_at = SYSUTCDATETIME(), locked_until = SYSUTCDATETIME(), attempt_count = 0
        WHERE user_hash = @user_hash AND file_name = @image_file_name;
      ELSE
        INSERT dbo.DateMediaCleanup (user_hash, file_name, thumbnail_file_name, attempt_count, available_at, locked_until, created_at)
        VALUES (@user_hash, @image_file_name, NULL, 0, SYSUTCDATETIME(), SYSUTCDATETIME(), SYSUTCDATETIME());
    END;

    DELETE FROM dbo.UserPlaces WHERE user_place_id = @user_place_id AND user_id = @user_id;
    SELECT NULL AS row_version, ''DELETED'' AS share_status;
  END
  ELSE
  BEGIN
    UPDATE dbo.UserPlaces
    SET published_catalog_place_id = NULL,
        share_status = ''PRIVATE'',
        updated_at = SYSUTCDATETIME()
    WHERE user_place_id = @user_place_id AND user_id = @user_id;

    SELECT row_version, share_status FROM dbo.UserPlaces WHERE user_place_id = @user_place_id AND user_id = @user_id;
  END;
END');
GRANT EXECUTE ON dbo.WithdrawUserPlace TO memoha_runtime;
DENY EXECUTE ON dbo.WithdrawUserPlace TO memoha_auth, memoha_catalog, memoha_worker;

-- 8.7 dbo.ListUserPlaceSubmissions
EXEC(N'CREATE OR ALTER PROCEDURE dbo.ListUserPlaceSubmissions
  @admin_id varchar(36),
  @after_id uniqueidentifier = NULL,
  @limit int = 20
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @ctx nvarchar(4000) = TRY_CONVERT(nvarchar(4000), SESSION_CONTEXT(N''catalog_admin_id''));
  IF TRY_CONVERT(uniqueidentifier, @ctx) IS NULL
     OR LOWER(CONVERT(varchar(36), TRY_CONVERT(uniqueidentifier, @ctx))) <> LOWER(@admin_id)
     THROW 51338, N''Unauthorized admin context.'', 1;
  IF NOT EXISTS (SELECT 1 FROM dbo.[user] WHERE id = @admin_id AND app_role = ''CATALOG_ADMIN'' AND account_status = ''ACTIVE'' AND emailVerified = 1)
     THROW 51338, N''Active catalog admin required.'', 1;

  IF @limit IS NULL OR @limit < 1 SET @limit = 20;
  IF @limit > 50 SET @limit = 50;

  DECLARE @after_updated datetime2(3);
  IF @after_id IS NOT NULL
  BEGIN
    SELECT @after_updated = updated_at FROM dbo.UserPlaces WHERE user_place_id = @after_id;
  END;

  SELECT TOP (@limit)
    user_place_id,
    title,
    category,
    city,
    district,
    address,
    price_band,
    avg_price_vnd,
    favorite_dishes,
    vibe_tags,
    taboo_tags,
    public_story_markdown,
    author_alias,
    image_url,
    map_url,
    third_party_consent_attested,
    created_at,
    updated_at,
    row_version
  FROM dbo.UserPlaces
  WHERE share_status = ''PENDING_REVIEW''
    AND (
      @after_id IS NULL
      OR (updated_at < @after_updated)
      OR (updated_at = @after_updated AND user_place_id < @after_id)
    )
  ORDER BY updated_at DESC, user_place_id DESC;
END');
GRANT EXECUTE ON dbo.ListUserPlaceSubmissions TO memoha_catalog;
DENY EXECUTE ON dbo.ListUserPlaceSubmissions TO memoha_auth, memoha_worker, memoha_runtime;

-- 8.8 dbo.ReviewUserPlace
EXEC(N'CREATE OR ALTER PROCEDURE dbo.ReviewUserPlace
  @admin_id varchar(36),
  @user_place_id uniqueidentifier,
  @expected_version binary(8),
  @decision varchar(8),
  @reason nvarchar(500) = NULL
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  IF @@TRANCOUNT = 0 THROW 51339, N''ReviewUserPlace requires transaction.'', 1;
  DECLARE @ctx nvarchar(4000) = TRY_CONVERT(nvarchar(4000), SESSION_CONTEXT(N''catalog_admin_id''));
  IF TRY_CONVERT(uniqueidentifier, @ctx) IS NULL
     OR LOWER(CONVERT(varchar(36), TRY_CONVERT(uniqueidentifier, @ctx))) <> LOWER(@admin_id)
     THROW 51339, N''Unauthorized admin context.'', 1;
  IF NOT EXISTS (SELECT 1 FROM dbo.[user] WHERE id = @admin_id AND app_role = ''CATALOG_ADMIN'' AND account_status = ''ACTIVE'' AND emailVerified = 1)
     THROW 51339, N''Active catalog admin required.'', 1;

  IF @decision NOT IN (''APPROVE'', ''REJECT'') THROW 51339, N''Invalid decision.'', 1;
  IF @decision = ''REJECT'' AND (LEN(TRIM(ISNULL(@reason, N''''))) = 0)
     THROW 51339, N''Reason is required for rejection.'', 1;

  DECLARE @title nvarchar(200), @category varchar(16), @city nvarchar(120), @district nvarchar(120),
          @address nvarchar(500), @price_band varchar(24), @avg_price_vnd bigint,
          @favorite_dishes nvarchar(2000), @vibe_tags nvarchar(max), @taboo_tags nvarchar(max),
          @public_story_markdown nvarchar(max), @author_alias nvarchar(80),
          @image_url nvarchar(2048), @image_file_name nvarchar(64), @map_url nvarchar(2048),
          @third_party_consent_attested bit, @existing_published_id uniqueidentifier;

  SELECT
    @title = title, @category = category, @city = city, @district = district,
    @address = address, @price_band = price_band, @avg_price_vnd = avg_price_vnd,
    @favorite_dishes = favorite_dishes, @vibe_tags = vibe_tags, @taboo_tags = taboo_tags,
    @public_story_markdown = public_story_markdown, @author_alias = author_alias,
    @image_url = image_url, @image_file_name = image_file_name, @map_url = map_url,
    @third_party_consent_attested = third_party_consent_attested,
    @existing_published_id = published_catalog_place_id
  FROM dbo.UserPlaces WITH(UPDLOCK, HOLDLOCK)
  WHERE user_place_id = @user_place_id
    AND share_status = ''PENDING_REVIEW''
    AND row_version = @expected_version;

  IF @@ROWCOUNT = 0
  BEGIN
    IF EXISTS (SELECT 1 FROM dbo.UserPlaces WHERE user_place_id = @user_place_id)
      THROW 51412, N''Stale place version or not pending review.'', 1;
    ELSE
      THROW 51404, N''Place not found.'', 1;
  END;

  IF @decision = ''APPROVE''
  BEGIN
    IF @third_party_consent_attested <> 1 OR LEN(TRIM(ISNULL(@public_story_markdown, N''''))) = 0 OR LEN(TRIM(ISNULL(@author_alias, N''''))) = 0
       THROW 51339, N''Cannot approve place missing required public fields or consent attestation.'', 1;

    DECLARE @cat_id uniqueidentifier = @existing_published_id;
    IF @cat_id IS NULL
    BEGIN
      SELECT @cat_id = place_id FROM dbo.CatalogPlaces WHERE source_user_place_id = @user_place_id;
    END;
    IF @cat_id IS NULL SET @cat_id = NEWID();

    DECLARE @cat_image nvarchar(2048) = NULL;
    IF @image_file_name IS NOT NULL
      SET @cat_image = N''/api/public/places/'' + CONVERT(nvarchar(36), @cat_id) + N''/image'';
    ELSE
      SET @cat_image = @image_url;

    IF EXISTS (SELECT 1 FROM dbo.CatalogPlaces WHERE place_id = @cat_id)
    BEGIN
      UPDATE dbo.CatalogPlaces
      SET title = @title,
          category = @category,
          city = @city,
          district = @district,
          address = @address,
          price_band = @price_band,
          avg_price_vnd = @avg_price_vnd,
          dishes_to_try = @favorite_dishes,
          vibe_tags = @vibe_tags,
          taboo_tags = @taboo_tags,
          story_markdown = @public_story_markdown,
          author_display_name = @author_alias,
          image_url = @cat_image,
          map_url = @map_url,
          source_user_place_id = @user_place_id,
          is_active = 1,
          updated_at = SYSUTCDATETIME()
      WHERE place_id = @cat_id;
    END
    ELSE
    BEGIN
      INSERT dbo.CatalogPlaces (
        place_id, title, category, city, district, address, price_band, avg_price_vnd,
        dishes_to_try, vibe_tags, taboo_tags, story_markdown, author_display_name,
        image_url, map_url, source_user_place_id, is_active, is_featured, created_at, updated_at
      ) VALUES (
        @cat_id, @title, @category, @city, @district, @address, @price_band, @avg_price_vnd,
        @favorite_dishes, @vibe_tags, @taboo_tags, @public_story_markdown, @author_alias,
        @cat_image, @map_url, @user_place_id, 1, 0, SYSUTCDATETIME(), SYSUTCDATETIME()
      );
    END;

    UPDATE dbo.UserPlaces
    SET share_status = ''PUBLISHED'',
        published_catalog_place_id = @cat_id,
        review_reason = NULL,
        reviewed_at = SYSUTCDATETIME(),
        updated_at = SYSUTCDATETIME()
    WHERE user_place_id = @user_place_id;

    SELECT ''PUBLISHED'' AS [status], @cat_id AS publishedCatalogPlaceId, row_version
    FROM dbo.UserPlaces WHERE user_place_id = @user_place_id;
  END
  ELSE -- REJECT
  BEGIN
    -- Delete snapshot in CatalogPlaces if any previously existed
    DELETE FROM dbo.CatalogPlaces WHERE source_user_place_id = @user_place_id;

    UPDATE dbo.UserPlaces
    SET share_status = ''REJECTED'',
        published_catalog_place_id = NULL,
        review_reason = @reason,
        reviewed_at = SYSUTCDATETIME(),
        updated_at = SYSUTCDATETIME()
    WHERE user_place_id = @user_place_id;

    SELECT ''REJECTED'' AS [status], NULL AS publishedCatalogPlaceId, row_version
    FROM dbo.UserPlaces WHERE user_place_id = @user_place_id;
  END;
END');
GRANT EXECUTE ON dbo.ReviewUserPlace TO memoha_catalog;
DENY EXECUTE ON dbo.ReviewUserPlace TO memoha_auth, memoha_worker, memoha_runtime;

-- 8.9 Full dbo.PurgeUserAccount (Updated with UserPlaces and CatalogPlaces cleanup)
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

  -- UserPlaces & CatalogPlaces cleanup before RelativeWishlistLinks and user deletion
  UPDATE dbo.UserPlaces SET published_catalog_place_id=NULL, share_status=''PRIVATE'' WHERE user_id=@user_id;
  DELETE c FROM dbo.CatalogPlaces c JOIN dbo.UserPlaces u ON u.user_place_id=c.source_user_place_id WHERE u.user_id=@user_id;
  DELETE dbo.UserPlaces WHERE user_id=@user_id;

  DELETE dbo.RelativeWishlistLinks WHERE user_id=@user_id;
  DELETE dbo.ReminderStageLogs WHERE user_id=@user_id;
  DELETE dbo.GiftFollowups WHERE user_id=@user_id;
  DELETE dbo.GiftDeliveryEvents WHERE user_id=@user_id;
  DELETE dbo.GiftDeliveries WHERE user_id=@user_id;
  DELETE dbo.GiftItems WHERE user_id=@user_id;
  DELETE dbo.UserGifts WHERE user_id=@user_id;
  DELETE dbo.InteractionParticipants WHERE user_id=@user_id;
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

-- 9. Seed 12 Real Places (Appendix A)
INSERT dbo.CatalogPlaces(place_id,title,category,city,price_band,vibe_tags,taboo_tags,source_url,
 avg_price_vnd,price_note,summary,author_display_name,is_active,is_featured)
SELECT v.place_id,v.title,v.category,v.city,v.price_band,v.vibe_tags,v.taboo_tags,v.source_url,
 NULL,N'Phân khúc tham khảo biên tập; chưa xác minh giá hiện hành, vui lòng xem thực đơn/đơn vị.',
 N'Địa điểm tham khảo tại '+v.city+N'; kiểm tra thông tin và mức giá tại nguồn trước khi đi.',
 N'Biên tập Memoha',1,0
FROM (VALUES
('33000000-0000-4000-8000-000000000001',N'Cộng Cà Phê Nhà Thờ','CAFE',N'Hà Nội','UNDER_300K',N'["ca_phe", "hoai_niem"]',N'["caffeine"]',N'https://www.congcaphe.com/stores'),
('33000000-0000-4000-8000-000000000002',N'Cộng Cà Phê Hồ Con Rùa','CAFE',N'TP.HCM','UNDER_300K',N'["ca_phe", "hoai_niem"]',N'["caffeine"]',N'https://congcaphe.com/store-detail/ho-chi-minh/352/cong-caphe-ho-con-rua'),
('33000000-0000-4000-8000-000000000003',N'Cộng Cà Phê Bạch Đằng','CAFE',N'Đà Nẵng','UNDER_300K',N'["ca_phe", "hoai_niem"]',N'["caffeine"]',N'https://www.congcaphe.com/stores'),
('33000000-0000-4000-8000-000000000004',N'Pizza 4P’s Tràng Tiền','RESTAURANT',N'Hà Nội','FROM_300K_TO_1M',N'["am_thuc", "hen_ho"]',N'[]',N'https://pizza4ps.com/vn/location/'),
('33000000-0000-4000-8000-000000000005',N'Pizza 4P’s Bến Thành','RESTAURANT',N'TP.HCM','FROM_300K_TO_1M',N'["am_thuc", "hen_ho"]',N'[]',N'https://pizza4ps.com/vn/location/933?lang=vietnamese'),
('33000000-0000-4000-8000-000000000006',N'Pizza 4P’s Hoàng Văn Thụ','RESTAURANT',N'Đà Nẵng','FROM_300K_TO_1M',N'["am_thuc", "hen_ho"]',N'[]',N'https://pizza4ps.com/vn/location/'),
('33000000-0000-4000-8000-000000000007',N'Top of Hanoi','ROOFTOP',N'Hà Nội','FROM_300K_TO_1M',N'["rooftop", "ngam_canh"]',N'["ruou_bia", "on_ao"]',N'https://www.lottecenter.com.vn/top-of-hn/'),
('33000000-0000-4000-8000-000000000008',N'SKY36','ROOFTOP',N'Đà Nẵng','OVER_1M',N'["rooftop", "soi_dong"]',N'["ruou_bia", "on_ao"]',N'https://sky36.vn/menu/'),
('33000000-0000-4000-8000-000000000009',N'Chill Skybar','ROOFTOP',N'TP.HCM','OVER_1M',N'["rooftop", "soi_dong"]',N'["ruou_bia", "on_ao"]',N'https://skybar.chillsaigon.com/contact/'),
('33000000-0000-4000-8000-000000000010',N'Làng gốm Bát Tràng — trải nghiệm làm gốm','WORKSHOP',N'Hà Nội','FLEXIBLE',N'["thu_cong", "nghe_thuat"]',N'[]',N'https://battrang.hanoi.gov.vn/van-hoa-xa-hoi/bat-trang-tranh-thu-thuc-day-quang-ba-giao-thuong-ket-noi-cac-san-pham-ocop-cua-dia-phuong-2757251218224006367.htm'),
('33000000-0000-4000-8000-000000000011',N'Saigon Skydeck','EXPERIENCE',N'TP.HCM','FLEXIBLE',N'["ngam_canh", "trai_nghiem"]',N'[]',N'https://bitexcofinancialtower.com/'),
('33000000-0000-4000-8000-000000000012',N'La Maison 1888','RESTAURANT',N'Đà Nẵng','OVER_1M',N'["am_thuc", "hen_ho"]',N'[]',N'https://www.danang.intercontinental.com/dining/la-maison-1888/')
) v(place_id,title,category,city,price_band,vibe_tags,taboo_tags,source_url)
WHERE NOT EXISTS (SELECT 1 FROM dbo.CatalogPlaces c WITH(UPDLOCK,HOLDLOCK) WHERE c.place_id=CONVERT(uniqueidentifier,v.place_id));

COMMIT;
