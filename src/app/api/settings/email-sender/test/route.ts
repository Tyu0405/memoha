import { NextResponse } from "next/server";
import { limitAccount } from "../../../../../server/auth/auth.ts";
import { requireActiveActor } from "../../../../../server/auth/require-user.ts";
import { APIError } from "better-auth/api";
import { withGlobalCrmTransaction } from "../../../../../server/db/global-transaction.ts";
import { isSystemSenderReady, readSystemMailSender, recordSenderTest, sendFixedAdminTestEmail } from "../../../../../server/mail/system-sender.ts";

const noStore = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  try {
    const actor = await requireActiveActor(request.headers);
    if (actor.role !== "CATALOG_ADMIN") throw new APIError("FORBIDDEN", { message: "Chỉ quản trị viên mới được kiểm tra người gửi." });
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length) {
      return NextResponse.json({ code: "INVALID_REQUEST", message: "Yêu cầu gửi thử không nhận nội dung tùy chỉnh." }, { status: 400, headers: noStore });
    }
    await limitAccount("/api/settings/email-sender/test", actor.userId);
    const sender = await withGlobalCrmTransaction(tx => readSystemMailSender(tx));
    if (!isSystemSenderReady(sender)) {
      return NextResponse.json({ code: "MAIL_CONFIGURATION_UNAVAILABLE", message: "Chưa có cấu hình gửi email sẵn sàng." }, { status: 503, headers: noStore });
    }
    try {
      await sendFixedAdminTestEmail(sender, actor.email);
      if (sender) {
        await withGlobalCrmTransaction(tx => recordSenderTest(tx, sender.config_revision, true));
      }
      return NextResponse.json({ status: "SUCCEEDED", lastTestedAt: new Date().toISOString() }, { headers: noStore });
    } catch {
      if (sender) {
        await withGlobalCrmTransaction(tx => recordSenderTest(tx, sender.config_revision, false));
      }
      return NextResponse.json({ code: "MAIL_TEST_FAILED", message: "Không gửi được email thử. Hãy kiểm tra cấu hình gửi email." }, { status: 502, headers: noStore });
    }
  } catch (error: any) {
    const status = error?.statusCode || 500;
    return NextResponse.json({ code: status === 401 ? "UNAUTHENTICATED" : status === 403 ? "FORBIDDEN" : "INTERNAL_ERROR", message: status < 500 ? error?.message || "Không thể gửi email thử." : "Không thể gửi email thử." }, { status, headers: noStore });
  }
}
