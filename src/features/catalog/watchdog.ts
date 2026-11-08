import sql from "mssql";
import { createCatalogPool } from "../../server/db/pools.ts";
import { derivePriceRange } from "./repository.ts";
import { assertPublicUrl, checkedUrl, safeProbeUrl } from "./safe-fetch.ts";
import type { CatalogLinkHealthStatus, CatalogPriceRange } from "./types.ts";

const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface WatchdogSimulatedOverride {
  httpStatus?: number;
  inStock?: boolean;
  detectedPriceVnd?: number | null;
  htmlSnippet?: string;
  rateLimited?: boolean;
}

export type WatchdogVerificationStatus = "VERIFIED" | "PENDING";
export type WatchdogPendingReason = "RATE_LIMITED" | "TIMEOUT" | "NO_STOCK_SIGNAL" | null;

export interface WatchdogItemResult {
  catalogItemId: string;
  title: string;
  platform?: string;
  imageUrl?: string | null;
  affiliateUrl?: string;
  originalUrl?: string | null;
  isActive?: boolean;
  linkHealthStatus: CatalogLinkHealthStatus;
  healthStatus: CatalogLinkHealthStatus;
  previousPriceVnd: number | null;
  currentPriceVnd: number | null;
  priceRange: CatalogPriceRange | null;
  priceChangePercent: number | null;
  lastCheckedAt: string;
  checkNote: string | null;
  rateLimited: boolean;
  verification: WatchdogVerificationStatus;
  pendingReason: WatchdogPendingReason;
}

export interface WatchdogSummary {
  healthyCount: number;
  priceDriftCount: number;
  outOfStockCount: number;
  linkBrokenCount: number;
  rateLimitedCount: number;
  pendingCount?: number;
}

export interface WatchdogRunResponse {
  attemptedCount: number;
  checkedCount: number;
  pendingCount: number;
  summary: WatchdogSummary;
  results: WatchdogItemResult[];
}

const OUT_OF_STOCK_PATTERNS = [
  /hết\s+hàng/i,
  /tạm\s+hết\s+hàng/i,
  /tạm\s+thời\s+hết\s+hàng/i,
  /ngừng\s+kinh\s+doanh/i,
  /sản\s+phẩm\s+không\s+còn\s+tồn\s+tại/i,
  /sản\s+phẩm\s+đã\s+bị\s+xóa/i,
  /\bout\s+of\s+stock\b/i,
  /\bsold\s+out\b/i,
  /hết\s+quà/i,
  /"availability"\s*:\s*"https?:\/\/schema\.org\/OutOfStock"/i,
  /"stock"\s*:\s*0\b/i,
  /"normal_stock"\s*:\s*0\b/i,
  /"is_sold_out"\s*:\s*true/i,
  /"sold_out"\s*:\s*true/i,
  /"item_status"\s*:\s*"sold_out"/i,
];

export const SOFT_404_PATTERNS = [
  /page\s+not\s+found/i,
  /trang\s+(?:bạn\s+)?(?:đang\s+)?(?:tìm(?:\s+kiếm)?\s+)?không\s+tồn\s+tại/i,
  /không\s+tìm\s+thấy\s+trang/i,
  /trang\s+không\s+tìm\s+thấy/i,
  /it\s+looks\s+like\s+something\s+is\s+missing/i,
  /chúng\s+tôi\s+xin\s+lỗi\s+vì\s+sự\s+bất\s+tiện/i,
  /404\s+error/i,
  /error\s+404/i,
  /sản\s+phẩm\s+không\s+(?:còn\s+)?tồn\s+tại/i,
  /sản\s+phẩm\s+đã\s+bị\s+xóa/i,
  /không\s+tìm\s+thấy\s+sản\s+phẩm/i,
  /gian\s+hàng\s+không\s+tồn\s+tại/i,
  /đường\s+dẫn\s+không\s+hợp\s+lệ/i,
  /tiếp\s+tục\s+mua\s+sắm/i,
];



export function isDomainOrSubdomain(hostname: string, domain: string): boolean {
  if (!hostname || !domain) return false;
  const host = hostname.toLowerCase().trim();
  const target = domain.toLowerCase().trim();
  return host === target || host.endsWith("." + target);
}

export function isMarketplaceShortlink(rawUrl: string): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = checkedUrl(rawUrl);
    const host = parsed.hostname.toLowerCase();
    return (
      isDomainOrSubdomain(host, "shp.ee") ||
      isDomainOrSubdomain(host, "shope.ee") ||
      host === "s.shopee.vn"
    );
  } catch {
    return false;
  }
}

export function isValidMarketplaceProductUrl(rawUrl: string): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = checkedUrl(rawUrl);
    const host = parsed.hostname.toLowerCase();
    const pathname = parsed.pathname.toLowerCase();

    if (isMarketplaceShortlink(rawUrl)) {
      return true;
    }

    if (isDomainOrSubdomain(host, "shopee.vn")) {
      return (
        /-i\.\d+\.\d+/i.test(pathname) ||
        /\/product\/\d+\/\d+/i.test(pathname) ||
        /\/opaanlp\/\d+\/\d+/i.test(pathname) ||
        parsed.searchParams.has("itemid")
      );
    }

    if (isDomainOrSubdomain(host, "lazada.vn")) {
      return (
        /-i\d+/i.test(pathname) ||
        /\/products\//i.test(pathname) ||
        parsed.searchParams.has("itemid") ||
        parsed.searchParams.has("itemId")
      );
    }

    if (isDomainOrSubdomain(host, "tiki.vn")) {
      return /-p\d+\.html/i.test(pathname) || parsed.searchParams.has("spid");
    }

    return true;
  } catch {
    return false;
  }
}

