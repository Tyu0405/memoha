CREATE TABLE dbo.CatalogGiftUsage (
  catalog_item_id uniqueidentifier NOT NULL PRIMARY KEY,
  usage_count bigint NOT NULL,
  CONSTRAINT CK_CatalogGiftUsage_count CHECK (usage_count > 0)
);

INSERT dbo.CatalogGiftUsage(catalog_item_id, usage_count)
SELECT catalog_item_id, COUNT_BIG(*)
FROM (
  SELECT catalog_item_id FROM dbo.GiftItems WHERE catalog_item_id IS NOT NULL
  UNION ALL
  SELECT catalog_item_id FROM dbo.UserGifts WHERE catalog_item_id IS NOT NULL
) refs GROUP BY catalog_item_id;

EXEC(N'CREATE OR ALTER TRIGGER dbo.tr_GiftItems_CatalogGiftUsage ON dbo.GiftItems AFTER INSERT, UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  ;WITH delta AS (
    SELECT catalog_item_id, SUM(change_count) AS change_count FROM (
      SELECT catalog_item_id, -COUNT_BIG(*) AS change_count FROM deleted WHERE catalog_item_id IS NOT NULL GROUP BY catalog_item_id
      UNION ALL
      SELECT catalog_item_id, COUNT_BIG(*) FROM inserted WHERE catalog_item_id IS NOT NULL GROUP BY catalog_item_id
    ) changes GROUP BY catalog_item_id
  )
  MERGE dbo.CatalogGiftUsage WITH (HOLDLOCK) AS target USING (SELECT catalog_item_id, change_count FROM delta WHERE change_count <> 0) AS source
  ON target.catalog_item_id=source.catalog_item_id
  WHEN MATCHED AND target.usage_count + source.change_count > 0 THEN UPDATE SET usage_count=target.usage_count + source.change_count
  WHEN MATCHED THEN DELETE
  WHEN NOT MATCHED AND source.change_count > 0 THEN INSERT(catalog_item_id,usage_count) VALUES(source.catalog_item_id,source.change_count);
END;');

EXEC(N'CREATE OR ALTER TRIGGER dbo.tr_UserGifts_CatalogGiftUsage ON dbo.UserGifts AFTER INSERT, UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  ;WITH delta AS (
    SELECT catalog_item_id, SUM(change_count) AS change_count FROM (
      SELECT catalog_item_id, -COUNT_BIG(*) AS change_count FROM deleted WHERE catalog_item_id IS NOT NULL GROUP BY catalog_item_id
      UNION ALL
      SELECT catalog_item_id, COUNT_BIG(*) FROM inserted WHERE catalog_item_id IS NOT NULL GROUP BY catalog_item_id
    ) changes GROUP BY catalog_item_id
  )
  MERGE dbo.CatalogGiftUsage WITH (HOLDLOCK) AS target USING (SELECT catalog_item_id, change_count FROM delta WHERE change_count <> 0) AS source
  ON target.catalog_item_id=source.catalog_item_id
  WHEN MATCHED AND target.usage_count + source.change_count > 0 THEN UPDATE SET usage_count=target.usage_count + source.change_count
  WHEN MATCHED THEN DELETE
  WHEN NOT MATCHED AND source.change_count > 0 THEN INSERT(catalog_item_id,usage_count) VALUES(source.catalog_item_id,source.change_count);
END;');

EXEC(N'CREATE OR ALTER PROCEDURE dbo.usp_CheckCatalogGiftInUse @catalog_item_id uniqueidentifier WITH EXECUTE AS OWNER AS
BEGIN
  SET NOCOUNT ON;
  SELECT CAST(CASE WHEN EXISTS (SELECT 1 FROM dbo.CatalogGiftUsage WHERE catalog_item_id=@catalog_item_id) THEN 1 ELSE 0 END AS bit) AS is_in_use;
END;');
