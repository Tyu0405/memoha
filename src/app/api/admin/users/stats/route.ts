import { NextResponse } from "next/server";
import { getAccountStats } from "../../../../../features/admin/accounts-repository.ts";
import { requireCatalogAdmin } from "../../../../../server/auth/require-user.ts";

function weekStartUtc(now: Date) {
  const local = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const days = (local.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - days, -7));
}

export async function GET(request: Request) {
  try {
    await requireCatalogAdmin(request.headers);
    return NextResponse.json(await getAccountStats(weekStartUtc(new Date())), { headers: { "Cache-Control": "no-store" } });
  } catch (error: any) { return NextResponse.json({ message: error?.message || "Không thể tải thống kê người dùng." }, { status: error?.statusCode || 500 }); }
}
