import { randomUUID } from "node:crypto";
import sql from "mssql";
import type { EventCompletion, EventInput, EventModel, EventParticipant } from "./types.ts";
import type { EventDate } from "../calendar/types.ts";
import { syncReminders } from "../reminders/planner.ts";
import { resolveActivityPlace, toRowVersionHex } from "../places/activity-repository.ts";
import { toHex16 } from "./occurrence-place.ts";

export interface CreateEventOptions {
  idempotencyKey?: string | null;
  requestHash?: Buffer | null;
}

export interface CreateEventResult {
  event: EventModel;
  isReplayed?: boolean;
}

function areEventDatesEqual(a: EventDate, b: EventDate): boolean {
  if (a.recurrenceType !== b.recurrenceType) return false;
  if (a.recurrenceType === "ONE_TIME" && b.recurrenceType === "ONE_TIME") {
    return a.solarDate === b.solarDate;
  }
  if (a.recurrenceType === "SOLAR_ANNUAL" && b.recurrenceType === "SOLAR_ANNUAL") {
    return a.solarMonth === b.solarMonth && a.solarDay === b.solarDay;
  }
  if (a.recurrenceType === "LUNAR_ANNUAL" && b.recurrenceType === "LUNAR_ANNUAL") {
    return (
      a.lunarMonth === b.lunarMonth &&
      a.lunarDay === b.lunarDay &&
      Boolean(a.lunarIsLeapMonth) === Boolean(b.lunarIsLeapMonth)
    );
  }
  return false;
}

export async function createEvent(
  tx: sql.Transaction,
  userId: string,
  input: EventInput,
  options?: CreateEventOptions
): Promise<EventModel> {
  const res = await createEventWithReplay(tx, userId, input, options);
  return res.event;
}

