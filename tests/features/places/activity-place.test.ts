import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeIdempotencyHash,
  parseIfMatchHeader,
  validatePlaceSelection,
} from "../../../src/features/places/activity-validation.ts";

describe("activity-place validation and idempotency tests", () => {
  const sampleUuid = "11111111-2222-4333-8444-555555555555";
  const sampleHexVersion = "0x0000000000000001";
  const sampleScopedToken = "ep1-20261110-0000000000000001-0000000000000000";

  it("validates CATALOG place selection for events and interactions", () => {
    const input = {
      source: "CATALOG",
      placeId: sampleUuid,
      version: sampleHexVersion,
    };
    const res1 = validatePlaceSelection(input, "EVENT");
    assert.equal(res1.source, "CATALOG");
    assert.equal(res1.placeId, sampleUuid);
    assert.equal(res1.version, sampleHexVersion);

    const res2 = validatePlaceSelection(input, "INTERACTION");
    assert.equal(res2.source, "CATALOG");
  });

  it("validates USER place selection", () => {
    const input = {
      source: "USER",
      placeId: sampleUuid,
      version: sampleHexVersion,
    };
    const res = validatePlaceSelection(input, "EVENT");
    assert.equal(res.source, "USER");
  });

  it("rejects EVENT source on EVENT parent (prevent cycle)", () => {
    const input = {
      source: "EVENT",
      placeId: sampleUuid,
      version: sampleScopedToken,
      occurrenceDate: "2026-11-10",
    };
    assert.throws(
      () => validatePlaceSelection(input, "EVENT"),
      (err: any) => err.code === "INVALID_REQUEST"
    );
  });

  it("validates EVENT source on INTERACTION parent with occurrenceDate and scoped token", () => {
    const input = {
      source: "EVENT",
      placeId: sampleUuid,
      version: sampleScopedToken,
      occurrenceDate: "2026-11-10",
    };
    const res = validatePlaceSelection(input, "INTERACTION");
    assert.equal(res.source, "EVENT");
    assert.equal((res as any).occurrenceDate, "2026-11-10");
  });

  it("rejects EVENT source when occurrenceDate is missing or does not match token embedded date", () => {
    // Missing occurrenceDate
    assert.throws(
      () =>
        validatePlaceSelection(
          { source: "EVENT", placeId: sampleUuid, version: sampleScopedToken },
          "INTERACTION"
        ),
      (err: any) => err.code === "OCCURRENCE_REQUIRED"
    );

    // Mismatched occurrenceDate (2026-11-12 vs token's 20261110)
    assert.throws(
      () =>
        validatePlaceSelection(
          {
            source: "EVENT",
            placeId: sampleUuid,
            version: sampleScopedToken,
            occurrenceDate: "2026-11-12",
          },
          "INTERACTION"
        ),
      (err: any) => err.code === "INVALID_REQUEST"
    );
  });

  it("rejects occurrenceDate on CATALOG or USER source", () => {
    const input = {
      source: "CATALOG",
      placeId: sampleUuid,
      version: sampleHexVersion,
      occurrenceDate: "2026-11-10",
    };
    assert.throws(
      () => validatePlaceSelection(input, "EVENT"),
      (err: any) => err.code === "INVALID_REQUEST"
    );
  });

  it("rejects unknown extra fields and malformed versions", () => {
    // Unknown field "snapshot"
    assert.throws(
      () =>
        validatePlaceSelection(
          {
            source: "CATALOG",
            placeId: sampleUuid,
            version: sampleHexVersion,
            snapshot: { name: "Foo" },
          },
          "EVENT"
        ),
      (err: any) => err.code === "INVALID_REQUEST"
    );

    // Malformed version for CATALOG (must be 0x<16hex>)
    assert.throws(
      () =>
        validatePlaceSelection(
          { source: "CATALOG", placeId: sampleUuid, version: "not-a-hex" },
          "EVENT"
        ),
      (err: any) => err.code === "INVALID_REQUEST"
    );
  });

  it("parses and validates If-Match header", () => {
    // Missing or empty -> 428 PRECONDITION_REQUIRED
    assert.throws(
      () => parseIfMatchHeader(null, "EVENT_PLACE"),
      (err: any) => err.code === "PRECONDITION_REQUIRED"
    );
    assert.throws(
      () => parseIfMatchHeader("", "EVENT_PLACE"),
      (err: any) => err.code === "PRECONDITION_REQUIRED"
    );

    // Wildcard or weak -> 400 INVALID_REQUEST
    assert.throws(
      () => parseIfMatchHeader("*", "EVENT_PLACE"),
      (err: any) => err.code === "INVALID_REQUEST"
    );
    assert.throws(
      () => parseIfMatchHeader('W/"ep1-20261110-0000000000000001-0000000000000000"', "EVENT_PLACE"),
      (err: any) => err.code === "INVALID_REQUEST"
    );

    // Valid EVENT_PLACE
    const res1 = parseIfMatchHeader(`"${sampleScopedToken}"`, "EVENT_PLACE");
    assert.equal(res1.token, sampleScopedToken);

    // Valid PARENT_VERSION
    const res2 = parseIfMatchHeader(`"${sampleHexVersion}"`, "PARENT_VERSION");
    assert.equal(res2.token, sampleHexVersion);
  });

  it("computeIdempotencyHash produces stable 32-byte sha256 invariant to object key ordering", () => {
    const dto1 = { title: "Hẹn hò", city: "Hà Nội", date: { month: 11, day: 10 } };
    const dto2 = { city: "Hà Nội", date: { day: 10, month: 11 }, title: "Hẹn hò" };

    const hash1 = computeIdempotencyHash(dto1);
    const hash2 = computeIdempotencyHash(dto2);

    assert.equal(hash1.length, 32);
    assert.equal(Buffer.compare(hash1, hash2), 0);

    // Array order matters
    const hashArr1 = computeIdempotencyHash({ items: [1, 2] });
    const hashArr2 = computeIdempotencyHash({ items: [2, 1] });
    assert.notEqual(Buffer.compare(hashArr1, hashArr2), 0);
  });

  it("verifies export static contract includes activity place snapshots and EventOccurrencePlaces table", async () => {
    const { exportTables } = await import("../../../src/features/account/export-types.ts");
    assert.ok(exportTables.includes("eventOccurrencePlaces" as any), "exportTables must include eventOccurrencePlaces");
    assert.ok(exportTables.includes("userPlaces" as any), "exportTables must include userPlaces");

    const fs = await import("node:fs/promises");
    const exportSrc = await fs.readFile(
      new URL("../../../src/features/account/export.ts", import.meta.url),
      "utf8"
    );

    // schedulesEvents query must export snapshot columns and filter by userId
    assert.ok(
      exportSrc.includes("events:") &&
      exportSrc.includes("place_source_kind,place_source_id,place_name_snapshot,place_address_snapshot,place_city_snapshot,place_snapshot_at") &&
      exportSrc.includes("dbo.SchedulesEvents WHERE user_id=@userId"),
      "events export query missing snapshots or tenant filter"
    );

    // interactionNotes query must export snapshot columns and filter by userId
    assert.ok(
      exportSrc.includes("interactions:") &&
      exportSrc.includes("place_source_kind,place_source_id,place_name_snapshot,place_address_snapshot,place_city_snapshot,place_snapshot_at") &&
      exportSrc.includes("dbo.InteractionNotes WHERE user_id=@userId"),
      "interactions export query missing snapshots or tenant filter"
    );

    // eventOccurrencePlaces query must export snapshot columns, occurrence_date, and filter by userId
    assert.ok(
      exportSrc.includes("eventOccurrencePlaces:") &&
      exportSrc.includes("dbo.EventOccurrencePlaces WHERE user_id=@userId ORDER BY created_at,event_id,occurrence_date"),
      "eventOccurrencePlaces query missing or improperly parameterized"
    );

    // Verify relatives retains 7-tuple DOB and solar_year
    assert.ok(
      exportSrc.includes("solar_year,solar_month,solar_day,lunar_day,lunar_month,lunar_is_leap_month"),
      "relatives export must preserve 7-tuple DOB and solar_year"
    );
  });
});
