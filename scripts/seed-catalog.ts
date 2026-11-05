// Seed sample catalog gifts for the "Khám phá thêm quà" discovery rail.
// Safe: only inserts when dbo.CatalogGifts is empty, so it never duplicates
// or overwrites real catalog data. Run with:
//   npm run db:migrate   (if not already up to date)
//   node --env-file-if-exists=.env.local --import tsx scripts/seed-catalog.ts
import { randomUUID } from "node:crypto";
import sql from "mssql";
import { createCatalogPool } from "../src/server/db/pools.ts";

type SeedGift = {
  title: string;
  description: string;
  imageUrl: string;
  platform: string;
  affiliateUrl: string;
  tags: Array<{ type: "LIKE" | "TABOO"; text: string }>;
  groups: string[];
};

const ITEMS: SeedGift[] = [
  {
    title: "Túi xách da thật",
    description: "Túi xách da bò cao cấp, quai chắc chắn, phù hợp đi làm hoặc dạo phố.",
    imageUrl: "https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=400&q=80&auto=format&fit=crop",
    platform: "SHOPEE",
    affiliateUrl: "https://shopee.vn/search?keyword=t%C3%BAi%20x%C3%A1ch%20da",
    tags: [{ type: "LIKE", text: "Thời trang" }, { type: "LIKE", text: "Túi xách" }],
    groups: ["Người thương", "Gia đình"],
  },
  {
    title: "Hoa tươi theo mùa",
    description: "Bó hoa tươi được gói đẹp, giao tận nơi trong ngày.",
    imageUrl: "https://images.unsplash.com/photo-1490750967868-88aa4486c946?w=400&q=80&auto=format&fit=crop",
    platform: "TIKI",
    affiliateUrl: "https://tiki.vn/search?q=hoa%20tuoi",
    tags: [{ type: "LIKE", text: "Hoa" }],
    groups: ["Người thương"],
  },
  {
    title: "Trà thảo mộc hộp quà",
    description: "Hộp trà thảo mộc phối vị, đóng hộp sang trọng làm quà tặng.",
    imageUrl: "https://images.unsplash.com/photo-1597481499750-3e6b22637e12?w=400&q=80&auto=format&fit=crop",
    platform: "LAZADA",
    affiliateUrl: "https://www.lazada.vn/catalog/?q=tra%20thao%20moc",
    tags: [{ type: "LIKE", text: "Trà" }],
    groups: ["Gia đình", "Người thương"],
  },
  {
    title: "Đồ gốm thủ công",
    description: "Bộ ấm chén gốm thủ công, men màu ấm, phù hợp trưng bày và sử dụng.",
    imageUrl: "https://images.unsplash.com/photo-1610701596007-11502861dcfa?w=400&q=80&auto=format&fit=crop",
    platform: "SHOPEE",
    affiliateUrl: "https://shopee.vn/search?keyword=%C4%91%E1%BB%93%20g%E1%BB%91m",
    tags: [{ type: "LIKE", text: "Đồ gốm" }],
    groups: ["Gia đình"],
  },
  {
    title: "Ví da nam",
    description: "Ví da bò may tay, nhiều ngăn tiện dụng.",
    imageUrl: "https://images.unsplash.com/photo-1627123424574-724758594e93?w=400&q=80&auto=format&fit=crop",
    platform: "LAZADA",
    affiliateUrl: "https://www.lazada.vn/catalog/?q=vi%20da%20nam",
    tags: [{ type: "LIKE", text: "Ví da" }, { type: "LIKE", text: "Thời trang" }],
    groups: ["Bạn thân", "Bạn bè"],
  },
  {
    title: "Khăn len cao cấp",
    description: "Khăn len mềm, giữ ấm tốt, màu trung tính dễ phối đồ.",
    imageUrl: "https://images.unsplash.com/photo-1520903920243-00d872a2d1c9?w=400&q=80&auto=format&fit=crop",
    platform: "TIKI",
    affiliateUrl: "https://tiki.vn/search?q=khan%20len",
    tags: [{ type: "LIKE", text: "Khăn" }],
    groups: ["Người thương"],
  },
  {
    title: "Sách bìa cứng",
    description: "Ấn bản bìa cứng, giấy đẹp, phù hợp làm quà cho người thích đọc.",
    imageUrl: "https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=400&q=80&auto=format&fit=crop",
    platform: "SHOPEE",
    affiliateUrl: "https://shopee.vn/search?keyword=s%C3%A1ch%20b%C3%ACa%20c%E1%BB%A9ng",
    tags: [{ type: "LIKE", text: "Sách" }],
    groups: ["Bạn thân"],
  },
  {
    title: "Nến thơm handmade",
    description: "Nến thơm sáp đậu nành, hương dịu nhẹ, thích hợp làm quà thư giãn.",
    imageUrl: "https://images.unsplash.com/photo-1602874801006-e26b9e5a5a05?w=400&q=80&auto=format&fit=crop",
    platform: "TIKI",
    affiliateUrl: "https://tiki.vn/search?q=nen%20thom",
    tags: [{ type: "LIKE", text: "Nến thơm" }],
    groups: ["Người thương", "Bạn thân"],
  },
];

function normalizeTag(text: string): string {
  return text.toLocaleLowerCase("vi").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("Seed is forbidden in production");
  const pool = createCatalogPool();
  const tx = new sql.Transaction(pool);
  let active = false;
  try {
    await pool.connect();
    await tx.begin();
    active = true;
    for (const item of ITEMS) {
      const exists = (await tx.request().input("title", sql.NVarChar(255), item.title)
        .query("SELECT 1 FROM dbo.CatalogGifts WHERE title = @title")).recordset.length > 0;
      if (exists) {
        console.log(`Skipping existing item: ${item.title}`);
        continue;
      }
      const id = randomUUID();
      await tx.request()
        .input("id", sql.UniqueIdentifier, id)
        .input("title", sql.NVarChar(255), item.title)
        .input("description", sql.NVarChar(1000), item.description)
        .input("imageUrl", sql.NVarChar(2048), item.imageUrl)
        .input("platform", sql.NVarChar(32), item.platform)
        .input("affiliateUrl", sql.NVarChar(2048), item.affiliateUrl)
        .query("INSERT dbo.CatalogGifts(catalog_item_id,title,description,image_url,platform,affiliate_url) VALUES(@id,@title,@description,@imageUrl,@platform,@affiliateUrl)");
      for (const tag of item.tags) {
        await tx.request()
          .input("id", sql.UniqueIdentifier, id)
          .input("type", sql.VarChar(8), tag.type)
          .input("text", sql.NVarChar(128), tag.text)
          .input("normalized", sql.NVarChar(128), normalizeTag(tag.text).slice(0, 128))
          .query("INSERT dbo.CatalogGiftTags(catalog_item_id,tag_type,tag_text,normalized_tag) VALUES(@id,@type,@text,@normalized)");
      }
      for (const group of item.groups) {
        await tx.request().input("id", sql.UniqueIdentifier, id).input("group", sql.NVarChar(32), group)
          .query("INSERT dbo.CatalogGiftGroups(catalog_item_id,relationship_group) VALUES(@id,@group)");
      }
    }
    await tx.commit();
    active = false;
    console.log(`Seeded ${ITEMS.length} catalog gift(s).`);
  } catch (error) {
    if (active) await tx.rollback();
    throw error;
  } finally {
    await pool.close();
  }
}

main().catch(error => {
  console.error("Catalog seed failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
