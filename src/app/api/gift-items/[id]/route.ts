import { NextResponse } from "next/server";
import { requireUser } from "../../../../server/auth/require-user.ts";
import { withUserContext } from "../../../../server/db/tenant.ts";
import { removeGiftItem, updateGiftItem } from "../../../../features/gifts/canonical.ts";
import { assertGiftWritesOpen } from "../../../../features/gifts/write-gate.ts";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(request.headers);
    assertGiftWritesOpen();
    const { id } = await params;
    const body = await request.json().catch(() => null);
    return NextResponse.json(await withUserContext(user.userId, tx => updateGiftItem(tx, user.userId, id, body)));
  } catch (error: any) {
    const status = error?.statusCode || 500;
    return NextResponse.json({ code: status === 404 ? "NOT_FOUND" : status === 400 ? "VALIDATION_ERROR" : "INTERNAL_ERROR", message: status === 500 ? "Không thể cập nhật quà." : error.message }, { status });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(request.headers);
    assertGiftWritesOpen();
    const { id } = await params;
    const status = await withUserContext(user.userId, tx => removeGiftItem(tx, user.userId, id));
    return NextResponse.json({ status });
  } catch (error: any) {
    const status = error?.statusCode || 500;
    return NextResponse.json({ code: status === 404 ? "NOT_FOUND" : status === 409 ? "STATE_CONFLICT" : status === 400 ? "VALIDATION_ERROR" : "INTERNAL_ERROR", message: status === 500 ? "Không thể xóa quà." : error.message }, { status });
  }
}
