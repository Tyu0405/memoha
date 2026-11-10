import sql from "mssql";
import { createCrmPool, createCatalogPool } from "../../server/db/pools.ts";
import {
  PublicPlace,
  UserPlace,
  SubmissionDTO,
  CreateUserPlaceInput,
  UpdateUserPlaceInput,
  SubmitPlaceInput,
  PlaceCategory,
  PlacePriceBand,
  ShareStatus,
  VALID_PLACE_CATEGORIES,
  VALID_PRICE_BANDS,
} from "./types.ts";
import { formatRowVersion, parseRowVersion } from "./image.ts";

export class PlaceServiceError extends Error {
  constructor(public code: string, message: string, public status: number = 400) {
    super(message);
    this.name = "PlaceServiceError";
  }
}

export function validateMapUrl(url?: string | null): string | null {
  if (url === undefined || url === null) return null;
  const trimmed = String(url).trim();
  if (!trimmed) return null;
  if (!trimmed.startsWith("https://")) {
    throw new PlaceServiceError(
      "INVALID_MAP_URL",
      "Đường dẫn bản đồ phải bắt đầu bằng https://",
      400
    );
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") {
      throw new Error();
    }
    return parsed.href;
  } catch {
    throw new PlaceServiceError(
      "INVALID_MAP_URL",
      "Đường dẫn bản đồ không hợp lệ. Vui lòng sử dụng liên kết https:// an toàn.",
      400
    );
  }
}
export function validatePlaceCategory(cat?: any): PlaceCategory {
  if (!cat || typeof cat !== "string" || !VALID_PLACE_CATEGORIES.includes(cat as any)) {
    throw new PlaceServiceError(
      "INVALID_CATEGORY",
      `Thể loại '${cat}' không hợp lệ. Các thể loại hợp lệ: ${VALID_PLACE_CATEGORIES.join(", ")}.`,
      400
    );
  }
  return cat as PlaceCategory;
}

export function validatePlacePriceBand(band?: any): PlacePriceBand {
  if (band !== undefined && band !== null && (!band || typeof band !== "string" || !VALID_PRICE_BANDS.includes(band as any))) {
    throw new PlaceServiceError(
      "INVALID_PRICE_BAND",
      `Mức giá '${band}' không hợp lệ. Các mức giá hợp lệ: ${VALID_PRICE_BANDS.join(", ")}.`,
      400
    );
  }
  return (band as PlacePriceBand) || "FLEXIBLE";
}

export function validatePlaceAvgPrice(price?: any): number | null {
  if (price === undefined || price === null || price === "") return null;
  const num = Number(price);
  if (isNaN(num) || num < 0 || num > 1_000_000_000) {
    throw new PlaceServiceError(
      "INVALID_AVG_PRICE",
      "Giá trung bình phải là số từ 0 đến 1.000.000.000 VND.",
      400
    );
  }
  return Math.round(num);
}


export function mapPublicPlace(row: any): PublicPlace {
  const version = formatRowVersion(row.row_version);
  const bookingUrl = row.affiliate_booking_url ?? null;
  return {
    placeId: row.place_id,
    title: row.title,
    category: row.category,
    city: row.city,
    district: row.district ?? null,
    address: row.address ?? null,
    priceBand: row.price_band,
    avgPriceVnd: row.avg_price_vnd ?? null,
    priceNote: row.price_note ?? null,
    vibeTags: typeof row.vibe_tags === "string" ? JSON.parse(row.vibe_tags || "[]") : (row.vibe_tags || []),
    tabooTags: typeof row.taboo_tags === "string" ? JSON.parse(row.taboo_tags || "[]") : (row.taboo_tags || []),
    summary: row.summary ?? null,
    storyMarkdown: row.story_markdown ?? null,
    dishesToTry: row.dishes_to_try ?? null,
    imageUrl: row.image_url ?? null,
    mapUrl: row.map_url ?? null,
    bookingUrl: bookingUrl,
    affiliateBookingUrl: bookingUrl,
    authorDisplayName: row.author_display_name ?? null,
    isFeatured: Boolean(row.is_featured),
    isActive: Boolean(row.is_active),
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString(),
    version: version,
    rowVersionHex: version,
  };
}

