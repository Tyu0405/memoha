import { NextResponse } from "next/server";
import { requireUser } from "../../../server/auth/require-user.ts";
import { withUserContext } from "../../../server/db/tenant.ts";
import { createEvent, listEvents } from "../../../features/events/repository.ts";
import type { EventInput } from "../../../features/events/types.ts";

export async function GET(request: Request) {
  try {
    const user = await requireUser(request.headers);
    const events = await withUserContext(user.userId, async tx => {
      return listEvents(tx, user.userId);
    });
    return NextResponse.json({ events });
  } catch (err: any) {
    if (err?.statusCode === 401) {
      return NextResponse.json({ message: "Chưa đăng nhập" }, { status: 401 });
    }
    return NextResponse.json({ message: err?.message || "Lỗi máy chủ" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser(request.headers);
    const body: EventInput = await request.json();

    if (!body.title?.trim()) {
      return NextResponse.json({ message: "Tiêu đề sự kiện không được để trống" }, { status: 400 });
    }
    if (!body.date) {
      return NextResponse.json({ message: "Ngày sự kiện là bắt buộc" }, { status: 400 });
    }

    const created = await withUserContext(user.userId, async tx => {
      return createEvent(tx, user.userId, body);
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err: any) {
    if (err?.statusCode === 401) {
      return NextResponse.json({ message: "Chưa đăng nhập" }, { status: 401 });
    }
    return NextResponse.json({ message: err?.message || "Lỗi máy chủ" }, { status: 500 });
  }
}
