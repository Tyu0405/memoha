import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import sql from "mssql";
import { createWorkerPool, databaseConfig } from "../../src/server/db/pools.ts";
import { migrate } from "../../scripts/migrate.ts";
import { withUserContext } from "../../src/server/db/tenant.ts";
import { createEvent } from "../../src/features/events/repository.ts";
import { seedEventTypesForTest } from "./seed-event-types.ts";
import { setServiceReminders } from "../../src/features/reminders/planner.ts";
import { claimDueReminders } from "../../src/worker/claim.ts";
import { sendReminder } from "../../src/worker/send-reminder.ts";
import type { ReminderJob } from "../../src/worker/types.ts";

const database = `memoha_worker_test_${randomUUID().replaceAll("-", "")}`;
const testUrl = new URL(process.env.TEST_DATABASE_URL!);
assert.ok(["localhost", "127.0.0.1"].includes(testUrl.hostname));
let admin: sql.ConnectionPool;
let db: sql.ConnectionPool;
let worker: sql.ConnectionPool;

const userA = randomUUID();
let eventId!: string;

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
  worker = await createWorkerPool().connect();

  await db.request().query(`
    INSERT INTO dbo.[user] (id, name, email, emailVerified, createdAt, updatedAt, account_status, app_role)
    VALUES ('${userA}', N'Worker User', 'worker-test@example.test', 1, SYSUTCDATETIME(), SYSUTCDATETIME(), 'ACTIVE', 'USER');
  `);

  await seedEventTypesForTest(userA);
  await withUserContext(userA, async tx => {
    await setServiceReminders(tx, userA, true);
    const evt = await createEvent(tx, userA, {
      title: "Kỷ niệm ngày quen nhau",
      eventType: "ANNIVERSARY",
      date: { recurrenceType: "ONE_TIME", solarDate: "2026-05-15" },
    });
    eventId = evt.eventId;
  });
});

after(async () => {
  await db?.close();
  await worker?.close();
  if (admin) {
    await admin.request().query(`ALTER DATABASE [${database}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${database}]`);
    await admin.close();
  }
});

test("claimDueReminders leases due rows and concurrent claims return disjoint sets", async () => {
  const indexes = await db.request().query<{ pageable_indexes: number }>(`
    SELECT COUNT(*) AS pageable_indexes
    FROM sys.indexes
    WHERE object_id = OBJECT_ID(N'dbo.ReminderDeliveries')
      AND index_id > 0 AND allow_page_locks = 1;
  `);
  assert.equal(indexes.recordset[0].pageable_indexes, 0, "Reminder queue indexes must disable page locks");

  // Insert 4 due reminder deliveries directly
  const now = new Date("2026-05-15T02:00:00.000Z");
  const pastDue = new Date("2026-05-14T01:00:00.000Z");

  // Create an extra event to have enough rows
  let event2Id!: string;
  await withUserContext(userA, async tx => {
    event2Id = (await createEvent(tx, userA, {
      title: "Sự kiện 2",
      eventType: "OTHER",
      date: { recurrenceType: "ONE_TIME", solarDate: "2026-05-15" },
    })).eventId;
  });

  // Manually ensure 4 pending deliveries with past due
  await db.request().query(`
    DELETE FROM dbo.ReminderDeliveries WHERE user_id = '${userA}';
    INSERT INTO dbo.ReminderDeliveries (reminder_id, user_id, event_id, occurrence_date, offset_days, status, due_at_utc)
    VALUES
      (NEWID(), '${userA}', '${eventId}', '2026-05-15', 1, 'PENDING', '${pastDue.toISOString()}'),
      (NEWID(), '${userA}', '${eventId}', '2026-05-15', 7, 'PENDING', '${pastDue.toISOString()}'),
      (NEWID(), '${userA}', '${event2Id}', '2026-05-15', 1, 'PENDING', '${pastDue.toISOString()}'),
      (NEWID(), '${userA}', '${event2Id}', '2026-05-15', 7, 'PENDING', '${pastDue.toISOString()}');
  `);
  const eligible = await db.request().input("now", now).query<{ total: number }>(`
    SELECT COUNT(*) AS total FROM dbo.ReminderDeliveries
    WHERE status = 'PENDING' AND due_at_utc <= @now
      AND (next_attempt_at IS NULL OR next_attempt_at <= @now) AND attempt_count < 3;
  `);
  assert.equal(eligible.recordset[0].total, 4, "Fixture must contain four due rows before concurrent claim");

  // Run two concurrent claims of limit 2 each
  const [claim1, claim2] = await Promise.all([
    claimDueReminders(worker, now, 2),
    claimDueReminders(worker, now, 2),
  ]);

  assert.equal(claim1.length, 2);
  assert.equal(claim2.length, 2);

  // Assert disjoint sets
  const ids1 = new Set(claim1.map(j => j.reminderId));
  for (const j of claim2) {
    assert.equal(ids1.has(j.reminderId), false, "Concurrent claims must not overlap");
  }
  for (const job of [...claim1, ...claim2]) {
    assert.equal(job.userEmail, "worker-test@example.test");
    assert.ok(["Kỷ niệm ngày quen nhau", "Sự kiện 2"].includes(job.eventTitle));
  }
});

