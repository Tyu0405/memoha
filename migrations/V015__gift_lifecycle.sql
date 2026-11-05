-- ============================================================================
-- Migration: V015__gift_lifecycle.sql
-- Description: Additive schema for Gift Lifecycle (GIFT-01)
-- Canonical tables: GiftItems, GiftDeliveries, GiftDeliveryEvents, GiftFollowups
-- Audit additions: CatalogGifts.created_by, CatalogGifts.updated_by
-- Deletion Procs: DeleteRelative, RequestAndDeleteAccount, AdminDeleteAccount, DeleteEvent
-- Author: Solution Architect (SA)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Bá»” SUNG Cá»˜T AUDIT CHO Báº¢NG CATALOG Gá»¢I Ã (NHA-21 Security Disposition F-1)
-- ----------------------------------------------------------------------------
ALTER TABLE dbo.CatalogGifts ADD
  created_by varchar(36) NULL,
  updated_by varchar(36) NULL;

-- ----------------------------------------------------------------------------
-- 1a. Tráº¡ng thÃ¡i áº©n ngÆ°á»i thÃ¢n: idempotent vá»›i V015 cháº¡y má»™t láº§n.
ALTER TABLE dbo.Relatives ADD
  is_hidden bit NOT NULL CONSTRAINT DF_Relatives_is_hidden DEFAULT 0,
  deleted_at datetime2(3) NULL;
