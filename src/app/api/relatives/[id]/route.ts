import { NextResponse } from "next/server";
import { requireUser } from "../../../../server/auth/require-user.ts";
import {
  getRelativeService,
  updateRelativeService,
  deleteRelativeService,
} from "../../../../features/relationships/service.ts";
import { assertGiftWritesOpen } from "../../../../features/gifts/write-gate.ts";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireUser(request.headers);
    const { id } = await params;
    const relative = await getRelativeService(actor.userId, id);
    if (!relative) {
      return NextResponse.json({ message: "Không tìm thấy người thân." }, { status: 404 });
    }
    return NextResponse.json(relative);
  } catch (err: any) {
    const status = err.statusCode || 500;
    return NextResponse.json({ message: err.message || "Lỗi truy vấn." }, { status });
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
    const updated = await updateRelativeService(actor.userId, id, body);
    if (!updated) {
      return NextResponse.json({ message: "Không tìm thấy người thân để cập nhật." }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (err: any) {
    const status = err.statusCode || 400;
    return NextResponse.json({ message: err.message || "Dữ liệu cập nhật không hợp lệ." }, { status });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireUser(request.headers);
    assertGiftWritesOpen();
    const { id } = await params;
    const deleted = await deleteRelativeService(actor.userId, id);
    if (!deleted) {
      return NextResponse.json({ message: "Không tìm thấy người thân để xóa." }, { status: 404 });
    }
    return NextResponse.json({ status: deleted, message: deleted === "HIDDEN" ? "Đã ẩn người thân; lịch sử quà vẫn được lưu trong tài khoản." : "Đã xóa người thân thành công." });
  } catch (err: any) {
    const status = err.statusCode || 500;
    return NextResponse.json({ message: err.message || "Lỗi xóa người thân." }, { status });
  }
}
