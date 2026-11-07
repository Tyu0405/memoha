import sql from "mssql";
import type { GiftInput, GiftStatus, UserGift } from "./types.ts";
import { isSuggestedGift } from "./suggestion-source.ts";

const validStatuses = new Set<GiftStatus>(["IDEA", "ORDERED", "READY", "GIVEN"]);
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

function validateUrl(value: string | null) {
  if (!value) return;
  if (value.length > 2048) throw Object.assign(new Error("Đường dẫn sản phẩm tối đa 2048 ký tự."), { statusCode: 400 });
  try {
    if (!/^\/go\/[0-9a-f-]{36}$/i.test(value)) {
      const url = new URL(value);
      if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) throw new Error();
    }
  } catch {
    throw Object.assign(new Error("Đường dẫn sản phẩm phải bắt đầu bằng http:// hoặc https:// và không chứa thông tin đăng nhập."), { statusCode: 400 });
  }
}

function mapGift(row: any): UserGift {
  const isCustom = true;
  const imageUrl = row.image_url || row.catalog_image_url || null;
  const catalogSource = row.catalog_source?.trim() || row.catalog_provider?.trim() || row.catalog_platform?.trim() || null;

  let notes = row.notes ?? null;
  if (catalogSource) {
    if (!notes) {
      notes = JSON.stringify({ source: catalogSource });
    } else if (notes.startsWith("{") && notes.endsWith("}")) {
      try {
        const parsed = JSON.parse(notes);
        if (!parsed.source || parsed.source === "Tiệm quà" || (typeof parsed.source === "string" && parsed.source.includes(" · "))) {
          parsed.source = catalogSource;
          notes = JSON.stringify(parsed);
        }
      } catch {
        // keep as is
      }
    }
  } else if (notes && notes.startsWith("{") && notes.endsWith("}")) {
    try {
      const parsed = JSON.parse(notes);
      if (typeof parsed.source === "string" && parsed.source.includes(" · ")) {
        const parts = parsed.source.split(" · ");
        parsed.source = parts[1]?.trim() || parts[0]?.trim();
        notes = JSON.stringify(parsed);
      }
    } catch {
      // keep as is
    }
  }

  return {
    giftId: row.delivery_id, itemId: row.gift_id, userId: row.user_id, relativeId: row.relative_id,
    eventId: row.event_id ?? null, relativeName: row.recipient_name_snapshot,
    catalogItemId: row.catalog_item_id ?? null, isCustom, giftNameSnapshot: row.gift_name_snapshot,
    status: row.status === "PREPARING" ? "READY" : row.status === "GIFTED" ? "GIVEN" : row.status,
    targetOccasion: row.target_occasion ?? null, directProductUrl: row.direct_product_url ?? null, imageUrl,
    notes, reaction: row.reaction ?? null, archivedAt: row.archived_at ?? null,
    givenAt: row.given_at ?? null, reactionNote: row.reaction_note ?? null,
    createdAt: new Date(row.created_at), updatedAt: new Date(row.updated_at),
  };
}

const fields = `i.gift_id,d.delivery_id,d.user_id,d.relative_id,e.event_id,d.recipient_name_snapshot,
  i.catalog_item_id,i.gift_name_snapshot,d.status,i.target_occasion,i.direct_product_url,i.notes,i.image_url,
  CONVERT(varchar(10),d.given_at,23) given_at,d.reaction,d.reaction_note,d.archived_at,d.created_at,d.updated_at,
  COALESCE(NULLIF(LTRIM(RTRIM(cg.provider)), N''), NULLIF(LTRIM(RTRIM(cg.platform)), N'')) AS catalog_source,
  cg.platform AS catalog_platform, cg.provider AS catalog_provider, cg.image_url AS catalog_image_url`;

