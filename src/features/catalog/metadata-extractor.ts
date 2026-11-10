import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { catalogStorageKey, isS3Enabled, putUploadedObject } from "../../server/uploads/storage.ts";
import { accessTrade, convertOne, getAccessKey, platformFor } from "./accesstrade.ts";
import { assertPublicUrl, checkedUrl, safeFetch } from "./safe-fetch.ts";
import { CATALOG_GROUPS, type CatalogGroup } from "./types.ts";
import type { DraftInput } from "./drafts-repository.ts";

const SHORT_HOSTS = new Set(["s.shopee.vn", "shp.ee", "s.lazada.vn", "vt.tiktok.com", "shorten.asia", "go.isclix.com"]);
export const GIFT_PLACEHOLDER_IMAGE = "https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&w=800&q=80";
const OCCASION_HINTS: Record<string, string> = {
  OCC_TET: "Tết", OCC_VALENTINE: "Valentine", OCC_8_3: "8/3", OCC_20_10: "20/10",
  OCC_TRUNG_THU: "Trung thu", OCC_XMAS: "Giáng sinh", OCC_BIRTHDAY: "sinh nhật",
  OCC_ANNIVERSARY: "kỷ niệm", OCC_20_11: "20/11",
};

export async function resolveProductUrl(input: string): Promise<string> {
  const url = checkedUrl(input);
  await assertPublicUrl(url.href);
  if (!SHORT_HOSTS.has(url.hostname.toLowerCase())) return url.href;
  return (await safeFetch(url.href, 500_000)).url;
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
  const rawTitle = meta(html, "og:title") || String(product.name || "") || (/captcha|access denied|verify|robot|forbidden|403/i.test(pageTitle) ? "" : pageTitle);
  const title = decode(rawTitle).replace(/\s*(?:[|–—-]|\|\s*)\s*(?:Shopee|Lazada|Tiki|TikTok).*$/i, "").trim();
  return {title,
    description: decode(meta(html, "og:description") || String(product.description || "")),
    image: meta(html, "og:image") || image,
    provider: decode(meta(html, "product:brand") || String((product.brand as any)?.name || "") || meta(html, "og:site_name"))};
}

