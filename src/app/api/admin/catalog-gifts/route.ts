import { NextResponse } from "next/server";
import { requireCatalogAdmin } from "../../../../server/auth/require-user.ts";
import { listCatalogGifts, publishCatalogGift } from "../../../../features/catalog/repository.ts";

export async function GET(request: Request) {
  try { await requireCatalogAdmin(request.headers); return NextResponse.json({ items: await listCatalogGifts() }); }
  catch (error: any) { return NextResponse.json({ message: error?.message || "Không có quyền quản lý danh mục." }, { status: error?.statusCode || 500 }); }
}

export async function POST(request: Request) {
  try {
    const admin = await requireCatalogAdmin(request.headers);
    const item = await publishCatalogGift(admin.userId, await request.json());
    return NextResponse.json(item, { status: 201 });
  } catch (error: any) {
    const status = error?.statusCode || 400;
    return NextResponse.json({ message: error?.message || "Không thể lưu sản phẩm." }, { status });
  }
}
