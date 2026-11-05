import { NextResponse } from "next/server";
import { requireUser } from "../../../server/auth/require-user.ts";
import { withUserContext } from "../../../server/db/tenant.ts";
import { findDuplicateGifts } from "../../../features/gifts/canonical.ts";

export async function GET(request: Request) {
  try {
    const user = await requireUser(request.headers);
    const params = new URL(request.url).searchParams;
    const result = await withUserContext(user.userId, tx => findDuplicateGifts(tx, user.userId, params.get("relativeId") || "", params.get("name") || "", params.get("category") || undefined));
    return NextResponse.json(result);
  } catch (error: any) {
    const status = error?.statusCode || 500;
    return NextResponse.json({ code: status === 400 ? "VALIDATION_ERROR" : "INTERNAL_ERROR", message: status === 500 ? "Không thể kiểm tra lịch sử quà." : error.message }, { status });
  }
}
