import { NextResponse } from "next/server";
import { listAccounts } from "../../../../features/admin/accounts-repository.ts";
import { adminErrorResponse } from "../../../../server/api/admin-error-response.ts";
import { requireCatalogAdmin } from "../../../../server/auth/require-user.ts";

export async function GET(request: Request) {
  try {
    const admin = await requireCatalogAdmin(request.headers);
    const params = new URL(request.url).searchParams;
    const page = Math.max(1, Math.min(100000, Number.parseInt(params.get("page") || "1", 10) || 1));
    const search = params.get("search") || "";
    const status = params.get("status") || "ALL";
    const role = params.get("role") || "ALL";
    if (search.length > 100) return NextResponse.json({ message: "Từ khóa tìm kiếm tối đa 100 ký tự." }, { status: 400 });
    if (!["ALL", "ACTIVE", "DISABLED", "DELETION_PENDING", "PENDING_ONBOARDING"].includes(status)) return NextResponse.json({ message: "Bộ lọc trạng thái không hợp lệ." }, { status: 400 });
    if (!["ALL", "USER", "CATALOG_ADMIN"].includes(role)) return NextResponse.json({ message: "Bộ lọc vai trò không hợp lệ." }, { status: 400 });
    const result = await listAccounts({ page, limit: 10, search, status, role });
    const totalPages = Math.ceil(result.totalItems / 10);
    return NextResponse.json({
      items: result.items,
      currentAdminId: admin.userId,
      pagination: { page, limit: 10, totalItems: result.totalItems, totalPages, hasPreviousPage: page > 1, hasNextPage: page < totalPages },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error: any) { return adminErrorResponse(error, "Không thể tải danh sách người dùng."); }
}
