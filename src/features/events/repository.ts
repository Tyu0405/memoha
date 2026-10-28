import { randomUUID } from "node:crypto";
import type sql from "mssql";
import type { EventCompletion, EventInput, EventModel, EventParticipant } from "./types.ts";
import type { EventDate } from "../calendar/types.ts";
import { syncReminders } from "../reminders/planner.ts";

export async function createEvent(
  tx: sql.Transaction,
  userId: string,
  input: EventInput,
): Promise<EventModel> {
  const eventId = randomUUID();
  const eventType = input.eventType?.trim() || "OTHER";
  const title = input.title.trim();
  const location = input.location?.trim() || null;

  let eventDateSolar: string | null = null;
  let solarMonth: number | null = null;
  let solarDay: number | null = null;
  let lunarMonth: number | null = null;
  let lunarDay: number | null = null;
  let lunarIsLeapMonth = false;

  if (input.date.recurrenceType === "ONE_TIME") {
    eventDateSolar = input.date.solarDate;
  } else if (input.date.recurrenceType === "SOLAR_ANNUAL") {
    solarMonth = input.date.solarMonth;
    solarDay = input.date.solarDay;
  } else if (input.date.recurrenceType === "LUNAR_ANNUAL") {
    lunarMonth = input.date.lunarMonth;
    lunarDay = input.date.lunarDay;
    lunarIsLeapMonth = input.date.lunarIsLeapMonth;
  }

  await tx.request()
    .input("eventId", eventId)
    .input("userId", userId)
    .input("title", title)
    .input("eventType", eventType)
    .input("recurrenceType", input.date.recurrenceType)
    .input("eventDateSolar", eventDateSolar)
    .input("solarMonth", solarMonth)
    .input("solarDay", solarDay)
    .input("lunarMonth", lunarMonth)
    .input("lunarDay", lunarDay)
    .input("lunarIsLeapMonth", lunarIsLeapMonth ? 1 : 0)
    .input("location", location)
    .query(`
      INSERT INTO dbo.SchedulesEvents (
        event_id, user_id, title, event_type, recurrence_type,
        event_date_solar, solar_month, solar_day,
        lunar_month, lunar_day, lunar_is_leap_month,
        location, is_active
      ) VALUES (
        @eventId, @userId, @title, @eventType, @recurrenceType,
        @eventDateSolar, @solarMonth, @solarDay,
        @lunarMonth, @lunarDay, @lunarIsLeapMonth,
        @location, 1
      );
    `);

  if (input.participantRelativeIds && input.participantRelativeIds.length > 0) {
    await setParticipants(tx, userId, eventId, input.participantRelativeIds);
  }

  await syncReminders(tx, userId, eventId, new Date());

  return (await getEvent(tx, userId, eventId))!;
}

export async function setParticipants(
  tx: sql.Transaction,
  userId: string,
  eventId: string,
  relativeIds: string[],
): Promise<void> {
  // Clear existing participants
  await tx.request()
    .input("userId", userId)
    .input("eventId", eventId)
    .query("DELETE FROM dbo.EventParticipants WHERE user_id = @userId AND event_id = @eventId");

  // Insert distinct participants
  const uniqueIds = Array.from(new Set(relativeIds));
  for (const relativeId of uniqueIds) {
    await tx.request()
      .input("userId", userId)
      .input("eventId", eventId)
      .input("relativeId", relativeId)
      .query(`
        INSERT INTO dbo.EventParticipants (user_id, event_id, relative_id)
        VALUES (@userId, @eventId, @relativeId);
      `);
  }
}

