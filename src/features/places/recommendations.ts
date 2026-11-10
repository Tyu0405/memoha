import sql from "mssql";
import { createCrmPool } from "../../server/db/pools.ts";
import {
  PublicPlace,
  PlaceRecommendationFilter,
  RecommendedPlaceItem,
  PlaceRecommendationsResponse,
} from "./types.ts";
import { formatRowVersion } from "./image.ts";
import { PlaceServiceError } from "./service.ts";

const TABOO_ALIAS_MAP: Record<string, string> = {
  "ruou": "ruou_bia",
  "rượu": "ruou_bia",
  "bia": "ruou_bia",
  "alcohol": "ruou_bia",
  "caffeine": "caffeine",
  "ca_phe": "caffeine",
  "cà_phê": "caffeine",
  "coffee": "caffeine",
  "on_ao": "on_ao",
  "on": "on_ao",
  "ồn": "on_ao",
  "ồn_ào": "on_ao",
  "nao_nhiet": "on_ao",
  "náo_nhiệt": "on_ao",
  "hai_san": "hai_san",
  "hải_sản": "hai_san",
  "seafood": "hai_san",
  "tom": "hai_san",
  "tôm": "hai_san",
  "cua": "hai_san",
  "sua": "sua",
  "sữa": "sua",
  "milk": "sua",
  "dairy": "sua",
  "dau_phong": "dau_phong",
  "đậu_phộng": "dau_phong",
  "lac": "dau_phong",
  "lạc": "dau_phong",
  "peanut": "dau_phong",
  "my_pham": "my_pham",
  "mỹ_phẩm": "my_pham",
  "nuoc_hoa": "nuoc_hoa",
  "nước_hoa": "nuoc_hoa",
};

const LIFESTYLE_VIBES_MAP: Record<string, string[]> = {
  TECH_MODERN: ["hien_dai", "cong_nghe", "toi_gian", "trai_nghiem"],
  WELLNESS_ORGANIC: ["thien_nhien", "thu_gian", "yen_tinh", "organic"],
  FASHION_BEAUTY: ["sang_trong", "checkin", "nghe_thuat", "rooftop"],
  HOME_DECOR: ["am_cung", "hoai_niem", "thu_cong"],
  BOOK_ART: ["thu_cong", "nghe_thuat", "hoai_niem", "ca_phe"],
  MINIMAL_PRACTICAL: ["toi_gian", "am_thuc", "tien_loi"],
  ACTIVE_SPORT: ["soi_dong", "trai_nghiem", "the_thao"],
};

export function canonicalizeTag(tag: string): string {
  const cleaned = tag.trim().toLowerCase().replace(/^#/, "").replace(/[\s-]+/g, "_");
  return TABOO_ALIAS_MAP[cleaned] || cleaned;
}

export function normalizeCity(city?: string): string | undefined {
  if (!city) return undefined;
  const c = city.trim().toLowerCase();
  if (c.includes("hà nội") || c.includes("ha noi") || c === "hn") return "Hà Nội";
  if (c.includes("hồ chí minh") || c.includes("ho chi minh") || c.includes("hcm") || c.includes("sài gòn") || c.includes("tp.hcm")) return "TP.HCM";
  if (c.includes("đà nẵng") || c.includes("da nang") || c === "dn") return "Đà Nẵng";
  return city.trim();
}

/**
 * Pure place ranking and filtering function.
 * 100% strict exclusion on user taboos.
 */
export function rankPlaces(
  places: PublicPlace[],
  filter: {
    city?: string;
    lifestyle?: string;
    budgetRange?: string;
    tabooTags?: string[];
  }
): { items: RecommendedPlaceItem[]; warnings: string[] } {
  const warnings: string[] = [];
  const targetCity = normalizeCity(filter.city);
  const userTaboos = new Set((filter.tabooTags || []).map(canonicalizeTag));
  const targetVibes = filter.lifestyle ? (LIFESTYLE_VIBES_MAP[filter.lifestyle] || []) : [];

  const healthTaboos = new Set(["hai_san", "sua", "dau_phong"]);
  const hasHealthTaboo = Array.from(userTaboos).some((t) => healthTaboos.has(t) || t.startsWith("di_ung_"));

  const eligible: { place: PublicPlace; score: number; reason: string }[] = [];

  for (const place of places) {
    if (targetCity && place.city !== targetCity) {
      continue;
    }

    const placeTaboos = (place.tabooTags || []).map(canonicalizeTag);
    const hasIntersection = placeTaboos.some((t) => userTaboos.has(t));
    if (hasIntersection) {
      continue;
    }

    if (hasHealthTaboo && (place.category === "RESTAURANT" || place.category === "CAFE")) {
      warnings.push("Chưa đủ thông tin để xác minh điều cần tránh; hãy xác nhận với đơn vị.");
      continue;
    }

    let score = 0;
    const reasons: string[] = [];

    // 1. Vibe overlap (0..60)
    const placeVibes = (place.vibeTags || []).map(canonicalizeTag);
    const matchedVibes = placeVibes.filter((v) => targetVibes.includes(v));
    if (matchedVibes.length > 0) {
      const vibeScore = Math.min(60, Math.round((matchedVibes.length / Math.max(1, targetVibes.length)) * 60));
      score += vibeScore;
      reasons.push("Không gian phù hợp lối sống");
    }

    // 2. Budget match (0..15)
    if (filter.budgetRange) {
      if (place.priceBand === filter.budgetRange) {
        score += 15;
        reasons.push("Mức giá đúng ngân sách mong muốn");
      } else if (place.priceBand === "FLEXIBLE") {
        score += 5;
      }
    }

    // 3. Featured tie-break (+10)
    if (place.isFeatured) {
      score += 10;
    }

    eligible.push({
      place,
      score,
      reason: reasons.length > 0 ? reasons.join(" • ") : "Địa điểm nổi bật được tuyển chọn",
    });
  }

  // Sort descending by score, then isFeatured, then placeId
  eligible.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (Number(b.place.isFeatured) !== Number(a.place.isFeatured)) {
      return Number(b.place.isFeatured) - Number(a.place.isFeatured);
    }
    return a.place.placeId.localeCompare(b.place.placeId);
  });

  const top3 = eligible.slice(0, 3).map((item) => ({
    ...item.place,
    matchScore: item.score,
    matchReason: item.reason,
  }));

  const dedupedWarnings = Array.from(new Set(warnings));
  if (top3.length === 0) {
    dedupedWarnings.push("NOT_ENOUGH_VERIFIED_PLACES");
  }

  return { items: top3, warnings: dedupedWarnings };
}

