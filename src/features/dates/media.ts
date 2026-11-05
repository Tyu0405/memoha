import { randomUUID } from "node:crypto";
import { lstat, mkdir, open, readFile, realpath, unlink } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import sql from "mssql";
import { createCrmPool } from "../../server/db/pools.ts";
import { withUserContext } from "../../server/db/tenant.ts";
import { uploadDirectory } from "../../server/uploads/storage.ts";
import { withActiveUserUploadLease } from "../../server/uploads/user-upload-lease.ts";
import { DatesError } from "./errors.ts";

export const multipartBodyLimit = 30 * 1024 * 1024 + 64 * 1024;
const imageLimit = 10 * 1024 * 1024;
const imageMime = new Set(["image/jpeg", "image/png", "image/webp", "image/heic"]);

function detectedMime(bytes: Buffer): string | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "image/png";
  if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  if (bytes.length >= 12 && bytes.toString("ascii", 4, 8) === "ftyp") {
    const brands = bytes.toString("ascii", 8, Math.min(bytes.length, 40));
    if (/(?:heic|heix|hevc|hevx|heim|heis|mif1|msf1)/.test(brands)) return "image/heic";
  }
  return null;
}

function extensionFor(mime: string) {
  return mime === "image/jpeg" ? "jpg" : mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "heic";
}

async function writeExclusive(filePath: string, bytes: Buffer) {
  const handle = await open(filePath, "wx");
  try {
    await handle.writeFile(bytes);
  } catch (error) {
    await handle.close().catch(() => undefined);
    await unlink(filePath).catch(() => undefined);
    throw error;
  }
  await handle.close();
}

async function ensureOwnerDirectory(directory: string, create: boolean) {
  const root = path.resolve(path.dirname(directory));
  if (create) await mkdir(root, { recursive: true });
  const rootInfo = await lstat(root);
  if (!rootInfo.isDirectory() || rootInfo.isSymbolicLink()) throw new Error("Upload root is not a regular directory");
  if (create) await mkdir(directory, { recursive: true });
  const directoryInfo = await lstat(directory);
  if (!directoryInfo.isDirectory() || directoryInfo.isSymbolicLink()) throw new Error("Upload owner folder is not a regular directory");
  const canonicalRoot = await realpath(root);
  const canonicalDirectory = await realpath(directory);
  if (path.dirname(canonicalDirectory) !== canonicalRoot) throw new Error("Upload owner folder escaped its root");
  return canonicalDirectory;
}

