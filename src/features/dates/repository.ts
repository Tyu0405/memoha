import { randomUUID } from "node:crypto";
import sql from "mssql";
import type { CreateJourney, JourneyPatch, ReplaceJourney, StopWrite } from "./schemas.ts";
import { DatesError, staleIfMatch } from "./errors.ts";

type Row = Record<string, any>;

const idOf = (value: unknown) => String(value).toLowerCase();
const dateOf = (value: unknown) => value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
const timeOf = (value: unknown) => value == null ? null : value instanceof Date
  ? `${String(value.getUTCHours()).padStart(2, "0")}:${String(value.getUTCMinutes()).padStart(2, "0")}`
  : String(value).slice(0, 5);
const etagOf = (version: Buffer) => `"${version.toString("base64")}"`;

function cursorEncode(date: string, journeyId: string) { return Buffer.from(`${date}|${journeyId}`).toString("base64url"); }
function cursorDecode(cursor: string | undefined) {
  if (!cursor) return null;
  try {
    const [date, id, extra] = Buffer.from(cursor, "base64url").toString("utf8").split("|");
    if (extra || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^[0-9a-f-]{36}$/i.test(id)) throw new Error();
    return { date, id };
  } catch { throw new DatesError("INVALID_REQUEST", 400, "Cursor phân trang không hợp lệ."); }
}

function mapStop(row: Row, participants: Row[], gifts: Row[], media: Row[]) {
  const stopId = idOf(row.stop_id);
  const stopParticipants = participants.filter(item => idOf(item.stop_id) === stopId).map(item => ({
    relativeId: item.relative_id ? idOf(item.relative_id) : null,
    nameSnapshot: item.relative_name_snapshot,
    role: item.participant_role,
    isHidden: Boolean(item.is_hidden),
  }));
  const stopGifts = gifts.filter(item => idOf(item.stop_id) === stopId).map(item => ({
    deliveryId: idOf(item.delivery_id), giftNameSnapshot: item.gift_name_snapshot,
    relativeNameSnapshot: item.recipient_name_snapshot, status: item.status,
    givenAt: item.given_at ? dateOf(item.given_at) : null, reaction: item.reaction ?? null,
  }));
  const stopMedia = media.filter(item => idOf(item.stop_id) === stopId).map(item => ({
    mediaId: idOf(item.media_id), kind: item.media_kind, mimeType: item.mime_type,
    caption: item.caption ?? null, sortOrder: Number(item.sort_order), sizeBytes: Number(item.size_bytes),
    durationSeconds: item.duration_seconds == null ? null : Number(item.duration_seconds),
    contentUrl: `/api/dates/media/${idOf(item.media_id)}/content`,
    thumbnailUrl: `/api/dates/media/${idOf(item.media_id)}/content?variant=thumbnail`,
  }));
  const payer = row.paid_by_type === "PARTICIPANT"
    ? { type: "PARTICIPANT" as const, relativeId: row.paid_by_relative_id ? idOf(row.paid_by_relative_id) : null, nameSnapshot: row.paid_by_name_snapshot }
    : row.paid_by_type === "OTHER" ? { type: "OTHER" as const, label: row.payer_label }
      : { type: row.paid_by_type as "USER" | "SPLIT" };
  return {
    stopId, orderIndex: Number(row.order_index), timeSlot: row.time_slot, specificTime: timeOf(row.specific_time),
    locationName: row.location_name, locationAddress: row.location_address ?? null,
    expenseAmount: Number(row.expense_amount), expenseCurrency: row.expense_currency, payer,
    expenseNote: row.expense_note ?? null, stopNotes: row.stop_notes ?? null,
    participantNames: stopParticipants.map(item => item.nameSnapshot), mediaCount: stopMedia.length,
    thumbnailUrl: stopMedia[0]?.thumbnailUrl ?? null, participants: stopParticipants, gifts: stopGifts, media: stopMedia,
  };
}

function summarize(detail: Row) {
  return {
    journeyId: detail.journeyId, title: detail.title, journeyDate: detail.journeyDate, status: detail.status,
    theme: detail.theme, canvasPosition: detail.canvasPosition, totals: detail.totals,
    stops: detail.stops.map((stop: Row) => ({
      stopId: stop.stopId, orderIndex: stop.orderIndex, timeSlot: stop.timeSlot, specificTime: stop.specificTime,
      locationName: stop.locationName, participantNames: stop.participantNames, mediaCount: stop.mediaCount, thumbnailUrl: stop.thumbnailUrl,
    })), updatedAt: detail.updatedAt,
  };
}

export async function getJourney(tx: sql.Transaction, userId: string, journeyId: string) {
  const result = await tx.request().input("userId", sql.VarChar(36), userId).input("journeyId", sql.UniqueIdentifier, journeyId).query<Row>(`
    SELECT journey_id,title,journey_date,status,star_theme,takeaway_notes,canvas_x,canvas_y,updated_at,row_version
      FROM dbo.DateJourneys WHERE user_id=@userId AND journey_id=@journeyId;
    SELECT stop_id,journey_id,order_index,time_slot,specific_time,location_name,location_address,expense_amount,expense_currency,
      paid_by_type,paid_by_relative_id,paid_by_name_snapshot,payer_label,expense_note,stop_notes
      FROM dbo.JourneyStops WHERE user_id=@userId AND journey_id=@journeyId ORDER BY order_index;
    SELECT p.stop_id,p.relative_id,p.relative_name_snapshot,p.participant_role,
      CASE WHEN p.relative_id IS NULL OR r.is_hidden=1 THEN CAST(1 AS bit) ELSE CAST(0 AS bit) END AS is_hidden
      FROM dbo.JourneyStopParticipants p LEFT JOIN dbo.Relatives r ON r.user_id=p.user_id AND r.relative_id=p.relative_id
      JOIN dbo.JourneyStops s ON s.user_id=p.user_id AND s.stop_id=p.stop_id
      WHERE p.user_id=@userId AND s.journey_id=@journeyId;
    SELECT l.stop_id,d.delivery_id,d.status,d.given_at,d.reaction,d.recipient_name_snapshot,i.gift_name_snapshot
      FROM dbo.JourneyStopGifts l JOIN dbo.GiftDeliveries d ON d.user_id=l.user_id AND d.delivery_id=l.delivery_id
      JOIN dbo.GiftItems i ON i.user_id=d.user_id AND i.gift_id=d.gift_id
      JOIN dbo.JourneyStops s ON s.user_id=l.user_id AND s.stop_id=l.stop_id
      WHERE l.user_id=@userId AND s.journey_id=@journeyId;
    SELECT m.stop_id,m.media_id,m.media_kind,m.mime_type,m.size_bytes,m.duration_seconds,m.caption,m.sort_order
      FROM dbo.JourneyStopMedia m JOIN dbo.JourneyStops s ON s.user_id=m.user_id AND s.stop_id=m.stop_id
      WHERE m.user_id=@userId AND s.journey_id=@journeyId AND m.state='ATTACHED' ORDER BY m.sort_order;
    SELECT expense_currency,SUM(expense_amount) AS amount FROM dbo.JourneyStops
      WHERE user_id=@userId AND journey_id=@journeyId GROUP BY expense_currency ORDER BY expense_currency;
  `);
  const parent = result.recordsets[0]?.[0] as Row | undefined;
  if (!parent) throw new DatesError("NOT_FOUND", 404, "Không tìm thấy cuộc hẹn.");
  const participants = result.recordsets[2] as Row[];
  const gifts = result.recordsets[3] as Row[];
  const media = result.recordsets[4] as Row[];
  const stops = (result.recordsets[1] as Row[]).map(row => mapStop(row, participants, gifts, media));
  const detail = {
    journeyId: idOf(parent.journey_id), title: parent.title, journeyDate: dateOf(parent.journey_date), status: parent.status,
    theme: parent.star_theme, canvasPosition: { x: parent.canvas_x == null ? null : Number(parent.canvas_x), y: parent.canvas_y == null ? null : Number(parent.canvas_y) },
    totals: (result.recordsets[5] as Row[]).map(row => ({ currency: row.expense_currency, amount: Number(row.amount) })),
    takeawayNotes: parent.takeaway_notes ?? null, stops, updatedAt: new Date(parent.updated_at).toISOString(),
  };
  return { detail, etag: etagOf(parent.row_version as Buffer), rowVersion: parent.row_version as Buffer };
}

