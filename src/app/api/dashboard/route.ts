import { NextResponse } from "next/server";
import { requireUser } from "../../../server/auth/require-user.ts";
import { listRelativesService } from "../../../features/relationships/service.ts";
import { shouldSuggestWarmth } from "../../../features/dashboard/warmth.ts";

export async function GET(request: Request) {
  try {
    const actor = await requireUser(request.headers);
    const relatives = await listRelativesService(actor.userId);
    const now = new Date();

    const warmthSuggestions = relatives.filter(r =>
      shouldSuggestWarmth(r.relationshipGroup, r.lastContactAt, now)
    );

    return NextResponse.json({
      relatives,
      warmthSuggestions,
    });
  } catch (err: any) {
    const status = err.statusCode || 500;
    return NextResponse.json({ message: err.message || "Lỗi tải dữ liệu bảng điều khiển." }, { status });
  }
}
