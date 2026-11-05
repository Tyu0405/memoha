import { NextResponse } from "next/server";
import { requireActiveActor } from "../../../../server/auth/require-user.ts";
import { withUserContext } from "../../../../server/db/tenant.ts";
import { getPrivacySettings, setPrivacyChoice, type PrivacyChoice } from "../../../../features/privacy/settings.ts";

const policyVersion = "privacy-v1";

export async function GET(request: Request) {
  try {
    const user = await requireActiveActor(request.headers);
    const settings = await withUserContext(user.userId, tx => getPrivacySettings(tx, user.userId));
    return NextResponse.json(settings, { headers: { "Cache-Control": "no-store" } });
  } catch (error: any) {
    return NextResponse.json({ message: error?.message || "Không thể tải cài đặt riêng tư." }, { status: error?.statusCode || 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireActiveActor(request.headers);
    const body = await request.json();
    if (!body || !["affiliate_personalization", "affiliate_email", "service_reminders"].includes(body.choice) || typeof body.enabled !== "boolean") {
      return NextResponse.json({ message: "Lựa chọn quyền riêng tư không hợp lệ." }, { status: 400 });
    }
    const settings = await withUserContext(user.userId, tx => setPrivacyChoice(tx, user.userId, body.choice as PrivacyChoice, body.enabled, policyVersion));
    return NextResponse.json(settings, { headers: { "Cache-Control": "no-store" } });
  } catch (error: any) {
    return NextResponse.json({ message: error?.message || "Không thể cập nhật cài đặt riêng tư." }, { status: error?.statusCode || 500 });
  }
}