export function enrichGift(title: string, sourceDescription = "", occasion?: string | null, season?: string | null, group?: CatalogGroup | null) {
  const cleanTitle = title.replace(/<[^>]*>/g," ").replace(/[\u0000-\u001f]/g," ").trim();
  const cleanDescription = sourceDescription.replace(/<[^>]*>/g," ").replace(/[\u0000-\u001f]/g," ").trim();
  const TAXONOMY: Array<[string[], string, string?, CatalogGroup[]?]> = [
    [["nồi chiên","máy hút bụi"],"#gia_dung","#khong_thich_qua_gia_dung",["Gia đình"]],
    [["chảo","nồi inox"],"#nau_an","#khong_thich_qua_gia_dung",["Gia đình"]],
    [["bát đĩa","bộ ấm chén"],"#do_dung_ban_an",undefined,["Gia đình"]],
    [["hộp đựng","kệ đựng"],"#sap_xep_nha_cua"],
    [["chăn","gối ngủ","ga giường"],"#noi_that"],
    [["khăn giấy","giấy ăn"],"#khan_giay"],
    [["nước lau","bộ vệ sinh"],"#don_dep"],
    [["áo","váy","quần"],"#thoi_trang","#khong_thich_thoi_trang"],
    [["túi xách","balo"],"#phu_kien","#khong_thich_phu_kien"],
    [["vòng cổ","nhẫn bạc","hoa tai"],"#trang_suc"],
    [["đồng hồ đeo tay"],"#dong_ho"],
    [["giày","dép"],"#giay_dep"],
    [["khăn lụa","khăn choàng"],"#khan_choang"],
    [["serum","kem dưỡng","dưỡng da","mặt nạ ngủ","mặt nạ dưỡng"],"#cham_soc_da","#di_ung_my_pham",["Người thương","Bản thân"]],
    [["son môi","phấn trang điểm","mỹ phẩm"],"#my_pham","#di_ung_my_pham",["Người thương","Bản thân"]],
    [["nước hoa","tinh dầu","nến thơm"],"#huong_thom","#di_ung_huong_lieu",["Người thương"]],
    [["máy massage","gói spa"],"#thu_gian"],
    [["trà","thảo mộc"],"#tra",undefined,["Gia đình","Người lớn tuổi"]],
    [["cà phê","phin cà phê"],"#ca_phe"],
    [["hạt dinh dưỡng","hạnh nhân","macca"],"#hat_dinh_duong","#di_ung_hat"],
    [["socola","chocolate"],"#socola"],
    [["bánh ngọt","bánh trung thu","kẹo","mứt"],"#am_thuc"],
    [["đặc sản","đồ ăn"],"#am_thuc"],
    [["giỏ trái cây","hoa quả"],"#trai_cay"],
    [["bó hoa","hoa tươi"],"#hoa_tuoi","#di_ung_phan_hoa"],
    [["sách","tiểu thuyết"],"#doc_sach",undefined,["Thầy cô / Mentor"]],
    [["bút","sổ tay"],"#van_phong_pham",undefined,["Đồng nghiệp"]],
    [["tranh","màu vẽ"],"#nghe_thuat"],
    [["gốm","đồ thủ công"],"#thu_cong"],
    [["đồ chơi","mô hình"],"#do_choi",undefined,["Trẻ em"]],
    [["bàn cờ","board game"],"#tro_choi"],
    [["đàn","tai nghe nhạc"],"#am_nhac"],
    [["tai nghe","loa bluetooth"],"#am_thanh"],
    [["ốp lưng","sạc dự phòng"],"#cong_nghe"],
    [["máy ảnh","ống kính"],"#nhiep_anh"],
    [["tạ tập","thảm yoga"],"#the_thao"],
    [["vali","gối du lịch"],"#du_lich"],
    [["cây cảnh","dụng cụ trồng"],"#cay_canh"],
    [["thú cưng","bát ăn thú"],"#thu_cung"],
    [["máy đo huyết áp"],"#cham_soc_suc_khoe",undefined,["Người lớn tuổi"]],
  ];
  const groups: CatalogGroup[] = group && CATALOG_GROUPS.includes(group) ? [group] : [];
  const tags: Array<{type:"LIKE"|"TABOO";text:string}> = [];
  const matches = (value: string, phrase: string) => {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:^|[^\\p{L}])${escaped}(?=$|[^\\p{L}])`, "iu").test(value);
  };
  const selected = TAXONOMY.filter(([phrases]) => phrases.some(phrase => matches(cleanTitle.toLocaleLowerCase("vi"), phrase)));
  const categories = selected.length ? selected : TAXONOMY.filter(([phrases]) => phrases.some(phrase => matches(cleanDescription.toLocaleLowerCase("vi"), phrase))).slice(0, 2);
  for (const [, like, taboo, targets] of categories) {
    if (!tags.some(tag => tag.type === "LIKE" && tag.text === like) && tags.filter(tag => tag.type === "LIKE").length < 4) tags.push({type:"LIKE",text:like});
    if (taboo && !tags.some(tag => tag.type === "TABOO" && tag.text === taboo) && tags.filter(tag => tag.type === "TABOO").length < 3) tags.push({type:"TABOO",text:taboo});
    for (const target of targets || []) if (!groups.includes(target) && groups.length < 4) groups.push(target);
  }
  if (categories.some(([, like]) => like === "#trang_suc") && /bạc|vàng|kim loại/i.test(cleanTitle)) tags.push({type:"TABOO",text:"#di_ung_kim_loai"});
  if (!groups.length) groups.push("Chung");
  const unique = tags.slice(0, 8);
  const hint = occasion ? OCCASION_HINTS[occasion] || occasion : null;
  const description = cleanDescription.length >= 20
    ? cleanDescription.replace(/\s+/g, " ").trim().slice(0, 1000)
    : `Một gợi ý quà tặng ${hint ? `cho dịp ${hint}` : "chu đáo"}${season ? ` vào mùa ${season}` : ""}: ${cleanTitle}${cleanDescription ? `. ${cleanDescription}` : "."}`.trim().slice(0, 1000);
  return {description, groups, tags: unique};
}

export async function mirrorCatalogImage(raw: string): Promise<string> {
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
  const placeholder = GIFT_PLACEHOLDER_IMAGE;
  let imageUrl: string;
  if (metadata.image) {
    try { imageUrl = await mirrorCatalogImage(new URL(metadata.image, originalUrl).href); }
    catch {
      try { imageUrl = await mirrorCatalogImage(placeholder); }
      catch { imageUrl = metadata.image || placeholder; }
    }
  } else {
    try { imageUrl = await mirrorCatalogImage(placeholder); }
    catch { imageUrl = placeholder; }
  }
  const platform = platformFor(originalUrl);
  const titleBrand = title.match(/^([\p{L}][\p{L}'’.-]{1,28})\s+(?:mặt nạ|mask|son|kem|serum|nước hoa)(?:\s|$)/iu)?.[1];
  const provider = metadata.provider && !/^Shopee$/i.test(metadata.provider) ? metadata.provider : titleBrand || metadata.provider || ({SHOPEE:"Shopee", LAZADA:"Lazada", TIKI:"Tiki", TIKTOK:"TikTok Shop"} as Record<string,string>)[platform] || null;
  return {title, description:enriched.description, imageUrl, platform, provider,
    affiliateUrl, originalUrl, tags:enriched.tags, groups:enriched.groups, occasionTag:null, seasonTag:null, sourceType:"MAGIC_URL"};
}
