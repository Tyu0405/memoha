import { NextRequest, NextResponse } from "next/server";
import { getPublishedPlaceImageBytes } from "../../../../../../features/places/image.ts";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ placeId: string }> }
) {
  const { placeId } = await params;

  try {
    const bytes = await getPublishedPlaceImageBytes(placeId);
    if (!bytes) {
      return NextResponse.json({ error: { code: "NOT_FOUND", message: "Ảnh địa điểm không tồn tại hoặc bài viết đã bị ẩn." } }, { status: 404 });
    }

    const response = new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": "image/webp",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
      },
    });
    return response;
  } catch {
    return NextResponse.json({ error: { code: "INTERNAL_ERROR", message: "Không thể tải ảnh địa điểm." } }, { status: 500 });
  }
}