function mapUserPlace(row: any): UserPlace {
  return {
    userPlaceId: row.user_place_id,
    title: row.title,
    category: row.category,
    city: row.city,
    district: row.district,
    address: row.address,
    priceBand: row.price_band,
    avgPriceVnd: row.avg_price_vnd,
    favoriteDishes: row.favorite_dishes,
    vibeTags: JSON.parse(row.vibe_tags || "[]"),
    tabooTags: JSON.parse(row.taboo_tags || "[]"),
    privateNotes: row.private_notes,
    publicStoryMarkdown: row.public_story_markdown,
    authorAlias: row.author_alias,
    imageUrl: row.image_url,
    mapUrl: row.map_url,
    shareStatus: row.share_status,
    publishedCatalogPlaceId: row.published_catalog_place_id,
    thirdPartyConsentAttested: Boolean(row.third_party_consent_attested),
    reviewReason: row.review_reason,
    reviewedAt: row.reviewed_at ? new Date(row.reviewed_at).toISOString() : null,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString(),
    version: formatRowVersion(row.row_version),
  };
}

export function encodeCursor(updatedAt: string, id: string): string {
  return Buffer.from(JSON.stringify({ updatedAt, id })).toString("base64url");
}

export function decodeCursor(cursor?: string | null): { updatedAt: string; id: string } | null {
  if (!cursor) return null;
  try {
    const raw = Buffer.from(cursor, "base64url").toString("utf8");
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.updatedAt === "string" && typeof parsed.id === "string") {
      return parsed;
    }
  } catch {}
  return null;
}

// ----------------------------------------------------------------------------
// Public & Community Catalog Places
// ----------------------------------------------------------------------------

export async function listCatalogPlaces(options: {
  q?: string;
  city?: string;
  category?: string;
  priceBand?: string;
  cursor?: string | null;
  limit?: number;
  includeInactive?: boolean;
}): Promise<{ items: PublicPlace[]; nextCursor: string | null }> {
  const pool = createCrmPool(); await pool.connect();
  const limit = Math.min(Math.max(1, options.limit || 20), 50);
  const cursor = decodeCursor(options.cursor);

  const req = pool.request();
  req.input("limit", sql.Int, limit + 1);

  let where = options.includeInactive ? "WHERE 1=1" : "WHERE is_active = 1";
  if (options.city) {
    req.input("city", sql.NVarChar(120), options.city);
    where += " AND city = @city";
  }
  if (options.q !== undefined && options.q !== null) {
    const qTrimmed = options.q.trim();
    if (qTrimmed.length > 100) {
      throw new PlaceServiceError("INVALID_REQUEST", "Từ khóa tìm kiếm không được vượt quá 100 ký tự.", 400);
    }
    if (qTrimmed.length > 0) {
      const escaped = qTrimmed.replace(/([\\%_])/g, "\\$1");
      req.input("searchQ", sql.NVarChar(120), `%${escaped}%`);
      where += " AND (title LIKE @searchQ ESCAPE '\\' OR city LIKE @searchQ ESCAPE '\\' OR address LIKE @searchQ ESCAPE '\\')";
    }
  }
  if (options.category) {
    req.input("category", sql.VarChar(16), options.category);
    where += " AND category = @category";
  }
  if (options.priceBand) {
    req.input("priceBand", sql.VarChar(24), options.priceBand);
    where += " AND price_band = @priceBand";
  }
  if (cursor) {
    req.input("cursorUpdated", sql.DateTime2(3), new Date(cursor.updatedAt));
    req.input("cursorId", sql.UniqueIdentifier, cursor.id);
    where += " AND ((updated_at < @cursorUpdated) OR (updated_at = @cursorUpdated AND place_id < @cursorId))";
  }

  const query = `
    SELECT TOP (@limit) place_id, title, category, city, district, address,
           price_band, avg_price_vnd, price_note, vibe_tags, taboo_tags, summary,
           story_markdown, dishes_to_try, image_url, map_url, affiliate_booking_url,
           author_display_name, is_featured, is_active, updated_at, row_version
    FROM dbo.CatalogPlaces
    ${where}
    ORDER BY updated_at DESC, place_id DESC;
  `;

  const res = await req.query(query);
  const rows = res.recordset || [];
  const hasMore = rows.length > limit;
  const items = (hasMore ? rows.slice(0, limit) : rows).map(mapPublicPlace);

  let nextCursor: string | null = null;
  if (hasMore && items.length > 0) {
    const last = items[items.length - 1];
    nextCursor = encodeCursor(last.updatedAt, last.placeId);
  }

  return { items, nextCursor };
}

