import type sql from "mssql";
import { isSuggestedGift } from "./suggestion-source.ts";

export const giftUuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const fail = (message: string, statusCode = 400) => Object.assign(new Error(message), { statusCode });

export const normalizeVi = (value: string) => value.toLocaleLowerCase("vi").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
const VI_STOPWORDS = new Set(["va", "cho", "cua", "la", "cac", "nhung", "mot", "cai", "chiec", "bo"]);
export const wordsVi = (value: string) => new Set((normalizeVi(value).match(/[\p{L}\p{N}]{2,}/gu) || []).filter(w => !VI_STOPWORDS.has(w)));

export function inferGiftCategory(title: string): string | null {
  if (!title) return null;
  const norm = normalizeVi(title);
  if (/\b(khan|khan len|khan quang|khan choang)\b/.test(norm)) return "Khăn";
  if (/\b(ca phe|cafe|coffee|robusta|arabica)\b/.test(norm)) return "Cà phê";
  if (/\b(tra|tra xanh|tra sen|che)\b/.test(norm)) return "Trà";
  if (/\b(hoa|bo hoa|lang hoa|hoa tuoi|hoa cuoi)\b/.test(norm)) return "Hoa";
  if (/\b(sach|truyen|tieu thuyet)\b/.test(norm)) return "Sách";
  if (/\b(ao|quan|vay|dam|that lung|giay|dep|vi|tui xach)\b/.test(norm)) return "Thời trang";
  if (/\b(banh|keo|socola|chocolate)\b/.test(norm)) return "Bánh kẹo";
  if (/\b(nuoc hoa|perfume|my pham|son|kem)\b/.test(norm)) return "Mỹ phẩm";
  if (/\b(dong ho|vong|nhan|day chuyen|trang suc)\b/.test(norm)) return "Trang sức";
  if (/\b(ruou|vang|whisky|bia)\b/.test(norm)) return "Đồ uống";
  if (/\b(yen|yen sao|sam|nhan sam|vitamin|suc khoe)\b/.test(norm)) return "Sức khỏe";
  if (/\b(tai nghe|dien thoai|loa|may anh|cong nghe)\b/.test(norm)) return "Công nghệ";
  return null;
}


export type GiftItemInput = {
  giftName?: string; directProductUrl?: string | null; catalogItemId?: string | null;
  targetOccasion?: string | null; notes?: string | null; imageUrl?: string | null; relativeIds: string[]; eventIds?: string[]; suggested?: boolean;
};

export function validateGiftItem(input: GiftItemInput) {
  if (!input || typeof input !== "object" || Array.isArray(input) || Object.keys(input).some(key => !["giftName", "directProductUrl", "catalogItemId", "targetOccasion", "notes", "imageUrl", "relativeIds", "eventIds", "suggested"].includes(key)) || (input.suggested !== undefined && typeof input.suggested !== "boolean")) throw fail("Dữ liệu quà không hợp lệ.");
  if (!Array.isArray(input.relativeIds) || !input.relativeIds.length) throw fail("Phải chọn ít nhất 1 người nhận.");
  if (input.relativeIds.length > 20 || input.relativeIds.some(id => typeof id !== "string" || !giftUuid.test(id)) || new Set(input.relativeIds.map(id => id.toLowerCase())).size !== input.relativeIds.length) throw fail("Chọn từ 1 đến 20 người nhận khác nhau.");
  if (input.eventIds !== undefined && (!Array.isArray(input.eventIds) || input.eventIds.length > 20 || input.eventIds.some(id => typeof id !== "string" || !giftUuid.test(id)) || new Set(input.eventIds.map(id => id.toLowerCase())).size !== input.eventIds.length)) throw fail("Sự kiện không hợp lệ.");
  for (const key of ["giftName", "directProductUrl", "targetOccasion", "notes", "catalogItemId", "imageUrl"] as const) if (input[key] != null && typeof input[key] !== "string") throw fail(`${key} không hợp lệ.`);
  const name = input.giftName?.trim() || "";
  const url = input.directProductUrl?.trim() || "";
  if (!name && !url && !input.catalogItemId) throw fail("Tên món quà không được để trống (hoặc cần cung cấp link sản phẩm).");
  if (name.length > 255) throw fail("Tên món quà tối đa 255 ký tự.");
  if (url.length > 2048) throw fail("Đường dẫn sản phẩm không được vượt quá 2048 ký tự.");
  if ((input.notes?.length || 0) > 1000) throw fail("Ghi chú tối đa 1000 ký tự.");
  if ((input.targetOccasion?.length || 0) > 255) throw fail("Dịp tối đa 255 ký tự.");
  if ((input.imageUrl?.length || 0) > 2048) throw fail("Đường dẫn ảnh không được vượt quá 2048 ký tự.");
  if (input.imageUrl) {
    try {
      if (!/^\/api\/uploads\/(?:catalog\/)?[0-9a-f-]{36}\.(png|jpg|webp|gif)$/i.test(input.imageUrl)) {
        const parsed = new URL(input.imageUrl);
        if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error();
      }
    }
    catch { throw fail("Đường dẫn ảnh phải là liên kết hợp lệ (http/https hoặc ảnh nội bộ) và không chứa thông tin đăng nhập."); }
  }
  if (input.catalogItemId && !giftUuid.test(input.catalogItemId)) throw fail("Mã quà danh mục không hợp lệ.");
  if (url) {
    try {
      if (!/^\/go\/[0-9a-f-]{36}$/i.test(url)) {
        const parsed = new URL(url);
        if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error();
      }
    } catch {
      throw fail("Đường dẫn sản phẩm không hợp lệ. Vui lòng nhập link web bắt đầu bằng http:// hoặc https://.");
    }
  }
  return { name, url };
}

