import { NextResponse } from "next/server";
import { requireUser } from "../../../server/auth/require-user.ts";
import { withUserContext } from "../../../server/db/tenant.ts";
import { recommendGifts } from "../../../features/recommendations/match.ts";
import { giftUuid } from "../../../features/gifts/canonical.ts";

export async function GET(request: Request) {
  try {
    const user = await requireUser(request.headers);
    const relativeId = new URL(request.url).searchParams.get("relativeId") || "";
    if (!giftUuid.test(relativeId)) return NextResponse.json({ code: "VALIDATION_ERROR", message: "Người nhận không hợp lệ." }, { status: 400 });
    const items = await withUserContext(user.userId, tx => recommendGifts(tx, user.userId, relativeId, 20));
    return NextResponse.json({ items });
  } catch (error: any) {
    const status = error?.statusCode || 500;
    return NextResponse.json({ code: status === 401 ? "UNAUTHENTICATED" : "INTERNAL_ERROR", message: status === 500 ? "Không thể tải gợi ý." : error.message }, { status });
  }
}
