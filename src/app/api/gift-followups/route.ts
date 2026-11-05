import { NextResponse } from "next/server";
import { requireUser } from "../../../server/auth/require-user.ts";
import { withUserContext } from "../../../server/db/tenant.ts";
import { listDueGiftFollowups } from "../../../features/gifts/followups.ts";

export async function GET(request: Request) {
  try {
    const user = await requireUser(request.headers);
    return NextResponse.json({ items: await withUserContext(user.userId, tx => listDueGiftFollowups(tx, user.userId)) });
  } catch (error: any) {
    const status = error?.statusCode || 500;
    return NextResponse.json({ code: status === 401 ? "UNAUTHENTICATED" : "INTERNAL_ERROR", message: status === 500 ? "Không thể tải lời nhắc quà." : error.message }, { status });
  }
}