export async function createEventWithReplay(
  tx: sql.Transaction,
  userId: string,
  input: EventInput,
  options?: CreateEventOptions
): Promise<CreateEventResult> {
  const creationKey = options?.idempotencyKey?.trim() || null;
  const creationHash = options?.requestHash || null;

  if (creationKey) {
    const replayCheck = await tx
      .request()
      .input("userId", sql.VarChar(36), userId)
      .input("creationKey", sql.UniqueIdentifier, creationKey)
      .query<{ event_id: string; creation_request_hash: Buffer }>(`
        SELECT event_id, creation_request_hash
        FROM dbo.SchedulesEvents WITH (UPDLOCK, HOLDLOCK)
        WHERE user_id = @userId AND creation_key = @creationKey
      `);

    if (replayCheck.recordset.length > 0) {
      const existingRow = replayCheck.recordset[0];
      if (
        creationHash &&
        existingRow.creation_request_hash &&
        Buffer.compare(existingRow.creation_request_hash, creationHash) !== 0
      ) {
        const err = new Error("Khóa yêu cầu trùng lặp với nội dung khác.");
        Object.assign(err, { code: "IDEMPOTENCY_CONFLICT", statusCode: 409 });
        throw err;
      }
      const existingEvent = await getEvent(tx, userId, String(existingRow.event_id));
      return { event: existingEvent!, isReplayed: true };
    }
  }

  const eventId = randomUUID();
  const selected = await tx
    .request()
    .input("userId", sql.VarChar(36), userId)
    .input("eventTypeId", sql.UniqueIdentifier, input.eventTypeId || null)
    .input("seedCode", sql.VarChar(16), input.eventType || null)
    .query<{ event_type_id: string; display_name: string }>(`
      SELECT event_type_id, display_name
      FROM dbo.UserEventTypes WITH (UPDLOCK, HOLDLOCK)
      WHERE user_id = @userId AND ((@eventTypeId IS NOT NULL AND event_type_id = @eventTypeId) OR (@seedCode IS NOT NULL AND seed_code = @seedCode))
    `);

  if (!selected.recordset.length) {
    const error = Object.assign(new Error("Không tìm thấy loại dịp."), { code: "EVENT_TYPE_NOT_FOUND", statusCode: 404 });
    throw error;
  }

  const eventType = selected.recordset[0].display_name;
  const eventTypeId = String(selected.recordset[0].event_type_id);
  const title = input.title.trim();
  let location = input.location?.trim() || null;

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

  // Resolve place if provided
  let placeKind: string | null = null;
  let placeSourceId: string | null = null;
  let placeName: string | null = null;
  let placeAddress: string | null = null;
  let placeCity: string | null = null;
  let placeSnapshotAt: Date | null = null;

  if (input.place) {
    const resolved = await resolveActivityPlace(tx, userId, input.place, "EVENT");
    if (input.date.recurrenceType === "ONE_TIME") {
      placeKind = resolved.source;
      placeSourceId = resolved.sourceId;
      placeName = resolved.snapshot.name;
      placeAddress = resolved.snapshot.address;
      placeCity = resolved.snapshot.city;
      placeSnapshotAt = new Date(resolved.snapshot.capturedAt);
      location = resolved.snapshot.name;
    } else {
      // Recurring: will be inserted into dbo.EventOccurrencePlaces below
    }
  }

  await tx
    .request()
    .input("eventId", sql.UniqueIdentifier, eventId)
    .input("userId", sql.VarChar(36), userId)
    .input("title", sql.NVarChar(255), title)
    .input("eventType", sql.NVarChar(64), eventType)
    .input("eventTypeId", sql.UniqueIdentifier, eventTypeId)
    .input("recurrenceType", sql.VarChar(16), input.date.recurrenceType)
    .input("eventDateSolar", sql.Date, eventDateSolar)
    .input("solarMonth", sql.TinyInt, solarMonth)
    .input("solarDay", sql.TinyInt, solarDay)
    .input("lunarMonth", sql.TinyInt, lunarMonth)
    .input("lunarDay", sql.TinyInt, lunarDay)
    .input("lunarIsLeapMonth", sql.Bit, lunarIsLeapMonth ? 1 : 0)
    .input("location", sql.NVarChar(255), location)
    .input("placeKind", sql.VarChar(8), placeKind)
    .input("placeSourceId", sql.UniqueIdentifier, placeSourceId)
    .input("placeName", sql.NVarChar(255), placeName)
    .input("placeAddress", sql.NVarChar(500), placeAddress)
    .input("placeCity", sql.NVarChar(120), placeCity)
    .input("placeSnapshotAt", sql.DateTime2(3), placeSnapshotAt)
    .input("creationKey", sql.UniqueIdentifier, creationKey)
    .input("creationHash", sql.VarBinary(32), creationHash)
    .query(`
      INSERT INTO dbo.SchedulesEvents (
        event_id, user_id, title, event_type, event_type_id, recurrence_type,
        event_date_solar, solar_month, solar_day,
        lunar_month, lunar_day, lunar_is_leap_month,
        location, is_active,
        place_source_kind, place_source_id,
        place_name_snapshot, place_address_snapshot, place_city_snapshot, place_snapshot_at,
        creation_key, creation_request_hash
      ) VALUES (
        @eventId, @userId, @title, @eventType, @eventTypeId, @recurrenceType,
        @eventDateSolar, @solarMonth, @solarDay,
        @lunarMonth, @lunarDay, @lunarIsLeapMonth,
        @location, 1,
        @placeKind, @placeSourceId,
        @placeName, @placeAddress, @placeCity, @placeSnapshotAt,
        @creationKey, @creationHash
      );
    `);

  // If recurring event had place specified for occurrenceDate, insert into EventOccurrencePlaces
  if (input.place && input.date.recurrenceType !== "ONE_TIME" && input.occurrenceDate) {
    const resolved = await resolveActivityPlace(tx, userId, input.place, "EVENT");
    await tx
      .request()
      .input("userId", sql.VarChar(36), userId)
      .input("eventId", sql.UniqueIdentifier, eventId)
      .input("occurrenceDate", sql.Date, input.occurrenceDate)
      .input("kind", sql.VarChar(8), resolved.source)
      .input("sourceId", sql.UniqueIdentifier, resolved.sourceId)
      .input("name", sql.NVarChar(255), resolved.snapshot.name)
      .input("address", sql.NVarChar(500), resolved.snapshot.address)
      .input("city", sql.NVarChar(120), resolved.snapshot.city)
      .input("snapshotAt", sql.DateTime2(3), new Date(resolved.snapshot.capturedAt))
      .query(`
        INSERT INTO dbo.EventOccurrencePlaces (
          user_id, event_id, occurrence_date,
          place_source_kind, place_source_id,
          place_name_snapshot, place_address_snapshot, place_city_snapshot, place_snapshot_at,
          created_at, updated_at
        ) VALUES (
          @userId, @eventId, @occurrenceDate,
          @kind, @sourceId, @name, @address, @city, @snapshotAt,
          SYSUTCDATETIME(), SYSUTCDATETIME()
        );
      `);
  }

  if (
    (input.participantRelativeIds && input.participantRelativeIds.length > 0) ||
    (input.specialPersonRelativeIds && input.specialPersonRelativeIds.length > 0)
  ) {
    await setParticipants(
      tx,
      userId,
      eventId,
      input.participantRelativeIds || [],
      input.specialPersonRelativeIds || []
    );
  }

  await syncReminders(tx, userId, eventId, new Date());

  const event = (await getEvent(tx, userId, eventId))!;
  return { event, isReplayed: false };
}

