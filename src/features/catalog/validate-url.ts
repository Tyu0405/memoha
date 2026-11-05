export function validateAffiliateUrl(raw: string, allowedHosts: readonly string[]): URL {
  if (!raw?.trim()) throw new Error("Cần nhập liên kết tiếp thị.");
  let url: URL;
  try { url = new URL(raw); } catch { throw new Error("Liên kết tiếp thị không hợp lệ."); }
  const hostname = url.hostname.toLowerCase().replace(/\.$/, "");
  const allowed = allowedHosts.map(host => host.trim().toLowerCase().replace(/^\*\./, "").replace(/\.$/, "")).filter(Boolean);
  if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443") ||
      !allowed.some(host => hostname === host || hostname.endsWith(`.${host}`))) {
    throw new Error("Liên kết phải dùng HTTPS và miền đã được cho phép.");
  }
  return url;
}

export function validateImageUrl(raw: string | null | undefined): string | null {
  if (!raw?.trim()) return null;
  if (/^\/api\/uploads\/catalog\/[0-9a-f-]{36}\.(png|jpg|webp|gif)$/i.test(raw)) return raw;
  let url: URL;
  try { url = new URL(raw); } catch { throw new Error("Địa chỉ ảnh không hợp lệ."); }
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("Ảnh chỉ nhận liên kết HTTPS.");
  return url.href;
}
