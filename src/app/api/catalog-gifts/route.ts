import { NextResponse } from "next/server";
import sql from "mssql";
import { requireUser } from "../../../server/auth/require-user.ts";
import { withUserContext } from "../../../server/db/tenant.ts";

// Public "khám phá thêm quà" catalog for signed-in users. Active items only,
// ordered newest first, limited to keep the discovery rail light.
// Excludes known broken or out-of-stock links (NHA-108-BUG-01).
export async function GET(request: Request) {
  try {
    const user = await requireUser(request.headers);
    const rawLimit = new URL(request.url).searchParams.get("limit");
    const limit = rawLimit === null ? 20 : Number(rawLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      return NextResponse.json({ code: "VALIDATION_ERROR", message: "Số lượng gợi ý không hợp lệ." }, { status: 400 });
    }
    const items = await withUserContext(user.userId, async tx => {
      const rows = (await tx.request().input("limit", sql.Int, limit).query(`
        SELECT TOP (@limit) catalog_item_id, title, description, image_url, platform, affiliate_url, provider
        FROM dbo.CatalogGifts
        WHERE is_active = 1
          AND link_health_status NOT IN ('OUT_OF_STOCK', 'LINK_BROKEN')
        ORDER BY created_at DESC, catalog_item_id
      `)).recordset;
      return rows.map(row => ({
        catalogItemId: row.catalog_item_id,
        title: row.title,
        description: row.description,
        imageUrl: row.image_url,
        platform: row.platform,
        provider: row.provider ?? null,
        affiliateUrl: row.affiliate_url,
      }));
    });
    return NextResponse.json({ items });
  } catch (error: any) {
    if (error?.statusCode === 401) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Chưa đăng nhập" }, { status: 401 });
    return NextResponse.json({ code: "INTERNAL_ERROR", message: error?.message || "Không thể tải kho quà." }, { status: 500 });
  }
}