test("expired lease can be reclaimed, but UNKNOWN status is never reclaimed", async () => {
  const now = new Date("2026-05-15T02:00:00.000Z");
  const pastLease = new Date("2026-05-15T01:00:00.000Z"); // expired

  const rem1 = randomUUID();
  const rem2 = randomUUID();

  await db.request().query(`
    DELETE FROM dbo.ReminderDeliveries WHERE user_id = '${userA}';
    -- Row 1: PROCESSING with expired lease
    INSERT INTO dbo.ReminderDeliveries (reminder_id, user_id, event_id, occurrence_date, offset_days, status, due_at_utc, lease_until, attempt_count)
    VALUES ('${rem1}', '${userA}', '${eventId}', '2026-05-15', 1, 'PROCESSING', '2026-05-01T01:00:00Z', '${pastLease.toISOString()}', 1);

    -- Row 2: UNKNOWN provider status (must never be auto-retried)
    INSERT INTO dbo.ReminderDeliveries (reminder_id, user_id, event_id, occurrence_date, offset_days, status, due_at_utc, attempt_count)
    VALUES ('${rem2}', '${userA}', '${eventId}', '2026-05-15', 7, 'UNKNOWN', '2026-05-01T01:00:00Z', 1);
  `);

  const claimed = await claimDueReminders(worker, now, 10);
  const claimedIds = claimed.map(j => j.reminderId);

  assert.ok(claimedIds.includes(rem1), "Expired lease must be reclaimed");
  assert.ok(!claimedIds.includes(rem2), "UNKNOWN status must NEVER be auto-reclaimed");
});

test("sendReminder sends SENT on transport success", async () => {
  const now = new Date("2026-05-15T02:00:00.000Z");
  const remId = randomUUID();

  await db.request().query(`
    DELETE FROM dbo.ReminderDeliveries WHERE user_id = '${userA}';
    INSERT INTO dbo.ReminderDeliveries (reminder_id, user_id, event_id, occurrence_date, offset_days, status, due_at_utc, attempt_count)
    VALUES ('${remId}', '${userA}', '${eventId}', '2026-05-15', 1, 'PROCESSING', '2026-05-01T01:00:00Z', 1);
  `);

  const job: ReminderJob = {
    reminderId: remId,
    userId: userA,
    userEmail: "worker-test@example.test",
    userName: "Worker User",
    eventId,
    eventTitle: "Kỷ niệm",
    occurrenceDate: "2026-05-15",
    offsetDays: 1,
    attemptCount: 1,
  };

  // Mock transport returning success
  const mockSuccessTransport = async () => ({ messageId: "msg-12345" });
  const result = await sendReminder(worker, job, now, { transport: mockSuccessTransport });
  assert.equal(result, "SENT");

  const row = (await db.request().query<{ status: string; provider_message_id: string }>(
    `SELECT status, provider_message_id FROM dbo.ReminderDeliveries WHERE reminder_id = '${remId}'`
  )).recordset[0];
  assert.equal(row.status, "SENT");
  assert.equal(row.provider_message_id, "msg-12345");
});

test("sendReminder skips and never calls SMTP when reminders are disabled", async () => {
  const now = new Date("2026-05-15T02:00:00.000Z");
  const remId = randomUUID();
  await db.request().query(`
    DELETE FROM dbo.ReminderDeliveries WHERE user_id = '${userA}';
    INSERT INTO dbo.ReminderDeliveries (reminder_id, user_id, event_id, occurrence_date, offset_days, status, due_at_utc, attempt_count)
    VALUES ('${remId}', '${userA}', '${eventId}', '2026-05-15', 1, 'PROCESSING', '2026-05-01T01:00:00Z', 1);
  `);
  await withUserContext(userA, tx => setServiceReminders(tx, userA, false));

  let called = false;
  const result = await sendReminder(worker, {
    reminderId: remId, userId: userA, userEmail: "worker-test@example.test", userName: "Worker User",
    eventId, eventTitle: "Kỷ niệm", occurrenceDate: "2026-05-15", offsetDays: 1, attemptCount: 1,
  }, now, { transport: async () => { called = true; return {}; } });

  await withUserContext(userA, tx => setServiceReminders(tx, userA, true));
  const row = (await db.request().query<{ status: string }>(
    `SELECT status FROM dbo.ReminderDeliveries WHERE reminder_id = '${remId}'`
  )).recordset[0];
  assert.equal(result, "SKIPPED");
  assert.equal(row.status, "SKIPPED");
  assert.equal(called, false);
});

