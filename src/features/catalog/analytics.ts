import sql from "mssql";
import { createCatalogPool } from "../../server/db/pools.ts";
import { derivePriceRange } from "./repository.ts";
import type { CatalogPriceRange } from "./types.ts";

const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type AnalyticsTimeframe = "7D" | "30D" | "90D" | "ALL";

export interface CatalogAnalyticsItem {
  id: string;
  catalogItemId: string;
  title: string;
  imageUrl: string | null;
  platform: string;
  provider: string | null;
  priceVnd: number;
  priceEstimateVnd: number | null;
  priceRange: CatalogPriceRange | null;
  occasionTag: string | null;
  isActive: boolean;
  isVisible: boolean;
  impressions: number;
  impressionCount: number;
  clicks: number;
  clickCount: number;
  saves: number;
  saveCount: number;
  ctrPercent: number;
  saveRatePercent: number;
  isLowPerformer: boolean;
}

export interface CatalogAnalyticsOverview {
  timeframe: AnalyticsTimeframe;
  minImpressions: number;
  kpis: {
    totalImpressions: number;
    totalClicks: number;
    ctrPercent: number;
    totalSaves: number;
    saveRatePercent: number;
    estimatedCommissionVnd: number;
    lowPerformerCount: number;
  };
  platformBreakdown: Array<{
    platform: string;
    clickCount: number;
    clickSharePercent: number;
    impressionCount: number;
    saveCount: number;
  }>;
  occasionBreakdown: Array<{
    occasion: string;
    clickCount: number;
    saveCount: number;
    impressionCount: number;
  }>;
  priceTierBreakdown: Array<{
    tier: CatalogPriceRange;
    label: string;
    clickCount: number;
    impressionCount: number;
    saveCount: number;
    percentage: number;
  }>;
  items: CatalogAnalyticsItem[];
  lowConversionItems: CatalogAnalyticsItem[];
  underperformingGifts: CatalogAnalyticsItem[];
}

export function computeRatePercent(numerator: number, denominator: number): number {
  if (!Number.isFinite(denominator) || denominator <= 0 || !Number.isFinite(numerator) || numerator <= 0) {
    return 0;
  }
  return Math.round((numerator / denominator) * 100 * 100) / 100;
}

export function isItemLowPerformer(item: {
  isActive: boolean;
  impressionCount: number;
  clickCount: number;
  saveCount: number;
}, minImpressions = 10): boolean {
  return (
    Boolean(item.isActive) &&
    Number(item.impressionCount) >= minImpressions &&
    Number(item.clickCount) === 0 &&
    Number(item.saveCount) === 0
  );
}

export async function recordCatalogImpressions(
  catalogItemIds: string[],
  txOrPool?: sql.Transaction | sql.ConnectionPool,
): Promise<{ updatedCount: number }> {
  if (!Array.isArray(catalogItemIds)) {
    throw Object.assign(new Error("Danh sách catalogItemIds không hợp lệ."), { statusCode: 400 });
  }
  if (catalogItemIds.length === 0) return { updatedCount: 0 };
  if (catalogItemIds.length > 50) {
    throw Object.assign(new Error("Tối đa 50 sản phẩm mỗi lần ghi nhận hiển thị."), { statusCode: 400 });
  }
  const normalizedIds: string[] = [];
  const seen = new Set<string>();
  for (const rawId of catalogItemIds) {
    if (typeof rawId !== "string" || !uuidRegex.test(rawId.trim())) {
      throw Object.assign(new Error("Mã sản phẩm catalogItemId không hợp lệ."), { statusCode: 400 });
    }
    const clean = rawId.trim().toLowerCase();
    if (!seen.has(clean)) {
      seen.add(clean);
      normalizedIds.push(clean);
    }
  }
  if (normalizedIds.length === 0) return { updatedCount: 0 };

  if (txOrPool) {
    const res = await txOrPool
      .request()
      .input("catalog_item_ids_json", sql.NVarChar(sql.MAX), JSON.stringify(normalizedIds))
      .execute("dbo.usp_RecordCatalogImpressions");
    return { updatedCount: Number(res.recordset?.[0]?.updated_count ?? 0) };
  }

  const pool = createCatalogPool();
  try {
    await pool.connect();
    const res = await pool
      .request()
      .input("catalog_item_ids_json", sql.NVarChar(sql.MAX), JSON.stringify(normalizedIds))
      .execute("dbo.usp_RecordCatalogImpressions");
    return { updatedCount: Number(res.recordset?.[0]?.updated_count ?? 0) };
  } finally {
    await pool.close();
  }
}

