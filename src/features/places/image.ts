import { randomUUID } from "node:crypto";
import sharp from "sharp";
import sql from "mssql";
import { createCrmPool, createCatalogPool } from "../../server/db/pools.ts";
import { putUploadedObject, getUploadedObject, userStorageKey } from "../../server/uploads/storage.ts";
import { withActiveUserUploadLease } from "../../server/uploads/user-upload-lease.ts";

export class PlaceImageError extends Error {
  constructor(public code: string, message: string, public status: number = 400) {
    super(message);
    this.name = "PlaceImageError";
  }
}

/**
 * Validate image magic bytes:
 * - JPEG: FF D8 FF
 * - PNG: 89 50 4E 47 0D 0A 1A 0A
 * - WebP: RIFF (bytes 0..3) ... WEBP (bytes 8..11)
 */
export function validateImageMagicBytes(buffer: Buffer): "jpeg" | "png" | "webp" {
  if (buffer.length < 12) {
    throw new PlaceImageError("INVALID_FILE_HEADER", "Định dạng file không hợp lệ hoặc file bị hỏng.");
  }

  // JPEG
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpeg";
  }

  // PNG
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "png";
  }

  // WebP
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return "webp";
  }

  throw new PlaceImageError(
    "UNSUPPORTED_FORMAT",
    "Chỉ chấp nhận định dạng ảnh JPEG, PNG hoặc WebP. Không hỗ trợ SVG/GIF/HEIC."
  );
}

/**
 * Strips EXIF/GPS/XMP, limits dimensions to max 1600px inside, and converts to WebP (quality 80).
 */
export async function sanitizePlaceImage(buffer: Buffer): Promise<Buffer> {
  const maxBytes = 5 * 1024 * 1024; // 5 MiB
  if (buffer.length > maxBytes) {
    throw new PlaceImageError("FILE_TOO_LARGE", "Kích thước ảnh vượt quá giới hạn 5 MB.", 413);
  }

  validateImageMagicBytes(buffer);

  const image = sharp(buffer);
  const metadata = await image.metadata();

  if (!metadata.width || !metadata.height) {
    throw new PlaceImageError("INVALID_DIMENSIONS", "Không thể đọc kích thước ảnh.");
  }

  if (metadata.width * metadata.height > 40_000_000) {
    throw new PlaceImageError("IMAGE_TOO_LARGE", "Độ phân giải ảnh vượt quá giới hạn 40 MP.");
  }

  // Notice: no .withMetadata(), strictly discarding all EXIF/GPS/XMP
  const sanitized = await image
    .rotate() // auto-orient based on EXIF before stripping
    .resize({
      width: 1600,
      height: 1600,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 80 })
    .toBuffer();

  return sanitized;
}

export function parseRowVersion(versionStr: string): Buffer {
  const raw = versionStr.replace(/^"|"$/g, "").replace(/^0x/i, "");
  if (!/^[0-9a-fA-F]{16}$/.test(raw)) {
    throw new PlaceImageError("INVALID_VERSION", "Phiên bản dữ liệu (If-Match) không đúng định dạng.", 400);
  }
  return Buffer.from(raw, "hex");
}

export function formatRowVersion(versionBuf: Buffer): string {
  return `0x${versionBuf.toString("hex").toUpperCase()}`;
}

/**
 * Handles image upload, EXIF/GPS stripping, cleanup reservation and attachment to UserPlaces.
 */
