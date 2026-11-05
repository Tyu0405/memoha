import { NextResponse } from "next/server";
import { requireUser } from "../../../../server/auth/require-user.ts";
import {
  deleteInteractionTypeService,
  updateInteractionTypeService,
} from "../../../../features/interactions/service.ts";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireUser(request.headers);
    const { id } = await params;
    const body = await request.json();
    const item = await updateInteractionTypeService(actor.userId, id, body);
    return NextResponse.json(item);
  } catch (err: any) {
    const status = err.statusCode || 400;
    return NextResponse.json(
      { message: err.message || "Lỗi cập nhật kiểu tương tác.", code: err.code },
      { status }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireUser(request.headers);
    const { id } = await params;
    const result = await deleteInteractionTypeService(actor.userId, id);
    return NextResponse.json(result);
  } catch (err: any) {
    const status = err.statusCode || 400;
    return NextResponse.json(
      {
        message: err.message || "Lỗi xóa kiểu tương tác.",
        code: err.code,
        usedInteractionsCount: err.usedInteractionsCount,
      },
      { status }
    );
  }
}
