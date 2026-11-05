import { NextResponse } from "next/server";
import { requireUser } from "../../../server/auth/require-user.ts";
import { withUserContext } from "../../../server/db/tenant.ts";
import { createGiftItem, listGiftItems } from "../../../features/gifts/canonical.ts";
import { assertGiftWritesOpen } from "../../../features/gifts/write-gate.ts";

function errorResponse(error: unknown) {
  const status = (error as { statusCode?: number })?.statusCode || 500;
  return NextResponse.json({ code: status === 401 ? "UNAUTHENTICATED" : status === 404 ? "NOT_FOUND" : status === 409 ? "STATE_CONFLICT" : status === 400 ? "VALIDATION_ERROR" : "INTERNAL_ERROR", message: status === 500 ? "Không thể xử lý quà tặng." : (error as Error).message }, { status });
}

export async function GET(request: Request) {
  try {
    const user = await requireUser(request.headers);
    const params = new URL(request.url).searchParams;
    const items = await withUserContext(user.userId, tx => listGiftItems(tx, user.userId, params.get("relativeId") || undefined, params.get("includeArchived") === "true", undefined, params.get("status") || undefined));
    return NextResponse.json({ items });
  } catch (error) { return errorResponse(error); }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser(request.headers);
    assertGiftWritesOpen();
    const body = await request.json().catch(() => null);
    const item = await withUserContext(user.userId, tx => createGiftItem(tx, user.userId, body));
    return NextResponse.json(item, { status: 201 });
  } catch (error) { return errorResponse(error); }
}
