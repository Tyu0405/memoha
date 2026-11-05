import { NextResponse } from "next/server";
import { listFeedback } from "../../../../features/admin/feedback-repository.ts";
import { adminErrorResponse } from "../../../../server/api/admin-error-response.ts";
import { requireCatalogAdmin } from "../../../../server/auth/require-user.ts";

export async function GET(request: Request) {
  try {
    const admin = await requireCatalogAdmin(request.headers);
    return NextResponse.json(await listFeedback(admin.userId), { headers: { "Cache-Control": "no-store" } });
  } catch (error: any) {
    return adminErrorResponse(error, "Không thể tải góp ý.");
  }
}
