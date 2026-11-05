CREATE OR ALTER PROCEDURE dbo.usp_CheckCatalogGiftInUse
  @catalog_item_id uniqueidentifier
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  SELECT CAST(CASE WHEN EXISTS (SELECT 1 FROM dbo.GiftItems WHERE catalog_item_id=@catalog_item_id)
                    OR EXISTS (SELECT 1 FROM dbo.UserGifts WHERE catalog_item_id=@catalog_item_id)
                  THEN 1 ELSE 0 END AS bit) AS is_in_use;
END;
GRANT EXECUTE ON dbo.usp_CheckCatalogGiftInUse TO memoha_catalog;