export async function listJourneys(tx: sql.Transaction, userId: string, query: {
  from?: string; to?: string; status?: string; cursor?: string; limit: number;
}) {
  const cursor = cursorDecode(query.cursor);
  const request = tx.request().input("userId", sql.VarChar(36), userId).input("fromDate", sql.Date, query.from ?? null)
    .input("toDate", sql.Date, query.to ?? null).input("status", sql.VarChar(16), query.status ?? null)
    .input("cursorDate", sql.Date, cursor?.date ?? null).input("cursorId", sql.UniqueIdentifier, cursor?.id ?? null)
    .input("limit", sql.Int, query.limit + 1);
  const page = (await request.query<Row>(`
    SELECT TOP (@limit) journey_id,title,journey_date,status,star_theme,canvas_x,canvas_y,updated_at
    FROM dbo.DateJourneys WHERE user_id=@userId AND (@fromDate IS NULL OR journey_date>=@fromDate)
      AND (@toDate IS NULL OR journey_date<=@toDate) AND (@status IS NULL OR status=@status)
      AND (@cursorDate IS NULL OR journey_date<@cursorDate OR (journey_date=@cursorDate AND journey_id<@cursorId))
    ORDER BY journey_date DESC,journey_id DESC;
  `)).recordset;
  const hasMore = page.length > query.limit;
  const rows = page.slice(0, query.limit);
  const details = await Promise.all(rows.map(row => getJourney(tx, userId, idOf(row.journey_id))));
  return { items: details.map(item => summarize(item.detail)), nextCursor: hasMore && rows.length ? cursorEncode(dateOf(rows.at(-1)!.journey_date), idOf(rows.at(-1)!.journey_id)) : null };
}

async function assertRelative(tx: sql.Transaction, userId: string, relativeId: string) {
  const row = (await tx.request().input("userId", sql.VarChar(36), userId).input("relativeId", sql.UniqueIdentifier, relativeId)
    .query<Row>("SELECT full_name FROM dbo.Relatives WHERE user_id=@userId AND relative_id=@relativeId AND is_hidden=0")).recordset[0];
  if (!row) throw new DatesError("VALIDATION_FAILED", 422, "Người liên quan không tồn tại hoặc đã được ẩn.");
  return String(row.full_name);
}

