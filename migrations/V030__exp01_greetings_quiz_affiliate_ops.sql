-- ============================================================================
-- Migration: V030__exp01_greetings_quiz_affiliate_ops.sql
-- Description: Schema & Security Policy for EXP-01 (6 Sub-systems):
--   1. Greeting Studio (Relatives pronouns & closeness_score)
--   2. 14-7-1 Milestone Escalation (ReminderStageLogs)
--   3. 1-Minute Gift Finder Quiz & Zero-Price Wishlist Link (RelativeWishlistLinks)
--   4. Affiliate Revenue & CTR Analytics (CatalogGifts impression_count, save_count)
--   5. Dead-Link & Price Drift Watchdog (CatalogGifts link_health_status, prices, last_checked_at)
--   6. Seasonal Campaign Scheduler (CatalogSeasonalCampaigns)
-- Author: Solution Architect (SA)
-- ============================================================================
SET XACT_ABORT ON;

-- ----------------------------------------------------------------------------
-- 1. MỞ RỘNG BẢNG dbo.Relatives CHO GREETING STUDIO & 1-MINUTE QUIZ
-- ----------------------------------------------------------------------------
ALTER TABLE dbo.Relatives ADD
  closeness_score tinyint NOT NULL CONSTRAINT DF_Relatives_closeness_score DEFAULT 3,
  sender_pronoun nvarchar(32) NULL,
  receiver_pronoun nvarchar(32) NULL,
  preferences_summary nvarchar(1000) NULL,
  quiz_age_group varchar(24) NULL,
  quiz_lifestyle varchar(32) NULL,
  quiz_budget_range varchar(24) NULL,
  quiz_nearest_occasion varchar(32) NULL,
  quiz_completed_at datetime2(3) NULL;

