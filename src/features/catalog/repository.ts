import { randomUUID } from "node:crypto";
import sql from "mssql";
import { createCatalogPool } from "../../server/db/pools.ts";
import { normalizeTag } from "../relationships/tags.ts";
import { validateAffiliateUrl, validateImageUrl } from "./validate-url.ts";
import type { CatalogGift, CatalogGiftInput, CatalogTagType } from "./types.ts";

function mapGift(row: any): CatalogGift {
  return {
    catalogItemId: row.catalog_item_id, title: row.title, description: row.description,
    imageUrl: row.image_url, platform: row.platform, affiliateUrl: row.affiliate_url, provider: row.provider ?? null,
    originalUrl: row.original_url, isActive: row.is_active, clickCount: Number(row.click_count) || 0,
    tags: [], groups: [],
  };
}

const allowedFields = new Set(["title", "description", "imageUrl", "platform", "provider", "affiliateUrl", "originalUrl", "tags", "groups"]);

function validateInput(input: CatalogGiftInput): { affiliateUrl: string; originalUrl: string | null; imageUrl: string | null; title: string; description: string | null; platform: string; provider: string | null } {
  if (!input || Object.keys(input).some(key => !allowedFields.has(key))) throw new Error("Thông tin sản phẩm không hợp lệ.");
  const title = input.title?.trim();
  const platform = input.platform?.trim();
  if (!title || title.length > 255 || !platform || platform.length > 32) throw new Error("Tên hoặc nền tảng sản phẩm không hợp lệ.");
  const description = input.description?.trim() || null;
  const provider = input.provider?.trim() || null;
  if (provider && provider.length > 255) throw new Error("Nhà cung cấp tối đa 255 ký tự.");
  if (description && description.length > 1000) throw new Error("Mô tả tối đa 1000 ký tự.");
  const allowedHosts = (process.env.CATALOG_ALLOWED_HOSTS || "").split(",");
  const affiliateUrl = validateAffiliateUrl(input.affiliateUrl, allowedHosts).href;
  const imageUrl = validateImageUrl(input.imageUrl);
  let originalUrl: string | null = null;
  if (input.originalUrl?.trim()) {
    try { const url = new URL(input.originalUrl.trim()); if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) throw new Error(); originalUrl = url.href; }
    catch { throw new Error("Liên kết sản phẩm gốc phải là liên kết hợp lệ (http:// hoặc https://)."); }
  }
  for (const tag of input.tags || []) if ((tag.type !== "LIKE" && tag.type !== "TABOO") || !tag.text?.trim() || tag.text.trim().length > 128) throw new Error("Thẻ sản phẩm không hợp lệ.");
  return { affiliateUrl, originalUrl, imageUrl, title, description, platform: platform.toUpperCase(), provider };
}

export async function publishCatalogGift(_adminId: string, input: CatalogGiftInput): Promise<CatalogGift> {
  const values = validateInput(input);
  const pool = createCatalogPool();
  const tx = new sql.Transaction(pool);
  let active = false;
  try {
    await pool.connect(); await tx.begin(); active = true;
    const id = randomUUID();
    const platform = await tx.request().input("platform", sql.NVarChar(32), values.platform).query("SELECT 1 FROM dbo.CatalogPlatforms WHERE platform_code=@platform AND is_active=1");
    if (!platform.recordset.length) throw new Error("Nền tảng không tồn tại hoặc đang ẩn.");
    await tx.request().input("id", sql.UniqueIdentifier, id).input("title", values.title)
      .input("description", sql.NVarChar(1000), values.description).input("imageUrl", sql.NVarChar(2048), values.imageUrl)
      .input("platform", values.platform).input("affiliateUrl", sql.NVarChar(2048), values.affiliateUrl)
      .input("originalUrl", sql.NVarChar(2048), values.originalUrl).input("provider", sql.NVarChar(255), values.provider)
      .query("INSERT dbo.CatalogGifts(catalog_item_id,title,description,image_url,platform,affiliate_url,original_url,provider) VALUES(@id,@title,@description,@imageUrl,@platform,@affiliateUrl,@originalUrl,@provider)");
    for (const tag of input.tags || []) await tx.request().input("id", sql.UniqueIdentifier, id).input("type", tag.type as CatalogTagType)
      .input("text", sql.NVarChar(128), tag.text.trim()).input("normalized", sql.NVarChar(128), normalizeTag(tag.text).slice(0, 128))
      .query("INSERT dbo.CatalogGiftTags(catalog_item_id,tag_type,tag_text,normalized_tag) VALUES(@id,@type,@text,@normalized)");
    for (const group of new Set(input.groups || [])) await tx.request().input("id", sql.UniqueIdentifier, id).input("group", group)
      .query("INSERT dbo.CatalogGiftGroups(catalog_item_id,relationship_group) VALUES(@id,@group)");
    await tx.commit(); active = false;
    return (await listCatalogGifts()).find(item => item.catalogItemId.toLowerCase() === id.toLowerCase())!;
  } catch (error) {
    if (active) await tx.rollback();
    throw error;
  } finally { await pool.close(); }
}

