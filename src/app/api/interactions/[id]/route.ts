import { NextResponse } from "next/server";
import { requireUser } from "../../../../server/auth/require-user.ts";
import {
  deleteInteractionService,
  getInteractionByIdService,
  updateInteractionService,
} from "../../../../features/interactions/service.ts";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireUser(request.headers);
    const { id } = await params;
    const note = await getInteractionByIdService(actor.userId, id);
    return NextResponse.json(note);
  } catch (err: any) {
    const status = err.statusCode || 404;
    return NextResponse.json({ message: err.message || "Không tìm thấy tương tác." }, { status });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireUser(request.headers);
    const { id } = await params;
    const body = await request.json();
    const payload = {
      ...body,
      relativeIds:
        body.relativeIds && body.relativeIds.length > 0
          ? body.relativeIds
          : body.relativeId
          ? [body.relativeId]
          : undefined,
    };
    const note = await updateInteractionService(actor.userId, id, payload);
    return NextResponse.json(note);
  } catch (err: any) {
    const status = err.statusCode || 400;
    return NextResponse.json({ message: err.message || "Lỗi cập nhật tương tác." }, { status });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireUser(request.headers);
    const { id } = await params;
    const result = await deleteInteractionService(actor.userId, id);
    return NextResponse.json(result);
  } catch (err: any) {
    const status = err.statusCode || 400;
    return NextResponse.json({ message: err.message || "Lỗi xóa tương tác." }, { status });
  }
}