export async function saveGift(tx: sql.Transaction, userId: string, input: GiftInput): Promise<UserGift> {
  const allowed = new Set(["relativeId", "giftName", "catalogItemId", "targetOccasion", "directProductUrl", "eventId", "notes"]);
  if (!input || typeof input !== "object" || Array.isArray(input) || Object.keys(input).some(k => !allowed.has(k)) || typeof input.relativeId !== "string" || !uuid.test(input.relativeId) || (input.catalogItemId && !uuid.test(input.catalogItemId)) || [input.giftName, input.directProductUrl, input.targetOccasion, input.notes].some(value => value != null && typeof value !== "string")) throw Object.assign(new Error("Dữ liệu quà tặng không hợp lệ."), { statusCode: 400 });
  const name = input.giftName?.trim() || "";
  const url = input.directProductUrl?.trim() || null;
  validateUrl(url);
  if ((!name && !url && !input.catalogItemId) || name.length > 255 || (input.targetOccasion?.length ?? 0) > 255 || (input.notes?.length ?? 0) > 1000) throw Object.assign(new Error("Tên quà tối đa 255 ký tự, ghi chú tối đa 1000 ký tự; cần tên hoặc URL."), { statusCode: 400 });
  const relative = await tx.request().input("u", userId).input("r", input.relativeId).query("SELECT full_name FROM dbo.Relatives WITH (UPDLOCK,HOLDLOCK) WHERE user_id=@u AND relative_id=@r AND is_hidden=0");
  if (!relative.recordset[0]) throw Object.assign(new Error("Không tìm thấy người nhận."), { statusCode: 404 });
  let giftName = name;
  if (input.catalogItemId) {
    const catalog = await tx.request().input("c", input.catalogItemId).query("SELECT title FROM dbo.CatalogGifts WHERE catalog_item_id=@c AND is_active=1");
    if (!catalog.recordset[0]) throw Object.assign(new Error("Không tìm thấy quà trong danh mục."), { statusCode: 404 });
    giftName = catalog.recordset[0].title;
  }
  if (!giftName) giftName = url!;
  const eventId = input.eventId || null;
  if (eventId && !uuid.test(eventId)) throw Object.assign(new Error("eventId không hợp lệ."), { statusCode: 400 });
  if (eventId) {
    const participant = await tx.request().input("u", userId).input("r", input.relativeId).input("e", eventId).query("SELECT 1 FROM dbo.EventParticipants WHERE user_id=@u AND relative_id=@r AND event_id=@e");
    if (!participant.recordset.length) throw Object.assign(new Error("Người nhận không tham gia sự kiện này."), { statusCode: 400 });
  }
  const item = await tx.request().input("u", userId).input("n", giftName).input("c", input.catalogItemId || null).input("url", url).input("o", input.targetOccasion?.trim() || null).input("notes", input.notes?.trim() || null).query(`DECLARE @created TABLE (gift_id uniqueidentifier); INSERT dbo.GiftItems(user_id,catalog_item_id,gift_name_snapshot,direct_product_url,target_occasion,notes) OUTPUT INSERTED.gift_id INTO @created(gift_id) VALUES(@u,@c,@n,@url,@o,@notes); SELECT gift_id FROM @created`);
  const giftId = item.recordset[0].gift_id;
  const delivery = await tx.request().input("u", userId).input("g", giftId).input("r", input.relativeId).input("name", relative.recordset[0].full_name).query(`INSERT dbo.GiftDeliveries(user_id,gift_id,relative_id,recipient_name_snapshot) OUTPUT INSERTED.delivery_id VALUES(@u,@g,@r,@name)`);
  if (eventId) await tx.request().input("u", userId).input("d", delivery.recordset[0].delivery_id).input("r", input.relativeId).input("e", eventId).query("INSERT dbo.GiftDeliveryEvents(user_id,delivery_id,relative_id,event_id) VALUES(@u,@d,@r,@e)");
  const saved = await tx.request().input("u", userId).input("d", delivery.recordset[0].delivery_id).query(`SELECT ${fields} FROM dbo.GiftDeliveries d JOIN dbo.GiftItems i ON i.user_id=d.user_id AND i.gift_id=d.gift_id LEFT JOIN dbo.GiftDeliveryEvents e ON e.user_id=d.user_id AND e.delivery_id=d.delivery_id LEFT JOIN dbo.CatalogGifts cg ON cg.catalog_item_id = i.catalog_item_id WHERE d.user_id=@u AND d.delivery_id=@d`);
  return mapGift(saved.recordset[0]);
}

