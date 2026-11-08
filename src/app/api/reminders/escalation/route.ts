import { NextResponse } from "next/server";
import { requireUser } from "../../../../server/auth/require-user.ts";
import { getEscalationReminders } from "../../../../features/reminders/escalation.ts";

export async function GET(request: Request) {
  try {
    const user = await requireUser(request.headers);
    const { searchParams } = new URL(request.url);
    const maxDays = searchParams.get("maxDays") ? Number(searchParams.get("maxDays")) : 14;
    const includeReadyAt7d = searchParams.get("includeReadyAt7d") === "true";

    const result = await getEscalationReminders(user.userId, {
      maxDays,
      includeReadyAt7d,
    });

    return NextResponse.json(result);
  } catch (error: any) {
    const status = error?.statusCode || (error?.status === "UNAUTHORIZED" || error?.status === 401 ? 401 : 500);
    return NextResponse.json(
      { error: { message: error?.message || "Không thể tải danh sách nhắc quà." }, message: error?.message || "Lỗi hệ thống" },
      { status }
    );
  }
}