export async function listCommunityPlaces(options: {
  city?: string;
  category?: string;
  cursor?: string | null;
  limit?: number;
}): Promise<{ items: PublicPlace[]; nextCursor: string | null }> {
  const pool = createCrmPool(); await pool.connect();
  const limit = Math.min(Math.max(1, options.limit || 20), 50);
  const cursor = decodeCursor(options.cursor);

  const req = pool.request();
  req.input("limit", sql.Int, limit + 1);

  let where = "WHERE is_active = 1 AND source_user_place_id IS NOT NULL";
  if (options.city) {
    req.input("city", sql.NVarChar(120), options.city);
    where += " AND city = @city";
  }
  if (options.category) {
    req.input("category", sql.VarChar(16), options.category);
    where += " AND category = @category";
  }
  if (cursor) {
    req.input("cursorUpdated", sql.DateTime2(3), new Date(cursor.updatedAt));
    req.input("cursorId", sql.UniqueIdentifier, cursor.id);
    where += " AND ((updated_at < @cursorUpdated) OR (updated_at = @cursorUpdated AND place_id < @cursorId))";
  }

  const query = `
    SELECT TOP (@limit) place_id, title, category, city, district, address,
           price_band, avg_price_vnd, price_note, vibe_tags, taboo_tags, summary,
           story_markdown, dishes_to_try, image_url, map_url, affiliate_booking_url,
           author_display_name, is_featured, is_active, updated_at, row_version
    FROM dbo.CatalogPlaces
    ${where}
    ORDER BY updated_at DESC, place_id DESC;
  `;

  const res = await req.query(query);
  const rows = res.recordset || [];
  const hasMore = rows.length > limit;
  const items = (hasMore ? rows.slice(0, limit) : rows).map(mapPublicPlace);

  let nextCursor: string | null = null;
  if (hasMore && items.length > 0) {
    const last = items[items.length - 1];
    nextCursor = encodeCursor(last.updatedAt, last.placeId);
  }

  return { items, nextCursor };
}

export async function getCatalogPlace(placeId: string): Promise<PublicPlace | null> {
  const pool = createCrmPool(); await pool.connect();
  const req = pool.request();
  req.input("placeId", sql.UniqueIdentifier, placeId);
  const res = await req.query(`
    SELECT place_id, title, category, city, district, address,
           price_band, avg_price_vnd, price_note, vibe_tags, taboo_tags, summary,
           story_markdown, dishes_to_try, image_url, map_url, affiliate_booking_url,
           author_display_name, is_featured, is_active, updated_at, row_version
    FROM dbo.CatalogPlaces
    WHERE place_id = @placeId AND is_active = 1;
  `);

  if (!res.recordset || res.recordset.length === 0) return null;
  return mapPublicPlace(res.recordset[0]);
}

// ----------------------------------------------------------------------------
// Private UserPlaces (RLS Protected via SESSION_CONTEXT user_id)
// ----------------------------------------------------------------------------

export async function listUserPlaces(
  userId: string,
  options: {
    q?: string;
    city?: string;
    shareStatus?: string;
    cursor?: string | null;
    limit?: number;
  }
): Promise<{ items: UserPlace[]; nextCursor: string | null }> {
  const pool = createCrmPool(); await pool.connect();
  const limit = Math.min(Math.max(1, options.limit || 20), 50);
  const cursor = decodeCursor(options.cursor);

  const req = pool.request();
  req.input("userId", sql.VarChar(36), userId);
  req.input("limit", sql.Int, limit + 1);

  let where = "WHERE user_id = @userId";
  if (options.city) {
    req.input("city", sql.NVarChar(120), options.city);
    where += " AND city = @city";
  }
  if (options.q !== undefined && options.q !== null) {
    const qTrimmed = options.q.trim();
    if (qTrimmed.length > 100) {
      throw new PlaceServiceError("INVALID_REQUEST", "Từ khóa tìm kiếm không được vượt quá 100 ký tự.", 400);
    }
    if (qTrimmed.length > 0) {
      const escaped = qTrimmed.replace(/([\\%_])/g, "\\$1");
      req.input("searchQ", sql.NVarChar(120), `%${escaped}%`);
      where += " AND (title LIKE @searchQ ESCAPE '\\' OR city LIKE @searchQ ESCAPE '\\' OR address LIKE @searchQ ESCAPE '\\')";
    }
  }
  if (options.shareStatus) {
    req.input("shareStatus", sql.VarChar(16), options.shareStatus);
    where += " AND share_status = @shareStatus";
  }
  if (cursor) {
    req.input("cursorUpdated", sql.DateTime2(3), new Date(cursor.updatedAt));
    req.input("cursorId", sql.UniqueIdentifier, cursor.id);
    where += " AND ((updated_at < @cursorUpdated) OR (updated_at = @cursorUpdated AND user_place_id < @cursorId))";
  }

  const query = `
    EXEC sys.sp_set_session_context @key=N'user_id', @value=@userId;
    SELECT TOP (@limit) user_place_id, title, category, city, district, address,
           price_band, avg_price_vnd, favorite_dishes, vibe_tags, taboo_tags,
           private_notes, public_story_markdown, author_alias, image_url, map_url,
           share_status, published_catalog_place_id, third_party_consent_attested,
           review_reason, reviewed_at, created_at, updated_at, row_version
    FROM dbo.UserPlaces
    ${where}
    ORDER BY updated_at DESC, user_place_id DESC;
    EXEC sys.sp_set_session_context @key=N'user_id', @value=NULL;
  `;

  const res = await req.query(query);
  const rows = res.recordset || [];
  const hasMore = rows.length > limit;
  const items = (hasMore ? rows.slice(0, limit) : rows).map(mapUserPlace);

  let nextCursor: string | null = null;
  if (hasMore && items.length > 0) {
    const last = items[items.length - 1];
    nextCursor = encodeCursor(last.updatedAt, last.userPlaceId);
  }

  return { items, nextCursor };
}

