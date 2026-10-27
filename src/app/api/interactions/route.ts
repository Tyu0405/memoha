import { NextResponse } from "next/server";
import { requireUser } from "../../../server/auth/require-user.ts";
import { recordInteractionService, listInteractionsService } from "../../../features/interactions/service.ts";

export async function GET(request: Request) {
  try {
    const actor = await requireUser(request.headers);
    const { searchParams } = new URL(request.url);
    const relativeId = searchParams.get("relativeId") || undefined;
    const items = await listInteractionsService(actor.userId, relativeId);
    return NextResponse.json({ items });
  } catch (err: any) {
    const status = err.statusCode || 500;
    return NextResponse.json({ message: err.message || "Lỗi truy vấn tương tác." }, { status });
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireUser(request.headers);
    const body = await request.json();
    const note = await recordInteractionService(actor.userId, body);
    return NextResponse.json(note, { status: 201 });
  } catch (err: any) {
    const status = err.statusCode || 400;
    return NextResponse.json({ message: err.message || "Dữ liệu tương tác không hợp lệ." }, { status });
  }
}
