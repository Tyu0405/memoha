import { randomUUID } from "node:crypto";
import { mkdir, open, unlink } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { requireActiveActor } from "../../../server/auth/require-user.ts";
import { createCrmPool } from "../../../server/db/pools.ts";
import { uploadDirectory } from "../../../server/uploads/storage.ts";
import { RequestBodyTooLargeError, readBoundedFormData } from "../../../server/uploads/form-data.ts";
import { withActiveUserUploadLease } from "../../../server/uploads/user-upload-lease.ts";

const maxBytes = 5 * 1024 * 1024;

export async function POST(request: Request) {
  let actor;
  try { actor = await requireActiveActor(request.headers); }
  catch { return NextResponse.json({ message: "Cần đăng nhập." }, { status: 401 }); }
  const tooLargeResponse = () => NextResponse.json({ message: "Ảnh tối đa 5 MB." }, { status: 413 });
  if (Number(request.headers.get("content-length") || 0) > maxBytes + 4096) return tooLargeResponse();
  let form: FormData | null = null;
  try { form = await readBoundedFormData(request, maxBytes + 4096); }
  catch (error) { if (error instanceof RequestBodyTooLargeError) return tooLargeResponse(); }
  const file = form?.get("file");
  const catalogUpload = form?.get("scope") === "catalog";
  if (catalogUpload ? actor.role !== "CATALOG_ADMIN" : actor.role !== "USER") return NextResponse.json({ message: "Không có quyền tải ảnh này." }, { status: 403 });
  if (!(file instanceof File) || file.size === 0 || file.size > maxBytes) return NextResponse.json({ message: "Chọn ảnh tối đa 5 MB." }, { status: 400 });
  const bytes = Buffer.from(await file.arrayBuffer());
  const extension = bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ? "png"
    : bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255])) ? "jpg"
    : bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP" ? "webp"
    : ["GIF87a", "GIF89a"].includes(bytes.toString("ascii", 0, 6)) ? "gif" : null;
  if (!extension) return NextResponse.json({ message: "Chỉ hỗ trợ PNG, JPG, WEBP hoặc GIF." }, { status: 400 });
  const name = `${randomUUID()}.${extension}`;
  const filePath = path.join(uploadDirectory(catalogUpload ? "catalog" : actor.userId), name);
  let fileMayExist = false;
  const writeUpload = async () => {
    await mkdir(path.dirname(filePath), { recursive: true });
    const handle = await open(filePath, "wx");
    fileMayExist = true;
    try {
      await handle.writeFile(bytes);
      await handle.close();
    }
    catch (error) {
      await handle.close().catch(() => undefined);
      await unlink(filePath).catch(() => undefined);
      throw error;
    }
    return NextResponse.json({ url: catalogUpload ? `/api/uploads/catalog/${name}` : `/api/uploads/${name}` }, { status: 201 });
  };
  if (catalogUpload) return writeUpload();

  const pool = createCrmPool();
  try {
    await pool.connect();
    return await withActiveUserUploadLease(pool, actor.userId, writeUpload, async () => {
      if (fileMayExist) await unlink(filePath);
    });
  } catch (error) {
    const inactive = error && typeof error === "object" && "number" in error && error.number === 51035;
    return NextResponse.json({ message: inactive ? "Tài khoản không còn hoạt động để tải ảnh." : "Không thể lưu ảnh lúc này." }, { status: inactive ? 409 : 503 });
  } finally { await pool.close(); }
}
