import { NextResponse } from "next/server";
import { apiError, guard } from "../../../../../features/catalog/admin-api.ts";
import { scanTrends } from "../../../../../features/catalog/ai-trend-engine.ts";

export async function POST(request: Request) {
  const denied = await guard(request);
  if (denied) return denied;

  try {
    const body = await request.json();
    const isPreview = body?.mode === "preview" || body?.previewOnly === true;
    const result = await scanTrends(body);

    const count = Number(body?.count ?? 10);
    const selectedCount = Array.isArray(body?.selectedUrls) ? body.selectedUrls.length : count;
    const targetCount = selectedCount > 0 ? selectedCount : count;

    let status = 200;
    if (!isPreview) {
      status = (result.createdCount + result.refreshedCount) < targetCount ? 207 : 201;
    }

    return NextResponse.json(result, {
      status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (e) {
    return apiError(e);
  }
}
