import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";

const database = `memoha_migrate_${randomUUID().replaceAll("-", "")}`;
const adminUrl = new URL(process.env.TEST_DATABASE_URL!);
assert.ok(["localhost", "127.0.0.1"].includes(adminUrl.hostname));
const databaseUrl = new URL(adminUrl.href);
databaseUrl.pathname = `/${database}`;
let admin: sql.ConnectionPool;
let db: sql.ConnectionPool;

async function runner() {
  return (await import("../../scripts/migrate.ts")).migrate;
}

async function dropAllDbObjects(pool: sql.ConnectionPool, dropMigrationsTable = false) {
  await pool.request().query("DECLARE @pol nvarchar(max) = N''; SELECT @pol += N'DROP SECURITY POLICY ' + QUOTENAME(s.name) + N'.' + QUOTENAME(p.name) + N'; ' FROM sys.security_policies p JOIN sys.schemas s ON s.schema_id = p.schema_id; IF @pol <> N'' EXEC(@pol);");
  await pool.request().query("DECLARE @fk nvarchar(max) = N''; SELECT @fk += N'ALTER TABLE ' + QUOTENAME(s.name) + N'.' + QUOTENAME(t.name) + N' DROP CONSTRAINT ' + QUOTENAME(f.name) + N'; ' FROM sys.foreign_keys f JOIN sys.tables t ON t.object_id = f.parent_object_id JOIN sys.schemas s ON s.schema_id = t.schema_id; IF @fk <> N'' EXEC(@fk);");
  await pool.request().query("DECLARE @pr nvarchar(max) = N''; SELECT @pr += N'DROP PROCEDURE ' + QUOTENAME(s.name) + N'.' + QUOTENAME(p.name) + N'; ' FROM sys.procedures p JOIN sys.schemas s ON s.schema_id = p.schema_id; IF @pr <> N'' EXEC(@pr);");
  await pool.request().query("DECLARE @fn nvarchar(max) = N''; SELECT @fn += N'DROP FUNCTION ' + QUOTENAME(s.name) + N'.' + QUOTENAME(o.name) + N'; ' FROM sys.objects o JOIN sys.schemas s ON s.schema_id = o.schema_id WHERE o.type IN ('FN', 'IF', 'TF'); IF @fn <> N'' EXEC(@fn);");
  await pool.request().query("DECLARE @vw nvarchar(max) = N''; SELECT @vw += N'DROP VIEW ' + QUOTENAME(s.name) + N'.' + QUOTENAME(v.name) + N'; ' FROM sys.views v JOIN sys.schemas s ON s.schema_id = v.schema_id; IF @vw <> N'' EXEC(@vw);");
  if (dropMigrationsTable) {
    await pool.request().query("DECLARE @tb nvarchar(max) = N''; SELECT @tb += N'DROP TABLE ' + QUOTENAME(s.name) + N'.' + QUOTENAME(t.name) + N'; ' FROM sys.tables t JOIN sys.schemas s ON s.schema_id = t.schema_id; IF @tb <> N'' EXEC(@tb);");
  } else {
    await pool.request().query("DECLARE @tb nvarchar(max) = N''; SELECT @tb += N'DROP TABLE ' + QUOTENAME(s.name) + N'.' + QUOTENAME(t.name) + N'; ' FROM sys.tables t JOIN sys.schemas s ON s.schema_id = t.schema_id WHERE t.name <> 'schema_migrations'; IF @tb <> N'' EXEC(@tb);");
  }
  await pool.request().query("DECLARE @rl nvarchar(max) = N''; SELECT @rl += N'DROP ROLE ' + QUOTENAME(name) + N'; ' FROM sys.database_principals WHERE type = 'R' AND name IN ('memoha_auth', 'memoha_runtime', 'memoha_worker', 'memoha_catalog'); IF @rl <> N'' EXEC(@rl);");
}

before(async () => {
  admin = await new sql.ConnectionPool(databaseConfig(adminUrl.href)).connect();
  await admin.request().query(`CREATE DATABASE [${database}]`);
  db = await new sql.ConnectionPool(databaseConfig(databaseUrl.href)).connect();
  await db.request().query("CREATE USER app_catalog WITHOUT LOGIN");
});

after(async () => {
  await db?.close();
  if (admin) {
    await admin.request().query(`ALTER DATABASE [${database}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${database}]`);
    await admin.close();
  }
});

