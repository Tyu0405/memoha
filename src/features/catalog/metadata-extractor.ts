import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { catalogStorageKey, isS3Enabled, putUploadedObject } from "../../server/uploads/storage.ts";
import { accessTrade, convertOne, getAccessKey, platformFor } from "./accesstrade.ts";
import { assertPublicUrl, checkedUrl, safeFetch } from "./safe-fetch.ts";
import { CATALOG_GROUPS, type CatalogGroup } from "./types.ts";
import type { DraftInput } from "./drafts-repository.ts";

const SHORT_HOSTS = new Set(["s.shopee.vn", "shp.ee", "s.lazada.vn", "vt.tiktok.com", "shorten.asia", "go.isclix.com"]);
const OCCASION_HINTS: Record<string, string> = {
  OCC_TET: "Tết", OCC_VALENTINE: "Valentine", OCC_8_3: "8/3", OCC_20_10: "20/10",
  OCC_TRUNG_THU: "Trung thu", OCC_XMAS: "Giáng sinh", OCC_BIRTHDAY: "sinh nhật",
  OCC_ANNIVERSARY: "kỷ niệm", OCC_20_11: "20/11",
};

export async function resolveProductUrl(input: string): Promise<string> {
  const url = checkedUrl(input);
  await assertPublicUrl(url.href);
  if (!SHORT_HOSTS.has(url.hostname.toLowerCase())) return url.href;
  return (await safeFetch(url.href, 500_000, "MemohaCatalogBot/1.0")).url;
}

function decode(text: string): string {
  return text.replace(/&(?:amp|quot|apos|lt|gt|#39);/g, entity => ({
    "&amp;": "&", "&quot;": '"', "&apos;": "'", "&lt;": "<", "&gt;": ">", "&#39;": "'",
  })[entity] || entity).replace(/\s+/g, " ").trim();
}
function meta(html: string, property: string): string {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  const tag = tags.find(value => new RegExp(`(?:name|property)\\s*=\\s*["']${property}["']`, "i").test(value));
  return decode(tag?.match(/content\s*=\s*["']([^"']*)["']/i)?.[1] || "");
}
export function slugTitle(url: string): string {
  const parsed = new URL(url);
  const segment = parsed.pathname.split("/").filter(Boolean).at(-1) || "";
  let value = segment;
  try { value = decodeURIComponent(segment); } catch { /* use raw segment */ }
  const clean = value.replace(/-i\.\d+\.\d+$/i, "").replace(/-p\d+(?:\.html?)?$/i, "")
    .replace(/\.(?:html?|php)$/i, "").replace(/[-_]+/g, " ")
    .replace(/\b\d{8,}\b/g, "").replace(/\s+/g, " ").trim().slice(0, 255);
  if (!clean || /^\d+$/.test(clean)) {
    const platform = platformFor(url);
    const itemId = segment.match(/\d{5,}/)?.[0];
    const label = platform === "OTHER" ? parsed.hostname : platform === "TIKTOK" ? "TikTok" : platform === "SHOPEE" ? "Shopee" : platform === "LAZADA" ? "Lazada" : "Tiki";
    return `Sản phẩm ${label}${itemId ? ` #${itemId}` : ""}`;
  }
  return clean.charAt(0).toLocaleUpperCase("vi") + clean.slice(1);
}
export function parsedPage(html: string): {title: string; description: string; image: string; provider: string} {
  let product: Record<string, unknown> = {};
  for (const match of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { const raw = JSON.parse(match[1]); const list = Array.isArray(raw) ? raw : raw["@graph"] || [raw];
      const found = (Array.isArray(list) ? list : [list]).find((item: any) => item?.["@type"] === "Product");
      if (found) { product = found; break; }
    } catch { /* malformed merchant metadata */ }
  }
  const image = typeof product.image === "string" ? product.image : Array.isArray(product.image) ? String(product.image[0] || "") : "";
  const pageTitle = html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] || "";
  const title = meta(html, "og:title") || String(product.name || "") || (/captcha|access denied|verify|robot|forbidden|403/i.test(pageTitle) ? "" : pageTitle);
  return {title: decode(title),
    description: decode(meta(html, "og:description") || String(product.description || "")),
    image: meta(html, "og:image") || image,
    provider: decode(meta(html, "product:brand") || String((product.brand as any)?.name || "") || meta(html, "og:site_name"))};
}