async function addStop(
  tx: sql.Transaction,
  userId: string,
  journeyId: string,
  stop: StopWrite,
  orderIndex: number,
  stopId: string = randomUUID(),
  insertRow = true,
  previouslyLinkedGiftIds: ReadonlySet<string> = new Set(),
) {
  const payerName = stop.payer.type === "PARTICIPANT" ? await assertRelative(tx, userId, stop.payer.relativeId) : null;
  const participantIds = new Set(stop.participants.map(participant => participant.relativeId.toLowerCase()));
  if (stop.payer.type === "PARTICIPANT" && !participantIds.has(stop.payer.relativeId.toLowerCase())) {
    throw new DatesError("VALIDATION_FAILED", 422, "The payer must be a participant in this stop.");
  }
  const payerLabel = stop.payer.type === "OTHER" ? stop.payer.label : null;
  const payerType = stop.payer.type;
  const request = tx.request().input("userId", sql.VarChar(36), userId).input("journeyId", sql.UniqueIdentifier, journeyId)
    .input("stopId", sql.UniqueIdentifier, stopId).input("orderIndex", sql.Int, orderIndex)
    .input("timeSlot", sql.VarChar(16), stop.timeSlot).input("specificTime", sql.VarChar(5), stop.specificTime ?? null)
    .input("locationName", sql.NVarChar(150), stop.locationName).input("locationAddress", sql.NVarChar(500), stop.locationAddress ?? null)
    .input("expenseAmount", sql.Decimal(12, 0), stop.expenseAmount).input("expenseCurrency", sql.Char(3), stop.expenseCurrency)
    .input("payerType", sql.VarChar(16), payerType).input("payerRelativeId", sql.UniqueIdentifier, payerType === "PARTICIPANT" ? stop.payer.relativeId : null)
    .input("payerName", sql.NVarChar(255), payerName).input("payerLabel", sql.NVarChar(80), payerLabel)
    .input("expenseNote", sql.NVarChar(255), stop.expenseNote ?? null).input("stopNotes", sql.NVarChar(2000), stop.stopNotes ?? null);
  if (insertRow) {
    await request.query(`INSERT dbo.JourneyStops(user_id,journey_id,stop_id,order_index,time_slot,specific_time,location_name,location_address,expense_amount,expense_currency,paid_by_type,paid_by_relative_id,paid_by_name_snapshot,payer_label,expense_note,stop_notes)
      VALUES(@userId,@journeyId,@stopId,@orderIndex,@timeSlot,@specificTime,@locationName,@locationAddress,@expenseAmount,@expenseCurrency,@payerType,@payerRelativeId,@payerName,@payerLabel,@expenseNote,@stopNotes)`);
  } else {
    await request.query(`UPDATE dbo.JourneyStops SET order_index=@orderIndex,time_slot=@timeSlot,specific_time=@specificTime,location_name=@locationName,location_address=@locationAddress,expense_amount=@expenseAmount,expense_currency=@expenseCurrency,paid_by_type=@payerType,paid_by_relative_id=@payerRelativeId,paid_by_name_snapshot=@payerName,payer_label=@payerLabel,expense_note=@expenseNote,stop_notes=@stopNotes,updated_at=SYSUTCDATETIME()
      WHERE user_id=@userId AND journey_id=@journeyId AND stop_id=@stopId`);
  }
  for (const participant of stop.participants) {
    const name = await assertRelative(tx, userId, participant.relativeId);
    await tx.request().input("userId", sql.VarChar(36), userId).input("stopId", sql.UniqueIdentifier, stopId)
      .input("relativeId", sql.UniqueIdentifier, participant.relativeId).input("name", sql.NVarChar(255), name)
      .input("role", sql.VarChar(16), participant.role).query(`INSERT dbo.JourneyStopParticipants(user_id,stop_id,relative_id,relative_name_snapshot,participant_role)
        VALUES(@userId,@stopId,@relativeId,@name,@role)`);
  }
  for (const deliveryId of stop.giftDeliveryIds) {
    const delivery = (await tx.request().input("userId", sql.VarChar(36), userId).input("deliveryId", sql.UniqueIdentifier, deliveryId)
      .query<Row>("SELECT status,is_archived,relative_id FROM dbo.GiftDeliveries WHERE user_id=@userId AND delivery_id=@deliveryId")).recordset[0];
    const remainsLinked = previouslyLinkedGiftIds.has(idOf(deliveryId)) && delivery?.status === "GIFTED";
    if (!delivery || delivery.is_archived || (!remainsLinked && !["PREPARING", "ORDERED"].includes(delivery.status))) {
      throw new DatesError("GIFT_NOT_ELIGIBLE", 409, "Quà tặng không còn ở trạng thái có thể liên kết.");
    }
    if (!participantIds.has(idOf(delivery.relative_id))) {
      throw new DatesError("VALIDATION_FAILED", 422, "The gift recipient must be a participant in this stop.");
    }
    await tx.request().input("userId", sql.VarChar(36), userId).input("stopId", sql.UniqueIdentifier, stopId)
      .input("deliveryId", sql.UniqueIdentifier, deliveryId).query("INSERT dbo.JourneyStopGifts(user_id,stop_id,delivery_id) VALUES(@userId,@stopId,@deliveryId)");
  }
  for (const mediaId of stop.mediaIds) {
    const result = await tx.request().input("userId", sql.VarChar(36), userId).input("stopId", sql.UniqueIdentifier, stopId)
      .input("mediaId", sql.UniqueIdentifier, mediaId).input("sortOrder", sql.TinyInt, stop.mediaIds.indexOf(mediaId)).query(`UPDATE dbo.JourneyStopMedia SET stop_id=@stopId,state='ATTACHED',sort_order=@sortOrder,staged_expires_at=NULL,updated_at=SYSUTCDATETIME()
        WHERE user_id=@userId AND media_id=@mediaId AND state='STAGED' AND staged_expires_at>SYSUTCDATETIME();`);
    if (!result.rowsAffected[0]) throw new DatesError("INVALID_STATE_TRANSITION", 409, "Ảnh đã hết hạn hoặc không thuộc tài khoản này.");
  }
  return stopId;
}

async function restoreHiddenParticipants(tx: sql.Transaction, userId: string, stopId: string, participants: Row[]) {
  for (const participant of participants) {
    await tx.request().input("userId", sql.VarChar(36), userId).input("stopId", sql.UniqueIdentifier, stopId)
      .input("name", sql.NVarChar(255), participant.nameSnapshot).input("role", sql.VarChar(16), participant.role)
      .query("INSERT dbo.JourneyStopParticipants(user_id,stop_id,relative_id,relative_name_snapshot,participant_role) VALUES(@userId,@stopId,NULL,@name,@role)");
  }
}

async function writeJourney(tx: sql.Transaction, userId: string, input: CreateJourney | ReplaceJourney, journeyId = randomUUID()) {
  const row = (await tx.request().input("userId", sql.VarChar(36), userId).input("journeyId", sql.UniqueIdentifier, journeyId)
    .query<Row>("SELECT COUNT(1) AS itemCount FROM dbo.DateJourneys WHERE user_id=@userId")).recordset[0];
  const itemCount = Number(row.itemCount);
  const radians = (itemCount % 10) * Math.PI * 0.618;
  const x = 320 + Math.cos(radians) * (90 + (itemCount % 4) * 24);
  const y = 220 + Math.sin(radians) * (70 + (itemCount % 4) * 22);
  await tx.request().input("userId", sql.VarChar(36), userId).input("journeyId", sql.UniqueIdentifier, journeyId)
    .input("title", sql.NVarChar(120), input.title).input("date", sql.Date, input.journeyDate).input("theme", sql.VarChar(24), input.theme)
    .input("notes", sql.NVarChar(sql.MAX), input.takeawayNotes ?? null).input("status", sql.VarChar(16), "status" in input ? input.status ?? "PLANNED" : "PLANNED")
    .input("x", sql.Decimal(12, 3), x).input("y", sql.Decimal(12, 3), y).query(`INSERT dbo.DateJourneys(user_id,journey_id,title,journey_date,status,star_theme,takeaway_notes,canvas_x,canvas_y)
      VALUES(@userId,@journeyId,@title,@date,@status,@theme,@notes,@x,@y)`);
  for (const stop of input.stops) await addStop(tx, userId, journeyId, stop, stop.orderIndex, stop.stopId);
  await touchJourney(tx, userId, journeyId);
  return journeyId;
}

export async function touchJourney(tx: sql.Transaction, userId: string, journeyId: string) {
  await tx.request().input("userId", sql.VarChar(36), userId).input("journeyId", sql.UniqueIdentifier, journeyId)
    .query("UPDATE dbo.DateJourneys SET updated_at=SYSUTCDATETIME() WHERE user_id=@userId AND journey_id=@journeyId");
}

async function lockJourney(tx: sql.Transaction, userId: string, journeyId: string) {
  const result = await tx.request().input("userId", sql.VarChar(36), userId).input("journeyId", sql.UniqueIdentifier, journeyId)
    .query("SELECT journey_id FROM dbo.DateJourneys WITH(UPDLOCK,HOLDLOCK) WHERE user_id=@userId AND journey_id=@journeyId");
  if (!result.recordset.length) throw new DatesError("NOT_FOUND", 404, "Journey not found.");
}

function assertEditable(status: string) {
  if (status === "COMPLETED" || status === "CANCELLED") {
    throw new DatesError("INVALID_STATE_TRANSITION", 409, "This journey is in a final state and cannot be changed.");
  }
}

