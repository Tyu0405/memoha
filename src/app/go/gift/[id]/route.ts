import { NextResponse } from "next/server";
import sql from "mssql";
import { createCatalogPool } from "../../../../server/db/pools.ts";
import { isAllowedAffiliateUrl } from "../../../../features/catalog/validate-url.ts";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return new NextResponse("Mã quà tặng không hợp lệ.", {
      status: 400,
      headers: { "Referrer-Policy": "no-referrer" },
    });
  }

  const pool = createCatalogPool();
  try {
    await pool.connect();
    const result = await pool.request()
      .input("id", sql.UniqueIdentifier, id)
      .query<{ affiliate_url: string }>(`
        SELECT affiliate_url
        FROM dbo.CatalogGifts
        WHERE catalog_item_id = @id AND is_active = 1
      `);

    if (!result.recordset || result.recordset.length === 0) {
      return new NextResponse("Không tìm thấy liên kết hoặc quà tặng không còn hoạt động.", {
        status: 404,
        headers: { "Referrer-Policy": "no-referrer" },
      });
    }

    const affiliateUrl = (result.recordset[0].affiliate_url || "").trim();
    if (!isAllowedAffiliateUrl(affiliateUrl)) {
      return new NextResponse("Liên kết tiếp thị không nằm trong danh mục an toàn được phép.", {
        status: 403,
        headers: { "Referrer-Policy": "no-referrer" },
      });
    }

    // Fire and forget click count increment
    pool.request()
      .input("id", sql.UniqueIdentifier, id)
      .query("UPDATE dbo.CatalogGifts SET click_count = click_count + 1 WHERE catalog_item_id = @id")
      .catch(() => undefined);

    return NextResponse.redirect(affiliateUrl, {
      status: 302,
      headers: { "Referrer-Policy": "no-referrer" },
    });
  } catch {
    return new NextResponse("Đã có lỗi xảy ra khi chuyển hướng.", {
      status: 500,
      headers: { "Referrer-Policy": "no-referrer" },
    });
  } finally {
    await pool.close().catch(() => undefined);
  }
}
