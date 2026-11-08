export type TrafficSource = "TIKTOK" | "META" | "ZALO" | "NATIVE";

export type SmartGuideKind = "OPEN_BROWSER_MENU" | "COPY_LINK" | "NORMAL_LINK";

export interface SmartGuide {
  kind: SmartGuideKind;
  message: string;
  continuationUrl: string;
}

export interface BrowserHandoff {
  androidIntentUrl: string | null;
  fallbackSmartGuide: SmartGuide;
}

const TIKTOK_UA_REGEX = /(?:BytedanceWebview|musical_ly|TikTok|trill)/i;
const META_UA_REGEX = /(?:FBAN|FBAV|Instagram|FB_IAB|FBIOS)/i;
const ZALO_UA_REGEX = /(?:Zalo|ZaloPC)/i;

/**
 * Detect traffic source from utm_source query parameter or User-Agent header.
 * Query parameter utm_source takes precedence if matched against whitelist.
 */
export function detectTrafficSource(
  userAgent: string,
  searchParams?: URLSearchParams | Record<string, string | string[] | undefined>
): TrafficSource {
  const params = searchParams instanceof URLSearchParams
    ? searchParams
    : new URLSearchParams(
        typeof searchParams === "object" && searchParams !== null
          ? Object.entries(searchParams).flatMap(([k, v]) =>
              Array.isArray(v) ? v.map((val) => [k, val]) : v !== undefined ? [[k, v]] : []
            )
          : []
      );

  const utmSource = (params.get("utm_source") || "").trim().toLowerCase();
  if (utmSource === "tiktok") return "TIKTOK";
  if (["facebook", "fb", "instagram", "ig", "meta"].includes(utmSource)) return "META";
  if (utmSource === "zalo") return "ZALO";

  const ua = (userAgent || "").slice(0, 1024);
  if (TIKTOK_UA_REGEX.test(ua)) return "TIKTOK";
  if (META_UA_REGEX.test(ua)) return "META";
  if (ZALO_UA_REGEX.test(ua)) return "ZALO";

  return "NATIVE";
}

/**
 * Platform sorting priority tier:
 * 0 = Primary preferred tier for this traffic source
 * 1 = Secondary fallback tier
 */
export function platformPriority(source: TrafficSource, platform: string): number {
  const p = (platform || "").toUpperCase().trim();
  if (source === "TIKTOK") {
    return p === "TIKTOK_SHOP" ? 0 : 1;
  }
  if (source === "META") {
    return p === "SHOPEE" || p === "LAZADA" ? 0 : 1;
  }
  return 0; // ZALO & NATIVE treat all active platforms equally
}

/**
 * Build Android Chrome intent URL for seamless breakout from Android WebViews.
 */
export function buildAndroidIntentUrl(continuationUrl: string, appHost?: string): string {
  try {
    const parsed = new URL(continuationUrl, "https://memoha.vn");
    const host = appHost || parsed.host;
    const pathAndQuery = `${parsed.pathname}${parsed.search}`;
    const fullHttps = `https://${host}${pathAndQuery}`;
    return `intent://${host}${pathAndQuery}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(fullHttps)};end`;
  } catch {
    return "";
  }
}

/**
 * Construct browser handoff metadata for public quiz response.
 */
export function buildBrowserHandoff(
  source: TrafficSource,
  userAgent: string,
  continuationUrl: string,
  appHost?: string
): BrowserHandoff {
  const ua = (userAgent || "").slice(0, 1024);
  const isAndroid = /android/i.test(ua);
  const isIos = /iphone|ipad|ipod/i.test(ua);

  let androidIntentUrl: string | null = null;
  if (isAndroid && (source === "TIKTOK" || source === "META" || source === "ZALO")) {
    androidIntentUrl = buildAndroidIntentUrl(continuationUrl, appHost);
  }

  let kind: SmartGuideKind = "NORMAL_LINK";
  let message = "Tiếp tục trên trình duyệt bạn đang dùng.";

  if (source === "TIKTOK" || source === "META" || source === "ZALO") {
    if (isIos) {
      kind = "OPEN_BROWSER_MENU";
      message = "Chạm vào biểu tượng [•••] và chọn 'Mở trong trình duyệt Safari/Chrome' để lưu dữ liệu.";
    } else if (isAndroid) {
      kind = "COPY_LINK";
      message = "Nếu ứng dụng không tự chuyển, hãy sao chép liên kết và mở trong trình duyệt Chrome.";
    } else {
      kind = "OPEN_BROWSER_MENU";
      message = "Mở liên kết trong trình duyệt chính để đồng bộ phiên làm việc.";
    }
  }

  return {
    androidIntentUrl,
    fallbackSmartGuide: {
      kind,
      message,
      continuationUrl,
    },
  };
}
