import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "../../../../server/auth/require-user.ts";
import { getPlaceRecommendations } from "../../../../features/places/recommendations.ts";

export async function POST(request: NextRequest) {
  try {
    const actor = await requireUser(request.headers);

    let body: any = {};
    try {
      body = await request.json();
    } catch {}

    const result = await getPlaceRecommendations(actor.userId, body);
    return NextResponse.json(result, { status: 200 });
  } catch (err: any) {
    if (err.statusCode === 401 || err.message === "Vui lòng đăng nhập.") {
      return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Vui lòng đăng nhập." } }, { status: 401 });
    }
    if (err.statusCode === 403) {
      return NextResponse.json({ error: { code: "FORBIDDEN", message: "Tài khoản chưa có quyền truy cập." } }, { status: 403 });
    }
    return NextResponse.json({ error: { code: "INTERNAL_ERROR", message: "Đã có lỗi xảy ra khi gợi ý địa điểm." } }, { status: 500 });
  }
}