/**
 * Service to recommend places from dbo.CatalogPlaces
 */
export async function getPlaceRecommendations(
  userId: string | null,
  filter: PlaceRecommendationFilter
): Promise<PlaceRecommendationsResponse> {
  const pool = createCrmPool(); await pool.connect();
  let combinedTaboos = [...(filter.tabooTags || [])];

  // If relativeId provided and userId is present, look up relative tags under user context
  if (filter.relativeId && userId) {
    const req = pool.request();
    req.input("user_id", sql.VarChar(36), userId);
    req.input("relative_id", sql.UniqueIdentifier, filter.relativeId);

    const relRes = await req.query(`
      EXEC sys.sp_set_session_context @key=N'user_id', @value=@user_id;
      SELECT relative_id FROM dbo.Relatives WHERE relative_id = @relative_id AND user_id = @user_id AND is_hidden = 0;
      SELECT tag_type, tag_text, normalized_tag
      FROM dbo.RelativeTags
      WHERE relative_id = @relative_id AND user_id = @user_id;
      EXEC sys.sp_set_session_context @key=N'user_id', @value=NULL;
    `);

    const sets = relRes.recordsets as sql.IRecordSet<any>[];
    if (!sets[0] || sets[0].length === 0) {
      throw new PlaceServiceError("RELATIVE_NOT_FOUND", "Không tìm thấy người thân hoặc người thân đã ẩn.", 404);
    }

    if (sets[1]) {
      const tabooFromRel = sets[1]
        .filter((r: any) => r.tag_type === "TABOO")
        .map((r: any) => r.normalized_tag || r.tag_text);
      combinedTaboos = Array.from(new Set([...combinedTaboos, ...tabooFromRel]));
    }
  }

  // Load active catalog places
  const catReq = pool.request();
  const catRes = await catReq.query(`
    SELECT place_id, title, category, city, district, address, price_band,
           avg_price_vnd, price_note, vibe_tags, taboo_tags, summary, story_markdown,
           dishes_to_try, image_url, map_url, affiliate_booking_url, author_display_name,
           is_featured, updated_at, row_version
    FROM dbo.CatalogPlaces
    WHERE is_active = 1
  `);

  const places: PublicPlace[] = (catRes.recordset || []).map((row: any) => ({
    placeId: row.place_id,
    title: row.title,
    category: row.category,
    city: row.city,
    district: row.district,
    address: row.address,
    priceBand: row.price_band,
    avgPriceVnd: row.avg_price_vnd,
    priceNote: row.price_note,
    vibeTags: JSON.parse(row.vibe_tags || "[]"),
    tabooTags: JSON.parse(row.taboo_tags || "[]"),
    summary: row.summary,
    storyMarkdown: row.story_markdown,
    dishesToTry: row.dishes_to_try,
    imageUrl: row.image_url,
    mapUrl: row.map_url,
    bookingUrl: row.affiliate_booking_url,
    authorDisplayName: row.author_display_name,
    isFeatured: Boolean(row.is_featured),
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString(),
    version: formatRowVersion(row.row_version),
  }));

  return rankPlaces(places, {
    city: filter.city,
    lifestyle: filter.lifestyle,
    budgetRange: filter.budgetRange,
    tabooTags: combinedTaboos,
  });
}
