import assert from "node:assert/strict";
import { test } from "node:test";
import type sql from "mssql";
import { listEvents } from "../../src/features/events/repository.ts";

test("listEvents loads events and participants in one query", async () => {
  const eventId = "00000000-0000-0000-0000-000000000001";
  const rows = [
    { event_id: eventId, user_id: "owner", title: "Cafe", event_type: "MEETING", recurrence_type: "ONE_TIME", event_date_solar: "2026-11-12", solar_month: null, solar_day: null, lunar_month: null, lunar_day: null, lunar_is_leap_month: false, location: null, is_active: true, created_at: new Date(0), updated_at: new Date(0), relative_id: "relative-1", full_name: "Lan", nickname: null },
    { event_id: eventId, user_id: "owner", title: "Cafe", event_type: "MEETING", recurrence_type: "ONE_TIME", event_date_solar: "2026-11-12", solar_month: null, solar_day: null, lunar_month: null, lunar_day: null, lunar_is_leap_month: false, location: null, is_active: true, created_at: new Date(0), updated_at: new Date(0), relative_id: "relative-2", full_name: "Nam", nickname: "Nấm" },
  ];
  let queries = 0;
  let statement = "";
  const tx = { request: () => ({ input() { return this; }, async query(value: string) { queries++; statement = value; return { recordset: rows }; } }) } as unknown as sql.Transaction;

  const events = await listEvents(tx, "owner");

  assert.equal(queries, 1);
  assert.match(statement, /LEFT JOIN dbo\.EventParticipants/);
  assert.equal(events.length, 1);
  assert.deepEqual(events[0].participants, [{ relativeId: "relative-1", fullName: "Lan", nickname: null }, { relativeId: "relative-2", fullName: "Nam", nickname: "Nấm" }]);
});