EXEC(N'ALTER TABLE dbo.Relatives ADD CONSTRAINT CK_Relatives_hidden_deleted_at CHECK
  ((is_hidden = 0 AND deleted_at IS NULL) OR (is_hidden = 1 AND deleted_at IS NOT NULL))');
EXEC(N'CREATE INDEX IX_Relatives_user_hidden_group ON dbo.Relatives(user_id, is_hidden, group_id)');

-- 2. Táº O Báº¢NG THá»°C THá»‚ Ã TÆ¯á»žNG QUÃ€ (GiftItems)
-- ----------------------------------------------------------------------------
CREATE TABLE dbo.GiftItems (
  gift_id uniqueidentifier NOT NULL CONSTRAINT DF_GiftItems_gift_id DEFAULT NEWID(),
  user_id varchar(36) NOT NULL,
  catalog_item_id uniqueidentifier NULL,
  gift_name_snapshot nvarchar(255) NOT NULL,
  direct_product_url nvarchar(2048) NULL,
  target_occasion nvarchar(255) NULL,
  notes nvarchar(1000) NULL,
  category_snapshot nvarchar(128) NULL,
  is_archived bit NOT NULL CONSTRAINT DF_GiftItems_is_archived DEFAULT 0,
  archived_at datetime2(3) NULL,
  created_at datetime2(3) NOT NULL CONSTRAINT DF_GiftItems_created_at DEFAULT SYSUTCDATETIME(),
  updated_at datetime2(3) NOT NULL CONSTRAINT DF_GiftItems_updated_at DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_GiftItems PRIMARY KEY (gift_id),
  CONSTRAINT UQ_GiftItems_User_Gift UNIQUE (user_id, gift_id),
  CONSTRAINT FK_GiftItems_User FOREIGN KEY (user_id) REFERENCES dbo.[user](id),
  CONSTRAINT FK_GiftItems_CatalogGifts FOREIGN KEY (catalog_item_id) REFERENCES dbo.CatalogGifts(catalog_item_id) ON DELETE SET NULL,
  CONSTRAINT CK_GiftItems_name_not_empty CHECK (LEN(TRIM(gift_name_snapshot)) > 0),
  CONSTRAINT CK_GiftItems_archived_consistency CHECK (
    (is_archived = 0 AND archived_at IS NULL) OR
    (is_archived = 1 AND archived_at IS NOT NULL)
  )
);

CREATE INDEX IX_GiftItems_user_archived_updated
  ON dbo.GiftItems(user_id, is_archived, updated_at DESC, gift_id DESC);

CREATE INDEX IX_GiftItems_user_catalog
  ON dbo.GiftItems(user_id, catalog_item_id) WHERE catalog_item_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 3. Táº O Báº¢NG Láº¦N TRAO Táº¶NG THEO NGÆ¯á»œI NHáº¬N (GiftDeliveries)
-- ----------------------------------------------------------------------------
CREATE TABLE dbo.GiftDeliveries (
  delivery_id uniqueidentifier NOT NULL CONSTRAINT DF_GiftDeliveries_delivery_id DEFAULT NEWID(),
  user_id varchar(36) NOT NULL,
  gift_id uniqueidentifier NOT NULL,
  relative_id uniqueidentifier NOT NULL,
  recipient_name_snapshot nvarchar(255) NOT NULL,
  status varchar(16) NOT NULL CONSTRAINT DF_GiftDeliveries_status DEFAULT 'IDEA',
  given_at date NULL,
  reaction varchar(16) NULL,
  reaction_note nvarchar(1000) NULL,
  legacy_import bit NOT NULL CONSTRAINT DF_GiftDeliveries_legacy_import DEFAULT 0,
  is_archived bit NOT NULL CONSTRAINT DF_GiftDeliveries_is_archived DEFAULT 0,
  archived_at datetime2(3) NULL,
  created_at datetime2(3) NOT NULL CONSTRAINT DF_GiftDeliveries_created_at DEFAULT SYSUTCDATETIME(),
  updated_at datetime2(3) NOT NULL CONSTRAINT DF_GiftDeliveries_updated_at DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_GiftDeliveries PRIMARY KEY (delivery_id),
  CONSTRAINT UQ_GiftDeliveries_User_Delivery UNIQUE (user_id, delivery_id),
  CONSTRAINT UQ_GiftDeliveries_User_Delivery_Relative UNIQUE (user_id, delivery_id, relative_id),
  CONSTRAINT FK_GiftDeliveries_GiftItems FOREIGN KEY (user_id, gift_id) REFERENCES dbo.GiftItems(user_id, gift_id),
  CONSTRAINT FK_GiftDeliveries_Relatives FOREIGN KEY (user_id, relative_id) REFERENCES dbo.Relatives(user_id, relative_id),
  CONSTRAINT CK_GiftDeliveries_status CHECK (status IN ('IDEA','PREPARING','ORDERED','GIFTED','CANCELLED')),
  CONSTRAINT CK_GiftDeliveries_recipient_name CHECK (LEN(TRIM(recipient_name_snapshot)) > 0),
  CONSTRAINT CK_GiftDeliveries_reaction CHECK (reaction IS NULL OR reaction IN ('LOVED','NEUTRAL','UNUSED')),
  CONSTRAINT CK_GiftDeliveries_archived_consistency CHECK (
    (is_archived = 0 AND archived_at IS NULL) OR
    (is_archived = 1 AND archived_at IS NOT NULL)
  ),
  CONSTRAINT CK_GiftDeliveries_gifted_invariant CHECK (
    (status = 'GIFTED' AND legacy_import = 0 AND given_at IS NOT NULL AND reaction IS NOT NULL)
    OR (status = 'GIFTED' AND legacy_import = 1)
    OR (status <> 'GIFTED' AND reaction IS NULL)
  )
);

CREATE INDEX IX_GiftDeliveries_user_relative_status
  ON dbo.GiftDeliveries(user_id, relative_id, is_archived, status, created_at DESC, delivery_id DESC)
  INCLUDE (gift_id, given_at, reaction);

CREATE INDEX IX_GiftDeliveries_user_gift_relative
  ON dbo.GiftDeliveries(user_id, gift_id, relative_id);

-- ----------------------------------------------------------------------------
-- 4. Táº O Báº¢NG LIÃŠN Káº¾T Láº¦N Táº¶NG & Sá»° KIá»†N (GiftDeliveryEvents)
-- ----------------------------------------------------------------------------
CREATE TABLE dbo.GiftDeliveryEvents (
  user_id varchar(36) NOT NULL,
  delivery_id uniqueidentifier NOT NULL,
  relative_id uniqueidentifier NOT NULL,
  event_id uniqueidentifier NOT NULL,
  created_at datetime2(3) NOT NULL CONSTRAINT DF_GiftDeliveryEvents_created_at DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_GiftDeliveryEvents PRIMARY KEY (user_id, delivery_id, event_id),
  CONSTRAINT UQ_GiftDeliveryEvents_composite UNIQUE (user_id, delivery_id, relative_id, event_id),
  CONSTRAINT FK_GiftDeliveryEvents_GiftDeliveries FOREIGN KEY (user_id, delivery_id, relative_id)
    REFERENCES dbo.GiftDeliveries(user_id, delivery_id, relative_id),
  CONSTRAINT FK_GiftDeliveryEvents_EventParticipants FOREIGN KEY (user_id, event_id, relative_id)
    REFERENCES dbo.EventParticipants(user_id, event_id, relative_id)
);

CREATE INDEX IX_GiftDeliveryEvents_user_event
  ON dbo.GiftDeliveryEvents(user_id, event_id, delivery_id);

CREATE INDEX IX_GiftDeliveryEvents_user_delivery
  ON dbo.GiftDeliveryEvents(user_id, delivery_id, event_id);

-- ----------------------------------------------------------------------------
-- 5. Táº O Báº¢NG NHáº®C NHá»ž & SOFT PROMPT (GiftFollowups)
-- ----------------------------------------------------------------------------
CREATE TABLE dbo.GiftFollowups (
  followup_id uniqueidentifier NOT NULL CONSTRAINT DF_GiftFollowups_followup_id DEFAULT NEWID(),
  user_id varchar(36) NOT NULL,
  delivery_id uniqueidentifier NOT NULL,
  event_id uniqueidentifier NOT NULL,
  occurrence_date date NOT NULL,
  snooze_until datetime2(3) NULL,
  resolved_at datetime2(3) NULL,
  created_at datetime2(3) NOT NULL CONSTRAINT DF_GiftFollowups_created_at DEFAULT SYSUTCDATETIME(),
  updated_at datetime2(3) NOT NULL CONSTRAINT DF_GiftFollowups_updated_at DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_GiftFollowups PRIMARY KEY (followup_id),
  CONSTRAINT UQ_GiftFollowups_prompt_key UNIQUE (user_id, delivery_id, event_id, occurrence_date),
  CONSTRAINT FK_GiftFollowups_GiftDeliveryEvents FOREIGN KEY (user_id, delivery_id, event_id)
    REFERENCES dbo.GiftDeliveryEvents(user_id, delivery_id, event_id) ON DELETE CASCADE
);

CREATE INDEX IX_GiftFollowups_user_due
  ON dbo.GiftFollowups(user_id, resolved_at, snooze_until, occurrence_date);

-- ----------------------------------------------------------------------------
-- 6. Gáº®N CHÃNH SÃCH Báº¢O Máº¬T RLS (dbo.TenantPolicy) & PHÃ‚N QUYá»€N CSDL
-- ----------------------------------------------------------------------------
EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.GiftItems,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.GiftItems AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.GiftItems AFTER UPDATE,
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.GiftDeliveries,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.GiftDeliveries AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.GiftDeliveries AFTER UPDATE,
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.GiftDeliveryEvents,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.GiftDeliveryEvents AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.GiftDeliveryEvents AFTER UPDATE,
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.GiftFollowups,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.GiftFollowups AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.GiftFollowups AFTER UPDATE;');

GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.GiftItems TO memoha_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.GiftDeliveries TO memoha_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.GiftDeliveryEvents TO memoha_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.GiftFollowups TO memoha_runtime;

DENY SELECT, INSERT, UPDATE, DELETE ON dbo.GiftItems TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.GiftDeliveries TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.GiftDeliveryEvents TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.GiftFollowups TO memoha_auth;

-- Chuyá»ƒn báº£ng UserGifts cÅ© sang cháº¿ Ä‘á»™ Read-only Snapshot cho memoha_runtime
REVOKE INSERT, UPDATE, DELETE ON dbo.UserGifts FROM memoha_runtime;
GRANT SELECT ON dbo.UserGifts TO memoha_runtime;
DENY INSERT, UPDATE, DELETE ON dbo.UserGifts TO memoha_runtime;

-- ----------------------------------------------------------------------------
-- 7. CHUYá»‚N Äá»”I Dá»® LIá»†U CÅ¨ (BACKFILL Tá»ª dbo.UserGifts SANG SHAPE Má»šI)
-- ----------------------------------------------------------------------------
-- Táº¡m thá»i ngáº¯t TenantPolicy trong phiÃªn migration Ä‘á»ƒ backfill toÃ n bá»™ tenants (chuáº©n V011)
EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy WITH (STATE = OFF);');

-- Kiá»ƒm tra tÃ­nh toÃ n váº¹n: náº¿u cÃ³ event_id khÃ´ng tá»“n táº¡i trong EventParticipants, abort ngay láº­p tá»©c
IF EXISTS (
  SELECT 1 FROM dbo.UserGifts ug
  WHERE ug.event_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM dbo.EventParticipants ep
      WHERE ep.user_id = ug.user_id AND ep.event_id = ug.event_id AND ep.relative_id = ug.relative_id
    )
)
BEGIN
  EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy WITH (STATE = ON);');
  THROW 51501, N'Migration V015 aborted: UserGifts contains event links without matching EventParticipants records.', 1;
