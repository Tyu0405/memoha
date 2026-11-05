import { NextResponse } from "next/server";
import { requireActiveActor } from "../../../../../server/auth/require-user.ts";
import { createCrmPool } from "../../../../../server/db/pools.ts";
import { isSystemSenderReady, readSystemMailSender } from "../../../../../server/mail/system-sender.ts";

export async function GET(request: Request) {
  let pool;
  try {
    await requireActiveActor(request.headers);
    pool = createCrmPool();
    await pool.connect();
    const sender = await readSystemMailSender(pool);
    return NextResponse.json({ status: isSystemSenderReady(sender) ? "ACTIVE" : "PAUSED" }, { headers: { "Cache-Control": "no-store" } });
  } catch (error: any) {
    return NextResponse.json({ code: error?.statusCode === 401 ? "UNAUTHENTICATED" : "INTERNAL_ERROR", message: "Không thể xem trạng thái gửi email." }, { status: error?.statusCode || 500, headers: { "Cache-Control": "no-store" } });
  } finally { await pool?.close(); }
}