export async function transitionGift(tx: sql.Transaction, userId: string, giftId: string, status: GiftStatus | undefined, givenAt?: string, reactionNote?: string, eventId?: string | null, reaction?: string): Promise<UserGift | null> {
  if (!uuid.test(giftId)) throw Object.assign(new Error("Mã quà không hợp lệ."), { statusCode: 400 });
  if (status && !validStatuses.has(status)) throw Object.assign(new Error("Trạng thái quà không hợp lệ."), { statusCode: 400 });
  const target = status === "READY" ? "PREPARING" : status === "GIVEN" ? "GIFTED" : status;
  if (target === "GIFTED" && !["LOVED", "NEUTRAL", "UNUSED"].includes(reaction || "")) throw Object.assign(new Error("Cần chọn phản ứng của người nhận."), { statusCode: 400 });
  if ((target === "GIFTED" && !givenAt) || (givenAt && (!/^\d{4}-\d{2}-\d{2}$/.test(givenAt) || Number.isNaN(Date.parse(givenAt))))) throw Object.assign(new Error("Ngày tặng không hợp lệ."), { statusCode: 400 });
  if (reactionNote && reactionNote.length > 1000) throw Object.assign(new Error("Ghi chú phản hồi tối đa 1000 ký tự."), { statusCode: 400 });
  const current = await tx.request().input("u", userId).input("g", giftId).query("SELECT status FROM dbo.GiftDeliveries WITH (UPDLOCK,HOLDLOCK) WHERE user_id=@u AND delivery_id=@g AND is_archived=0");
  if (!current.recordset.length) return null;
  const previous = current.recordset[0].status;
  if (target && (previous === "GIFTED" || previous === "CANCELLED")) throw Object.assign(new Error("Không thể chuyển trạng thái quà theo thứ tự này."), { statusCode: 409 });
  const updated = await tx.request().input("u", userId).input("g", giftId).input("s", target || null).input("date", givenAt || null).input("note", reactionNote?.trim() || null).input("reaction", reaction || null).query(`UPDATE d SET status=COALESCE(@s,status), given_at=CASE WHEN @s='GIFTED' THEN COALESCE(@date,CONVERT(date,SYSUTCDATETIME())) WHEN @s IS NOT NULL THEN NULL ELSE given_at END, reaction=CASE WHEN @s='GIFTED' THEN @reaction WHEN @s IS NOT NULL THEN NULL ELSE reaction END, reaction_note=CASE WHEN @s='GIFTED' THEN @note WHEN @s IS NOT NULL THEN NULL ELSE reaction_note END, updated_at=SYSUTCDATETIME() FROM dbo.GiftDeliveries d WHERE d.user_id=@u AND d.delivery_id=@g AND d.is_archived=0`);
  if (!updated.rowsAffected[0]) return null;
  if (eventId === null) {
    const links = await tx.request().input("u", userId).input("g", giftId).query("SELECT event_id FROM dbo.GiftDeliveryEvents WHERE user_id=@u AND delivery_id=@g");
    if (links.recordset.length > 1) throw Object.assign(new Error("Cần chỉ rõ sự kiện muốn gỡ liên kết."), { statusCode: 409 });
    if (links.recordset.length) await tx.request().input("u", userId).input("g", giftId).input("e", links.recordset[0].event_id).query("DELETE dbo.GiftFollowups WHERE user_id=@u AND delivery_id=@g AND event_id=@e; DELETE dbo.GiftDeliveryEvents WHERE user_id=@u AND delivery_id=@g AND event_id=@e");
  } else if (eventId) {
    const active = await tx.request().input("u", userId).input("g", giftId).query("SELECT 1 FROM dbo.GiftDeliveries d JOIN dbo.Relatives r ON r.user_id=d.user_id AND r.relative_id=d.relative_id AND r.is_hidden=0 WHERE d.user_id=@u AND d.delivery_id=@g");
    if (!active.recordset.length) throw Object.assign(new Error("Người nhận đã được ẩn."), { statusCode: 409 });
    const participant = await tx.request().input("u", userId).input("g", giftId).input("e", eventId).query("SELECT d.relative_id FROM dbo.GiftDeliveries d JOIN dbo.EventParticipants p ON p.user_id=d.user_id AND p.relative_id=d.relative_id AND p.event_id=@e WHERE d.user_id=@u AND d.delivery_id=@g");
    if (!participant.recordset.length) throw Object.assign(new Error("Người nhận không tham gia sự kiện này."), { statusCode: 409 });
    await tx.request().input("u", userId).input("g", giftId).input("e", eventId).input("r", participant.recordset[0].relative_id).query("IF NOT EXISTS (SELECT 1 FROM dbo.GiftDeliveryEvents WHERE user_id=@u AND delivery_id=@g AND event_id=@e) INSERT dbo.GiftDeliveryEvents(user_id,delivery_id,event_id,relative_id) VALUES(@u,@g,@e,@r)");
  }
  return getGift(tx, userId, giftId);
}