END;

-- BÆ°á»›c 7.1: Náº¡p GiftItems (giá»¯ nguyÃªn gift_id cÅ© lÃ m PK)
INSERT INTO dbo.GiftItems (
  gift_id, user_id, catalog_item_id, gift_name_snapshot,
  direct_product_url, target_occasion, notes, category_snapshot,
  is_archived, archived_at, created_at, updated_at
)
SELECT
  ug.gift_id,
  ug.user_id,
  ug.catalog_item_id,
  ug.gift_name_snapshot,
  ug.direct_product_url,
  ug.target_occasion,
  NULL AS notes, -- Legacy reaction note belongs to the delivery, not the idea.
  NULL AS category_snapshot,
  0 AS is_archived,
  NULL AS archived_at,
  ug.created_at,
  ug.updated_at
FROM dbo.UserGifts ug
WHERE NOT EXISTS (
  SELECT 1 FROM dbo.GiftItems gi WHERE gi.user_id = ug.user_id AND gi.gift_id = ug.gift_id
);

-- BÆ°á»›c 7.2: Náº¡p GiftDeliveries (Ã¡nh xáº¡ 1:1 tá»« UserGifts, delivery_id = ug.gift_id)
INSERT INTO dbo.GiftDeliveries (
  delivery_id, user_id, gift_id, relative_id, recipient_name_snapshot,
  status, given_at, reaction, reaction_note,
  legacy_import, is_archived, archived_at, created_at, updated_at
)
SELECT
  ug.gift_id AS delivery_id,
  ug.user_id,
  ug.gift_id,
  ug.relative_id,
  r.full_name,
  CASE ug.gift_status
    WHEN 'IDEA' THEN 'IDEA'
    WHEN 'ORDERED' THEN 'ORDERED'
    WHEN 'READY' THEN 'PREPARING'
    WHEN 'GIVEN' THEN 'GIFTED'
    ELSE 'IDEA'
  END AS status,
  ug.given_at,
  NULL AS reaction,
  ug.reaction_note,
  1 AS legacy_import,
  0 AS is_archived,
  NULL AS archived_at,
  ug.created_at,
  ug.updated_at
