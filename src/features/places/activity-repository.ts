import sql from "mssql";
import type {
  EventPlaceResource,
  InteractionPlaceResource,
  PlaceSelection,
  SavedActivityPlace,
} from "./activity-types.ts";
import type { EventDate } from "../calendar/types.ts";
import {
  assertOccurrenceMembership,
  buildScopedEventPlaceToken,
  toHex16,
} from "../events/occurrence-place.ts";

export function toRowVersionHex(buf: Buffer | Uint8Array | string | null | undefined): string {
  if (!buf) return "0x0000000000000000";
  if (typeof buf === "string") {
    let clean = buf.trim().toLowerCase();
    if (clean.startsWith("0x")) clean = clean.slice(2);
    return `0x${clean.padStart(16, "0")}`;
  }
  return `0x${Buffer.from(buf).toString("hex").padStart(16, "0").toLowerCase()}`;
}

export async function resolveActivityPlace(
  tx: sql.Transaction,
  userId: string,
  selection: PlaceSelection,
  parentKind: "EVENT" | "INTERACTION"
): Promise<SavedActivityPlace> {
  if (parentKind === "EVENT" && selection.source === "EVENT") {
    const err = new Error("Sự kiện không hỗ trợ chọn nguồn địa điểm EVENT.");
    Object.assign(err, { code: "INVALID_REQUEST", statusCode: 400 });
    throw err;
  }

  if (selection.source === "CATALOG") {
    const res = await tx
      .request()
      .input("placeId", sql.UniqueIdentifier, selection.placeId)
      .query(`
        SELECT place_id, title, city, address, is_active, row_version
        FROM dbo.CatalogPlaces WITH (UPDLOCK, HOLDLOCK)
        WHERE place_id = @placeId
      `);

    if (res.recordset.length === 0) {
      const err = new Error("Không tìm thấy địa điểm trong kho.");
      Object.assign(err, { code: "PLACE_NOT_FOUND", statusCode: 404 });
      throw err;
    }

    const row = res.recordset[0];
    if (!row.is_active) {
      const err = new Error("Địa điểm trong kho đã bị vô hiệu hóa.");
      Object.assign(err, { code: "PLACE_UNAVAILABLE", statusCode: 409 });
      throw err;
    }

    const currentHex = toRowVersionHex(row.row_version);
    if (selection.version.toLowerCase() !== currentHex.toLowerCase()) {
      const err = new Error("Phiên bản địa điểm trong kho đã thay đổi.");
      Object.assign(err, { code: "PLACE_SOURCE_CHANGED", statusCode: 409 });
      throw err;
    }

    return {
      source: "CATALOG",
      sourceId: String(row.place_id).toLowerCase(),
      snapshot: {
        name: row.title,
        address: row.address || null,
        city: row.city || null,
        capturedAt: new Date().toISOString(),
      },
    };
  }

  if (selection.source === "USER") {
    const res = await tx
      .request()
      .input("userId", sql.VarChar(36), userId)
      .input("placeId", sql.UniqueIdentifier, selection.placeId)
      .query(`
        SELECT user_place_id, title, city, address, row_version
        FROM dbo.UserPlaces WITH (UPDLOCK, HOLDLOCK)
        WHERE user_id = @userId AND user_place_id = @placeId
      `);

    if (res.recordset.length === 0) {
      const err = new Error("Không tìm thấy địa điểm trong sổ tay cá nhân.");
      Object.assign(err, { code: "PLACE_NOT_FOUND", statusCode: 404 });
      throw err;
    }

    const row = res.recordset[0];
    const currentHex = toRowVersionHex(row.row_version);
    if (selection.version.toLowerCase() !== currentHex.toLowerCase()) {
      const err = new Error("Phiên bản địa điểm cá nhân đã thay đổi.");
      Object.assign(err, { code: "PLACE_SOURCE_CHANGED", statusCode: 409 });
      throw err;
    }

    return {
      source: "USER",
      sourceId: String(row.user_place_id).toLowerCase(),
      snapshot: {
        name: row.title,
        address: row.address || null,
        city: row.city || null,
        capturedAt: new Date().toISOString(),
      },
    };
  }

  // selection.source === "EVENT"
  if (selection.source !== "EVENT" || !selection.occurrenceDate) {
    const err = new Error("Địa điểm từ sự kiện yêu cầu occurrenceDate hợp lệ.");
    Object.assign(err, { code: "OCCURRENCE_REQUIRED", statusCode: 400 });
    throw err;
  }
  const occurrenceDate = selection.occurrenceDate;

  const eventRes = await tx
    .request()
    .input("userId", sql.VarChar(36), userId)
    .input("eventId", sql.UniqueIdentifier, selection.placeId)
    .query(`
      SELECT
        event_id, recurrence_type,
        CONVERT(varchar(10), event_date_solar, 23) AS event_date_solar,
        solar_month, solar_day, lunar_month, lunar_day, lunar_is_leap_month,
        location, place_source_kind, place_source_id,
        place_name_snapshot, place_address_snapshot, place_city_snapshot, place_snapshot_at,
        activity_version, is_active
      FROM dbo.SchedulesEvents WITH (UPDLOCK, HOLDLOCK)
      WHERE user_id = @userId AND event_id = @eventId AND is_active = 1
    `);

  if (eventRes.recordset.length === 0) {
    const err = new Error("Không tìm thấy sự kiện nguồn hoặc sự kiện đã bị xóa.");
    Object.assign(err, { code: "PARENT_NOT_FOUND", statusCode: 404 });
    throw err;
  }

  const parentRow = eventRes.recordset[0];
  let targetEventDate: EventDate;
  if (parentRow.recurrence_type === "ONE_TIME") {
    targetEventDate = { recurrenceType: "ONE_TIME", solarDate: parentRow.event_date_solar };
  } else if (parentRow.recurrence_type === "SOLAR_ANNUAL") {
    targetEventDate = { recurrenceType: "SOLAR_ANNUAL", solarMonth: parentRow.solar_month, solarDay: parentRow.solar_day };
  } else {
    targetEventDate = {
      recurrenceType: "LUNAR_ANNUAL",
      lunarMonth: parentRow.lunar_month,
      lunarDay: parentRow.lunar_day,
      lunarIsLeapMonth: Boolean(parentRow.lunar_is_leap_month),
    };
  }

  assertOccurrenceMembership(targetEventDate, occurrenceDate);

  if (parentRow.recurrence_type === "ONE_TIME") {
    const currentToken = buildScopedEventPlaceToken(occurrenceDate, parentRow.activity_version, null);
    if (selection.version !== currentToken) {
      const err = new Error("Phiên bản địa điểm sự kiện nguồn đã thay đổi.");
      Object.assign(err, { code: "PLACE_SOURCE_CHANGED", statusCode: 409 });
      throw err;
    }

    if (parentRow.place_source_kind && parentRow.place_name_snapshot) {
      return {
        source: "EVENT",
        sourceId: String(parentRow.event_id).toLowerCase(),
        snapshot: {
          name: parentRow.place_name_snapshot,
          address: parentRow.place_address_snapshot || null,
          city: parentRow.place_city_snapshot || null,
          capturedAt: new Date().toISOString(),
        },
      };
    }

    if (parentRow.location) {
      return {
        source: "EVENT",
        sourceId: String(parentRow.event_id).toLowerCase(),
        snapshot: {
          name: parentRow.location,
          address: null,
          city: null,
          capturedAt: new Date().toISOString(),
        },
      };
    }

    const err = new Error("Sự kiện nguồn không có địa điểm.");
    Object.assign(err, { code: "EVENT_HAS_NO_PLACE", statusCode: 400 });
    throw err;
  }

  // Recurring event: check EventOccurrencePlaces
  const occRes = await tx
    .request()
    .input("userId", sql.VarChar(36), userId)
    .input("eventId", sql.UniqueIdentifier, selection.placeId)
    .input("occurrenceDate", sql.Date, selection.occurrenceDate)
    .query(`
      SELECT place_source_kind, place_source_id,
             place_name_snapshot, place_address_snapshot, place_city_snapshot, place_snapshot_at,
             row_version
      FROM dbo.EventOccurrencePlaces WITH (UPDLOCK, HOLDLOCK)
      WHERE user_id = @userId AND event_id = @eventId AND occurrence_date = @occurrenceDate
    `);

  const overrideRow = occRes.recordset[0] || null;
  const currentToken = buildScopedEventPlaceToken(
    occurrenceDate,
    parentRow.activity_version,
    overrideRow ? overrideRow.row_version : null
  );

  if (selection.version !== currentToken) {
    const err = new Error("Phiên bản địa điểm sự kiện nguồn đã thay đổi.");
    Object.assign(err, { code: "PLACE_SOURCE_CHANGED", statusCode: 409 });
    throw err;
  }

  if (overrideRow) {
    if (!overrideRow.place_source_kind) {
      const err = new Error("Kỳ sự kiện nguồn không có địa điểm.");
      Object.assign(err, { code: "EVENT_HAS_NO_PLACE", statusCode: 400 });
      throw err;
    }
    return {
      source: "EVENT",
      sourceId: String(parentRow.event_id).toLowerCase(),
      snapshot: {
        name: overrideRow.place_name_snapshot,
        address: overrideRow.place_address_snapshot || null,
        city: overrideRow.place_city_snapshot || null,
        capturedAt: new Date().toISOString(),
      },
    };
  }

  // Absent override row: fallback to parent location
  if (parentRow.location) {
    return {
      source: "EVENT",
      sourceId: String(parentRow.event_id).toLowerCase(),
      snapshot: {
        name: parentRow.location,
        address: null,
        city: null,
        capturedAt: new Date().toISOString(),
      },
    };
  }

  const err = new Error("Kỳ sự kiện nguồn không có địa điểm.");
  Object.assign(err, { code: "EVENT_HAS_NO_PLACE", statusCode: 400 });
  throw err;
}

