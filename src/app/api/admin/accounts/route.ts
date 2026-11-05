import { NextResponse } from "next/server";
import { requireCatalogAdmin } from "../../../../server/auth/require-user.ts";
import { listAccounts } from "../../../../features/admin/accounts-repository.ts";

const statuses = new Set(["ALL", "ACTIVE", "DISABLED", "DELETION_PENDING", "PENDING_EMAIL", "PENDING_CONSENT", "PENDING_ONBOARDING"]);

export async function GET(request: Request) {
  try {
    const admin = await requireCatalogAdmin(request.headers);
    const params = new URL(request.url).searchParams;
    const page = Number(params.get("page") || 1);
    const limit = Number(params.get("limit") || 10);
    const search = params.get("search") || "";
    const status = params.get("status") || "ALL";
    const role = params.get("role") || "ALL";
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 50 || search.length > 100 || !statuses.has(status) || !["ALL", "USER", "CATALOG_ADMIN"].includes(role)) {
      return NextResponse.json({ message: "Bộ lọc tài khoản không hợp lệ." }, { status: 400 });
    }
    const { items, totalItems } = await listAccounts({ page, limit, search, status, role });
    const totalPages = Math.ceil(totalItems / limit);
    return NextResponse.json({ items, currentAdminId: admin.userId, pagination: { page, limit, totalItems, totalPages, hasPreviousPage: page > 1, hasNextPage: page < totalPages } });
  } catch (error: any) {
    return NextResponse.json({ message: error?.message || "Không thể tải tài khoản." }, { status: error?.statusCode || 500 });
  }
}