export async function listGiftItems(tx: sql.Transaction, userId: string, relativeId?: string, includeArchived = false, giftId?: string, status?: string) {
  if (relativeId && !giftUuid.test(relativeId)) throw fail("Người nhận không hợp lệ.");
  if (status && !["IDEA", "PREPARING", "ORDERED", "GIFTED", "CANCELLED"].includes(status)) throw fail("Trạng thái không hợp lệ.");
  const items = (await tx.request().input("u", userId).input("r", relativeId || null).input("archived", includeArchived ? 1 : 0).input("g", giftId || null).input("status", status || null).query(`
    SELECT TOP (100) i.gift_id,i.catalog_item_id,i.gift_name_snapshot,i.direct_product_url,i.target_occasion,i.notes,i.image_url,i.category_snapshot,i.archived_at,i.created_at,i.updated_at
    FROM dbo.GiftItems i WHERE i.user_id=@u AND (@g IS NULL OR i.gift_id=@g) AND (@archived=1 OR i.is_archived=0)
      AND (@r IS NULL OR EXISTS (SELECT 1 FROM dbo.GiftDeliveries d WHERE d.user_id=i.user_id AND d.gift_id=i.gift_id AND d.relative_id=@r AND (@archived=1 OR d.is_archived=0)))
      AND (@status IS NULL OR EXISTS (SELECT 1 FROM dbo.GiftDeliveries d WHERE d.user_id=i.user_id AND d.gift_id=i.gift_id AND d.status=@status AND (@r IS NULL OR d.relative_id=@r) AND (@archived=1 OR d.is_archived=0)))
    ORDER BY i.updated_at DESC,i.gift_id DESC`)).recordset;
  if (!items.length) return [];
  const deliveries = (await tx.request().input("u", userId).input("archived", includeArchived ? 1 : 0).query(`
    SELECT d.delivery_id,d.gift_id,d.relative_id,d.recipient_name_snapshot,d.status,CONVERT(varchar(10),d.given_at,23) given_at,d.reaction,d.reaction_note,d.archived_at,
      l.event_id FROM dbo.GiftDeliveries d LEFT JOIN dbo.GiftDeliveryEvents l ON l.user_id=d.user_id AND l.delivery_id=d.delivery_id
    WHERE d.user_id=@u AND (@archived=1 OR d.is_archived=0) ORDER BY d.created_at ASC, d.delivery_id ASC`)).recordset;
  const byItem = new Map<string, any>();
  for (const item of items) byItem.set(String(item.gift_id).toLowerCase(), {
    giftId: item.gift_id, catalogItemId: item.catalog_item_id, giftNameSnapshot: item.gift_name_snapshot,
    directProductUrl: item.direct_product_url, targetOccasion: item.target_occasion, notes: item.notes, imageUrl: item.image_url,
    categorySnapshot: item.category_snapshot, archivedAt: item.archived_at, createdAt: item.created_at,
    updatedAt: item.updated_at, deliveries: [],
  });
  const byDelivery = new Map<string, any>();
  for (const row of deliveries) {
    const item = byItem.get(String(row.gift_id).toLowerCase());
    if (!item) continue;
    const key = String(row.delivery_id).toLowerCase();
    let delivery = byDelivery.get(key);
    if (!delivery) {
      delivery = { deliveryId: row.delivery_id, relativeId: row.relative_id, recipientName: row.recipient_name_snapshot,
        status: row.status, givenAt: row.given_at, reaction: row.reaction, reactionNote: row.reaction_note,
        archivedAt: row.archived_at, events: [] as Array<{ eventId: string }> };
      byDelivery.set(key, delivery); item.deliveries.push(delivery);
    }
    if (row.event_id) delivery.events.push({ eventId: row.event_id });
  }
  return [...byItem.values()];
}

