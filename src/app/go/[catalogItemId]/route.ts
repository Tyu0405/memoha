import { NextResponse } from "next/server";
import { openCatalogGift } from "../../../features/catalog/click.ts";

export async function GET(_request: Request, { params }: { params: Promise<{ catalogItemId: string }> }) {
  const { catalogItemId } = await params;
  const destination = await openCatalogGift(catalogItemId);
  if (!destination) return new NextResponse("Không tìm thấy liên kết.", { status: 404, headers: { "Referrer-Policy": "no-referrer" } });
  return NextResponse.redirect(destination.location, { status: 302, headers: { "Referrer-Policy": "no-referrer" } });
}
