import { NextResponse } from "next/server";
import { requireUser } from "../../../../server/auth/require-user.ts";
import { withUserContext } from "../../../../server/db/tenant.ts";
import { transitionGift } from "../../../../features/gifts/repository.ts";
import type { GiftStatus } from "../../../../features/gifts/types.ts";
import { assertGiftWritesOpen } from "../../../../features/gifts/write-gate.ts";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(request.headers);
    assertGiftWritesOpen();
    const body = await request.json();
    if (Object.keys(body).some(key => !["status", "givenAt", "reaction", "reactionNote", "eventId"].includes(key)) || (body.status !== undefined && typeof body.status !== "string") || (body.eventId !== undefined && body.eventId !== null && (typeof body.eventId !== "string" || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(body.eventId)))) {
      return NextResponse.json({ message: "Dữ liệu trạng thái quà không hợp lệ." }, { status: 400 });
    }
    const { id } = await params;
    const item = await withUserContext(user.userId, tx => transitionGift(tx, user.userId, id, body.status as GiftStatus | undefined, body.givenAt, body.reactionNote, body.eventId, body.reaction));
    return item ? NextResponse.json(item) : NextResponse.json({ message: "Không tìm thấy kế hoạch quà." }, { status: 404 });
  } catch (error: any) {
    const status = error?.statusCode || 500;
    return NextResponse.json({ message: status === 500 ? "Không thể cập nhật kế hoạch quà." : error.message }, { status });
  }
}
