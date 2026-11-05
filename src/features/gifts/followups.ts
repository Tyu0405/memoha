import type sql from "mssql";
import { listEvents } from "../events/repository.ts";
import { toVnDateString } from "../calendar/occurrence.ts";
import { giftUuid, updateDelivery } from "./canonical.ts";

const fail = (message: string, statusCode = 400) => Object.assign(new Error(message), { statusCode });

export async function listDueGiftFollowups(tx: sql.Transaction, userId: string, now = new Date()) {
  const today = toVnDateString(now);
  const events = await listEvents(tx, userId);
  const links = (await tx.request().input("u", userId).query(`SELECT l.delivery_id,l.event_id FROM dbo.GiftDeliveryEvents l
    JOIN dbo.GiftDeliveries d ON d.user_id=l.user_id AND d.delivery_id=l.delivery_id
    JOIN dbo.GiftItems i ON i.user_id=d.user_id AND i.gift_id=d.gift_id
    WHERE l.user_id=@u AND d.status IN ('IDEA','PREPARING','ORDERED') AND d.is_archived=0 AND i.is_archived=0`)).recordset;
  const byEvent = new Map(events.map(event => [event.eventId.toLowerCase(), event]));
  for (const link of links) {
    const event = byEvent.get(String(link.event_id).toLowerCase());
    if (!event) continue;
    const completed = (await tx.request().input("u", userId).input("e", link.event_id).input("today", today).query(`
      SELECT CONVERT(varchar(10), occurrence_date, 23) occurrence_date
      FROM dbo.EventCompletions WHERE user_id=@u AND event_id=@e AND occurrence_date<CONVERT(date,@today)
    `)).recordset;
    for (const item of completed) {
      const occurrenceDate = String(item.occurrence_date);
      if (event.date.recurrenceType === "ONE_TIME" && occurrenceDate !== event.date.solarDate) continue;
      await tx.request().input("u", userId).input("d", link.delivery_id).input("e", link.event_id).input("date", occurrenceDate)
        .query("IF NOT EXISTS (SELECT 1 FROM dbo.GiftFollowups WITH (UPDLOCK,HOLDLOCK) WHERE user_id=@u AND delivery_id=@d AND event_id=@e AND occurrence_date=@date) INSERT dbo.GiftFollowups(user_id,delivery_id,event_id,occurrence_date) VALUES(@u,@d,@e,@date)");
    }
  }
  const result = await tx.request().input("u", userId).input("today", today).query(`SELECT TOP (50) f.delivery_id,f.event_id,CONVERT(varchar(10),f.occurrence_date,23) occurrence_date,
    i.gift_name_snapshot,d.recipient_name_snapshot,e.title event_title
    FROM dbo.GiftFollowups f JOIN dbo.GiftDeliveries d ON d.user_id=f.user_id AND d.delivery_id=f.delivery_id
    JOIN dbo.GiftItems i ON i.user_id=d.user_id AND i.gift_id=d.gift_id
    JOIN dbo.SchedulesEvents e ON e.user_id=f.user_id AND e.event_id=f.event_id
    WHERE f.user_id=@u AND f.occurrence_date<CONVERT(date,@today)
      AND EXISTS (SELECT 1 FROM dbo.EventCompletions c WHERE c.user_id=f.user_id AND c.event_id=f.event_id AND c.occurrence_date=f.occurrence_date)
      AND f.resolved_at IS NULL AND (f.snooze_until IS NULL OR f.snooze_until<=SYSUTCDATETIME())
      AND d.status IN ('IDEA','PREPARING','ORDERED') AND d.is_archived=0 AND i.is_archived=0
    ORDER BY f.occurrence_date DESC,f.delivery_id`);
  return result.recordset.map(row => ({ deliveryId: row.delivery_id, eventId: row.event_id, occurrenceDate: row.occurrence_date,
    giftName: row.gift_name_snapshot, recipientName: row.recipient_name_snapshot, eventTitle: row.event_title }));
}

export async function actOnGiftFollowup(tx: sql.Transaction, userId: string, deliveryId: string, eventId: string, occurrenceDate: string,
  body: { action: string; givenAt?: string; reaction?: string; reactionNote?: string }) {
  if (!giftUuid.test(deliveryId) || !giftUuid.test(eventId) || !/^\d{4}-\d{2}-\d{2}$/.test(occurrenceDate) || !body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some(key => !["action", "givenAt", "reaction", "reactionNote"].includes(key))) throw fail("Dữ liệu nhắc quà không hợp lệ.");
  if (!["GIFTED", "SNOOZE", "CANCEL_AND_UNLINK"].includes(body.action)) throw fail("Hành động không hợp lệ.");
  const prompt = (await tx.request().input("u", userId).input("d", deliveryId).input("e", eventId).input("date", occurrenceDate)
    .query("SELECT resolved_at FROM dbo.GiftFollowups WITH (UPDLOCK,HOLDLOCK) WHERE user_id=@u AND delivery_id=@d AND event_id=@e AND occurrence_date=@date")).recordset[0];
  if (!prompt) throw fail("Không tìm thấy lời nhắc quà.", 404);
  if (prompt.resolved_at) return { status: "RESOLVED" };
  if (body.action === "GIFTED") {
    await updateDelivery(tx, userId, deliveryId, { status: "GIFTED", givenAt: body.givenAt, reaction: body.reaction, reactionNote: body.reactionNote });
  } else if (body.action === "SNOOZE") {
    await tx.request().input("u", userId).input("d", deliveryId).input("e", eventId).input("date", occurrenceDate)
      .query("UPDATE dbo.GiftFollowups SET snooze_until=DATEADD(hour,48,SYSUTCDATETIME()),updated_at=SYSUTCDATETIME() WHERE user_id=@u AND delivery_id=@d AND event_id=@e AND occurrence_date=@date");
  } else {
    await tx.request().input("u", userId).input("d", deliveryId).query("UPDATE dbo.GiftDeliveries SET status='CANCELLED',updated_at=SYSUTCDATETIME() WHERE user_id=@u AND delivery_id=@d AND status IN ('IDEA','PREPARING','ORDERED')");
    await tx.request().input("u", userId).input("d", deliveryId).input("e", eventId).query("DELETE dbo.GiftFollowups WHERE user_id=@u AND delivery_id=@d AND event_id=@e; DELETE dbo.GiftDeliveryEvents WHERE user_id=@u AND delivery_id=@d AND event_id=@e");
  }
  return { status: body.action };
}