export async function updateEvent(
  tx: sql.Transaction,
  userId: string,
  eventId: string,
  input: EventInput
): Promise<EventModel | null> {
  const existingRes = await tx
    .request()
    .input("userId", sql.VarChar(36), userId)
    .input("eventId", sql.UniqueIdentifier, eventId)
    .query(`
      SELECT
        event_id, recurrence_type,
        CONVERT(varchar(10), event_date_solar, 23) AS event_date_solar,
        solar_month, solar_day, lunar_month, lunar_day, lunar_is_leap_month,
        location, place_source_kind, place_name_snapshot, place_address_snapshot, place_city_snapshot, place_snapshot_at,
        activity_version
      FROM dbo.SchedulesEvents WITH (UPDLOCK, HOLDLOCK)
      WHERE user_id = @userId AND event_id = @eventId AND is_active = 1
    `);

  if (!existingRes.recordset.length) return null;
  const current = existingRes.recordset[0];

  let currentDate: EventDate;
  if (current.recurrence_type === "ONE_TIME") {
    currentDate = { recurrenceType: "ONE_TIME", solarDate: current.event_date_solar };
  } else if (current.recurrence_type === "SOLAR_ANNUAL") {
    currentDate = { recurrenceType: "SOLAR_ANNUAL", solarMonth: current.solar_month, solarDay: current.solar_day };
  } else {
    currentDate = {
      recurrenceType: "LUNAR_ANNUAL",
      lunarMonth: current.lunar_month,
      lunarDay: current.lunar_day,
      lunarIsLeapMonth: Boolean(current.lunar_is_leap_month),
    };
  }

  // Recurrence & Date edit guard:
  // If date or recurrence is changing, check if overrides exist in EventOccurrencePlaces
  if (!areEventDatesEqual(currentDate, input.date)) {
    const overrideCountRes = await tx
      .request()
      .input("userId", sql.VarChar(36), userId)
      .input("eventId", sql.UniqueIdentifier, eventId)
      .query<{ cnt: number }>(`
        SELECT COUNT(*) AS cnt
        FROM dbo.EventOccurrencePlaces
        WHERE user_id = @userId AND event_id = @eventId
      `);

    if (overrideCountRes.recordset[0].cnt > 0) {
      const err = new Error("Không thể thay đổi ngày hoặc kiểu lặp của sự kiện khi đã có địa điểm riêng cho các kỳ.");
      Object.assign(err, { code: "OCCURRENCE_PLACE_CONFLICT", statusCode: 409 });
      throw err;
    }
  }

  // Location / Place field conflict guard
  if (input.place === undefined) {
    if (current.recurrence_type === "ONE_TIME" && current.place_source_kind) {
      if (input.location !== undefined && input.location !== current.location) {
        const err = new Error("Sự kiện đã gắn địa điểm, không thể sửa trực tiếp vị trí mà không gỡ hoặc chọn lại địa điểm.");
        Object.assign(err, { code: "PLACE_FIELD_CONFLICT", statusCode: 400 });
        throw err;
      }
    } else if (current.recurrence_type !== "ONE_TIME") {
      if (input.location !== undefined && input.location !== current.location) {
        const err = new Error("Không thể thay đổi vị trí tự do cho sự kiện lặp. Vui lòng chọn địa điểm cho từng kỳ.");
        Object.assign(err, { code: "PLACE_FIELD_CONFLICT", statusCode: 400 });
        throw err;
      }
    }
  }

  const selected = await tx
    .request()
    .input("userId", sql.VarChar(36), userId)
    .input("eventTypeId", sql.UniqueIdentifier, input.eventTypeId || null)
    .input("seedCode", sql.VarChar(16), input.eventType || null)
    .query<{ event_type_id: string; display_name: string }>(`
      SELECT event_type_id, display_name
      FROM dbo.UserEventTypes WITH (UPDLOCK, HOLDLOCK)
      WHERE user_id = @userId AND ((@eventTypeId IS NOT NULL AND event_type_id = @eventTypeId) OR (@seedCode IS NOT NULL AND seed_code = @seedCode))
    `);

  if (!selected.recordset.length) {
    throw Object.assign(new Error("Không tìm thấy loại dịp."), { code: "EVENT_TYPE_NOT_FOUND", statusCode: 404 });
  }

  const eventType = selected.recordset[0].display_name;
  const eventTypeId = String(selected.recordset[0].event_type_id);
  const title = input.title.trim();
  let location = input.location !== undefined ? (input.location?.trim() || null) : current.location;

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

  // Handle place update if provided
  let updatePlaceClause = "";
  const req = tx.request()
    .input("eventId", sql.UniqueIdentifier, eventId)
    .input("userId", sql.VarChar(36), userId)
    .input("title", sql.NVarChar(255), title)
    .input("eventType", sql.NVarChar(64), eventType)
    .input("eventTypeId", sql.UniqueIdentifier, eventTypeId)
    .input("recurrenceType", sql.VarChar(16), input.date.recurrenceType)
    .input("eventDateSolar", sql.Date, eventDateSolar)
    .input("solarMonth", sql.TinyInt, solarMonth)
    .input("solarDay", sql.TinyInt, solarDay)
    .input("lunarMonth", sql.TinyInt, lunarMonth)
    .input("lunarDay", sql.TinyInt, lunarDay)
    .input("lunarIsLeapMonth", sql.Bit, lunarIsLeapMonth ? 1 : 0);

  if (input.place !== undefined) {
    if (input.place === null) {
      if (input.date.recurrenceType === "ONE_TIME") {
        updatePlaceClause = `, place_source_kind = NULL, place_source_id = NULL,
          place_name_snapshot = NULL, place_address_snapshot = NULL, place_city_snapshot = NULL, place_snapshot_at = NULL,
          location = NULL`;
        location = null;
      }
    } else {
      const resolved = await resolveActivityPlace(tx, userId, input.place, "EVENT");
      if (input.date.recurrenceType === "ONE_TIME") {
        req.input("placeKind", sql.VarChar(8), resolved.source);
        req.input("placeSourceId", sql.UniqueIdentifier, resolved.sourceId);
        req.input("placeName", sql.NVarChar(255), resolved.snapshot.name);
        req.input("placeAddress", sql.NVarChar(500), resolved.snapshot.address);
        req.input("placeCity", sql.NVarChar(120), resolved.snapshot.city);
        req.input("placeSnapshotAt", sql.DateTime2(3), new Date(resolved.snapshot.capturedAt));
        updatePlaceClause = `, place_source_kind = @placeKind, place_source_id = @placeSourceId,
          place_name_snapshot = @placeName, place_address_snapshot = @placeAddress, place_city_snapshot = @placeCity, place_snapshot_at = @placeSnapshotAt,
          location = @placeName`;
        location = resolved.snapshot.name;
      } else if (input.occurrenceDate) {
        // Upsert into EventOccurrencePlaces
        await tx
          .request()
          .input("userId", sql.VarChar(36), userId)
          .input("eventId", sql.UniqueIdentifier, eventId)
          .input("occurrenceDate", sql.Date, input.occurrenceDate)
          .input("kind", sql.VarChar(8), resolved.source)
          .input("sourceId", sql.UniqueIdentifier, resolved.sourceId)
          .input("name", sql.NVarChar(255), resolved.snapshot.name)
          .input("address", sql.NVarChar(500), resolved.snapshot.address)
          .input("city", sql.NVarChar(120), resolved.snapshot.city)
          .input("snapshotAt", sql.DateTime2(3), new Date(resolved.snapshot.capturedAt))
          .query(`
            IF EXISTS (SELECT 1 FROM dbo.EventOccurrencePlaces WHERE user_id = @userId AND event_id = @eventId AND occurrence_date = @occurrenceDate)
            BEGIN
              UPDATE dbo.EventOccurrencePlaces
              SET place_source_kind = @kind, place_source_id = @sourceId,
                  place_name_snapshot = @name, place_address_snapshot = @address, place_city_snapshot = @city, place_snapshot_at = @snapshotAt,
                  updated_at = SYSUTCDATETIME()
              WHERE user_id = @userId AND event_id = @eventId AND occurrence_date = @occurrenceDate;
            END
            ELSE
            BEGIN
              INSERT INTO dbo.EventOccurrencePlaces (
                user_id, event_id, occurrence_date,
                place_source_kind, place_source_id,
                place_name_snapshot, place_address_snapshot, place_city_snapshot, place_snapshot_at,
                created_at, updated_at
              ) VALUES (
                @userId, @eventId, @occurrenceDate,
                @kind, @sourceId, @name, @address, @city, @snapshotAt,
                SYSUTCDATETIME(), SYSUTCDATETIME()
              );
            END
          `);
      }
    }
  }

  req.input("location", sql.NVarChar(255), location);

  await req.query(`
    UPDATE dbo.SchedulesEvents SET
      title = @title, event_type = @eventType, event_type_id = @eventTypeId,
      recurrence_type = @recurrenceType, event_date_solar = @eventDateSolar,
      solar_month = @solarMonth, solar_day = @solarDay,
      lunar_month = @lunarMonth, lunar_day = @lunarDay, lunar_is_leap_month = @lunarIsLeapMonth,
      location = @location, updated_at = SYSUTCDATETIME()
      ${updatePlaceClause}
    WHERE user_id = @userId AND event_id = @eventId;
  `);

  if (input.participantRelativeIds || input.specialPersonRelativeIds) {
    await setParticipants(
      tx,
      userId,
      eventId,
      input.participantRelativeIds || [],
      input.specialPersonRelativeIds || []
    );
  }

  await syncReminders(tx, userId, eventId, new Date());
  return await getEvent(tx, userId, eventId);
}

