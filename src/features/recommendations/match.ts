import type sql from "mssql";
import { normalizeTag } from "../relationships/tags.ts";

export interface GiftRecommendation {
  catalogItemId: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  platform: string;
  provider?: string | null;
  affiliateUrl?: string;
  reason: string;
  categorySnapshot: string | null;
}

export async function recommendGifts(
  tx: sql.Transaction,
  userId: string,
  relativeId: string,
  limit: number,
): Promise<GiftRecommendation[]> {
  if (!Number.isFinite(limit) || limit <= 0) return [];
  const boundedLimit = Math.min(Math.floor(limit), 20);
  const relative = await tx.request().input("userId", userId).input("relativeId", relativeId)
    .query<{ relationship_group: string | null }>(`
      SELECT COALESCE(rg.name, r.relationship_group) AS relationship_group
      FROM dbo.Relatives r
      LEFT JOIN dbo.RelationshipGroups rg ON rg.user_id = r.user_id AND rg.group_id = r.group_id
      WHERE r.user_id = @userId AND r.relative_id = @relativeId AND r.is_hidden = 0
    `);
  if (!relative.recordset.length) throw new Error("Không tìm thấy người thân.");
  const setting = await tx.request().input("userId", userId)
    .query<{ affiliate_personalization_enabled: boolean }>("SELECT affiliate_personalization_enabled FROM dbo.UserSettings WHERE user_id=@userId");
  const personalized = Boolean(setting.recordset[0]?.affiliate_personalization_enabled);
  const tags = await tx.request().input("userId", userId).input("relativeId", relativeId)
    .query<{ tag_type: string; normalized_tag: string }>("SELECT tag_type,normalized_tag FROM dbo.RelativeTags WHERE user_id=@userId AND relative_id=@relativeId");
  const taboo = new Set(tags.recordset.filter(tag => tag.tag_type === "TABOO").map(tag => normalizeTag(tag.normalized_tag)));
  const likes = new Set(personalized ? tags.recordset.filter(tag => tag.tag_type === "LIKE").map(tag => normalizeTag(tag.normalized_tag)).filter(tag => tag !== "khac") : []);
  const result = await tx.request().input("group", relative.recordset[0]?.relationship_group || null)
    .query(`
      SELECT TOP (200) g.catalog_item_id,g.title,g.description,g.image_url,g.platform,g.provider,g.affiliate_url,
        t.tag_type,t.normalized_tag,t.tag_text,cg.relationship_group
      FROM dbo.CatalogGifts g
      LEFT JOIN dbo.CatalogGiftGroups cg ON cg.catalog_item_id=g.catalog_item_id
      LEFT JOIN dbo.CatalogGiftTags t ON t.catalog_item_id=g.catalog_item_id
      WHERE g.is_active=1 AND (cg.catalog_item_id IS NULL OR cg.relationship_group=@group OR cg.relationship_group=N'Chung')
      ORDER BY g.created_at DESC,g.catalog_item_id
    `);

  const products = new Map<string, { item: GiftRecommendation; groupMatch: boolean; tags: Array<{ type: string; normalized: string }> }>();
  for (const row of result.recordset) {
    const key = String(row.catalog_item_id).toLowerCase();
    let product = products.get(key);
    if (!product) {
      product = { item: { catalogItemId: row.catalog_item_id, title: row.title, description: row.description, imageUrl: row.image_url, platform: row.platform, provider: row.provider, affiliateUrl: row.affiliate_url, reason: "", categorySnapshot: null }, groupMatch: Boolean(row.relationship_group), tags: [] };
      products.set(key, product);
    }
    if (row.tag_type) {
      product.tags.push({ type: row.tag_type, normalized: normalizeTag(row.normalized_tag) });
      if (row.tag_type === "LIKE" && !product.item.categorySnapshot) product.item.categorySnapshot = row.tag_text;
    }
  }
  const safe = [...products.values()].filter(product => !product.tags.some(tag => taboo.has(tag.normalized)));
  const matched = safe.filter(product => product.groupMatch || product.tags.some(tag => tag.type === "LIKE" && likes.has(tag.normalized)));
  return matched.slice(0, boundedLimit).map(product => ({
    ...product.item,
    reason: product.tags.some(tag => tag.type === "LIKE" && likes.has(tag.normalized)) ? "Hợp với sở thích bạn đã lưu" : "Phù hợp nhóm quan hệ",
  }));
}
