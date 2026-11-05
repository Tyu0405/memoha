import { NextResponse } from "next/server";
import { requireUser } from "../../../../server/auth/require-user.ts";
import { withUserContext } from "../../../../server/db/tenant.ts";
import { deleteEvent, getEvent, updateEvent } from "../../../../features/events/repository.ts";
import { listGifts } from "../../../../features/gifts/repository.ts";
import { validateEventInput } from "../../../../features/events/validation.ts";
import type { EventInput } from "../../../../features/events/types.ts";

export async function GET(
  request: Request,
  props: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser(request.headers);
    const { id } = await props.params;

    const event = await withUserContext(user.userId, async tx => {
      const event = await getEvent(tx, user.userId, id);
      if (!event) return null;
      event.gifts = (await listGifts(tx, user.userId, id));
      return event;
    });

    if (!event) {
      return NextResponse.json({ message: "Không tìm thấy sự kiện" }, { status: 404 });
    }

    return NextResponse.json(event);
  } catch (err: any) {
    if (err?.statusCode === 401) {
      return NextResponse.json({ message: "Chưa đăng nhập" }, { status: 401 });
    }
    return NextResponse.json({ message: err?.message || "Lỗi máy chủ" }, { status: 500 });
  }
}

export async function DELETE(request: Request, props: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(request.headers);
    const { id } = await props.params;
    const deleted = await withUserContext(user.userId, tx => deleteEvent(tx, user.userId, id));
    return deleted ? new Response(null, { status: 204 }) : NextResponse.json({ message: "Không tìm thấy sự kiện." }, { status: 404 });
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
    const validationError = validateEventInput(body);
    if (validationError) {
      return NextResponse.json({ code: "INVALID_REQUEST", message: validationError }, { status: 400 });
    }
    const updated = await withUserContext(user.userId, tx => updateEvent(tx, user.userId, id, body));
    if (!updated) return NextResponse.json({ message: "Không tìm thấy sự kiện." }, { status: 404 });
    return NextResponse.json(updated);
  } catch (err: any) {
    if (err?.statusCode === 401) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Chưa đăng nhập" }, { status: 401 });
    if (err?.statusCode === 404 && err?.code === "EVENT_TYPE_NOT_FOUND") return NextResponse.json({ code: "EVENT_TYPE_NOT_FOUND", message: "Không tìm thấy loại dịp." }, { status: 404 });
    return NextResponse.json({ message: err?.message || "Không thể cập nhật sự kiện." }, { status: err?.statusCode || 500 });
  }
}
