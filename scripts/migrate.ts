import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import sql from "mssql";

// The staging exception is invocation-scoped and never relaxes the production login rule.
export function validateMigrationIdentity(url: URL, env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.MEMOHA_STAGING_MIGRATION === "1") {
    if (env.NODE_ENV !== "production" || url.hostname !== "db" ||
        url.pathname !== "/memoha_staging" || decodeURIComponent(url.username) !== "stg_migrator") {
      throw new Error("Staging migration identity or target mismatch");
    }
    return true;
  }
  if (env.MEMOHA_STAGING_MIGRATION !== undefined) {
    throw new Error("Invalid staging migration opt-in");
  }
  if (env.NODE_ENV === "production" && decodeURIComponent(url.username).toLowerCase() !== "app_migrator") {
    throw new Error("Production migrations require the dedicated app_migrator login");
  }
  return false;
}

export function validateConnectedStagingIdentity(identity: {
  database_name: string; login_name: string; user_name: string;
} | undefined): void {
  if (identity?.database_name !== "memoha_staging" || identity.login_name !== "stg_migrator" ||
      identity.user_name !== "app_migrator") {
    throw new Error("Connected staging migration identity mismatch");
  }
}

export async function migrate(databaseUrl: string, throughVersion?: string): Promise<void> {
  if (throughVersion && !/^\d{3}$/.test(throughVersion)) throw new Error("Migration version must use three digits");
  const url = new URL(databaseUrl);
  if (url.protocol !== "mssql:" || !url.username || !url.pathname.slice(1)) {
    throw new Error("Expected an mssql URL with a login and database");
  }
  const stagingIdentity = validateMigrationIdentity(url);
  const directory = new URL("../migrations/", import.meta.url);
  const migrations: { version: string; source: string; checksum: string }[] = [];
  for (const file of (await readdir(directory)).filter((name) => name.endsWith(".sql")).sort()) {
    const match = /^V(\d{3})__[a-zA-Z0-9_]+\.sql$/.exec(file);
    if (!match || migrations.some((migration) => migration.version === match[1])) {
      throw new Error("Invalid or duplicate migration version");
    }
    // Git on Windows may check out CRLF; identical SQL must retain its checksum.
    const source = (await readFile(new URL(file, directory), "utf8")).replaceAll("\r\n", "\n");
    migrations.push({ version: match[1], source, checksum: createHash("sha256").update(source).digest("hex") });
  }
  const pool = new sql.ConnectionPool({
    server: url.hostname,
    port: Number(url.port || 1433),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.slice(1)),
    options: { encrypt: true, trustServerCertificate: url.searchParams.get("trustServerCertificate") === "true" },
    // A dedicated single-connection pool holds the session lock across transactions.
    pool: { max: 1, min: 1 },
    requestTimeout: 60_000,
  });
  try {
    await pool.connect();
    if (stagingIdentity) {
      const identity = await pool.request().query<{
        database_name: string; login_name: string; user_name: string;
      }>("SELECT DB_NAME() AS database_name, ORIGINAL_LOGIN() AS login_name, USER_NAME() AS user_name");
      validateConnectedStagingIdentity(identity.recordset[0]);
    }
    await pool.request().batch(`
      DECLARE @result int;
      EXEC @result = sys.sp_getapplock @Resource=N'memoha:migrations',
        @LockMode='Exclusive', @LockOwner='Session', @LockTimeout=30000;
      IF @result < 0 THROW 51000, 'Cannot acquire migration lock', 1;
      IF OBJECT_ID(N'dbo.schema_migrations', N'U') IS NULL
        CREATE TABLE dbo.schema_migrations (
          version varchar(3) NOT NULL PRIMARY KEY,
          checksum char(64) NOT NULL,
          applied_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
          applied_by nvarchar(128) NOT NULL DEFAULT ORIGINAL_LOGIN()
        );
    `);
    const applied = (await pool.request().query<{ version: string; checksum: string }>(
      "SELECT version, checksum FROM dbo.schema_migrations ORDER BY version",
    )).recordset;
    for (const previous of applied) {
      if (migrations.find((migration) => migration.version === previous.version)?.checksum !== previous.checksum) {
        throw new Error(`Migration checksum mismatch for version ${previous.version}`);
      }
    }
    for (const migration of migrations.filter((item) => !throughVersion || item.version <= throughVersion)) {
      if (applied.some((previous) => previous.version === migration.version)) continue;
      const transaction = new sql.Transaction(pool);
      await transaction.begin();
      let rolledBack = false;
      transaction.on("rollback", () => { rolledBack = true; });
      try {
        await transaction.request().batch(`
          IF APPLOCK_MODE('public', 'memoha:migrations', 'Session') <> 'Exclusive'
            THROW 51000, 'Migration lock was lost', 1;
        `);
        await transaction.request().batch(migration.source);
        await transaction.request()
          .input("version", sql.VarChar(3), migration.version)
          .input("checksum", sql.Char(64), migration.checksum)
          .query("INSERT dbo.schema_migrations (version,checksum) VALUES (@version,@checksum)");
        await transaction.commit();
      } catch (error) {
        if (!rolledBack) await transaction.rollback();
        throw error;
      }
    }
  } finally {
    // Closing the dedicated pool also releases the session application lock.
    await pool.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const databaseUrl = process.env.MIGRATION_DATABASE_URL;
  if (!databaseUrl) {
    console.error("Set MIGRATION_DATABASE_URL before running migrations");
    process.exitCode = 1;
  } else {
    try {
      await migrate(databaseUrl);
      console.log("Database migrations complete");
    } catch {
      console.error("Database migration failed; check database access, migration files and checksums");
      process.exitCode = 1;
    }
  }
}
