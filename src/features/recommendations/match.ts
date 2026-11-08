import sql from "mssql";
import { normalizeTag } from "../relationships/tags.ts";
import { mapCampaignRow, type SeasonalCampaign } from "../catalog/campaigns.ts";
import { derivePriceRange } from "../catalog/repository.ts";
import type { CatalogPriceRange } from "../catalog/types.ts";

export interface CampaignBadgeInfo {
  campaignId: string;
  title: string;
  occasionCode: string;
  boostScore: number;
  boostWeight: number;
  effectiveBoost: number;
  daysUntil: number;
}

export interface GiftRecommendation {
  id?: string;
  catalogItemId: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  platform: string;
  provider?: string | null;
  affiliateUrl?: string;
  reason: string;
  categorySnapshot: string | null;
  priceVnd?: number | null;
  priceEstimateVnd?: number | null;
  priceRange?: CatalogPriceRange | null;
  isOfficial?: boolean;
  baseScore?: number;
  effectiveBoost?: number;
  totalScore?: number;
  campaignBadge?: CampaignBadgeInfo | null;
}

export async function loadActiveBoostingCampaigns(
  txOrPool: sql.Transaction | sql.ConnectionPool,
  now: Date = new Date(),
): Promise<SeasonalCampaign[]> {
  try {
    const res = await txOrPool.request().query(`
      SELECT
        campaign_id,
        title,
        occasion_code,
        target_date,
        target_month,
        target_day,
        lead_days,
        boost_score,
        boost_weight,
        gift_ids_json,
        target_groups_json,
        is_active,
        created_at,
        updated_at
      FROM dbo.CatalogSeasonalCampaigns
      WHERE is_active = 1
    `);
    return res.recordset
      .map((row: any) => mapCampaignRow(row, now))
      .filter((c: SeasonalCampaign) => c.lifecycleStatus === "ACTIVE_BOOSTING" && c.effectiveBoost > 0);
  } catch {
    return [];
  }
}

export function matchBestCampaignForGift(
  catalogItemId: string,
  occasionTag: string | null,
  seasonTag: string | null,
  relationshipGroup: string | null,
  activeCampaigns: SeasonalCampaign[],
): CampaignBadgeInfo | null {
  const itemKey = catalogItemId.toLowerCase();
  const occUpper = String(occasionTag || "").trim().toUpperCase();
  const seasonUpper = String(seasonTag || "").trim().toUpperCase();

  let best: SeasonalCampaign | null = null;
  for (const c of activeCampaigns) {
    const explicitGiftMatch = c.giftIds.some(id => id.toLowerCase() === itemKey);
    const codeUpper = c.occasionCode.toUpperCase();
    const tagMatch =
      c.giftIds.length === 0 &&
      Boolean(codeUpper && (occUpper === codeUpper || seasonUpper === codeUpper));
    if (!explicitGiftMatch && !tagMatch) continue;

    if (
      !explicitGiftMatch &&
      c.targetGroups.length > 0 &&
      relationshipGroup &&
      !c.targetGroups.some(g => g.toLowerCase() === relationshipGroup.toLowerCase() || g === "Chung")
    ) {
      continue;
    }

    if (
      !best ||
      c.effectiveBoost > best.effectiveBoost ||
      (c.effectiveBoost === best.effectiveBoost && c.daysUntil < best.daysUntil)
    ) {
      best = c;
    }
  }

  if (!best) return null;
  return {
    campaignId: best.campaignId,
    title: best.title,
    occasionCode: best.occasionCode,
    boostScore: best.boostScore,
    boostWeight: best.boostWeight,
    effectiveBoost: best.effectiveBoost,
    daysUntil: best.daysUntil,
  };
}

