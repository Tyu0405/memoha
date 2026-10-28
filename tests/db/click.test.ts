import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";
import { migrate } from "../../scripts/migrate.ts";
import { provisionLocalDatabase } from "../../scripts/provision-local-db.ts";
import { openCatalogGift } from "../../src/features/catalog/click.ts";

const database = `memoha_click_test_${randomUUID().replaceAll("-", "")}`;
const baseUrl = new URL(process.env.TEST_DATABASE_URL!);
assert.ok(["localhost", "127.0.0.1"].includes(baseUrl.hostname));
const itemId = randomUUID();
let admin: sql.ConnectionPool;
let catalog: sql.ConnectionPool;
let catalogUrl: URL;

before(async () => {
  admin = await new sql.ConnectionPool(databaseConfig(baseUrl.href)).connect();
  await admin.request().query(`CREATE DATABASE [${database}]`);
  const dbUrl = new URL(baseUrl); dbUrl.pathname = `/${database}`;
  await migrate(dbUrl.href);
  const authUrl = new URL(dbUrl); authUrl.username = "app_auth";
  const crmUrl = new URL(dbUrl); crmUrl.username = "app_runtime";
  const workerUrl = new URL(dbUrl); workerUrl.username = "app_worker";
  catalogUrl = new URL(dbUrl); catalogUrl.username = `click_${randomUUID().replaceAll("-", "")}`; catalogUrl.password = `Cc4!${randomUUID()}`;
  process.env.AUTH_DATABASE_URL = authUrl.href;
  process.env.CRM_DATABASE_URL = crmUrl.href;
  process.env.WORKER_DATABASE_URL = workerUrl.href;
  process.env.CATALOG_DATABASE_URL = catalogUrl.href;
  process.env.CATALOG_ALLOWED_HOSTS = "shop.example";
  await provisionLocalDatabase(dbUrl.href, authUrl.href, crmUrl.href, workerUrl.href, catalogUrl.href);
  catalog = await new sql.ConnectionPool(databaseConfig(catalogUrl.href)).connect();
  await catalog.request().input("id", itemId).query("INSERT dbo.CatalogGifts(catalog_item_id,title,platform,affiliate_url) VALUES(@id,N'Quà thử',N'SHOPEE',N'https://shop.example/p/42')");
});

after(async () => {
  await catalog?.close();
  if (admin) {
    await admin.request().query(`ALTER DATABASE [${database}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${database}]; IF SUSER_ID(N'${catalogUrl.username}') IS NOT NULL DROP LOGIN [${catalogUrl.username}]`);
    await admin.close();
  }
});

test("active affiliate links validate and increment one aggregate count per concurrent click", async () => {
  const destinations = await Promise.all([openCatalogGift(itemId), openCatalogGift(itemId)]);
  assert.deepEqual(destinations, [{ location: "https://shop.example/p/42" }, { location: "https://shop.example/p/42" }]);
  assert.equal(Number((await catalog.request().input("id", itemId).query("SELECT click_count FROM dbo.CatalogGifts WHERE catalog_item_id=@id")).recordset[0].click_count), 2);
  assert.equal(await openCatalogGift(randomUUID()), null);
  await catalog.request().input("id", itemId).query("UPDATE dbo.CatalogGifts SET is_active=0 WHERE catalog_item_id=@id");
  assert.equal(await openCatalogGift(itemId), null);
});

test("stored destinations that no longer pass the HTTPS host policy are not opened", async () => {
  await catalog.request().input("id", itemId).query("UPDATE dbo.CatalogGifts SET is_active=1,affiliate_url=N'https://shop.example.evil.test/p/42' WHERE catalog_item_id=@id");
  assert.equal(await openCatalogGift(itemId), null);
  assert.equal(Number((await catalog.request().input("id", itemId).query("SELECT click_count FROM dbo.CatalogGifts WHERE catalog_item_id=@id")).recordset[0].click_count), 2);
});
