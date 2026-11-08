import { NextResponse } from "next/server";
import { apiError, guard } from "../../../../../features/catalog/admin-api.ts";
import {
  createSeasonalCampaign,
  deleteSeasonalCampaign,
  listSeasonalCampaigns,
  updateSeasonalCampaign,
} from "../../../../../features/catalog/campaigns.ts";

export async function GET(request: Request) {
  const denied = await guard(request);
  if (denied) return denied;
  try {
    const params = new URL(request.url).searchParams;
    const activeOnly = params.get("activeOnly") === "true";
    const campaigns = await listSeasonalCampaigns({ activeOnly });
    return NextResponse.json({ campaigns, items: campaigns }, { headers: { "Cache-Control": "no-store" } });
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
      throw Object.assign(new Error("Dữ liệu tạo chiến dịch không hợp lệ."), { statusCode: 400 });
    }
    const campaign = await createSeasonalCampaign(body);
    return NextResponse.json({ campaign, item: campaign, ...campaign }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(request: Request) {
  const denied = await guard(request);
  if (denied) return denied;
  try {
    const body = await request.json().catch(() => null);
    const id = body?.id || body?.campaignId || new URL(request.url).searchParams.get("id");
    if (!id || typeof id !== "string") {
      throw Object.assign(new Error("Thiếu mã chiến dịch cần cập nhật."), { statusCode: 400 });
    }
    const campaign = await updateSeasonalCampaign(id, body);
    return NextResponse.json({ campaign, item: campaign, ...campaign }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(request: Request) {
  const denied = await guard(request);
  if (denied) return denied;
  try {
    const urlId = new URL(request.url).searchParams.get("id");
    const body = urlId ? null : await request.json().catch(() => null);
    const id = urlId || body?.id || body?.campaignId;
    if (!id || typeof id !== "string") {
      throw Object.assign(new Error("Thiếu mã chiến dịch cần xóa."), { statusCode: 400 });
    }
    const result = await deleteSeasonalCampaign(id);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiError(error);
  }
}
