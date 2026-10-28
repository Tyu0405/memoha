import { NextResponse } from "next/server";
import { requireUser } from "../../../../../server/auth/require-user.ts";
import { withUserContext } from "../../../../../server/db/tenant.ts";
import { recommendGifts } from "../../../../../features/recommendations/match.ts";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(request.headers);
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const rawLimit = searchParams.get("limit");
    const limit = rawLimit === null ? 8 : Number(rawLimit);
    if (!Number.isInteger(limit) || limit < 0 || limit > 20) return NextResponse.json({ message: "Số gợi ý không hợp lệ." }, { status: 400 });
    const items = await withUserContext(user.userId, tx => recommendGifts(tx, user.userId, id, limit));
    return NextResponse.json({ items });
  } catch (error: any) {
    const status = error?.statusCode || (error?.message?.includes("Không tìm thấy") ? 404 : 500);
    return NextResponse.json({ message: error?.message || "Không thể tải gợi ý quà." }, { status });
  }
}
