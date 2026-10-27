import { NextResponse } from "next/server";
import { requireUser } from "../../../../../server/auth/require-user.ts";
import { withUserContext } from "../../../../../server/db/tenant.ts";
import { completeOccurrence } from "../../../../../features/events/repository.ts";

export async function POST(
  request: Request,
  props: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser(request.headers);
    const { id } = await props.params;
    const body = await request.json();

    if (!body.occurrenceDate || !/^\d{4}-\d{2}-\d{2}$/.test(body.occurrenceDate)) {
      return NextResponse.json({ message: "Ngày diễn ra không hợp lệ (YYYY-MM-DD)" }, { status: 400 });
    }

    const completion = await withUserContext(user.userId, async tx => {
      return completeOccurrence(tx, user.userId, id, body.occurrenceDate);
    });

    return NextResponse.json(completion, { status: 201 });
  } catch (err: any) {
    if (err?.statusCode === 401) {
      return NextResponse.json({ message: "Chưa đăng nhập" }, { status: 401 });
    }
    return NextResponse.json({ message: err?.message || "Lỗi máy chủ" }, { status: 500 });
  }
}