async function getGift(tx: sql.Transaction, userId: string, giftId: string): Promise<UserGift | null> {
  const result = await tx.request().input("u", userId).input("g", giftId).query(`SELECT TOP 1 ${fields} FROM dbo.GiftDeliveries d JOIN dbo.GiftItems i ON i.user_id=d.user_id AND i.gift_id=d.gift_id LEFT JOIN dbo.GiftDeliveryEvents e ON e.user_id=d.user_id AND e.delivery_id=d.delivery_id LEFT JOIN dbo.CatalogGifts cg ON cg.catalog_item_id = i.catalog_item_id WHERE d.user_id=@u AND d.delivery_id=@g AND d.is_archived=0 AND i.is_archived=0`);
  return result.recordset[0] ? mapGift(result.recordset[0]) : null;
}

export async function listGifts(tx: sql.Transaction, userId: string, eventId?: string | null, includeArchived = false): Promise<UserGift[]> {
  const result = await tx.request().input("u", userId).input("e", eventId || null).input("archived", includeArchived ? 1 : 0).query(`SELECT ${fields} FROM dbo.GiftDeliveries d JOIN dbo.GiftItems i ON i.user_id=d.user_id AND i.gift_id=d.gift_id LEFT JOIN dbo.CatalogGifts cg ON cg.catalog_item_id = i.catalog_item_id OUTER APPLY (SELECT TOP 1 event_id FROM dbo.GiftDeliveryEvents l WHERE l.user_id=d.user_id AND l.delivery_id=d.delivery_id AND (@e IS NULL OR l.event_id=@e) ORDER BY l.created_at DESC) e WHERE d.user_id=@u AND (@archived=1 OR (d.is_archived=0 AND i.is_archived=0)) AND d.status<>'CANCELLED' AND (@e IS NULL OR e.event_id=@e) ORDER BY d.created_at DESC,d.delivery_id DESC`);
  const links = (await tx.request().input("u", userId).query("SELECT delivery_id,event_id FROM dbo.GiftDeliveryEvents WHERE user_id=@u")).recordset;
  const byDelivery = new Map<string, string[]>();
  for (const link of links) {
    const key = String(link.delivery_id).toLowerCase();
    byDelivery.set(key, [...(byDelivery.get(key) || []), link.event_id]);
  }
  return result.recordset.map(row => ({ ...mapGift(row), eventIds: byDelivery.get(String(row.delivery_id).toLowerCase()) || [] }));
}

export async function listEventGifts(tx: sql.Transaction, userId: string): Promise<UserGift[]> {
  const result = await tx.request().input("u", userId).query(`SELECT ${fields} FROM dbo.GiftDeliveryEvents e JOIN dbo.GiftDeliveries d ON d.user_id=e.user_id AND d.delivery_id=e.delivery_id JOIN dbo.GiftItems i ON i.user_id=d.user_id AND i.gift_id=d.gift_id LEFT JOIN dbo.CatalogGifts cg ON cg.catalog_item_id = i.catalog_item_id WHERE e.user_id=@u AND d.is_archived=0 AND i.is_archived=0 AND d.status<>'CANCELLED' ORDER BY d.created_at DESC`);
  return result.recordset.map(mapGift);
}

