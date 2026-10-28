import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";
import { migrate } from "../../scripts/migrate.ts";
import { withUserContext } from "../../src/server/db/tenant.ts";
import { createRelative } from "../../src/features/relationships/repository.ts";
import { addTag } from "../../src/features/relationships/tags.ts";
import { recommendGifts } from "../../src/features/recommendations/match.ts";

const database = `memoha_recommend_test_${randomUUID().replaceAll("-", "")}`;
const testUrl = new URL(process.env.TEST_DATABASE_URL!);
assert.ok(["localhost", "127.0.0.1"].includes(testUrl.hostname));
let admin: sql.ConnectionPool;
let db: sql.ConnectionPool;
const userA = randomUUID();
const userB = randomUUID();
let relativeA: string;
let relativeB: string;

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
  const crmUrl = new URL(process.env.CRM_DATABASE_URL!); crmUrl.pathname = `/${database}`; process.env.CRM_DATABASE_URL = crmUrl.href;
  await db.request().query(`
    INSERT dbo.[user] (id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
    VALUES ('${userA}',N'A','rec-a@example.test',1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER'),
           ('${userB}',N'B','rec-b@example.test',1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER');
    INSERT dbo.CatalogGifts(catalog_item_id,title,platform,affiliate_url,is_active)
    VALUES
      ('${randomUUID()}',N'Bộ cắm trại',N'SHOPEE',N'https://shop.example/1',1),
      ('${randomUUID()}',N'Ly thủy tinh',N'SHOPEE',N'https://shop.example/2',1),
      ('${randomUUID()}',N'Bộ cắm trại cũ',N'SHOPEE',N'https://shop.example/3',0),
      ('${randomUUID()}',N'Sổ tay',N'SHOPEE',N'https://shop.example/4',1);
    DECLARE @picnic uniqueidentifier=(SELECT catalog_item_id FROM dbo.CatalogGifts WHERE title=N'Bộ cắm trại');
    DECLARE @glass uniqueidentifier=(SELECT catalog_item_id FROM dbo.CatalogGifts WHERE title=N'Ly thủy tinh');
    DECLARE @old uniqueidentifier=(SELECT catalog_item_id FROM dbo.CatalogGifts WHERE title=N'Bộ cắm trại cũ');
    DECLARE @notebook uniqueidentifier=(SELECT catalog_item_id FROM dbo.CatalogGifts WHERE title=N'Sổ tay');
    INSERT dbo.CatalogGiftGroups(catalog_item_id,relationship_group) VALUES(@picnic,N'Bạn bè'),(@glass,N'Bạn bè'),(@old,N'Bạn bè'),(@notebook,N'Bạn bè');
    INSERT dbo.CatalogGiftTags(catalog_item_id,tag_type,tag_text,normalized_tag)
    VALUES (@picnic,'LIKE',N'Cắm trại',N'cắm trại'),(@glass,'TABOO',N'Thủy tinh',N'thủy tinh'),
           (@old,'LIKE',N'Cắm trại',N'cắm trại');
  `);
  relativeA = (await withUserContext(userA, tx => createRelative(tx, userA, { fullName: "Lan", relationshipGroup: "Bạn bè" }))).relativeId;
  relativeB = (await withUserContext(userB, tx => createRelative(tx, userB, { fullName: "Nam", relationshipGroup: "Bạn bè" }))).relativeId;
  await withUserContext(userA, async tx => { await tx.request().input("userId", userA).query("INSERT dbo.UserSettings(user_id,affiliate_personalization_enabled) VALUES(@userId,1)"); });
  await withUserContext(userB, async tx => { await tx.request().input("userId", userB).query("INSERT dbo.UserSettings(user_id,affiliate_personalization_enabled) VALUES(@userId,0)"); });
  await withUserContext(userA, async tx => {
    await addTag(tx, userA, relativeA, "LIKE", "Cắm trại");
    await addTag(tx, userA, relativeA, "TABOO", "Thủy tinh");
  });
});

after(async () => {
  await db?.close();
  if (admin) {
    await admin.request().query(`ALTER DATABASE [${database}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${database}]`);
    await admin.close();
  }
});

test("TABOO excludes all matching product tags; consent off disables LIKE matching and inactive products stay hidden", async () => {
  await withUserContext(userA, async tx => {
    const matched = await recommendGifts(tx, userA, relativeA, 10);
    assert.deepEqual(matched.map(item => item.title), ["Bộ cắm trại"]);
    assert.ok(!JSON.stringify(matched).includes("Thủy tinh"), "private tags must not be returned");
    await tx.request().query("UPDATE dbo.UserSettings SET affiliate_personalization_enabled=0");
    const generic = await recommendGifts(tx, userA, relativeA, 10);
    assert.ok(generic.some(item => item.title === "Sổ tay"));
    assert.ok(generic.every(item => !item.reason.includes("Cắm trại")));
    assert.ok(!generic.some(item => item.title === "Bộ cắm trại cũ"));
    assert.ok(!generic.some(item => item.title === "Ly thủy tinh"));
    assert.deepEqual(await recommendGifts(tx, userA, relativeA, 0), []);
  });
});

test("another account's relative cannot be used for recommendations", async () => {
  await withUserContext(userA, async tx => {
    await assert.rejects(recommendGifts(tx, userA, relativeB, 10), /không tìm thấy/i);
  });
});