export async function getCatalogAnalytics(options?: {
  minImpressions?: number;
  timeframe?: string;
}): Promise<CatalogAnalyticsOverview> {
  const rawMin = options?.minImpressions ?? 10;
  if (!Number.isInteger(rawMin) || rawMin < 1 || rawMin > 100_000) {
    throw Object.assign(new Error("Ngưỡng minImpressions không hợp lệ."), { statusCode: 400 });
  }
  const minImpressions = rawMin;
  const rawTimeframe = String(options?.timeframe || "30D").toUpperCase();
  if (!["7D", "30D", "90D", "ALL"].includes(rawTimeframe)) {
    throw Object.assign(new Error("Khoảng thời gian timeframe không hợp lệ."), { statusCode: 400 });
  }
  const timeframe = rawTimeframe as AnalyticsTimeframe;

  const pool = createCatalogPool();
  try {
    await pool.connect();
    const rows = (
      await pool.request().query(`
        SELECT
          catalog_item_id,
          title,
          image_url,
          platform,
          provider,
          is_active,
          click_count,
          impression_count,
          save_count,
          price_estimate_vnd,
          price_range,
          occasion_tag,
          season_tag,
          created_at
        FROM dbo.CatalogGifts
        ORDER BY impression_count DESC, click_count DESC, created_at DESC
      `)
    ).recordset;

    const items: CatalogAnalyticsItem[] = rows.map(row => {
      const impressionCount = Number(row.impression_count) || 0;
      const clickCount = Number(row.click_count) || 0;
      const saveCount = Number(row.save_count) || 0;
      const isActive = Boolean(row.is_active);
      const priceEstimateVnd = row.price_estimate_vnd != null ? Number(row.price_estimate_vnd) : null;
      const priceVnd = priceEstimateVnd ?? 350_000;
      const priceRange = (row.price_range as CatalogPriceRange | null) ?? derivePriceRange(priceVnd);
      const ctrPercent = computeRatePercent(clickCount, impressionCount);
      const saveRatePercent = computeRatePercent(saveCount, impressionCount);
      const lowPerformer = isItemLowPerformer({ isActive, impressionCount, clickCount, saveCount }, minImpressions);

      return {
        id: row.catalog_item_id,
        catalogItemId: row.catalog_item_id,
        title: row.title,
        imageUrl: row.image_url ?? null,
        platform: String(row.platform || "SHOPEE").toUpperCase(),
        provider: row.provider ?? null,
        priceVnd,
        priceEstimateVnd,
        priceRange,
        occasionTag: row.occasion_tag ?? row.season_tag ?? null,
        isActive,
        isVisible: isActive,
        impressions: impressionCount,
        impressionCount,
        clicks: clickCount,
        clickCount,
        saves: saveCount,
        saveCount,
        ctrPercent,
        saveRatePercent,
        isLowPerformer: lowPerformer,
      };
    });

    const totalImpressions = items.reduce((sum, item) => sum + item.impressionCount, 0);
    const totalClicks = items.reduce((sum, item) => sum + item.clickCount, 0);
    const totalSaves = items.reduce((sum, item) => sum + item.saveCount, 0);
    const ctrPercent = computeRatePercent(totalClicks, totalImpressions);
    const saveRatePercent = computeRatePercent(totalSaves, totalImpressions);
    // Estimate affiliate commission (~5% conversion * ~35% commission or 17,500 VND / click weighted by item price)
    const estimatedCommissionVnd = items.reduce((sum, item) => {
      const unitCommission = Math.round((item.priceVnd || 350_000) * 0.05);
      return sum + item.clickCount * unitCommission;
    }, 0);

    const lowConversionItems = items.filter(item => item.isLowPerformer);

    // Platform breakdown (always include SHOPEE, LAZADA, TIKI plus any active platforms in DB)
    const platformMap = new Map<string, { clickCount: number; impressionCount: number; saveCount: number }>();
    for (const p of ["SHOPEE", "LAZADA", "TIKI"]) {
      platformMap.set(p, { clickCount: 0, impressionCount: 0, saveCount: 0 });
    }
    for (const item of items) {
      const key = item.platform || "OTHER";
      const existing = platformMap.get(key) || { clickCount: 0, impressionCount: 0, saveCount: 0 };
      existing.clickCount += item.clickCount;
      existing.impressionCount += item.impressionCount;
      existing.saveCount += item.saveCount;
      platformMap.set(key, existing);
    }
    const platformBreakdown = [...platformMap.entries()].map(([platform, stat]) => ({
      platform,
      clickCount: stat.clickCount,
      clickSharePercent: computeRatePercent(stat.clickCount, totalClicks),
      impressionCount: stat.impressionCount,
      saveCount: stat.saveCount,
    }));

    // Occasion breakdown
    const occasionMap = new Map<string, { clickCount: number; saveCount: number; impressionCount: number }>();
    for (const item of items) {
      const occasion = item.occasionTag?.trim() || "GENERAL";
      const stat = occasionMap.get(occasion) || { clickCount: 0, saveCount: 0, impressionCount: 0 };
      stat.clickCount += item.clickCount;
      stat.saveCount += item.saveCount;
      stat.impressionCount += item.impressionCount;
      occasionMap.set(occasion, stat);
    }
    const occasionBreakdown = [...occasionMap.entries()].map(([occasion, stat]) => ({
      occasion,
      clickCount: stat.clickCount,
      saveCount: stat.saveCount,
      impressionCount: stat.impressionCount,
    }));

    // Price tier breakdown
    const tierOrder: Array<{ tier: CatalogPriceRange; label: string }> = [
      { tier: "UNDER_300K", label: "Dưới 300k" },
      { tier: "FROM_300K_TO_1M", label: "300k - 1 triệu" },
      { tier: "OVER_1M", label: "Trên 1 triệu" },
    ];
    const tierStats = new Map<CatalogPriceRange, { clickCount: number; impressionCount: number; saveCount: number }>();
    for (const t of tierOrder) {
      tierStats.set(t.tier, { clickCount: 0, impressionCount: 0, saveCount: 0 });
    }
    for (const item of items) {
      const tier = item.priceRange || derivePriceRange(item.priceVnd) || "FROM_300K_TO_1M";
      const stat = tierStats.get(tier)!;
      stat.clickCount += item.clickCount;
      stat.impressionCount += item.impressionCount;
      stat.saveCount += item.saveCount;
    }
    const totalTierDenominator = totalClicks > 0 ? totalClicks : items.length;
    const priceTierBreakdown = tierOrder.map(({ tier, label }) => {
      const stat = tierStats.get(tier)!;
      const numerator = totalClicks > 0 ? stat.clickCount : items.filter(i => (i.priceRange || "FROM_300K_TO_1M") === tier).length;
      return {
        tier,
        label,
        clickCount: stat.clickCount,
        impressionCount: stat.impressionCount,
        saveCount: stat.saveCount,
        percentage: computeRatePercent(numerator, totalTierDenominator),
      };
    });

    return {
      timeframe,
      minImpressions,
      kpis: {
        totalImpressions,
        totalClicks,
        ctrPercent,
        totalSaves,
        saveRatePercent,
        estimatedCommissionVnd,
        lowPerformerCount: lowConversionItems.length,
      },
      platformBreakdown,
      occasionBreakdown,
      priceTierBreakdown,
      items,
      lowConversionItems,
      underperformingGifts: lowConversionItems,
    };
  } finally {
    await pool.close();
  }
}

