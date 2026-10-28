import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";
import { migrate } from "../../scripts/migrate.ts";
import { withUserContext } from "../../src/server/db/tenant.ts";
import { createRelative } from "../../src/features/relationships/repository.ts";
import { listGifts, saveGift, transitionGift } from "../../src/features/gifts/repository.ts";

const database = `memoha_gifts_test_${randomUUID().replaceAll("-", "")}`;
const testUrl = new URL(process.env.TEST_DATABASE_URL!);
assert.ok(["localhost", "127.0.0.1"].includes(testUrl.hostname));
let admin: sql.ConnectionPool;
let db: sql.ConnectionPool;
const userA = randomUUID();
const userB = randomUUID();
let relativeA: string;
let relativeB: string;
let giftAId: string;
const catalogItemId = randomUUID();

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
    INSERT dbo.[user] (id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
    VALUES ('${userA}',N'A','gifts-a@example.test',1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER'),
           ('${userB}',N'B','gifts-b@example.test',1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER');
    INSERT dbo.CatalogGifts (catalog_item_id,title,platform,affiliate_url)
    VALUES ('${catalogItemId}',N'Bộ trà xanh','SHOPEE','https://shopee.vn/product/1');
  `);
  relativeA = (await withUserContext(userA, tx => createRelative(tx, userA, { fullName: "Lan", relationshipGroup: "Bạn bè" }))).relativeId;
  relativeB = (await withUserContext(userB, tx => createRelative(tx, userB, { fullName: "Nam", relationshipGroup: "Bạn bè" }))).relativeId;
});

after(async () => {
  await db?.close();
  if (admin) {
    await admin.request().query(`ALTER DATABASE [${database}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${database}]`);
    await admin.close();
  }
});

test("gift plans require a relative, keep catalog title snapshots, and reject cost fields", async () => {
  const privateColumns = await db.request().query<{ name: string }>("SELECT name FROM sys.columns WHERE object_id=OBJECT_ID(N'dbo.UserGifts') AND name IN ('budget','cost','price')");
  assert.deepEqual(privateColumns.recordset, []);
  await withUserContext(userA, async tx => {
    await assert.rejects(saveGift(tx, userA, { giftName: "Bó hoa" } as never), /người thân/i);
    await assert.rejects(saveGift(tx, userA, { relativeId: relativeA, giftName: "Bó hoa", budget: 100 } as never), /không hỗ trợ|không hợp lệ/i);
    const gift = await saveGift(tx, userA, {
      relativeId: relativeA, catalogItemId, giftName: "Bộ trà xanh", targetOccasion: "Sinh nhật",
    });
    giftAId = gift.giftId;
    assert.equal(gift.giftNameSnapshot, "Bộ trà xanh");
    assert.equal(gift.status, "IDEA");
    for (const status of ["ORDERED", "READY", "GIVEN"] as const) {
      const updated = await transitionGift(tx, userA, gift.giftId, status, "2026-10-28", "Bạn ấy rất vui");
      assert.ok(updated);
      assert.equal(updated.status, status);
    }
  });
  const rows = await db.request().input("id", catalogItemId).query("DELETE dbo.CatalogGifts OUTPUT deleted.catalog_item_id WHERE catalog_item_id=@id");
  assert.equal(rows.recordset.length, 1);
  await withUserContext(userA, async tx => {
    const history = await listGifts(tx, userA);
    const gift = history.find(item => item.giftId === giftAId)!;
    assert.equal(gift.giftNameSnapshot, "Bộ trà xanh");
    assert.equal(gift.catalogItemId, null);
    assert.equal(gift.givenAt, "2026-10-28");
    assert.equal(gift.reactionNote, "Bạn ấy rất vui");
  });
});

test("RLS and owner filters keep another account's gift plans private", async () => {
  let giftId = "";
  await withUserContext(userB, async tx => {
    giftId = (await saveGift(tx, userB, { relativeId: relativeB, giftName: "Sổ tay" })).giftId;
  });
  await withUserContext(userA, async tx => {
    assert.deepEqual((await listGifts(tx, userA)).map(gift => gift.giftId), [giftAId]);
    assert.equal(await transitionGift(tx, userA, giftId, "GIVEN"), null);
  });
});