export async function setParticipants(
  tx: sql.Transaction,
  userId: string,
  eventId: string,
  relativeIds: string[],
  specialIds: string[] = []
): Promise<void> {
  const regularIds = Array.from(new Set(relativeIds));
  const specialPersonIds = Array.from(new Set(specialIds));
  const allIds = Array.from(new Set([...regularIds, ...specialPersonIds]));

  for (const relativeId of allIds) {
    const active = await tx
      .request()
      .input("userId", userId)
      .input("relativeId", relativeId)
      .query("SELECT 1 FROM dbo.Relatives WITH (UPDLOCK, HOLDLOCK) WHERE user_id = @userId AND relative_id = @relativeId AND is_hidden = 0");
    if (!active.recordset.length) {
      throw Object.assign(new Error("Người thân không tồn tại hoặc đã ẩn."), { statusCode: 400 });
    }
  }

  const current = await tx
    .request()
    .input("userId", userId)
    .input("eventId", eventId)
    .query("SELECT relative_id FROM dbo.EventParticipants WITH (UPDLOCK, HOLDLOCK) WHERE user_id = @userId AND event_id = @eventId");

  for (const row of current.recordset) {
    if (!allIds.some((id) => id.toLowerCase() === String(row.relative_id).toLowerCase())) {
      await tx
        .request()
        .input("user_id", userId)
        .input("event_id", eventId)
        .input("relative_id", row.relative_id)
        .execute("dbo.UnlinkLegacyEventGift");
      await tx
        .request()
        .input("userId", userId)
        .input("eventId", eventId)
        .input("relativeId", row.relative_id)
        .query(`
          DELETE f FROM dbo.GiftFollowups f JOIN dbo.GiftDeliveries d ON d.user_id = f.user_id AND d.delivery_id = f.delivery_id
            WHERE f.user_id = @userId AND f.event_id = @eventId AND d.relative_id = @relativeId;
          DELETE dbo.GiftDeliveryEvents WHERE user_id = @userId AND event_id = @eventId AND relative_id = @relativeId;
        `);
      await tx
        .request()
        .input("userId", userId)
        .input("eventId", eventId)
        .input("relativeId", row.relative_id)
        .query("DELETE dbo.EventParticipants WHERE user_id = @userId AND event_id = @eventId AND relative_id = @relativeId");
    }
  }

  for (const relativeId of allIds) {
    const isSpecial = specialPersonIds.some((id) => id.toLowerCase() === relativeId.toLowerCase()) ? 1 : 0;
    const exists = current.recordset.some((row) => String(row.relative_id).toLowerCase() === relativeId.toLowerCase());
    if (exists) {
      await tx
        .request()
        .input("userId", userId)
        .input("eventId", eventId)
        .input("relativeId", relativeId)
        .input("isSpecial", sql.Bit, isSpecial)
        .query("UPDATE dbo.EventParticipants SET is_special = @isSpecial WHERE user_id = @userId AND event_id = @eventId AND relative_id = @relativeId");
    } else {
      await tx
        .request()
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
  eventId: string
): Promise<EventModel | null> {
  const eventRes = await tx
    .request()
    .input("userId", userId)
    .input("eventId", eventId)
    .query(`
      SELECT
        event_id, user_id, title, event_type, event_type_id, recurrence_type,
        CONVERT(varchar(10), event_date_solar, 23) AS event_date_solar,
        solar_month, solar_day, lunar_month, lunar_day, lunar_is_leap_month,
        location, is_active, created_at, updated_at,
        place_source_kind, place_source_id,
        place_name_snapshot, place_address_snapshot, place_city_snapshot, place_snapshot_at,
        activity_version
      FROM dbo.SchedulesEvents
      WHERE user_id = @userId AND event_id = @eventId
    `);

  if (eventRes.recordset.length === 0) return null;
  const row = eventRes.recordset[0];

  const partRes = await tx
    .request()
    .input("userId", userId)
    .input("eventId", eventId)
    .query(`
      SELECT ep.relative_id, r.full_name, r.nickname, ep.is_special
      FROM dbo.EventParticipants ep
      INNER JOIN dbo.Relatives r
        ON ep.relative_id = r.relative_id AND ep.user_id = r.user_id
      WHERE ep.user_id = @userId AND ep.event_id = @eventId AND r.is_hidden = 0
      ORDER BY r.full_name ASC
    `);

  const participants: EventParticipant[] = [];
  const specialPersons: EventParticipant[] = [];
  for (const p of partRes.recordset) {
    const participant: EventParticipant = { relativeId: p.relative_id, fullName: p.full_name, nickname: p.nickname };
    if (p.is_special) {
      participant.isSpecial = true;
      specialPersons.push(participant);
    } else {
      participants.push(participant);
    }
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

  let place: import("../places/activity-types.ts").SavedActivityPlace | null = null;
  if (row.recurrence_type === "ONE_TIME" && row.place_source_kind && row.place_name_snapshot) {
    place = {
      source: row.place_source_kind,
      sourceId: String(row.place_source_id).toLowerCase(),
      snapshot: {
        name: row.place_name_snapshot,
        address: row.place_address_snapshot || null,
        city: row.place_city_snapshot || null,
        capturedAt: new Date(row.place_snapshot_at).toISOString(),
      },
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
    place,
    version: toHex16(row.activity_version),
  };
}

export async function listEvents(
  tx: sql.Transaction,
  userId: string
): Promise<EventModel[]> {
  const res = await tx
    .request()
    .input("userId", userId)
    .query(`
      SELECT
        e.event_id, e.user_id, e.title, e.event_type, e.event_type_id, e.recurrence_type,
        CONVERT(varchar(10), e.event_date_solar, 23) AS event_date_solar,
        e.solar_month, e.solar_day, e.lunar_month, e.lunar_day, e.lunar_is_leap_month,
        e.location, e.is_active, e.created_at, e.updated_at,
        e.place_source_kind, e.place_source_id,
        e.place_name_snapshot, e.place_address_snapshot, e.place_city_snapshot, e.place_snapshot_at,
        e.activity_version,
        p.relative_id, r.full_name, r.nickname, p.is_special
      FROM dbo.SchedulesEvents e
      LEFT JOIN dbo.EventParticipants p ON p.user_id = e.user_id AND p.event_id = e.event_id
      LEFT JOIN dbo.Relatives r ON r.user_id = p.user_id AND r.relative_id = p.relative_id AND r.is_hidden = 0
      WHERE e.user_id = @userId AND e.is_active = 1
      ORDER BY e.created_at DESC, e.event_id, r.full_name
    `);

  const events = new Map<string, EventModel>();
  for (const row of res.recordset) {
    let event = events.get(row.event_id);
    if (!event) {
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

      let place: import("../places/activity-types.ts").SavedActivityPlace | null = null;
      if (row.recurrence_type === "ONE_TIME" && row.place_source_kind && row.place_name_snapshot) {
        place = {
          source: row.place_source_kind,
          sourceId: String(row.place_source_id).toLowerCase(),
          snapshot: {
            name: row.place_name_snapshot,
            address: row.place_address_snapshot || null,
            city: row.place_city_snapshot || null,
            capturedAt: new Date(row.place_snapshot_at).toISOString(),
          },
        };
      }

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
        place,
        version: toHex16(row.activity_version),
      };
      events.set(row.event_id, event);
    }
    if (row.relative_id && row.full_name) {
      const participant: EventParticipant = { relativeId: row.relative_id, fullName: row.full_name, nickname: row.nickname };
      if (row.is_special) {
        participant.isSpecial = true;
        event.specialPersons!.push(participant);
      } else {
        event.participants.push(participant);
      }
    }
  }
  return [...events.values()];
}

export async function deleteEvent(tx: sql.Transaction, userId: string, eventId: string): Promise<boolean> {
  const exists = await tx
    .request()
    .input("userId", userId)
    .input("eventId", eventId)
    .query("SELECT 1 AS ok FROM dbo.SchedulesEvents WITH (UPDLOCK, HOLDLOCK) WHERE user_id = @userId AND event_id = @eventId");
  if (!exists.recordset.length) return false;
  await tx.request().input("user_id", userId).input("event_id", eventId).execute("dbo.DeleteEvent");
  return true;
}

export async function completeOccurrence(
  tx: sql.Transaction,
  userId: string,
  eventId: string,
  occurrenceDate: string
): Promise<EventCompletion> {
  const completionId = randomUUID();

  await tx
    .request()
    .input("completionId", completionId)
    .input("userId", userId)
    .input("eventId", eventId)
    .input("occurrenceDate", occurrenceDate)
    .query(`
      INSERT INTO dbo.EventCompletions (completion_id, user_id, event_id, occurrence_date, completed_at_utc)
      VALUES (@completionId, @userId, @eventId, @occurrenceDate, SYSUTCDATETIME());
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
  eventId: string
): Promise<EventCompletion[]> {
  const res = await tx
    .request()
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
