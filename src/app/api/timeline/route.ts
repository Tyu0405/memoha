import { NextResponse } from "next/server";
import { requireUser } from "../../../server/auth/require-user.ts";
import { withUserContext } from "../../../server/db/tenant.ts";
import { getTimeline, decodeCursor } from "../../../features/timeline/query.ts";

export async function GET(request: Request) {
  try {
    const user = await requireUser(request.headers);
    const { searchParams } = new URL(request.url);

    const relativeId = searchParams.get("relativeId") || undefined;
    const cursorParam = searchParams.get("cursor");
    const limitParam = searchParams.get("limit");

    let before: { at: Date; id: string } | undefined;
    if (cursorParam) {
      try {
        before = decodeCursor(cursorParam);
      } catch {
        return NextResponse.json({ message: "Cursor không hợp lệ" }, { status: 400 });
      }
    }

    const limit = limitParam ? Number.parseInt(limitParam, 10) : 20;

    const data = await withUserContext(user.userId, async tx => {
      return getTimeline(tx, user.userId, {
        relativeId,
        before,
        limit: Number.isNaN(limit) ? 20 : limit,
      });
    });

    return NextResponse.json(data);
  } catch (err: any) {
    if (err?.statusCode === 401) {
      return NextResponse.json({ message: "Chưa đăng nhập" }, { status: 401 });
    }
    return NextResponse.json({ message: err?.message || "Lỗi máy chủ" }, { status: 500 });
  }
}