function assertStatusTransition(current: string, next: string) {
  if (current === next) return;
  const allowed = current === "PLANNED" ? ["ONGOING", "CANCELLED"] : current === "ONGOING" ? ["CANCELLED"] : [];
  if (!allowed.includes(next)) throw new DatesError("INVALID_STATE_TRANSITION", 409, "This status transition is not allowed.");
}

export async function createJourney(tx: sql.Transaction, userId: string, input: CreateJourney) {
  const journeyId = await writeJourney(tx, userId, input);
  return getJourney(tx, userId, journeyId);
}

export async function patchJourney(tx: sql.Transaction, userId: string, journeyId: string, etag: string | null, patch: JourneyPatch) {
  await lockJourney(tx, userId, journeyId);
  const current = await getJourney(tx, userId, journeyId);
  staleIfMatch(current.rowVersion, etag);
  assertEditable(current.detail.status);
  const nextStatus = patch.status ?? current.detail.status;
  assertStatusTransition(current.detail.status, nextStatus);
  const result = await tx.request().input("userId", sql.VarChar(36), userId).input("journeyId", sql.UniqueIdentifier, journeyId)
    .input("expected", sql.VarBinary(8), current.rowVersion).input("title", sql.NVarChar(120), patch.title ?? current.detail.title)
    .input("date", sql.Date, patch.journeyDate ?? current.detail.journeyDate).input("theme", sql.VarChar(24), patch.theme ?? current.detail.theme)
    .input("notes", sql.NVarChar(sql.MAX), patch.takeawayNotes === undefined ? current.detail.takeawayNotes : patch.takeawayNotes)
    .input("status", sql.VarChar(16), nextStatus).query(`UPDATE dbo.DateJourneys SET title=@title,journey_date=@date,star_theme=@theme,takeaway_notes=@notes,status=@status,updated_at=SYSUTCDATETIME()
      WHERE user_id=@userId AND journey_id=@journeyId AND row_version=@expected`);
  if (!result.rowsAffected[0]) throw new DatesError("STALE_VERSION", 409, "Cuộc hẹn đã được cập nhật ở nơi khác.");
  return getJourney(tx, userId, journeyId);
}

export async function replaceJourney(tx: sql.Transaction, userId: string, journeyId: string, etag: string | null, input: ReplaceJourney) {
  await lockJourney(tx, userId, journeyId);
  const current = await getJourney(tx, userId, journeyId);
  staleIfMatch(current.rowVersion, etag);
  assertEditable(current.detail.status);
  const nextStatus = input.status ?? current.detail.status;
  assertStatusTransition(current.detail.status, nextStatus);

  const currentStops = current.detail.stops as Row[];
  const hiddenParticipantsByStop = new Map(currentStops.map(stop => [idOf(stop.stopId), (stop.participants as Row[])
    .filter(person => person.relativeId == null || person.isHidden)]));
  const existingIds = new Set(currentStops.map(stop => String(stop.stopId)));
  if (input.stops.some(stop => stop.stopId && !existingIds.has(stop.stopId))) {
    throw new DatesError("NOT_FOUND", 404, "Stop does not belong to this journey.");
  }
  const keptIds = new Set(input.stops.flatMap(stop => stop.stopId ? [stop.stopId] : []));
  const incomingMediaIds = new Set(input.stops.flatMap(stop => stop.mediaIds.map(idOf)));
  const currentMedia = currentStops.flatMap(stop => stop.media as Row[]);
  const currentGiftIds = new Set(currentStops.flatMap(stop => (stop.gifts as Row[]).map(gift => idOf(gift.deliveryId))));
  const currentMediaIds = new Set(currentMedia.map(media => idOf(media.mediaId)));

  for (const mediaId of incomingMediaIds) {
    const row = (await tx.request().input("userId", sql.VarChar(36), userId).input("mediaId", sql.UniqueIdentifier, mediaId)
      .query<Row>("SELECT state,stop_id,CASE WHEN staged_expires_at>SYSUTCDATETIME() THEN CAST(1 AS bit) ELSE CAST(0 AS bit) END AS is_live FROM dbo.JourneyStopMedia WITH(UPDLOCK,HOLDLOCK) WHERE user_id=@userId AND media_id=@mediaId")).recordset[0];
    if (!row) throw new DatesError("NOT_FOUND", 404, "Media does not belong to this account.");
    const isCurrent = currentMediaIds.has(mediaId);
    if (!isCurrent && !(row.state === "STAGED" && row.is_live)) {
      throw new DatesError("INVALID_STATE_TRANSITION", 409, "Media is expired or belongs to another journey.");
    }
  }

  const updated = await tx.request().input("userId", sql.VarChar(36), userId).input("journeyId", sql.UniqueIdentifier, journeyId)
    .input("expected", sql.VarBinary(8), current.rowVersion).input("title", sql.NVarChar(120), input.title)
    .input("date", sql.Date, input.journeyDate).input("theme", sql.VarChar(24), input.theme)
    .input("notes", sql.NVarChar(sql.MAX), input.takeawayNotes ?? null).input("status", sql.VarChar(16), nextStatus)
    .query("UPDATE dbo.DateJourneys SET title=@title,journey_date=@date,star_theme=@theme,takeaway_notes=@notes,status=@status,updated_at=SYSUTCDATETIME() WHERE user_id=@userId AND journey_id=@journeyId AND row_version=@expected");
  if (!updated.rowsAffected[0]) throw new DatesError("STALE_VERSION", 409, "This journey changed elsewhere. Reload it before saving.");

  for (const media of currentMedia) {
    const mediaId = idOf(media.mediaId);
    if (incomingMediaIds.has(mediaId)) {
      await tx.request().input("userId", sql.VarChar(36), userId).input("mediaId", sql.UniqueIdentifier, mediaId)
        .query("UPDATE dbo.JourneyStopMedia SET stop_id=NULL,state='STAGED',sort_order=NULL,staged_expires_at=DATEADD(hour,24,SYSUTCDATETIME()),updated_at=SYSUTCDATETIME() WHERE user_id=@userId AND media_id=@mediaId AND state='ATTACHED'");
    } else {
      await tx.request().input("userId", sql.VarChar(36), userId).input("mediaId", sql.UniqueIdentifier, mediaId).execute("dbo.EnqueueDateMediaCleanup");
      await tx.request().input("userId", sql.VarChar(36), userId).input("mediaId", sql.UniqueIdentifier, mediaId)
        .query("DELETE dbo.JourneyStopMedia WHERE user_id=@userId AND media_id=@mediaId");
    }
  }

  await tx.request().input("userId", sql.VarChar(36), userId).input("journeyId", sql.UniqueIdentifier, journeyId)
    .query("UPDATE dbo.JourneyStops SET order_index=order_index+100 WHERE user_id=@userId AND journey_id=@journeyId");
  await tx.request().input("userId", sql.VarChar(36), userId).input("journeyId", sql.UniqueIdentifier, journeyId)
    .query("DELETE dbo.JourneyStopParticipants WHERE user_id=@userId AND stop_id IN (SELECT stop_id FROM dbo.JourneyStops WHERE user_id=@userId AND journey_id=@journeyId)");
  await tx.request().input("userId", sql.VarChar(36), userId).input("journeyId", sql.UniqueIdentifier, journeyId)
    .query("DELETE dbo.JourneyStopGifts WHERE user_id=@userId AND stop_id IN (SELECT stop_id FROM dbo.JourneyStops WHERE user_id=@userId AND journey_id=@journeyId)");

  for (const oldStop of currentStops) {
    if (!keptIds.has(String(oldStop.stopId))) {
      await tx.request().input("userId", sql.VarChar(36), userId).input("journeyId", sql.UniqueIdentifier, journeyId)
        .input("stopId", sql.UniqueIdentifier, oldStop.stopId)
        .query("DELETE dbo.JourneyStops WHERE user_id=@userId AND journey_id=@journeyId AND stop_id=@stopId");
    }
  }
  for (const stop of input.stops) {
    const savedStopId = stop.stopId
      ? await addStop(tx, userId, journeyId, stop, stop.orderIndex, stop.stopId, false, currentGiftIds)
      : await addStop(tx, userId, journeyId, stop, stop.orderIndex);
    if (stop.stopId) await restoreHiddenParticipants(tx, userId, savedStopId, hiddenParticipantsByStop.get(idOf(stop.stopId)) ?? []);
  }
  await touchJourney(tx, userId, journeyId);
  return getJourney(tx, userId, journeyId);
}
export async function deleteJourney(tx: sql.Transaction, userId: string, journeyId: string, etag: string | null) {
  await lockJourney(tx, userId, journeyId);
  const current = await getJourney(tx, userId, journeyId);
  staleIfMatch(current.rowVersion, etag);
  await tx.request().input("userId", sql.VarChar(36), userId).input("journeyId", sql.UniqueIdentifier, journeyId).execute("dbo.EnqueueDateMediaCleanup");
  const result = await tx.request().input("userId", sql.VarChar(36), userId).input("journeyId", sql.UniqueIdentifier, journeyId)
    .input("expected", sql.VarBinary(8), current.rowVersion).query("DELETE dbo.DateJourneys WHERE user_id=@userId AND journey_id=@journeyId AND row_version=@expected");
  if (!result.rowsAffected[0]) throw new DatesError("STALE_VERSION", 409, "Cuộc hẹn đã được cập nhật ở nơi khác.");
}

