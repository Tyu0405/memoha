import { NextResponse } from "next/server";
import { requireUser } from "../../../../../../server/auth/require-user.ts";
import { withUserContext } from "../../../../../../server/db/tenant.ts";
import { setGiftEventLink } from "../../../../../../features/gifts/canonical.ts";
import { assertGiftWritesOpen } from "../../../../../../features/gifts/write-gate.ts";

async function change(request: Request, params: Promise<{ deliveryId: string; eventId: string }>, linked: boolean) {
  try {
    const user = await requireUser(request.headers);
    assertGiftWritesOpen();
    const { deliveryId, eventId } = await params;
    await withUserContext(user.userId, tx => setGiftEventLink(tx, user.userId, deliveryId, eventId, linked));
    return NextResponse.json({ status: linked ? "LINKED" : "UNLINKED" });
  } catch (error: any) {
    const status = error?.statusCode || 500;
    return NextResponse.json({ code: status === 404 ? "NOT_FOUND" : status === 409 ? "STATE_CONFLICT" : status === 400 ? "VALIDATION_ERROR" : "INTERNAL_ERROR", message: status === 500 ? "Không thể thay đổi liên kết sự kiện." : error.message }, { status });
  }
}
export const PUT = (request: Request, { params }: { params: Promise<{ deliveryId: string; eventId: string }> }) => change(request, params, true);
export const DELETE = (request: Request, { params }: { params: Promise<{ deliveryId: string; eventId: string }> }) => change(request, params, false);
