import { NextResponse } from "next/server";
import { requireActiveActor } from "../../../../server/auth/require-user.ts";
import { withUserContext } from "../../../../server/db/tenant.ts";
import {
  isServiceRemindersEnabled,
  getReminderOffsets,
  setReminderOffsets,
  setServiceReminders,
} from "../../../../features/reminders/planner.ts";

export async function GET(request: Request) {
  try {
    const user = await requireActiveActor(request.headers);
    const settings = await withUserContext(user.userId, async tx => {
      return { serviceRemindersEnabled: await isServiceRemindersEnabled(tx, user.userId), offsetDays: await getReminderOffsets(tx, user.userId) };
    });
    return NextResponse.json(settings, { headers: { "Cache-Control": "no-store" } });
  } catch (err: any) {
    if (err?.statusCode === 401) {
      return NextResponse.json({ message: "Chưa đăng nhập" }, { status: 401 });
    }
    return NextResponse.json({ message: err?.message || "Lỗi máy chủ" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireActiveActor(request.headers);
    const body = await request.json();

    if (typeof body.enabled !== "boolean") {
      return NextResponse.json({ message: "Giá trị enabled phải là boolean" }, { status: 400 });
    }

    await withUserContext(user.userId, async tx => {
      await setServiceReminders(tx, user.userId, body.enabled);
    });

    return NextResponse.json({ serviceRemindersEnabled: body.enabled }, { headers: { "Cache-Control": "no-store" } });
  } catch (err: any) {
    if (err?.statusCode === 401) {
      return NextResponse.json({ message: "Chưa đăng nhập" }, { status: 401 });
    }
    return NextResponse.json({ message: err?.message || "Lỗi máy chủ" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const user = await requireActiveActor(request.headers);
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some(key => key !== "offsetDays")) {
      return NextResponse.json({ code: "INVALID_REQUEST", message: "Yêu cầu chỉ được chứa trường offsetDays." }, { status: 400 });
    }
    const offsetDays = await withUserContext(user.userId, tx => setReminderOffsets(tx, user.userId, body.offsetDays));
    return NextResponse.json({ offsetDays }, { headers: { "Cache-Control": "no-store" } });
  } catch (error: any) {
    return NextResponse.json({ code: error?.code || "INTERNAL_ERROR", message: error?.statusCode ? error.message : "Không thể cập nhật mốc nhắc." }, {
      status: error?.statusCode || 500, headers: { "Cache-Control": "no-store" },
    });
  }
}