export async function addJourneyStop(tx: sql.Transaction, userId: string, journeyId: string, etag: string | null, stop: Omit<StopWrite, "orderIndex">) {
  await lockJourney(tx, userId, journeyId);
  const current = await getJourney(tx, userId, journeyId);
  staleIfMatch(current.rowVersion, etag);
  assertEditable(current.detail.status);
  if (current.detail.stops.length >= 100) throw new DatesError("INVALID_STATE_TRANSITION", 409, "Không thể thêm điểm dừng vào cuộc hẹn này.");
  const index = current.detail.stops.length;
  const write = { ...stop, orderIndex: index } as StopWrite;
  const stopId = await addStop(tx, userId, journeyId, write, index);
  await touchJourney(tx, userId, journeyId);
  const updated = await getJourney(tx, userId, journeyId);
  return { detail: updated.detail.stops.find((item: Row) => item.stopId === idOf(stopId)), etag: updated.etag };
}

export async function reorderJourneyStops(tx: sql.Transaction, userId: string, journeyId: string, etag: string | null, stopIds: string[]) {
  await lockJourney(tx, userId, journeyId);
  const current = await getJourney(tx, userId, journeyId);
  staleIfMatch(current.rowVersion, etag);
  assertEditable(current.detail.status);
  const actual = current.detail.stops.map((stop: Row) => stop.stopId).sort();
  if (actual.length !== stopIds.length || actual.some((id: string, index: number) => id !== [...stopIds].sort()[index])) {
    throw new DatesError("STALE_REORDER", 409, "Danh sách điểm dừng đã thay đổi. Hãy tải lại để sắp xếp.");
  }
  await tx.request().input("userId", sql.VarChar(36), userId).input("journeyId", sql.UniqueIdentifier, journeyId)
    .query("UPDATE dbo.JourneyStops SET order_index=order_index+100 WHERE user_id=@userId AND journey_id=@journeyId");
  for (let index = 0; index < stopIds.length; index++) {
    await tx.request().input("userId", sql.VarChar(36), userId).input("journeyId", sql.UniqueIdentifier, journeyId)
      .input("stopId", sql.UniqueIdentifier, stopIds[index]).input("orderIndex", sql.Int, index)
      .query("UPDATE dbo.JourneyStops SET order_index=@orderIndex WHERE user_id=@userId AND journey_id=@journeyId AND stop_id=@stopId");
  }
  await touchJourney(tx, userId, journeyId);
  return getJourney(tx, userId, journeyId);
}

