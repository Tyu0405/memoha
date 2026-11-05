import { NextResponse } from "next/server";
import { requireCatalogAdmin } from "../../../../../server/auth/require-user.ts";
import { deleteUnusedCatalogPlatform, setCatalogPlatformActive, updateCatalogPlatform } from "../../../../../features/catalog/platforms.ts";

type Context = { params: Promise<{ code: string }> };

export async function PATCH(request: Request, { params }: Context) {
  try {
    await requireCatalogAdmin(request.headers);
    const { code } = await params;
    const body = await request.json();
    if (Object.keys(body || {}).length === 1 && typeof body.isActive === "boolean") {
      if (!await setCatalogPlatformActive(code, body.isActive)) return NextResponse.json({ message: "Không tìm thấy nền tảng." }, { status: 404 });
      return NextResponse.json({ isActive: body.isActive });
    }
    if (Object.keys(body || {}).length !== 1 || typeof body.name !== "string") return NextResponse.json({ message: "Dữ liệu nền tảng không hợp lệ." }, { status: 400 });
    if (!await updateCatalogPlatform(code, body.name)) return NextResponse.json({ message: "Không tìm thấy nền tảng." }, { status: 404 });
    return NextResponse.json({ updated: true });
  } catch (error: any) {
    return NextResponse.json({ message: error?.message || "Không thể cập nhật nền tảng." }, { status: error?.statusCode || 400 });
  }
}

export async function DELETE(request: Request, { params }: Context) {
  try {
    await requireCatalogAdmin(request.headers);
    const { code } = await params;
    const result = await deleteUnusedCatalogPlatform(code);
    if (result === "NOT_FOUND") return NextResponse.json({ message: "Không tìm thấy nền tảng." }, { status: 404 });
    if (result === "IN_USE") return NextResponse.json({ code: "CATALOG_PLATFORM_IN_USE", message: "Nền tảng đang được quà tặng sử dụng; hãy ẩn nền tảng thay vì xóa." }, { status: 409 });
    return NextResponse.json({ deleted: true });
  } catch (error: any) {
    return NextResponse.json({ message: error?.message || "Không thể xóa nền tảng." }, { status: error?.statusCode || 400 });
  }
}
