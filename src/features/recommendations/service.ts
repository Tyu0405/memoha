import sql from "mssql";
import {
  loadActiveBoostingCampaigns,
  matchBestCampaignForGift,
  recommendGifts,
  type CampaignBadgeInfo,
  type GiftRecommendation,
} from "./match.ts";
import { derivePriceRange } from "../catalog/repository.ts";
import type { CatalogPriceRange } from "../catalog/types.ts";

export { recommendGifts, loadActiveBoostingCampaigns, matchBestCampaignForGift };
export type { GiftRecommendation, CampaignBadgeInfo };

export async function getRecommendedGiftsForUser(
  tx: sql.Transaction,
  userId: string,
  options?: {
    relativeId?: string | null;
    limit?: number;
    now?: Date;
    recordImpressions?: boolean;
  },
): Promise<{
  items: GiftRecommendation[];
  top3: GiftRecommendation[];
  activeCampaigns: Array<{
    campaignId: string;
    title: string;
    occasionCode: string;
    daysUntil: number;
    lifecycleStatus: string;
    effectiveBoost: number;
  }>;
}> {
  const limit = Math.max(1, Math.min(20, Math.floor(Number(options?.limit) || 12)));
  const now = options?.now ?? new Date();
  const activeCampaigns = await loadActiveBoostingCampaigns(tx, now);

  if (options?.relativeId) {
    const items = await recommendGifts(tx, userId, options.relativeId, limit, {
      now,
      recordImpressions: options?.recordImpressions,
    });
    return {
      items,
      top3: items.slice(0, 3),
      activeCampaigns: activeCampaigns.map(c => ({
        campaignId: c.campaignId,
        title: c.title,
        occasionCode: c.occasionCode,
        daysUntil: c.daysUntil,
        lifecycleStatus: c.lifecycleStatus,
        effectiveBoost: c.effectiveBoost,
      })),
    };
  }

  // General recommendations when no specific relativeId is provided (e.g., on /gifts Top 3 rail)
  const rows = (
    await tx.request().query(`
      SELECT TOP (200)
        g.catalog_item_id,
        g.title,
        g.description,
        g.image_url,
        g.platform,
        g.provider,
        g.affiliate_url,
        g.price_estimate_vnd,
        g.price_range,
        g.occasion_tag,
        g.season_tag,
        g.click_count,
        g.created_at
      FROM dbo.CatalogGifts g
      WHERE g.is_active = 1
        AND ISNULL(g.link_health_status, 'OK') NOT IN ('OUT_OF_STOCK', 'LINK_BROKEN')
      ORDER BY g.created_at DESC, g.catalog_item_id
    `)
  ).recordset;

  const scored = rows.map((row: any) => {
    const priceEstimateVnd = row.price_estimate_vnd != null ? Number(row.price_estimate_vnd) : null;
    const priceRange = (row.price_range as CatalogPriceRange | null) ?? derivePriceRange(priceEstimateVnd);
    const campaignBadge = matchBestCampaignForGift(
      row.catalog_item_id,
      row.occasion_tag ?? null,
      row.season_tag ?? null,
      null,
      activeCampaigns,
    );
    const baseScore = 25 + Math.min(15, Number(row.click_count) || 0);
    const effectiveBoost = campaignBadge?.effectiveBoost ?? 0;
    const totalScore = baseScore + effectiveBoost;
    return {
      row,
      priceEstimateVnd,
      priceRange,
      campaignBadge,
      baseScore,
      effectiveBoost,
      totalScore,
      createdAtMs: row.created_at ? new Date(row.created_at).getTime() : 0,
    };
  });

  scored.sort((a, b) => {
    if (b.effectiveBoost !== a.effectiveBoost) return b.effectiveBoost - a.effectiveBoost;
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    return b.createdAtMs - a.createdAtMs;
  });

  const selected = scored.slice(0, limit);

  if (options?.recordImpressions !== false && selected.length > 0) {
    try {
      const idsJson = JSON.stringify(selected.map(s => s.row.catalog_item_id));
      await tx.request().input("item_ids_json", sql.NVarChar(sql.MAX), idsJson).execute("dbo.usp_RecordCatalogImpressions");
    } catch {
      // Ignore impression counter failure
    }
  }

  const items: GiftRecommendation[] = selected.map((entry, idx) => {
    const { row, priceEstimateVnd, priceRange, campaignBadge } = entry;
    const item: GiftRecommendation = {
      id: row.catalog_item_id,
      catalogItemId: row.catalog_item_id,
      title: row.title,
      description: row.description,
      imageUrl: row.image_url,
      platform: row.platform,
      provider: row.provider ?? null,
      affiliateUrl: row.affiliate_url,
      reason: campaignBadge && idx < 3 ? `Ưu tiên chiến dịch ${campaignBadge.title}` : "Gợi ý quà tặng nổi bật",
      categorySnapshot: row.occasion_tag ?? row.season_tag ?? null,
      ...(priceEstimateVnd !== null ? { priceEstimateVnd, priceVnd: priceEstimateVnd } : {}),
      ...(priceRange !== null ? { priceRange } : {}),
      baseScore: entry.baseScore,
      effectiveBoost: entry.effectiveBoost,
      totalScore: entry.totalScore,
      campaignBadge: idx < 3 ? campaignBadge : null,
    };
    return item;
  });

  return {
    items,
    top3: items.slice(0, 3),
    activeCampaigns: activeCampaigns.map(c => ({
      campaignId: c.campaignId,
      title: c.title,
      occasionCode: c.occasionCode,
      daysUntil: c.daysUntil,
      lifecycleStatus: c.lifecycleStatus,
      effectiveBoost: c.effectiveBoost,
    })),
  };
}