export async function patchJourneyStop(tx: sql.Transaction, userId: string, journeyId: string, stopId: string, etag: string | null, patch: import("./schemas.ts").StopPatch) {
  await lockJourney(tx, userId, journeyId);
  const current = await getJourney(tx, userId, journeyId);
  staleIfMatch(current.rowVersion, etag);
  assertEditable(current.detail.status);
  const stop = (current.detail.stops as Row[]).find(item => idOf(item.stopId) === idOf(stopId));
  if (!stop) throw new DatesError("NOT_FOUND", 404, "Stop does not belong to this journey.");

  const row = (await tx.request().input("userId", sql.VarChar(36), userId).input("journeyId", sql.UniqueIdentifier, journeyId)
    .input("stopId", sql.UniqueIdentifier, stopId)
    .query<Row>("SELECT time_slot,specific_time,location_name,location_address,expense_amount,expense_currency,paid_by_type,paid_by_relative_id,paid_by_name_snapshot,payer_label,expense_note,stop_notes FROM dbo.JourneyStops WHERE user_id=@userId AND journey_id=@journeyId AND stop_id=@stopId")).recordset[0];
  if (!row) throw new DatesError("NOT_FOUND", 404, "Stop does not belong to this journey.");

  const effectiveTimeSlot = patch.timeSlot ?? row.time_slot;
  const effectiveSpecificTime = patch.specificTime === undefined ? timeOf(row.specific_time) : patch.specificTime;
  if (effectiveTimeSlot === "CUSTOM" && !effectiveSpecificTime) {
    throw new DatesError("VALIDATION_FAILED", 422, "A custom time slot requires a specific time.");
  }

  const participantIds = new Set<string>((patch.participants ?? stop.participants)
    .flatMap((participant: Row) => participant.relativeId ? [idOf(participant.relativeId)] : []));
  const payer = patch.payer;
  const payerType = payer?.type ?? row.paid_by_type;
  const payerRelativeId = payer?.type === "PARTICIPANT" ? payer.relativeId : payer ? null : row.paid_by_relative_id;
  const payerName = payer?.type === "PARTICIPANT" ? await assertRelative(tx, userId, payer.relativeId) : payer ? null : row.paid_by_name_snapshot;
  const payerLabel = payer?.type === "OTHER" ? payer.label : payer ? null : row.payer_label;
  if (payerType === "PARTICIPANT" && payerRelativeId && !participantIds.has(idOf(payerRelativeId))) {
    throw new DatesError("VALIDATION_FAILED", 422, "The payer must be a participant in this stop.");
  }

  await tx.request().input("userId", sql.VarChar(36), userId).input("journeyId", sql.UniqueIdentifier, journeyId)
    .input("stopId", sql.UniqueIdentifier, stopId)
    .input("timeSlot", sql.VarChar(16), patch.timeSlot ?? row.time_slot)
    .input("specificTime", sql.VarChar(5), patch.specificTime === undefined ? timeOf(row.specific_time) : patch.specificTime)
    .input("locationName", sql.NVarChar(150), patch.locationName ?? row.location_name)
    .input("locationAddress", sql.NVarChar(500), patch.locationAddress === undefined ? row.location_address : patch.locationAddress)
    .input("expenseAmount", sql.Decimal(12, 0), patch.expenseAmount ?? row.expense_amount)
    .input("expenseCurrency", sql.Char(3), patch.expenseCurrency ?? row.expense_currency)
    .input("payerType", sql.VarChar(16), payerType).input("payerRelativeId", sql.UniqueIdentifier, payerRelativeId)
    .input("payerName", sql.NVarChar(255), payerName).input("payerLabel", sql.NVarChar(80), payerLabel)
    .input("expenseNote", sql.NVarChar(255), patch.expenseNote === undefined ? row.expense_note : patch.expenseNote)
    .input("stopNotes", sql.NVarChar(2000), patch.stopNotes === undefined ? row.stop_notes : patch.stopNotes)
    .query("UPDATE dbo.JourneyStops SET time_slot=@timeSlot,specific_time=@specificTime,location_name=@locationName,location_address=@locationAddress,expense_amount=@expenseAmount,expense_currency=@expenseCurrency,paid_by_type=@payerType,paid_by_relative_id=@payerRelativeId,paid_by_name_snapshot=@payerName,payer_label=@payerLabel,expense_note=@expenseNote,stop_notes=@stopNotes,updated_at=SYSUTCDATETIME() WHERE user_id=@userId AND journey_id=@journeyId AND stop_id=@stopId");

  if (patch.participants) {
    const hiddenParticipants = (stop.participants as Row[]).filter(person => person.relativeId == null || person.isHidden);
    await tx.request().input("userId", sql.VarChar(36), userId).input("stopId", sql.UniqueIdentifier, stopId)
      .query("DELETE dbo.JourneyStopParticipants WHERE user_id=@userId AND stop_id=@stopId");
    for (const participant of patch.participants) {
      const name = await assertRelative(tx, userId, participant.relativeId);
      await tx.request().input("userId", sql.VarChar(36), userId).input("stopId", sql.UniqueIdentifier, stopId)
        .input("relativeId", sql.UniqueIdentifier, participant.relativeId).input("name", sql.NVarChar(255), name)
        .input("role", sql.VarChar(16), participant.role)
        .query("INSERT dbo.JourneyStopParticipants(user_id,stop_id,relative_id,relative_name_snapshot,participant_role) VALUES(@userId,@stopId,@relativeId,@name,@role)");
    }
    await restoreHiddenParticipants(tx, userId, stopId, hiddenParticipants);
  }

  if (patch.giftDeliveryIds) {
    const previouslyLinkedGiftIds = new Set((stop.gifts as Row[]).map(gift => idOf(gift.deliveryId)));
    await tx.request().input("userId", sql.VarChar(36), userId).input("stopId", sql.UniqueIdentifier, stopId)
      .query("DELETE dbo.JourneyStopGifts WHERE user_id=@userId AND stop_id=@stopId");
    for (const deliveryId of patch.giftDeliveryIds) {
      const delivery = (await tx.request().input("userId", sql.VarChar(36), userId).input("deliveryId", sql.UniqueIdentifier, deliveryId)
        .query<Row>("SELECT status,is_archived,relative_id FROM dbo.GiftDeliveries WHERE user_id=@userId AND delivery_id=@deliveryId")).recordset[0];
      const remainsLinked = previouslyLinkedGiftIds.has(idOf(deliveryId)) && delivery?.status === "GIFTED";
      if (!delivery || delivery.is_archived || (!remainsLinked && !["PREPARING", "ORDERED"].includes(delivery.status))) {
        throw new DatesError("GIFT_NOT_ELIGIBLE", 409, "Gift is no longer eligible for this stop.");
      }
      if (!participantIds.has(idOf(delivery.relative_id))) {
        throw new DatesError("VALIDATION_FAILED", 422, "The gift recipient must be a participant in this stop.");
      }
      await tx.request().input("userId", sql.VarChar(36), userId).input("stopId", sql.UniqueIdentifier, stopId)
        .input("deliveryId", sql.UniqueIdentifier, deliveryId)
        .query("INSERT dbo.JourneyStopGifts(user_id,stop_id,delivery_id) VALUES(@userId,@stopId,@deliveryId)");
    }
  }

  if (patch.mediaIds) {
    const currentMedia = stop.media as Row[];
    const currentMediaIds = new Set(currentMedia.map(media => idOf(media.mediaId)));
    const incomingIds = new Set(patch.mediaIds.map(idOf));
    for (const mediaId of incomingIds) {
      const media = (await tx.request().input("userId", sql.VarChar(36), userId).input("mediaId", sql.UniqueIdentifier, mediaId)
        .query<Row>("SELECT state,stop_id,CASE WHEN staged_expires_at>SYSUTCDATETIME() THEN CAST(1 AS bit) ELSE CAST(0 AS bit) END AS is_live FROM dbo.JourneyStopMedia WITH(UPDLOCK,HOLDLOCK) WHERE user_id=@userId AND media_id=@mediaId")).recordset[0];
      if (!media) throw new DatesError("NOT_FOUND", 404, "Media does not belong to this account.");
      const attachedHere = currentMediaIds.has(mediaId);
      if (!attachedHere && !(media.state === "STAGED" && media.is_live)) {
        throw new DatesError("INVALID_STATE_TRANSITION", 409, "Media is expired or attached to another stop.");
      }
    }
    for (const media of currentMedia) {
      const mediaId = idOf(media.mediaId);
      if (!incomingIds.has(mediaId)) {
        await tx.request().input("userId", sql.VarChar(36), userId).input("mediaId", sql.UniqueIdentifier, mediaId).execute("dbo.EnqueueDateMediaCleanup");
        await tx.request().input("userId", sql.VarChar(36), userId).input("mediaId", sql.UniqueIdentifier, mediaId)
          .query("DELETE dbo.JourneyStopMedia WHERE user_id=@userId AND media_id=@mediaId");
      } else {
        await tx.request().input("userId", sql.VarChar(36), userId).input("mediaId", sql.UniqueIdentifier, mediaId)
          .query("UPDATE dbo.JourneyStopMedia SET stop_id=NULL,state='STAGED',sort_order=NULL,staged_expires_at=DATEADD(hour,24,SYSUTCDATETIME()),updated_at=SYSUTCDATETIME() WHERE user_id=@userId AND media_id=@mediaId AND state='ATTACHED'");
      }
    }
    for (const [sortOrder, mediaId] of patch.mediaIds.entries()) {
      const result = await tx.request().input("userId", sql.VarChar(36), userId).input("stopId", sql.UniqueIdentifier, stopId)
        .input("mediaId", sql.UniqueIdentifier, mediaId).input("sortOrder", sql.TinyInt, sortOrder)
        .query("UPDATE dbo.JourneyStopMedia SET stop_id=@stopId,state='ATTACHED',sort_order=@sortOrder,staged_expires_at=NULL,updated_at=SYSUTCDATETIME() WHERE user_id=@userId AND media_id=@mediaId AND state='STAGED' AND staged_expires_at>SYSUTCDATETIME()");
      if (!result.rowsAffected[0]) throw new DatesError("INVALID_STATE_TRANSITION", 409, "Media is expired or cannot be attached.");
    }
  }

  await touchJourney(tx, userId, journeyId);
  const updated = await getJourney(tx, userId, journeyId);
  return { detail: updated.detail.stops.find((item: Row) => idOf(item.stopId) === idOf(stopId)), etag: updated.etag };
}
export async function deleteJourneyStop(tx: sql.Transaction, userId: string, journeyId: string, stopId: string, etag: string | null) {
  await lockJourney(tx, userId, journeyId);
  const current = await getJourney(tx, userId, journeyId);
  staleIfMatch(current.rowVersion, etag);
  assertEditable(current.detail.status);
  if (current.detail.stops.length <= 1) throw new DatesError("INVALID_STATE_TRANSITION", 409, "Cuộc hẹn cần còn ít nhất một điểm dừng.");
  await tx.request().input("userId", sql.VarChar(36), userId).input("journeyId", sql.UniqueIdentifier, journeyId).input("stopId", sql.UniqueIdentifier, stopId)
    .query("SELECT stop_id FROM dbo.JourneyStops WITH(UPDLOCK,HOLDLOCK) WHERE user_id=@userId AND journey_id=@journeyId AND stop_id=@stopId");
  await tx.request().input("userId", sql.VarChar(36), userId).input("stopId", sql.UniqueIdentifier, stopId).execute("dbo.EnqueueDateMediaCleanup");
  const deleted = await tx.request().input("userId", sql.VarChar(36), userId).input("journeyId", sql.UniqueIdentifier, journeyId)
    .input("stopId", sql.UniqueIdentifier, stopId).query("DELETE dbo.JourneyStops WHERE user_id=@userId AND journey_id=@journeyId AND stop_id=@stopId");
  if (!deleted.rowsAffected[0]) throw new DatesError("NOT_FOUND", 404, "Không tìm thấy điểm dừng.");
  await tx.request().input("userId", sql.VarChar(36), userId).input("journeyId", sql.UniqueIdentifier, journeyId)
    .query("UPDATE dbo.JourneyStops SET order_index=order_index+100 WHERE user_id=@userId AND journey_id=@journeyId");
  await tx.request().input("userId", sql.VarChar(36), userId).input("journeyId", sql.UniqueIdentifier, journeyId)
    .query(`;WITH ranked AS (SELECT stop_id,ROW_NUMBER() OVER(ORDER BY order_index)-1 AS new_index FROM dbo.JourneyStops WHERE user_id=@userId AND journey_id=@journeyId)
      UPDATE s SET order_index=r.new_index FROM dbo.JourneyStops s JOIN ranked r ON r.stop_id=s.stop_id WHERE s.user_id=@userId AND s.journey_id=@journeyId`);
  await touchJourney(tx, userId, journeyId);
  return getJourney(tx, userId, journeyId);
}

