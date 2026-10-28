import { NextResponse } from "next/server";
import { requireUser } from "../../../server/auth/require-user.ts";
import { withUserContext } from "../../../server/db/tenant.ts";
import { listGifts, saveGift } from "../../../features/gifts/repository.ts";

export async function GET(request: Request) {
  try {
    const user = await requireUser(request.headers);
    const items = await withUserContext(user.userId, tx => listGifts(tx, user.userId));
    return NextResponse.json({ items });
  } catch (error: any) {
    const status = error?.statusCode || 500;
    return NextResponse.json({ message: error?.message || "Không thể tải kế hoạch quà." }, { status });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser(request.headers);
    const item = await withUserContext(user.userId, async tx => saveGift(tx, user.userId, await request.json()));
    return NextResponse.json(item, { status: 201 });
  } catch (error: any) {
    const status = error?.statusCode || (error?.message?.includes("quà") || error?.message?.includes("người thân") ? 400 : 500);
    return NextResponse.json({ message: error?.message || "Không thể lưu kế hoạch quà." }, { status });
  }
}
