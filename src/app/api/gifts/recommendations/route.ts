import { NextResponse } from "next/server";
import { requireUser } from "../../../../server/auth/require-user.ts";
import { withUserContext } from "../../../../server/db/tenant.ts";
import { getRecommendedGiftsForUser } from "../../../../features/recommendations/service.ts";
import { giftUuid } from "../../../../features/gifts/canonical.ts";

export async function GET(request: Request) {
  try {
    const user = await requireUser(request.headers);
    const params = new URL(request.url).searchParams;
    const relativeId = params.get("relativeId");
    if (relativeId && !giftUuid.test(relativeId)) {
      return NextResponse.json({ code: "VALIDATION_ERROR", message: "Người nhận không hợp lệ." }, { status: 400 });
    }
    const rawLimit = params.get("limit");
    const limit = rawLimit === null ? 12 : Number(rawLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 20) {
      return NextResponse.json({ code: "VALIDATION_ERROR", message: "Số lượng gợi ý không hợp lệ." }, { status: 400 });
    }
    const result = await withUserContext(user.userId, tx =>
      getRecommendedGiftsForUser(tx, user.userId, {
        relativeId: relativeId || null,
        limit,
      }),
    );
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error: any) {
    const status = error?.statusCode || (error?.message?.includes("Không tìm thấy") ? 404 : 500);
    return NextResponse.json(
      {
        code: status === 401 ? "UNAUTHENTICATED" : status === 404 ? "NOT_FOUND" : "INTERNAL_ERROR",
        message: status === 500 ? "Không thể tải gợi ý quà." : error.message,
      },
      { status },
    );
  }
}
