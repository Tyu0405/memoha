import { NextRequest, NextResponse } from "next/server";
import { listCommunityPlaces } from "../../../../features/places/service.ts";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const city = searchParams.get("city") || undefined;
    const category = searchParams.get("category") || undefined;
    const cursor = searchParams.get("cursor");
    const limit = Number(searchParams.get("limit")) || 20;

    const result = await listCommunityPlaces({ city, category, cursor, limit });
    return NextResponse.json(result, { status: 200 });
  } catch {
    return NextResponse.json({ error: { code: "INTERNAL_ERROR", message: "Đã có lỗi xảy ra khi tải bài cộng đồng." } }, { status: 500 });
  }
}
