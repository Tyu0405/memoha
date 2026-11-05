import { NextResponse } from "next/server";
import { requireUser } from "../../../server/auth/require-user.ts";
import { withUserContext } from "../../../server/db/tenant.ts";
import { createEvent, listEvents } from "../../../features/events/repository.ts";
import { validateEventInput } from "../../../features/events/validation.ts";
import type { EventInput } from "../../../features/events/types.ts";
import { listEventGifts } from "../../../features/gifts/repository.ts";
import { randomUUID } from "node:crypto";

export async function GET(request: Request) {
  try {
    const user = await requireUser(request.headers);
    const events = await withUserContext(user.userId, async tx => {
      const events = await listEvents(tx, user.userId);
      const gifts = await listEventGifts(tx, user.userId);
      const byEvent = new Map<string, typeof gifts>();
      for (const gift of gifts) if (gift.eventId) byEvent.set(gift.eventId, [...(byEvent.get(gift.eventId) || []), gift]);
      return events.map(event => ({ ...event, gifts: byEvent.get(event.eventId) || [] }));
    });
    return NextResponse.json({ events });
  } catch (err: any) {
    if (err?.statusCode === 401) {
      return NextResponse.json({ code: "UNAUTHENTICATED", message: "Chưa đăng nhập" }, { status: 401 });
    }
    if (err?.statusCode === 403) return NextResponse.json({ code: "FORBIDDEN", message: "Không có quyền truy cập." }, { status: 403 });
    return NextResponse.json({ message: "Lỗi máy chủ" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser(request.headers);
    const rawBody: unknown = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
      return NextResponse.json({ code: "INVALID_REQUEST", message: "Dữ liệu sự kiện không hợp lệ." }, { status: 400 });
    }
    const body = rawBody as EventInput;

    const validationError = validateEventInput(body);
    if (validationError) {
      return NextResponse.json({ code: !body.eventTypeId && !body.eventType ? "EVENT_TYPE_REQUIRED" : "INVALID_REQUEST", message: validationError }, { status: 400 });
    }

    const created = await withUserContext(user.userId, async tx => {
      return createEvent(tx, user.userId, body);
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err: any) {
    if (err?.statusCode === 401) {
      return NextResponse.json({ code: "UNAUTHENTICATED", message: "Chưa đăng nhập" }, { status: 401 });
    }
    if (err?.statusCode === 403) return NextResponse.json({ code: "FORBIDDEN", message: "Không có quyền truy cập." }, { status: 403 });
    if (err?.statusCode === 404 && err?.code === "EVENT_TYPE_NOT_FOUND") {
      return NextResponse.json({ code: "EVENT_TYPE_NOT_FOUND", message: "Không tìm thấy loại dịp." }, { status: 404 });
    }
    const correlationId = randomUUID();
    console.error("EVENT_CREATE_FAILED", correlationId, err instanceof Error ? err.name : "UnknownError");
    return NextResponse.json({ code: "EVENT_CREATE_FAILED", message: "Chưa lưu được sự kiện. Vui lòng thử lại.", correlationId }, { status: 500 });
  }
}
