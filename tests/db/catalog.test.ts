import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";
import { migrate } from "../../scripts/migrate.ts";
import { provisionLocalDatabase } from "../../scripts/provision-local-db.ts";
import { listCatalogGifts, publishCatalogGift, setCatalogGiftActive } from "../../src/features/catalog/repository.ts";

const database = `memoha_catalog_test_${randomUUID().replaceAll("-", "")}`;
const baseUrl = new URL(process.env.TEST_DATABASE_URL!);
assert.ok(["localhost", "127.0.0.1"].includes(baseUrl.hostname));
let admin: sql.ConnectionPool;
let catalogPool: sql.ConnectionPool;
let catalogUrl: URL;

before(async () => {
  admin = await new sql.ConnectionPool(databaseConfig(baseUrl.href)).connect();
  await admin.request().query(`CREATE DATABASE [${database}]`);
  const dbUrl = new URL(baseUrl); dbUrl.pathname = `/${database}`;
  await migrate(dbUrl.href);
  const authUrl = new URL(dbUrl); authUrl.username = "app_auth";
  const crmUrl = new URL(dbUrl); crmUrl.username = "app_runtime";
  const workerUrl = new URL(dbUrl); workerUrl.username = "app_worker";
  catalogUrl = new URL(dbUrl); catalogUrl.username = `catalog_${randomUUID().replaceAll("-", "")}`; catalogUrl.password = `Dd4!' ]${randomUUID()}`;
  process.env.AUTH_DATABASE_URL = authUrl.href;
  process.env.CRM_DATABASE_URL = crmUrl.href;
  process.env.WORKER_DATABASE_URL = workerUrl.href;
  process.env.CATALOG_DATABASE_URL = catalogUrl.href;
  process.env.CATALOG_ALLOWED_HOSTS = "shop.example,shopee.vn";
  await provisionLocalDatabase(dbUrl.href, authUrl.href, crmUrl.href, workerUrl.href, catalogUrl.href);
  catalogPool = await new sql.ConnectionPool(databaseConfig(catalogUrl.href)).connect();
});

after(async () => {
  await catalogPool?.close();
  if (admin) {
    await admin.request().query(`ALTER DATABASE [${database}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${database}]; IF SUSER_ID(N'${catalogUrl.username}') IS NOT NULL DROP LOGIN [${catalogUrl.username}]`);
    await admin.close();
  }
});

test("catalog admin publishes only allowlisted products and can hide them", async () => {
  await assert.rejects(publishCatalogGift("admin", { title: "No link", platform: "SHOPEE", affiliateUrl: "" }), /liên kết/i);
  const item = await publishCatalogGift("admin", {
    title: "Bộ trà", platform: "SHOPEE", affiliateUrl: "https://m.shop.example/p/1", originalUrl: null,
    tags: [{ type: "LIKE", text: "trà xanh" }, { type: "TABOO", text: "đồ thủy tinh" }],
    groups: ["Bạn bè"],
  });
  assert.equal(item.title, "Bộ trà");
  assert.equal(item.originalUrl, null);
  assert.equal(item.tags.find(tag => tag.text === "trà xanh")?.normalizedTag, "trà xanh");
  assert.deepEqual(item.groups, ["Bạn bè"]);
  assert.equal((await listCatalogGifts()).length, 1);
  assert.equal(await setCatalogGiftActive(item.catalogItemId, false), true);
  assert.equal((await listCatalogGifts())[0].isActive, false);
  await assert.rejects(catalogPool.request().query("SELECT * FROM dbo.Relatives"), error => error instanceof sql.RequestError && error.number === 229);
  await assert.rejects(catalogPool.request().query("SELECT * FROM dbo.UserGifts"), error => error instanceof sql.RequestError && error.number === 229);
});