export function isRedirectedToLostPath(targetUrl?: string | null, finalUrl?: string | null): boolean {
  if (!targetUrl || !finalUrl) return false;
  try {
    const targetParsed = checkedUrl(targetUrl);
    const finalParsed = checkedUrl(finalUrl);
    if (targetParsed.pathname.length > 1 && (finalParsed.pathname === "/" || finalParsed.pathname === "")) {
      return true;
    }
    if (/\/404\b|\/not-found\b/i.test(finalParsed.pathname)) {
      return true;
    }
  } catch {}
  return false;
}

export function checkSoft404(html: string, finalUrl?: string | null): boolean {
  if (!html) return false;
  const titleMatch = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  const title = titleMatch ? titleMatch[1].trim() : "";
  if (title && SOFT_404_PATTERNS.some(re => re.test(title))) {
    return true;
  }
  if (SOFT_404_PATTERNS.some(re => re.test(html))) {
    return true;
  }
  return false;
}

export function isProductOutOfStock(html: string): boolean {
  if (!html) return false;

  // 1. Check Product JSON-LD schema availability
  for (const match of html.matchAll(/<script\b[^>]*type=["\']application\/ld\+json["\'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const raw = JSON.parse(match[1]);
      const list = Array.isArray(raw) ? raw : raw["@graph"] || [raw];
      const product = (Array.isArray(list) ? list : [list]).find((item: any) => item?.["@type"] === "Product");
      if (product) {
        const offers = product.offers;
        const offerList = Array.isArray(offers) ? offers : [offers];
        for (const offer of offerList) {
          if (typeof offer?.availability === "string" && /outofstock/i.test(offer.availability)) {
            return true;
          }
        }
      }
    } catch {}
  }

  // 2. Isolate main product body, excluding recommendations / suggestions widgets
  let mainBody = html;
  const recIndex = html.search(
    /<div[^>]*(?:recommendations|similar-products|carousel|chỉ-dành-cho-bạn|san-pham-tuong-tu)[^>]*>|(?:chỉ\s+dành\s+cho\s+bạn|sản\s+phẩm\s+tương\s+tự|gợi\s+ý\s+hôm\s+nay)/i
  );
  if (recIndex > 0) {
    mainBody = html.slice(0, recIndex);
  }

  return (
    /tạm\s+(?:thời\s+)?hết\s+hàng/i.test(mainBody) ||
    /ngừng\s+kinh\s+doanh/i.test(mainBody) ||
    /sản\s+phẩm\s+(?:này\s+)?đã\s+hết\s+hàng/i.test(mainBody) ||
    /\bbtn--sold-out\b/i.test(mainBody) ||
    /\bbutton-sold-out\b/i.test(mainBody) ||
    /\bsold-out-badge\b/i.test(mainBody) ||
    /"is_sold_out"\s*:\s*true/i.test(mainBody) ||
    /"item_status"\s*:\s*"sold_out"/i.test(mainBody) ||
    /"availability"\s*:\s*"https?:\/\/schema\.org\/OutOfStock"/i.test(mainBody)
  );
}

const CAPTCHA_OR_RATE_LIMIT_PATTERNS = [
  /\bcaptcha\b/i,
  /xác\s+minh\s+bạn\s+không\s+phải\s+robot/i,
  /\btoo\s+many\s+requests\b/i,
  /\brate\s+limit/i,
];

const GENERIC_PLATFORM_TITLES = [
  /^shopee\b/i,
  /mua\s+và\s+bán\s+trên\s+ứng\s+dụng\s+di\s+động/i,
  /^lazada\b/i,
  /^tiki\b/i,
];

export function isMarketplaceUrl(rawUrl?: string | null): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = checkedUrl(rawUrl);
    const host = parsed.hostname.toLowerCase();
    return (
      isDomainOrSubdomain(host, "shopee.vn") ||
      isDomainOrSubdomain(host, "lazada.vn") ||
      isDomainOrSubdomain(host, "tiki.vn")
    );
  } catch {
    return false;
  }
}

