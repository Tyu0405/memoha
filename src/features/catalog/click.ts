import sql from "mssql";
import { createCatalogPool } from "../../server/db/pools.ts";
import { validateAffiliateUrl, isAllowedAffiliateUrl } from "./validate-url.ts";

export async function openCatalogGift(itemId: string): Promise<{ location: string } | null> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(itemId)) return null;
  const pool = createCatalogPool();
  try {
    await pool.connect();
    const candidate = await pool.request().input("id", sql.UniqueIdentifier, itemId)
      .query<{ affiliate_url: string }>("SELECT affiliate_url FROM dbo.CatalogGifts WHERE catalog_item_id=@id AND is_active=1");
    if (!candidate.recordset.length) return null;
    let location: string;
    try { location = validateAffiliateUrl(candidate.recordset[0].affiliate_url).href; }
    catch { return null; }
    if (!isAllowedAffiliateUrl(location)) return null;
    const updated = await pool.request().input("id", sql.UniqueIdentifier, itemId).input("url", sql.NVarChar(2048), candidate.recordset[0].affiliate_url)
      .query<{ affiliate_url: string }>("UPDATE dbo.CatalogGifts SET click_count=click_count+1 OUTPUT INSERTED.affiliate_url WHERE catalog_item_id=@id AND is_active=1 AND affiliate_url=@url");
    return updated.recordset[0] ? { location } : null;
  } finally { await pool.close(); }
}
