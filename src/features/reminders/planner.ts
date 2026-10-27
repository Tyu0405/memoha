import { randomUUID } from "node:crypto";
import type sql from "mssql";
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
    // Transition unsent pending reminders to SKIPPED
    await tx.request()
      .input("userId", userId)
      .query(`
        UPDATE dbo.ReminderDeliveries
        SET status = 'SKIPPED', updated_at = SYSUTCDATETIME()
        WHERE user_id = @userId AND status = 'PENDING';
      `);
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
    // If reminders disabled, cancel any existing pending
    await tx.request()
      .input("userId", userId)
      .input("eventId", eventId)
      .query(`
        UPDATE dbo.ReminderDeliveries
        SET status = 'SKIPPED', updated_at = SYSUTCDATETIME()
        WHERE user_id = @userId AND event_id = @eventId AND status = 'PENDING';
      `);
    return;
  }

  const event = await getEvent(tx, userId, eventId);
  if (!event || !event.isActive) return;

  const occurrence = nextOccurrence(event.date, now);
  if (!occurrence) return;

  const occurrenceDate = occurrence.date;

  // Cancel pending reminders for obsolete occurrences of this event
  await tx.request()
    .input("userId", userId)
    .input("eventId", eventId)
    .input("occurrenceDate", occurrenceDate)
    .query(`
      DELETE FROM dbo.ReminderDeliveries
      WHERE user_id = @userId AND event_id = @eventId AND status = 'PENDING' AND occurrence_date <> @occurrenceDate;
    `);

  const offsets = [14, 7, 1];
  for (const offset of offsets) {
    const dueAtUtc = calculateDueAtUtc(occurrenceDate, offset);
    if (dueAtUtc > now) {
      const reminderId = randomUUID();
      await tx.request()
        .input("reminderId", reminderId)
        .input("userId", userId)
        .input("eventId", eventId)
        .input("occurrenceDate", occurrenceDate)
        .input("offsetDays", offset)
        .input("dueAtUtc", dueAtUtc)
        .query(`
          IF NOT EXISTS (
            SELECT 1 FROM dbo.ReminderDeliveries
            WHERE event_id = @eventId AND occurrence_date = @occurrenceDate AND offset_days = @offsetDays
          )
          BEGIN
            INSERT INTO dbo.ReminderDeliveries (
              reminder_id, user_id, event_id, occurrence_date, offset_days, status, due_at_utc
            ) VALUES (
              @reminderId, @userId, @eventId, @occurrenceDate, @offsetDays, 'PENDING', @dueAtUtc
            );
          END;
        `);
    }
  }
}

export async function getReminderStatus(
  tx: sql.Transaction,
  userId: string,
  eventId: string,
): Promise<ReminderStatus[]> {
  const res = await tx.request()
    .input("userId", userId)
    .input("eventId", eventId)
    .query(`
      SELECT
        reminder_id,
        event_id,
        CONVERT(varchar(10), occurrence_date, 23) AS occurrence_date,
        offset_days,
        status,
        due_at_utc,
        sent_at_utc
      FROM dbo.ReminderDeliveries
      WHERE user_id = @userId AND event_id = @eventId
      ORDER BY due_at_utc ASC, offset_days DESC
    `);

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
