import { NextResponse } from "next/server";
import { requireCatalogAdmin } from "../../../../../server/auth/require-user.ts";
import { deleteUnusedCatalogGift, isCatalogGiftId, setCatalogGiftActive, updateCatalogGift } from "../../../../../features/catalog/repository.ts";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireCatalogAdmin(request.headers);
    const body = await request.json();
    const { id } = await params;
    if (Object.keys(body).length === 1 && typeof body.isActive === "boolean") {
      if (!await setCatalogGiftActive(id, body.isActive)) return NextResponse.json({ message: "Không tìm thấy sản phẩm." }, { status: 404 });
      return NextResponse.json({ isActive: body.isActive });
    }
    const item = await updateCatalogGift(id, body);
    if (!item) return NextResponse.json({ message: "Không tìm thấy sản phẩm." }, { status: 404 });
    return NextResponse.json(item);
  } catch (error: any) {
    return NextResponse.json({ message: error?.message || "Không thể cập nhật sản phẩm." }, { status: error?.statusCode || 400 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireCatalogAdmin(request.headers);
    const { id } = await params;
    if (!isCatalogGiftId(id)) return NextResponse.json({ message: "Mã sản phẩm không hợp lệ." }, { status: 400 });
    const result = await deleteUnusedCatalogGift(id);
    if (result === "NOT_FOUND") return NextResponse.json({ message: "Không tìm thấy sản phẩm." }, { status: 404 });
    if (result === "IN_USE") return NextResponse.json({ code: "CATALOG_GIFT_IN_USE", message: "Món quà này đã được người dùng sử dụng nên không thể xóa, chỉ có thể ẩn đi." }, { status: 409 });
    if (result === "DRAFT_LINKED") return NextResponse.json({ code: "CATALOG_GIFT_DRAFT_LINKED", message: "Món quà này được liên kết với một bản nháp đã duyệt nên không thể xóa, chỉ có thể ẩn đi." }, { status: 409 });
    return NextResponse.json({ deleted: true });
  } catch (error: any) {
    return NextResponse.json({ message: error?.message || "Không thể xóa sản phẩm." }, { status: error?.statusCode || 400 });
  }
}
