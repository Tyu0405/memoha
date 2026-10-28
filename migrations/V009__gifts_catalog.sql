CREATE ROLE memoha_catalog AUTHORIZATION dbo;

CREATE TABLE dbo.CatalogGifts (
  catalog_item_id uniqueidentifier NOT NULL PRIMARY KEY DEFAULT NEWID(),
  title nvarchar(255) NOT NULL,
  description nvarchar(1000) NULL,
  image_url nvarchar(2048) NULL,
  platform nvarchar(32) NOT NULL,
  affiliate_url nvarchar(2048) NOT NULL,
  original_url nvarchar(2048) NULL,
  is_active bit NOT NULL DEFAULT 1,
  click_count bigint NOT NULL DEFAULT 0,
  created_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  updated_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT CK_CatalogGifts_click_count CHECK (click_count >= 0)
);

CREATE TABLE dbo.CatalogGiftTags (
  catalog_item_id uniqueidentifier NOT NULL,
  tag_type varchar(8) NOT NULL,
  tag_text nvarchar(128) NOT NULL,
  normalized_tag nvarchar(128) NOT NULL,
  CONSTRAINT PK_CatalogGiftTags PRIMARY KEY (catalog_item_id, tag_type, normalized_tag),
  CONSTRAINT CK_CatalogGiftTags_tag_type CHECK (tag_type IN ('LIKE','TABOO')),
  CONSTRAINT FK_CatalogGiftTags_CatalogGifts FOREIGN KEY (catalog_item_id) REFERENCES dbo.CatalogGifts(catalog_item_id) ON DELETE CASCADE
);

CREATE TABLE dbo.CatalogGiftGroups (
  catalog_item_id uniqueidentifier NOT NULL,
  relationship_group nvarchar(32) NOT NULL,
  CONSTRAINT PK_CatalogGiftGroups PRIMARY KEY (catalog_item_id, relationship_group),
  CONSTRAINT CK_CatalogGiftGroups_group CHECK (relationship_group IN (N'Gia đình',N'Người thương',N'Bạn thân',N'Bạn bè')),
  CONSTRAINT FK_CatalogGiftGroups_CatalogGifts FOREIGN KEY (catalog_item_id) REFERENCES dbo.CatalogGifts(catalog_item_id) ON DELETE CASCADE
);

CREATE TABLE dbo.UserGifts (
  gift_id uniqueidentifier NOT NULL PRIMARY KEY DEFAULT NEWID(),
  user_id varchar(36) NOT NULL,
  relative_id uniqueidentifier NOT NULL,
  catalog_item_id uniqueidentifier NULL,
  gift_name_snapshot nvarchar(255) NOT NULL,
  gift_status varchar(16) NOT NULL DEFAULT 'IDEA',
  target_occasion nvarchar(255) NULL,
  direct_product_url nvarchar(2048) NULL,
  given_at date NULL,
  reaction_note nvarchar(1000) NULL,
  created_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  updated_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT CK_UserGifts_status CHECK (gift_status IN ('IDEA','ORDERED','READY','GIVEN')),
  CONSTRAINT UQ_UserGifts_User_Gift UNIQUE (user_id,gift_id),
  CONSTRAINT FK_UserGifts_Relatives FOREIGN KEY (user_id,relative_id) REFERENCES dbo.Relatives(user_id,relative_id),
  CONSTRAINT FK_UserGifts_CatalogGifts FOREIGN KEY (catalog_item_id) REFERENCES dbo.CatalogGifts(catalog_item_id) ON DELETE SET NULL
);
CREATE INDEX IX_UserGifts_user_relative_status ON dbo.UserGifts(user_id,relative_id,gift_status);

EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.UserGifts,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.UserGifts AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.UserGifts AFTER UPDATE');

GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.UserGifts TO memoha_runtime;
GRANT SELECT ON dbo.CatalogGifts TO memoha_runtime;
GRANT SELECT ON dbo.CatalogGiftTags TO memoha_runtime;
GRANT SELECT ON dbo.CatalogGiftGroups TO memoha_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.CatalogGifts TO memoha_catalog;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.CatalogGiftTags TO memoha_catalog;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.CatalogGiftGroups TO memoha_catalog;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.UserGifts TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.UserGifts TO memoha_worker;
