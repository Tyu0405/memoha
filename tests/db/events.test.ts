import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";
import { migrate } from "../../scripts/migrate.ts";
import { withUserContext } from "../../src/server/db/tenant.ts";
import { createRelative } from "../../src/features/relationships/repository.ts";
import {
  createEvent,
  getEvent,
  listEvents,
  setParticipants,
  completeOccurrence,
  listEventCompletions,
} from "../../src/features/events/repository.ts";
import { getTimeline } from "../../src/features/timeline/query.ts";
import { deleteEventType, listEventTypes, renameEventType } from "../../src/features/events/event-types.ts";
import { seedEventTypesForTest } from "./seed-event-types.ts";

const database = `memoha_events_test_${randomUUID().replaceAll("-", "")}`;
const testUrl = new URL(process.env.TEST_DATABASE_URL!);
assert.ok(["localhost", "127.0.0.1"].includes(testUrl.hostname));
let admin: sql.ConnectionPool;
let db: sql.ConnectionPool;

const userA = randomUUID();
const userB = randomUUID();
let relativeA1Id: string;
let relativeA2Id: string;
let relativeBId: string;

before(async () => {
  admin = await new sql.ConnectionPool(databaseConfig(testUrl.href)).connect();
  await admin.request().query(`CREATE DATABASE [${database}]`);
  testUrl.pathname = `/${database}`;
  await migrate(testUrl.href);
  db = await new sql.ConnectionPool(databaseConfig(testUrl.href)).connect();
  await db.request().query(`
    CREATE USER app_auth FOR LOGIN app_auth; ALTER ROLE memoha_auth ADD MEMBER app_auth;
    CREATE USER app_runtime FOR LOGIN app_runtime; ALTER ROLE memoha_runtime ADD MEMBER app_runtime;
  `);

  const crmUrl = new URL(process.env.CRM_DATABASE_URL!);
  crmUrl.pathname = `/${database}`;
  process.env.CRM_DATABASE_URL = crmUrl.href;

  await db.request().query(`
    INSERT INTO dbo.[user] (id, name, email, emailVerified, createdAt, updatedAt, account_status, app_role)
    VALUES
      ('${userA}', N'User A', 'usera-events@example.test', 1, SYSUTCDATETIME(), SYSUTCDATETIME(), 'ACTIVE', 'USER'),
      ('${userB}', N'User B', 'userb-events@example.test', 1, SYSUTCDATETIME(), SYSUTCDATETIME(), 'ACTIVE', 'USER');
  `);
  await seedEventTypesForTest(userA);
  await seedEventTypesForTest(userB);

  relativeA1Id = (await withUserContext(userA, async tx => {
    return (await createRelative(tx, userA, { fullName: "Mẹ", relationshipGroup: "Gia đình" })).relativeId;
  }));

  relativeA2Id = (await withUserContext(userA, async tx => {
    return (await createRelative(tx, userA, { fullName: "Bố", relationshipGroup: "Gia đình" })).relativeId;
  }));

  relativeBId = (await withUserContext(userB, async tx => {
    return (await createRelative(tx, userB, { fullName: "Bạn B", relationshipGroup: "Bạn bè" })).relativeId;
  }));
});

after(async () => {
  await db?.close();
  if (admin) {
    await admin.request().query(`ALTER DATABASE [${database}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${database}]`);
    await admin.close();
  }
});

test("createEvent supports 0..n participants belonging to the same owner", async () => {
  await withUserContext(userA, async tx => {
    // 0 participants
    const e1 = await createEvent(tx, userA, {
      title: "Ngày kỉ niệm chung",
      eventType: "ANNIVERSARY",
      date: { recurrenceType: "SOLAR_ANNUAL", solarMonth: 5, solarDay: 20 },
      location: "Đà Lạt",
    });
    assert.ok(e1.eventId);
    assert.equal(e1.title, "Ngày kỉ niệm chung");
    assert.equal(e1.participants.length, 0);

    // 2 participants
    const e2 = await createEvent(tx, userA, {
      title: "Kỷ niệm ngày cưới Bố Mẹ",
      eventType: "ANNIVERSARY",
      date: { recurrenceType: "SOLAR_ANNUAL", solarMonth: 10, solarDay: 15 },
      participantRelativeIds: [relativeA1Id, relativeA2Id],
    });
    assert.equal(e2.participants.length, 2);
    const pNames = e2.participants.map(p => p.fullName);
    assert.ok(pNames.includes("Mẹ"));
    assert.ok(pNames.includes("Bố"));
  });
});