export async function getUserPlace(userId: string, userPlaceId: string): Promise<UserPlace | null> {
  const pool = createCrmPool(); await pool.connect();
  const req = pool.request();
  req.input("userId", sql.VarChar(36), userId);
  req.input("userPlaceId", sql.UniqueIdentifier, userPlaceId);

  const res = await req.query(`
    EXEC sys.sp_set_session_context @key=N'user_id', @value=@userId;
    SELECT user_place_id, title, category, city, district, address,
           price_band, avg_price_vnd, favorite_dishes, vibe_tags, taboo_tags,
           private_notes, public_story_markdown, author_alias, image_url, map_url,
           share_status, published_catalog_place_id, third_party_consent_attested,
           review_reason, reviewed_at, created_at, updated_at, row_version
    FROM dbo.UserPlaces
    WHERE user_place_id = @userPlaceId AND user_id = @userId;
    EXEC sys.sp_set_session_context @key=N'user_id', @value=NULL;
  `);

  if (!res.recordset || res.recordset.length === 0) return null;
  return mapUserPlace(res.recordset[0]);
}

export interface CreateUserPlaceOptions {
  idempotencyKey?: string | null;
  requestHash?: Buffer | null;
}

export interface CreateUserPlaceResult {
  item: UserPlace;
  isReplayed?: boolean;
}

export async function createUserPlace(
  userId: string,
  input: CreateUserPlaceInput,
  options?: CreateUserPlaceOptions
): Promise<UserPlace> {
  const res = await createUserPlaceWithReplay(userId, input, options);
  return res.item;
}