export async function recommendGifts(
  tx: sql.Transaction,
  userId: string,
  relativeId: string,
  limit: number,
  options?: { now?: Date; recordImpressions?: boolean },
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
  const relationshipGroup = relative.recordset[0]?.relationship_group || null;

  const setting = await tx.request().input("userId", userId)
    .query<{ affiliate_personalization_enabled: boolean }>("SELECT affiliate_personalization_enabled FROM dbo.UserSettings WHERE user_id=@userId");
  const personalized = Boolean(setting.recordset[0]?.affiliate_personalization_enabled);

  const tags = await tx.request().input("userId", userId).input("relativeId", relativeId)
    .query<{ tag_type: string; normalized_tag: string }>("SELECT tag_type,normalized_tag FROM dbo.RelativeTags WHERE user_id=@userId AND relative_id=@relativeId");
  const taboo = new Set(tags.recordset.filter(tag => tag.tag_type === "TABOO").map(tag => normalizeTag(tag.normalized_tag)));
  const likes = new Set(personalized ? tags.recordset.filter(tag => tag.tag_type === "LIKE").map(tag => normalizeTag(tag.normalized_tag)).filter(tag => tag !== "khac") : []);

  const activeCampaigns = await loadActiveBoostingCampaigns(tx, options?.now ?? new Date());
  const campaignItemIds = new Set<string>();
  for (const c of activeCampaigns) {
    for (const id of c.giftIds) campaignItemIds.add(id.toLowerCase());
  }

  const result = await tx.request().input("group", relationshipGroup)
    .query(`
      SELECT TOP (300)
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
        g.link_health_status,
        g.created_at,
        t.tag_type,
        t.normalized_tag,
        t.tag_text,
        cg.relationship_group
      FROM dbo.CatalogGifts g
      LEFT JOIN dbo.CatalogGiftGroups cg ON cg.catalog_item_id = g.catalog_item_id
      LEFT JOIN dbo.CatalogGiftTags t ON t.catalog_item_id = g.catalog_item_id
      WHERE g.is_active = 1
        AND ISNULL(g.link_health_status, 'OK') NOT IN ('OUT_OF_STOCK', 'LINK_BROKEN')
      ORDER BY g.created_at DESC, g.catalog_item_id
    `);

  const products = new Map<string, {
    item: GiftRecommendation;
    groupMatch: boolean;
    hasAnyGroupRow: boolean;
    occasionTag: string | null;
    seasonTag: string | null;
    createdAtMs: number;
    tags: Array<{ type: string; normalized: string }>;
  }>();

  for (const row of result.recordset) {
    const key = String(row.catalog_item_id).toLowerCase();
    let product = products.get(key);
    if (!product) {
      const priceEstimateVnd = row.price_estimate_vnd != null ? Number(row.price_estimate_vnd) : null;
      const priceRange = (row.price_range as CatalogPriceRange | null) ?? derivePriceRange(priceEstimateVnd);
      product = {
        item: {
          catalogItemId: row.catalog_item_id,
          title: row.title,
          description: row.description,
          imageUrl: row.image_url,
          platform: row.platform,
          provider: row.provider,
          affiliateUrl: row.affiliate_url,
          reason: "",
          categorySnapshot: null,
          ...(priceEstimateVnd !== null ? { priceEstimateVnd, priceVnd: priceEstimateVnd } : {}),
          ...(priceRange !== null ? { priceRange } : {}),
        },
        groupMatch: false,
        hasAnyGroupRow: false,
        occasionTag: row.occasion_tag ?? null,
        seasonTag: row.season_tag ?? null,
        createdAtMs: row.created_at ? new Date(row.created_at).getTime() : 0,
        tags: [],
      };
      products.set(key, product);
    }
    if (row.relationship_group) {
      product.hasAnyGroupRow = true;
      if (row.relationship_group === relationshipGroup || row.relationship_group === "Chung") {
        product.groupMatch = true;
      }
    }
    if (row.tag_type) {
      const norm = normalizeTag(row.normalized_tag);
      if (!product.tags.some(existing => existing.type === row.tag_type && existing.normalized === norm)) {
        product.tags.push({ type: row.tag_type, normalized: norm });
      }
      if (row.tag_type === "LIKE" && !product.item.categorySnapshot) {
        product.item.categorySnapshot = row.tag_text;
      }
    }
  }

  // Filter out TABOO violations (EC-6.1 / BR-6.2: TABOO always overrides even active campaigns)
  const safe = [...products.values()].filter(product => !product.tags.some(tag => taboo.has(tag.normalized)));

  const scored: Array<{
    product: (typeof safe)[number];
    likeMatched: boolean;
    baseScore: number;
    effectiveBoost: number;
    totalScore: number;
    campaignBadge: CampaignBadgeInfo | null;
  }> = [];

  for (const product of safe) {
    const likeMatched = product.tags.some(tag => tag.type === "LIKE" && likes.has(tag.normalized));
    // Product is eligible if it matches group (or has no group restriction and matches LIKE, or belongs to an active boosting campaign)
    const campaignBadge = matchBestCampaignForGift(
      product.item.catalogItemId,
      product.occasionTag,
      product.seasonTag,
      relationshipGroup,
      activeCampaigns,
    );
    const inActiveCampaign = campaignBadge !== null || campaignItemIds.has(product.item.catalogItemId.toLowerCase());
    if (!product.groupMatch && !likeMatched && !inActiveCampaign) {
      continue;
    }

    const baseScore = (likeMatched ? 40 : 0) + (product.groupMatch ? 25 : 10);
    const effectiveBoost = campaignBadge?.effectiveBoost ?? 0;
    const totalScore = baseScore + effectiveBoost;

    scored.push({
      product,
      likeMatched,
      baseScore,
      effectiveBoost,
      totalScore,
      campaignBadge,
    });
  }

  // Sort by campaign boost / totalScore when active campaigns exist, preserving created_at DESC tie-break
  scored.sort((a, b) => {
    if (b.effectiveBoost !== a.effectiveBoost) return b.effectiveBoost - a.effectiveBoost;
    if (a.effectiveBoost > 0 && b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    return b.product.createdAtMs - a.product.createdAtMs;
  });

  const selected = scored.slice(0, boundedLimit);

  // Record impressions automatically for returned gift recommendations (Sub-system 4 BR-4.1)
  if (options?.recordImpressions !== false && selected.length > 0) {
    try {
      const idsJson = JSON.stringify(selected.map(s => s.product.item.catalogItemId));
      await tx.request().input("item_ids_json", sql.NVarChar(sql.MAX), idsJson).execute("dbo.usp_RecordCatalogImpressions");
    } catch {
      // Do not fail user recommendation read if impression counter update fails
    }
  }

  return selected.map((entry, index) => {
    const { product, likeMatched, campaignBadge } = entry;
    const reason = likeMatched
      ? "Hợp với sở thích bạn đã lưu"
      : campaignBadge && index < 3
        ? `Ưu tiên chiến dịch ${campaignBadge.title}`
        : "Phù hợp nhóm quan hệ";

    const out: GiftRecommendation = {
      ...product.item,
      reason,
    };
    if (campaignBadge && index < 3) {
      out.campaignBadge = campaignBadge;
      out.effectiveBoost = entry.effectiveBoost;
      out.totalScore = entry.totalScore;
    }
    return out;
  });
}
