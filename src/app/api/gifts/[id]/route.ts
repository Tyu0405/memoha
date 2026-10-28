import { NextResponse } from "next/server";
import { requireUser } from "../../../../server/auth/require-user.ts";
import { withUserContext } from "../../../../server/db/tenant.ts";
import { transitionGift } from "../../../../features/gifts/repository.ts";
import type { GiftStatus } from "../../../../features/gifts/types.ts";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(request.headers);
    const body = await request.json();
    if (Object.keys(body).some(key => !["status", "givenAt", "reactionNote"].includes(key)) || typeof body.status !== "string") {
      return NextResponse.json({ message: "Dữ liệu trạng thái quà không hợp lệ." }, { status: 400 });
    }
    const { id } = await params;
    const item = await withUserContext(user.userId, tx => transitionGift(tx, user.userId, id, body.status as GiftStatus, body.givenAt, body.reactionNote));
    return item ? NextResponse.json(item) : NextResponse.json({ message: "Không tìm thấy kế hoạch quà." }, { status: 404 });
  } catch (error: any) {
    const status = error?.statusCode || 400;
    return NextResponse.json({ message: error?.message || "Không thể cập nhật kế hoạch quà." }, { status });
  }
}
