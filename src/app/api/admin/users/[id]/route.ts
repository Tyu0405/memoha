import { NextResponse } from "next/server";
import { getAccountDetail, getAccountEmail, requestAccountDeletion } from "../../../../../features/admin/accounts-repository.ts";
import { adminErrorResponse } from "../../../../../server/api/admin-error-response.ts";
import { requireCatalogAdmin } from "../../../../../server/auth/require-user.ts";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireCatalogAdmin(request.headers);
    const { id } = await params;
    if (!uuid.test(id)) return NextResponse.json({ message: "Mã tài khoản không hợp lệ." }, { status: 400 });
    const result = await getAccountDetail(id);
    return result ? NextResponse.json(result, { headers: { "Cache-Control": "no-store" } }) : NextResponse.json({ message: "Không tìm thấy tài khoản." }, { status: 404 });
  } catch (error: any) { return adminErrorResponse(error, "Không thể tải chi tiết tài khoản."); }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireCatalogAdmin(request.headers);
    const { id } = await params;
    if (!uuid.test(id)) return NextResponse.json({ message: "Mã tài khoản không hợp lệ." }, { status: 400 });
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body) || typeof body.emailConfirmation !== "string") return NextResponse.json({ message: "Nhập email tài khoản để xác nhận." }, { status: 400 });
    if (body.reason != null && (typeof body.reason !== "string" || body.reason.length > 500)) return NextResponse.json({ message: "Lý do tối đa 500 ký tự." }, { status: 400 });
    const email = await getAccountEmail(id);
    if (!email) return NextResponse.json({ message: "Không tìm thấy tài khoản." }, { status: 404 });
    if (body.emailConfirmation.trim().toLowerCase() !== email.toLowerCase()) return NextResponse.json({ code: "EMAIL_CONFIRMATION_MISMATCH", message: "Email xác nhận không khớp." }, { status: 400 });
    const status = await requestAccountDeletion(admin.userId, id, body.reason?.trim() || null);
    return NextResponse.json({ success: true, status, storageCleanup: "PENDING" }, { status: status === "PENDING" ? 202 : 200 });
  } catch (error: any) {
    const number = error?.number ?? error?.originalError?.info?.number;
    const status = number === 51020 || number === 51021 ? 400 : number === 51024 ? 404 : error?.statusCode || 500;
    return adminErrorResponse(error, "Không thể xóa tài khoản.", status);
  }
}
