import { NextResponse } from "next/server";
import { requireCatalogAdmin } from "../../../../../server/auth/require-user.ts";
import { getAccountDetail, getAccountEmail, requestAccountDeletion } from "../../../../../features/admin/accounts-repository.ts";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireCatalogAdmin(request.headers);
    const { id } = await params;
    if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ message: "Mã tài khoản không hợp lệ." }, { status: 400 });
    const result = await getAccountDetail(id);
    return result ? NextResponse.json(result) : NextResponse.json({ message: "Không tìm thấy tài khoản." }, { status: 404 });
  } catch (error: any) {
    return NextResponse.json({ message: error?.message || "Không thể tải chi tiết tài khoản." }, { status: error?.statusCode || 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireCatalogAdmin(request.headers);
    const { id } = await params;
    if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ message: "Mã tài khoản không hợp lệ." }, { status: 400 });
    const body = await request.json();
    const email = await getAccountEmail(id);
    if (!email) return NextResponse.json({ message: "Không tìm thấy tài khoản." }, { status: 404 });
    if (typeof body.emailConfirmation !== "string" || body.emailConfirmation.trim().toLowerCase() !== email.toLowerCase()) return NextResponse.json({ code: "EMAIL_CONFIRMATION_MISMATCH", message: "Email xác nhận không khớp." }, { status: 400 });
    if (body.reason != null && (typeof body.reason !== "string" || body.reason.length > 500)) return NextResponse.json({ message: "Lý do không được vượt quá 500 ký tự." }, { status: 400 });
    const status = await requestAccountDeletion(admin.userId, id, body.reason?.trim() || null);
    return NextResponse.json({ success: true, status, storageCleanup: "PENDING" }, { status: status === "PENDING" ? 202 : 200 });
  } catch (error: any) {
    const number = error?.number ?? error?.originalError?.info?.number;
    const code = number === 51020 ? "SELF_ACTION_NOT_ALLOWED" : number === 51021 ? "LAST_ADMIN_PROTECTED" : null;
    if (code) return NextResponse.json({ code, message: error.message }, { status: 400 });
    return NextResponse.json({ message: error?.message || "Không thể xóa tài khoản." }, { status: error?.statusCode || 500 });
  }
}
