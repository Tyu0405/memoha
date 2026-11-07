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
