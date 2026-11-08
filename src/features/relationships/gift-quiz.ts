import { randomUUID } from "node:crypto";
import sql from "mssql";
import { withUserContext } from "../../server/db/tenant.ts";
import type {
  QuizAgeGroup,
  QuizBudgetRange,
  QuizInput,
  QuizLifestyle,
  QuizNearestOccasion,
  QuizRecommendationItem,
  QuizResultResponse,
} from "./gift-quiz-types.ts";

const VALID_AGE_GROUPS = new Set<QuizAgeGroup>([
  "UNDER_18",
  "AGE_18_25",
  "AGE_26_35",
  "AGE_36_50",
  "OVER_50",
]);

const VALID_LIFESTYLES = new Set<QuizLifestyle>([
  "TECH_MODERN",
  "WELLNESS_ORGANIC",
  "FASHION_BEAUTY",
  "HOME_DECOR",
  "BOOK_ART",
  "MINIMAL_PRACTICAL",
  "ACTIVE_SPORT",
]);

const VALID_BUDGET_RANGES = new Set<QuizBudgetRange>([
  "UNDER_300K",
  "FROM_300K_TO_1M",
  "OVER_1M",
  "FLEXIBLE",
]);

const VALID_OCCASIONS = new Set<QuizNearestOccasion>([
  "BIRTHDAY",
  "ANNIVERSARY",
  "WOMEN_DAY",
  "VALENTINE",
  "TET_HOLIDAY",
  "THANK_YOU",
  "SURPRISE",
]);

export const LIFESTYLE_TAG_MAP: Record<QuizLifestyle, string[]> = {
  TECH_MODERN: ["cong_nghe", "phu_kien_so", "do_dien_tu", "tien_ich"],
  WELLNESS_ORGANIC: [
    "cham_soc_suc_khoe",
    "tra",
    "thao_moc",
    "thu_gian",
    "nen_thom",
    "tinh_dau",
  ],
  FASHION_BEAUTY: [
    "my_pham",
    "nuoc_hoa",
    "thoi_trang",
    "phu_kien",
    "trang_suc",
    "cham_soc_da",
  ],
  HOME_DECOR: ["gia_dung", "trang_tri_nha_cua", "nau_an", "gom_su", "nen_thom"],
  BOOK_ART: ["sach", "van_phong_pham", "nghe_thuat", "thu_cong"],
  MINIMAL_PRACTICAL: ["thiet_thuc", "gia_dung", "binh_giu_nhiet", "phu_kien"],
  ACTIVE_SPORT: ["the_thao", "van_dong", "suc_khoe", "binh_giu_nhiet"],
};

export const LIFESTYLE_ADDED_TAGS: Record<QuizLifestyle, string[]> = {
  TECH_MODERN: ["#cong_nghe", "#phu_kien_so", "#tien_ich"],
  WELLNESS_ORGANIC: ["#thao_moc", "#thu_gian", "#cham_soc_suc_khoe"],
  FASHION_BEAUTY: ["#thoi_trang", "#my_pham", "#nuoc_hoa"],
  HOME_DECOR: ["#trang_tri_nha_cua", "#nen_thom", "#gia_dung"],
  BOOK_ART: ["#sach", "#van_phong_pham", "#nghe_thuat"],
  MINIMAL_PRACTICAL: ["#thiet_thuc", "#gia_dung", "#binh_giu_nhiet"],
  ACTIVE_SPORT: ["#the_thao", "#van_dong", "#suc_khoe"],
};

const AGE_LABELS: Record<QuizAgeGroup, string> = {
  UNDER_18: "Dưới 18 tuổi",
  AGE_18_25: "Độ tuổi 18–25",
  AGE_26_35: "Độ tuổi 26–35",
  AGE_36_50: "Độ tuổi 36–50",
  OVER_50: "Trên 50 tuổi",
};

const LIFESTYLE_LABELS: Record<QuizLifestyle, string> = {
  TECH_MODERN: "Đam mê công nghệ & thiết bị số",
  WELLNESS_ORGANIC: "Yêu sức khỏe & thảo mộc",
  FASHION_BEAUTY: "Gu thời trang & làm đẹp",
  HOME_DECOR: "Thích trang trí nhà & bếp",
  BOOK_ART: "Yêu sách vở & nghệ thuật",
  MINIMAL_PRACTICAL: "Gu tối giản & thiết thực",
  ACTIVE_SPORT: "Yêu thể thao & năng động",
};

