import { NextResponse } from "next/server";
import { setAccountStatus } from "../../../../../../features/admin/accounts-repository.ts";
import { adminErrorResponse } from "../../../../../../server/api/admin-error-response.ts";
import { requireCatalogAdmin } from "../../../../../../server/auth/require-user.ts";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireCatalogAdmin(request.headers);
    const { id } = await params;
    if (!uuid.test(id)) return NextResponse.json({ message: "Mã tài khoản không hợp lệ." }, { status: 400 });
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some(key => !["status", "reason"].includes(key))) return NextResponse.json({ message: "Dữ liệu cập nhật không hợp lệ." }, { status: 400 });
    if (!["ACTIVE", "DISABLED"].includes(body.status) || (body.reason != null && (typeof body.reason !== "string" || body.reason.length > 500))) return NextResponse.json({ message: "Dữ liệu cập nhật không hợp lệ." }, { status: 400 });
    const result = await setAccountStatus(admin.userId, id, body.status, body.reason?.trim() || null);
    return NextResponse.json({ success: true, accountStatus: body.status, updatedAt: result.updatedAt });
  } catch (error: any) {
    const number = error?.number ?? error?.originalError?.info?.number;
    const status = number === 51020 || number === 51021 || number === 51022 ? 400 : number === 51024 ? 404 : error?.statusCode || 500;
    return adminErrorResponse(error, "Không thể cập nhật tài khoản.", status);
  }
}
