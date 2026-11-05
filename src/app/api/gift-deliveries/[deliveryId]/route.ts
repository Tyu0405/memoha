import { NextResponse } from "next/server";
import { requireUser } from "../../../../server/auth/require-user.ts";
import { withUserContext } from "../../../../server/db/tenant.ts";
import { updateDelivery, removeDelivery } from "../../../../features/gifts/canonical.ts";
import { assertGiftWritesOpen } from "../../../../features/gifts/write-gate.ts";

async function handle(request: Request, params: Promise<{ deliveryId: string }>, method: "PATCH" | "DELETE") {
  try {
    const user = await requireUser(request.headers);
    assertGiftWritesOpen();
    const { deliveryId } = await params;
    const body = method === "PATCH" ? await request.json().catch(() => null) : null;
    const result = await withUserContext<string | { status: string }>(user.userId, tx => method === "PATCH" ? updateDelivery(tx, user.userId, deliveryId, body) : removeDelivery(tx, user.userId, deliveryId));
    return NextResponse.json(typeof result === "string" ? { status: result } : result);
  } catch (error: any) {
    const status = error?.statusCode || 500;
    return NextResponse.json({ code: status === 404 ? "NOT_FOUND" : status === 409 ? "STATE_CONFLICT" : status === 400 ? "VALIDATION_ERROR" : "INTERNAL_ERROR", message: status === 500 ? "Khong the cap nhat lan tang." : error.message }, { status });
  }
}
export const PATCH = (request: Request, { params }: { params: Promise<{ deliveryId: string }> }) => handle(request, params, "PATCH");
export const DELETE = (request: Request, { params }: { params: Promise<{ deliveryId: string }> }) => handle(request, params, "DELETE");
