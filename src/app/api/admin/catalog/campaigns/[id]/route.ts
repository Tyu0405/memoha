import { NextResponse } from "next/server";
import { apiError, guard } from "../../../../../../features/catalog/admin-api.ts";
import {
  deleteSeasonalCampaign,
  getSeasonalCampaignById,
  updateSeasonalCampaign,
} from "../../../../../../features/catalog/campaigns.ts";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guard(request);
  if (denied) return denied;
  try {
    const { id } = await params;
    const campaign = await getSeasonalCampaignById(id);
    if (!campaign) {
      throw Object.assign(new Error("Không tìm thấy chiến dịch mùa lễ."), { statusCode: 404 });
    }
    return NextResponse.json({ campaign, item: campaign, ...campaign }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guard(request);
  if (denied) return denied;
  try {
    const { id } = await params;
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw Object.assign(new Error("Dữ liệu cập nhật chiến dịch không hợp lệ."), { statusCode: 400 });
    }
    const campaign = await updateSeasonalCampaign(id, body);
    return NextResponse.json({ campaign, item: campaign, ...campaign }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guard(request);
  if (denied) return denied;
  try {
    const { id } = await params;
    const result = await deleteSeasonalCampaign(id);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiError(error);
  }
}
