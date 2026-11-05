import { NextResponse } from "next/server";
import { requireUser } from "../../../server/auth/require-user.ts";
import { getAuth } from "../../../server/auth/auth.ts";
import { listRelativesService } from "../../../features/relationships/service.ts";
import { shouldSuggestWarmth } from "../../../features/dashboard/warmth.ts";

export async function GET(request: Request) {
  try {
    const actor = await requireUser(request.headers);
    const relatives = await listRelativesService(actor.userId);
    const now = new Date();

    const warmthSuggestions = relatives
      .filter(r => {
        const code = r.groupId ? r.systemCode : (r.systemCode || r.relationshipGroup);
        return code ? shouldSuggestWarmth(code, r.lastContactAt, now) : false;
      })
      .sort((a, b) => {
        const timeA = a.lastContactAt ? new Date(a.lastContactAt).getTime() : 0;
        const timeB = b.lastContactAt ? new Date(b.lastContactAt).getTime() : 0;
        return timeA - timeB;
      });

    let displayName: string | null = null;
    try {
      const session = await getAuth().api.getSession({
        headers: request.headers,
        query: { disableCookieCache: true },
      });
      displayName = session?.user?.name?.trim() || null;
    } catch {
      // Fallback null
    }

    return NextResponse.json({
      displayName,
      relatives,
      warmthSuggestions,
    });
  } catch (err: any) {
    const status = err.statusCode || 500;
    return NextResponse.json({ message: err.message || "Lỗi tải dữ liệu bảng điều khiển." }, { status });
  }
}