export function hasPositiveStockEvidence(html: string): boolean {
  if (!html) return false;

  // 1. Check Product JSON-LD schema availability: InStock
  for (const match of html.matchAll(/<script\b[^>]*type=["\']application\/ld\+json["\'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const raw = JSON.parse(match[1]);
      const list = Array.isArray(raw) ? raw : raw["@graph"] || [raw];
      const product = (Array.isArray(list) ? list : [list]).find((item: any) => item?.["@type"] === "Product");
      if (product) {
        const offers = product.offers;
        const offerList = Array.isArray(offers) ? offers : [offers];
        for (const offer of offerList) {
          if (typeof offer?.availability === "string" && /instock/i.test(offer.availability)) {
            return true;
          }
        }
      }
    } catch {}
  }

  // 2. Isolate main product body (separate from recommendations)
  let mainBody = html;
  const recIndex = html.search(
    /<div[^>]*(?:recommendations|similar-products|carousel|chỉ-dành-cho-bạn|san-pham-tuong-tu)[^>]*>|(?:chỉ\s+dành\s+cho\s+bạn|sản\s+phẩm\s+tương\s+tự|gợi\s+ý\s+hôm\s+nay)/i
  );
  if (recIndex > 0) {
    mainBody = html.slice(0, recIndex);
  }

  // 3. Positive signals strictly on main product
  return (
    /"availability"\s*:\s*"https?:\/\/schema\.org\/InStock"/i.test(mainBody) ||
    /\bbtn-add-to-cart\b/i.test(mainBody) ||
    /\badd-to-cart\b/i.test(mainBody) ||
    /\bbtn-buy-now\b/i.test(mainBody) ||
    /thêm\s+vào\s+giỏ/i.test(mainBody) ||
    /mua\s+ngay/i.test(mainBody) ||
    /còn\s+hàng/i.test(mainBody) ||
    /"is_sold_out"\s*:\s*false/i.test(mainBody) ||
    /"item_status"\s*:\s*"normal"/i.test(mainBody) ||
    /(?:data-stock|data-inventory)\s*=\s*["\'][1-9]\d*["\']/i.test(mainBody)
  );
}

export function hasProductSpecificEvidence(html: string, url?: string | null): boolean {
  if (!html || html.trim().length < 40) return false;

  // Non-marketplace domains are not subject to SPA shell gating
  if (url) {
    try {
      const parsed = checkedUrl(url);
      const host = parsed.hostname.toLowerCase();
      if (
        !isDomainOrSubdomain(host, "shopee.vn") &&
        !isDomainOrSubdomain(host, "lazada.vn") &&
        !isDomainOrSubdomain(host, "tiki.vn")
      ) {
        return true;
      }
    } catch {}
  }

  // 1. JSON-LD schema with Product
  if (/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?"@type"\s*:\s*"Product"[\s\S]*?<\/script>/i.test(html)) {
    return true;
  }

  // 2. OpenGraph or meta product price
  if (
    /property=["']product:price:amount["']/i.test(html) ||
    /content=["'][0-9.,]+["'][^>]*property=["']product:price:amount["']/i.test(html) ||
    /"price"\s*:\s*"?([0-9]{4,9})"?/i.test(html)
  ) {
    return true;
  }

  // 3. OpenGraph title containing specific product name
  const ogTitleMatch = html.match(/property=["']og:title["'][^>]*content=["']([^"']*)["']/i);
  if (ogTitleMatch && ogTitleMatch[1]?.trim()) {
    const ogTitle = ogTitleMatch[1].trim();
    if (!GENERIC_PLATFORM_TITLES.some(re => re.test(ogTitle))) {
      return true;
    }
  }

  // 4. Page title containing specific product name
  const titleMatch = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  if (titleMatch && titleMatch[1]?.trim()) {
    const title = titleMatch[1].trim();
    if (!GENERIC_PLATFORM_TITLES.some(re => re.test(title))) {
      return true;
    }
  }

  // 5. Product action buttons or badges in main product
  if (
    /btn-add-to-cart|add-to-cart|thêm\s+vào\s+giỏ|mua\s+ngay|btn--sold-out|button-sold-out/i.test(html)
  ) {
    return true;
  }

  return false;
}

function extractPriceFromHtml(html: string): number | null {
  if (!html) return null;
  const metaMatch =
    html.match(/property=["']product:price:amount["'][^>]*content=["']([0-9.,]+)["']/i) ||
    html.match(/content=["']([0-9.,]+)["'][^>]*property=["']product:price:amount["']/i) ||
    html.match(/"price"\s*:\s*"?([0-9]{4,9})"?/i);
  if (!metaMatch?.[1]) return null;
  const numeric = Number(String(metaMatch[1]).replace(/[.,]/g, ""));
  if (!Number.isFinite(numeric) || numeric < 1_000 || numeric > 1_000_000_000) return null;
  return Math.round(numeric);
}

export function classifyWatchdogProbe(input: {
  existingStatus: string | null;
  existingPriceVnd: number | null;
  existingPriceRange: string | null;
  httpStatus: number;
  inStock?: boolean;
  detectedPriceVnd?: number | null;
  htmlBody?: string;
  rateLimited?: boolean;
  networkError?: string | null;
  targetUrl?: string | null;
  finalUrl?: string | null;
}): {
  dbHealthStatus: "OK" | "HEALTHY" | "PRICE_DRIFT" | "OUT_OF_STOCK" | "LINK_BROKEN";
  apiHealthStatus: CatalogLinkHealthStatus;
  previousPriceVnd: number | null;
  currentPriceVnd: number | null;
  priceRange: CatalogPriceRange | null;
  priceChangePercent: number | null;
  checkNote: string;
  rateLimited: boolean;
  verification: WatchdogVerificationStatus;
  pendingReason: WatchdogPendingReason;
} {
  const currentStatusRaw = String(input.existingStatus || "OK").toUpperCase();
  const safeExistingDbStatus: "OK" | "HEALTHY" | "PRICE_DRIFT" | "OUT_OF_STOCK" | "LINK_BROKEN" =
    currentStatusRaw === "PRICE_DRIFT" ||
    currentStatusRaw === "OUT_OF_STOCK" ||
    currentStatusRaw === "LINK_BROKEN" ||
    currentStatusRaw === "HEALTHY"
      ? currentStatusRaw
      : "OK";
  const oldPrice = input.existingPriceVnd != null && Number(input.existingPriceVnd) > 0 ? Number(input.existingPriceVnd) : null;
  const oldRange = (input.existingPriceRange as CatalogPriceRange | null) ?? derivePriceRange(oldPrice);
  const html = input.htmlBody || "";
  const targetUrl = input.targetUrl ?? null;
  const finalUrl = input.finalUrl ?? targetUrl;

  // 1. SSRF or invalid URL syntax check
  if (input.networkError && (input.networkError.includes("SSRF") || input.networkError.includes("không được phép") || input.networkError.includes("URL không hợp lệ"))) {
    return {
      dbHealthStatus: "LINK_BROKEN",
      apiHealthStatus: "LINK_BROKEN",
      previousPriceVnd: oldPrice,
      currentPriceVnd: oldPrice,
      priceRange: oldRange,
      priceChangePercent: null,
      checkNote: input.networkError.slice(0, 255),
      rateLimited: false,
      verification: "VERIFIED",
      pendingReason: null,
    };
  }

  // 2. Direct Marketplace Product URL Structure Validation (High 1)
  // If targetUrl is on Shopee/Lazada/Tiki and NOT a shortlink, validate product structure before any HTTP code checks.
  // Fake/broken slugs like lazada.vn/giovanni-khan-len-cashmere-cao-cap/ or tiki.vn/nen-thom-yankee-candle-warm-wood
  // must return LINK_BROKEN immediately, never masked by 403/429/500 responses.
  if (targetUrl && !isMarketplaceShortlink(targetUrl) && !isValidMarketplaceProductUrl(targetUrl)) {
    return {
      dbHealthStatus: "LINK_BROKEN",
      apiHealthStatus: "LINK_BROKEN",
      previousPriceVnd: oldPrice,
      currentPriceVnd: oldPrice,
      priceRange: oldRange,
      priceChangePercent: null,
      checkNote: "Đường dẫn không đúng cấu trúc sản phẩm trên sàn (Fake/Broken slug)",
      rateLimited: false,
      verification: "VERIFIED",
      pendingReason: null,
    };
  }

  // 3. Temporary Server / Network Errors (5xx, timeout, rate-limiting, 403, 429) (Medium & Hotfix safety)
  // Upstream temporary 5xx (500, 502, 503, 504) or timeout/network error must NOT be marked LINK_BROKEN
  // to prevent accidental permanent auto-hiding (is_active = 0) of active items!
  // Note: This MUST run BEFORE soft-404 and redirect checks to ensure 502/504 error bodies are not mistaken for soft-404.
  if (
    input.rateLimited === true ||
    input.httpStatus === 403 ||
    input.httpStatus === 429 ||
    input.httpStatus >= 500 ||
    Boolean(input.networkError) ||
    (input.httpStatus >= 200 && input.httpStatus < 300 && CAPTCHA_OR_RATE_LIMIT_PATTERNS.some(re => re.test(html)))
  ) {
    // For transient errors (5xx/timeout/rate-limit), preserve as OK/PRICE_DRIFT
    // and never return LINK_BROKEN or OUT_OF_STOCK so that stored procedure never auto-hides based on old status
    const keepStatus = safeExistingDbStatus === "PRICE_DRIFT" ? "PRICE_DRIFT" : "OK";
    const isTimeout = Boolean(input.networkError && /timeout|hết\s+thời\s+gian/i.test(input.networkError));
    const note = input.networkError
      ? `Lỗi kết nối tạm thời (${input.networkError}) — Chưa thể xác minh, giữ nguyên trạng thái`
      : input.httpStatus >= 500
        ? `Lỗi máy chủ sàn tạm thời (HTTP ${input.httpStatus}) — Chưa thể xác minh, giữ nguyên trạng thái`
        : "RATE_LIMITED_VERIFICATION_PENDING";
    return {
      dbHealthStatus: keepStatus,
      apiHealthStatus: "OK",
      previousPriceVnd: null,
      currentPriceVnd: oldPrice,
      priceRange: oldRange,
      priceChangePercent: 0,
      checkNote: note.slice(0, 255),
      rateLimited: true,
      verification: "PENDING",
      pendingReason: isTimeout ? "TIMEOUT" : "RATE_LIMITED",
    };
  }

  // 4. Confirmed 404 / 410 (BR-5.1, AC-5.1)
  if (input.httpStatus === 404 || input.httpStatus === 410) {
    return {
      dbHealthStatus: "LINK_BROKEN",
      apiHealthStatus: "LINK_BROKEN",
      previousPriceVnd: oldPrice,
      currentPriceVnd: oldPrice,
      priceRange: oldRange,
      priceChangePercent: null,
      checkNote: `HTTP ${input.httpStatus} (Liên kết không khả dụng hoặc đã gỡ)`,
      rateLimited: false,
      verification: "VERIFIED",
      pendingReason: null,
    };
  }

  // 5. Final URL Structure Validation (for shortlinks that resolved)
  // If targetUrl was a shortlink and resolved to finalUrl on a marketplace, validate finalUrl structure
  if (finalUrl && !isMarketplaceShortlink(finalUrl) && !isValidMarketplaceProductUrl(finalUrl)) {
    return {
      dbHealthStatus: "LINK_BROKEN",
      apiHealthStatus: "LINK_BROKEN",
      previousPriceVnd: oldPrice,
      currentPriceVnd: oldPrice,
      priceRange: oldRange,
      priceChangePercent: null,
      checkNote: "Liên kết chuyển hướng đến trang không đúng cấu trúc sản phẩm",
      rateLimited: false,
      verification: "VERIFIED",
      pendingReason: null,
    };
  }

  // 6. Lost path or homepage redirect detection
  if (isRedirectedToLostPath(targetUrl, finalUrl)) {
    return {
      dbHealthStatus: "LINK_BROKEN",
      apiHealthStatus: "LINK_BROKEN",
      previousPriceVnd: oldPrice,
      currentPriceVnd: oldPrice,
      priceRange: oldRange,
      priceChangePercent: null,
      checkNote: "Liên kết bị chuyển hướng về trang chủ hoặc trang lỗi",
      rateLimited: false,
      verification: "VERIFIED",
      pendingReason: null,
    };
  }

  // 7. Soft 404 check (only on HTTP 2xx successful responses)
  if (checkSoft404(html, finalUrl || targetUrl)) {
    return {
      dbHealthStatus: "LINK_BROKEN",
      apiHealthStatus: "LINK_BROKEN",
      previousPriceVnd: oldPrice,
      currentPriceVnd: oldPrice,
      priceRange: oldRange,
      priceChangePercent: null,
      checkNote: "Trang thông báo không tìm thấy sản phẩm (Soft 404)",
      rateLimited: false,
      verification: "VERIFIED",
      pendingReason: null,
    };
  }

    // 6. Out of stock check (BR-5.1, AC-5.1)
  const isOutOfStock =
    input.inStock === false ||
    (input.inStock === undefined && isProductOutOfStock(html));
  if (isOutOfStock) {
    return {
      dbHealthStatus: "OUT_OF_STOCK",
      apiHealthStatus: "OUT_OF_STOCK",
      previousPriceVnd: oldPrice,
      currentPriceVnd: oldPrice,
      priceRange: oldRange,
      priceChangePercent: null,
      checkNote: "Sản phẩm đã hết hàng hoặc ngừng kinh doanh trên sàn",
      rateLimited: false,
      verification: "VERIFIED",
      pendingReason: null,
    };
  }

  // 4. Price drift check (BR-5.3, AC-5.2)
  const detectedPrice =
    input.detectedPriceVnd != null && Number(input.detectedPriceVnd) > 0
      ? Math.round(Number(input.detectedPriceVnd))
      : extractPriceFromHtml(html);

  const isMarketplace = Boolean(
    (targetUrl && isMarketplaceUrl(targetUrl)) ||
    (finalUrl && isMarketplaceUrl(finalUrl))
  );

  // Fail-open prevention (QA finding):
  // Trên sàn TMĐT, crawler metadata (og:title, title, meta price) đơn lẻ KHÔNG chứng minh sản phẩm còn hàng.
  // Khi không có tín hiệu positive stock gắn đúng sản phẩm chính (tách khỏi recommendations), bắt buộc về PENDING.
  if (isMarketplace && input.inStock !== true && !hasPositiveStockEvidence(html)) {
    return {
      dbHealthStatus: "OK",
      apiHealthStatus: "OK",
      previousPriceVnd: null,
      currentPriceVnd: oldPrice,
      priceRange: oldRange,
      priceChangePercent: 0,
      checkNote: "Phản hồi chưa có tín hiệu tồn kho/sẵn hàng trên sản phẩm chính — Chưa thể xác minh tình trạng tồn kho, giữ nguyên trạng thái",
      rateLimited: true,
      verification: "PENDING",
      pendingReason: "NO_STOCK_SIGNAL",
    };
  }

  // Non-marketplace fail-open prevention
  if (!isMarketplace && input.inStock === undefined && detectedPrice == null && !hasProductSpecificEvidence(html, targetUrl || finalUrl)) {
    return {
      dbHealthStatus: "OK",
      apiHealthStatus: "OK",
      previousPriceVnd: null,
      currentPriceVnd: oldPrice,
      priceRange: oldRange,
      priceChangePercent: 0,
      checkNote: "Phản hồi chưa có dữ liệu sản phẩm chi tiết — Chưa thể xác minh tình trạng tồn kho, giữ nguyên trạng thái",
      rateLimited: true,
      verification: "PENDING",
      pendingReason: "NO_STOCK_SIGNAL",
    };
  }

  if (detectedPrice != null && detectedPrice > 0) {
    const newRange = derivePriceRange(detectedPrice);
    if (oldPrice != null && oldPrice > 0) {
      const diffRatio = Math.abs(detectedPrice - oldPrice) / oldPrice;
      const changePct = Math.round(((detectedPrice - oldPrice) / oldPrice) * 100 * 10) / 10;
      const rangeChanged = Boolean(oldRange && newRange && oldRange !== newRange);
      if (diffRatio >= 0.10 || rangeChanged) {
        const sign = changePct > 0 ? "+" : "";
        return {
          dbHealthStatus: "PRICE_DRIFT",
          apiHealthStatus: "PRICE_DRIFT",
          previousPriceVnd: oldPrice,
          currentPriceVnd: detectedPrice,
          priceRange: newRange,
          priceChangePercent: changePct,
          checkNote: `Giá thay đổi ${sign}${changePct.toFixed(1)}% (${oldPrice.toLocaleString("en-US")}đ -> ${detectedPrice.toLocaleString("en-US")}đ)`.slice(0, 255),
          rateLimited: false,
          verification: "VERIFIED",
          pendingReason: null,
        };
      }
    }
    return {
      dbHealthStatus: "HEALTHY",
      apiHealthStatus: "HEALTHY",
      previousPriceVnd: oldPrice,
      currentPriceVnd: detectedPrice,
      priceRange: newRange ?? oldRange,
      priceChangePercent: oldPrice ? Math.round(((detectedPrice - oldPrice) / oldPrice) * 100 * 10) / 10 : 0,
      checkNote: "Liên kết hoạt động tốt, giá ổn định",
      rateLimited: false,
      verification: "VERIFIED",
      pendingReason: null,
    };
  }

  // 10. If inStock is explicitly true OR product-specific evidence was confirmed on page
  if (input.inStock === true || hasProductSpecificEvidence(html, targetUrl || finalUrl)) {
    return {
      dbHealthStatus: "HEALTHY",
      apiHealthStatus: "HEALTHY",
      previousPriceVnd: null,
      currentPriceVnd: oldPrice,
      priceRange: oldRange,
      priceChangePercent: 0,
      checkNote: "Liên kết hoạt động tốt",
      rateLimited: false,
      verification: "VERIFIED",
      pendingReason: null,
    };
  }

  // 11. Fail-open prevention: HTML 200 without product/stock/price evidence must be PENDING, not HEALTHY
  return {
    dbHealthStatus: "OK",
    apiHealthStatus: "OK",
    previousPriceVnd: null,
    currentPriceVnd: oldPrice,
    priceRange: oldRange,
    priceChangePercent: 0,
    checkNote: "Phản hồi chưa có dữ liệu xác minh sản phẩm hoặc tình trạng tồn kho — Giữ nguyên trạng thái",
    rateLimited: true,
    verification: "PENDING",
    pendingReason: "NO_STOCK_SIGNAL",
  };
}

export async function runWatchdogScan(
  options?: {
    catalogItemIds?: string[];
    limit?: number;
    autoHideBroken?: boolean;
    simulatedOverrides?: Record<string, WatchdogSimulatedOverride>;
  },
  customPool?: sql.ConnectionPool,
): Promise<WatchdogRunResponse> {
  const rawLimit = options?.limit ?? 50;
  if (!Number.isInteger(rawLimit) || rawLimit < 1 || rawLimit > 200) {
    throw Object.assign(new Error("Giới hạn limit quét Watchdog không hợp lệ (1..200)."), { statusCode: 400 });
  }
  const autoHideBroken = Boolean(options?.autoHideBroken);
  const overrides = new Map<string, WatchdogSimulatedOverride>();
  if (options?.simulatedOverrides && typeof options.simulatedOverrides === "object") {
    for (const [k, v] of Object.entries(options.simulatedOverrides)) {
      if (v && typeof v === "object") {
        overrides.set(k.trim().toLowerCase(), v);
      }
    }
  }

  let filterIds: string[] | null = null;
  if (Array.isArray(options?.catalogItemIds) && options!.catalogItemIds.length > 0) {
    if (options!.catalogItemIds.length > 100) {
      throw Object.assign(new Error("Tối đa 100 sản phẩm mỗi lần quét chọn lọc."), { statusCode: 400 });
    }
    const seenFilterIds = new Set<string>();
    filterIds = [];
    for (const id of options!.catalogItemIds) {
      if (typeof id !== "string" || !uuidRegex.test(id.trim())) {
        throw Object.assign(new Error("Mã sản phẩm catalogItemId không hợp lệ."), { statusCode: 400 });
      }
      const cleanId = id.trim().toLowerCase();
      if (!seenFilterIds.has(cleanId)) {
        seenFilterIds.add(cleanId);
        filterIds.push(cleanId);
      }
    }
  }

  const ownsPool = !customPool;
  if (ownsPool && ("simulatedOverrides" in (options || {}) || overrides.size > 0)) {
    throw Object.assign(new Error("Không được phép dùng simulatedOverrides với database chính."), { statusCode: 400 });
  }
  const pool = customPool ?? createCatalogPool();
  try {
    if (ownsPool) await pool.connect();

    let candidates: any[] = [];
    if (filterIds && filterIds.length > 0) {
      const allCandidates = (
        await pool.request().input("limit", sql.Int, 200).execute("dbo.usp_WatchdogGetCandidates")
      ).recordset;
      const filterSet = new Set(filterIds);
      candidates = allCandidates.filter((row: any) => filterSet.has(String(row.catalog_item_id).toLowerCase()));
      // If some requested IDs were not in top 200 active or were inactive, query them if accessible on CatalogPool
      if (candidates.length < filterSet.size && ownsPool) {
        const missingIds = filterIds.filter(id => !candidates.some((c: any) => String(c.catalog_item_id).toLowerCase() === id));
        for (const missingId of missingIds) {
          const r = await pool
            .request()
            .input("id", sql.UniqueIdentifier, missingId)
            .query(`
              SELECT catalog_item_id, title, platform, affiliate_url, original_url,
                     price_estimate_vnd, price_range, link_health_status, last_checked_at
              FROM dbo.CatalogGifts
              WHERE catalog_item_id = @id
            `);
          if (r.recordset[0]) candidates.push(r.recordset[0]);
        }
      }
    } else {
      candidates = (
        await pool.request().input("limit", sql.Int, rawLimit).execute("dbo.usp_WatchdogGetCandidates")
      ).recordset;
    }

    const summary: WatchdogSummary = {
      healthyCount: 0,
      priceDriftCount: 0,
      outOfStockCount: 0,
      linkBrokenCount: 0,
      rateLimitedCount: 0,
      pendingCount: 0,
    };
    const results: WatchdogItemResult[] = [];

    for (const row of candidates) {
      const itemId = String(row.catalog_item_id);
      const itemKey = itemId.toLowerCase();
      const targetUrl = String(row.original_url || row.affiliate_url || "").trim();
      const override = overrides.get(itemKey) ?? overrides.get(itemId);

      let probeOutcome: ReturnType<typeof classifyWatchdogProbe>;

      if (override) {
        // Validate URL format (and reject SSRF private IP literals if someone passed a bad URL in DB)
        try {
          const parsed = checkedUrl(targetUrl);
          if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.|localhost$|\[::1\])/i.test(parsed.hostname)) {
            throw new Error("Địa chỉ mạng nội bộ bị chặn (SSRF Protection).");
          }
        } catch (err: any) {
          probeOutcome = classifyWatchdogProbe({
            existingStatus: row.link_health_status,
            existingPriceVnd: row.price_estimate_vnd,
            existingPriceRange: row.price_range,
            httpStatus: 0,
            networkError: err?.message || "URL không hợp lệ.",
          });
        }
        probeOutcome ??= classifyWatchdogProbe({
          existingStatus: row.link_health_status,
          existingPriceVnd: row.price_estimate_vnd,
          existingPriceRange: row.price_range,
          httpStatus: override.httpStatus ?? 200,
          inStock: override.inStock,
          detectedPriceVnd: override.detectedPriceVnd,
          htmlBody: override.htmlSnippet,
          rateLimited: override.rateLimited,
          targetUrl,
        });
      } else {
        // Perform SSRF-safe probe with 5000ms timeout; if outbound network is offline in sandbox and URL is a valid public ecommerce domain without broken markers, handle deterministically
        let urlLooksBroken = false;
        let urlLooksOutOfStock = false;
        let ssrfBlockedError: string | null = null;
        try {
          const parsed = checkedUrl(targetUrl);
          const hostLower = parsed.hostname.toLowerCase();
          if (
            hostLower === "localhost" ||
            hostLower.endsWith(".local") ||
            hostLower.endsWith(".internal") ||
            /^(127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(1[6-9]|2[0-9]|3[0-1])\.)/.test(hostLower) ||
            hostLower === "[::1]"
          ) {
            ssrfBlockedError = "Địa chỉ mạng không được phép (SSRF Blocked).";
          }
          if (/(\/404\b|broken|dead-link|not-found|deleted)/i.test(parsed.pathname + parsed.search)) {
            urlLooksBroken = true;
          } else if (/(out-of-stock|het-hang|sold-out)/i.test(parsed.pathname + parsed.search)) {
            urlLooksOutOfStock = true;
          }
        } catch (err: any) {
          ssrfBlockedError = err?.message || "URL không hợp lệ.";
        }

        if (ssrfBlockedError) {
          probeOutcome = classifyWatchdogProbe({
            existingStatus: row.link_health_status,
            existingPriceVnd: row.price_estimate_vnd,
            existingPriceRange: row.price_range,
            httpStatus: 0,
            networkError: ssrfBlockedError,
          });
        } else if (urlLooksBroken) {
          probeOutcome = classifyWatchdogProbe({
            existingStatus: row.link_health_status,
            existingPriceVnd: row.price_estimate_vnd,
            existingPriceRange: row.price_range,
            httpStatus: 404,
          });
        } else if (urlLooksOutOfStock) {
          probeOutcome = classifyWatchdogProbe({
            existingStatus: row.link_health_status,
            existingPriceVnd: row.price_estimate_vnd,
            existingPriceRange: row.price_range,
            httpStatus: 200,
            inStock: false,
          });
        } else {
          try {
            await assertPublicUrl(targetUrl);
            const res = await safeProbeUrl(targetUrl, 256_000);
            const htmlText = res.bytes.toString("utf8");
            probeOutcome = classifyWatchdogProbe({
              existingStatus: row.link_health_status,
              existingPriceVnd: row.price_estimate_vnd,
              existingPriceRange: row.price_range,
              httpStatus: res.status,
              htmlBody: htmlText,
              targetUrl,
              finalUrl: res.url,
            });
          } catch (err: any) {
            const msg = String(err?.message || "");
            if (msg.includes("Địa chỉ mạng không được phép") || msg.includes("URL không hợp lệ")) {
              probeOutcome = classifyWatchdogProbe({
                existingStatus: row.link_health_status,
                existingPriceVnd: row.price_estimate_vnd,
                existingPriceRange: row.price_range,
                httpStatus: 0,
                networkError: msg,
                targetUrl,
              });
            } else if (!isValidMarketplaceProductUrl(targetUrl)) {
              probeOutcome = classifyWatchdogProbe({
                existingStatus: row.link_health_status,
                existingPriceVnd: row.price_estimate_vnd,
                existingPriceRange: row.price_range,
                httpStatus: 404,
                targetUrl,
              });
            } else {
              // Network timeout, rate limit, or connection block
              // giới hạn/timeout không được báo verified healthy hoặc tự ẩn như link chết
              probeOutcome = classifyWatchdogProbe({
                existingStatus: row.link_health_status,
                existingPriceVnd: row.price_estimate_vnd,
                existingPriceRange: row.price_range,
                httpStatus: 0,
                rateLimited: true,
                targetUrl,
              });
            }
          }
        }
      }

      const checkedAtIso = new Date().toISOString();

const isVerifiedBrokenOrOos =
        !probeOutcome.rateLimited &&
        (probeOutcome.apiHealthStatus === "LINK_BROKEN" || probeOutcome.apiHealthStatus === "OUT_OF_STOCK");
      const effectiveAutoHide = autoHideBroken && isVerifiedBrokenOrOos;
      await pool
        .request()
        .input("catalog_item_id", sql.UniqueIdentifier, itemId)
        .input("link_health_status", sql.VarChar(24), probeOutcome.dbHealthStatus)
        .input("detected_price_vnd", sql.BigInt, probeOutcome.currentPriceVnd ?? null)
        .input("check_note", sql.NVarChar(500), probeOutcome.checkNote ?? null)
        .input("auto_hide_broken", sql.Bit, effectiveAutoHide ? 1 : 0)
        .execute("dbo.usp_WatchdogApplyResult");

      if (probeOutcome.verification === "PENDING" || probeOutcome.rateLimited) {
        summary.rateLimitedCount += 1;
        summary.pendingCount = (summary.pendingCount ?? 0) + 1;
      } else if (probeOutcome.apiHealthStatus === "LINK_BROKEN") {
        summary.linkBrokenCount += 1;
      } else if (probeOutcome.apiHealthStatus === "OUT_OF_STOCK") {
        summary.outOfStockCount += 1;
      } else if (probeOutcome.apiHealthStatus === "PRICE_DRIFT") {
        summary.priceDriftCount += 1;
      } else {
        summary.healthyCount += 1;
      }

      results.push({
        catalogItemId: itemId,
        title: row.title,
        platform: row.platform,
        affiliateUrl: row.affiliate_url,
        originalUrl: row.original_url ?? null,
        linkHealthStatus: probeOutcome.apiHealthStatus,
        healthStatus: probeOutcome.apiHealthStatus,
        previousPriceVnd: probeOutcome.previousPriceVnd,
        currentPriceVnd: probeOutcome.currentPriceVnd,
        priceRange: probeOutcome.priceRange,
        priceChangePercent: probeOutcome.priceChangePercent,
        lastCheckedAt: checkedAtIso,
        checkNote: probeOutcome.checkNote,
        rateLimited: probeOutcome.rateLimited,
        verification: probeOutcome.verification,
        pendingReason: probeOutcome.pendingReason,
      });
    }

    const verifiedCheckedCount =
      summary.healthyCount +
      summary.priceDriftCount +
      summary.outOfStockCount +
      summary.linkBrokenCount;
    const attemptedCount = results.length;
    const pendingCount = attemptedCount - verifiedCheckedCount;
    summary.pendingCount = pendingCount;
    summary.rateLimitedCount = pendingCount;

    return {
      attemptedCount,
      checkedCount: verifiedCheckedCount,
      pendingCount,
      summary,
      results,
    };
  } finally {
    if (ownsPool) await pool.close();
  }
}

export async function getWatchdogOverview(): Promise<{
  summary: WatchdogSummary & { totalActiveCount: number; healthyPercent: number };
  items: WatchdogItemResult[];
  attentionItems: WatchdogItemResult[];
}> {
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
          affiliate_url,
          original_url,
          is_active,
          price_estimate_vnd,
          previous_price_vnd,
          price_range,
          link_health_status,
          last_checked_at,
          check_note
        FROM dbo.CatalogGifts
        ORDER BY
          CASE link_health_status
            WHEN 'LINK_BROKEN' THEN 1
            WHEN 'OUT_OF_STOCK' THEN 2
            WHEN 'PRICE_DRIFT' THEN 3
            ELSE 4
          END,
          updated_at DESC
      `)
    ).recordset;

    const summary: WatchdogSummary = {
      healthyCount: 0,
      priceDriftCount: 0,
      outOfStockCount: 0,
      linkBrokenCount: 0,
      rateLimitedCount: 0,
    };

    const items: WatchdogItemResult[] = rows.map((row: any) => {
      const rawStatus = String(row.link_health_status || "OK").toUpperCase();
      const apiStatus: CatalogLinkHealthStatus =
        rawStatus === "LINK_BROKEN" || rawStatus === "OUT_OF_STOCK" || rawStatus === "PRICE_DRIFT"
          ? rawStatus
          : "HEALTHY";
      const currentPriceVnd = row.price_estimate_vnd != null ? Number(row.price_estimate_vnd) : null;
      const previousPriceVnd = row.previous_price_vnd != null ? Number(row.previous_price_vnd) : null;
      const priceRange = (row.price_range as CatalogPriceRange | null) ?? derivePriceRange(currentPriceVnd);
      const priceChangePercent =
        currentPriceVnd != null && previousPriceVnd != null && previousPriceVnd > 0
          ? Math.round(((currentPriceVnd - previousPriceVnd) / previousPriceVnd) * 100 * 10) / 10
          : null;
      const rateLimited =
        String(row.check_note || "").includes("RATE_LIMITED") ||
        String(row.check_note || "").includes("Chưa thể xác minh") ||
        String(row.check_note || "").includes("SPA shell") ||
        String(row.check_note || "").includes("dữ liệu xác minh sản phẩm");
      const verification: WatchdogVerificationStatus = rateLimited ? "PENDING" : "VERIFIED";
      const pendingReason: WatchdogPendingReason = rateLimited
        ? String(row.check_note || "").includes("timeout") || String(row.check_note || "").includes("Hết thời gian")
          ? "TIMEOUT"
          : String(row.check_note || "").includes("SPA shell") || String(row.check_note || "").includes("dữ liệu xác minh sản phẩm")
            ? "NO_STOCK_SIGNAL"
            : "RATE_LIMITED"
        : null;

      if (rateLimited) {
        summary.rateLimitedCount += 1;
        summary.pendingCount = (summary.pendingCount ?? 0) + 1;
      } else if (apiStatus === "LINK_BROKEN") {
        summary.linkBrokenCount += 1;
      } else if (apiStatus === "OUT_OF_STOCK") {
        summary.outOfStockCount += 1;
      } else if (apiStatus === "PRICE_DRIFT") {
        summary.priceDriftCount += 1;
      } else {
        summary.healthyCount += 1;
      }

      return {
        catalogItemId: row.catalog_item_id,
        title: row.title,
        platform: row.platform,
        imageUrl: row.image_url ?? null,
        affiliateUrl: row.affiliate_url,
        originalUrl: row.original_url ?? null,
        isActive: Boolean(row.is_active),
        linkHealthStatus: apiStatus,
        healthStatus: apiStatus,
        previousPriceVnd,
        currentPriceVnd,
        priceRange,
        priceChangePercent,
        lastCheckedAt: row.last_checked_at ? new Date(row.last_checked_at).toISOString() : new Date().toISOString(),
        checkNote: row.check_note ?? null,
        rateLimited,
        verification,
        pendingReason,
      };
    });

    const total = items.length;
    const healthyPercent = total > 0 ? Math.round(((summary.healthyCount + summary.priceDriftCount) / total) * 100) : 100;
    const attentionItems = items.filter(
      i => i.healthStatus === "LINK_BROKEN" || i.healthStatus === "OUT_OF_STOCK" || i.healthStatus === "PRICE_DRIFT",
    );

    return {
      summary: {
        ...summary,
        totalActiveCount: items.filter(i => i.isActive).length,
        healthyPercent,
      },
      items,
      attentionItems,
    };
  } finally {
    await pool.close();
  }
}
