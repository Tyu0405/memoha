export const DEFAULT_ALLOWED_AFFILIATE_DOMAINS: readonly string[] = [
  "shopee.vn",
  "shp.ee",
  "lazada.vn",
  "tiki.vn",
  "tiktok.com",
  "shorten.asia",
  "isclix.com",
  "accesstrade.vn",
];

export function isAllowedAffiliateUrl(
  raw: string | URL | null | undefined,
  allowedHosts?: readonly string[]
): boolean {
  if (!raw) return false;
  let url: URL;
  if (raw instanceof URL) {
    url = raw;
  } else {
    const trimmed = typeof raw === "string" ? raw.trim() : "";
    if (!trimmed) return false;
    try {
      url = new URL(trimmed);
    } catch {
      return false;
    }
  }

  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) {
    return false;
  }

  const hostname = url.hostname.toLowerCase().replace(/\.$/, "");

  const envHosts = (process.env.CATALOG_ALLOWED_HOSTS || "")
    .split(",")
    .map((h) => h.trim().toLowerCase().replace(/^\*\./, "").replace(/\.$/, ""))
    .filter(Boolean);

  const extraHosts = (allowedHosts || [])
    .map((h) => h.trim().toLowerCase().replace(/^\*\./, "").replace(/\.$/, ""))
    .filter(Boolean);

  const allAllowed = [...DEFAULT_ALLOWED_AFFILIATE_DOMAINS, ...envHosts, ...extraHosts];

  return allAllowed.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
}

export function validateAffiliateUrl(raw: string, _allowedHosts?: readonly string[]): URL {
  if (!raw?.trim()) throw new Error("Cần nhập liên kết tiếp thị.");
  let url: URL;
  try { url = new URL(raw.trim()); } catch { throw new Error("Liên kết tiếp thị không hợp lệ."); }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("Liên kết tiếp thị không hợp lệ.");
  }
  return url;
}

export function validateImageUrl(raw: string | null | undefined): string | null {
  if (!raw?.trim()) return null;
  const trimmed = raw.trim();
  if (/^\/api\/uploads\/(?:catalog\/)?[0-9a-f-]{36}\.(png|jpg|webp|gif)$/i.test(trimmed)) return trimmed;
  let url: URL;
  try { url = new URL(trimmed); } catch { throw new Error("Địa chỉ ảnh không hợp lệ."); }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("Địa chỉ ảnh không hợp lệ. Vui lòng nhập liên kết http:// hoặc https://.");
  }
  return url.href;
}
