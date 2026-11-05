import { createHash, randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { enqueueAttachmentCleanup, submitFeedback } from "../../../features/admin/feedback-repository.ts";
import { requireActiveActor } from "../../../server/auth/require-user.ts";
import { feedbackAttachmentPath } from "../../../server/uploads/storage.ts";
import { RequestBodyTooLargeError, readBoundedFormData } from "../../../server/uploads/form-data.ts";

const maxBytes = 5 * 1024 * 1024;
const categories = ["SYSTEM_BUG", "UIUX_ISSUE", "FEATURE_REQUEST"];

function imageExtension(bytes: Buffer) {
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "png";
  if (bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255]))) return "jpg";
  if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
}

export async function POST(request: Request) {
  let actor;
  try { actor = await requireActiveActor(request.headers); }
  catch (error: any) { return NextResponse.json({ message: error?.message || "Vui lòng đăng nhập." }, { status: error?.statusCode || 401 }); }
  const tooLargeResponse = () => NextResponse.json({ message: "Ảnh tối đa 5 MB." }, { status: 413 });
  if (Number(request.headers.get("content-length") || 0) > maxBytes + 128 * 1024) return tooLargeResponse();
  let form: FormData | null = null;
  try { form = await readBoundedFormData(request, maxBytes + 128 * 1024); }
  catch (error) { if (error instanceof RequestBodyTooLargeError) return tooLargeResponse(); }
  if (!form) return NextResponse.json({ message: "Biểu mẫu không hợp lệ." }, { status: 400 });
  const category = form.get("category");
  const title = form.get("title");
  const description = form.get("description");
  if (typeof category !== "string" || !categories.includes(category)) return NextResponse.json({ message: "Chọn phân loại góp ý hợp lệ." }, { status: 400 });
  if (typeof title !== "string" || title.trim().length < 5 || title.trim().length > 120) return NextResponse.json({ message: "Tiêu đề cần từ 5 đến 120 ký tự." }, { status: 400 });
  if (typeof description !== "string" || description.trim().length < 10 || description.trim().length > 2000) return NextResponse.json({ message: "Mô tả cần từ 10 đến 2.000 ký tự." }, { status: 400 });

  const file = form.get("file");
  if (file != null && (!(file instanceof File) || !file.size || file.size > maxBytes)) return NextResponse.json({ message: "Ảnh phải có dung lượng từ 1 byte đến 5 MB." }, { status: 413 });
  const id = randomUUID();
  let storageKey: string | null = null;
  let attachmentUrl: string | null = null;
  let savedPath: string | null = null;
  if (file instanceof File) {
    const bytes = Buffer.from(await file.arrayBuffer());
    const extension = imageExtension(bytes);
    const expectedType = extension === "jpg" ? "image/jpeg" : extension ? `image/${extension}` : null;
    if (!extension || file.type !== expectedType) return NextResponse.json({ message: "Chỉ hỗ trợ ảnh PNG, JPG hoặc WEBP hợp lệ." }, { status: 400 });
    storageKey = `${createHash("sha256").update(actor.userId).digest("hex")}/${id}.${extension}`;
    attachmentUrl = `/api/admin/feedbacks/${id}/attachment`;
    savedPath = feedbackAttachmentPath(storageKey);
    try {
      await mkdir(path.dirname(savedPath), { recursive: true });
      await writeFile(savedPath, bytes, { flag: "wx" });
    } catch {
      return NextResponse.json({ message: "Không lưu được ảnh đính kèm. Vui lòng thử lại." }, { status: 500 });
    }
  }

  try {
    const feedback = await submitFeedback({ id, userId: actor.userId, category, title: title.trim(), description: description.trim(), attachmentUrl, storageKey });
    return NextResponse.json(feedback, { status: 201 });
  } catch {
    if (savedPath && storageKey) {
      try { await unlink(savedPath); }
      catch (error) {
        const missing = !!error && typeof error === "object" && "code" in error && error.code === "ENOENT";
        if (!missing) await enqueueAttachmentCleanup(actor.userId, storageKey).catch(() => undefined);
      }
    }
    return NextResponse.json({ message: "Chưa gửi được góp ý. Vui lòng thử lại." }, { status: 500 });
  }
}
