import { NextResponse } from "next/server";
import { requireCatalogAdmin } from "../../../../server/auth/require-user.ts";
import { createCatalogPlatform, listCatalogPlatforms } from "../../../../features/catalog/platforms.ts";

export async function GET(request: Request) {
  try {
    await requireCatalogAdmin(request.headers);
    return NextResponse.json({ items: await listCatalogPlatforms() });
  } catch (error: any) {
    return NextResponse.json({ message: error?.message || "Không thể tải danh sách nền tảng." }, { status: error?.statusCode || 500 });
  }
}

export async function POST(request: Request) {
  try {
    await requireCatalogAdmin(request.headers);
    const body = await request.json();
    if (typeof body?.code !== "string" || typeof body?.name !== "string") return NextResponse.json({ message: "Cần nhập mã và tên nền tảng." }, { status: 400 });
    await createCatalogPlatform(body.code, body.name);
    return NextResponse.json({ created: true }, { status: 201 });
  } catch (error: any) {
    const status = error?.statusCode || (error?.number === 2627 || error?.number === 2601 ? 409 : 400);
    return NextResponse.json({ message: status === 409 ? "Mã nền tảng đã tồn tại." : error?.message || "Không thể thêm nền tảng." }, { status });
  }
}
