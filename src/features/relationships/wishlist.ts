import { randomBytes, randomUUID } from "node:crypto";
import sql from "mssql";
import { createCrmPool } from "../../server/db/pools.ts";
import { withUserContext } from "../../server/db/tenant.ts";
import type {
  CreateWishlistLinkInput,
  CreateWishlistLinkResponse,
  PublicWishlistGiftItem,
  PublicWishlistResponse,
  SubmitPublicWishlistInput,
  SubmitPublicWishlistResponse,
} from "./gift-quiz-types.ts";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class WishlistError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "WishlistError";
    this.statusCode = statusCode;
  }
}

export async function createWishlistLink(
  userId: string,
  relativeId: string,
  input: CreateWishlistLinkInput
): Promise<CreateWishlistLinkResponse> {
  const cleanRelId = relativeId?.trim();
  if (!cleanRelId || !UUID_REGEX.test(cleanRelId)) {
    throw new WishlistError("relativeId không hợp lệ (yêu cầu định dạng UUID)", 400);
  }

  const rawCandidateIds = Array.isArray(input.candidateItemIds)
    ? input.candidateItemIds.map((id) => String(id).trim()).filter((id) => UUID_REGEX.test(id))
    : [];
  const candidateIds = Array.from(new Set(rawCandidateIds));

  if (candidateIds.length === 0) {
    throw new WishlistError("Vui lòng chọn ít nhất 1 món quà hợp lệ vào danh sách Wishlist", 400);
  }
  if (candidateIds.length > 20) {
    throw new WishlistError("Danh sách Wishlist tối đa 20 món quà", 400);
  }

  const expiresInDays = Math.min(90, Math.max(1, Number(input.expiresInDays) || 30));
  const occasionLabel = input.occasionLabel?.trim() ? input.occasionLabel.trim().slice(0, 120) : null;

  return withUserContext(userId, async (tx) => {
    // 1. Fetch relative profile (no join on dbo.[user] to prevent cross-role privilege leak)
    const relRes = await tx
      .request()
      .input("userId", sql.VarChar(36), userId)
      .input("relativeId", sql.UniqueIdentifier, cleanRelId)
      .query(`
        SELECT TOP 1
          r.relative_id,
          r.full_name,
          r.nickname,
          r.sender_pronoun,
          r.receiver_pronoun,
          r.is_hidden
        FROM dbo.Relatives r WITH (UPDLOCK, HOLDLOCK)
        WHERE r.user_id = @userId AND r.relative_id = @relativeId
      `);

    const rel = relRes.recordset[0];
    if (!rel || rel.is_hidden) {
      throw new WishlistError("Người thân không tồn tại hoặc đã bị ẩn", 404);
    }

    const senderDisplayName =
      (rel.sender_pronoun || input.senderName || "Người thương").trim().slice(0, 120);
    const recipientDisplayName =
      (rel.nickname || rel.full_name || "Bạn").trim().slice(0, 120);

    // 2. Generate cryptographically secure base64url token (32 chars >= 24 chars)
    const token = randomBytes(24).toString("base64url");
    const wishlistId = randomUUID();

    const candidatesJson = JSON.stringify(candidateIds);

    const insertRes = await tx
      .request()
      .input("wishlistId", sql.UniqueIdentifier, wishlistId)
      .input("userId", sql.VarChar(36), userId)
      .input("relativeId", sql.UniqueIdentifier, cleanRelId)
      .input("shareToken", sql.VarChar(64), token)
      .input("senderDisplayName", sql.NVarChar(120), senderDisplayName)
      .input("recipientDisplayName", sql.NVarChar(120), recipientDisplayName)
      .input("occasionLabel", sql.NVarChar(120), occasionLabel)
      .input("candidatesJson", sql.NVarChar(sql.MAX), candidatesJson)
      .input("expiresInDays", sql.Int, expiresInDays)
      .query(`
        DECLARE @InsertedDates TABLE (expires_at datetime2(3));

        INSERT INTO dbo.RelativeWishlistLinks (
          wishlist_id,
          user_id,
          relative_id,
          share_token,
          sender_display_name,
          recipient_display_name,
          occasion_label,
          candidate_item_ids_json,
          status,
          expires_at,
          created_at,
          updated_at
        )
        OUTPUT INSERTED.expires_at INTO @InsertedDates(expires_at)
        VALUES (
          @wishlistId,
          @userId,
          @relativeId,
          @shareToken,
          @senderDisplayName,
          @recipientDisplayName,
          @occasionLabel,
          @candidatesJson,
          'ACTIVE',
          DATEADD(day, @expiresInDays, SYSUTCDATETIME()),
          SYSUTCDATETIME(),
          SYSUTCDATETIME()
        );

        SELECT expires_at FROM @InsertedDates;
      `);

    const expiresAt = insertRes.recordset[0]?.expires_at
      ? new Date(insertRes.recordset[0].expires_at).toISOString()
      : new Date(Date.now() + expiresInDays * 86400000).toISOString();

    return {
      wishlistId,
      token,
      shareUrl: `/wishlist/${token}`,
      expiresAt,
    };
  });
}

