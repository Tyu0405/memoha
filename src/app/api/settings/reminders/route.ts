import { NextResponse } from "next/server";
import { requireUser } from "../../../../server/auth/require-user.ts";
import { withUserContext } from "../../../../server/db/tenant.ts";
import {
  isServiceRemindersEnabled,
  setServiceReminders,
} from "../../../../features/reminders/planner.ts";

export async function GET(request: Request) {
  try {
    const user = await requireUser(request.headers);
    const enabled = await withUserContext(user.userId, async tx => {
      return isServiceRemindersEnabled(tx, user.userId);
    });
    return NextResponse.json({ serviceRemindersEnabled: enabled });
  } catch (err: any) {
    if (err?.statusCode === 401) {
      return NextResponse.json({ message: "Chưa đăng nhập" }, { status: 401 });
    }
    return NextResponse.json({ message: err?.message || "Lỗi máy chủ" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser(request.headers);
    const body = await request.json();

    if (typeof body.enabled !== "boolean") {
      return NextResponse.json({ message: "Giá trị enabled phải là boolean" }, { status: 400 });
    }

    await withUserContext(user.userId, async tx => {
      await setServiceReminders(tx, user.userId, body.enabled);
    });

    return NextResponse.json({ serviceRemindersEnabled: body.enabled });
  } catch (err: any) {
    if (err?.statusCode === 401) {
      return NextResponse.json({ message: "Chưa đăng nhập" }, { status: 401 });
    }
    return NextResponse.json({ message: err?.message || "Lỗi máy chủ" }, { status: 500 });
  }
}