export async function createGiftItem(tx: sql.Transaction, userId: string, input: GiftItemInput) {
  const { name, url } = validateGiftItem(input);
  const recipients = [];
  for (const relativeId of input.relativeIds) {
    const row = (await tx.request().input("u", userId).input("r", relativeId).query("SELECT full_name FROM dbo.Relatives WITH (UPDLOCK,HOLDLOCK) WHERE user_id=@u AND relative_id=@r AND is_hidden=0")).recordset[0];
    if (!row) throw fail("Không tìm thấy người nhận đang hiển thị.", 404);
    recipients.push({ relativeId, name: row.full_name });
  }
  for (const eventId of input.eventIds || []) for (const recipient of recipients) {
    const row = (await tx.request().input("u", userId).input("e", eventId).input("r", recipient.relativeId).query("SELECT 1 FROM dbo.EventParticipants WHERE user_id=@u AND event_id=@e AND relative_id=@r")).recordset[0];
    if (!row) {
      await tx.request().input("u", userId).input("e", eventId).input("r", recipient.relativeId).query("IF NOT EXISTS (SELECT 1 FROM dbo.EventParticipants WHERE user_id=@u AND event_id=@e AND relative_id=@r) INSERT INTO dbo.EventParticipants(user_id, event_id, relative_id, is_special) VALUES (@u, @e, @r, 0)");
    }
  }
  let title = name;
  if (input.catalogItemId) {
    const catalog = (await tx.request().input("c", input.catalogItemId).query("SELECT title FROM dbo.CatalogGifts WHERE catalog_item_id=@c AND is_active=1")).recordset[0];
    if (!catalog) throw fail("Không tìm thấy quà trong danh mục.", 404);
    title ||= catalog.title;
  }
  title ||= url;
  let category = input.catalogItemId ? (await tx.request().input("c", input.catalogItemId).query("SELECT TOP 1 tag_text FROM dbo.CatalogGiftTags WHERE catalog_item_id=@c AND tag_type='LIKE' ORDER BY normalized_tag")).recordset[0]?.tag_text || null : null;
  if (!category && title) category = inferGiftCategory(title);
  const item = (await tx.request().input("u", userId).input("n", title).input("c", input.catalogItemId || null).input("url", url || null).input("o", input.targetOccasion?.trim() || null).input("notes", input.suggested ? JSON.stringify({ suggested: true }) : input.notes?.trim() || null).input("img", input.imageUrl?.trim() || null).input("category", category).query("DECLARE @created TABLE (gift_id uniqueidentifier); INSERT dbo.GiftItems(user_id,gift_name_snapshot,catalog_item_id,direct_product_url,target_occasion,notes,image_url,category_snapshot) OUTPUT INSERTED.gift_id INTO @created(gift_id) VALUES(@u,@n,@c,@url,@o,@notes,@img,@category); SELECT gift_id FROM @created")).recordset[0];
  for (const recipient of recipients) {
    const delivery = (await tx.request().input("u", userId).input("g", item.gift_id).input("r", recipient.relativeId).input("n", recipient.name).query("INSERT dbo.GiftDeliveries(user_id,gift_id,relative_id,recipient_name_snapshot) OUTPUT INSERTED.delivery_id VALUES(@u,@g,@r,@n)")).recordset[0];
    for (const eventId of input.eventIds || []) await tx.request().input("u", userId).input("d", delivery.delivery_id).input("r", recipient.relativeId).input("e", eventId).query("INSERT dbo.GiftDeliveryEvents(user_id,delivery_id,relative_id,event_id) VALUES(@u,@d,@r,@e)");
  }
  return (await listGiftItems(tx, userId, undefined, true, item.gift_id))[0];
}