export async function hideOrReplaceLowPerformers(input: {
  action?: string;
  catalogItemIds: string[];
  replacementItemId?: string | null;
}): Promise<{
  hiddenCount: number;
  hiddenItemIds: string[];
  activatedReplacementId: string | null;
}> {
  if (!input || typeof input !== "object") {
    throw Object.assign(new Error("Dữ liệu yêu cầu không hợp lệ."), { statusCode: 400 });
  }
  const action = String(input.action || "HIDE_LOW_PERFORMERS").toUpperCase();
  if (!["HIDE_LOW_PERFORMERS", "HIDE", "REPLACE"].includes(action)) {
    throw Object.assign(new Error("Hành động không hợp lệ."), { statusCode: 400 });
  }
  if (!Array.isArray(input.catalogItemIds) || input.catalogItemIds.length === 0 || input.catalogItemIds.length > 100) {
    throw Object.assign(new Error("Danh sách catalogItemIds cần ẩn không hợp lệ."), { statusCode: 400 });
  }
  const cleanIds: string[] = [];
  for (const id of input.catalogItemIds) {
    if (typeof id !== "string" || !uuidRegex.test(id.trim())) {
      throw Object.assign(new Error("Mã sản phẩm catalogItemId không hợp lệ."), { statusCode: 400 });
    }
    cleanIds.push(id.trim().toLowerCase());
  }
  let replacementId: string | null = null;
  if (input.replacementItemId != null && String(input.replacementItemId).trim() !== "") {
    if (typeof input.replacementItemId !== "string" || !uuidRegex.test(input.replacementItemId.trim())) {
      throw Object.assign(new Error("Mã sản phẩm thay thế replacementItemId không hợp lệ."), { statusCode: 400 });
    }
    replacementId = input.replacementItemId.trim().toLowerCase();
  }

  const pool = createCatalogPool();
  const tx = new sql.Transaction(pool);
  let active = false;
  try {
    await pool.connect();
    await tx.begin();
    active = true;

    let hiddenCount = 0;
    const hiddenItemIds: string[] = [];
    for (const id of new Set(cleanIds)) {
      const res = await tx
        .request()
        .input("id", sql.UniqueIdentifier, id)
        .query("UPDATE dbo.CatalogGifts SET is_active = 0, updated_at = SYSUTCDATETIME() WHERE catalog_item_id = @id");
      if ((res.rowsAffected?.[0] ?? 0) > 0) {
        hiddenCount += 1;
        hiddenItemIds.push(id);
      }
    }

    let activatedReplacementId: string | null = null;
    if (replacementId) {
      const repRes = await tx
        .request()
        .input("id", sql.UniqueIdentifier, replacementId)
        .query("UPDATE dbo.CatalogGifts SET is_active = 1, updated_at = SYSUTCDATETIME() WHERE catalog_item_id = @id");
      if ((repRes.rowsAffected?.[0] ?? 0) > 0) {
        activatedReplacementId = replacementId;
      }
    }

    await tx.commit();
    active = false;
    return { hiddenCount, hiddenItemIds, activatedReplacementId };
  } catch (error) {
    if (active) await tx.rollback();
    throw error;
  } finally {
    await pool.close();
  }
}