const BUDGET_LABELS: Record<QuizBudgetRange, string> = {
  UNDER_300K: "Ngân sách dưới 300k",
  FROM_300K_TO_1M: "Ngân sách 300k–1tr",
  OVER_1M: "Ngân sách trên 1tr",
  FLEXIBLE: "Ngân sách linh hoạt",
};

const OCCASION_LABELS: Record<QuizNearestOccasion, string> = {
  BIRTHDAY: "Sinh nhật",
  ANNIVERSARY: "Kỷ niệm",
  WOMEN_DAY: "Ngày Phụ nữ (8/3, 20/10)",
  VALENTINE: "Valentine",
  TET_HOLIDAY: "Tết Cổ truyền",
  THANK_YOU: "Tri ân / Cảm ơn",
  SURPRISE: "Bất ngờ thường ngày",
};

export class QuizError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "QuizError";
    this.statusCode = statusCode;
  }
}

export function buildPreferencesSummary(input: QuizInput): string {
  const age = AGE_LABELS[input.ageGroup] || input.ageGroup;
  const life = LIFESTYLE_LABELS[input.lifestyle] || input.lifestyle;
  const bud = BUDGET_LABELS[input.budgetRange] || input.budgetRange;
  const occ = OCCASION_LABELS[input.nearestOccasion] || input.nearestOccasion;
  return `${age} · ${life} · ${bud} · Dịp ${occ}`;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function submitGiftQuiz(
  userId: string,
  relativeId: string,
  input: QuizInput
): Promise<QuizResultResponse> {
  const cleanRelId = relativeId?.trim();
  if (!cleanRelId || !UUID_REGEX.test(cleanRelId)) {
    throw new QuizError("relativeId không hợp lệ (yêu cầu định dạng UUID)", 400);
  }

  if (!VALID_AGE_GROUPS.has(input.ageGroup)) {
    throw new QuizError("ageGroup không hợp lệ", 400);
  }
  if (!VALID_LIFESTYLES.has(input.lifestyle)) {
    throw new QuizError("lifestyle không hợp lệ", 400);
  }
  if (!VALID_BUDGET_RANGES.has(input.budgetRange)) {
    throw new QuizError("budgetRange không hợp lệ", 400);
  }
  if (!VALID_OCCASIONS.has(input.nearestOccasion)) {
    throw new QuizError("nearestOccasion không hợp lệ", 400);
  }

  return withUserContext(userId, async (tx) => {
    // 1. Fetch relative
    const relRes = await tx
      .request()
      .input("userId", sql.VarChar(36), userId)
      .input("relativeId", sql.UniqueIdentifier, cleanRelId)
      .query(`
        SELECT TOP 1 relative_id, full_name, nickname, relationship_group, is_hidden
        FROM dbo.Relatives WITH (UPDLOCK, HOLDLOCK)
        WHERE user_id = @userId AND relative_id = @relativeId
      `);

    const rel = relRes.recordset[0];
    if (!rel || rel.is_hidden) {
      throw new QuizError("Người thân không tồn tại hoặc đã bị ẩn", 404);
    }

    const relGroup = rel.relationship_group || "Chung";

    // 2. Fetch relative TABOO tags to exclude
    const tabooRes = await tx
      .request()
      .input("userId", sql.VarChar(36), userId)
      .input("relativeId", sql.UniqueIdentifier, cleanRelId)
      .query(`
        SELECT normalized_tag, tag_text
        FROM dbo.RelativeTags
        WHERE user_id = @userId AND relative_id = @relativeId AND tag_type = 'TABOO'
      `);

    const tabooTags = new Set<string>();
    for (const r of tabooRes.recordset) {
      if (r.normalized_tag) tabooTags.add(r.normalized_tag.toLowerCase());
      if (r.tag_text) tabooTags.add(r.tag_text.replace(/^#/, "").toLowerCase());
    }

    // 3. Query active CatalogGifts
    const giftsRes = await tx.request().query(`
      SELECT
        catalog_item_id,
        title,
        description,
        image_url,
        platform,
        provider,
        price_estimate_vnd,
        price_range,
        occasion_tag,
        click_count,
        created_at
      FROM dbo.CatalogGifts
      WHERE is_active = 1
        AND link_health_status NOT IN ('OUT_OF_STOCK', 'LINK_BROKEN')
    `);

    // Fetch catalog tags
    const giftTagsRes = await tx.request().query(`
      SELECT catalog_item_id, normalized_tag, tag_text, tag_type
      FROM dbo.CatalogGiftTags
    `);
    const tagsByGiftId = new Map<string, string[]>();
    for (const r of giftTagsRes.recordset) {
      const gid = String(r.catalog_item_id).toLowerCase();
      if (!tagsByGiftId.has(gid)) tagsByGiftId.set(gid, []);
      if (r.normalized_tag) tagsByGiftId.get(gid)!.push(r.normalized_tag.toLowerCase());
      if (r.tag_text) tagsByGiftId.get(gid)!.push(r.tag_text.replace(/^#/, "").toLowerCase());
    }

    // Fetch catalog groups
    const giftGroupsRes = await tx.request().query(`
      SELECT catalog_item_id, relationship_group
      FROM dbo.CatalogGiftGroups
    `);
    const groupsByGiftId = new Map<string, Set<string>>();
    for (const r of giftGroupsRes.recordset) {
      const gid = String(r.catalog_item_id).toLowerCase();
      if (!groupsByGiftId.has(gid)) groupsByGiftId.set(gid, new Set());
      if (r.relationship_group) groupsByGiftId.get(gid)!.add(r.relationship_group.toLowerCase());
    }

    // Fetch active seasonal campaigns
    const campaignRes = await tx.request().query(`
      SELECT campaign_id, title, occasion_code, gift_ids_json
      FROM dbo.CatalogSeasonalCampaigns
      WHERE is_active = 1
    `);
    const campaignOccasions = new Set<string>();
    const campaignGiftIds = new Set<string>();
    for (const c of campaignRes.recordset) {
      if (c.occasion_code) campaignOccasions.add(c.occasion_code.toUpperCase());
      try {
        const ids = Array.isArray(c.gift_ids_json) ? c.gift_ids_json : JSON.parse(c.gift_ids_json || "[]");
        for (const id of ids) campaignGiftIds.add(String(id).toLowerCase());
      } catch {
        // ignore
      }
    }

    const lifestyleKeywords = LIFESTYLE_TAG_MAP[input.lifestyle] || [];
    const lifestyleLabel = LIFESTYLE_LABELS[input.lifestyle];
    const budgetLabel = BUDGET_LABELS[input.budgetRange];

    interface ScoredItem {
      item: QuizRecommendationItem;
      score: number;
      clickCount: number;
      createdAt: Date;
    }

    const scoredItems: ScoredItem[] = [];

    for (const g of giftsRes.recordset) {
      const gid = String(g.catalog_item_id).toLowerCase();
      const giftTags = tagsByGiftId.get(gid) || [];
      const giftGroups = groupsByGiftId.get(gid) || new Set();

      // Check TABOO: If any taboo tag matches, EXCLUDE
      let isTaboo = false;
      for (const t of giftTags) {
        if (tabooTags.has(t)) {
          isTaboo = true;
          break;
        }
      }
      if (isTaboo) continue;

      // 1. GroupScore (max 30)
      let groupScore = 10;
      if (giftGroups.has(relGroup.toLowerCase())) {
        groupScore = 30;
      } else if (giftGroups.has("chung") || giftGroups.size === 0) {
        groupScore = 18;
      }

      // 2. LifestyleTagScore (max 30)
      const titleDesc = `${g.title || ""} ${g.description || ""}`.toLowerCase();
      let matchCount = 0;
      for (const kw of lifestyleKeywords) {
        if (giftTags.includes(kw) || titleDesc.includes(kw.replace(/_/g, " "))) {
          matchCount++;
        }
      }
      let lifestyleScore = 5;
      if (matchCount >= 2) {
        lifestyleScore = 30;
      } else if (matchCount === 1) {
        lifestyleScore = 22;
      }

      // 3. BudgetScore (max 25)
      let budgetScore = 0;
      if (input.budgetRange === "FLEXIBLE" || g.price_range === input.budgetRange) {
        budgetScore = 25;
      } else if (!g.price_range) {
        budgetScore = 15;
      }

      // 4. OccasionScore (max 15)
      let occasionScore = 5;
      const occTagUpper = (g.occasion_tag || "").toUpperCase();
      if (
        occTagUpper === input.nearestOccasion ||
        campaignGiftIds.has(gid) ||
        campaignOccasions.has(input.nearestOccasion)
      ) {
        occasionScore = 15;
      }

      const totalScore = Math.min(100, groupScore + lifestyleScore + budgetScore + occasionScore);

      scoredItems.push({
        item: {
          catalogItemId: g.catalog_item_id,
          title: g.title,
          description: g.description,
          imageUrl: g.image_url,
          platform: g.platform || "SHOPEE",
          provider: g.provider || "Shopee Mall",
          priceEstimateVnd: g.price_estimate_vnd ?? null,
          priceRange: g.price_range ?? null,
          matchScore: totalScore,
          matchReason: `Khớp gu ${lifestyleLabel.split("&")[0].trim()} · ${budgetLabel}`,
        },
        score: totalScore,
        clickCount: g.click_count || 0,
        createdAt: new Date(g.created_at || 0),
      });
    }

    // Sort by score DESC, clickCount DESC, createdAt DESC
    scoredItems.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.clickCount !== a.clickCount) return b.clickCount - a.clickCount;
      return b.createdAt.getTime() - a.createdAt.getTime();
    });

    const recommendations = scoredItems.slice(0, 8).map((s) => s.item);

    // 4. Update dbo.Relatives
    const preferencesSummary = buildPreferencesSummary(input);
    await tx
      .request()
      .input("userId", sql.VarChar(36), userId)
      .input("relativeId", sql.UniqueIdentifier, cleanRelId)
      .input("ageGroup", sql.VarChar(24), input.ageGroup)
      .input("lifestyle", sql.VarChar(32), input.lifestyle)
      .input("budgetRange", sql.VarChar(24), input.budgetRange)
      .input("nearestOccasion", sql.VarChar(32), input.nearestOccasion)
      .input("summary", sql.NVarChar(1000), preferencesSummary)
      .query(`
        UPDATE dbo.Relatives
        SET quiz_age_group = @ageGroup,
            quiz_lifestyle = @lifestyle,
            quiz_budget_range = @budgetRange,
            quiz_nearest_occasion = @nearestOccasion,
            quiz_completed_at = SYSUTCDATETIME(),
            preferences_summary = @summary,
            updated_at = SYSUTCDATETIME()
        WHERE user_id = @userId AND relative_id = @relativeId
      `);

    // 5. Add up to 3 LIKE tags into dbo.RelativeTags
    const tagsToAdd = LIFESTYLE_ADDED_TAGS[input.lifestyle] || [];
    const addedTags: string[] = [];

    for (const tagText of tagsToAdd.slice(0, 3)) {
      const norm = tagText.replace(/^#/, "").toLowerCase().trim();
      const insertRes = await tx
        .request()
        .input("userId", sql.VarChar(36), userId)
        .input("relativeId", sql.UniqueIdentifier, cleanRelId)
        .input("tagText", sql.NVarChar(128), tagText)
        .input("normTag", sql.NVarChar(128), norm)
        .query(`
          IF NOT EXISTS (
            SELECT 1 FROM dbo.RelativeTags WITH (UPDLOCK, HOLDLOCK)
            WHERE user_id = @userId AND relative_id = @relativeId AND tag_type = 'LIKE' AND normalized_tag = @normTag
          )
          BEGIN
            INSERT INTO dbo.RelativeTags (tag_id, user_id, relative_id, tag_type, tag_text, normalized_tag, created_at)
            VALUES (NEWID(), @userId, @relativeId, 'LIKE', @tagText, @normTag, SYSUTCDATETIME());
            SELECT 1 AS inserted;
          END
          ELSE
          BEGIN
            SELECT 0 AS inserted;
          END
        `);
      addedTags.push(tagText);
    }

    return {
      relativeId: cleanRelId,
      preferencesSummary,
      addedTags,
      recommendations,
    };
  });
}