export async function completeJourney(tx: sql.Transaction, userId: string, journeyId: string, etag: string | null, reactions: Array<{ deliveryId: string; reaction: string; reactionNote?: string | null }>) {
  await lockJourney(tx, userId, journeyId);
  const current = await getJourney(tx, userId, journeyId);
  staleIfMatch(current.rowVersion, etag);
  if (current.detail.status === "CANCELLED" || current.detail.status === "COMPLETED" || current.detail.stops.length === 0) throw new DatesError("INVALID_STATE_TRANSITION", 409, "This journey cannot be completed from its current state.");
  const linked = current.detail.stops.flatMap((stop: Row) => stop.gifts);
  for (const gift of linked) {
    if (gift.status === "GIFTED" && gift.givenAt === current.detail.journeyDate) continue;
    if (gift.status !== "PREPARING" && gift.status !== "ORDERED") throw new DatesError("GIFT_NOT_ELIGIBLE", 409, "Quà tặng không thể được đánh dấu đã trao.");
    const reaction = reactions.find(item => idOf(item.deliveryId) === gift.deliveryId);
    const update = await tx.request().input("userId", sql.VarChar(36), userId).input("deliveryId", sql.UniqueIdentifier, gift.deliveryId)
      .input("date", sql.Date, current.detail.journeyDate).input("reaction", sql.VarChar(16), reaction?.reaction ?? "NEUTRAL")
      .input("note", sql.NVarChar(1000), reaction?.reactionNote ?? null)
      .query("UPDATE dbo.GiftDeliveries SET status='GIFTED',given_at=@date,reaction=@reaction,reaction_note=@note,updated_at=SYSUTCDATETIME() WHERE user_id=@userId AND delivery_id=@deliveryId AND status IN ('PREPARING','ORDERED')");
    if (!update.rowsAffected[0]) throw new DatesError("GIFT_NOT_ELIGIBLE", 409, "The linked gift changed before the journey could be completed.");
  }
  const result = await tx.request().input("userId", sql.VarChar(36), userId).input("journeyId", sql.UniqueIdentifier, journeyId)
    .input("expected", sql.VarBinary(8), current.rowVersion)
    .query("UPDATE dbo.DateJourneys SET status='COMPLETED',updated_at=SYSUTCDATETIME() WHERE user_id=@userId AND journey_id=@journeyId AND row_version=@expected AND status<>'CANCELLED'");
  if (!result.rowsAffected[0]) throw new DatesError("STALE_VERSION", 409, "Cuộc hẹn đã được cập nhật ở nơi khác.");
  return getJourney(tx, userId, journeyId);
}

