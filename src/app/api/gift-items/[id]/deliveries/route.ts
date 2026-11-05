import { NextResponse } from "next/server";
import { requireUser } from "../../../../../server/auth/require-user.ts";
import { withUserContext } from "../../../../../server/db/tenant.ts";
import { addGiftRecipients } from "../../../../../features/gifts/canonical.ts";
import { assertGiftWritesOpen } from "../../../../../features/gifts/write-gate.ts";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(request.headers);
    assertGiftWritesOpen();
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const result = await withUserContext(user.userId, tx => addGiftRecipients(tx, user.userId, id, body));
    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    const status = error?.statusCode || 500;
    return NextResponse.json({ code: status === 404 ? "NOT_FOUND" : status === 409 ? "STATE_CONFLICT" : status === 400 ? "VALIDATION_ERROR" : "INTERNAL_ERROR", message: status === 500 ? "Không thể thêm người nhận." : error.message }, { status });
  }
}