FROM dbo.UserGifts ug
JOIN dbo.Relatives r ON r.user_id = ug.user_id AND r.relative_id = ug.relative_id
WHERE NOT EXISTS (
  SELECT 1 FROM dbo.GiftDeliveries gd WHERE gd.user_id = ug.user_id AND gd.delivery_id = ug.gift_id
);

-- BÆ°á»›c 7.3: Náº¡p GiftDeliveryEvents (chá»‰ cho cÃ¡c báº£n ghi cÃ³ event_id IS NOT NULL)
INSERT INTO dbo.GiftDeliveryEvents (
  user_id, delivery_id, relative_id, event_id, created_at
)
SELECT
  ug.user_id,
  ug.gift_id AS delivery_id,
  ug.relative_id,
  ug.event_id,
  ug.created_at
FROM dbo.UserGifts ug
WHERE ug.event_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM dbo.GiftDeliveryEvents gde
    WHERE gde.user_id = ug.user_id AND gde.delivery_id = ug.gift_id AND gde.event_id = ug.event_id
  );

-- BÆ°á»›c 7.4: Äá»‘i chiáº¿u sá»‘ lÆ°á»£ng báº£n ghi (Row Count Reconciliation)
DECLARE @cnt_user_gifts int, @cnt_gift_items int, @cnt_gift_deliveries int;
SELECT @cnt_user_gifts = COUNT(1) FROM dbo.UserGifts;
SELECT @cnt_gift_items = COUNT(1) FROM dbo.GiftItems;
SELECT @cnt_gift_deliveries = COUNT(1) FROM dbo.GiftDeliveries;