export async function cancelJourney(tx: sql.Transaction, userId: string, journeyId: string, etag: string | null) {
  return patchJourney(tx, userId, journeyId, etag, { status: "CANCELLED" });
}

export async function getMediaRecord(tx: sql.Transaction, userId: string, mediaId: string) {
  const row = (await tx.request().input("userId", sql.VarChar(36), userId).input("mediaId", sql.UniqueIdentifier, mediaId)
    .query<Row>(`SELECT m.media_id,s.journey_id,m.stop_id,m.media_kind,m.mime_type,m.file_name,m.thumbnail_file_name,m.size_bytes,m.duration_seconds,m.caption,m.sort_order,m.state,m.staged_expires_at
      FROM dbo.JourneyStopMedia m LEFT JOIN dbo.JourneyStops s ON s.user_id=m.user_id AND s.stop_id=m.stop_id
      WHERE m.user_id=@userId AND m.media_id=@mediaId`)).recordset[0];
  if (!row) throw new DatesError("NOT_FOUND", 404, "Không tìm thấy ảnh.");
  return row;
}

export async function patchMedia(tx: sql.Transaction, userId: string, mediaId: string, etag: string | null, patch: { caption?: string | null; sortOrder?: number }) {
  const media = await getMediaRecord(tx, userId, mediaId);
  if (!media.stop_id || !media.journey_id) throw new DatesError("INVALID_STATE_TRANSITION", 409, "Media must be attached before it can be changed.");
  const journeyId = String(media.journey_id);
  await lockJourney(tx, userId, journeyId);
  const journey = await getJourney(tx, userId, journeyId);
  staleIfMatch(journey.rowVersion, etag);
  assertEditable(journey.detail.status);
  const stop = (journey.detail.stops as Row[]).find(item => idOf(item.stopId) === idOf(media.stop_id));
  if (!stop) throw new DatesError("NOT_FOUND", 404, "Stop does not belong to this journey.");

  if (patch.sortOrder !== undefined) {
    const orderedIds = (stop.media as Row[]).slice().sort((a, b) => Number(a.sortOrder) - Number(b.sortOrder))
      .map(item => idOf(item.mediaId));
    const sourceIndex = orderedIds.indexOf(idOf(mediaId));
    if (sourceIndex < 0) throw new DatesError("NOT_FOUND", 404, "Media does not belong to this stop.");
    const [moving] = orderedIds.splice(sourceIndex, 1);
    orderedIds.splice(Math.min(patch.sortOrder, orderedIds.length), 0, moving);
    await tx.request().input("userId", sql.VarChar(36), userId).input("stopId", sql.UniqueIdentifier, media.stop_id)
      .query("UPDATE dbo.JourneyStopMedia SET sort_order=sort_order+10 WHERE user_id=@userId AND stop_id=@stopId AND state='ATTACHED'");
    for (const [sortOrder, orderedMediaId] of orderedIds.entries()) {
      await tx.request().input("userId", sql.VarChar(36), userId).input("stopId", sql.UniqueIdentifier, media.stop_id)
        .input("mediaId", sql.UniqueIdentifier, orderedMediaId).input("sortOrder", sql.TinyInt, sortOrder)
        .query("UPDATE dbo.JourneyStopMedia SET sort_order=@sortOrder WHERE user_id=@userId AND stop_id=@stopId AND media_id=@mediaId AND state='ATTACHED'");
    }
  }
  if (patch.caption !== undefined) {
    await tx.request().input("userId", sql.VarChar(36), userId).input("mediaId", sql.UniqueIdentifier, mediaId)
      .input("stopId", sql.UniqueIdentifier, media.stop_id).input("caption", sql.NVarChar(200), patch.caption)
      .query("UPDATE dbo.JourneyStopMedia SET caption=@caption,updated_at=SYSUTCDATETIME() WHERE user_id=@userId AND media_id=@mediaId AND stop_id=@stopId AND state='ATTACHED'");
  }
  await touchJourney(tx, userId, journeyId);
  return getJourney(tx, userId, journeyId);
}
export async function deleteMedia(tx: sql.Transaction, userId: string, mediaId: string, etag: string | null) {
  const media = await getMediaRecord(tx, userId, mediaId);
  if (!media.stop_id || !media.journey_id) throw new DatesError("INVALID_STATE_TRANSITION", 409, "Media must be attached before it can be deleted.");
  const journeyId = String(media.journey_id);
  await lockJourney(tx, userId, journeyId);
  const journey = await getJourney(tx, userId, journeyId);
  staleIfMatch(journey.rowVersion, etag);
  assertEditable(journey.detail.status);
  await tx.request().input("userId", sql.VarChar(36), userId).input("mediaId", sql.UniqueIdentifier, mediaId).execute("dbo.EnqueueDateMediaCleanup");
  await tx.request().input("userId", sql.VarChar(36), userId).input("mediaId", sql.UniqueIdentifier, mediaId)
    .query("DELETE dbo.JourneyStopMedia WHERE user_id=@userId AND media_id=@mediaId");
  await tx.request().input("userId", sql.VarChar(36), userId).input("stopId", sql.UniqueIdentifier, media.stop_id)
    .query("UPDATE dbo.JourneyStopMedia SET sort_order=sort_order+10 WHERE user_id=@userId AND stop_id=@stopId AND state='ATTACHED'");
  const remainingIds = (journey.detail.stops as Row[]).find(item => idOf(item.stopId) === idOf(media.stop_id))!.media
    .filter((item: Row) => idOf(item.mediaId) !== idOf(mediaId))
    .sort((a: Row, b: Row) => Number(a.sortOrder) - Number(b.sortOrder))
    .map((item: Row) => idOf(item.mediaId));
  for (const [sortOrder, remainingId] of remainingIds.entries()) {
    await tx.request().input("userId", sql.VarChar(36), userId).input("stopId", sql.UniqueIdentifier, media.stop_id)
      .input("mediaId", sql.UniqueIdentifier, remainingId).input("sortOrder", sql.TinyInt, sortOrder)
      .query("UPDATE dbo.JourneyStopMedia SET sort_order=@sortOrder WHERE user_id=@userId AND stop_id=@stopId AND media_id=@mediaId AND state='ATTACHED'");
  }
  await touchJourney(tx, userId, journeyId);
  return getJourney(tx, userId, journeyId);
}
export function etagForJourney(result: Awaited<ReturnType<typeof getJourney>>) { return result.etag; }