export async function createUserPlaceWithReplay(
  userId: string,
  input: CreateUserPlaceInput,
  options?: CreateUserPlaceOptions
): Promise<CreateUserPlaceResult> {
  const pool = createCrmPool(); await pool.connect();
  const creationKey = options?.idempotencyKey?.trim() || null;
  const creationHash = options?.requestHash || null;

  if (creationKey) {
    const replayCheck = await pool.request()
      .input("userId", sql.VarChar(36), userId)
      .input("creationKey", sql.UniqueIdentifier, creationKey)
      .query(`
        EXEC sys.sp_set_session_context @key=N'user_id', @value=@userId;
        SELECT user_place_id, creation_request_hash
        FROM dbo.UserPlaces
        WHERE user_id = @userId AND creation_key = @creationKey;
        EXEC sys.sp_set_session_context @key=N'user_id', @value=NULL;
      `);

    if (replayCheck.recordset && replayCheck.recordset.length > 0) {
      const existingRow = replayCheck.recordset[0];
      if (
        creationHash &&
        existingRow.creation_request_hash &&
        Buffer.compare(existingRow.creation_request_hash, creationHash) !== 0
      ) {
        throw new PlaceServiceError("IDEMPOTENCY_CONFLICT", "Khóa yêu cầu trùng lặp với nội dung khác.", 409);
      }
      const existingPlace = await getUserPlace(userId, String(existingRow.user_place_id));
      return { item: existingPlace!, isReplayed: true };
    }
  }

  const req = pool.request();
  req.input("userId", sql.VarChar(36), userId);
  req.input("title", sql.NVarChar(200), input.title.trim());
  req.input("category", sql.VarChar(16), input.category);
  req.input("city", sql.NVarChar(120), input.city.trim());
  req.input("district", sql.NVarChar(120), input.district?.trim() || null);
  req.input("address", sql.NVarChar(500), input.address?.trim() || null);
  req.input("priceBand", sql.VarChar(24), input.priceBand || "FLEXIBLE");
  req.input("avgPriceVnd", sql.BigInt, input.avgPriceVnd ?? null);
  req.input("favoriteDishes", sql.NVarChar(2000), input.favoriteDishes?.trim() || null);
  req.input("vibeTags", sql.NVarChar(sql.MAX), JSON.stringify(input.vibeTags || []));
  req.input("tabooTags", sql.NVarChar(sql.MAX), JSON.stringify(input.tabooTags || []));
  req.input("privateNotes", sql.NVarChar(4000), input.privateNotes?.trim() || null);
  req.input("publicStoryMarkdown", sql.NVarChar(sql.MAX), input.publicStoryMarkdown?.trim() || null);
  req.input("authorAlias", sql.NVarChar(80), input.authorAlias?.trim() || null);
  req.input("imageUrl", sql.NVarChar(2048), input.imageUrl?.trim() || null);
  const validatedMapUrl = validateMapUrl(input.mapUrl);
  req.input("mapUrl", sql.NVarChar(2048), validatedMapUrl);
  req.input("creationKey", sql.UniqueIdentifier, creationKey);
  req.input("creationHash", sql.VarBinary(32), creationHash);

  const query = `
    EXEC sys.sp_set_session_context @key=N'user_id', @value=@userId;
    INSERT dbo.UserPlaces (
      user_id, title, category, city, district, address, price_band, avg_price_vnd,
      favorite_dishes, vibe_tags, taboo_tags, private_notes, public_story_markdown,
      author_alias, image_url, map_url, share_status, third_party_consent_attested,
      creation_key, creation_request_hash
    ) OUTPUT INSERTED.*
    VALUES (
      @userId, @title, @category, @city, @district, @address, @priceBand, @avgPriceVnd,
      @favoriteDishes, @vibeTags, @tabooTags, @privateNotes, @publicStoryMarkdown,
      @authorAlias, @imageUrl, @mapUrl, 'PRIVATE', 0,
      @creationKey, @creationHash
    );
    EXEC sys.sp_set_session_context @key=N'user_id', @value=NULL;
  `;

  const res = await req.query(query);
  return { item: mapUserPlace(res.recordset[0]), isReplayed: false };
}

export async function savePlaceFromCatalog(
  userId: string,
  catalogPlaceId: string,
  options?: CreateUserPlaceOptions
): Promise<UserPlace> {
  const res = await savePlaceFromCatalogWithReplay(userId, catalogPlaceId, options);
  return res.item;
}

export async function savePlaceFromCatalogWithReplay(
  userId: string,
  catalogPlaceId: string,
  options?: CreateUserPlaceOptions
): Promise<CreateUserPlaceResult> {
  const catPlace = await getCatalogPlace(catalogPlaceId);
  if (!catPlace) {
    throw new PlaceServiceError("CATALOG_PLACE_NOT_FOUND", "Địa điểm danh mục không tồn tại hoặc đã ngừng hoạt động.", 404);
  }

  // Copy business fields into new private user place; do NOT copy story/alias
  return createUserPlaceWithReplay(userId, {
    title: catPlace.title,
    category: catPlace.category,
    city: catPlace.city,
    district: catPlace.district,
    address: catPlace.address,
    priceBand: catPlace.priceBand,
    avgPriceVnd: catPlace.avgPriceVnd,
    favoriteDishes: catPlace.dishesToTry,
    vibeTags: catPlace.vibeTags,
    tabooTags: catPlace.tabooTags,
    mapUrl: catPlace.mapUrl,
    imageUrl: catPlace.imageUrl,
  }, options);
}