test("sendReminder retries definite failures only up to three attempts", async () => {
  const now = new Date("2026-05-15T02:00:00.000Z");
  const retryId = randomUUID();
  const finalId = randomUUID();
  await db.request().query(`
    DELETE FROM dbo.ReminderDeliveries WHERE user_id = '${userA}';
    INSERT INTO dbo.ReminderDeliveries (reminder_id, user_id, event_id, occurrence_date, offset_days, status, due_at_utc, attempt_count)
    VALUES
      ('${retryId}', '${userA}', '${eventId}', '2026-05-15', 1, 'PROCESSING', '2026-05-01T01:00:00Z', 1),
      ('${finalId}', '${userA}', '${eventId}', '2026-05-15', 7, 'PROCESSING', '2026-05-01T01:00:00Z', 3);
  `);
  const transport = async () => { throw new Error("SMTP rejected before accepting message"); };
  const base = {
    userId: userA, userEmail: "worker-test@example.test", userName: "Worker User",
    eventId, eventTitle: "Kỷ niệm", occurrenceDate: "2026-05-15", offsetDays: 1,
  };

  assert.equal(await sendReminder(worker, { ...base, reminderId: retryId, attemptCount: 1 }, now, { transport }), "FAILED");
  assert.equal(await sendReminder(worker, { ...base, reminderId: finalId, offsetDays: 7, attemptCount: 3 }, now, { transport }), "FAILED");
  const rows = (await db.request().query<{ reminder_id: string; status: string; next_attempt_at: Date | null }>(
    `SELECT reminder_id, status, next_attempt_at FROM dbo.ReminderDeliveries WHERE reminder_id IN ('${retryId}', '${finalId}')`
  )).recordset;
  assert.equal(rows.find(row => row.reminder_id.toLowerCase() === retryId)?.status, "PENDING");
  assert.equal(rows.find(row => row.reminder_id.toLowerCase() === retryId)?.next_attempt_at?.getTime(), now.getTime() + 5 * 60_000);
  assert.equal(rows.find(row => row.reminder_id.toLowerCase() === finalId)?.status, "FAILED");
});

test("sendReminder transitions to UNKNOWN on provider timeout", async () => {
  const now = new Date("2026-05-15T02:00:00.000Z");
  const remId = randomUUID();

  await db.request().query(`
    DELETE FROM dbo.ReminderDeliveries WHERE user_id = '${userA}';
    INSERT INTO dbo.ReminderDeliveries (reminder_id, user_id, event_id, occurrence_date, offset_days, status, due_at_utc, attempt_count)
    VALUES ('${remId}', '${userA}', '${eventId}', '2026-05-15', 1, 'PROCESSING', '2026-05-01T01:00:00Z', 1);
  `);

  const job: ReminderJob = {
    reminderId: remId,
    userId: userA,
    userEmail: "worker-test@example.test",
    userName: "Worker User",
    eventId,
    eventTitle: "Kỷ niệm",
    occurrenceDate: "2026-05-15",
    offsetDays: 1,
    attemptCount: 1,
  };

  const mockTimeoutTransport = async () => {
    const err = new Error("Connection timeout");
    (err as any).code = "ETIMEDOUT";
    throw err;
  };

  const result = await sendReminder(worker, job, now, { transport: mockTimeoutTransport });
  assert.equal(result, "UNKNOWN");

  const row = (await db.request().query<{ status: string }>(
    `SELECT status FROM dbo.ReminderDeliveries WHERE reminder_id = '${remId}'`
  )).recordset[0];
  assert.equal(row.status, "UNKNOWN");
});

test("real SMTP send is received by Mailpit and persisted as SENT", async () => {
  const now = new Date("2026-05-15T02:00:00.000Z");
  const remId = randomUUID();
  await db.request().query(`
    DELETE FROM dbo.ReminderDeliveries WHERE user_id = '${userA}';
    INSERT INTO dbo.ReminderDeliveries (reminder_id, user_id, event_id, occurrence_date, offset_days, status, due_at_utc, attempt_count)
    VALUES ('${remId}', '${userA}', '${eventId}', '2026-05-15', 1, 'PROCESSING', '2026-05-01T01:00:00Z', 1);
  `);

  const before = await fetch("http://127.0.0.1:8025/api/v1/messages").then(response => response.json()) as {
    total: number;
  };
  const result = await sendReminder(worker, {
    reminderId: remId, userId: userA, userEmail: "worker-test@example.test", userName: "Worker User",
    eventId, eventTitle: "Gửi qua Mailpit", occurrenceDate: "2026-05-15", offsetDays: 1, attemptCount: 1,
  }, now);
  assert.equal(result, "SENT");

  let messages: { total: number; messages: { Subject: string }[] } = { total: before.total, messages: [] };
  for (let attempt = 0; attempt < 20 && messages.total <= before.total; attempt++) {
    await new Promise(resolve => setTimeout(resolve, 100));
    messages = await fetch("http://127.0.0.1:8025/api/v1/messages").then(response => response.json()) as typeof messages;
  }
  assert.ok(messages.messages.some(message => message.Subject.includes("Gửi qua Mailpit")));

  const row = (await db.request().query<{ status: string }>(
    `SELECT status FROM dbo.ReminderDeliveries WHERE reminder_id = '${remId}'`
  )).recordset[0];
  assert.equal(row.status, "SENT");
});
