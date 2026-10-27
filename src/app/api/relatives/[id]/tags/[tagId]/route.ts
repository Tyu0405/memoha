import { NextResponse } from "next/server";
import { requireUser } from "../../../../../../server/auth/require-user.ts";
import { withUserContext } from "../../../../../../server/db/tenant.ts";
import { removeTag } from "../../../../../../features/relationships/tags.ts";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string; tagId: string }> }
) {
  try {
    const actor = await requireUser(request.headers);
    const { tagId } = await params;

    const removed = await withUserContext(actor.userId, tx =>
      removeTag(tx, actor.userId, tagId)
    );

    if (!removed) {
      return NextResponse.json({ message: "Không tìm thấy thẻ để xóa." }, { status: 404 });
    }

    return NextResponse.json({ message: "Đã xóa thẻ thành công." });
  } catch (err: any) {
    const status = err.statusCode || 500;
    return NextResponse.json({ message: err.message || "Lỗi xóa thẻ." }, { status });
  }
}
