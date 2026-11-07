SET XACT_ABORT ON;
BEGIN TRANSACTION;

CREATE TABLE dbo.CatalogAffiliateSettings (
  setting_id uniqueidentifier NOT NULL CONSTRAINT PK_CatalogAffiliateSettings PRIMARY KEY DEFAULT NEWID(),
  provider_code varchar(20) NOT NULL CONSTRAINT DF_CatalogAffiliateSettings_provider DEFAULT 'ACCESSTRADE',
  api_key varbinary(4096) NULL,
  publisher_id nvarchar(128) NULL,
  utm_source nvarchar(128) NULL,
  utm_medium nvarchar(128) NULL,
  utm_campaign nvarchar(128) NULL,
  campaign_mapping_json nvarchar(max) NOT NULL CONSTRAINT DF_CatalogAffiliateSettings_mapping DEFAULT N'{}',
  campaign_cache_json nvarchar(max) NOT NULL CONSTRAINT DF_CatalogAffiliateSettings_cache DEFAULT N'[]',
  is_active bit NOT NULL CONSTRAINT DF_CatalogAffiliateSettings_active DEFAULT 0,
  last_verified_at datetime2(3) NULL,
  updated_at datetime2(3) NOT NULL CONSTRAINT DF_CatalogAffiliateSettings_updated DEFAULT SYSUTCDATETIME(),
  CONSTRAINT UQ_CatalogAffiliateSettings_provider UNIQUE (provider_code),
  CONSTRAINT CK_CatalogAffiliateSettings_provider CHECK (provider_code = 'ACCESSTRADE'),
  CONSTRAINT CK_CatalogAffiliateSettings_mapping CHECK (ISJSON(campaign_mapping_json) = 1),
  CONSTRAINT CK_CatalogAffiliateSettings_cache CHECK (ISJSON(campaign_cache_json) = 1),
  CONSTRAINT CK_CatalogAffiliateSettings_active_key CHECK (is_active = 0 OR api_key IS NOT NULL)
);

CREATE TABLE dbo.CatalogGiftDrafts (
  draft_id uniqueidentifier NOT NULL CONSTRAINT PK_CatalogGiftDrafts PRIMARY KEY DEFAULT NEWID(),
  title nvarchar(255) NOT NULL,
  description nvarchar(1000) NULL,
  image_url nvarchar(2048) NULL,
  platform nvarchar(32) NOT NULL,
  provider nvarchar(255) NULL,
  affiliate_url nvarchar(2048) NULL,
  original_url nvarchar(2048) NULL,
  tags_json nvarchar(max) NOT NULL CONSTRAINT DF_CatalogGiftDrafts_tags DEFAULT N'[]',
  groups_json nvarchar(max) NOT NULL CONSTRAINT DF_CatalogGiftDrafts_groups DEFAULT N'[]',
  occasion_tag nvarchar(128) NULL,
  season_tag nvarchar(128) NULL,
  source_type varchar(16) NOT NULL,
  status varchar(16) NOT NULL CONSTRAINT DF_CatalogGiftDrafts_status DEFAULT 'DRAFT',
  approved_catalog_item_id uniqueidentifier NULL,
  created_at datetime2(3) NOT NULL CONSTRAINT DF_CatalogGiftDrafts_created DEFAULT SYSUTCDATETIME(),
  updated_at datetime2(3) NOT NULL CONSTRAINT DF_CatalogGiftDrafts_updated DEFAULT SYSUTCDATETIME(),
  CONSTRAINT FK_CatalogGiftDrafts_platform FOREIGN KEY (platform) REFERENCES dbo.CatalogPlatforms(platform_code),
  CONSTRAINT FK_CatalogGiftDrafts_approved FOREIGN KEY (approved_catalog_item_id) REFERENCES dbo.CatalogGifts(catalog_item_id),
  CONSTRAINT CK_CatalogGiftDrafts_source CHECK (source_type IN ('AI_TREND','MAGIC_URL','BULK_URL')),
  CONSTRAINT CK_CatalogGiftDrafts_status CHECK (status IN ('DRAFT','APPROVED','REJECTED')),
  CONSTRAINT CK_CatalogGiftDrafts_tags CHECK (ISJSON(tags_json) = 1 AND LEFT(LTRIM(tags_json),1) = N'['),
  CONSTRAINT CK_CatalogGiftDrafts_groups CHECK (ISJSON(groups_json) = 1 AND LEFT(LTRIM(groups_json),1) = N'['),
  CONSTRAINT CK_CatalogGiftDrafts_title CHECK (LEN(LTRIM(RTRIM(title))) > 0),
  CONSTRAINT CK_CatalogGiftDrafts_approval CHECK ((status = 'APPROVED' AND approved_catalog_item_id IS NOT NULL) OR (status <> 'APPROVED' AND approved_catalog_item_id IS NULL))
);

CREATE INDEX IX_CatalogGiftDrafts_queue ON dbo.CatalogGiftDrafts(status,created_at DESC,draft_id);
CREATE UNIQUE INDEX UX_CatalogGiftDrafts_approved ON dbo.CatalogGiftDrafts(approved_catalog_item_id) WHERE approved_catalog_item_id IS NOT NULL;

GRANT SELECT,INSERT,UPDATE,DELETE ON dbo.CatalogAffiliateSettings TO memoha_catalog;
GRANT SELECT,INSERT,UPDATE,DELETE ON dbo.CatalogGiftDrafts TO memoha_catalog;
DENY SELECT,INSERT,UPDATE,DELETE ON dbo.CatalogAffiliateSettings TO memoha_runtime, memoha_auth, memoha_worker;
DENY SELECT,INSERT,UPDATE,DELETE ON dbo.CatalogGiftDrafts TO memoha_runtime, memoha_auth, memoha_worker;

COMMIT;