EXEC(N'ALTER TABLE dbo.Relatives ADD
  CONSTRAINT CK_Relatives_closeness_score CHECK (closeness_score BETWEEN 1 AND 5),
  CONSTRAINT CK_Relatives_quiz_age_group CHECK (
    quiz_age_group IS NULL OR quiz_age_group IN (''UNDER_18'', ''AGE_18_25'', ''AGE_26_35'', ''AGE_36_50'', ''OVER_50'')
  ),
  CONSTRAINT CK_Relatives_quiz_lifestyle CHECK (
    quiz_lifestyle IS NULL OR quiz_lifestyle IN (
      ''TECH_MODERN'', ''WELLNESS_ORGANIC'', ''FASHION_BEAUTY'', ''HOME_DECOR'', ''BOOK_ART'', ''MINIMAL_PRACTICAL'', ''ACTIVE_SPORT''
    )
  ),
  CONSTRAINT CK_Relatives_quiz_budget_range CHECK (
    quiz_budget_range IS NULL OR quiz_budget_range IN (''UNDER_300K'', ''FROM_300K_TO_1M'', ''OVER_1M'', ''FLEXIBLE'')
  ),
  CONSTRAINT CK_Relatives_quiz_nearest_occasion CHECK (
    quiz_nearest_occasion IS NULL OR quiz_nearest_occasion IN (
      ''BIRTHDAY'', ''ANNIVERSARY'', ''WOMEN_DAY'', ''VALENTINE'', ''TET_HOLIDAY'', ''THANK_YOU'', ''SURPRISE''
    )
  );');

-- ----------------------------------------------------------------------------
-- 2. MỞ RỘNG BẢNG dbo.CatalogGifts CHO AFFILIATE ANALYTICS & WATCHDOG
-- ----------------------------------------------------------------------------
ALTER TABLE dbo.CatalogGifts ADD
  impression_count bigint NOT NULL CONSTRAINT DF_CatalogGifts_impression_count DEFAULT 0,
  save_count bigint NOT NULL CONSTRAINT DF_CatalogGifts_save_count DEFAULT 0,
  price_estimate_vnd bigint NULL,
  previous_price_vnd bigint NULL,
  price_range varchar(24) NULL,
  occasion_tag nvarchar(128) NULL,
  season_tag nvarchar(128) NULL,
  link_health_status varchar(24) NOT NULL CONSTRAINT DF_CatalogGifts_link_health_status DEFAULT 'OK',
  last_checked_at datetime2(3) NULL,
  check_note nvarchar(500) NULL;

EXEC(N'ALTER TABLE dbo.CatalogGifts ADD
  CONSTRAINT CK_CatalogGifts_impression_count CHECK (impression_count >= 0),
  CONSTRAINT CK_CatalogGifts_save_count CHECK (save_count >= 0),
  CONSTRAINT CK_CatalogGifts_price_estimate CHECK (price_estimate_vnd IS NULL OR price_estimate_vnd >= 0),
  CONSTRAINT CK_CatalogGifts_previous_price CHECK (previous_price_vnd IS NULL OR previous_price_vnd >= 0),
  CONSTRAINT CK_CatalogGifts_price_range CHECK (
    price_range IS NULL OR price_range IN (''UNDER_300K'', ''FROM_300K_TO_1M'', ''OVER_1M'')
  ),
  CONSTRAINT CK_CatalogGifts_link_health_status CHECK (
    link_health_status IN (''OK'', ''HEALTHY'', ''PRICE_DRIFT'', ''OUT_OF_STOCK'', ''LINK_BROKEN'')
  );');

EXEC(N'CREATE INDEX IX_CatalogGifts_active_health_created
  ON dbo.CatalogGifts(is_active, link_health_status, created_at DESC, catalog_item_id)
  INCLUDE (title, platform, price_estimate_vnd, price_range, occasion_tag, impression_count, click_count, save_count);');

-- Backfill save_count từ dữ liệu hiện có trong GiftItems và UserGifts
EXEC(N'UPDATE g
  SET g.save_count = ISNULL(src.cnt, 0)
  FROM dbo.CatalogGifts g
  LEFT JOIN (
    SELECT catalog_item_id, COUNT_BIG(*) AS cnt
    FROM (
      SELECT catalog_item_id FROM dbo.GiftItems WHERE catalog_item_id IS NOT NULL
      UNION ALL
      SELECT catalog_item_id FROM dbo.UserGifts WHERE catalog_item_id IS NOT NULL
    ) t
    GROUP BY catalog_item_id
  ) src ON src.catalog_item_id = g.catalog_item_id;');

-- ----------------------------------------------------------------------------
-- 3. BẢNG dbo.ReminderStageLogs (CHUỖI NHẮC MỐC 14-7-1 NGÀY - IDEMPOTENT LEDGER)
-- ----------------------------------------------------------------------------
CREATE TABLE dbo.ReminderStageLogs (
  stage_log_id uniqueidentifier NOT NULL CONSTRAINT DF_ReminderStageLogs_id DEFAULT NEWID(),
  user_id varchar(36) NOT NULL,
  relative_id uniqueidentifier NOT NULL,
  event_id uniqueidentifier NULL,
  occasion_key nvarchar(128) NOT NULL,
  cycle_year smallint NOT NULL,
  stage_code varchar(16) NOT NULL,
  delivery_state varchar(24) NOT NULL CONSTRAINT DF_ReminderStageLogs_state DEFAULT 'ACTIVE',
  payload_snapshot_json nvarchar(max) NULL,
  created_at datetime2(3) NOT NULL CONSTRAINT DF_ReminderStageLogs_created DEFAULT SYSUTCDATETIME(),
  updated_at datetime2(3) NOT NULL CONSTRAINT DF_ReminderStageLogs_updated DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_ReminderStageLogs PRIMARY KEY (stage_log_id),
  CONSTRAINT UQ_ReminderStageLogs_Cycle UNIQUE (user_id, relative_id, occasion_key, cycle_year, stage_code),
  CONSTRAINT FK_ReminderStageLogs_User FOREIGN KEY (user_id) REFERENCES dbo.[user](id),
  CONSTRAINT FK_ReminderStageLogs_Relatives FOREIGN KEY (user_id, relative_id) REFERENCES dbo.Relatives(user_id, relative_id) ON DELETE CASCADE,
  CONSTRAINT FK_ReminderStageLogs_Events FOREIGN KEY (event_id) REFERENCES dbo.SchedulesEvents(event_id) ON DELETE SET NULL,
  CONSTRAINT CK_ReminderStageLogs_year CHECK (cycle_year BETWEEN 2020 AND 2100),
  CONSTRAINT CK_ReminderStageLogs_stage CHECK (stage_code IN ('STAGE_14D', 'STAGE_7D', 'STAGE_1D')),
  CONSTRAINT CK_ReminderStageLogs_state CHECK (delivery_state IN ('ACTIVE', 'SKIPPED_GIFT_READY', 'DISMISSED', 'COMPLETED')),
  CONSTRAINT CK_ReminderStageLogs_payload CHECK (payload_snapshot_json IS NULL OR ISJSON(payload_snapshot_json) = 1)
);

CREATE INDEX IX_ReminderStageLogs_user_year_stage
  ON dbo.ReminderStageLogs(user_id, cycle_year, stage_code, delivery_state)
  INCLUDE (relative_id, event_id, occasion_key, updated_at);

-- ----------------------------------------------------------------------------
-- 4. BẢNG dbo.RelativeWishlistLinks (WISHLIST LINK ẨN GIÁ TIỀN)
-- ----------------------------------------------------------------------------
CREATE TABLE dbo.RelativeWishlistLinks (
  wishlist_id uniqueidentifier NOT NULL CONSTRAINT DF_RelativeWishlistLinks_id DEFAULT NEWID(),
  user_id varchar(36) NOT NULL,
  relative_id uniqueidentifier NOT NULL,
  share_token varchar(64) NOT NULL,
  sender_display_name nvarchar(120) NOT NULL,
  recipient_display_name nvarchar(120) NOT NULL,
  occasion_label nvarchar(120) NULL,
  candidate_item_ids_json nvarchar(max) NOT NULL,
  selected_item_ids_json nvarchar(max) NOT NULL CONSTRAINT DF_RelativeWishlistLinks_selected DEFAULT N'[]',
  guest_note nvarchar(500) NULL,
  status varchar(16) NOT NULL CONSTRAINT DF_RelativeWishlistLinks_status DEFAULT 'ACTIVE',
  expires_at datetime2(3) NOT NULL,
  responded_at datetime2(3) NULL,
  created_at datetime2(3) NOT NULL CONSTRAINT DF_RelativeWishlistLinks_created DEFAULT SYSUTCDATETIME(),
  updated_at datetime2(3) NOT NULL CONSTRAINT DF_RelativeWishlistLinks_updated DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_RelativeWishlistLinks PRIMARY KEY (wishlist_id),
  CONSTRAINT UQ_RelativeWishlistLinks_token UNIQUE (share_token),
  CONSTRAINT FK_RelativeWishlistLinks_User FOREIGN KEY (user_id) REFERENCES dbo.[user](id),
  CONSTRAINT FK_RelativeWishlistLinks_Relatives FOREIGN KEY (user_id, relative_id) REFERENCES dbo.Relatives(user_id, relative_id) ON DELETE CASCADE,
  CONSTRAINT CK_RelativeWishlistLinks_token CHECK (
    LEN(LTRIM(RTRIM(share_token))) BETWEEN 24 AND 64
    AND share_token NOT LIKE '%[^a-zA-Z0-9_-]%'
  ),
  CONSTRAINT CK_RelativeWishlistLinks_candidates CHECK (
    ISJSON(candidate_item_ids_json) = 1 AND LEFT(LTRIM(candidate_item_ids_json), 1) = N'['
  ),
  CONSTRAINT CK_RelativeWishlistLinks_selected CHECK (
    ISJSON(selected_item_ids_json) = 1 AND LEFT(LTRIM(selected_item_ids_json), 1) = N'['
  ),
  CONSTRAINT CK_RelativeWishlistLinks_status CHECK (status IN ('ACTIVE', 'SUBMITTED', 'REVOKED', 'EXPIRED')),
  CONSTRAINT CK_RelativeWishlistLinks_note CHECK (guest_note IS NULL OR LEN(guest_note) <= 500)
);

CREATE INDEX IX_RelativeWishlistLinks_user_relative
  ON dbo.RelativeWishlistLinks(user_id, relative_id, created_at DESC)
  INCLUDE (share_token, status, expires_at, responded_at);

-- Bảng ánh xạ mỏng không áp RLS để tra cứu O(1) theo share_token công khai
CREATE TABLE dbo.WishlistTokenOwners (
  share_token varchar(64) NOT NULL PRIMARY KEY,
  user_id varchar(36) NOT NULL
);

EXEC(N'CREATE OR ALTER TRIGGER dbo.trg_SyncWishlistTokenOwners
ON dbo.RelativeWishlistLinks
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
  SET NOCOUNT ON;
  IF EXISTS (SELECT 1 FROM deleted)
  BEGIN
    DELETE o
    FROM dbo.WishlistTokenOwners o
    JOIN deleted d ON d.share_token = o.share_token;
  END;

  IF EXISTS (SELECT 1 FROM inserted)
  BEGIN
    INSERT INTO dbo.WishlistTokenOwners(share_token, user_id)
    SELECT i.share_token, i.user_id
    FROM inserted i
    WHERE NOT EXISTS (
      SELECT 1 FROM dbo.WishlistTokenOwners o WHERE o.share_token = i.share_token
    );
  END;
END');

DENY SELECT, INSERT, UPDATE, DELETE ON dbo.WishlistTokenOwners TO memoha_runtime, memoha_catalog, memoha_worker;

-- ----------------------------------------------------------------------------
-- 5. BẢNG dbo.CatalogSeasonalCampaigns (CHIẾN DỊCH MÙA LỄ TỰ ĐỘNG <= 30 NGÀY)
-- ----------------------------------------------------------------------------
CREATE TABLE dbo.CatalogSeasonalCampaigns (
  campaign_id uniqueidentifier NOT NULL CONSTRAINT DF_CatalogSeasonalCampaigns_id DEFAULT NEWID(),
  title nvarchar(255) NOT NULL,
  occasion_code varchar(32) NOT NULL,
  target_date date NULL,
  target_month tinyint NOT NULL,
  target_day tinyint NOT NULL,
  lead_days smallint NOT NULL CONSTRAINT DF_CatalogSeasonalCampaigns_lead_days DEFAULT 30,
  boost_score int NOT NULL CONSTRAINT DF_CatalogSeasonalCampaigns_boost_score DEFAULT 50,
  boost_weight decimal(4,2) NOT NULL CONSTRAINT DF_CatalogSeasonalCampaigns_boost_weight DEFAULT 1.50,
  gift_ids_json nvarchar(max) NOT NULL CONSTRAINT DF_CatalogSeasonalCampaigns_gifts DEFAULT N'[]',
  target_groups_json nvarchar(max) NOT NULL CONSTRAINT DF_CatalogSeasonalCampaigns_groups DEFAULT N'[]',
  is_active bit NOT NULL CONSTRAINT DF_CatalogSeasonalCampaigns_active DEFAULT 1,
  created_by varchar(36) NULL,
  created_at datetime2(3) NOT NULL CONSTRAINT DF_CatalogSeasonalCampaigns_created DEFAULT SYSUTCDATETIME(),
  updated_at datetime2(3) NOT NULL CONSTRAINT DF_CatalogSeasonalCampaigns_updated DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_CatalogSeasonalCampaigns PRIMARY KEY (campaign_id),
  CONSTRAINT CK_CatalogSeasonalCampaigns_title CHECK (LEN(LTRIM(RTRIM(title))) BETWEEN 2 AND 255),
  CONSTRAINT CK_CatalogSeasonalCampaigns_occasion CHECK (LEN(LTRIM(RTRIM(occasion_code))) BETWEEN 2 AND 32),
  CONSTRAINT CK_CatalogSeasonalCampaigns_month CHECK (target_month BETWEEN 1 AND 12),
  CONSTRAINT CK_CatalogSeasonalCampaigns_day CHECK (target_day BETWEEN 1 AND 31),
  CONSTRAINT CK_CatalogSeasonalCampaigns_lead_days CHECK (lead_days BETWEEN 1 AND 90),
  CONSTRAINT CK_CatalogSeasonalCampaigns_boost_score CHECK (boost_score BETWEEN 1 AND 500),
  CONSTRAINT CK_CatalogSeasonalCampaigns_boost_weight CHECK (boost_weight BETWEEN 1.00 AND 5.00),
  CONSTRAINT CK_CatalogSeasonalCampaigns_gifts CHECK (
    ISJSON(gift_ids_json) = 1 AND LEFT(LTRIM(gift_ids_json), 1) = N'['
  ),
  CONSTRAINT CK_CatalogSeasonalCampaigns_groups CHECK (
    ISJSON(target_groups_json) = 1 AND LEFT(LTRIM(target_groups_json), 1) = N'['
  )
);

CREATE INDEX IX_CatalogSeasonalCampaigns_active_schedule
  ON dbo.CatalogSeasonalCampaigns(is_active, target_month, target_day, campaign_id)
  INCLUDE (title, occasion_code, target_date, lead_days, boost_score, boost_weight);

-- ----------------------------------------------------------------------------
-- 6. ROW-LEVEL SECURITY (RLS) & PHÂN QUYỀN DATABASE ROLES
-- ----------------------------------------------------------------------------
EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.ReminderStageLogs,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.ReminderStageLogs AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.ReminderStageLogs AFTER UPDATE,
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.RelativeWishlistLinks,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.RelativeWishlistLinks AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.RelativeWishlistLinks AFTER UPDATE;');

-- Grants cho bảng CRM mới
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.ReminderStageLogs TO memoha_runtime;
GRANT SELECT, INSERT, UPDATE ON dbo.ReminderStageLogs TO memoha_worker;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.ReminderStageLogs TO memoha_auth, memoha_catalog;

GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.RelativeWishlistLinks TO memoha_runtime;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.RelativeWishlistLinks TO memoha_auth, memoha_catalog, memoha_worker;

-- Grants cho bảng CatalogSeasonalCampaigns (Catalog ghi, Runtime chỉ đọc để tính điểm gợi ý Top 3)
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.CatalogSeasonalCampaigns TO memoha_catalog;
GRANT SELECT ON dbo.CatalogSeasonalCampaigns TO memoha_runtime;
DENY INSERT, UPDATE, DELETE ON dbo.CatalogSeasonalCampaigns TO memoha_runtime;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.CatalogSeasonalCampaigns TO memoha_auth, memoha_worker;

-- ----------------------------------------------------------------------------
-- 7. TRIGGER ĐỒNG BỘ save_count & CatalogGiftUsage KHI LƯU QUÀ TỪ CATALOG
-- ----------------------------------------------------------------------------
EXEC(N'CREATE OR ALTER TRIGGER dbo.tr_GiftItems_CatalogGiftUsage ON dbo.GiftItems AFTER INSERT, UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  ;WITH delta AS (
    SELECT catalog_item_id, SUM(change_count) AS change_count FROM (
      SELECT catalog_item_id, -COUNT_BIG(*) AS change_count FROM deleted WHERE catalog_item_id IS NOT NULL GROUP BY catalog_item_id
      UNION ALL
      SELECT catalog_item_id, COUNT_BIG(*) AS change_count FROM inserted WHERE catalog_item_id IS NOT NULL GROUP BY catalog_item_id
    ) changes GROUP BY catalog_item_id
  )
  MERGE dbo.CatalogGiftUsage WITH (HOLDLOCK) AS target
  USING (SELECT catalog_item_id, change_count FROM delta WHERE change_count <> 0) AS source
  ON target.catalog_item_id = source.catalog_item_id
  WHEN MATCHED AND target.usage_count + source.change_count > 0 THEN
    UPDATE SET usage_count = target.usage_count + source.change_count
  WHEN MATCHED THEN DELETE
  WHEN NOT MATCHED AND source.change_count > 0 THEN
    INSERT (catalog_item_id, usage_count) VALUES (source.catalog_item_id, source.change_count);

  ;WITH net_inserts AS (
    SELECT i.catalog_item_id, COUNT_BIG(*) AS added_count
    FROM inserted i
    LEFT JOIN deleted d ON d.gift_id = i.gift_id
    WHERE i.catalog_item_id IS NOT NULL
      AND (d.gift_id IS NULL OR d.catalog_item_id IS NULL OR d.catalog_item_id <> i.catalog_item_id)
    GROUP BY i.catalog_item_id
  )
  UPDATE g
  SET g.save_count = g.save_count + n.added_count,
      g.updated_at = SYSUTCDATETIME()
  FROM dbo.CatalogGifts g
  JOIN net_inserts n ON n.catalog_item_id = g.catalog_item_id;
END;');

EXEC(N'CREATE OR ALTER TRIGGER dbo.tr_UserGifts_CatalogGiftUsage ON dbo.UserGifts AFTER INSERT, UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  ;WITH delta AS (
    SELECT catalog_item_id, SUM(change_count) AS change_count FROM (
      SELECT catalog_item_id, -COUNT_BIG(*) AS change_count FROM deleted WHERE catalog_item_id IS NOT NULL GROUP BY catalog_item_id
      UNION ALL
      SELECT catalog_item_id, COUNT_BIG(*) AS change_count FROM inserted WHERE catalog_item_id IS NOT NULL GROUP BY catalog_item_id
    ) changes GROUP BY catalog_item_id
  )
  MERGE dbo.CatalogGiftUsage WITH (HOLDLOCK) AS target
  USING (SELECT catalog_item_id, change_count FROM delta WHERE change_count <> 0) AS source
  ON target.catalog_item_id = source.catalog_item_id
  WHEN MATCHED AND target.usage_count + source.change_count > 0 THEN
    UPDATE SET usage_count = target.usage_count + source.change_count
  WHEN MATCHED THEN DELETE
  WHEN NOT MATCHED AND source.change_count > 0 THEN
    INSERT (catalog_item_id, usage_count) VALUES (source.catalog_item_id, source.change_count);

  ;WITH net_inserts AS (
    SELECT i.catalog_item_id, COUNT_BIG(*) AS added_count
    FROM inserted i
    LEFT JOIN deleted d ON d.gift_id = i.gift_id
    WHERE i.catalog_item_id IS NOT NULL
      AND (d.gift_id IS NULL OR d.catalog_item_id IS NULL OR d.catalog_item_id <> i.catalog_item_id)
    GROUP BY i.catalog_item_id
  )
  UPDATE g
  SET g.save_count = g.save_count + n.added_count,
      g.updated_at = SYSUTCDATETIME()
  FROM dbo.CatalogGifts g
  JOIN net_inserts n ON n.catalog_item_id = g.catalog_item_id;
END;');

-- ----------------------------------------------------------------------------
-- 8. STORED PROCEDURES CHO IMPRESSIONS, PUBLIC WISHLIST & WATCHDOG
-- ----------------------------------------------------------------------------
EXEC(N'CREATE OR ALTER PROCEDURE dbo.usp_RecordCatalogImpressions
  @catalog_item_ids_json nvarchar(max)
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  IF @catalog_item_ids_json IS NULL OR ISJSON(@catalog_item_ids_json) <> 1
    THROW 51070, N''Invalid catalog_item_ids_json payload.'', 1;

  ;WITH unique_ids AS (
    SELECT DISTINCT TRY_CONVERT(uniqueidentifier, [value]) AS catalog_item_id
    FROM OPENJSON(@catalog_item_ids_json)
    WHERE TRY_CONVERT(uniqueidentifier, [value]) IS NOT NULL
  )
  UPDATE g
  SET g.impression_count = g.impression_count + 1
  FROM dbo.CatalogGifts g
  JOIN unique_ids u ON u.catalog_item_id = g.catalog_item_id
  WHERE g.is_active = 1;

  SELECT @@ROWCOUNT AS updated_count;
END');

GRANT EXECUTE ON dbo.usp_RecordCatalogImpressions TO memoha_runtime, memoha_catalog;

-- Đọc Wishlist công khai theo share_token (Ẩn 100% giá tiền & link affiliate)
EXEC(N'CREATE OR ALTER PROCEDURE dbo.GetPublicWishlistByToken
  @share_token varchar(64)
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @clean_token varchar(64) = LTRIM(RTRIM(ISNULL(@share_token, '''')));
  IF LEN(@clean_token) < 24
    THROW 51071, N''Wishlist token is invalid.'', 1;

  DECLARE @prev_user_id nvarchar(4000) = TRY_CONVERT(nvarchar(4000), SESSION_CONTEXT(N''user_id''));
  DECLARE @owner_user_id varchar(36) = NULL;

  -- Tra cứu O(1) qua bảng ánh xạ mỏng không gắn RLS
  SELECT TOP (1) @owner_user_id = user_id
  FROM dbo.WishlistTokenOwners
  WHERE share_token = @clean_token;

  IF @owner_user_id IS NULL
  BEGIN
    EXEC sys.sp_set_session_context @key = N''user_id'', @value = @prev_user_id;
    RETURN;
  END;

  BEGIN TRY
    EXEC sys.sp_set_session_context @key = N''user_id'', @value = @owner_user_id;

    -- Result set 1: Thông tin thẻ thiệp Wishlist (không lộ user_id hay note nội bộ)
    SELECT
      w.wishlist_id,
      w.share_token,
      w.sender_display_name,
      w.recipient_display_name,
      w.occasion_label,
      w.status,
      w.expires_at,
      w.responded_at,
      w.selected_item_ids_json,
      w.guest_note,
      CAST(CASE WHEN w.status = ''REVOKED'' OR w.expires_at <= SYSUTCDATETIME() THEN 1 ELSE 0 END AS bit) AS is_expired
    FROM dbo.RelativeWishlistLinks w
    WHERE w.share_token = @clean_token;

    -- Result set 2: Danh sách quà ứng viên (CHỈ trả id, title, description, image_url — TUYỆT ĐỐI KHÔNG TRẢ GIÁ / AFFILIATE URL)
    DECLARE @candidates_json nvarchar(max);
    SELECT @candidates_json = w.candidate_item_ids_json
    FROM dbo.RelativeWishlistLinks w
    WHERE w.share_token = @clean_token;

    SELECT
      g.catalog_item_id,
      g.title,
      g.description,
      g.image_url,
      CAST(j.[key] AS int) AS sort_order
    FROM OPENJSON(@candidates_json) j
    JOIN dbo.CatalogGifts g ON g.catalog_item_id = TRY_CONVERT(uniqueidentifier, j.[value])
    WHERE g.is_active = 1
      AND g.link_health_status NOT IN (''OUT_OF_STOCK'', ''LINK_BROKEN'')
    ORDER BY CAST(j.[key] AS int) ASC;

    EXEC sys.sp_set_session_context @key = N''user_id'', @value = @prev_user_id;
  END TRY
  BEGIN CATCH
    EXEC sys.sp_set_session_context @key = N''user_id'', @value = @prev_user_id;
    THROW;
  END CATCH;
END');

GRANT EXECUTE ON dbo.GetPublicWishlistByToken TO memoha_runtime;

EXEC(N'CREATE OR ALTER PROCEDURE dbo.SubmitPublicWishlistSelection
  @share_token varchar(64),
  @selected_item_ids_json nvarchar(max),
  @guest_note nvarchar(500) = NULL
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @clean_token varchar(64) = LTRIM(RTRIM(ISNULL(@share_token, '''')));
  IF LEN(@clean_token) < 24
    THROW 51071, N''Wishlist token is invalid.'', 1;
  IF @selected_item_ids_json IS NULL OR ISJSON(@selected_item_ids_json) <> 1 OR LEFT(LTRIM(@selected_item_ids_json), 1) <> N''[''
    THROW 51072, N''Selected items must be a JSON array.'', 1;

  DECLARE @prev_user_id nvarchar(4000) = TRY_CONVERT(nvarchar(4000), SESSION_CONTEXT(N''user_id''));
  DECLARE @owner_user_id varchar(36) = NULL;

  -- Tra cứu O(1) qua bảng ánh xạ mỏng không gắn RLS
  SELECT TOP (1) @owner_user_id = user_id
  FROM dbo.WishlistTokenOwners
  WHERE share_token = @clean_token;

  IF @owner_user_id IS NULL
  BEGIN
    EXEC sys.sp_set_session_context @key = N''user_id'', @value = @prev_user_id;
    THROW 51073, N''Wishlist link not found.'', 1;
  END;

  DECLARE @owns_tx bit = 0;
  IF @@TRANCOUNT = 0 BEGIN BEGIN TRANSACTION; SET @owns_tx = 1; END
  ELSE SAVE TRANSACTION SubmitWishlistSave;

  BEGIN TRY
    EXEC sys.sp_set_session_context @key = N''user_id'', @value = @owner_user_id;

    DECLARE @wishlist_id uniqueidentifier,
            @relative_id uniqueidentifier,
            @recipient_name nvarchar(255),
            @occasion_label nvarchar(120),
            @candidates_json nvarchar(max),
            @status varchar(16),
            @expires_at datetime2(3);

    SELECT
      @wishlist_id = w.wishlist_id,
      @relative_id = w.relative_id,
      @recipient_name = r.full_name,
      @occasion_label = w.occasion_label,
      @candidates_json = w.candidate_item_ids_json,
      @status = w.status,
      @expires_at = w.expires_at
    FROM dbo.RelativeWishlistLinks w WITH (UPDLOCK, HOLDLOCK)
    JOIN dbo.Relatives r ON r.user_id = w.user_id AND r.relative_id = w.relative_id
    WHERE w.share_token = @clean_token;

    IF @wishlist_id IS NULL
      THROW 51073, N''Wishlist link not found.'', 1;
    IF @status = ''REVOKED'' OR @expires_at <= SYSUTCDATETIME()
      THROW 51074, N''Wishlist link has expired.'', 1;

    DECLARE @selected TABLE (catalog_item_id uniqueidentifier PRIMARY KEY);
    INSERT INTO @selected(catalog_item_id)
    SELECT DISTINCT TRY_CONVERT(uniqueidentifier, s.[value])
    FROM OPENJSON(@selected_item_ids_json) s
    JOIN OPENJSON(@candidates_json) c ON TRY_CONVERT(uniqueidentifier, c.[value]) = TRY_CONVERT(uniqueidentifier, s.[value])
    WHERE TRY_CONVERT(uniqueidentifier, s.[value]) IS NOT NULL;

    DECLARE @sel_count int = (SELECT COUNT(*) FROM @selected);
    IF @sel_count NOT BETWEEN 1 AND 5
      THROW 51075, N''Please select between 1 and 5 valid gifts from the wishlist.'', 1;

    -- Chuẩn hóa thành mảng chuỗi JSON phẳng từ danh sách đã qua lọc giao tập
    DECLARE @clean_selected_json nvarchar(max);
    SET @clean_selected_json = N''['' + ISNULL((
      SELECT STRING_AGG(N''"'' + LOWER(CONVERT(nvarchar(36), catalog_item_id)) + N''"'', N'','')
      FROM @selected
    ), N'''') + N'']'';

    UPDATE dbo.RelativeWishlistLinks
    SET selected_item_ids_json = @clean_selected_json,
        guest_note = NULLIF(LTRIM(RTRIM(@guest_note)), N''''),
        status = ''SUBMITTED'',
        responded_at = SYSUTCDATETIME(),
        updated_at = SYSUTCDATETIME()
    WHERE wishlist_id = @wishlist_id;

    -- Xóa các ý tưởng cũ được tạo tự động từ chính Wishlist này (nếu người thân gửi lại lần 2 - EC-3.2)
    DELETE d
    FROM dbo.GiftDeliveries d
    JOIN dbo.GiftItems i ON i.user_id = d.user_id AND i.gift_id = d.gift_id
    WHERE d.user_id = @owner_user_id
      AND d.relative_id = @relative_id
      AND d.status = ''IDEA''
      AND i.notes LIKE N''%[WISHLIST_SELECTED]%'';

    DELETE i
    FROM dbo.GiftItems i
    WHERE i.user_id = @owner_user_id
      AND i.notes LIKE N''%[WISHLIST_SELECTED]%''
      AND NOT EXISTS (SELECT 1 FROM dbo.GiftDeliveries d WHERE d.user_id = i.user_id AND d.gift_id = i.gift_id);

    -- Đồng bộ từng món quà được người thân chọn vào GiftItems + GiftDeliveries (trạng thái IDEA)
    DECLARE @item_id uniqueidentifier,
            @gift_title nvarchar(255),
            @gift_url nvarchar(2048),
            @gift_img nvarchar(2048),
            @new_gift_id uniqueidentifier,
            @note_text nvarchar(1000);

    SET @note_text = N''[WISHLIST_SELECTED] Người thân đã chọn qua Wishlist'' +
      CASE WHEN NULLIF(LTRIM(RTRIM(@guest_note)), N'''') IS NOT NULL
           THEN N'': '' + LTRIM(RTRIM(@guest_note))
           ELSE N'''' END;

    DECLARE sel_cur CURSOR LOCAL FAST_FORWARD FOR
      SELECT s.catalog_item_id, g.title, g.affiliate_url, g.image_url
      FROM @selected s
      JOIN dbo.CatalogGifts g ON g.catalog_item_id = s.catalog_item_id;
    OPEN sel_cur;
    FETCH NEXT FROM sel_cur INTO @item_id, @gift_title, @gift_url, @gift_img;
    WHILE @@FETCH_STATUS = 0
    BEGIN
      SET @new_gift_id = NEWID();
      INSERT INTO dbo.GiftItems (
        gift_id, user_id, catalog_item_id, gift_name_snapshot, direct_product_url,
        target_occasion, notes, image_url
      )
      VALUES (
        @new_gift_id, @owner_user_id, @item_id, @gift_title, @gift_url,
        @occasion_label, LEFT(@note_text, 1000), @gift_img
      );

      INSERT INTO dbo.GiftDeliveries (
        delivery_id, user_id, gift_id, relative_id, recipient_name_snapshot, status
      )
      VALUES (
        NEWID(), @owner_user_id, @new_gift_id, @relative_id, @recipient_name, ''IDEA''
      );

      FETCH NEXT FROM sel_cur INTO @item_id, @gift_title, @gift_url, @gift_img;
    END;
    CLOSE sel_cur;
    DEALLOCATE sel_cur;

    IF @owns_tx = 1 COMMIT TRANSACTION;
    EXEC sys.sp_set_session_context @key = N''user_id'', @value = @prev_user_id;

    SELECT
      @wishlist_id AS wishlist_id,
      @sel_count AS selected_count,
      SYSUTCDATETIME() AS responded_at;
  END TRY
  BEGIN CATCH
    IF @owns_tx = 1 AND XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    ELSE IF @owns_tx = 0 AND XACT_STATE() = 1 ROLLBACK TRANSACTION SubmitWishlistSave;
    EXEC sys.sp_set_session_context @key = N''user_id'', @value = @prev_user_id;
    THROW;
  END CATCH;
END');

GRANT EXECUTE ON dbo.SubmitPublicWishlistSelection TO memoha_runtime;

-- Stored Procedures cho Watchdog (Worker & Catalog Admin dùng chung)
EXEC(N'CREATE OR ALTER PROCEDURE dbo.usp_WatchdogGetCandidates
  @limit int = 100
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @bounded int = CASE WHEN @limit < 1 THEN 1 WHEN @limit > 500 THEN 500 ELSE @limit END;
  SELECT TOP (@bounded)
    catalog_item_id,
    title,
    platform,
    affiliate_url,
    original_url,
    price_estimate_vnd,
    previous_price_vnd,
    price_range,
    link_health_status,
    last_checked_at
  FROM dbo.CatalogGifts
  WHERE is_active = 1
  ORDER BY
    CASE WHEN last_checked_at IS NULL THEN 0 ELSE 1 END ASC,
    last_checked_at ASC,
    catalog_item_id ASC;
END');

EXEC(N'CREATE OR ALTER PROCEDURE dbo.usp_WatchdogApplyResult
  @catalog_item_id uniqueidentifier,
  @link_health_status varchar(24),
  @detected_price_vnd bigint = NULL,
  @check_note nvarchar(500) = NULL,
  @auto_hide_broken bit = 0
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  IF @link_health_status NOT IN (''OK'', ''HEALTHY'', ''PRICE_DRIFT'', ''OUT_OF_STOCK'', ''LINK_BROKEN'')
    THROW 51076, N''Invalid link_health_status.'', 1;

  DECLARE @old_price bigint, @new_price bigint, @new_range varchar(24);
  SELECT @old_price = price_estimate_vnd
  FROM dbo.CatalogGifts WITH (UPDLOCK, HOLDLOCK)
  WHERE catalog_item_id = @catalog_item_id;

  SET @new_price = COALESCE(@detected_price_vnd, @old_price);
  SET @new_range = CASE
    WHEN @new_price IS NULL THEN NULL
    WHEN @new_price < 300000 THEN ''UNDER_300K''
    WHEN @new_price <= 1000000 THEN ''FROM_300K_TO_1M''
    ELSE ''OVER_1M''
  END;

  UPDATE dbo.CatalogGifts
  SET previous_price_vnd = CASE
        WHEN @detected_price_vnd IS NOT NULL AND @old_price IS NOT NULL AND @detected_price_vnd <> @old_price
        THEN @old_price
        ELSE previous_price_vnd
      END,
      price_estimate_vnd = @new_price,
      price_range = COALESCE(@new_range, price_range),
      link_health_status = @link_health_status,
      last_checked_at = SYSUTCDATETIME(),
      check_note = @check_note,
      is_active = CASE
        WHEN @auto_hide_broken = 1 AND @link_health_status IN (''OUT_OF_STOCK'', ''LINK_BROKEN'') THEN 0
        ELSE is_active
      END,
      updated_at = SYSUTCDATETIME()
  WHERE catalog_item_id = @catalog_item_id;
END');

GRANT EXECUTE ON dbo.usp_WatchdogGetCandidates TO memoha_catalog, memoha_worker;
GRANT EXECUTE ON dbo.usp_WatchdogApplyResult TO memoha_catalog, memoha_worker;

-- ----------------------------------------------------------------------------
-- 9. CẬP NHẬT dbo.DeleteRelative & dbo.PurgeUserAccount ĐỂ DỌN SẠCH BẢNG MỚI
-- ----------------------------------------------------------------------------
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
    DELETE dbo.RelativeWishlistLinks WHERE user_id=@user_id AND relative_id=@relative_id;
    DELETE dbo.ReminderStageLogs WHERE user_id=@user_id AND relative_id=@relative_id;
    DELETE dbo.InteractionParticipants WHERE user_id=@user_id AND relative_id=@relative_id;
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