export async function getEventPlaceResource(
  tx: sql.Transaction,
  userId: string,
  eventId: string,
  occurrenceDate: string
): Promise<EventPlaceResource> {
  const eventRes = await tx
    .request()
    .input("userId", sql.VarChar(36), userId)
    .input("eventId", sql.UniqueIdentifier, eventId)
    .query(`
      SELECT
        event_id, recurrence_type,
        CONVERT(varchar(10), event_date_solar, 23) AS event_date_solar,
        solar_month, solar_day, lunar_month, lunar_day, lunar_is_leap_month,
        location, place_source_kind, place_source_id,
        place_name_snapshot, place_address_snapshot, place_city_snapshot, place_snapshot_at,
        activity_version, is_active
      FROM dbo.SchedulesEvents
      WHERE user_id = @userId AND event_id = @eventId AND is_active = 1
    `);

  if (eventRes.recordset.length === 0) {
    const err = new Error("Không tìm thấy sự kiện.");
    Object.assign(err, { code: "PARENT_NOT_FOUND", statusCode: 404 });
    throw err;
  }

  const parentRow = eventRes.recordset[0];
  let targetEventDate: EventDate;
  if (parentRow.recurrence_type === "ONE_TIME") {
    targetEventDate = { recurrenceType: "ONE_TIME", solarDate: parentRow.event_date_solar };
  } else if (parentRow.recurrence_type === "SOLAR_ANNUAL") {
    targetEventDate = { recurrenceType: "SOLAR_ANNUAL", solarMonth: parentRow.solar_month, solarDay: parentRow.solar_day };
  } else {
    targetEventDate = {
      recurrenceType: "LUNAR_ANNUAL",
      lunarMonth: parentRow.lunar_month,
      lunarDay: parentRow.lunar_day,
      lunarIsLeapMonth: Boolean(parentRow.lunar_is_leap_month),
    };
  }

  assertOccurrenceMembership(targetEventDate, occurrenceDate);

  if (parentRow.recurrence_type === "ONE_TIME") {
    const version = buildScopedEventPlaceToken(occurrenceDate, parentRow.activity_version, null);
    if (parentRow.place_source_kind && parentRow.place_name_snapshot) {
      return {
        eventId: String(parentRow.event_id).toLowerCase(),
        occurrenceDate,
        scope: "OCCURRENCE",
        place: {
          source: parentRow.place_source_kind,
          sourceId: String(parentRow.place_source_id).toLowerCase(),
          snapshot: {
            name: parentRow.place_name_snapshot,
            address: parentRow.place_address_snapshot || null,
            city: parentRow.place_city_snapshot || null,
            capturedAt: new Date(parentRow.place_snapshot_at).toISOString(),
          },
        },
        effectiveLocation: parentRow.place_name_snapshot,
        version,
      };
    }
    return {
      eventId: String(parentRow.event_id).toLowerCase(),
      occurrenceDate,
      scope: "OCCURRENCE",
      place: null,
      effectiveLocation: parentRow.location || null,
      version,
    };
  }

  // Recurring event
  const occRes = await tx
    .request()
    .input("userId", sql.VarChar(36), userId)
    .input("eventId", sql.UniqueIdentifier, eventId)
    .input("occurrenceDate", sql.Date, occurrenceDate)
    .query(`
      SELECT place_source_kind, place_source_id,
             place_name_snapshot, place_address_snapshot, place_city_snapshot, place_snapshot_at,
             row_version
      FROM dbo.EventOccurrencePlaces
      WHERE user_id = @userId AND event_id = @eventId AND occurrence_date = @occurrenceDate
    `);

  const overrideRow = occRes.recordset[0] || null;
  const version = buildScopedEventPlaceToken(
    occurrenceDate,
    parentRow.activity_version,
    overrideRow ? overrideRow.row_version : null
  );

  if (overrideRow) {
    if (!overrideRow.place_source_kind) {
      // Explicit tombstone: unlinked for this occurrence
      return {
        eventId: String(parentRow.event_id).toLowerCase(),
        occurrenceDate,
        scope: "OCCURRENCE",
        place: null,
        effectiveLocation: null,
        version,
      };
    }

    return {
      eventId: String(parentRow.event_id).toLowerCase(),
      occurrenceDate,
      scope: "OCCURRENCE",
      place: {
        source: overrideRow.place_source_kind,
        sourceId: String(overrideRow.place_source_id).toLowerCase(),
        snapshot: {
          name: overrideRow.place_name_snapshot,
          address: overrideRow.place_address_snapshot || null,
          city: overrideRow.place_city_snapshot || null,
          capturedAt: new Date(overrideRow.place_snapshot_at).toISOString(),
        },
      },
      effectiveLocation: overrideRow.place_name_snapshot,
      version,
    };
  }

  // No override row: legacy fallback
  return {
    eventId: String(parentRow.event_id).toLowerCase(),
    occurrenceDate,
    scope: "OCCURRENCE",
    place: null,
    effectiveLocation: parentRow.location || null,
    version,
  };
}

