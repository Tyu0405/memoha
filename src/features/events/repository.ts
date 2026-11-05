import { randomUUID } from "node:crypto";
import sql from "mssql";
import type { EventCompletion, EventInput, EventModel, EventParticipant } from "./types.ts";
import type { EventDate } from "../calendar/types.ts";
import { syncReminders } from "../reminders/planner.ts";

export async function createEvent(
  tx: sql.Transaction,
  userId: string,
  input: EventInput,
): Promise<EventModel> {
  const eventId = randomUUID();
  const selected = await tx.request().input("userId", sql.VarChar(36), userId)
    .input("eventTypeId", sql.UniqueIdentifier, input.eventTypeId || null)
    .input("seedCode", sql.VarChar(16), input.eventType || null)
    .query<{ event_type_id: string; display_name: string }>(`SELECT event_type_id,display_name FROM dbo.UserEventTypes WITH (UPDLOCK,HOLDLOCK)
      WHERE user_id=@userId AND ((@eventTypeId IS NOT NULL AND event_type_id=@eventTypeId) OR (@seedCode IS NOT NULL AND seed_code=@seedCode))`);
  if (!selected.recordset.length) {
    const error = Object.assign(new Error("Không tìm thấy loại dịp."), { code: "EVENT_TYPE_NOT_FOUND", statusCode: 404 });
    throw error;
  }
  const eventType = selected.recordset[0].display_name;
  const eventTypeId = String(selected.recordset[0].event_type_id);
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
    .input("eventTypeId", sql.UniqueIdentifier, eventTypeId)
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
        event_id, user_id, title, event_type, event_type_id, recurrence_type,
        event_date_solar, solar_month, solar_day,
        lunar_month, lunar_day, lunar_is_leap_month,
        location, is_active
      ) VALUES (
        @eventId, @userId, @title, @eventType, @eventTypeId, @recurrenceType,
        @eventDateSolar, @solarMonth, @solarDay,
        @lunarMonth, @lunarDay, @lunarIsLeapMonth,
        @location, 1
      );
    `);

  if ((input.participantRelativeIds && input.participantRelativeIds.length > 0) || (input.specialPersonRelativeIds && input.specialPersonRelativeIds.length > 0)) {
    await setParticipants(tx, userId, eventId, input.participantRelativeIds || [], input.specialPersonRelativeIds || []);
  }

  await syncReminders(tx, userId, eventId, new Date());

  return (await getEvent(tx, userId, eventId))!;
}

export async function updateEvent(
  tx: sql.Transaction,
  userId: string,
  eventId: string,
  input: EventInput,
): Promise<EventModel | null> {
  const existing = await tx.request().input("userId", userId).input("eventId", eventId)
    .query("SELECT event_id FROM dbo.SchedulesEvents WITH (UPDLOCK,HOLDLOCK) WHERE user_id=@userId AND event_id=@eventId AND is_active=1");
  if (!existing.recordset.length) return null;

  const selected = await tx.request().input("userId", sql.VarChar(36), userId)
    .input("eventTypeId", sql.UniqueIdentifier, input.eventTypeId || null)
    .input("seedCode", sql.VarChar(16), input.eventType || null)
    .query<{ event_type_id: string; display_name: string }>(`SELECT event_type_id,display_name FROM dbo.UserEventTypes WITH (UPDLOCK,HOLDLOCK)
      WHERE user_id=@userId AND ((@eventTypeId IS NOT NULL AND event_type_id=@eventTypeId) OR (@seedCode IS NOT NULL AND seed_code=@seedCode))`);
  if (!selected.recordset.length) {
    throw Object.assign(new Error("Không tìm thấy loại dịp."), { code: "EVENT_TYPE_NOT_FOUND", statusCode: 404 });
  }
  const eventType = selected.recordset[0].display_name;
  const eventTypeId = String(selected.recordset[0].event_type_id);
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
    .input("eventTypeId", sql.UniqueIdentifier, eventTypeId)
    .input("recurrenceType", input.date.recurrenceType)
    .input("eventDateSolar", eventDateSolar)
    .input("solarMonth", solarMonth)
    .input("solarDay", solarDay)
    .input("lunarMonth", lunarMonth)
    .input("lunarDay", lunarDay)
    .input("lunarIsLeapMonth", lunarIsLeapMonth ? 1 : 0)
    .input("location", location)
    .query(`
      UPDATE dbo.SchedulesEvents SET
        title=@title, event_type=@eventType, event_type_id=@eventTypeId,
        recurrence_type=@recurrenceType, event_date_solar=@eventDateSolar,
        solar_month=@solarMonth, solar_day=@solarDay,
        lunar_month=@lunarMonth, lunar_day=@lunarDay, lunar_is_leap_month=@lunarIsLeapMonth,
        location=@location, updated_at=SYSUTCDATETIME()
      WHERE user_id=@userId AND event_id=@eventId;
    `);

  if (input.participantRelativeIds || input.specialPersonRelativeIds) {
    await setParticipants(tx, userId, eventId, input.participantRelativeIds || [], input.specialPersonRelativeIds || []);
  }

  await syncReminders(tx, userId, eventId, new Date());
  return await getEvent(tx, userId, eventId);
}

export async function setParticipants(
  tx: sql.Transaction,
  userId: string,
  eventId: string,
  relativeIds: string[],
  specialIds: string[] = [],
): Promise<void> {
  const regularIds = Array.from(new Set(relativeIds));
  const specialPersonIds = Array.from(new Set(specialIds));
  const allIds = Array.from(new Set([...regularIds, ...specialPersonIds]));
  for (const relativeId of allIds) {
    const active = await tx.request().input("userId", userId).input("relativeId", relativeId)
      .query("SELECT 1 FROM dbo.Relatives WITH (UPDLOCK,HOLDLOCK) WHERE user_id=@userId AND relative_id=@relativeId AND is_hidden=0");
    if (!active.recordset.length) throw Object.assign(new Error("Người thân không tồn tại hoặc đã ẩn."), { statusCode: 400 });
  }
  const current = await tx.request().input("userId", userId).input("eventId", eventId)
    .query("SELECT relative_id FROM dbo.EventParticipants WITH (UPDLOCK,HOLDLOCK) WHERE user_id=@userId AND event_id=@eventId");
  for (const row of current.recordset) if (!allIds.some(id => id.toLowerCase() === String(row.relative_id).toLowerCase())) {
    await tx.request().input("user_id", userId).input("event_id", eventId).input("relative_id", row.relative_id).execute("dbo.UnlinkLegacyEventGift");
    await tx.request().input("userId", userId).input("eventId", eventId).input("relativeId", row.relative_id).query(`
      DELETE f FROM dbo.GiftFollowups f JOIN dbo.GiftDeliveries d ON d.user_id=f.user_id AND d.delivery_id=f.delivery_id
        WHERE f.user_id=@userId AND f.event_id=@eventId AND d.relative_id=@relativeId;
      DELETE dbo.GiftDeliveryEvents WHERE user_id=@userId AND event_id=@eventId AND relative_id=@relativeId;`);
    await tx.request().input("userId", userId).input("eventId", eventId).input("relativeId", row.relative_id)
      .query("DELETE dbo.EventParticipants WHERE user_id=@userId AND event_id=@eventId AND relative_id=@relativeId");
  }
  for (const relativeId of allIds) {
    const isSpecial = specialPersonIds.some(id => id.toLowerCase() === relativeId.toLowerCase()) ? 1 : 0;
    const exists = current.recordset.some(row => String(row.relative_id).toLowerCase() === relativeId.toLowerCase());
    if (exists) {
      await tx.request()
        .input("userId", userId)
        .input("eventId", eventId)
        .input("relativeId", relativeId)
        .input("isSpecial", sql.Bit, isSpecial)
        .query("UPDATE dbo.EventParticipants SET is_special=@isSpecial WHERE user_id=@userId AND event_id=@eventId AND relative_id=@relativeId");
    } else {
      await tx.request()
        .input("userId", userId)
        .input("eventId", eventId)
        .input("relativeId", relativeId)
        .input("isSpecial", sql.Bit, isSpecial)
        .query(`
          INSERT INTO dbo.EventParticipants (user_id, event_id, relative_id, is_special)
          VALUES (@userId, @eventId, @relativeId, @isSpecial);
        `);
    }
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
        event_id, user_id, title, event_type, event_type_id, recurrence_type,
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
      SELECT ep.relative_id, r.full_name, r.nickname, ep.is_special
      FROM dbo.EventParticipants ep
      INNER JOIN dbo.Relatives r
        ON ep.relative_id = r.relative_id AND ep.user_id = r.user_id
      WHERE ep.user_id = @userId AND ep.event_id = @eventId AND r.is_hidden=0
      ORDER BY r.full_name ASC
    `);

  const participants: EventParticipant[] = [];
  const specialPersons: EventParticipant[] = [];
  for (const p of partRes.recordset) {
    const participant: EventParticipant = { relativeId: p.relative_id, fullName: p.full_name, nickname: p.nickname };
    if (p.is_special) { participant.isSpecial = true; specialPersons.push(participant); }
    else participants.push(participant);
  }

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
    eventTypeId: row.event_type_id ? String(row.event_type_id) : null,
    date,
    location: row.location,
    isActive: Boolean(row.is_active),
    participants,
    specialPersons,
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
        e.event_id, e.user_id, e.title, e.event_type, e.event_type_id, e.recurrence_type,
        CONVERT(varchar(10), e.event_date_solar, 23) AS event_date_solar,
        e.solar_month, e.solar_day, e.lunar_month, e.lunar_day, e.lunar_is_leap_month,
        e.location, e.is_active, e.created_at, e.updated_at,
        p.relative_id, r.full_name, r.nickname, p.is_special
      FROM dbo.SchedulesEvents e
      LEFT JOIN dbo.EventParticipants p ON p.user_id=e.user_id AND p.event_id=e.event_id
      LEFT JOIN dbo.Relatives r ON r.user_id=p.user_id AND r.relative_id=p.relative_id AND r.is_hidden=0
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
        eventTypeId: row.event_type_id ? String(row.event_type_id) : null,
        date,
        location: row.location,
        isActive: Boolean(row.is_active),
        participants: [],
        specialPersons: [],
        createdAt: new Date(row.created_at),
        updatedAt: new Date(row.updated_at),
      };
      events.set(row.event_id, event);
    }
    if (row.relative_id && row.full_name) {
      const participant: EventParticipant = { relativeId: row.relative_id, fullName: row.full_name, nickname: row.nickname };
      if (row.is_special) { participant.isSpecial = true; event.specialPersons!.push(participant); }
      else event.participants.push(participant);
    }
  }
  return [...events.values()];
}

export async function deleteEvent(tx: sql.Transaction, userId: string, eventId: string): Promise<boolean> {
  const exists = await tx.request().input("userId", userId).input("eventId", eventId)
    .query("SELECT 1 AS ok FROM dbo.SchedulesEvents WITH (UPDLOCK,HOLDLOCK) WHERE user_id=@userId AND event_id=@eventId");
  if (!exists.recordset.length) return false;
  await tx.request().input("user_id", userId).input("event_id", eventId).execute("dbo.DeleteEvent");
  return true;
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
