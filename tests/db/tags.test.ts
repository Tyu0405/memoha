import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";
import { migrate } from "../../scripts/migrate.ts";
import { withUserContext } from "../../src/server/db/tenant.ts";
import { createRelative } from "../../src/features/relationships/repository.ts";
import {
  addTag,
  removeTag,
  listTags,
  normalizeTag,
} from "../../src/features/relationships/tags.ts";

const database = `memoha_tags_test_${randomUUID().replaceAll("-", "")}`;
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
      ('${userA}', N'User A', 'usera-tags@example.test', 1, SYSUTCDATETIME(), SYSUTCDATETIME(), 'ACTIVE', 'USER'),
      ('${userB}', N'User B', 'userb-tags@example.test', 1, SYSUTCDATETIME(), SYSUTCDATETIME(), 'ACTIVE', 'USER');
  `);

  const relA = await withUserContext(userA, async tx => {
    return createRelative(tx, userA, { fullName: "Bạn A1", relationshipGroup: "Bạn thân" });
  });
  relativeAId = relA.relativeId;

  const relB = await withUserContext(userB, async tx => {
    return createRelative(tx, userB, { fullName: "Bạn B1", relationshipGroup: "Bạn bè" });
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

test("normalizeTag cleans and normalizes Unicode strings", () => {
  assert.equal(normalizeTag("  Dị ứng TÔM  "), "dị ứng tôm");
  assert.equal(normalizeTag("Cà   phê   sữa"), "cà phê sữa");
  assert.equal(normalizeTag("Hải   sản"), "hải sản");
});

test("addTag stores LIKE and TABOO tags preserving exact Unicode and rejects other types", async () => {
  const tabooTag = await withUserContext(userA, async tx => {
    return addTag(tx, userA, relativeAId, "TABOO", "Dị ứng tôm sú");
  });
  assert.ok(tabooTag.tagId);
  assert.equal(tabooTag.tagType, "TABOO");
  assert.equal(tabooTag.tagText, "Dị ứng tôm sú");
  assert.equal(tabooTag.normalizedTag, "dị ứng tôm sú");

  const likeTag = await withUserContext(userA, async tx => {
    return addTag(tx, userA, relativeAId, "LIKE", "Trà sen Huế");
  });
  assert.equal(likeTag.tagType, "LIKE");
  assert.equal(likeTag.tagText, "Trà sen Huế");
  assert.equal(likeTag.normalizedTag, "trà sen huế");

  // Invalid tag type rejected
  await assert.rejects(
    withUserContext(userA, async tx => {
      return addTag(tx, userA, relativeAId, "NEUTRAL" as any, "Bình thường");
    }),
    /LIKE.*TABOO/i
  );

  // Empty tag text rejected
  await assert.rejects(
    withUserContext(userA, async tx => {
      return addTag(tx, userA, relativeAId, "LIKE", "   ");
    }),
    /trống/i
  );
});

test("tenant isolation: B cannot add or remove tags on A's relative", async () => {
  // B tries to add a tag to A's relative -> rejected
  await assert.rejects(
    withUserContext(userB, async tx => {
      return addTag(tx, userB, relativeAId, "LIKE", "Xâm nhập");
    }),
    /không tìm thấy|quyền/i
  );

  // A adds a tag
  const tagA = await withUserContext(userA, async tx => {
    return addTag(tx, userA, relativeAId, "LIKE", "Hoa hồng");
  });

  // B tries to remove A's tag -> returns false
  const bRemoved = await withUserContext(userB, async tx => {
    return removeTag(tx, userB, tagA.tagId);
  });
  assert.equal(bRemoved, false);

  // Tag is still there for A
  const tagsA = await withUserContext(userA, async tx => {
    return listTags(tx, userA, relativeAId);
  });
  assert.ok(tagsA.some(t => t.tagId === tagA.tagId));

  // A removes their own tag -> returns true
  const aRemoved = await withUserContext(userA, async tx => {
    return removeTag(tx, userA, tagA.tagId);
  });
  assert.equal(aRemoved, true);
});
