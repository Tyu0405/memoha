import { NextResponse } from "next/server";
import { requireUser } from "../../../../../../server/auth/require-user.ts";
import { withUserContext } from "../../../../../../server/db/tenant.ts";
import { actOnGiftFollowup } from "../../../../../../features/gifts/followups.ts";
import { assertGiftWritesOpen } from "../../../../../../features/gifts/write-gate.ts";

export async function POST(request: Request, { params }: { params: Promise<{ deliveryId: string; eventId: string; occurrenceDate: string }> }) {
  try {
    const user = await requireUser(request.headers);
    assertGiftWritesOpen();
    const { deliveryId, eventId, occurrenceDate } = await params;
    const body = await request.json().catch(() => null);
    const result = await withUserContext(user.userId, tx => actOnGiftFollowup(tx, user.userId, deliveryId, eventId, occurrenceDate, body));
    return NextResponse.json(result);
  } catch (error: any) {
    const status = error?.statusCode || 500;
    return NextResponse.json({ code: status === 404 ? "NOT_FOUND" : status === 409 ? "STATE_CONFLICT" : status === 400 ? "VALIDATION_ERROR" : "INTERNAL_ERROR", message: status === 500 ? "Không thể xử lý lời nhắc quà." : error.message }, { status });
  }
}