test("first migration creates five auth tables, Unicode name and server-owned status fields", async () => {
  const migrate = await runner();
  await migrate(databaseUrl.href);
  const tables = await db.request().query<{ name: string }>(
    "SELECT name FROM sys.tables WHERE name IN ('user','account','session','verification','rateLimit') ORDER BY name",
  );
  assert.deepEqual(tables.recordset.map((row) => row.name), ["account", "rateLimit", "session", "user", "verification"]);
  const nameColumn = await db.request().query<{ type_name: string; max_length: number }>(`
    SELECT TYPE_NAME(system_type_id) AS type_name, max_length
    FROM sys.columns WHERE object_id=OBJECT_ID(N'dbo.user') AND name='name'
  `);
  assert.equal(nameColumn.recordset[0].type_name, "nvarchar");
  assert.equal(nameColumn.recordset[0].max_length, 510);
  const userColumns = await db.request().query<{ name: string }>(
    "SELECT name FROM sys.columns WHERE object_id=OBJECT_ID(N'dbo.user') AND name IN ('account_status','app_role')",
  );
  assert.equal(userColumns.recordset.length, 2);
});

test("rerun preserves schema, user data and migration metadata", async () => {
  const migrate = await runner();
  const userId = randomUUID();
  await db.request().query(`
    INSERT dbo.[user] (id, name, email, emailVerified, createdAt, updatedAt)
    VALUES ('${userId}', N'Đỗ Hoàng', 'hoang@example.test', 1, SYSUTCDATETIME(), SYSUTCDATETIME())
  `);
  await migrate(databaseUrl.href);
  const user = await db.request().query<{ name: string }>(`SELECT name FROM dbo.[user] WHERE id='${userId}'`);
  assert.equal(user.recordset[0].name, "Đỗ Hoàng");
  const count = await db.request().query<{ n: number }>("SELECT COUNT(*) AS n FROM dbo.schema_migrations");
  assert.ok(count.recordset[0].n >= 1);
});

test("same migration version with a changed checksum is refused", async () => {
  const migrate = await runner();
  const original = (await db.request().query("SELECT checksum FROM dbo.schema_migrations WHERE version='001'")).recordset[0].checksum;
  await db.request().query("UPDATE dbo.schema_migrations SET checksum=REPLICATE('0',64) WHERE version='001'");
  try {
    await assert.rejects(migrate(databaseUrl.href), /checksum/i);
  } finally {
    await db.request().input("checksum", original).query("UPDATE dbo.schema_migrations SET checksum=@checksum WHERE version='001'");
  }
});

test("failed metadata write rolls back the entire migration DDL", async () => {
  const migrate = await runner();
  await dropAllDbObjects(db, false);
  await db.request().query("DELETE dbo.schema_migrations");
  await db.request().batch("CREATE TRIGGER dbo.reject_migration ON dbo.schema_migrations INSTEAD OF INSERT AS THROW 51000, 'MIGRATION_TEST_INSERT_REFUSED', 1;");
  try {
    await assert.rejects(migrate(databaseUrl.href), /MIGRATION_TEST_INSERT_REFUSED/);
    const tables = await db.request().query("SELECT name FROM sys.tables ORDER BY name");
    assert.deepEqual(tables.recordset, [{ name: "schema_migrations" }]);
    assert.equal((await db.request().query("SELECT COUNT(*) AS n FROM dbo.schema_migrations")).recordset[0].n, 0);
  } finally {
    await db.request().query("DROP TRIGGER dbo.reject_migration");
  }
});

test("concurrent runners apply each migration exactly once on an empty database", async () => {
  const migrate = await runner();
  await dropAllDbObjects(db, true);
  await Promise.all([migrate(databaseUrl.href), migrate(databaseUrl.href)]);
  const result = await db.request().query("SELECT version,COUNT(*) AS n FROM dbo.schema_migrations GROUP BY version ORDER BY version");
  assert.deepEqual(result.recordset, [
    { version: "001", n: 1 }, { version: "002", n: 1 }, { version: "003", n: 1 },
    { version: "004", n: 1 }, { version: "005", n: 1 }, { version: "006", n: 1 },
    { version: "007", n: 1 }, { version: "008", n: 1 }, { version: "009", n: 1 },
    { version: "010", n: 1 }, { version: "011", n: 1 }, { version: "012", n: 1 },
    { version: "013", n: 1 }, { version: "014", n: 1 }, { version: "015", n: 1 },
    { version: "016", n: 1 },
    { version: "017", n: 1 },
    { version: "018", n: 1 },
    { version: "019", n: 1 }, { version: "020", n: 1 }, { version: "021", n: 1 },
    { version: "022", n: 1 }, { version: "023", n: 1 }, { version: "024", n: 1 },
    { version: "025", n: 1 },
  ]);
});