export async function updateEventPlaceResource(
  tx: sql.Transaction,
  userId: string,
  eventId: string,
  occurrenceDate: string,
  placeSelection: PlaceSelection | null,
  ifMatchToken: string
): Promise<EventPlaceResource> {
  const eventRes = await tx
    .request()
    .input("userId", sql.VarChar(36), userId)
    .input("eventId", sql.UniqueIdentifier, eventId)
    .query(`
      SELECT
        event_id, recurrence_type,
        CONVERT(varchar(10), event_date_solar, 23) AS event_date_solar,
        solar_month, solar_day, lunar_month, lunar_day, lunar_is_leap_month,
        location, place_source_kind, place_source_id,
        place_name_snapshot, place_address_snapshot, place_city_snapshot, place_snapshot_at,
        activity_version, is_active
      FROM dbo.SchedulesEvents WITH (UPDLOCK, HOLDLOCK)
      WHERE user_id = @userId AND event_id = @eventId AND is_active = 1
    `);

  if (eventRes.recordset.length === 0) {
    const err = new Error("Không tìm thấy sự kiện.");
    Object.assign(err, { code: "PARENT_NOT_FOUND", statusCode: 404 });
    throw err;
  }

  const parentRow = eventRes.recordset[0];
  let targetEventDate: EventDate;
  if (parentRow.recurrence_type === "ONE_TIME") {
    targetEventDate = { recurrenceType: "ONE_TIME", solarDate: parentRow.event_date_solar };
  } else if (parentRow.recurrence_type === "SOLAR_ANNUAL") {
    targetEventDate = { recurrenceType: "SOLAR_ANNUAL", solarMonth: parentRow.solar_month, solarDay: parentRow.solar_day };
  } else {
    targetEventDate = {
      recurrenceType: "LUNAR_ANNUAL",
      lunarMonth: parentRow.lunar_month,
      lunarDay: parentRow.lunar_day,
      lunarIsLeapMonth: Boolean(parentRow.lunar_is_leap_month),
    };
  }

  assertOccurrenceMembership(targetEventDate, occurrenceDate);

  if (parentRow.recurrence_type === "ONE_TIME") {
    const currentToken = buildScopedEventPlaceToken(occurrenceDate, parentRow.activity_version, null);
    if (ifMatchToken !== currentToken) {
      const err = new Error("Phiên bản sự kiện đã thay đổi.");
      Object.assign(err, { code: "CONCURRENCY_CONFLICT", statusCode: 412 });
      throw err;
    }

    if (placeSelection === null) {
      // Clear place
      if (!parentRow.place_source_kind && !parentRow.location) {
        // No-op
        return getEventPlaceResource(tx, userId, eventId, occurrenceDate);
      }

      await tx
        .request()
        .input("userId", sql.VarChar(36), userId)
        .input("eventId", sql.UniqueIdentifier, eventId)
        .query(`
          UPDATE dbo.SchedulesEvents
          SET place_source_kind = NULL,
              place_source_id = NULL,
              place_name_snapshot = NULL,
              place_address_snapshot = NULL,
              place_city_snapshot = NULL,
              place_snapshot_at = NULL,
              location = NULL,
              updated_at = SYSUTCDATETIME()
          WHERE user_id = @userId AND event_id = @eventId;
        `);

      return getEventPlaceResource(tx, userId, eventId, occurrenceDate);
    }

    const resolved = await resolveActivityPlace(tx, userId, placeSelection, "EVENT");

    // No-op check
    if (
      parentRow.place_source_kind === resolved.source &&
      String(parentRow.place_source_id).toLowerCase() === resolved.sourceId.toLowerCase() &&
      parentRow.place_name_snapshot === resolved.snapshot.name &&
      (parentRow.place_address_snapshot || null) === resolved.snapshot.address &&
      (parentRow.place_city_snapshot || null) === resolved.snapshot.city
    ) {
      return getEventPlaceResource(tx, userId, eventId, occurrenceDate);
    }

    await tx
      .request()
      .input("userId", sql.VarChar(36), userId)
      .input("eventId", sql.UniqueIdentifier, eventId)
      .input("kind", sql.VarChar(8), resolved.source)
      .input("sourceId", sql.UniqueIdentifier, resolved.sourceId)
      .input("name", sql.NVarChar(255), resolved.snapshot.name)
      .input("address", sql.NVarChar(500), resolved.snapshot.address)
      .input("city", sql.NVarChar(120), resolved.snapshot.city)
      .input("snapshotAt", sql.DateTime2(3), new Date(resolved.snapshot.capturedAt))
      .query(`
        UPDATE dbo.SchedulesEvents
        SET place_source_kind = @kind,
            place_source_id = @sourceId,
            place_name_snapshot = @name,
            place_address_snapshot = @address,
            place_city_snapshot = @city,
            place_snapshot_at = @snapshotAt,
            location = @name,
            updated_at = SYSUTCDATETIME()
        WHERE user_id = @userId AND event_id = @eventId;
      `);

    return getEventPlaceResource(tx, userId, eventId, occurrenceDate);
  }

  // Recurring event: update EventOccurrencePlaces
  const occRes = await tx
    .request()
    .input("userId", sql.VarChar(36), userId)
    .input("eventId", sql.UniqueIdentifier, eventId)
    .input("occurrenceDate", sql.Date, occurrenceDate)
    .query(`
      SELECT place_source_kind, place_source_id,
             place_name_snapshot, place_address_snapshot, place_city_snapshot, place_snapshot_at,
             row_version
      FROM dbo.EventOccurrencePlaces WITH (UPDLOCK, HOLDLOCK)
      WHERE user_id = @userId AND event_id = @eventId AND occurrence_date = @occurrenceDate
    `);

  const overrideRow = occRes.recordset[0] || null;
  const currentToken = buildScopedEventPlaceToken(
    occurrenceDate,
    parentRow.activity_version,
    overrideRow ? overrideRow.row_version : null
  );

  if (ifMatchToken !== currentToken) {
    const err = new Error("Phiên bản địa điểm sự kiện đã thay đổi.");
    Object.assign(err, { code: "CONCURRENCY_CONFLICT", statusCode: 412 });
    throw err;
  }

  if (placeSelection === null) {
    // Clear recurring place
    if (overrideRow && !overrideRow.place_source_kind) {
      // Already explicit tombstone, no-op
      return getEventPlaceResource(tx, userId, eventId, occurrenceDate);
    }
    if (!overrideRow && !parentRow.location) {
      // Already absent and parent has no legacy text, no-op
      return getEventPlaceResource(tx, userId, eventId, occurrenceDate);
    }

    if (overrideRow) {
      await tx
        .request()
        .input("userId", sql.VarChar(36), userId)
        .input("eventId", sql.UniqueIdentifier, eventId)
        .input("occurrenceDate", sql.Date, occurrenceDate)
        .query(`
          UPDATE dbo.EventOccurrencePlaces
          SET place_source_kind = NULL,
              place_source_id = NULL,
              place_name_snapshot = NULL,
              place_address_snapshot = NULL,
              place_city_snapshot = NULL,
              place_snapshot_at = NULL,
              updated_at = SYSUTCDATETIME()
          WHERE user_id = @userId AND event_id = @eventId AND occurrence_date = @occurrenceDate;
        `);
    } else {
      await tx
        .request()
        .input("userId", sql.VarChar(36), userId)
        .input("eventId", sql.UniqueIdentifier, eventId)
        .input("occurrenceDate", sql.Date, occurrenceDate)
        .query(`
          INSERT INTO dbo.EventOccurrencePlaces (
            user_id, event_id, occurrence_date,
            place_source_kind, place_source_id,
            place_name_snapshot, place_address_snapshot, place_city_snapshot, place_snapshot_at,
            created_at, updated_at
          ) VALUES (
            @userId, @eventId, @occurrenceDate,
            NULL, NULL, NULL, NULL, NULL, NULL,
            SYSUTCDATETIME(), SYSUTCDATETIME()
          );
        `);
    }

    return getEventPlaceResource(tx, userId, eventId, occurrenceDate);
  }

  const resolved = await resolveActivityPlace(tx, userId, placeSelection, "EVENT");

  // No-op check
  if (
    overrideRow &&
    overrideRow.place_source_kind === resolved.source &&
    String(overrideRow.place_source_id).toLowerCase() === resolved.sourceId.toLowerCase() &&
    overrideRow.place_name_snapshot === resolved.snapshot.name &&
    (overrideRow.place_address_snapshot || null) === resolved.snapshot.address &&
    (overrideRow.place_city_snapshot || null) === resolved.snapshot.city
  ) {
    return getEventPlaceResource(tx, userId, eventId, occurrenceDate);
  }

  if (overrideRow) {
    await tx
      .request()
      .input("userId", sql.VarChar(36), userId)
      .input("eventId", sql.UniqueIdentifier, eventId)
      .input("occurrenceDate", sql.Date, occurrenceDate)
      .input("kind", sql.VarChar(8), resolved.source)
      .input("sourceId", sql.UniqueIdentifier, resolved.sourceId)
      .input("name", sql.NVarChar(255), resolved.snapshot.name)
      .input("address", sql.NVarChar(500), resolved.snapshot.address)
      .input("city", sql.NVarChar(120), resolved.snapshot.city)
      .input("snapshotAt", sql.DateTime2(3), new Date(resolved.snapshot.capturedAt))
      .query(`
        UPDATE dbo.EventOccurrencePlaces
        SET place_source_kind = @kind,
            place_source_id = @sourceId,
            place_name_snapshot = @name,
            place_address_snapshot = @address,
            place_city_snapshot = @city,
            place_snapshot_at = @snapshotAt,
            updated_at = SYSUTCDATETIME()
        WHERE user_id = @userId AND event_id = @eventId AND occurrence_date = @occurrenceDate;
      `);
  } else {
    await tx
      .request()
      .input("userId", sql.VarChar(36), userId)
      .input("eventId", sql.UniqueIdentifier, eventId)
      .input("occurrenceDate", sql.Date, occurrenceDate)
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

  return getEventPlaceResource(tx, userId, eventId, occurrenceDate);
}

export async function getInteractionPlaceResource(
  tx: sql.Transaction,
  userId: string,
  interactionId: string
): Promise<InteractionPlaceResource> {
  const res = await tx
    .request()
    .input("userId", sql.VarChar(36), userId)
    .input("interactionId", sql.UniqueIdentifier, interactionId)
    .query(`
      SELECT place_source_kind, place_source_id,
             place_name_snapshot, place_address_snapshot, place_city_snapshot, place_snapshot_at,
             activity_version
      FROM dbo.InteractionNotes
      WHERE user_id = @userId AND interaction_id = @interactionId
    `);

  if (res.recordset.length === 0) {
    const err = new Error("Không tìm thấy tương tác.");
    Object.assign(err, { code: "PARENT_NOT_FOUND", statusCode: 404 });
    throw err;
  }

  const row = res.recordset[0];
  const version = toRowVersionHex(row.activity_version);

  if (row.place_source_kind && row.place_name_snapshot) {
    return {
      place: {
        source: row.place_source_kind,
        sourceId: String(row.place_source_id).toLowerCase(),
        snapshot: {
          name: row.place_name_snapshot,
          address: row.place_address_snapshot || null,
          city: row.place_city_snapshot || null,
          capturedAt: new Date(row.place_snapshot_at).toISOString(),
        },
      },
      version,
    };
  }

  return {
    place: null,
    version,
  };
}

export async function updateInteractionPlaceResource(
  tx: sql.Transaction,
  userId: string,
  interactionId: string,
  placeSelection: PlaceSelection | null,
  ifMatchHex: string
): Promise<InteractionPlaceResource> {
  const res = await tx
    .request()
    .input("userId", sql.VarChar(36), userId)
    .input("interactionId", sql.UniqueIdentifier, interactionId)
    .query(`
      SELECT place_source_kind, place_source_id,
             place_name_snapshot, place_address_snapshot, place_city_snapshot, place_snapshot_at,
             activity_version
      FROM dbo.InteractionNotes WITH (UPDLOCK, HOLDLOCK)
      WHERE user_id = @userId AND interaction_id = @interactionId
    `);

  if (res.recordset.length === 0) {
    const err = new Error("Không tìm thấy tương tác.");
    Object.assign(err, { code: "PARENT_NOT_FOUND", statusCode: 404 });
    throw err;
  }

  const row = res.recordset[0];
  const currentHex = toRowVersionHex(row.activity_version);

  if (ifMatchHex.toLowerCase() !== currentHex.toLowerCase()) {
    const err = new Error("Phiên bản tương tác đã thay đổi.");
    Object.assign(err, { code: "CONCURRENCY_CONFLICT", statusCode: 412 });
    throw err;
  }

  if (placeSelection === null) {
    if (!row.place_source_kind) {
      // Already null, no-op
      return getInteractionPlaceResource(tx, userId, interactionId);
    }

    await tx
      .request()
      .input("userId", sql.VarChar(36), userId)
      .input("interactionId", sql.UniqueIdentifier, interactionId)
      .query(`
        UPDATE dbo.InteractionNotes
        SET place_source_kind = NULL,
            place_source_id = NULL,
            place_name_snapshot = NULL,
            place_address_snapshot = NULL,
            place_city_snapshot = NULL,
            place_snapshot_at = NULL
        WHERE user_id = @userId AND interaction_id = @interactionId;
      `);

    return getInteractionPlaceResource(tx, userId, interactionId);
  }

  const resolved = await resolveActivityPlace(tx, userId, placeSelection, "INTERACTION");

  // No-op check
  if (
    row.place_source_kind === resolved.source &&
    String(row.place_source_id).toLowerCase() === resolved.sourceId.toLowerCase() &&
    row.place_name_snapshot === resolved.snapshot.name &&
    (row.place_address_snapshot || null) === resolved.snapshot.address &&
    (row.place_city_snapshot || null) === resolved.snapshot.city
  ) {
    return getInteractionPlaceResource(tx, userId, interactionId);
  }

  await tx
    .request()
    .input("userId", sql.VarChar(36), userId)
    .input("interactionId", sql.UniqueIdentifier, interactionId)
    .input("kind", sql.VarChar(8), resolved.source)
    .input("sourceId", sql.UniqueIdentifier, resolved.sourceId)
    .input("name", sql.NVarChar(255), resolved.snapshot.name)
    .input("address", sql.NVarChar(500), resolved.snapshot.address)
    .input("city", sql.NVarChar(120), resolved.snapshot.city)
    .input("snapshotAt", sql.DateTime2(3), new Date(resolved.snapshot.capturedAt))
    .query(`
      UPDATE dbo.InteractionNotes
      SET place_source_kind = @kind,
          place_source_id = @sourceId,
          place_name_snapshot = @name,
          place_address_snapshot = @address,
          place_city_snapshot = @city,
          place_snapshot_at = @snapshotAt
      WHERE user_id = @userId AND interaction_id = @interactionId;
    `);

  return getInteractionPlaceResource(tx, userId, interactionId);
}
