import { NextResponse } from "next/server";
import { apiError, guard } from "../../../../../features/catalog/admin-api.ts";
import { getWatchdogOverview, runWatchdogScan } from "../../../../../features/catalog/watchdog.ts";

export async function GET(request: Request) {
  const denied = await guard(request);
  if (denied) return denied;
  try {
    const overview = await getWatchdogOverview();
    return NextResponse.json(overview, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request) {
  const denied = await guard(request);
  if (denied) return denied;
  try {
    const body = await request.json().catch(() => ({}));
    if (body !== null && (typeof body !== "object" || Array.isArray(body))) {
      throw Object.assign(new Error("Dữ liệu yêu cầu Watchdog không hợp lệ."), { statusCode: 400 });
    }
    // High 2: Chặn test overrides ở HTTP boundary trước bất kỳ probe hay ghi DB
    if ("simulatedOverrides" in (body || {}) || body?.simulatedOverrides !== undefined) {
      throw Object.assign(new Error("Không được phép truyền simulatedOverrides qua API."), { statusCode: 400 });
    }
    const result = await runWatchdogScan({
      catalogItemIds: body?.catalogItemIds,
      limit: body?.limit !== undefined ? Number(body.limit) : 50,
      autoHideBroken: Boolean(body?.autoHideBroken),
    });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiError(error);
  }
}