export async function uploadAndAttachPlaceImage(
  userId: string,
  userPlaceId: string,
  expectedVersionStr: string,
  imageBuffer: Buffer
): Promise<{ rowVersion: string; imageUrl: string }> {
  const sanitizedBuffer = await sanitizePlaceImage(imageBuffer);
  const expectedVersion = parseRowVersion(expectedVersionStr);
  const fileName = `${randomUUID().toLowerCase()}.webp`;

  const pool = createCrmPool(); await pool.connect();

  // Step 1: Reserve image cleanup in DateMediaCleanup for 24h
  const reserveReq = pool.request();
  reserveReq.input("user_id", sql.VarChar(36), userId);
  reserveReq.input("user_place_id", sql.UniqueIdentifier, userPlaceId);
  reserveReq.input("expected_version", sql.VarBinary(8), expectedVersion);
  reserveReq.input("new_file_name", sql.NVarChar(64), fileName);

  try {
    await reserveReq.query(`
      EXEC sys.sp_set_session_context @key=N'user_id', @value=@user_id;
      EXEC dbo.ReservePlaceImageCleanup @user_id=@user_id, @user_place_id=@user_place_id, @expected_version=@expected_version, @new_file_name=@new_file_name;
      EXEC sys.sp_set_session_context @key=N'user_id', @value=NULL;
    `);
  } catch (err: any) {
    if (err.number === 51412) throw new PlaceImageError("CONCURRENCY_CONFLICT", "Dữ liệu đã thay đổi hoặc đang được xem xét.", 412);
    if (err.number === 51404) throw new PlaceImageError("NOT_FOUND", "Không tìm thấy địa điểm.", 404);
    throw err;
  }

  // Step 2: Write sanitized file to storage under active upload lease
  const storageKey = userStorageKey(userId, fileName);
  await withActiveUserUploadLease(pool, userId, async () => {
    await putUploadedObject(storageKey, sanitizedBuffer, "image/webp");
  });

  // Step 3: Attach image and dequeue reservation in single transaction
  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    const attachReq = tx.request();
    attachReq.input("user_id", sql.VarChar(36), userId);
    attachReq.input("user_place_id", sql.UniqueIdentifier, userPlaceId);
    attachReq.input("expected_version", sql.VarBinary(8), expectedVersion);
    attachReq.input("new_file_name", sql.NVarChar(64), fileName);

    const res = await attachReq.query(`
      EXEC sys.sp_set_session_context @key=N'user_id', @value=@user_id;
      EXEC dbo.AttachPlaceImage @user_id=@user_id, @user_place_id=@user_place_id, @expected_version=@expected_version, @new_file_name=@new_file_name;
      EXEC sys.sp_set_session_context @key=N'user_id', @value=NULL;
    `);

    await tx.commit();
    const newVersion = formatRowVersion(res.recordset[0].row_version);
    return {
      rowVersion: newVersion,
      imageUrl: `/api/places/${userPlaceId}/image`,
    };
  } catch (err: any) {
    await tx.rollback().catch(() => undefined);
    if (err.number === 51412) throw new PlaceImageError("CONCURRENCY_CONFLICT", "Dữ liệu đã thay đổi hoặc đang được xem xét.", 412);
    if (err.number === 51404) throw new PlaceImageError("NOT_FOUND", "Không tìm thấy địa điểm.", 404);
    throw err;
  }
}

/**
 * Read public published image bytes via dbo.ReadPublishedPlaceImage.
 */
export async function getPublishedPlaceImageBytes(placeId: string): Promise<Buffer | null> {
  const pool = createCrmPool(); await pool.connect();
  const req = pool.request();
  req.input("place_id", sql.UniqueIdentifier, placeId);
  const res = await req.execute("dbo.ReadPublishedPlaceImage");

  if (!res.recordset || res.recordset.length === 0) {
    return null;
  }

  const { user_id, image_file_name } = res.recordset[0];
  const storageKey = userStorageKey(user_id, image_file_name);
  return getUploadedObject(storageKey);
}

/**
 * Read submission image bytes for admin review via dbo.ReadSubmissionPlaceImage.
 */
export async function getSubmissionPlaceImageBytes(adminId: string, userPlaceId: string): Promise<Buffer | null> {
  const pool = createCatalogPool(); await pool.connect();
  const req = pool.request();
  req.input("admin_id", sql.VarChar(36), adminId);
  req.input("user_place_id", sql.UniqueIdentifier, userPlaceId);

  const res = await req.query(`
    EXEC sys.sp_set_session_context @key=N'catalog_admin_id', @value=@admin_id;
    EXEC dbo.ReadSubmissionPlaceImage @admin_id=@admin_id, @user_place_id=@user_place_id;
    EXEC sys.sp_set_session_context @key=N'catalog_admin_id', @value=NULL;
  `);

  if (!res.recordset || res.recordset.length === 0) {
    return null;
  }

  const { user_id, image_file_name } = res.recordset[0];
  const storageKey = userStorageKey(user_id, image_file_name);
  return getUploadedObject(storageKey);
}

/**
 * Read owner place image bytes for private stream.
 */
export async function getOwnerPlaceImageBytes(userId: string, userPlaceId: string): Promise<Buffer | null> {
  const pool = createCrmPool(); await pool.connect();
  const req = pool.request();
  req.input("user_id", sql.VarChar(36), userId);
  req.input("user_place_id", sql.UniqueIdentifier, userPlaceId);

  const res = await req.query(`
    EXEC sys.sp_set_session_context @key=N'user_id', @value=@user_id;
    SELECT image_file_name FROM dbo.UserPlaces WHERE user_place_id = @user_place_id AND user_id = @user_id;
    EXEC sys.sp_set_session_context @key=N'user_id', @value=NULL;
  `);

  if (!res.recordset || res.recordset.length === 0 || !res.recordset[0].image_file_name) {
    return null;
  }

  const imageFileName = res.recordset[0].image_file_name;
  const storageKey = userStorageKey(userId, imageFileName);
  return getUploadedObject(storageKey);
}
