import { NextResponse } from "next/server";
import { requireUser } from "../../../../server/auth/require-user.ts";
import {
  updateGroupService,
  deleteGroupService,
} from "../../../../features/relationships/service.ts";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireUser(request.headers);
    const { id } = await params;
    const body = await request.json();
    const name = body?.name;
    const updated = await updateGroupService(actor.userId, id, name);
    if (!updated) {
      return NextResponse.json({ message: "Không tìm thấy nhóm để cập nhật." }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (err: any) {
    const status = err.statusCode || 400;
    const responseBody: { message: string; code?: string } = {
      message: err.message || "Dữ liệu cập nhật không hợp lệ.",
    };
    if (err.code) responseBody.code = err.code;
    return NextResponse.json(responseBody, { status });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireUser(request.headers);
    const { id } = await params;
    await deleteGroupService(actor.userId, id);
    return new NextResponse(null, { status: 204 });
  } catch (err: any) {
    const status = err.statusCode || 400;
    const responseBody: { message: string; code?: string } = {
      message: err.message || "Không thể xóa nhóm.",
    };
    if (err.code) responseBody.code = err.code;
    return NextResponse.json(responseBody, { status });
  }
}
