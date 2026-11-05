import { NextResponse } from "next/server";
import { requireCatalogAdmin } from "../../../../../server/auth/require-user.ts";
import { getAccountStats } from "../../../../../features/admin/accounts-repository.ts";

function mondayStartUtc(now: Date) {
  const vn = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const daysSinceMonday = (vn.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate() - daysSinceMonday, -7));
}

export async function GET(request: Request) {
  try {
    await requireCatalogAdmin(request.headers);
    return NextResponse.json(await getAccountStats(mondayStartUtc(new Date())));
  } catch (error: any) {
    return NextResponse.json({ message: error?.message || "Không thể tải thống kê." }, { status: error?.statusCode || 500 });
  }
}
