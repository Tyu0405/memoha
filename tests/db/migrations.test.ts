import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import sql from "mssql";

const base = process.env.TEST_DATABASE_URL;
assert.ok(base, "Set TEST_DATABASE_URL to a local SQL Server test login");
const url = new URL(base);
assert.ok(["127.0.0.1", "localhost"].includes(url.hostname), "Tests only create/drop local databases");
const database = `memoha_test_${randomUUID().replaceAll("-", "")}`;
const config = {
  server: url.hostname,
  port: Number(url.port || 1433),
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  database: "master",
  options: { encrypt: true, trustServerCertificate: url.searchParams.get("trustServerCertificate") === "true" },
};
let admin: sql.ConnectionPool;
let db: sql.ConnectionPool;
url.pathname = `/${database}`;
const databaseUrl = url.href;

before(async () => {
  admin = await new sql.ConnectionPool(config).connect();
  await admin.request().query(`CREATE DATABASE [${database}]`);
  db = await new sql.ConnectionPool({ ...config, database }).connect();
});

after(async () => {
  await db?.close();
  if (admin) {
    await admin.request().query(`ALTER DATABASE [${database}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${database}]`);
    await admin.close();
  }
});

async function runner() {
  return (await import("../../scripts/migrate.ts")).migrate;
}

test("first migration creates five auth tables, Unicode name and server-owned status fields", async () => {
  const migrate = await runner();
  await migrate(databaseUrl);
  const tables = await db.request().query("SELECT name FROM sys.tables WHERE name IN ('account','rateLimit','session','user','verification') ORDER BY name");
  assert.deepEqual(tables.recordset.map((row) => row.name), ["account", "rateLimit", "session", "user", "verification"]);
  const columns = await db.request().query("SELECT c.name, TYPE_NAME(c.user_type_id) AS type, c.max_length FROM sys.columns c WHERE object_id=OBJECT_ID('dbo.[user]')");
  assert.deepEqual(columns.recordset.find((row) => row.name === "name"), { name: "name", type: "nvarchar", max_length: 510 });
  assert.deepEqual(columns.recordset.find((row) => row.name === "id"), { name: "id", type: "varchar", max_length: 36 });
  const fks = await db.request().query("SELECT t.name AS table_name,c.name,TYPE_NAME(c.user_type_id) AS type,c.max_length FROM sys.columns c JOIN sys.tables t ON c.object_id=t.object_id WHERE t.name IN ('account','session') AND c.name='userId' ORDER BY t.name");
  assert.deepEqual(fks.recordset, [
    { table_name: "account", name: "userId", type: "varchar", max_length: 36 },
    { table_name: "session", name: "userId", type: "varchar", max_length: 36 },
  ]);
  const userId = randomUUID();
  await db.request().input("id", userId).query("INSERT dbo.[user] (id,name,email,emailVerified,createdAt,updatedAt) VALUES (@id,N'Hoàng','fake@example.test',0,SYSUTCDATETIME(),SYSUTCDATETIME())");
  const user = await db.request().query("SELECT name, account_status, app_role FROM dbo.[user]");
  assert.deepEqual(user.recordset, [{ name: "Hoàng", account_status: "PENDING_EMAIL", app_role: "USER" }]);
  await assert.rejects(db.request().query("UPDATE dbo.[user] SET app_role='SUPERUSER'"));
  await assert.rejects(db.request().query("UPDATE dbo.[user] SET account_status='INVALID'"));
});

test("rerun preserves schema, user data and migration metadata", async () => {
  const migrate = await runner();
  const before = await db.request().query("SELECT * FROM dbo.schema_migrations; SELECT object_id,modify_date FROM sys.tables ORDER BY name");
  await migrate(databaseUrl);
  const after = await db.request().query("SELECT * FROM dbo.schema_migrations; SELECT object_id,modify_date FROM sys.tables ORDER BY name");
  assert.deepEqual(after.recordsets, before.recordsets);
  assert.equal((await db.request().query("SELECT COUNT(*) AS n FROM dbo.[user]")).recordset[0].n, 1);
});

test("same migration version with a changed checksum is refused", async () => {
  const migrate = await runner();
  const original = (await db.request().query("SELECT checksum FROM dbo.schema_migrations WHERE version='001'")).recordset[0].checksum;
  await db.request().query("UPDATE dbo.schema_migrations SET checksum=REPLICATE('0',64) WHERE version='001'");
  try {
    await assert.rejects(migrate(databaseUrl), /checksum/i);
  } finally {
    await db.request().input("checksum", original).query("UPDATE dbo.schema_migrations SET checksum=@checksum WHERE version='001'");
  }
});

test("failed metadata write rolls back the entire migration DDL", async () => {
  const migrate = await runner();
  await db.request().query("DROP SECURITY POLICY dbo.TenantPolicy; DROP FUNCTION dbo.TenantAccess; DROP TABLE dbo.ConsentRecords,dbo.UserSettings; DROP ROLE memoha_auth; DROP ROLE memoha_runtime;");
  await db.request().query("DROP TABLE dbo.[session], dbo.account; DROP TABLE dbo.[user], dbo.verification, dbo.rateLimit; DELETE dbo.schema_migrations");
  await db.request().batch("CREATE TRIGGER dbo.reject_migration ON dbo.schema_migrations INSTEAD OF INSERT AS THROW 51000, 'MIGRATION_TEST_INSERT_REFUSED', 1;");
  try {
    await assert.rejects(migrate(databaseUrl), /MIGRATION_TEST_INSERT_REFUSED/);
    const tables = await db.request().query("SELECT name FROM sys.tables ORDER BY name");
    assert.deepEqual(tables.recordset, [{ name: "schema_migrations" }]);
    assert.equal((await db.request().query("SELECT COUNT(*) AS n FROM dbo.schema_migrations")).recordset[0].n, 0);
  } finally {
    await db.request().query("DROP TRIGGER dbo.reject_migration");
  }
});

test("concurrent runners apply each migration exactly once on an empty database", async () => {
  const migrate = await runner();
  await db.request().query("DROP TABLE dbo.schema_migrations");
  await Promise.all([migrate(databaseUrl), migrate(databaseUrl)]);
  const result = await db.request().query("SELECT version,COUNT(*) AS n FROM dbo.schema_migrations GROUP BY version ORDER BY version");
  assert.deepEqual(result.recordset, [{ version: "001", n: 1 }, { version: "002", n: 1 }]);
});