export async function stageDateMedia(userId: string, form: FormData) {
  const files = form.getAll("file");
  if (files.length !== 1 || !(files[0] instanceof File)) throw new DatesError("INVALID_REQUEST", 400, "Upload exactly one image per request.");
  const file = files[0];
  if (file.size === 0) throw new DatesError("UNSUPPORTED_MEDIA", 415, "The image is empty or unsupported.");
  if (file.size > imageLimit) throw new DatesError("FILE_TOO_LARGE", 413, "Images must be at most 10 MiB.");
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.byteLength !== file.size || bytes.byteLength > imageLimit) throw new DatesError("FILE_TOO_LARGE", 413, "Images must be at most 10 MiB.");
  const mimeType = detectedMime(bytes);
  if (!mimeType || !imageMime.has(mimeType) || (file.type && file.type !== mimeType)) {
    throw new DatesError("UNSUPPORTED_MEDIA", 415, "Only valid JPG, PNG, WEBP, or HEIC images are accepted.");
  }

  let thumbnail: Buffer;
  try {
    const image = sharp(bytes, { limitInputPixels: 40_000_000, failOn: "error" });
    const metadata = await image.metadata();
    if (!metadata.width || !metadata.height || !metadata.format) throw new Error("Malformed image");
    const expectedFormat = mimeType === "image/jpeg" ? "jpeg" : mimeType === "image/png" ? "png" : mimeType === "image/webp" ? "webp" : "heif";
    if (metadata.format !== expectedFormat) throw new Error("Image signature mismatch");
    thumbnail = await image.rotate().resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
  } catch {
    throw new DatesError("UNSUPPORTED_MEDIA", 415, mimeType === "image/heic"
      ? "HEIC decoding is unavailable. Convert this image to JPG, PNG, or WEBP."
      : "The image is invalid or cannot be decoded.");
  }

  const mediaId = randomUUID();
  const originalName = `${mediaId}.${extensionFor(mimeType)}`;
  const thumbnailName = `${mediaId}.thumb.webp`;
  const directory = uploadDirectory(userId);
  const originalPath = path.join(directory, originalName);
  const thumbnailPath = path.join(directory, thumbnailName);
  let wroteOriginal = false;
  let wroteThumbnail = false;
  const cleanup = async () => {
    if (wroteOriginal) await unlink(originalPath).catch(() => undefined);
    if (wroteThumbnail) await unlink(thumbnailPath).catch(() => undefined);
  };
  const pool = createCrmPool();
  try {
    await pool.connect();
    return await withActiveUserUploadLease(pool, userId, async () => {
      const safeDirectory = await ensureOwnerDirectory(directory, true);
      await writeExclusive(path.join(safeDirectory, originalName), bytes);
      wroteOriginal = true;
      await writeExclusive(path.join(safeDirectory, thumbnailName), thumbnail);
      wroteThumbnail = true;
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      await withUserContext(userId, async tx => {
        await tx.request().input("mediaId", sql.UniqueIdentifier, mediaId).input("userId", sql.VarChar(36), userId)
          .input("mimeType", sql.VarChar(32), mimeType).input("fileName", sql.NVarChar(64), originalName)
          .input("thumbnail", sql.NVarChar(64), thumbnailName).input("size", sql.BigInt, bytes.byteLength)
          .input("expiresAt", sql.DateTime2(3), expiresAt).query(`INSERT dbo.JourneyStopMedia(user_id,media_id,media_kind,mime_type,file_name,thumbnail_file_name,size_bytes,state,staged_expires_at)
            VALUES(@userId,@mediaId,'IMAGE',@mimeType,@fileName,@thumbnail,@size,'STAGED',@expiresAt)`);
      });
      return {
        mediaId, kind: "IMAGE", mimeType, sizeBytes: bytes.byteLength, durationSeconds: null,
        caption: null, state: "STAGED", expiresAt: expiresAt.toISOString(),
        thumbnailUrl: `/api/dates/media/${mediaId}/content?variant=thumbnail`,
      };
    }, cleanup);
  } catch (error) {
    await cleanup();
    if (error instanceof DatesError) throw error;
    const inactive = error && typeof error === "object" && "number" in error && error.number === 51035;
    throw new DatesError(inactive ? "FORBIDDEN" : "STORAGE_UNAVAILABLE", inactive ? 403 : 503,
      inactive ? "This account is no longer active for uploads." : "The image could not be saved right now.");
  } finally {
    await pool.close();
  }
}

export async function readAttachedDateMedia(userId: string, media: {
  file_name: string; thumbnail_file_name: string | null; mime_type: string; state: string;
}, variant: "original" | "thumbnail") {
  if (media.state !== "ATTACHED" || !imageMime.has(media.mime_type)) throw new DatesError("NOT_FOUND", 404, "Image not found.");
  const fileName = variant === "thumbnail" ? media.thumbnail_file_name : media.file_name;
  if (!fileName || !/^[0-9a-f-]{36}(?:\.thumb)?\.(?:jpg|png|webp|heic)$/i.test(fileName)) {
    throw new DatesError("NOT_FOUND", 404, "Image not found.");
  }
  const directory = await ensureOwnerDirectory(uploadDirectory(userId), false);
  const filePath = path.resolve(directory, fileName);
  if (path.dirname(filePath) !== path.resolve(directory)) throw new DatesError("NOT_FOUND", 404, "Image not found.");
  try {
    const info = await lstat(filePath);
    if (info.isSymbolicLink() || !info.isFile() || info.size > imageLimit) throw new Error("Invalid media file");
    return { bytes: await readFile(filePath), mimeType: variant === "thumbnail" ? "image/webp" : media.mime_type };
  } catch {
    throw new DatesError("NOT_FOUND", 404, "Image not found.");
  }
}
