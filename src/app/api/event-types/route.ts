import { NextResponse } from "next/server";
import { requireUser } from "../../../server/auth/require-user.ts";
import { withUserContext } from "../../../server/db/tenant.ts";
import { createEventType, EventTypeError, listEventTypes } from "../../../features/events/event-types.ts";

const noStore = { "Cache-Control": "no-store" };

function failure(error: unknown) {
  const cause = error as { code?: string; statusCode?: number; message?: string };
  const status = cause.statusCode && cause.statusCode < 500 ? cause.statusCode : 500;
  return NextResponse.json({ code: status === 500 ? "INTERNAL_ERROR" : cause.code || "INVALID_REQUEST", message: status === 500 ? "Không thể xử lý loại dịp." : cause.message || "Không thể xử lý loại dịp." }, {
    status, headers: noStore,
  });
}

export async function GET(request: Request) {
  try {
    const actor = await requireUser(request.headers);
    const items = await withUserContext(actor.userId, tx => listEventTypes(tx, actor.userId));
    return NextResponse.json({ items }, { headers: noStore });
  } catch (error) { return failure(error); }
}

export async function POST(request: Request) {
  try {
    const actor = await requireUser(request.headers);
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some(key => key !== "name")) {
      throw new EventTypeError("INVALID_REQUEST", 400, "Yêu cầu chỉ được chứa trường name.");
    }
    const item = await withUserContext(actor.userId, tx => createEventType(tx, actor.userId, body.name));
    return NextResponse.json(item, { status: 201, headers: noStore });
  } catch (error) { return failure(error); }
}
