import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import sql from "mssql";
import { createWorkerPool, databaseConfig } from "../../src/server/db/pools.ts";
import { migrate } from "../../scripts/migrate.ts";
import { withUserContext } from "../../src/server/db/tenant.ts";
import { createEvent } from "../../src/features/events/repository.ts";
import { seedEventTypesForTest } from "./seed-event-types.ts";
import {
  syncReminders,
  getReminderStatus,
  setServiceReminders,
  isServiceRemindersEnabled,
} from "../../src/features/reminders/planner.ts";

const database = `memoha_planner_test_${randomUUID().replaceAll("-", "")}`;
const testUrl = new URL(process.env.TEST_DATABASE_URL!);
assert.ok(["localhost", "127.0.0.1"].includes(testUrl.hostname));
let admin: sql.ConnectionPool;
let db: sql.ConnectionPool;

const userA = randomUUID();
const userB = randomUUID();
let eventAId: string;
let eventBId: string;

before(async () => {
  admin = await new sql.ConnectionPool(databaseConfig(testUrl.href)).connect();
  await admin.request().query(`CREATE DATABASE [${database}]`);
  testUrl.pathname = `/${database}`;
  await migrate(testUrl.href);
  db = await new sql.ConnectionPool(databaseConfig(testUrl.href)).connect();
  await db.request().query(`
    CREATE USER app_auth FOR LOGIN app_auth; ALTER ROLE memoha_auth ADD MEMBER app_auth;
    CREATE USER app_runtime FOR LOGIN app_runtime; ALTER ROLE memoha_runtime ADD MEMBER app_runtime;
    CREATE USER app_worker FOR LOGIN app_worker; ALTER ROLE memoha_worker ADD MEMBER app_worker;
  `);

  const crmUrl = new URL(process.env.CRM_DATABASE_URL!);
  crmUrl.pathname = `/${database}`;
  process.env.CRM_DATABASE_URL = crmUrl.href;
  const workerUrl = new URL(process.env.WORKER_DATABASE_URL!);
  workerUrl.pathname = `/${database}`;
  process.env.WORKER_DATABASE_URL = workerUrl.href;

  await db.request().query(`
    INSERT INTO dbo.[user] (id, name, email, emailVerified, createdAt, updatedAt, account_status, app_role)
    VALUES
      ('${userA}', N'User A', 'usera-plan@example.test', 1, SYSUTCDATETIME(), SYSUTCDATETIME(), 'ACTIVE', 'USER'),
      ('${userB}', N'User B', 'userb-plan@example.test', 1, SYSUTCDATETIME(), SYSUTCDATETIME(), 'ACTIVE', 'USER');
  `);

  await seedEventTypesForTest(userA);
  await seedEventTypesForTest(userB);
  await withUserContext(userA, async tx => {
    await tx.request().query(`INSERT INTO dbo.UserSettings (user_id, service_reminders_enabled) VALUES ('${userA}', 0);`);
  });
  await withUserContext(userB, async tx => {
    await tx.request().query(`INSERT INTO dbo.UserSettings (user_id, service_reminders_enabled) VALUES ('${userB}', 0);`);
  });

  eventAId = (await withUserContext(userA, async tx => {
    return (await createEvent(tx, userA, {
      title: "Kỷ niệm ngày cưới",
      eventType: "ANNIVERSARY",
      date: { recurrenceType: "ONE_TIME", solarDate: "2026-06-15" },
    })).eventId;
  }));

  eventBId = (await withUserContext(userB, async tx => {
    return (await createEvent(tx, userB, {
      title: "Sinh nhật B",
      eventType: "BIRTHDAY",
      date: { recurrenceType: "ONE_TIME", solarDate: "2026-06-15" },
    })).eventId;
  }));
});

after(async () => {
  await db?.close();
  if (admin) {
    await admin.request().query(`ALTER DATABASE [${database}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${database}]`);
    await admin.close();
  }
});

test("service reminder settings toggle defaults to false and updates cleanly", async () => {
  await withUserContext(userA, async tx => {
    assert.equal(await isServiceRemindersEnabled(tx, userA), false);
    await setServiceReminders(tx, userA, true);
    assert.equal(await isServiceRemindersEnabled(tx, userA), true);
  });
});