export async function updateUserPlace(
  userId: string,
  userPlaceId: string,
  changes: UpdateUserPlaceInput,
  expectedVersionStr: string
): Promise<UserPlace> {
  const expectedVersion = parseRowVersion(expectedVersionStr);
  const pool = createCrmPool(); await pool.connect();

  const existing = await getUserPlace(userId, userPlaceId);
  if (!existing) {
    throw new PlaceServiceError("NOT_FOUND", "Không tìm thấy địa điểm.", 404);
  }

  if (existing.shareStatus !== "PRIVATE" && existing.shareStatus !== "REJECTED") {
    throw new PlaceServiceError(
      "CANNOT_EDIT_PENDING_OR_PUBLISHED",
      "Địa điểm đang được xét duyệt hoặc đã xuất bản. Vui lòng rút bài trước khi chỉnh sửa.",
      409
    );
  }

  const req = pool.request();
  req.input("userId", sql.VarChar(36), userId);
  req.input("userPlaceId", sql.UniqueIdentifier, userPlaceId);
  req.input("expectedVersion", sql.VarBinary(8), expectedVersion);

  const updates: string[] = ["updated_at = SYSUTCDATETIME()"];
  if (changes.title !== undefined) {
    req.input("title", sql.NVarChar(200), changes.title.trim());
    updates.push("title = @title");
  }
  if (changes.category !== undefined) {
    req.input("category", sql.VarChar(16), changes.category);
    updates.push("category = @category");
  }
  if (changes.city !== undefined) {
    req.input("city", sql.NVarChar(120), changes.city.trim());
    updates.push("city = @city");
  }
  if (changes.district !== undefined) {
    req.input("district", sql.NVarChar(120), changes.district?.trim() || null);
    updates.push("district = @district");
  }
  if (changes.address !== undefined) {
    req.input("address", sql.NVarChar(500), changes.address?.trim() || null);
    updates.push("address = @address");
  }
  if (changes.priceBand !== undefined) {
    req.input("priceBand", sql.VarChar(24), changes.priceBand);
    updates.push("price_band = @priceBand");
  }
  if (changes.avgPriceVnd !== undefined) {
    req.input("avgPriceVnd", sql.BigInt, changes.avgPriceVnd ?? null);
    updates.push("avg_price_vnd = @avgPriceVnd");
  }
  if (changes.favoriteDishes !== undefined) {
    req.input("favoriteDishes", sql.NVarChar(2000), changes.favoriteDishes?.trim() || null);
    updates.push("favorite_dishes = @favoriteDishes");
  }
  if (changes.vibeTags !== undefined) {
    req.input("vibeTags", sql.NVarChar(sql.MAX), JSON.stringify(changes.vibeTags || []));
    updates.push("vibe_tags = @vibeTags");
  }
  if (changes.tabooTags !== undefined) {
    req.input("tabooTags", sql.NVarChar(sql.MAX), JSON.stringify(changes.tabooTags || []));
    updates.push("taboo_tags = @tabooTags");
  }
  if (changes.privateNotes !== undefined) {
    req.input("privateNotes", sql.NVarChar(4000), changes.privateNotes?.trim() || null);
    updates.push("private_notes = @privateNotes");
  }
  if (changes.publicStoryMarkdown !== undefined) {
    req.input("publicStoryMarkdown", sql.NVarChar(sql.MAX), changes.publicStoryMarkdown?.trim() || null);
    updates.push("public_story_markdown = @publicStoryMarkdown");
  }
  if (changes.authorAlias !== undefined) {
    req.input("authorAlias", sql.NVarChar(80), changes.authorAlias?.trim() || null);
    updates.push("author_alias = @authorAlias");
  }
  if (changes.imageUrl !== undefined) {
    req.input("imageUrl", sql.NVarChar(2048), changes.imageUrl?.trim() || null);
    updates.push("image_url = @imageUrl");
  }
  if (changes.mapUrl !== undefined) {
    const validatedMapUrl = validateMapUrl(changes.mapUrl);
    req.input("mapUrl", sql.NVarChar(2048), validatedMapUrl);
    updates.push("map_url = @mapUrl");
  }

  const query = `
    EXEC sys.sp_set_session_context @key=N'user_id', @value=@userId;
    UPDATE dbo.UserPlaces
    SET ${updates.join(", ")}
    OUTPUT INSERTED.*
    WHERE user_place_id = @userPlaceId AND user_id = @userId AND row_version = @expectedVersion;
    EXEC sys.sp_set_session_context @key=N'user_id', @value=NULL;
  `;

  const res = await req.query(query);
  if (!res.recordset || res.recordset.length === 0) {
    throw new PlaceServiceError("CONCURRENCY_CONFLICT", "Dữ liệu địa điểm đã thay đổi trước đó.", 412);
  }

  return mapUserPlace(res.recordset[0]);
}

