import { NextResponse } from "next/server";
import { requireCatalogAdmin } from "../../../../../../server/auth/require-user.ts";
import { setAccountStatus } from "../../../../../../features/admin/accounts-repository.ts";

function sqlError(error: any) {
  const number = error?.number ?? error?.originalError?.info?.number;
  if (number === 51020) return NextResponse.json({ code: "SELF_ACTION_NOT_ALLOWED", message: error.message }, { status: 400 });
  if (number === 51021) return NextResponse.json({ code: "LAST_ADMIN_PROTECTED", message: error.message }, { status: 400 });
  if (number === 51022) return NextResponse.json({ code: "INVALID_STATUS", message: "Trạng thái cập nhật không hợp lệ." }, { status: 400 });
  return NextResponse.json({ message: error?.statusCode ? error.message : "Không thể cập nhật tài khoản." }, { status: error?.statusCode || 500 });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireCatalogAdmin(request.headers);
    const { id } = await params;
    if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ message: "Mã tài khoản không hợp lệ." }, { status: 400 });
    const body = await request.json();
    if (!["ACTIVE", "DISABLED"].includes(body.status) || (body.reason != null && (typeof body.reason !== "string" || body.reason.length > 500))) return NextResponse.json({ message: "Dữ liệu cập nhật không hợp lệ." }, { status: 400 });
    const { updatedAt } = await setAccountStatus(admin.userId, id, body.status, body.reason?.trim() || null);
    return NextResponse.json({ success: true, accountStatus: body.status, updatedAt });
  } catch (error: any) { return sqlError(error); }
}