IF @cnt_user_gifts <> @cnt_gift_items OR @cnt_user_gifts <> @cnt_gift_deliveries
BEGIN
  EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy WITH (STATE = ON);');
  THROW 51502, N'Migration V015 row count mismatch between UserGifts and canonical tables. Rollback triggered.', 1;
END;

-- TÃ¡i kÃ­ch hoáº¡t TenantPolicy
EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy WITH (STATE = ON);');

-- ----------------------------------------------------------------------------
-- 8. THá»¦ Tá»¤C áº¨N HOáº¶C XÃ“A NGÆ¯á»œI THÃ‚N (dbo.DeleteRelative)
-- ----------------------------------------------------------------------------
EXEC(N'CREATE OR ALTER PROCEDURE dbo.DeleteRelative
  @user_id varchar(36),
  @relative_id uniqueidentifier
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @context_user varchar(36) = CONVERT(varchar(36), SESSION_CONTEXT(N''user_id''));
  IF @context_user IS NULL OR LOWER(@context_user) <> LOWER(@user_id)
    THROW 51010, ''Relative owner does not match session context'', 1;

  DECLARE @owns_transaction bit = 0;
  IF @@TRANCOUNT = 0 BEGIN BEGIN TRANSACTION; SET @owns_transaction = 1; END
  ELSE SAVE TRANSACTION DeleteRelativeSave;
  BEGIN TRY
    -- KhÃ³a parent trÆ°á»›c khi kiá»ƒm tra Ä‘á»ƒ serialize vá»›i thao tÃ¡c táº¡o delivery qua FK.
    IF NOT EXISTS (SELECT 1 FROM dbo.Relatives WITH (UPDLOCK, HOLDLOCK)
                   WHERE user_id = @user_id AND relative_id = @relative_id)
      THROW 51013, ''Relative not found'', 1;
    -- Äáº¿m cáº£ active/archived vÃ  má»i status; legacy cÃ²n giá»¯ trong thá»i gian cutover.
    IF EXISTS (SELECT 1 FROM dbo.GiftDeliveries WITH (UPDLOCK, HOLDLOCK)
               WHERE user_id = @user_id AND relative_id = @relative_id)
       OR EXISTS (SELECT 1 FROM dbo.UserGifts WITH (UPDLOCK, HOLDLOCK)
                  WHERE user_id = @user_id AND relative_id = @relative_id)
    BEGIN
      UPDATE dbo.Relatives
      SET is_hidden = 1, deleted_at = COALESCE(deleted_at, SYSUTCDATETIME()),
          updated_at = SYSUTCDATETIME()
      WHERE user_id = @user_id AND relative_id = @relative_id AND is_hidden = 0;
      IF @owns_transaction = 1 COMMIT TRANSACTION;
      SELECT CAST(''HIDDEN'' AS varchar(16)) AS status;
      RETURN;
    END;

    -- NhÃ¡nh nÃ y chá»‰ cháº¡y khi khÃ´ng cÃ³ GiftDeliveries/UserGifts nÃ o tham chiáº¿u.
    -- GiftItems Ä‘á»™c láº­p khÃ´ng bá»‹ xÃ³a khi xÃ³a Relative.
    DELETE dbo.InteractionNotes WHERE user_id=@user_id AND relative_id=@relative_id;
    DELETE dbo.EventParticipants WHERE user_id=@user_id AND relative_id=@relative_id;
    DELETE dbo.RelativeTags WHERE user_id=@user_id AND relative_id=@relative_id;
    DELETE dbo.Relatives WHERE user_id=@user_id AND relative_id=@relative_id;

    IF @owns_transaction = 1 COMMIT TRANSACTION;
    SELECT CAST(''DELETED'' AS varchar(16)) AS status;
  END TRY
  BEGIN CATCH
    IF @owns_transaction = 1 AND XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    ELSE IF @owns_transaction = 0 AND XACT_STATE() = 1 ROLLBACK TRANSACTION DeleteRelativeSave;
    THROW;
  END CATCH;
END');
GRANT EXECUTE ON dbo.DeleteRelative TO memoha_runtime;

-- ----------------------------------------------------------------------------
-- 9. THá»¦ Tá»¤C Tá»° XÃ“A TÃ€I KHOáº¢N (dbo.RequestAndDeleteAccount)
-- ----------------------------------------------------------------------------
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
    -- XÃ³a child-first cÃ¡c báº£ng Gift Lifecycle V015
    DELETE dbo.GiftFollowups WHERE user_id=@user_id;
    DELETE dbo.GiftDeliveryEvents WHERE user_id=@user_id;
    DELETE dbo.GiftDeliveries WHERE user_id=@user_id;
    DELETE dbo.GiftItems WHERE user_id=@user_id;

    -- XÃ³a legacy UserGifts
    DELETE dbo.UserGifts WHERE user_id=@user_id;

    -- XÃ³a tÆ°Æ¡ng tÃ¡c, sá»± kiá»‡n vÃ  nháº¯c lá»‹ch
    DELETE dbo.InteractionNotes WHERE user_id=@user_id;
    DELETE dbo.EventParticipants WHERE user_id=@user_id;
    DELETE dbo.EventCompletions WHERE user_id=@user_id;
    DELETE dbo.ReminderDeliveries WHERE user_id=@user_id;
    DELETE dbo.SchedulesEvents WHERE user_id=@user_id;
    DELETE dbo.UserEventTypes WHERE user_id=@user_id;
    DELETE dbo.UserEventTypeSeedState WHERE user_id=@user_id;
    DELETE dbo.UserReminderOffsets WHERE user_id=@user_id;

    -- XÃ³a ngÆ°á»i thÃ¢n vÃ  nhÃ³m
    DELETE dbo.RelativeTags WHERE user_id=@user_id;
    DELETE dbo.Relatives WHERE user_id=@user_id;
    DELETE dbo.RelationshipGroups WHERE user_id=@user_id;

    -- XÃ³a cáº¥u hÃ¬nh, consent vÃ  thÃ´ng tin tÃ i khoáº£n Better-Auth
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
GRANT EXECUTE ON dbo.RequestAndDeleteAccount TO memoha_runtime;

-- ----------------------------------------------------------------------------
-- 10. THá»¦ Tá»¤C ADMIN XÃ“A TÃ€I KHOáº¢N (dbo.AdminDeleteAccount)
-- ----------------------------------------------------------------------------
EXEC(N'CREATE OR ALTER PROCEDURE dbo.AdminDeleteAccount
  @admin_user_id varchar(36),
  @target_user_id varchar(36),
  @reason nvarchar(500) = NULL
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;

  -- 1. Self-protection check
  IF LOWER(@admin_user_id) = LOWER(@target_user_id)
    THROW 51020, N''KhÃ´ng thá»ƒ tá»± xÃ³a tÃ i khoáº£n cá»§a chÃ­nh mÃ¬nh.'', 1;

  BEGIN TRANSACTION;
  BEGIN TRY

  -- 2. Concurrency-Safe Last-Admin Guard
  DECLARE @target_role varchar(16);
  SELECT @target_role = app_role FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK) WHERE id = @target_user_id;

  IF @target_role = ''CATALOG_ADMIN''
  BEGIN
    DECLARE @active_admins int;
    SELECT @active_admins = COUNT(1)
    FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK)
    WHERE app_role = ''CATALOG_ADMIN'' AND account_status = ''ACTIVE'' AND id <> @target_user_id;

    IF @active_admins < 1
      THROW 51021, N''Há»‡ thá»‘ng pháº£i cÃ³ Ã­t nháº¥t má»™t Quáº£n trá»‹ viÃªn Ä‘ang hoáº¡t Ä‘á»™ng. KhÃ´ng thá»ƒ xÃ³a Quáº£n trá»‹ viÃªn cuá»‘i cÃ¹ng.'', 1;
  END;

  -- Pha 1: ÄÃ¡nh dáº¥u DELETION_PENDING vÃ  thu há»“i phiÃªn
  UPDATE dbo.[user]
  SET account_status = ''DELETION_PENDING'', updatedAt = SYSUTCDATETIME()
  WHERE id = @target_user_id;

  DELETE FROM dbo.[session] WHERE userId = @target_user_id;

  COMMIT TRANSACTION;
  END TRY
  BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
  END CATCH;

  -- Pha 2: Dá»n dáº¹p dá»¯ liá»‡u con (Child-first Purge)
  BEGIN TRY
    BEGIN TRANSACTION;

    -- XÃ³a cÃ¡c báº£ng liÃªn quan Ä‘áº¿n quÃ  táº·ng V015 vÃ  legacy
    DELETE FROM dbo.GiftFollowups WHERE user_id = @target_user_id;
    DELETE FROM dbo.GiftDeliveryEvents WHERE user_id = @target_user_id;
    DELETE FROM dbo.GiftDeliveries WHERE user_id = @target_user_id;
    DELETE FROM dbo.GiftItems WHERE user_id = @target_user_id;
    DELETE FROM dbo.UserGifts WHERE user_id = @target_user_id;

    -- XÃ³a tÆ°Æ¡ng tÃ¡c, sá»± kiá»‡n vÃ  nháº¯c lá»‹ch
    DELETE FROM dbo.InteractionNotes WHERE user_id = @target_user_id;
    DELETE FROM dbo.EventParticipants WHERE user_id = @target_user_id;
    DELETE FROM dbo.EventCompletions WHERE user_id = @target_user_id;
    DELETE FROM dbo.ReminderDeliveries WHERE user_id = @target_user_id;
    DELETE FROM dbo.SchedulesEvents WHERE user_id = @target_user_id;
    DELETE FROM dbo.UserEventTypes WHERE user_id = @target_user_id;
    DELETE FROM dbo.UserEventTypeSeedState WHERE user_id = @target_user_id;
    DELETE FROM dbo.UserReminderOffsets WHERE user_id = @target_user_id;

    -- XÃ³a ngÆ°á»i thÃ¢n vÃ  nhÃ³m
    DELETE FROM dbo.RelativeTags WHERE user_id = @target_user_id;
    DELETE FROM dbo.RelationshipGroups WHERE user_id = @target_user_id;
    DELETE FROM dbo.Relatives WHERE user_id = @target_user_id;

    -- XÃ³a cáº¥u hÃ¬nh vÃ  sá»± Ä‘á»“ng thuáº­n
    DELETE FROM dbo.ConsentRecords WHERE user_id = @target_user_id;
    DELETE FROM dbo.UserSettings WHERE user_id = @target_user_id;

    -- Ghi nháº­t kÃ½ kiá»ƒm toÃ¡n trÆ°á»›c khi xÃ³a user cha
    IF OBJECT_ID(''dbo.AdminAuditLog'', ''U'') IS NOT NULL
      INSERT INTO dbo.AdminAuditLog (admin_id, target_id, action, reason)
      VALUES (@admin_user_id, @target_user_id, ''DELETE_ACCOUNT'', @reason);

    -- XÃ³a báº£n ghi Ä‘á»‹nh danh Better-Auth
    DELETE FROM dbo.account WHERE userId = @target_user_id;
    DELETE FROM dbo.verification WHERE value = @target_user_id;
    DELETE FROM dbo.[session] WHERE userId = @target_user_id;
    DELETE FROM dbo.[user] WHERE id = @target_user_id;

    COMMIT TRANSACTION;
    SELECT CAST(''DELETED'' AS varchar(16)) AS status;
  END TRY
  BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    SELECT CAST(''PENDING'' AS varchar(16)) AS status;
  END CATCH;
