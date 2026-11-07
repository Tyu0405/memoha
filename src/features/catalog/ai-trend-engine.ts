import sql from "mssql";
import { createCatalogPool } from "../../server/db/pools.ts";
import { accessTrade, convertOne, getAccessKey, platformFor } from "./accesstrade.ts";
import { createDraft } from "./drafts-repository.ts";
import { enrichGift, mirrorCatalogImage } from "./metadata-extractor.ts";
import { checkedUrl } from "./safe-fetch.ts";
import { CATALOG_GROUPS, type CatalogGroup } from "./types.ts";
import { catalogStorageKey, deleteUploadedObject } from "../../server/uploads/storage.ts";

// Snapshot of real AccessTrade datafeed products verified on 2026-11-07; editorial fallback, not live sales ranking.
export const CURATED_TREND_GIFTS = [
  {
    "name": "Sơn Mộc Hoa Trà Thảo Mộc Tây Bắc HTX Vạn An",
    "desc": "Sơn mộc hoa là loại trà trà thảo mộc Tây Bắc có thành phần chính là các loại thảo mộc của vùng núi phía Tây bắc Việt Nam",
    "link": "https://shopee.vn/product/226449086/3159408401",
    "image": "https://cf.shopee.vn/file/vn-11134207-7ra0g-m8sr9ctt5xtub4",
    "shop_name": "Trà Thảo Mộc Vạn An",
    "occasion": "OCC_TET",
    "season": "Xuân"
  },
  {
    "name": "500G Táo đỏ cắt lát táo khoanh bổ dưỡng HTX Vạn An táo đỏ Tân Cương hữu cơ sấy khô pha trà thảo mộc",
    "desc": "🌟✨🌟Shop Trà Hoa Thảo Mộc Vạn An xin kính chào Quý Khách Hàng đã ghé thăm shop🌟✨🌟                🔥Ngày hôm nay shop giới ",
    "link": "https://shopee.vn/product/226449086/3733150434",
    "image": "https://cf.shopee.vn/file/vn-11134207-7ra0g-m8txs7fthx8i88",
    "shop_name": "Trà Thảo Mộc Vạn An",
    "occasion": "OCC_TET",
    "season": "Xuân"
  },
  {
    "name": "Trà Thảo Mộc Dưỡng Nhan Vạn An Giảm Stress Ngủ Ngon Detox Thanh Nhiệt Mát Gan Đẹp Da Ngừa Lão Hoá",
    "desc": "🌿TRÀ THẢO MỘC VẠN AN – THƯ GIÃN GIẢM STRESS, DƯỠNG NHAN ĐẸP DA, THANH MÁT CƠ THỂ, CHĂM SÓC SỨC KHỎE MỖI NGÀY =>GIÁ TRẢI ",
    "link": "https://shopee.vn/product/226449086/4220536702",
    "image": "https://cf.shopee.vn/file/vn-11134207-81ztc-mo46jty3t69yb4",
    "shop_name": "Trà Thảo Mộc Vạn An",
    "occasion": "OCC_TET",
    "season": "Xuân"
  },
  {
    "name": "]NƯỚC HOA MINI THỎI 20ML VALEN SỬ DỤNG ĐI HỌC TỰ NHIÊN",
    "desc": "⚜Đây là một trong số mẫu nước hoa dành cho cô nàng đi học đầy tự tin.  Với bảng mùi tổng hợp mùi hương tự tin bạn sẽ khô",
    "link": "https://shopee.vn/product/44538820/4361164876",
    "image": "https://cf.shopee.vn/file/vn-11134207-7ras8-m3blcrzr6ylkeb",
    "shop_name": "Nước hoa mini Đà Nẵng",
    "occasion": "OCC_VALENTINE",
    "season": "Xuân"
  },
  {
    "name": "HỘP 200gr BÁNH OREO SOCOLA NHÂN CHẢY 3 LỚP💥HOT TT💥",
    "desc": "Oreo Socola nhân chảy 3 lớp 🍪 Hàng mới toanh đang cực hot hit bên Trung ạ Nhìn mlem mlem không cơ chứ 🤤🤤 đã luôn cả nhà ",
    "link": "https://shopee.vn/product/124962480/8638295473",
    "image": "https://cf.shopee.vn/file/45b0accfe3e6c0e65b413e90d001eb1b",
    "shop_name": "bachhoatonghop_92",
    "occasion": "OCC_VALENTINE",
    "season": "Xuân"
  },
  {
    "name": "Trà Cam Quế Hoa Hồng Dưỡng Nhan Giữ Dáng Từ HTX Vạn An",
    "desc": "🌸 TRÀ CAM QUẾ – TINH HOA TỪ THIÊN NHIÊN, HƯƠNG VỊ DỄ CHỊU, TỐT CHO SỨC KHỎE 🌸 Trà Cam Quế là sự kết hợp hài hòa giữa cam",
    "link": "https://shopee.vn/product/226449086/4556891386",
    "image": "https://cf.shopee.vn/file/vn-11134207-81ztc-mo4xd3p8rgg10e",
    "shop_name": "Trà Thảo Mộc Vạn An",
    "occasion": "OCC_VALENTINE",
    "season": "Xuân"
  },
  {
    "name": "Tủ mini đựng mỹ phẩm đa năng đủ màu",
    "desc": "Xưởng chuyên sản xuất khay đựng mỹ phẩm , kệ mỹ phẩm , khay son , tủ mini  Mintshoptn - Chất liệu nhựa gỗ tổng hợp forme",
    "link": "https://shopee.vn/product/123470472/1880668792",
    "image": "https://cf.shopee.vn/file/vn-11134207-7qukw-lgnl4frw0wfmd2",
    "shop_name": "Mintshoptn_Xưởng sx kệ mỹ phẩm",
    "occasion": "OCC_8_3",
    "season": "Xuân"
  },
  {
    "name": "[Tặng quà]MẪU NƯỚC HOA CHO NỮ 20ML GOOD.GIRL NGỌT NGÀO THỎI",
    "desc": "MẪU NƯỚC HOA GOOD.GIRL  - Thiết kế mẫu thỏi son - Thể tích 20ml - Tầng hương với phong cách: Ngọt ngào, quyến rũ thu hút",
    "link": "https://shopee.vn/product/44538820/6560575473",
    "image": "https://cf.shopee.vn/file/vn-11134207-7ras8-m3b72rcii08s11",
    "shop_name": "Nước hoa mini Đà Nẵng",
    "occasion": "OCC_8_3",
    "season": "Xuân"
  },
  {
    "name": "Túi xách đeo chéo nữ HOT TREND trang trí khóa gương sang chảnh TD15 ( Vừa Điện Thoại )",
    "desc": "MÔ TẢ SẢN PHẨM:  ✪ Chất Liệu: DA TỔNG HỢP ✪ Kiểu Dáng : Korea ✪ Kích thước: 19 x 14 x 5 cm ✪ Màu sắc: ĐEN, TRẮNG 💖 Đeo đ",
    "link": "https://shopee.vn/product/293308941/3460447526",
    "image": "https://cf.shopee.vn/file/vn-11134207-7r98o-lugf010koduab0",
    "shop_name": "Mincloset",
    "occasion": "OCC_20_10",
    "season": "Thu"
  },
  {
    "name": "Túi Xách Nữ Đeo Chéo Đeo Vai Dáng Tròn Siêu Xinh Đi Chơi Đi Tiệc Sang Chảnh TD11",
    "desc": "Túi Xách Nữ Đeo Chéo Đeo Vai Dáng Tròn Siêu Xinh Đi Chơi Đi Tiệc Sang Chảnh TD11  Mẫu TÚI XÁCH NỮ  kiểu dáng tròn của Mi",
    "link": "https://shopee.vn/product/293308941/4554272497",
    "image": "https://cf.shopee.vn/file/vn-11134207-7r98o-luger5rg50ya3a",
    "shop_name": "Mincloset",
    "occasion": "OCC_20_10",
    "season": "Thu"
  },
  {
    "name": "Túi xách mini nữ đeo chéo đi chơi đi tiệc trẻ trung siêu hot TD17 (hàng quảng châu)",
    "desc": "Túi xách mini nữ đeo chéo đi chơi đi tiệc trẻ trung siêu hot TD17 (hàng quảng châu)  MÔ TẢ SẢN PHẨM:  ✪ Style cực yêu lu",
    "link": "https://shopee.vn/product/293308941/7369579003",
    "image": "https://cf.shopee.vn/file/vn-11134207-7r98o-luger5rg0t8ye3",
    "shop_name": "Mincloset",
    "occasion": "OCC_20_10",
    "season": "Thu"
  },
  {
    "name": "Khuôn làm bánh trung thu lò xo phát tài phát lộc thọ",
    "desc": "Khuôn chất liệu nhựa cứng, an toàn cho sức khoẻ Khuôn màu trắng Sản phẩm có 4 mặt hoạ tiết khác nhau Trọng lượng bánh là",
    "link": "https://shopee.vn/product/45267870/5237669722",
    "image": "https://cf.shopee.vn/file/b93d8389e25a032612a2ed790a0c1165",
    "shop_name": "Bếp mẹ Upin",
    "occasion": "OCC_TRUNG_THU",
    "season": "Thu"
  },
  {
    "name": "Trà Ngũ Hắc",
    "desc": "🌿 TRÀ THẢO MỘC GẠO LỨT ĐEN – ĐỎ – HTX VẠN AN 🌾 Trà thảo mộc Gạo Lứt Đen – Đỏ được HTX Vạn An kết hợp theo công thức đặc ",
    "link": "https://shopee.vn/product/226449086/8924593038",
    "image": "https://cf.shopee.vn/file/vn-11134207-81ztc-mo3esro6piip4d",
    "shop_name": "Trà Thảo Mộc Vạn An",
    "occasion": "OCC_TRUNG_THU",
    "season": "Thu"
  },
  {
    "name": "Áo len tăm nữ cổ 3p siêu đẹp hàng loại 1",
    "desc": "‼️❣️‼️ÁO LEN TĂM DÀI TAY CỔ 3P‼️❣️‼️\r \r 💋Cập bến sll áo len tăm dài tay cổ 3p dày đẹp loại1👍hàng e quay chụp cận chất ch",
    "link": "https://shopee.vn/product/18358096/4262470706",
    "image": "https://cf.shopee.vn/file/sg-11134201-22090-1g4fdm8bexhva9",
    "shop_name": "giare01",
    "occasion": "OCC_XMAS",
    "season": "Đông"
  },
  {
    "name": "Bánh Nấm Socola Hộp 40g",
    "desc": "Bánh Nấm SoCola hót hit mới về mọi người ơi! Sôcla nấm hộp 40g bé xinh rất tiện có khách mọi người chỉ cần bóc một hộp r",
    "link": "https://shopee.vn/product/52686604/9610711776",
    "image": "https://cf.shopee.vn/file/d448cf64e49afa935d1e8e9e2f0ae6af",
    "shop_name": "Tiệm Đồ Ăn Vặt Trung Hoa",
    "occasion": "OCC_XMAS",
    "season": "Đông"
  },
  {
    "name": "Bút ký viết gel vỏ hợp kim sơn màu đen điểm nhấn vàng Baoer 68",
    "desc": "Bút ký viết gel thân hợp kim được sơn màu đen điểm nhấn vàng Baoer 68. Phối hợp 2 màu đen bóng điểm nhấn màu vàng hợp ki",
    "link": "https://tiki.vn/but-ky-viet-gel-vo-hop-kim-son-mau-den-diem-nhan-vang-baoer-68-p2868615.html?spid=2868617",
    "image": "https://salt.tikicdn.com/ts/product/3c/b2/10/1560170faec30d6bfb4aa157c007be76.jpg",
    "shop_name": "tikivn",
    "occasion": "OCC_20_11",
    "season": "Thu"
  },
  {
    "name": "Sổ tay của Người Thành Công - Sổ tay giúp Thay Thói Quen Đổi Cuộc Đời - Fususu",
    "desc": "Hãy tưởng tượng, bạn vừa được xem một tiết mục ảo thuật mà ai cũng phải tròn xoe mắt. Bạn tình cờ ra sau cánh gà và may ",
    "link": "https://tiki.vn/so-tay-cua-nguoi-thanh-cong-so-tay-giup-thay-thoi-quen-doi-cuoc-doi-fususu-p10499639.html?spid=10499640",
    "image": "https://salt.tikicdn.com/ts/product/92/53/e6/980feddbb54a4858ea68f1a1eed7dfc4.png",
    "shop_name": "tikivn",
    "occasion": "OCC_20_11",
    "season": "Thu"
  },
  {
    "name": "(NHẬP MÃ TOYFS99K GIảm 10%) Đồ Chơi Đường Đua Lốc Xoáy Cỡ Lớn chủ đề MC Queen, tàu Thomas tặng pin (shop gửi ngẫu nhiên)",
    "desc": "Chất liệu: an toàn, không độc hai  CÔNG DỤNG - Rèn luyện sự khéo léo, tỉ mỉ: Trong suốt quá trình mày mò lắp ráp, bé sẽ ",
    "link": "https://shopee.vn/product/89965307/1664739467",
    "image": "https://cf.shopee.vn/file/e6f82144c216e706af1cfa13cd2d3348",
    "shop_name": "DoChoiHuyHoang",
    "occasion": "OCC_BIRTHDAY",
    "season": "Hạ"
  },
  {
    "name": "Bộ Đồ Chơi Mô Hình 12 Công Chúa Disney",
    "desc": "Chất liệu: an toàn, không độc hai  CÔNG DỤNG - Rèn luyện sự khéo léo, tỉ mỉ: Trong suốt quá trình mày mò lắp ráp, bé sẽ ",
    "link": "https://shopee.vn/product/89965307/1591789914",
    "image": "https://cf.shopee.vn/file/d140bd005e3894571c91b05cf070e72e",
    "shop_name": "DoChoiHuyHoang",
    "occasion": "OCC_BIRTHDAY",
    "season": "Hạ"
  },
  {
    "name": "Hoa tai móc câu bạc giá xinh giá tốt các chị em",
    "desc": "Shop: Bạc kim yến Lâm  link shopee : https://shopee.vn/vanthanhcntt04  CHÁT NGAY VỚI SHOP ĐỂ NHẬN ĐƯỢC NHIỀU ƯU ĐÃI  📌Tu",
    "link": "https://shopee.vn/product/37893728/1138507826",
    "image": "https://cf.shopee.vn/file/4abd0c29d9c8d7375d9bea35888022e4",
    "shop_name": "Bạc Kim Yến Lâm",
    "occasion": "OCC_ANNIVERSARY",
    "season": "Đông"
  }
] as const;

