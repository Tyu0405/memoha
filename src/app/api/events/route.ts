import { NextResponse } from "next/server";
import { requireUser } from "../../../server/auth/require-user.ts";
import { withUserContext } from "../../../server/db/tenant.ts";
import { createEventWithReplay, listEvents } from "../../../features/events/repository.ts";
import { validateEventInputWithCode } from "../../../features/events/validation.ts";
import type { EventInput } from "../../../features/events/types.ts";
import { listEventGifts } from "../../../features/gifts/repository.ts";
import { randomUUID } from "node:crypto";
import { computeIdempotencyHash, UUID_REGEX } from "../../../features/places/activity-validation.ts";

export async function GET(request: Request) {
  try {
    const user = await requireUser(request.headers);
    const events = await withUserContext(user.userId, async (tx) => {
      const eventList = await listEvents(tx, user.userId);
      const gifts = await listEventGifts(tx, user.userId);
      const byEvent = new Map<string, typeof gifts>();
      for (const gift of gifts) {
        if (gift.eventId) {
          byEvent.set(gift.eventId, [...(byEvent.get(gift.eventId) || []), gift]);
        }
      }
      return eventList.map((event) => ({
        ...event,
        gifts: byEvent.get(event.eventId) || [],
      }));
    });
    return NextResponse.json({ events });
  } catch (err: any) {
    if (err?.statusCode === 401 || err?.code === "UNAUTHENTICATED") {
      return NextResponse.json({ code: "UNAUTHENTICATED", message: "Chưa đăng nhập" }, { status: 401 });
    }
    if (err?.statusCode === 403 || err?.code === "FORBIDDEN") {
      return NextResponse.json({ code: "FORBIDDEN", message: "Không có quyền truy cập." }, { status: 403 });
    }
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

    const validation = validateEventInputWithCode(body);
    if (validation) {
      const code = validation.code || (!body.eventTypeId && !body.eventType ? "EVENT_TYPE_REQUIRED" : "INVALID_REQUEST");
      return NextResponse.json({ code, message: validation.message }, { status: 400 });
    }

    const idempotencyKey = request.headers.get("idempotency-key");
    if (idempotencyKey && !UUID_REGEX.test(idempotencyKey.trim())) {
      return NextResponse.json({ code: "INVALID_REQUEST", message: "Header Idempotency-Key không đúng định dạng UUID." }, { status: 400 });
    }

    const requestHash = idempotencyKey ? computeIdempotencyHash(body) : null;

    const { event, isReplayed } = await withUserContext(user.userId, async (tx) => {
      return createEventWithReplay(tx, user.userId, body, {
        idempotencyKey: idempotencyKey?.trim() || null,
        requestHash,
      });
    });

    const headers: Record<string, string> = {};
    if (isReplayed) {
      headers["Idempotent-Replayed"] = "true";
    }

    return NextResponse.json(event, {
      status: isReplayed ? 200 : 201,
      headers: Object.keys(headers).length > 0 ? headers : undefined,
    });
  } catch (err: any) {
    if (err?.statusCode === 401 || err?.code === "UNAUTHENTICATED") {
      return NextResponse.json({ code: "UNAUTHENTICATED", message: "Chưa đăng nhập" }, { status: 401 });
    }
    if (err?.statusCode === 403 || err?.code === "FORBIDDEN") {
      return NextResponse.json({ code: "FORBIDDEN", message: "Không có quyền truy cập." }, { status: 403 });
    }
    if (err?.statusCode === 404 && err?.code === "EVENT_TYPE_NOT_FOUND") {
      return NextResponse.json({ code: "EVENT_TYPE_NOT_FOUND", message: "Không tìm thấy loại dịp." }, { status: 404 });
    }
    if (err?.statusCode === 409 && err?.code === "IDEMPOTENCY_CONFLICT") {
      return NextResponse.json({ code: "IDEMPOTENCY_CONFLICT", message: err.message }, { status: 409 });
    }
    if (err?.statusCode === 400) {
      return NextResponse.json({ code: err.code || "INVALID_REQUEST", message: err.message }, { status: 400 });
    }
    const correlationId = randomUUID();
    console.error("EVENT_CREATE_FAILED", correlationId, err instanceof Error ? err.name : "UnknownError");
    return NextResponse.json({ code: "EVENT_CREATE_FAILED", message: "Chưa lưu được sự kiện. Vui lòng thử lại.", correlationId }, { status: 500 });
  }
}