test("tenant isolation: adding User B's relative to User A's event is rejected", async () => {
  await withUserContext(userA, async tx => {
    const event = await createEvent(tx, userA, {
      title: "Tiệc sinh nhật riêng",
      eventType: "BIRTHDAY",
      date: { recurrenceType: "ONE_TIME", solarDate: "2026-11-20" },
    });

    await assert.rejects(
      setParticipants(tx, userA, event.eventId, [relativeBId]),
      /FOREIGN KEY|conflicted|denied|TenantAccess/i,
      "Cannot add user B's relative to user A's event",
    );
  });
});

test("completeOccurrence records completion without modifying last_contact_at and displays on timeline", async () => {
  let eventId!: string;

  await withUserContext(userA, async tx => {
    const relBefore = (await tx.request().query<{ last_contact_at: Date | null }>(
      `SELECT last_contact_at FROM dbo.Relatives WHERE relative_id = '${relativeA1Id}'`
    )).recordset[0];
    const originalLastContact = relBefore.last_contact_at;

    const event = await createEvent(tx, userA, {
      title: "Sinh nhật Mẹ",
      eventType: "BIRTHDAY",
      date: { recurrenceType: "ONE_TIME", solarDate: "2026-05-10" },
      participantRelativeIds: [relativeA1Id],
    });
    eventId = event.eventId;

    // Complete occurrence
    await completeOccurrence(tx, userA, eventId, "2026-05-10");

    // Check EventCompletions
    const completions = await listEventCompletions(tx, userA, eventId);
    assert.equal(completions.length, 1);
    assert.equal(completions[0].occurrenceDate, "2026-05-10");

    // Verify last_contact_at did NOT change
    const relAfter = (await tx.request().query<{ last_contact_at: Date | null }>(
      `SELECT last_contact_at FROM dbo.Relatives WHERE relative_id = '${relativeA1Id}'`
    )).recordset[0];
    assert.deepEqual(relAfter.last_contact_at, originalLastContact, "Completing an event must not push last_contact_at");

    // Check Timeline: completed occurrence appears with source: 'EVENT'
    const timeline = await getTimeline(tx, userA, { relativeId: relativeA1Id, limit: 10 });
    const eventItem = timeline.items.find(i => i.id === completions[0].completionId);
    assert.ok(eventItem, "Completed occurrence must appear on timeline");
    assert.equal(eventItem.source, "EVENT");
    assert.equal(eventItem.type, "BIRTHDAY");
  });
});

test("starter types are tenant-owned, rename updates event snapshots, and used types cannot be deleted", async () => {
  const beforeA = await withUserContext(userA, tx => listEventTypes(tx, userA));
  const beforeB = await withUserContext(userB, tx => listEventTypes(tx, userB));
  assert.equal(beforeA.filter(type => type.isStarter).length, 5);
  assert.equal(beforeB.filter(type => type.isStarter).length, 5);
  const birthday = beforeA.find(type => type.seedCode === "BIRTHDAY")!;
  assert.ok(birthday.usedEventsCount > 0);
  await assert.rejects(withUserContext(userA, tx => deleteEventType(tx, userA, birthday.id)), (error: any) => error.code === "EVENT_TYPE_IN_USE");
  await withUserContext(userA, tx => renameEventType(tx, userA, birthday.id, "Ngày sinh"));
  const snapshots = await withUserContext(userA, tx => tx.request().input("id", sql.UniqueIdentifier, birthday.id)
    .query<{ event_type: string }>("SELECT event_type FROM dbo.SchedulesEvents WHERE event_type_id=@id"));
  assert.ok(snapshots.recordset.every(row => row.event_type === "Ngày sinh"));
  assert.equal((await withUserContext(userB, tx => listEventTypes(tx, userB))).find(type => type.seedCode === "BIRTHDAY")?.name, "Sinh nhật");
  const empty = beforeA.find(type => type.seedCode === "MEETING")!;
  await withUserContext(userA, tx => deleteEventType(tx, userA, empty.id));
  assert.equal((await withUserContext(userA, tx => listEventTypes(tx, userA))).some(type => type.id === empty.id), false);
});
