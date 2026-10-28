import sql from "mssql";
import type { DeliveryStatus, ReminderStatus } from "./types.ts";
import { getEvent, listEvents } from "../events/repository.ts";
import { nextOccurrence } from "../calendar/occurrence.ts";

export function calculateDueAtUtc(occurrenceDateStr: string, offsetDays: number): Date {
  const [y, m, d] = occurrenceDateStr.split("-").map(Number);
  // 08:00 AM VN (UTC+7) = 01:00 AM UTC
  const utcMs = Date.UTC(y, m - 1, d - offsetDays, 1, 0, 0, 0);
  return new Date(utcMs);
}

export async function isServiceRemindersEnabled(
  tx: sql.Transaction,
  userId: string,
): Promise<boolean> {
  const res = await tx.request()
    .input("userId", userId)
    .query<{ service_reminders_enabled: boolean }>(`
      SELECT service_reminders_enabled
      FROM dbo.UserSettings
      WHERE user_id = @userId
    `);

  if (res.recordset.length === 0) return false;
  return Boolean(res.recordset[0].service_reminders_enabled);
}

export async function setServiceReminders(
  tx: sql.Transaction,
  userId: string,
  enabled: boolean,
): Promise<void> {
  await tx.request()
    .input("userId", userId)
    .input("enabled", enabled ? 1 : 0)
    .query(`
      IF EXISTS (SELECT 1 FROM dbo.UserSettings WHERE user_id = @userId)
        UPDATE dbo.UserSettings
        SET service_reminders_enabled = @enabled, updated_at = SYSUTCDATETIME()
        WHERE user_id = @userId;
      ELSE
        INSERT INTO dbo.UserSettings (user_id, service_reminders_enabled)
        VALUES (@userId, @enabled);
    `);

  if (!enabled) {
    await tx.request().input("action", "CANCEL").input("user_id", userId)
      .execute("dbo.ManageReminderDeliveries");
  } else {
    // Reschedule for all active events of this user
    const events = await listEvents(tx, userId);
    const now = new Date();
    for (const e of events) {
      await syncReminders(tx, userId, e.eventId, now);
    }
  }
}

export async function syncReminders(
  tx: sql.Transaction,
  userId: string,
  eventId: string,
  now: Date,
): Promise<void> {
  const enabled = await isServiceRemindersEnabled(tx, userId);
  if (!enabled) {
    await tx.request().input("action", "CANCEL").input("user_id", userId)
      .input("event_id", sql.UniqueIdentifier, eventId).execute("dbo.ManageReminderDeliveries");
    return;
  }

  const event = await getEvent(tx, userId, eventId);
  if (!event || !event.isActive) {
    await tx.request().input("action", "CANCEL").input("user_id", userId)
      .input("event_id", sql.UniqueIdentifier, eventId).execute("dbo.ManageReminderDeliveries");
    return;
  }

  const occurrence = nextOccurrence(event.date, now);
  const occurrenceDate = occurrence?.date ?? null;
  const due = occurrenceDate
    ? [14, 7, 1].map(offset => calculateDueAtUtc(occurrenceDate, offset)).map(date => date > now ? date : null)
    : [null, null, null];
  await tx.request()
    .input("action", "SYNC")
    .input("user_id", userId)
    .input("event_id", sql.UniqueIdentifier, eventId)
    .input("occurrence_date", sql.Date, occurrenceDate)
    .input("due_at_14", sql.DateTime2(3), due[0])
    .input("due_at_7", sql.DateTime2(3), due[1])
    .input("due_at_1", sql.DateTime2(3), due[2])
    .execute("dbo.ManageReminderDeliveries");
}

export async function getReminderStatus(
  tx: sql.Transaction,
  userId: string,
  eventId: string,
): Promise<ReminderStatus[]> {
  const res = await tx.request()
    .input("action", "GET")
    .input("user_id", userId)
    .input("event_id", sql.UniqueIdentifier, eventId)
    .execute("dbo.ManageReminderDeliveries");

  return res.recordset.map(row => ({
    reminderId: row.reminder_id,
    eventId: row.event_id,
    occurrenceDate: row.occurrence_date,
    offsetDays: row.offset_days,
    status: row.status as DeliveryStatus,
    dueAtUtc: new Date(row.due_at_utc),
    sentAtUtc: row.sent_at_utc ? new Date(row.sent_at_utc) : null,
  }));
}