END');
GRANT EXECUTE ON dbo.AdminDeleteAccount TO memoha_auth;

-- ----------------------------------------------------------------------------
-- 11. THá»¦ Tá»¤C XÃ“A Sá»° KIá»†N CHILD-FIRST (dbo.DeleteEvent)
-- ----------------------------------------------------------------------------
EXEC(N'CREATE OR ALTER PROCEDURE dbo.DeleteEvent
  @user_id varchar(36),
  @event_id uniqueidentifier
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @context_user varchar(36) = CONVERT(varchar(36), SESSION_CONTEXT(N''user_id''));
  IF @context_user IS NULL OR LOWER(@context_user) <> LOWER(@user_id)
    THROW 51200, ''Event owner does not match session context'', 1;

  DECLARE @owns_transaction bit = 0;
  IF @@TRANCOUNT = 0 BEGIN BEGIN TRANSACTION; SET @owns_transaction = 1; END
  ELSE SAVE TRANSACTION DeleteEventSave;
  BEGIN TRY
    -- 1. XÃ³a followups gáº¯n vá»›i event nÃ y
    DELETE FROM dbo.GiftFollowups WHERE user_id = @user_id AND event_id = @event_id;

    -- 2. Gá»¡ liÃªn káº¿t sá»± kiá»‡n khá»i GiftDeliveryEvents (Báº¢O TOÃ€N GiftDeliveries vÃ  GiftItems)
    DELETE FROM dbo.GiftDeliveryEvents WHERE user_id = @user_id AND event_id = @event_id;

    -- 3. Cáº­p nháº­t legacy UserGifts náº¿u cÃ³ tham chiáº¿u
    UPDATE dbo.UserGifts SET event_id = NULL, updated_at = SYSUTCDATETIME()
    WHERE user_id = @user_id AND event_id = @event_id;

    -- 4. XÃ³a reminders, completions, participants vÃ  sá»± kiá»‡n
    DELETE FROM dbo.ReminderDeliveries WHERE user_id = @user_id AND event_id = @event_id;
    DELETE FROM dbo.EventCompletions WHERE user_id = @user_id AND event_id = @event_id;
    DELETE FROM dbo.EventParticipants WHERE user_id = @user_id AND event_id = @event_id;
    DELETE FROM dbo.SchedulesEvents WHERE user_id = @user_id AND event_id = @event_id;

    IF @owns_transaction = 1 COMMIT TRANSACTION;
  END TRY
  BEGIN CATCH
    IF @owns_transaction = 1 AND XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    ELSE IF @owns_transaction = 0 AND XACT_STATE() = 1 ROLLBACK TRANSACTION DeleteEventSave;
    THROW;
  END CATCH;
END');
GRANT EXECUTE ON dbo.DeleteEvent TO memoha_runtime;
-- Legacy rows remain read-only to runtime; participant edits must release their old FK through an owner-scoped procedure.
EXEC(N'CREATE OR ALTER PROCEDURE dbo.UnlinkLegacyEventGift
  @user_id varchar(36), @event_id uniqueidentifier, @relative_id uniqueidentifier
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  IF CONVERT(varchar(36),SESSION_CONTEXT(N''user_id'')) <> @user_id
    THROW 51510, N''Tenant context mismatch'', 1;
  UPDATE dbo.UserGifts SET event_id=NULL,updated_at=SYSUTCDATETIME()
  WHERE user_id=@user_id AND event_id=@event_id AND relative_id=@relative_id;
END');
GRANT EXECUTE ON dbo.UnlinkLegacyEventGift TO memoha_runtime;
