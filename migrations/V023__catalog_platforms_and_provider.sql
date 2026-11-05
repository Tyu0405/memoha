SET XACT_ABORT ON;
BEGIN TRANSACTION;

CREATE TABLE dbo.CatalogPlatforms (
  platform_code nvarchar(32) NOT NULL CONSTRAINT PK_CatalogPlatforms PRIMARY KEY,
  name nvarchar(255) NOT NULL,
  is_active bit NOT NULL CONSTRAINT DF_CatalogPlatforms_is_active DEFAULT 1,
  created_at datetime2(3) NOT NULL CONSTRAINT DF_CatalogPlatforms_created_at DEFAULT SYSUTCDATETIME(),
  updated_at datetime2(3) NOT NULL CONSTRAINT DF_CatalogPlatforms_updated_at DEFAULT SYSUTCDATETIME(),
  CONSTRAINT CK_CatalogPlatforms_code CHECK (LEN(LTRIM(RTRIM(platform_code))) BETWEEN 1 AND 32),
  CONSTRAINT CK_CatalogPlatforms_name CHECK (LEN(LTRIM(RTRIM(name))) BETWEEN 1 AND 255)
);

UPDATE dbo.CatalogGifts SET platform=UPPER(LTRIM(RTRIM(platform)));

INSERT dbo.CatalogPlatforms(platform_code,name)
SELECT defaults.platform_code,defaults.name
FROM (VALUES (N'SHOPEE',N'SHOPEE'),(N'TIKI',N'TIKI'),(N'LAZADA',N'LAZADA')) defaults(platform_code,name)
WHERE NOT EXISTS (SELECT 1 FROM dbo.CatalogPlatforms p WHERE p.platform_code=defaults.platform_code);

INSERT dbo.CatalogPlatforms(platform_code,name)
SELECT DISTINCT g.platform,g.platform
FROM dbo.CatalogGifts g
WHERE NOT EXISTS (SELECT 1 FROM dbo.CatalogPlatforms p WHERE p.platform_code=g.platform);

ALTER TABLE dbo.CatalogGifts ADD provider nvarchar(255) NULL;
ALTER TABLE dbo.CatalogGifts ADD CONSTRAINT FK_CatalogGifts_CatalogPlatforms
  FOREIGN KEY(platform) REFERENCES dbo.CatalogPlatforms(platform_code);

GRANT SELECT,INSERT,UPDATE,DELETE ON dbo.CatalogPlatforms TO memoha_catalog;
DENY SELECT,INSERT,UPDATE,DELETE ON dbo.CatalogPlatforms TO memoha_auth;
DENY SELECT,INSERT,UPDATE,DELETE ON dbo.CatalogPlatforms TO memoha_worker;
DENY SELECT,INSERT,UPDATE,DELETE ON dbo.CatalogPlatforms TO memoha_runtime;

COMMIT;