export function enrichGift(title: string, sourceDescription = "", occasion?: string | null, season?: string | null, group?: CatalogGroup | null) {
  const cleanTitle = title.replace(/<[^>]*>/g," ").replace(/[\u0000-\u001f]/g," ").trim();
  const cleanDescription = sourceDescription.replace(/<[^>]*>/g," ").replace(/[\u0000-\u001f]/g," ").trim();
  const text = `${cleanTitle} ${cleanDescription}`.toLocaleLowerCase("vi");
  const rules: Array<[RegExp, CatalogGroup[], string, string?]> = [
    [/trà|thảo mộc|yến sào|dưỡng sinh/, ["Gia đình", "Người lớn tuổi"], "#cham_soc_suc_khoe"],
    [/son|dưỡng da|mỹ phẩm|nước hoa|mặt nạ|mask|skincare/, ["Người thương", "Bạn thân", "Bản thân"], "#lam_dep", "#di_ung_huong_lieu"],
    [/lego|đồ chơi|ehon|trẻ em/, ["Trẻ em", "Gia đình"], "#do_choi", "#do_tuoi"],
    [/sách|sổ tay|bút/, ["Thầy cô / Mentor", "Đồng nghiệp"], "#sach_va_viet"],
    [/hoa|socola|trang sức/, ["Người thương", "Bạn thân"], "#lang_man", "#di_ung"],
    [/công nghệ|tai nghe|đồng hồ|điện thoại/, ["Bạn bè", "Bản thân"], "#cong_nghe"],
    [/bánh|kẹo|mứt|socola/, ["Gia đình", "Bạn bè"], "#am_thuc", "#nguoi_tieu_duong"],
    [/dao|kéo|vật sắc/, ["Gia đình"], "#gia_dung", "#vat_sac_nhon"],
  ];
  const groups: CatalogGroup[] = group && CATALOG_GROUPS.includes(group) ? [group] : [];
  const tags: Array<{type:"LIKE"|"TABOO";text:string}> = [];
  for (const [match, targets, like, taboo] of rules) if (match.test(text)) {
    for (const target of targets) if (!groups.includes(target) && groups.length < 4) groups.push(target);
    tags.push({type:"LIKE", text:like}); if (taboo) tags.push({type:"TABOO", text:taboo});
  }
  if (!groups.length) groups.push("Chung");
  if (!tags.some(tag => tag.type === "LIKE")) tags.push({type:"LIKE", text:"#qua_tang"});
  if (tags.filter(tag => tag.type === "LIKE").length < 2) tags.push({type:"LIKE", text:"#qua_tang_tinh_te"});
  if (!tags.some(tag => tag.type === "TABOO")) tags.push({type:"TABOO", text:"#can_kiem_tra_so_thich"});
  const unique = [...new Map(tags.map(tag => [`${tag.type}:${tag.text}`, tag])).values()].slice(0, 8);
  const hint = occasion ? OCCASION_HINTS[occasion] || occasion : null;
  const description = `Một gợi ý quà tặng ${hint ? `cho dịp ${hint}` : "chu đáo"}${season ? ` vào mùa ${season}` : ""}: ${cleanTitle}. ${cleanDescription.slice(0, 500)}`.trim().slice(0, 1000);
  return {description, groups, tags: unique};
}

export async function mirrorCatalogImage(raw: string): Promise<string> {
  if (!isS3Enabled()) throw Object.assign(new Error("S3 chưa được cấu hình."), { statusCode: 502 });
  const response = await safeFetch(raw, 5_000_000);
  if (!["image/jpeg", "image/png", "image/webp"].includes(response.contentType)) throw new Error("Ảnh không đúng định dạng.");
  const metadata = await sharp(response.bytes, {limitInputPixels: 40_000_000}).metadata();
  if (!metadata.width || !metadata.height || !["jpeg", "png", "webp"].includes(metadata.format)) throw new Error("Ảnh không hợp lệ.");
  const optimized = await sharp(response.bytes, {limitInputPixels: 40_000_000}).resize(600, 600, {fit:"inside", withoutEnlargement:true}).webp({quality:78}).toBuffer();
  const name = `${randomUUID()}.webp`;
  await putUploadedObject(catalogStorageKey(name), optimized, "image/webp");
  return `/api/uploads/catalog/${name}`;
}

