import { NextResponse } from "next/server";
import { requireUser } from "../../../../server/auth/require-user.ts";
import { withUserContext } from "../../../../server/db/tenant.ts";
import { deleteEventType, EventTypeError, renameEventType } from "../../../../features/events/event-types.ts";

const noStore = { "Cache-Control": "no-store" };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function getParams(context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!uuid.test(id)) throw new EventTypeError("EVENT_TYPE_NOT_FOUND", 404, "Không tìm thấy loại dịp.");
  return id.toLowerCase();
}

function failure(error: unknown) {
  const cause = error as { code?: string; statusCode?: number; message?: string; usedEventsCount?: number };
  const status = cause.statusCode && cause.statusCode < 500 ? cause.statusCode : 500;
  return NextResponse.json({ code: status === 500 ? "INTERNAL_ERROR" : cause.code || "INVALID_REQUEST", message: status === 500 ? "Không thể xử lý loại dịp." : cause.message || "Không thể xử lý loại dịp.", ...(cause.usedEventsCount === undefined ? {} : { usedEventsCount: cause.usedEventsCount }) }, {
    status, headers: noStore,
  });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireUser(request.headers);
    const id = await getParams(context);
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some(key => key !== "name")) {
      throw new EventTypeError("INVALID_REQUEST", 400, "Yêu cầu chỉ được chứa trường name.");
    }
    const item = await withUserContext(actor.userId, tx => renameEventType(tx, actor.userId, id, body.name));
    return NextResponse.json(item, { headers: noStore });
  } catch (error) { return failure(error); }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireUser(request.headers);
    const id = await getParams(context);
    await withUserContext(actor.userId, tx => deleteEventType(tx, actor.userId, id));
    return new NextResponse(null, { status: 204, headers: noStore });
  } catch (error) { return failure(error); }
}