const HINTS: Record<string, string[]> = {
  OCC_TET: ["tết", "trà", "hạt", "mứt"], OCC_VALENTINE: ["socola", "hoa", "nước hoa", "trang sức"],
  OCC_8_3: ["mỹ phẩm", "hoa", "khăn lụa", "massage"], OCC_20_10: ["dưỡng da", "nến thơm", "túi xách"],
  OCC_TRUNG_THU: ["bánh trung thu", "lồng đèn", "trà"], OCC_XMAS: ["giáng sinh", "noel", "áo len", "cốc"],
  OCC_20_11: ["bút", "sổ tay", "khăn choàng"], OCC_BIRTHDAY: ["quà", "sách", "đồng hồ"],
  OCC_ANNIVERSARY: ["album", "trang sức", "hoa"],
};
const SEASON_HINTS: Record<string, string[]> = {
  Xuân: ["hoa", "trà", "tết"], Hạ: ["bình nước", "kem chống nắng", "mũ"],
  Thu: ["nến", "khăn", "trà"], Đông: ["áo len", "khăn", "cốc giữ nhiệt"],
};
function list(data: any): any[] { return Array.isArray(data?.data) ? data.data : Array.isArray(data?.data?.data) ? data.data.data : []; }
function score(item: any, occasion?: string, season?: string, group?: string): number {
  const text = `${item.name || ""} ${item.category_name || item.cate || ""} ${item.desc || ""}`.toLocaleLowerCase("vi");
  const hints = [...(HINTS[occasion || ""] || []), ...(SEASON_HINTS[season || ""] || [])];
  const matches = hints.filter(word => text.includes(word)).length;
  const groups = enrichGift(String(item.name || ""), String(item.desc || "")).groups;
  return matches * 3 + (group && groups.includes(group as CatalogGroup) ? 2 : 0)
    + (occasion && item.occasion === occasion ? 10 : 0) + (season && item.season === season ? 5 : 0);
}
async function exists(url: string): Promise<boolean> {
  const pool = createCatalogPool();
  try { await pool.connect();
    const result = await pool.request().input("url", sql.NVarChar(2048), url).query(
      "SELECT TOP 1 1 AS found FROM dbo.CatalogGiftDrafts WHERE original_url=@url UNION ALL SELECT TOP 1 1 FROM dbo.CatalogGifts WHERE original_url=@url");
    return result.recordset.length > 0;
  } finally { await pool.close(); }
}
export async function scanTrends(input: any) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Bộ lọc không hợp lệ.");
  const count = input.count ?? 10;
  if (!Number.isInteger(count) || count < 1 || count > 20 ||
    input.group && !CATALOG_GROUPS.includes(input.group) ||
    [input.occasion, input.season].some(value => value != null && (typeof value !== "string" || value.length > 128))) throw new Error("Bộ lọc không hợp lệ.");
  let key: string | null = null;
  try { key = await getAccessKey(); } catch { /* curated products still work without a campaign */ }
  const candidates: any[] = [];
  if (key) for (const endpoint of ["top_products", "datafeeds?domain=shopee.vn&limit=20&page=1", "datafeeds?domain=lazada.vn&limit=20&page=1", "datafeeds?domain=tiki.vn&limit=20&page=1"]) {
    try { candidates.push(...list(await accessTrade(endpoint, key))); } catch { /* use verified curated products */ }
  }
  const ranked = candidates.filter(item => item?.name && (item?.link || item?.url) && item?.image && item?.aff_link)
    .sort((a, b) => score(b, input.occasion, input.season, input.group) - score(a, input.occasion, input.season, input.group))
    .concat([...CURATED_TREND_GIFTS].sort((a, b) => score(b, input.occasion, input.season, input.group) - score(a, input.occasion, input.season, input.group)));
  const items = [];
  const seen = new Set<string>();
  let failedCount = 0;
  for (const raw of ranked) {
    if (items.length >= count) break;
    let originalUrl: string;
    try { originalUrl = checkedUrl(String(raw.link || raw.url)).href; } catch { failedCount++; continue; }
    if (seen.has(originalUrl)) continue;
    seen.add(originalUrl);
    try {
      if (await exists(originalUrl)) continue;
      const title = String(raw.name).trim().slice(0,255);
      const enriched = enrichGift(title, String(raw.short_desc || raw.desc || "null") === "null" ? "" : String(raw.short_desc || raw.desc || ""), input.occasion, input.season, input.group);
      const imageUrl = await mirrorCatalogImage(String(raw.image));
      let affiliateUrl = originalUrl;
      if (raw.aff_link) affiliateUrl = checkedUrl(String(raw.aff_link)).href;
      else try { affiliateUrl = (await convertOne(originalUrl)).value.affiliateUrl; } catch { /* no approved campaign; keep original link */ }
      try {
        items.push(await createDraft({title, description:enriched.description, imageUrl,
          platform:platformFor(originalUrl), provider:String(raw.shop_name || raw.merchant || "").slice(0,255) || null,
          affiliateUrl, originalUrl, tags:enriched.tags, groups:enriched.groups,
          occasionTag:input.occasion || null, seasonTag:input.season || null, sourceType:"AI_TREND"}));
      } catch (error) { await deleteUploadedObject(catalogStorageKey(imageUrl.split("/").at(-1)!)); throw error; }
    } catch { failedCount++; }
  }
  return {items, createdCount:items.length, failedCount};
}