test("syncReminders creates 14/7/1 offsets when enabled, converts 08:00 VN to 01:00 UTC", async () => {
  await withUserContext(userA, async tx => {
    // Current time: 2026-05-01T00:00:00Z (all 14, 7, 1 days before 2026-06-15 are in future)
    const now = new Date("2026-05-01T00:00:00.000Z");

    await syncReminders(tx, userA, eventAId, now);

    const statuses = await getReminderStatus(tx, userA, eventAId);
    assert.equal(statuses.length, 3, "Must create 3 reminder records for 14, 7, 1 offsets");

    const offset14 = statuses.find(s => s.offsetDays === 14);
    assert.ok(offset14);
    assert.equal(offset14.status, "PENDING");
    // 14 days before 2026-06-15 is 2026-06-01. At 08:00 VN = 01:00 UTC.
    assert.equal(offset14.dueAtUtc.toISOString(), "2026-06-01T01:00:00.000Z");

    const offset7 = statuses.find(s => s.offsetDays === 7);
    assert.ok(offset7);
    // 7 days before 2026-06-15 is 2026-06-08. At 08:00 VN = 01:00 UTC.
    assert.equal(offset7.dueAtUtc.toISOString(), "2026-06-08T01:00:00.000Z");

    const offset1 = statuses.find(s => s.offsetDays === 1);
    assert.ok(offset1);
    // 1 day before 2026-06-15 is 2026-06-14. At 08:00 VN = 01:00 UTC.
    assert.equal(offset1.dueAtUtc.toISOString(), "2026-06-14T01:00:00.000Z");
  });
});

test("idempotence: running syncReminders twice preserves exactly one row per key", async () => {
  await withUserContext(userA, async tx => {
    const now = new Date("2026-05-01T00:00:00.000Z");
    await syncReminders(tx, userA, eventAId, now);
    await syncReminders(tx, userA, eventAId, now);

    const statuses = await getReminderStatus(tx, userA, eventAId);
    assert.equal(statuses.length, 3, "Idempotent syncReminders must keep 3 records");
  });
});

test("disabling reminders switches unsent records to SKIPPED", async () => {
  await withUserContext(userA, async tx => {
    await setServiceReminders(tx, userA, false);

    const statuses = await getReminderStatus(tx, userA, eventAId);
    for (const s of statuses) {
      assert.equal(s.status, "SKIPPED", "All unsent reminders must transition to SKIPPED when disabled");
    }
  });
});

test("updating event cancels pending and reschedules without modifying SENT records", async () => {
  await withUserContext(userA, async tx => {
    await setServiceReminders(tx, userA, true);

    // Mock mark offset 14 as SENT
    const worker = await createWorkerPool().connect();
    await worker.request()
      .input("userId", userA)
      .input("eventId", eventAId)
      .query(`
      UPDATE dbo.ReminderDeliveries
      SET status = 'SENT', sent_at_utc = SYSUTCDATETIME()
      WHERE user_id = @userId AND event_id = @eventId AND offset_days = 14
    `);
    await worker.close();

    // Reschedule with a different occurrence date
    await tx.request().query(`
      UPDATE dbo.SchedulesEvents
      SET event_date_solar = '2026-07-20'
      WHERE user_id = '${userA}' AND event_id = '${eventAId}'
    `);

    const now = new Date("2026-05-01T00:00:00.000Z");
    await syncReminders(tx, userA, eventAId, now);

    const statuses = await getReminderStatus(tx, userA, eventAId);
    const sentRecord = statuses.find(s => s.status === "SENT");
    assert.ok(sentRecord, "SENT record must be preserved for history");
    assert.equal(sentRecord.occurrenceDate, "2026-06-15");

    const newPending = statuses.filter(s => s.status === "PENDING");
    assert.equal(newPending.length, 3, "New occurrence must have 3 PENDING offsets");
    for (const p of newPending) {
      assert.equal(p.occurrenceDate, "2026-07-20");
    }
  });
});

test("tenant isolation: user A cannot view reminder status of user B", async () => {
  await withUserContext(userA, async tx => {
    const statuses = await getReminderStatus(tx, userA, eventBId);
    assert.equal(statuses.length, 0, "User A must receive empty status for User B's event");
  });
});

test("runtime cannot read the reminder queue directly; status uses the scoped procedure", async () => {
  await withUserContext(userA, async tx => {
    await setServiceReminders(tx, userA, true);
    await assert.rejects(
      tx.request().query("SELECT status FROM dbo.ReminderDeliveries"),
      error => error instanceof sql.RequestError && error.number === 229,
    );
    assert.equal((await getReminderStatus(tx, userA, eventAId)).length, 3);
  });
  const worker = await createWorkerPool().connect();
  try {
    await assert.rejects(worker.request().query("DELETE dbo.ReminderDeliveries WHERE 1=0"), error => error instanceof sql.RequestError && error.number === 229);
  } finally { await worker.close(); }
});
