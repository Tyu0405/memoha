import { NextResponse } from "next/server";
import { requireUser } from "../../../server/auth/require-user.ts";
import { withUserContext } from "../../../server/db/tenant.ts";
import { listGifts, saveGift } from "../../../features/gifts/repository.ts";
import { assertGiftWritesOpen } from "../../../features/gifts/write-gate.ts";

export async function GET(request: Request) {
  try {
    const user = await requireUser(request.headers);
    const eventId = new URL(request.url).searchParams.get("eventId");
    if (eventId && !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(eventId)) return NextResponse.json({ message: "eventId không hợp lệ." }, { status: 400 });
    const items = await withUserContext(user.userId, async tx => {
      if (eventId) {
        const event = await tx.request().input("userId", user.userId).input("eventId", eventId).query("SELECT 1 FROM dbo.SchedulesEvents WHERE user_id=@userId AND event_id=@eventId");
        if (!event.recordset.length) return null;
      }
      return listGifts(tx, user.userId, eventId, new URL(request.url).searchParams.get("includeArchived") === "true");
    });
    if (!items) return NextResponse.json({ message: "Không tìm thấy sự kiện." }, { status: 404 });
    return NextResponse.json({ items });
  } catch (error: any) {
    const status = error?.statusCode || 500;
    return NextResponse.json({ message: status === 500 ? "Không thể tải kế hoạch quà." : error.message }, { status });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser(request.headers);
    assertGiftWritesOpen();
    const body = await request.json().catch(() => null);
    const item = await withUserContext(user.userId, tx => saveGift(tx, user.userId, body));
    return NextResponse.json(item, { status: 201 });
  } catch (error: any) {
    const status = error?.statusCode || 500;
    return NextResponse.json({ message: status === 500 ? "Không thể lưu kế hoạch quà." : error.message }, { status });
  }
}
