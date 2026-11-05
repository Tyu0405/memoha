import { NextResponse } from "next/server";
import { getFeedback, updateFeedback } from "../../../../../features/admin/feedback-repository.ts";
import { requireCatalogAdmin } from "../../../../../server/auth/require-user.ts";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const statuses = ["NEW", "IN_PROGRESS", "RESOLVED"] as const;

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireCatalogAdmin(request.headers);
    const { id } = await params;
    if (!uuid.test(id)) return NextResponse.json({ message: "Mã góp ý không hợp lệ." }, { status: 400 });
    const feedback = await getFeedback(admin.userId, id);
    return feedback ? NextResponse.json(feedback, { headers: { "Cache-Control": "no-store" } }) : NextResponse.json({ message: "Không tìm thấy góp ý." }, { status: 404 });
  } catch (error: any) {
    const number = error?.number ?? error?.originalError?.info?.number;
    return NextResponse.json({ message: error?.message || "Không thể tải chi tiết góp ý." }, { status: number === 51034 ? 404 : error?.statusCode || 500 });
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireCatalogAdmin(request.headers);
    const { id } = await params;
    if (!uuid.test(id)) return NextResponse.json({ message: "Mã góp ý không hợp lệ." }, { status: 400 });
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ message: "Dữ liệu cập nhật không hợp lệ." }, { status: 400 });
    const keys = Object.keys(body);
    if (!keys.length || keys.some(key => !["status", "internalNotes"].includes(key))) return NextResponse.json({ message: "Dữ liệu cập nhật không hợp lệ." }, { status: 400 });
    if ("status" in body && (typeof body.status !== "string" || !statuses.includes(body.status))) return NextResponse.json({ message: "Trạng thái góp ý không hợp lệ." }, { status: 400 });
    if ("internalNotes" in body && body.internalNotes !== null && (typeof body.internalNotes !== "string" || body.internalNotes.length > 2000)) return NextResponse.json({ message: "Ghi chú nội bộ tối đa 2.000 ký tự." }, { status: 400 });
    const feedback = await updateFeedback(admin.userId, id, {
      ...(typeof body.status === "string" ? { status: body.status as typeof statuses[number] } : {}),
      ...(Object.hasOwn(body, "internalNotes") ? { internalNotes: body.internalNotes as string | null } : {}),
    });
    return NextResponse.json(feedback);
  } catch (error: any) {
    const number = error?.number ?? error?.originalError?.info?.number;
    const status = number === 51034 ? 404 : number === 51035 || number === 51032 ? 400 : error?.statusCode || 500;
    return NextResponse.json({ message: number === 51035 ? "Không thể chuyển góp ý sang trạng thái này." : error?.message || "Không thể cập nhật góp ý." }, { status });
  }
}
