import { NextResponse } from "next/server";
import { apiError, guard } from "../../../../../features/catalog/admin-api.ts";
import { getCatalogAnalytics, hideOrReplaceLowPerformers } from "../../../../../features/catalog/analytics.ts";

export async function GET(request: Request) {
  const denied = await guard(request);
  if (denied) return denied;
  try {
    const params = new URL(request.url).searchParams;
    const rawMin = params.get("minImpressions");
    const minImpressions = rawMin === null || rawMin.trim() === "" ? 10 : Number(rawMin);
    const timeframe = params.get("timeframe") || "30D";
    const data = await getCatalogAnalytics({ minImpressions, timeframe });
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request) {
  const denied = await guard(request);
  if (denied) return denied;
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw Object.assign(new Error("Dữ liệu yêu cầu không hợp lệ."), { statusCode: 400 });
    }
    const result = await hideOrReplaceLowPerformers({
      action: body.action,
      catalogItemIds: body.catalogItemIds || (body.catalogItemId ? [body.catalogItemId] : []),
      replacementItemId: body.replacementItemId ?? null,
    });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiError(error);
  }
}
