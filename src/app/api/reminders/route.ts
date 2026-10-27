import { NextResponse } from "next/server";
import { requireUser } from "../../../server/auth/require-user.ts";
import { withUserContext } from "../../../server/db/tenant.ts";
import { getReminderStatus } from "../../../features/reminders/planner.ts";

export async function GET(request: Request) {
  try {
    const user = await requireUser(request.headers);
    const { searchParams } = new URL(request.url);
    const eventId = searchParams.get("eventId");

    if (!eventId) {
      return NextResponse.json({ message: "eventId là bắt buộc" }, { status: 400 });
    }

    const statuses = await withUserContext(user.userId, async tx => {
      return getReminderStatus(tx, user.userId, eventId);
    });

    return NextResponse.json({ items: statuses });
  } catch (err: any) {
    if (err?.statusCode === 401) {
      return NextResponse.json({ message: "Chưa đăng nhập" }, { status: 401 });
    }
    return NextResponse.json({ message: err?.message || "Lỗi máy chủ" }, { status: 500 });
  }
}