export async function listCatalogGifts(includeInactive = true): Promise<CatalogGift[]> {
  const pool = createCatalogPool();
  try {
    await pool.connect();
    const rows = (await pool.request().input("includeInactive", includeInactive ? 1 : 0)
      .query("SELECT catalog_item_id,title,description,image_url,platform,affiliate_url,original_url,provider,is_active,click_count FROM dbo.CatalogGifts WHERE @includeInactive=1 OR is_active=1 ORDER BY created_at DESC")).recordset;
    const items = rows.map(mapGift);
    for (const item of items) {
      const tags = await pool.request().input("id", sql.UniqueIdentifier, item.catalogItemId).query("SELECT tag_type,tag_text,normalized_tag FROM dbo.CatalogGiftTags WHERE catalog_item_id=@id ORDER BY tag_type,normalized_tag");
      const groups = await pool.request().input("id", sql.UniqueIdentifier, item.catalogItemId).query("SELECT relationship_group FROM dbo.CatalogGiftGroups WHERE catalog_item_id=@id ORDER BY relationship_group");
      item.tags = tags.recordset.map(row => ({ type: row.tag_type, text: row.tag_text, normalizedTag: row.normalized_tag }));
      item.groups = groups.recordset.map(row => row.relationship_group);
    }
    return items;
  } finally { await pool.close(); }
}

export async function setCatalogGiftActive(id: string, isActive: boolean): Promise<boolean> {
  const pool = createCatalogPool();
  try {
    await pool.connect();
    const result = await pool.request().input("id", sql.UniqueIdentifier, id).input("active", isActive ? 1 : 0)
      .query("UPDATE dbo.CatalogGifts SET is_active=@active,updated_at=SYSUTCDATETIME() WHERE catalog_item_id=@id");
    return result.rowsAffected[0] > 0;
  } finally { await pool.close(); }
}

export async function updateCatalogGift(id: string, input: CatalogGiftInput): Promise<CatalogGift | null> {
  const values = validateInput(input);
  const pool = createCatalogPool();
  const tx = new sql.Transaction(pool);
  let active = false;
  try {
    await pool.connect(); await tx.begin(); active = true;
    const exists = await tx.request().input("id", sql.UniqueIdentifier, id).query("SELECT platform FROM dbo.CatalogGifts WITH (UPDLOCK,HOLDLOCK) WHERE catalog_item_id=@id");
    if (!exists.recordset.length) { await tx.rollback(); active = false; return null; }
    if (values.platform.toLowerCase() !== String(exists.recordset[0].platform).toLowerCase()) {
      const platform = await tx.request().input("platform", sql.NVarChar(32), values.platform).query("SELECT 1 FROM dbo.CatalogPlatforms WHERE platform_code=@platform AND is_active=1");
      if (!platform.recordset.length) throw new Error("Nền tảng không tồn tại hoặc đang ẩn.");
    }
    await tx.request().input("id", sql.UniqueIdentifier, id).input("title", values.title).input("description", sql.NVarChar(1000), values.description).input("imageUrl", sql.NVarChar(2048), values.imageUrl).input("platform", values.platform).input("affiliateUrl", sql.NVarChar(2048), values.affiliateUrl).input("originalUrl", sql.NVarChar(2048), values.originalUrl).input("provider", sql.NVarChar(255), values.provider).query("UPDATE dbo.CatalogGifts SET title=@title,description=@description,image_url=@imageUrl,platform=@platform,affiliate_url=@affiliateUrl,original_url=@originalUrl,provider=@provider,updated_at=SYSUTCDATETIME() WHERE catalog_item_id=@id; DELETE dbo.CatalogGiftTags WHERE catalog_item_id=@id; DELETE dbo.CatalogGiftGroups WHERE catalog_item_id=@id");
    for (const tag of input.tags || []) await tx.request().input("id", sql.UniqueIdentifier, id).input("type", tag.type).input("text", sql.NVarChar(128), tag.text.trim()).input("normalized", sql.NVarChar(128), normalizeTag(tag.text).slice(0, 128)).query("INSERT dbo.CatalogGiftTags(catalog_item_id,tag_type,tag_text,normalized_tag) VALUES(@id,@type,@text,@normalized)");
    for (const group of new Set(input.groups || [])) await tx.request().input("id", sql.UniqueIdentifier, id).input("group", group).query("INSERT dbo.CatalogGiftGroups(catalog_item_id,relationship_group) VALUES(@id,@group)");
    await tx.commit(); active = false;
    return (await listCatalogGifts()).find(item => item.catalogItemId.toLowerCase() === id.toLowerCase()) || null;
  } catch (error) { if (active) await tx.rollback(); throw error; } finally { await pool.close(); }
}

export async function deleteUnusedCatalogGift(id: string): Promise<"DELETED" | "IN_USE" | "NOT_FOUND"> {
  const pool = createCatalogPool();
  const tx = new sql.Transaction(pool);
  let active = false;
  try {
    await pool.connect(); await tx.begin(); active = true;
    const item = await tx.request().input("id", sql.UniqueIdentifier, id).query("SELECT 1 FROM dbo.CatalogGifts WITH (UPDLOCK,HOLDLOCK) WHERE catalog_item_id=@id");
    if (!item.recordset.length) { await tx.rollback(); active = false; return "NOT_FOUND"; }
    const used = await tx.request().input("catalog_item_id", sql.UniqueIdentifier, id).execute("dbo.usp_CheckCatalogGiftInUse");
    if (used.recordset[0]?.is_in_use) { await tx.rollback(); active = false; return "IN_USE"; }
    await tx.request().input("id", sql.UniqueIdentifier, id).query("DELETE dbo.CatalogGifts WHERE catalog_item_id=@id");
    await tx.commit(); active = false; return "DELETED";
  } catch (error) { if (active) await tx.rollback(); throw new Error("Không thể kiểm tra hoặc xóa sản phẩm danh mục.", { cause: error }); } finally { await pool.close(); }
}
