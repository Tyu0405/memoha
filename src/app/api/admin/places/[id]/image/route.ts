import { NextRequest, NextResponse } from "next/server";
import { requireCatalogAdmin } from "../../../../../../server/auth/require-user.ts";
import { getSubmissionPlaceImageBytes } from "../../../../../../features/places/image.ts";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const admin = await requireCatalogAdmin(request.headers);
    const bytes = await getSubmissionPlaceImageBytes(admin.userId, id);

    if (!bytes) {
      return NextResponse.json({ error: { code: "NOT_FOUND", message: "Ảnh địa điểm chưa tải lên hoặc không tồn tại." } }, { status: 404 });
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
  } catch (err: any) {
    if (err.statusCode === 401 || err.statusCode === 403) {
      return NextResponse.json({ error: { code: "FORBIDDEN", message: "Yêu cầu quyền quản trị danh mục (CATALOG_ADMIN)." } }, { status: 403 });
    }
    return NextResponse.json({ error: { code: "INTERNAL_ERROR", message: "Đã có lỗi xảy ra." } }, { status: 500 });
  }
}
