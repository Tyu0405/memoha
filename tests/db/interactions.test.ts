import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";
import { migrate } from "../../scripts/migrate.ts";
import { withUserContext } from "../../src/server/db/tenant.ts";
import { createRelative, getRelative } from "../../src/features/relationships/repository.ts";
import {
  recordInteraction,
  listInteractions,
} from "../../src/features/interactions/repository.ts";

const database = `memoha_interact_test_${randomUUID().replaceAll("-", "")}`;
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
      ('${userA}', N'User A', 'usera-interact@example.test', 1, SYSUTCDATETIME(), SYSUTCDATETIME(), 'ACTIVE', 'USER'),
      ('${userB}', N'User B', 'userb-interact@example.test', 1, SYSUTCDATETIME(), SYSUTCDATETIME(), 'ACTIVE', 'USER');
  `);

  const relA = await withUserContext(userA, async tx => {
    return createRelative(tx, userA, { fullName: "Bạn A", relationshipGroup: "Bạn thân" });
  });
  relativeAId = relA.relativeId;

  const relB = await withUserContext(userB, async tx => {
    return createRelative(tx, userB, { fullName: "Bạn B", relationshipGroup: "Bạn bè" });
  });
  relativeBId = relB.relativeId;
});

after(async () => {
  await db?.close();
  if (admin) {
    await admin.request().query(`ALTER DATABASE [${database}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${database}]`);
    await admin.close();
  }
});

test("recordInteraction creates note and updates last_contact_at using MAX(old, new)", async () => {
  const contactDate1 = new Date("2026-10-10T10:00:00Z");
  const note1 = await withUserContext(userA, async tx => {
    return recordInteraction(tx, userA, {
      relativeId: relativeAId,
      type: "Cà phê",
      occurredAtUtc: contactDate1,
      note: "Gặp ở quán quen, nói chuyện về dự án mới.",
    });
  });

  assert.ok(note1.interactionId);
  assert.equal(note1.interactionType, "Cà phê");
  assert.equal(note1.note, "Gặp ở quán quen, nói chuyện về dự án mới.");

  const relAfter1 = await withUserContext(userA, async tx => getRelative(tx, userA, relativeAId));
  assert.equal(relAfter1?.lastContactAt?.toISOString(), contactDate1.toISOString());

  // Older note does NOT push last_contact_at backwards
  const olderDate = new Date("2026-10-05T08:00:00Z");
  await withUserContext(userA, async tx => {
    return recordInteraction(tx, userA, {
      relativeId: relativeAId,
      type: "Nhắn tin",
      occurredAtUtc: olderDate,
      note: "Hỏi thăm sức khỏe tuần trước.",
    });
  });

  const relAfterOlder = await withUserContext(userA, async tx => getRelative(tx, userA, relativeAId));
  assert.equal(relAfterOlder?.lastContactAt?.toISOString(), contactDate1.toISOString());

  // Newer note DOES advance last_contact_at
  const newerDate = new Date("2026-10-20T15:00:00Z");
  await withUserContext(userA, async tx => {
    return recordInteraction(tx, userA, {
      relativeId: relativeAId,
      type: "Gọi điện",
      occurredAtUtc: newerDate,
      note: "Gọi điện chúc mừng sinh nhật.",
    });
  });

  const relAfterNewer = await withUserContext(userA, async tx => getRelative(tx, userA, relativeAId));
  assert.equal(relAfterNewer?.lastContactAt?.toISOString(), newerDate.toISOString());
});

test("future date is rejected and cannot be recorded as an interaction", async () => {
  const futureDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
  await assert.rejects(
    withUserContext(userA, async tx => {
      return recordInteraction(tx, userA, {
        relativeId: relativeAId,
        type: "Gặp mặt",
        occurredAtUtc: futureDate,
        note: "Tương tác trong tương lai",
      });
    }),
    /tương lai/i
  );
});

test("tenant isolation: B cannot record interaction on A's relative", async () => {
  await assert.rejects(
    withUserContext(userB, async tx => {
      return recordInteraction(tx, userB, {
        relativeId: relativeAId,
        type: "Xâm nhập",
        occurredAtUtc: new Date(),
        note: "Ghi chú trái phép",
      });
    }),
    /không tìm thấy|quyền/i
  );
});
