import { NextResponse } from "next/server";
import { requireUser } from "../../../../server/auth/require-user.ts";
import { withUserContext } from "../../../../server/db/tenant.ts";
import { deleteEvent, getEvent, updateEvent } from "../../../../features/events/repository.ts";
import { listGifts } from "../../../../features/gifts/repository.ts";
import { validateEventInputWithCode } from "../../../../features/events/validation.ts";
import type { EventInput } from "../../../../features/events/types.ts";
import { parseIfMatchHeader } from "../../../../features/places/activity-validation.ts";

export async function GET(
  request: Request,
  props: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser(request.headers);
    const { id } = await props.params;

    const event = await withUserContext(user.userId, async (tx) => {
      const ev = await getEvent(tx, user.userId, id);
      if (!ev) return null;
      ev.gifts = await listGifts(tx, user.userId, id);
      return ev;
    });

    if (!event) {
      return NextResponse.json({ code: "PARENT_NOT_FOUND", message: "Không tìm thấy sự kiện." }, { status: 404 });
    }

    return NextResponse.json(event, {
      headers: event.version ? { ETag: `"${event.version}"` } : undefined,
    });
  } catch (err: any) {
    if (err?.statusCode === 401 || err?.code === "UNAUTHENTICATED") {
      return NextResponse.json({ code: "UNAUTHENTICATED", message: "Chưa đăng nhập." }, { status: 401 });
    }
    return NextResponse.json({ message: err?.message || "Lỗi máy chủ" }, { status: 500 });
  }
}

export async function DELETE(request: Request, props: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(request.headers);
    const { id } = await props.params;
    const deleted = await withUserContext(user.userId, (tx) => deleteEvent(tx, user.userId, id));
    return deleted
      ? new Response(null, { status: 204 })
      : NextResponse.json({ code: "PARENT_NOT_FOUND", message: "Không tìm thấy sự kiện." }, { status: 404 });
  } catch (err: any) {
    return NextResponse.json({ message: err?.message || "Không thể xóa sự kiện." }, { status: err?.statusCode || 500 });
  }
}

export async function PATCH(request: Request, props: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(request.headers);
    const { id } = await props.params;
    const rawBody: unknown = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
      return NextResponse.json({ code: "INVALID_REQUEST", message: "Dữ liệu sự kiện không hợp lệ." }, { status: 400 });
    }
    const body = rawBody as EventInput;

    const validation = validateEventInputWithCode(body);
    if (validation) {
      return NextResponse.json({ code: validation.code || "INVALID_REQUEST", message: validation.message }, { status: 400 });
    }

    const ifMatch = request.headers.get("if-match");
    if (body.place !== undefined && body.place !== null) {
      // Full edit with place requires event-place scoped token If-Match
      if (!ifMatch) {
        return NextResponse.json({ code: "PRECONDITION_REQUIRED", message: "Thiếu header If-Match khi cập nhật địa điểm." }, { status: 428 });
      }
      parseIfMatchHeader(ifMatch, "EVENT_PLACE");
    } else if (ifMatch) {
      // If-Match provided for parent edit without place
      const { token } = parseIfMatchHeader(ifMatch, "PARENT_VERSION");
      const current = await withUserContext(user.userId, (tx) => getEvent(tx, user.userId, id));
      if (!current) {
        return NextResponse.json({ code: "PARENT_NOT_FOUND", message: "Không tìm thấy sự kiện." }, { status: 404 });
      }
      if (current.version && token.toLowerCase() !== current.version.toLowerCase()) {
        return NextResponse.json({ code: "CONCURRENCY_CONFLICT", message: "Phiên bản sự kiện đã thay đổi." }, { status: 412 });
      }
    }

    const updated = await withUserContext(user.userId, (tx) => updateEvent(tx, user.userId, id, body));
    if (!updated) {
      return NextResponse.json({ code: "PARENT_NOT_FOUND", message: "Không tìm thấy sự kiện." }, { status: 404 });
    }

    return NextResponse.json(updated, {
      headers: updated.version ? { ETag: `"${updated.version}"` } : undefined,
    });
  } catch (err: any) {
    if (err?.statusCode === 401 || err?.code === "UNAUTHENTICATED") {
      return NextResponse.json({ code: "UNAUTHENTICATED", message: "Chưa đăng nhập." }, { status: 401 });
    }
    if (err?.statusCode === 404 && err?.code === "EVENT_TYPE_NOT_FOUND") {
      return NextResponse.json({ code: "EVENT_TYPE_NOT_FOUND", message: "Không tìm thấy loại dịp." }, { status: 404 });
    }
    if (err?.statusCode === 409) {
      return NextResponse.json({ code: err.code || "CONFLICT", message: err.message }, { status: 409 });
    }
    if (err?.statusCode === 400) {
      return NextResponse.json({ code: err.code || "INVALID_REQUEST", message: err.message }, { status: 400 });
    }
    if (err?.statusCode === 412) {
      return NextResponse.json({ code: "CONCURRENCY_CONFLICT", message: err.message }, { status: 412 });
    }
    return NextResponse.json({ message: err?.message || "Không thể cập nhật sự kiện." }, { status: err?.statusCode || 500 });
  }
}