export async function removeGiftItem(tx: sql.Transaction, userId: string, giftId: string) {
  if (!giftUuid.test(giftId)) throw fail("Mã quà không hợp lệ.");
  const item = (await tx.request().input("u", userId).input("g", giftId).query("SELECT gift_id FROM dbo.GiftItems WITH (UPDLOCK,HOLDLOCK) WHERE user_id=@u AND gift_id=@g")).recordset[0];
  if (!item) throw fail("Không tìm thấy quà.", 404);
  const deliveries = (await tx.request().input("u", userId).input("g", giftId).query("SELECT status FROM dbo.GiftDeliveries WITH (UPDLOCK,HOLDLOCK) WHERE user_id=@u AND gift_id=@g")).recordset;
  if (deliveries.some(d => d.status === "GIFTED")) {
    await tx.request().input("u", userId).input("g", giftId).query("UPDATE dbo.GiftItems SET is_archived=1,archived_at=COALESCE(archived_at,SYSUTCDATETIME()) WHERE user_id=@u AND gift_id=@g; UPDATE dbo.GiftDeliveries SET is_archived=1,archived_at=COALESCE(archived_at,SYSUTCDATETIME()) WHERE user_id=@u AND gift_id=@g");
    return "ARCHIVED";
  }
  await tx.request().input("u", userId).input("g", giftId).query("DELETE f FROM dbo.GiftFollowups f JOIN dbo.GiftDeliveries d ON d.user_id=f.user_id AND d.delivery_id=f.delivery_id WHERE d.user_id=@u AND d.gift_id=@g; DELETE l FROM dbo.GiftDeliveryEvents l JOIN dbo.GiftDeliveries d ON d.user_id=l.user_id AND d.delivery_id=l.delivery_id WHERE d.user_id=@u AND d.gift_id=@g; DELETE dbo.GiftDeliveries WHERE user_id=@u AND gift_id=@g; DELETE dbo.GiftItems WHERE user_id=@u AND gift_id=@g");
  return "DELETED";
}

export async function setGiftEventLink(tx: sql.Transaction, userId: string, deliveryId: string, eventId: string, linked: boolean) {
  if (!giftUuid.test(deliveryId) || !giftUuid.test(eventId)) throw fail("Mã quà hoặc sự kiện không hợp lệ.");
  const row = (await tx.request().input("u", userId).input("d", deliveryId).query("SELECT relative_id,status FROM dbo.GiftDeliveries WHERE user_id=@u AND delivery_id=@d AND is_archived=0")).recordset[0];
  if (!row) throw fail("Không tìm thấy lần tặng.", 404);
  if (linked) {
    const active = (await tx.request().input("u", userId).input("r", row.relative_id).query("SELECT 1 FROM dbo.Relatives WITH (UPDLOCK,HOLDLOCK) WHERE user_id=@u AND relative_id=@r AND is_hidden=0")).recordset[0];
    if (!active) throw fail("Người nhận đã được ẩn.", 409);
    const participant = (await tx.request().input("u", userId).input("e", eventId).input("r", row.relative_id).query("SELECT 1 FROM dbo.EventParticipants WHERE user_id=@u AND event_id=@e AND relative_id=@r")).recordset[0];
    if (!participant) throw fail("Người nhận không tham gia sự kiện.", 409);
    await tx.request().input("u", userId).input("d", deliveryId).input("e", eventId).input("r", row.relative_id).query("IF NOT EXISTS(SELECT 1 FROM dbo.GiftDeliveryEvents WITH (UPDLOCK,HOLDLOCK) WHERE user_id=@u AND delivery_id=@d AND event_id=@e) INSERT dbo.GiftDeliveryEvents(user_id,delivery_id,event_id,relative_id) VALUES(@u,@d,@e,@r)");
  } else {
    await tx.request().input("u", userId).input("d", deliveryId).input("e", eventId).query("DELETE dbo.GiftFollowups WHERE user_id=@u AND delivery_id=@d AND event_id=@e; DELETE dbo.GiftDeliveryEvents WHERE user_id=@u AND delivery_id=@d AND event_id=@e");
  }
}