async function accessTradeMetadata(url: string) {
  const platform = platformFor(url);
  const domain = ({SHOPEE:"shopee.vn", LAZADA:"lazada.vn", TIKI:"tiki.vn"} as Record<string,string>)[platform];
  if (!domain) return null;
  let key: string | null = null;
  try { key = await getAccessKey(); } catch { key = process.env.ACCESSTRADE_API_KEY?.trim() || null; }
  if (!key) return null;
  try {
    const data = await accessTrade(`datafeeds?domain=${domain}&limit=200&page=1`, key);
    const products = Array.isArray(data?.data) ? data.data : [];
    const target = new URL(url);
    const match = products.find((item: any) => {
      try { const candidate = new URL(String(item.url || item.link));
        return candidate.hostname.replace(/^www\./,"") === target.hostname.replace(/^www\./,"") && candidate.pathname === target.pathname;
      } catch { return false; }
    });
    return match ? {title:String(match.name || ""), description:String(match.short_desc || match.desc || "").replace(/^null$/i,""),
      image:String(match.image || ""), provider:String(match.shop_name || match.merchant || "")} : null;
  } catch { return null; }
}

export async function extractOne(input: string): Promise<DraftInput> {
  const submitted = checkedUrl(input);
  await assertPublicUrl(submitted.href);
  let metadata = {title:"", description:"", image:"", provider:""};
  if (SHORT_HOSTS.has(submitted.hostname.toLowerCase())) {
    try {
      const preview = await safeFetch(submitted.href);
      if (preview.contentType === "text/html") metadata = parsedPage(preview.bytes.toString("utf8"));
    } catch { /* merchant preview may be unavailable; continue with destination */ }
  }
  const originalUrl = await resolveProductUrl(input);
  if (!metadata.title || !metadata.image || !metadata.description) {
    try { const page = await safeFetch(originalUrl);
      if (page.contentType === "text/html") {
        const destination = parsedPage(page.bytes.toString("utf8"));
        metadata = {title:metadata.title || destination.title, description:metadata.description || destination.description,
          image:metadata.image || destination.image, provider:metadata.provider || destination.provider};
      }
    } catch { /* some merchants block bots; use their URL only as a title fallback */ }
  }
  if (!metadata.title || !metadata.image) {
    const upstream = await accessTradeMetadata(originalUrl);
    if (upstream) metadata = {title:metadata.title.length >= 10 ? metadata.title : upstream.title,
      description:metadata.description || upstream.description, image:metadata.image || upstream.image,
      provider:metadata.provider || upstream.provider};
  }
  const title = (metadata.title || slugTitle(originalUrl)).replace(/<[^>]*>/g," ").replace(/[\u0000-\u001f]/g," ").trim().slice(0, 255);
  if (title.length < 5) throw new Error("Không nhận diện được sản phẩm.");
  const enriched = enrichGift(title, metadata.description);
  let affiliateUrl = originalUrl;
  try { affiliateUrl = (await convertOne(originalUrl)).value.affiliateUrl; } catch { /* admin can edit the draft */ }
  const placeholder = "https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&w=800&q=80";
  let imageUrl: string;
  if (metadata.image) {
    try { imageUrl = await mirrorCatalogImage(new URL(metadata.image, originalUrl).href); }
    catch { imageUrl = await mirrorCatalogImage(placeholder); }
  } else imageUrl = await mirrorCatalogImage(placeholder);
  const platform = platformFor(originalUrl);
  const titleBrand = title.match(/^([\p{L}][\p{L}'’.-]{1,28})\s+(?:mặt nạ|mask|son|kem|serum|nước hoa)(?:\s|$)/iu)?.[1];
  const provider = metadata.provider && !/^Shopee$/i.test(metadata.provider) ? metadata.provider : titleBrand || metadata.provider || ({SHOPEE:"Shopee", LAZADA:"Lazada", TIKI:"Tiki", TIKTOK:"TikTok Shop"} as Record<string,string>)[platform] || null;
  return {title, description:enriched.description, imageUrl, platform, provider,
    affiliateUrl, originalUrl, tags:enriched.tags, groups:enriched.groups, occasionTag:null, seasonTag:null, sourceType:"MAGIC_URL"};
}
