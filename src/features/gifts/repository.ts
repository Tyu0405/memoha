import { randomUUID } from "node:crypto";
import type sql from "mssql";
import type { GiftInput, GiftStatus, UserGift } from "./types.ts";

const statuses = new Set<GiftStatus>(["IDEA", "ORDERED", "READY", "GIVEN"]);

function mapGift(row: any): UserGift {
  return {
    giftId: row.gift_id,
    userId: row.user_id,
    relativeId: row.relative_id,
    relativeName: row.full_name,
    catalogItemId: row.catalog_item_id,
    giftNameSnapshot: row.gift_name_snapshot,
    status: row.gift_status,
    targetOccasion: row.target_occasion,
    directProductUrl: row.direct_product_url,
    givenAt: row.given_at,
    reactionNote: row.reaction_note,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

const selectFields = `g.gift_id,g.user_id,g.relative_id,r.full_name,g.catalog_item_id,
  g.gift_name_snapshot,g.gift_status,g.target_occasion,g.direct_product_url,
  CONVERT(varchar(10),g.given_at,23) AS given_at,g.reaction_note,g.created_at,g.updated_at`;

export async function saveGift(tx: sql.Transaction, userId: string, input: GiftInput): Promise<UserGift> {
  const allowed = new Set(["relativeId", "giftName", "catalogItemId", "targetOccasion", "directProductUrl"]);
  if (!input || Object.keys(input).some(key => !allowed.has(key))) throw new Error("Dữ liệu quà tặng không hợp lệ.");
  if (!input.relativeId) throw new Error("Cần chọn người thân nhận quà.");
  const relative = await tx.request().input("userId", userId).input("relativeId", input.relativeId)
    .query("SELECT full_name FROM dbo.Relatives WHERE user_id=@userId AND relative_id=@relativeId");
  if (!relative.recordset.length) throw new Error("Không tìm thấy người thân hoặc không có quyền thao tác.");

  let giftName = input.giftName?.trim() || "";
  if (input.catalogItemId) {
    const item = await tx.request().input("catalogItemId", input.catalogItemId)
      .query("SELECT title FROM dbo.CatalogGifts WHERE catalog_item_id=@catalogItemId AND is_active=1");
    if (!item.recordset.length) throw new Error("Không tìm thấy món quà trong danh mục.");
    giftName = item.recordset[0].title;
  }
  if (!giftName || giftName.length > 255) throw new Error("Tên món quà không hợp lệ.");
  const targetOccasion = input.targetOccasion?.trim() || null;
  if (targetOccasion && targetOccasion.length > 255) throw new Error("Dịp tặng quà tối đa 255 ký tự.");
  const directProductUrl = input.directProductUrl?.trim() || null;
  if (directProductUrl && directProductUrl.length > 2048) throw new Error("Đường dẫn sản phẩm quá dài.");

  const result = await tx.request()
    .input("giftId", randomUUID()).input("userId", userId).input("relativeId", input.relativeId)
    .input("catalogItemId", input.catalogItemId || null).input("giftName", giftName)
    .input("targetOccasion", targetOccasion).input("directProductUrl", directProductUrl)
    .query(`
      INSERT dbo.UserGifts(gift_id,user_id,relative_id,catalog_item_id,gift_name_snapshot,target_occasion,direct_product_url)
      OUTPUT INSERTED.gift_id
      VALUES(@giftId,@userId,@relativeId,@catalogItemId,@giftName,@targetOccasion,@directProductUrl)
    `);
  return (await getGift(tx, userId, result.recordset[0].gift_id))!;
}

export async function transitionGift(
  tx: sql.Transaction,
  userId: string,
  giftId: string,
  status: GiftStatus,
  givenAt?: string,
  reactionNote?: string,
): Promise<UserGift | null> {
  if (!statuses.has(status)) throw new Error("Trạng thái quà không hợp lệ.");
  if (givenAt && !/^\d{4}-\d{2}-\d{2}$/.test(givenAt)) throw new Error("Ngày tặng quà không hợp lệ.");
  if (reactionNote && reactionNote.length > 1000) throw new Error("Ghi chú phản hồi tối đa 1000 ký tự.");
  const updated = await tx.request().input("giftId", giftId).input("userId", userId)
    .input("status", status).input("givenAt", givenAt || null).input("reactionNote", reactionNote?.trim() || null)
    .query(`
      UPDATE dbo.UserGifts SET gift_status=@status,
        given_at=CASE WHEN @status='GIVEN' THEN COALESCE(@givenAt,given_at,CONVERT(date,SYSUTCDATETIME())) ELSE NULL END,
        reaction_note=CASE WHEN @status='GIVEN' THEN @reactionNote ELSE NULL END,
        updated_at=SYSUTCDATETIME()
      WHERE gift_id=@giftId AND user_id=@userId
    `);
  if (!updated.rowsAffected[0]) return null;
  return getGift(tx, userId, giftId);
}

async function getGift(tx: sql.Transaction, userId: string, giftId: string): Promise<UserGift | null> {
  const result = await tx.request().input("userId", userId).input("giftId", giftId)
    .query(`SELECT ${selectFields} FROM dbo.UserGifts g JOIN dbo.Relatives r ON r.relative_id=g.relative_id AND r.user_id=g.user_id WHERE g.user_id=@userId AND g.gift_id=@giftId`);
  return result.recordset[0] ? mapGift(result.recordset[0]) : null;
}

export async function listGifts(tx: sql.Transaction, userId: string): Promise<UserGift[]> {
  const result = await tx.request().input("userId", userId)
    .query(`SELECT ${selectFields} FROM dbo.UserGifts g JOIN dbo.Relatives r ON r.relative_id=g.relative_id AND r.user_id=g.user_id WHERE g.user_id=@userId ORDER BY g.created_at DESC,g.gift_id DESC`);
  return result.recordset.map(mapGift);
}