export async function getEvent(
  tx: sql.Transaction,
  userId: string,
  eventId: string,
): Promise<EventModel | null> {
  const eventRes = await tx.request()
    .input("userId", userId)
    .input("eventId", eventId)
    .query(`
      SELECT
        event_id, user_id, title, event_type, recurrence_type,
        CONVERT(varchar(10), event_date_solar, 23) AS event_date_solar,
        solar_month, solar_day, lunar_month, lunar_day, lunar_is_leap_month,
        location, is_active, created_at, updated_at
      FROM dbo.SchedulesEvents
      WHERE user_id = @userId AND event_id = @eventId
    `);

  if (eventRes.recordset.length === 0) return null;
  const row = eventRes.recordset[0];

  const partRes = await tx.request()
    .input("userId", userId)
    .input("eventId", eventId)
    .query(`
      SELECT ep.relative_id, r.full_name, r.nickname
      FROM dbo.EventParticipants ep
      INNER JOIN dbo.Relatives r
        ON ep.relative_id = r.relative_id AND ep.user_id = r.user_id
      WHERE ep.user_id = @userId AND ep.event_id = @eventId
      ORDER BY r.full_name ASC
    `);

  const participants: EventParticipant[] = partRes.recordset.map(p => ({
    relativeId: p.relative_id,
    fullName: p.full_name,
    nickname: p.nickname,
  }));

  let date: EventDate;
  if (row.recurrence_type === "ONE_TIME") {
    date = { recurrenceType: "ONE_TIME", solarDate: row.event_date_solar };
  } else if (row.recurrence_type === "SOLAR_ANNUAL") {
    date = { recurrenceType: "SOLAR_ANNUAL", solarMonth: row.solar_month, solarDay: row.solar_day };
  } else {
    date = {
      recurrenceType: "LUNAR_ANNUAL",
      lunarMonth: row.lunar_month,
      lunarDay: row.lunar_day,
      lunarIsLeapMonth: Boolean(row.lunar_is_leap_month),
    };
  }

  return {
    eventId: row.event_id,
    userId: row.user_id,
    title: row.title,
    eventType: row.event_type,
    date,
    location: row.location,
    isActive: Boolean(row.is_active),
    participants,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

export async function listEvents(
  tx: sql.Transaction,
  userId: string,
): Promise<EventModel[]> {
  const res = await tx.request()
    .input("userId", userId)
    .query(`
      SELECT
        e.event_id, e.user_id, e.title, e.event_type, e.recurrence_type,
        CONVERT(varchar(10), e.event_date_solar, 23) AS event_date_solar,
        e.solar_month, e.solar_day, e.lunar_month, e.lunar_day, e.lunar_is_leap_month,
        e.location, e.is_active, e.created_at, e.updated_at,
        p.relative_id, r.full_name, r.nickname
      FROM dbo.SchedulesEvents e
      LEFT JOIN dbo.EventParticipants p ON p.user_id=e.user_id AND p.event_id=e.event_id
      LEFT JOIN dbo.Relatives r ON r.user_id=p.user_id AND r.relative_id=p.relative_id
      WHERE e.user_id = @userId AND e.is_active = 1
      ORDER BY e.created_at DESC, e.event_id, r.full_name
    `);

  const events = new Map<string, EventModel>();
  for (const row of res.recordset) {
    let event = events.get(row.event_id);
    if (!event) {
      let date: EventDate;
      if (row.recurrence_type === "ONE_TIME") date = { recurrenceType: "ONE_TIME", solarDate: row.event_date_solar };
      else if (row.recurrence_type === "SOLAR_ANNUAL") date = { recurrenceType: "SOLAR_ANNUAL", solarMonth: row.solar_month, solarDay: row.solar_day };
      else date = { recurrenceType: "LUNAR_ANNUAL", lunarMonth: row.lunar_month, lunarDay: row.lunar_day, lunarIsLeapMonth: Boolean(row.lunar_is_leap_month) };
      event = {
        eventId: row.event_id,
        userId: row.user_id,
        title: row.title,
        eventType: row.event_type,
        date,
        location: row.location,
        isActive: Boolean(row.is_active),
        participants: [],
        createdAt: new Date(row.created_at),
        updatedAt: new Date(row.updated_at),
      };
      events.set(row.event_id, event);
    }
    if (row.relative_id) event.participants.push({ relativeId: row.relative_id, fullName: row.full_name, nickname: row.nickname });
  }
  return [...events.values()];
}

export async function completeOccurrence(
  tx: sql.Transaction,
  userId: string,
  eventId: string,
  occurrenceDate: string,
): Promise<EventCompletion> {
  const completionId = randomUUID();

  await tx.request()
    .input("completionId", completionId)
    .input("userId", userId)
    .input("eventId", eventId)
    .input("occurrenceDate", occurrenceDate)
    .query(`
      INSERT INTO dbo.EventCompletions (completion_id, user_id, event_id, occurrence_date)
      VALUES (@completionId, @userId, @eventId, @occurrenceDate);
    `);

  return {
    completionId,
    userId,
    eventId,
    occurrenceDate,
    completedAtUtc: new Date(),
  };
}

export async function listEventCompletions(
  tx: sql.Transaction,
  userId: string,
  eventId: string,
): Promise<EventCompletion[]> {
  const res = await tx.request()
    .input("userId", userId)
    .input("eventId", eventId)
    .query(`
      SELECT completion_id, user_id, event_id, CONVERT(varchar(10), occurrence_date, 23) AS occurrence_date, completed_at_utc
      FROM dbo.EventCompletions
      WHERE user_id = @userId AND event_id = @eventId
      ORDER BY occurrence_date DESC
    `);

  return res.recordset.map(row => ({
    completionId: row.completion_id,
    userId: row.user_id,
    eventId: row.event_id,
    occurrenceDate: row.occurrence_date,
    completedAtUtc: new Date(row.completed_at_utc),
  }));
}
