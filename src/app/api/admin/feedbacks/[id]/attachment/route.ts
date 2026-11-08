import { NextResponse } from "next/server";
import { getFeedbackAttachmentKey } from "../../../../../../features/admin/feedback-repository.ts";
import { requireCatalogAdmin } from "../../../../../../server/auth/require-user.ts";
import { feedbackStorageKey, getUploadedObject } from "../../../../../../server/uploads/storage.ts";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireCatalogAdmin(request.headers);
    const { id } = await params;
    if (!uuid.test(id)) return NextResponse.json({ message: "Mã góp ý không hợp lệ." }, { status: 400 });
    const key = await getFeedbackAttachmentKey(admin.userId, id);
    if (!key) return NextResponse.json({ message: "Không tìm thấy ảnh đính kèm." }, { status: 404 });
    const bytes = await getUploadedObject(feedbackStorageKey(key));
    if (!bytes) return NextResponse.json({ message: "Ảnh đính kèm không còn tồn tại." }, { status: 404 });
    const type = key.toLowerCase().endsWith(".png") ? "image/png" : key.toLowerCase().endsWith(".jpg") ? "image/jpeg" : "image/webp";
    return new Response(new Uint8Array(bytes), { headers: { "Content-Type": type, "Content-Length": String(bytes.byteLength), "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Disposition": `inline; filename=\"feedback-${id}.${type.slice(6)}\"` } });
  } catch (error: any) {
    if (error?.code === "ENOENT") return NextResponse.json({ message: "Ảnh đính kèm không còn tồn tại." }, { status: 404 });
    return NextResponse.json({ message: error?.message || "Không thể tải ảnh đính kèm." }, { status: error?.statusCode || 500 });
  }
}
