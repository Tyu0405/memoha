import { NextResponse } from "next/server";
import { requireCatalogAdmin } from "../../../../../server/auth/require-user.ts";
import { setCatalogGiftActive } from "../../../../../features/catalog/repository.ts";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireCatalogAdmin(request.headers);
    const body = await request.json();
    if (Object.keys(body).length !== 1 || typeof body.isActive !== "boolean") return NextResponse.json({ message: "Chỉ nhận trạng thái hiển thị hợp lệ." }, { status: 400 });
    const { id } = await params;
    if (!await setCatalogGiftActive(id, body.isActive)) return NextResponse.json({ message: "Không tìm thấy sản phẩm." }, { status: 404 });
    return NextResponse.json({ isActive: body.isActive });
  } catch (error: any) { return NextResponse.json({ message: error?.message || "Không thể cập nhật sản phẩm." }, { status: error?.statusCode || 400 }); }
}
