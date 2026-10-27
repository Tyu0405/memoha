import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";
import { migrate } from "../../scripts/migrate.ts";
import { withUserContext } from "../../src/server/db/tenant.ts";
import { createRelative } from "../../src/features/relationships/repository.ts";
import { recordInteraction } from "../../src/features/interactions/repository.ts";
import { getTimeline, decodeCursor, encodeCursor } from "../../src/features/timeline/query.ts";

const database = `memoha_timeline_test_${randomUUID().replaceAll("-", "")}`;
const testUrl = new URL(process.env.TEST_DATABASE_URL!);
assert.ok(["localhost", "127.0.0.1"].includes(testUrl.hostname));
let admin: sql.ConnectionPool;
let db: sql.ConnectionPool;

const userA = randomUUID();
const userB = randomUUID();
let relativeAId: string;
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
      ('${userA}', N'User A', 'usera-tl@example.test', 1, SYSUTCDATETIME(), SYSUTCDATETIME(), 'ACTIVE', 'USER'),
      ('${userB}', N'User B', 'userb-tl@example.test', 1, SYSUTCDATETIME(), SYSUTCDATETIME(), 'ACTIVE', 'USER');
  `);

  relativeAId = (await withUserContext(userA, async tx => {
    return (await createRelative(tx, userA, { fullName: "Bạn A", relationshipGroup: "Bạn thân" })).relativeId;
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

test("keyset pagination does not duplicate or skip items with identical timestamps", async () => {
  const sameTime = new Date("2026-10-25T10:00:00.000Z");
  const olderTime = new Date("2026-10-20T10:00:00.000Z");

  await withUserContext(userA, async tx => {
    // 5 notes with identical timestamp
    for (let i = 1; i <= 5; i++) {
      await recordInteraction(tx, userA, {
        relativeId: relativeAId,
        type: "Cà phê",
        occurredAtUtc: sameTime,
        note: `Note identical time ${i}`,
      });
    }
    // 2 older notes
    for (let i = 1; i <= 2; i++) {
      await recordInteraction(tx, userA, {
        relativeId: relativeAId,
        type: "Nhắn tin",
        occurredAtUtc: olderTime,
        note: `Older note ${i}`,
      });
    }
  });

  await withUserContext(userA, async tx => {
    // Page 1: limit 3
    const page1 = await getTimeline(tx, userA, { limit: 3 });
    assert.equal(page1.items.length, 3);
    assert.ok(page1.nextCursor, "Page 1 should have next cursor");

    // Page 2: limit 3
    const cursor1 = decodeCursor(page1.nextCursor!);
    const page2 = await getTimeline(tx, userA, { limit: 3, before: cursor1 });
    assert.equal(page2.items.length, 3);
    assert.ok(page2.nextCursor, "Page 2 should have next cursor");

    // Page 3: limit 3
    const cursor2 = decodeCursor(page2.nextCursor!);
    const page3 = await getTimeline(tx, userA, { limit: 3, before: cursor2 });
    assert.equal(page3.items.length, 1);
    assert.equal(page3.nextCursor, null, "Page 3 is last page");

    // Ensure all 7 items are unique
    const allIds = [
      ...page1.items.map(i => i.id),
      ...page2.items.map(i => i.id),
      ...page3.items.map(i => i.id),
    ];
    assert.equal(allIds.length, 7);
    assert.equal(new Set(allIds).size, 7, "All 7 paginated items must be distinct");
  });
});

test("tenant isolation: filtering by user B's relative returns empty for user A", async () => {
  await withUserContext(userB, async tx => {
    await recordInteraction(tx, userB, {
      relativeId: relativeBId,
      type: "Gặp mặt",
      occurredAtUtc: new Date("2026-10-26T12:00:00.000Z"),
      note: "B's private secret note",
    });
  });

  await withUserContext(userA, async tx => {
    // A asks for timeline filtered by B's relative
    const result = await getTimeline(tx, userA, { relativeId: relativeBId, limit: 10 });
    assert.equal(result.items.length, 0, "User A must see 0 items when filtering by User B's relative");
    assert.equal(result.nextCursor, null);
  });
});