export async function updateDelivery(tx: sql.Transaction, userId: string, deliveryId: string, input: { status?: string; givenAt?: string; reaction?: string; reactionNote?: string }) {
  if (!giftUuid.test(deliveryId) || !input || typeof input !== "object" || Array.isArray(input) || Object.keys(input).some(key => !["status", "givenAt", "reaction", "reactionNote"].includes(key))) throw fail("Dữ liệu lần tặng không hợp lệ.");
  const status = input.status;
  if (!status || !["IDEA", "PREPARING", "ORDERED", "GIFTED", "CANCELLED"].includes(status) || (input.reactionNote?.length || 0) > 1000) throw fail("Trạng thái hoặc ghi chú không hợp lệ.");
  if (status === "GIFTED") {
    const date = input.givenAt || "";
    const parsed = new Date(`${date}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date || !["LOVED", "NEUTRAL", "UNUSED"].includes(input.reaction || "")) throw fail("Cần ngày tặng hợp lệ và một phản ứng.");
  } else if (input.givenAt || input.reaction || input.reactionNote) throw fail("Chỉ ghi nhận phản ứng khi đã tặng.");
  const previous = (await tx.request().input("u", userId).input("d", deliveryId).query("SELECT status FROM dbo.GiftDeliveries WITH (UPDLOCK,HOLDLOCK) WHERE user_id=@u AND delivery_id=@d AND is_archived=0")).recordset[0];
  if (!previous) throw fail("Không tìm thấy lần tặng.", 404);
  if (["GIFTED", "CANCELLED"].includes(previous.status) || (status === "IDEA" && previous.status !== "IDEA")) throw fail("Không thể đổi trạng thái này.", 409);
  await tx.request().input("u", userId).input("d", deliveryId).input("s", status).input("date", input.givenAt || null).input("r", input.reaction || null).input("note", input.reactionNote?.trim() || null).query("UPDATE dbo.GiftDeliveries SET status=@s,given_at=@date,reaction=@r,reaction_note=@note,updated_at=SYSUTCDATETIME() WHERE user_id=@u AND delivery_id=@d; IF @s='GIFTED' UPDATE dbo.GiftFollowups SET resolved_at=SYSUTCDATETIME(),updated_at=SYSUTCDATETIME() WHERE user_id=@u AND delivery_id=@d AND resolved_at IS NULL");
  return { status };
}

export async function removeDelivery(tx: sql.Transaction, userId: string, deliveryId: string) {
  if (!giftUuid.test(deliveryId)) throw fail("Mã lần tặng không hợp lệ.");
  const row = (await tx.request().input("u", userId).input("d", deliveryId).query("SELECT status FROM dbo.GiftDeliveries WITH (UPDLOCK,HOLDLOCK) WHERE user_id=@u AND delivery_id=@d")).recordset[0];
  if (!row) throw fail("Không tìm thấy lần tặng.", 404);
  if (row.status === "GIFTED") {
    await tx.request().input("u", userId).input("d", deliveryId).query("UPDATE dbo.GiftDeliveries SET is_archived=1,archived_at=COALESCE(archived_at,SYSUTCDATETIME()) WHERE user_id=@u AND delivery_id=@d");
    return "ARCHIVED";
  }
  await tx.request().input("u", userId).input("d", deliveryId).query("DELETE dbo.GiftFollowups WHERE user_id=@u AND delivery_id=@d; DELETE dbo.GiftDeliveryEvents WHERE user_id=@u AND delivery_id=@d; DELETE dbo.GiftDeliveries WHERE user_id=@u AND delivery_id=@d");
  return "DELETED";
}

export async function findDuplicateGifts(tx: sql.Transaction, userId: string, relativeId: string, title: string, category?: string) {
  if (!giftUuid.test(relativeId) || title.length > 255 || (category?.length || 0) > 128) throw fail("Dữ liệu tìm quà không hợp lệ.");
  const rows = (await tx.request().input("u", userId).input("r", relativeId).query(`SELECT TOP (100) i.gift_name_snapshot,i.target_occasion,i.category_snapshot,d.given_at
    FROM dbo.GiftDeliveries d JOIN dbo.GiftItems i ON i.user_id=d.user_id AND i.gift_id=d.gift_id
    WHERE d.user_id=@u AND d.relative_id=@r AND d.status='GIFTED' ORDER BY d.given_at DESC,d.delivery_id DESC`)).recordset;
  const normTitle = normalizeVi(title);
  const requested = wordsVi(title);
  const nameMatches = rows.filter(row => {
    const rowName = row.gift_name_snapshot || "";
    const normRow = normalizeVi(rowName);
    if (normTitle.length >= 2 && normRow.includes(normTitle)) return true;
    if (normRow.length >= 2 && normTitle.includes(normRow)) return true;
    const targetWords = wordsVi(rowName);
    return [...requested].some(w => targetWords.has(w));
  }).slice(0, 3).map(row => ({ giftName: row.gift_name_snapshot, occasion: row.target_occasion, year: row.given_at ? new Date(row.given_at).getUTCFullYear() : null }));
  const targetCategory = category || inferGiftCategory(title);
  const categoryCount = targetCategory ? rows.filter(row => {
    const rowCategory = row.category_snapshot || inferGiftCategory(row.gift_name_snapshot);
    return rowCategory && rowCategory.toLocaleLowerCase("vi") === targetCategory.toLocaleLowerCase("vi") && row.given_at && new Date(row.given_at).getTime() >= Date.now() - 2 * 365 * 86400000;
  }).length : 0;
  return { nameMatches, categoryCount };
}

export async function updateGiftItem(tx: sql.Transaction, userId: string, giftId: string, input: { giftName?: string; directProductUrl?: string | null; targetOccasion?: string | null; notes?: string | null; imageUrl?: string | null; relativeId?: string | null; eventIds?: string[] }) {
  if (!giftUuid.test(giftId) || !input || typeof input !== "object" || Array.isArray(input) || Object.keys(input).some(key => !["giftName", "directProductUrl", "targetOccasion", "notes", "imageUrl", "relativeId", "eventIds"].includes(key))) throw fail("Dữ liệu quà không hợp lệ.");
  const current = (await tx.request().input("u", userId).input("g", giftId).query("SELECT gift_name_snapshot,direct_product_url,target_occasion,notes,image_url,catalog_item_id FROM dbo.GiftItems WITH (UPDLOCK,HOLDLOCK) WHERE user_id=@u AND gift_id=@g AND is_archived=0")).recordset[0];
  if (!current) throw fail("Không tìm thấy quà.", 404);
  const value = { giftName: input.giftName ?? current.gift_name_snapshot, directProductUrl: "directProductUrl" in input ? input.directProductUrl : current.direct_product_url, targetOccasion: "targetOccasion" in input ? input.targetOccasion : current.target_occasion, notes: "notes" in input ? input.notes : current.notes, imageUrl: "imageUrl" in input ? input.imageUrl : current.image_url, relativeIds: [giftId] };
  const { name, url } = validateGiftItem(value);
  await tx.request().input("u", userId).input("g", giftId).input("n", name || url).input("url", url || null).input("o", value.targetOccasion?.trim() || null).input("notes", value.notes?.trim() || null).input("img", value.imageUrl?.trim() || null)
    .query("UPDATE dbo.GiftItems SET gift_name_snapshot=@n,direct_product_url=@url,target_occasion=@o,notes=@notes,image_url=@img,updated_at=SYSUTCDATETIME() WHERE user_id=@u AND gift_id=@g");

  if ("relativeId" in input && input.relativeId) {
    if (typeof input.relativeId !== "string" || !giftUuid.test(input.relativeId)) throw fail("Mã người nhận không hợp lệ.");
    const relRow = (await tx.request().input("u", userId).input("r", input.relativeId).query("SELECT full_name FROM dbo.Relatives WHERE user_id=@u AND relative_id=@r AND is_hidden=0")).recordset[0];
    if (!relRow) throw fail("Không tìm thấy người nhận.", 404);
    await tx.request().input("u", userId).input("g", giftId).input("r", input.relativeId).input("rName", relRow.full_name)
      .query("UPDATE dbo.GiftDeliveries SET relative_id=@r, recipient_name_snapshot=@rName, updated_at=SYSUTCDATETIME() WHERE user_id=@u AND gift_id=@g AND is_archived=0");
  }

  if ("eventIds" in input && input.eventIds !== undefined) {
    if (!Array.isArray(input.eventIds) || input.eventIds.some(id => typeof id !== "string" || !giftUuid.test(id))) {
      throw fail("Danh sách sự kiện không hợp lệ.");
    }
    await tx.request().input("u", userId).input("g", giftId)
      .query("DELETE l FROM dbo.GiftDeliveryEvents l JOIN dbo.GiftDeliveries d ON d.user_id=l.user_id AND d.delivery_id=l.delivery_id WHERE d.user_id=@u AND d.gift_id=@g");
    if (input.eventIds.length > 0) {
      const dRow = (await tx.request().input("u", userId).input("g", giftId).query("SELECT delivery_id, relative_id FROM dbo.GiftDeliveries WHERE user_id=@u AND gift_id=@g AND is_archived=0")).recordset[0];
      if (dRow) {
        for (const evId of input.eventIds) {
          await tx.request().input("u", userId).input("e", evId).input("r", dRow.relative_id).query("IF NOT EXISTS (SELECT 1 FROM dbo.EventParticipants WHERE user_id=@u AND event_id=@e AND relative_id=@r) INSERT INTO dbo.EventParticipants(user_id, event_id, relative_id, is_special) VALUES (@u, @e, @r, 0)");
          await tx.request().input("u", userId).input("d", dRow.delivery_id).input("e", evId).input("r", dRow.relative_id)
            .query("INSERT INTO dbo.GiftDeliveryEvents(user_id, delivery_id, event_id, relative_id) VALUES(@u, @d, @e, @r)");
        }
      }
    }
  }

  return { giftId };
}

export async function addGiftRecipients(tx: sql.Transaction, userId: string, giftId: string, input: { relativeIds: string[]; eventIds?: string[] }) {
  if (!giftUuid.test(giftId) || !input || typeof input !== "object" || Array.isArray(input) || Object.keys(input).some(key => !["relativeIds", "eventIds"].includes(key)) || !Array.isArray(input.relativeIds) || !input.relativeIds.length || input.relativeIds.length > 20 || input.relativeIds.some(id => typeof id !== "string" || !giftUuid.test(id)) || new Set(input.relativeIds.map(id => id.toLowerCase())).size !== input.relativeIds.length) throw fail("Danh sách người nhận không hợp lệ.");
  if (input.eventIds !== undefined && (!Array.isArray(input.eventIds) || input.eventIds.length > 20 || input.eventIds.some(id => typeof id !== "string" || !giftUuid.test(id)))) throw fail("Danh sách sự kiện không hợp lệ.");
  const item = (await tx.request().input("u", userId).input("g", giftId).query("SELECT gift_id FROM dbo.GiftItems WITH (UPDLOCK,HOLDLOCK) WHERE user_id=@u AND gift_id=@g AND is_archived=0")).recordset[0];
  if (!item) throw fail("Không tìm thấy quà.", 404);
  const created: string[] = [];
  for (const relativeId of input.relativeIds) {
    const relative = (await tx.request().input("u", userId).input("r", relativeId).query("SELECT full_name FROM dbo.Relatives WITH (UPDLOCK,HOLDLOCK) WHERE user_id=@u AND relative_id=@r AND is_hidden=0")).recordset[0];
    if (!relative) throw fail("Không tìm thấy người nhận.", 404);
    for (const eventId of input.eventIds || []) {
      const participant = (await tx.request().input("u", userId).input("e", eventId).input("r", relativeId).query("SELECT 1 FROM dbo.EventParticipants WHERE user_id=@u AND event_id=@e AND relative_id=@r")).recordset[0];
      if (!participant) throw fail("Người nhận không tham gia sự kiện.", 409);
    }
    const exists = (await tx.request().input("u", userId).input("g", giftId).input("r", relativeId).query("SELECT 1 FROM dbo.GiftDeliveries WHERE user_id=@u AND gift_id=@g AND relative_id=@r AND is_archived=0")).recordset[0];
    if (exists) throw fail("Người nhận đã có lần tặng cho quà này.", 409);
    const row = (await tx.request().input("u", userId).input("g", giftId).input("r", relativeId).input("name", relative.full_name).query("INSERT dbo.GiftDeliveries(user_id,gift_id,relative_id,recipient_name_snapshot) OUTPUT INSERTED.delivery_id VALUES(@u,@g,@r,@name)")).recordset[0];
    created.push(row.delivery_id);
    for (const eventId of input.eventIds || []) await tx.request().input("u", userId).input("d", row.delivery_id).input("r", relativeId).input("e", eventId).query("INSERT dbo.GiftDeliveryEvents(user_id,delivery_id,relative_id,event_id) VALUES(@u,@d,@r,@e)");
  }
  return { deliveryIds: created };
}
