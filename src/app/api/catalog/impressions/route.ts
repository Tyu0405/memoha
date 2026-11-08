import { NextResponse } from "next/server";
import { requireUser } from "../../../../server/auth/require-user.ts";
import { withUserContext } from "../../../../server/db/tenant.ts";
import { recordCatalogImpressions } from "../../../../features/catalog/analytics.ts";

export async function POST(request: Request) {
  try {
    const user = await requireUser(request.headers);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body) || !Array.isArray(body.catalogItemIds)) {
      return NextResponse.json(
        { code: "VALIDATION_ERROR", message: "Danh sách catalogItemIds không hợp lệ." },
        { status: 400 },
      );
    }
    const result = await withUserContext(user.userId, tx =>
      recordCatalogImpressions(body.catalogItemIds, tx),
    );
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error: any) {
    const status = Number(error?.statusCode) || (error?.status === "UNAUTHORIZED" ? 401 : 500);
    const code = status === 401 ? "UNAUTHENTICATED" : status === 400 ? "VALIDATION_ERROR" : "INTERNAL_ERROR";
    return NextResponse.json(
      { code, message: status === 500 ? "Không thể ghi nhận lượt hiển thị." : error?.message || "Dữ liệu không hợp lệ." },
      { status },
    );
  }
}