export async function submitUserPlace(
  userId: string,
  userPlaceId: string,
  input: SubmitPlaceInput,
  expectedVersionStr: string
): Promise<UserPlace> {
  if (input.thirdPartyConsentAttested !== true) {
    throw new PlaceServiceError(
      "CONSENT_REQUIRED",
      "Bạn cần xác nhận đã được sự đồng ý của bạn bè/người liên quan trước khi chia sẻ câu chuyện lên cộng đồng.",
      400
    );
  }

  const existing = await getUserPlace(userId, userPlaceId);
  if (!existing) {
    throw new PlaceServiceError("NOT_FOUND", "Không tìm thấy địa điểm.", 404);
  }

  let publicStory = input.publicStoryMarkdown?.trim();
  if (!publicStory) {
    const parts: string[] = [];
    if (input.storyTitle?.trim()) parts.push(`### ${input.storyTitle.trim()}`);
    if (input.reviewMarkdown?.trim()) parts.push(input.reviewMarkdown.trim());
    if (input.tips?.trim()) parts.push(`> 💡 **Mẹo cho các bạn nam:** ${input.tips.trim()}`);
    publicStory = parts.join("\n\n") || existing.publicStoryMarkdown?.trim() || "";
  }

  const authorAlias = input.authorAlias?.trim() || existing.authorAlias?.trim() || "Thành viên Memoha";

  if (!publicStory || publicStory.length === 0) {
    throw new PlaceServiceError("MISSING_STORY", "Vui lòng nhập cảm nhận hoặc câu chuyện trải nghiệm để chia sẻ cùng cộng đồng.", 400);
  }

  const expectedVersion = parseRowVersion(expectedVersionStr);
  const pool = createCrmPool(); await pool.connect();
  const req = pool.request();
  req.input("userId", sql.VarChar(36), userId);
  req.input("userPlaceId", sql.UniqueIdentifier, userPlaceId);
  req.input("expectedVersion", sql.VarBinary(8), expectedVersion);
  req.input("publicStory", sql.NVarChar(sql.MAX), publicStory);
  req.input("authorAlias", sql.NVarChar(80), authorAlias);

  const query = `
    EXEC sys.sp_set_session_context @key=N'user_id', @value=@userId;
    UPDATE dbo.UserPlaces
    SET share_status = 'PENDING_REVIEW',
        third_party_consent_attested = 1,
        public_story_markdown = @publicStory,
        author_alias = @authorAlias,
        review_reason = NULL,
        updated_at = SYSUTCDATETIME()
    OUTPUT INSERTED.*
    WHERE user_place_id = @userPlaceId AND user_id = @userId AND row_version = @expectedVersion;
    EXEC sys.sp_set_session_context @key=N'user_id', @value=NULL;
  `;

  const res = await req.query(query);
  if (!res.recordset || res.recordset.length === 0) {
    throw new PlaceServiceError("CONCURRENCY_CONFLICT", "Dữ liệu địa điểm đã thay đổi.", 412);
  }

  return mapUserPlace(res.recordset[0]);
}

export async function withdrawUserPlace(
  userId: string,
  userPlaceId: string,
  expectedVersionStr: string,
  deleteRow: boolean = false
): Promise<{ shareStatus: string; version: string | null }> {
  const expectedVersion = parseRowVersion(expectedVersionStr);
  const pool = createCrmPool(); await pool.connect();
  const tx = new sql.Transaction(pool);
  await tx.begin();

  try {
    const req = tx.request();
    req.input("user_id", sql.VarChar(36), userId);
    req.input("user_place_id", sql.UniqueIdentifier, userPlaceId);
    req.input("expected_version", sql.VarBinary(8), expectedVersion);
    req.input("delete", sql.Bit, deleteRow ? 1 : 0);

    const res = await req.query(`
      EXEC sys.sp_set_session_context @key=N'user_id', @value=@user_id;
      EXEC dbo.WithdrawUserPlace @user_id=@user_id, @user_place_id=@user_place_id, @expected_version=@expected_version, @delete=@delete;
      EXEC sys.sp_set_session_context @key=N'user_id', @value=NULL;
    `);

    await tx.commit();
    const row = res.recordset[0];
    return {
      shareStatus: row.share_status,
      version: row.row_version ? formatRowVersion(row.row_version) : null,
    };
  } catch (err: any) {
    await tx.rollback().catch(() => undefined);
    if (err.number === 51412) throw new PlaceServiceError("CONCURRENCY_CONFLICT", "Dữ liệu địa điểm đã thay đổi.", 412);
    if (err.number === 51404) throw new PlaceServiceError("NOT_FOUND", "Không tìm thấy địa điểm.", 404);
    throw err;
  }
}

// ----------------------------------------------------------------------------
// Admin Moderation Service
// ----------------------------------------------------------------------------

