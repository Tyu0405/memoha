import { NextResponse } from "next/server";
import { requireCatalogAdmin } from "../../../../server/auth/require-user.ts";
import { withGlobalCrmTransaction } from "../../../../server/db/global-transaction.ts";
import { isSystemSenderReady, readSystemMailSender, safeSenderMetadata, saveSystemMailSender, validateSenderInput } from "../../../../server/mail/system-sender.ts";

const noStore = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  try {
    await requireCatalogAdmin(request.headers);
    const metadata = await withGlobalCrmTransaction(async tx => {
      const sender = await readSystemMailSender(tx);
      return safeSenderMetadata(sender, isSystemSenderReady(sender));
    });
    return NextResponse.json(metadata, { headers: noStore });
  } catch (error: any) {
    return NextResponse.json({ code: error?.statusCode === 401 ? "UNAUTHENTICATED" : "FORBIDDEN", message: error?.message || "Không thể tải cấu hình Gmail." }, { status: error?.statusCode || 500, headers: noStore });
  }
}

export async function PUT(request: Request) {
  try {
    await requireCatalogAdmin(request.headers);
    const validated = validateSenderInput(await request.json());
    if (!validated.input) return NextResponse.json({ code: "INVALID_REQUEST", message: validated.message }, { status: 400, headers: noStore });
    const metadata = await withGlobalCrmTransaction(async tx => {
      const saved = await saveSystemMailSender(tx, validated.input!);
      return safeSenderMetadata(saved, isSystemSenderReady(saved));
    });
    return NextResponse.json(metadata, { headers: noStore });
  } catch (error: any) {
    const status = error?.statusCode || (error?.message === "MAIL_CONFIGURATION_UNAVAILABLE" ? 503 : 500);
    return NextResponse.json({ code: error?.code || (status === 503 ? "MAIL_CONFIGURATION_UNAVAILABLE" : "INTERNAL_ERROR"), message: status === 503 ? "Máy chủ chưa có khóa mã hóa email hợp lệ." : error?.statusCode ? error.message : "Không thể lưu cấu hình Gmail." }, { status, headers: noStore });
  }
}
