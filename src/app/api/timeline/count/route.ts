import { NextResponse } from "next/server";
import { requireUser } from "../../../../server/auth/require-user.ts";
import { withUserContext } from "../../../../server/db/tenant.ts";

export async function GET(request: Request) {
  try {
    const user = await requireUser(request.headers);

    const count = await withUserContext(user.userId, async tx => {
      const result = await tx.request().input("userId", user.userId).query(`
        SELECT 
          (SELECT COUNT_BIG(*) FROM dbo.InteractionNotes WHERE user_id = @userId) +
          (SELECT COUNT_BIG(*) FROM dbo.EventCompletions WHERE user_id = @userId) AS total_count
      `);
      const rawCount = result.recordset[0]?.total_count;
      const numericCount = typeof rawCount === "number" ? rawCount : Number(rawCount ?? 0);
      if (!Number.isFinite(numericCount) || numericCount < 0 || numericCount > Number.MAX_SAFE_INTEGER) {
        throw new Error("Invalid count value");
      }
      return numericCount;
    });

    return NextResponse.json({ count });
  } catch (err: any) {
    if (err?.statusCode === 401) {
      return NextResponse.json({ message: "Chưa đăng nhập" }, { status: 401 });
    }
    return NextResponse.json({ message: err?.message || "Lỗi máy chủ" }, { status: 500 });
  }
}