export async function adminListSubmissions(
  adminId: string,
  options: {
    afterId?: string;
    limit?: number;
  }
): Promise<{ items: SubmissionDTO[]; nextCursor: string | null }> {
  const pool = createCatalogPool(); await pool.connect();
  const limit = Math.min(Math.max(1, options.limit || 20), 50);

  const req = pool.request();
  req.input("admin_id", sql.VarChar(36), adminId);
  req.input("after_id", sql.UniqueIdentifier, options.afterId || null);
  req.input("limit", sql.Int, limit + 1);

  const res = await req.query(`
    EXEC sys.sp_set_session_context @key=N'catalog_admin_id', @value=@admin_id;
    EXEC dbo.ListUserPlaceSubmissions @admin_id=@admin_id, @after_id=@after_id, @limit=@limit;
    EXEC sys.sp_set_session_context @key=N'catalog_admin_id', @value=NULL;
  `);

  const rows = res.recordset || [];
  const hasMore = rows.length > limit;
  const rawItems = hasMore ? rows.slice(0, limit) : rows;

  const items: SubmissionDTO[] = rawItems.map((r: any) => ({
    userPlaceId: r.user_place_id,
    title: r.title,
    category: r.category,
    city: r.city,
    district: r.district,
    address: r.address,
    priceBand: r.price_band,
    avgPriceVnd: r.avg_price_vnd,
    favoriteDishes: r.favorite_dishes,
    vibeTags: JSON.parse(r.vibe_tags || "[]"),
    tabooTags: JSON.parse(r.taboo_tags || "[]"),
    publicStoryMarkdown: r.public_story_markdown,
    authorAlias: r.author_alias,
    imageUrl: r.image_url,
    mapUrl: r.map_url,
    thirdPartyConsentAttested: Boolean(r.third_party_consent_attested),
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: new Date(r.updated_at).toISOString(),
    version: formatRowVersion(r.row_version),
    moderationStatus: "PENDING_REVIEW",
    submittedAt: new Date(r.created_at).toISOString(),
    rowVersionHex: formatRowVersion(r.row_version),
    shareStoryTitle: r.author_alias ? `${r.title} (bởi ${r.author_alias})` : r.title,
    shareReviewMarkdown: r.public_story_markdown,
  }));

  let nextCursor: string | null = null;
  if (hasMore && items.length > 0) {
    nextCursor = items[items.length - 1].userPlaceId;
  }

  return { items, nextCursor };
}

export async function adminReviewPlace(
  adminId: string,
  userPlaceId: string,
  expectedVersionStr: string,
  decision: "APPROVE" | "REJECT",
  reason?: string
): Promise<{ status: string; publishedCatalogPlaceId: string | null; version: string }> {
  const expectedVersion = parseRowVersion(expectedVersionStr);
  const pool = createCatalogPool(); await pool.connect();
  const tx = new sql.Transaction(pool);
  await tx.begin();

  try {
    const req = tx.request();
    req.input("admin_id", sql.VarChar(36), adminId);
    req.input("user_place_id", sql.UniqueIdentifier, userPlaceId);
    req.input("expected_version", sql.VarBinary(8), expectedVersion);
    req.input("decision", sql.VarChar(8), decision);
    req.input("reason", sql.NVarChar(500), reason?.trim() || null);

    const res = await req.query(`
      EXEC sys.sp_set_session_context @key=N'catalog_admin_id', @value=@admin_id;
      EXEC dbo.ReviewUserPlace
        @admin_id=@admin_id,
        @user_place_id=@user_place_id,
        @expected_version=@expected_version,
        @decision=@decision,
        @reason=@reason;
      EXEC sys.sp_set_session_context @key=N'catalog_admin_id', @value=NULL;
    `);

    await tx.commit();
    const row = res.recordset[0];
    return {
      status: row.status,
      publishedCatalogPlaceId: row.publishedCatalogPlaceId || null,
      version: formatRowVersion(row.row_version),
    };
  } catch (err: any) {
    await tx.rollback().catch(() => undefined);
    if (err.number === 51412) throw new PlaceServiceError("CONCURRENCY_CONFLICT", "Dữ liệu địa điểm đã thay đổi.", 412);
    if (err.number === 51404) throw new PlaceServiceError("NOT_FOUND", "Không tìm thấy địa điểm.", 404);
    if (err.number === 51339) throw new PlaceServiceError("REVIEW_FAILED", err.message, 400);
    throw err;
  }
}