export async function getPublicWishlist(token: string): Promise<PublicWishlistResponse> {
  const cleanToken = token?.trim();
  if (!cleanToken || cleanToken.length < 24 || cleanToken.length > 64) {
    throw new WishlistError("Đường dẫn chọn quà không tồn tại hoặc đã hết hạn", 404);
  }

  const pool = createCrmPool();
  try {
    await pool.connect();
    const req = pool.request();
    req.input("share_token", sql.VarChar(64), cleanToken);

    const res = await req.execute("dbo.GetPublicWishlistByToken");

    const recordsets = (res.recordsets || []) as any[];
    if (!recordsets.length || !recordsets[0] || recordsets[0].length === 0) {
      throw new WishlistError("Đường dẫn chọn quà không tồn tại hoặc đã hết hạn", 404);
    }

    const row = recordsets[0][0];

    const isExpired =
      Boolean(row.is_expired) ||
      row.status === "EXPIRED" ||
      row.status === "REVOKED" ||
      (row.expires_at && new Date(row.expires_at).getTime() <= Date.now());

    if (isExpired) {
      throw new WishlistError(
        "Đường dẫn chọn quà này đã hết hạn hoặc không còn tồn tại",
        410
      );
    }

    let selectedItemIds: string[] = [];
    try {
      if (typeof row.selected_item_ids_json === "string") {
        const parsed = JSON.parse(row.selected_item_ids_json);
        if (Array.isArray(parsed)) {
          selectedItemIds = parsed.map((item: any) =>
            typeof item === "string" ? item : item.value || item.id || ""
          ).filter(Boolean);
        }
      }
    } catch {
      selectedItemIds = [];
    }

    // Recordset 1 has candidate gifts (ZERO price, ZERO affiliate URL)
    const rawItems = recordsets[1] || [];
    const items: PublicWishlistGiftItem[] = rawItems.map((r: any) => ({
      catalogItemId: r.catalog_item_id,
      title: r.title,
      description: r.description ?? null,
      imageUrl: r.image_url ?? null,
    }));

    return {
      wishlistId: row.wishlist_id,
      senderDisplayName: row.sender_display_name,
      recipientDisplayName: row.recipient_display_name,
      occasionLabel: row.occasion_label ?? null,
      status: row.status,
      expiresAt: new Date(row.expires_at).toISOString(),
      selectedItemIds,
      guestNote: row.guest_note ?? null,
      items,
    };
  } finally {
    await pool.close();
  }
}

export async function submitPublicWishlist(
  token: string,
  input: SubmitPublicWishlistInput
): Promise<SubmitPublicWishlistResponse> {
  if (input?.guestConsentAccepted !== true) {
    throw new WishlistError(
      "Vui lòng xác nhận đồng ý để gửi lựa chọn quà tặng và lời nhắn đến người gửi.",
      400
    );
  }

  const cleanToken = token?.trim();
  if (!cleanToken || cleanToken.length < 24 || cleanToken.length > 64) {
    throw new WishlistError("Đường dẫn chọn quà không tồn tại hoặc đã hết hạn", 404);
  }

  const rawSelected = Array.isArray(input.selectedItemIds)
    ? input.selectedItemIds.map((id) => String(id).trim()).filter((id) => UUID_REGEX.test(id))
    : [];
  const selectedIds = Array.from(new Set(rawSelected));

  if (selectedIds.length < 1 || selectedIds.length > 5) {
    throw new WishlistError("Vui lòng chọn từ 1 đến 5 món quà từ danh sách", 400);
  }

  const guestNote = input.guestNote ? input.guestNote.trim().slice(0, 500) : null;

  const pool = createCrmPool();
  try {
    await pool.connect();
    const req = pool.request();
    req.input("share_token", sql.VarChar(64), cleanToken);
    req.input("selected_item_ids_json", sql.NVarChar(sql.MAX), JSON.stringify(selectedIds));
    req.input("guest_note", sql.NVarChar(500), guestNote);
    req.input("guest_consent_accepted", sql.Bit, 1);
    req.input("guest_consent_policy_version", sql.VarChar(32), input.policyVersion?.trim() || "2026-11-v1");

    const res = await req.execute("dbo.SubmitPublicWishlistSelection");
    const resultRow = res.recordset?.[0] || {};

    return {
      status: "SUBMITTED",
      selectedCount: resultRow.selected_count || selectedIds.length,
      respondedAt: resultRow.responded_at
        ? new Date(resultRow.responded_at).toISOString()
        : new Date().toISOString(),
      message: "Cảm ơn bạn! Lựa chọn quà tặng đã được gửi thành công.",
    };
  } catch (err: any) {
    if (err?.number === 51071 || err?.number === 51073) {
      throw new WishlistError("Đường dẫn chọn quà không tồn tại hoặc đã hết hạn", 404);
    }
    if (err?.number === 51074) {
      throw new WishlistError("Đường dẫn chọn quà này đã hết hạn hoặc không còn tồn tại", 410);
    }
    if (err?.number === 50400) {
      throw new WishlistError(err.message || "Vui lòng xác nhận đồng ý để gửi lựa chọn quà tặng và lời nhắn đến người gửi.", 400);
    }
    if (err?.number === 51075 || err?.number === 51072) {
      throw new WishlistError(err.message || "Vui lòng chọn từ 1 đến 5 món quà hợp lệ", 400);
    }
    throw err;
  } finally {
    await pool.close();
  }
}
