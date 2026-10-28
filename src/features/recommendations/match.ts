import type sql from "mssql";
import { normalizeTag } from "../relationships/tags.ts";

export interface GiftRecommendation {
  catalogItemId: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  platform: string;
  reason: string;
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
    .query("SELECT relationship_group FROM dbo.Relatives WHERE user_id=@userId AND relative_id=@relativeId");
  if (!relative.recordset.length) throw new Error("Không tìm thấy người thân.");
  const setting = await tx.request().input("userId", userId)
    .query<{ affiliate_personalization_enabled: boolean }>("SELECT affiliate_personalization_enabled FROM dbo.UserSettings WHERE user_id=@userId");
  const personalized = Boolean(setting.recordset[0]?.affiliate_personalization_enabled);
  const tags = await tx.request().input("userId", userId).input("relativeId", relativeId)
    .query<{ tag_type: string; normalized_tag: string }>("SELECT tag_type,normalized_tag FROM dbo.RelativeTags WHERE user_id=@userId AND relative_id=@relativeId");
  const taboo = new Set(tags.recordset.filter(tag => tag.tag_type === "TABOO").map(tag => normalizeTag(tag.normalized_tag)));
  const likes = new Set(personalized ? tags.recordset.filter(tag => tag.tag_type === "LIKE").map(tag => normalizeTag(tag.normalized_tag)) : []);
  const result = await tx.request().input("group", relative.recordset[0].relationship_group)
    .query(`
      SELECT g.catalog_item_id,g.title,g.description,g.image_url,g.platform,
        t.tag_type,t.normalized_tag
      FROM dbo.CatalogGifts g
      LEFT JOIN dbo.CatalogGiftGroups cg ON cg.catalog_item_id=g.catalog_item_id
      LEFT JOIN dbo.CatalogGiftTags t ON t.catalog_item_id=g.catalog_item_id
      WHERE g.is_active=1 AND (cg.catalog_item_id IS NULL OR cg.relationship_group=@group)
      ORDER BY g.created_at DESC,g.catalog_item_id
    `);

  const products = new Map<string, { item: GiftRecommendation; tags: Array<{ type: string; normalized: string }> }>();
  for (const row of result.recordset) {
    const key = String(row.catalog_item_id).toLowerCase();
    let product = products.get(key);
    if (!product) {
      product = { item: { catalogItemId: row.catalog_item_id, title: row.title, description: row.description, imageUrl: row.image_url, platform: row.platform, reason: "" }, tags: [] };
      products.set(key, product);
    }
    if (row.tag_type) product.tags.push({ type: row.tag_type, normalized: normalizeTag(row.normalized_tag) });
  }
  const safe = [...products.values()].filter(product => !product.tags.some(tag => taboo.has(tag.normalized)));
  const matched = likes.size ? safe.filter(product => product.tags.some(tag => tag.type === "LIKE" && likes.has(tag.normalized))) : [];
  const useMatches = matched.length > 0;
  return (useMatches ? matched : safe).slice(0, boundedLimit).map(product => ({
    ...product.item,
    reason: useMatches ? "Hợp với sở thích bạn đã lưu" : "Gợi ý chung theo nhóm quan hệ",
  }));
}
