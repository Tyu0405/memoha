import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sql from "mssql";
import { databaseConfig } from "../src/server/db/pools.ts";

const qaDatabase = "memoha_qa_sprint05_974ffb8ee3";
const qaUserId = "761457f6-bb0e-4452-bc85-0f0db4f2ba39";
const names = ["AUTH_DATABASE_URL", "CRM_DATABASE_URL", "WORKER_DATABASE_URL", "CATALOG_DATABASE_URL", "MIGRATION_DATABASE_URL"] as const;
const urls = Object.fromEntries(names.map(name => {
  const source = new URL(process.env[name] || "");
  if (!["localhost", "127.0.0.1"].includes(source.hostname) || decodeURIComponent(source.pathname.slice(1)) !== "memoha") {
    throw new Error("Refused: source configuration is not the expected local memoha database");
  }
  source.pathname = `/${qaDatabase}`;
  return [name, source.toString()];
})) as Record<typeof names[number], string>;
const evidencePath = path.resolve("tests/qa/evidence/qa-db-recreated-identity-20261105.json");
const source = (await readFile("migrations/V025__account_delete_retention_cleanup.sql", "utf8")).replaceAll("\r\n", "\n");
const sourceChecksum = createHash("sha256").update(source).digest("hex");
const connections: Record<string, { databaseName: string; databaseId: number }> = {};

for (const name of names) {
  const pool = await new sql.ConnectionPool(databaseConfig(urls[name])).connect();
  try {
    const identity = (await pool.request().query<{ databaseName: string; databaseId: number }>(
      "SELECT DB_NAME() AS databaseName, DB_ID() AS databaseId",
    )).recordset[0];
    connections[name] = identity;
    if (identity.databaseName !== qaDatabase || identity.databaseId !== 9) throw new Error("Refused: an application connection did not resolve to QA DB_ID 9");
  } finally {
    await pool.close();
  }
}

const adminUrl = new URL(urls.MIGRATION_DATABASE_URL);
const masterUrl = new URL(adminUrl);
masterUrl.pathname = "/master";
const master = await new sql.ConnectionPool(databaseConfig(masterUrl.toString())).connect();
let databases: { name: string; databaseId: number; state: string }[];
try {
  databases = (await master.request().query<{ name: string; databaseId: number; state: string }>(
    "SELECT name, database_id AS databaseId, state_desc AS state FROM sys.databases WHERE name IN (N'memoha',N'memoha_qa_sprint05_974ffb8ee3') ORDER BY database_id",
  )).recordset;
} finally {
  await master.close();
}
if (!databases.some(row => row.name === "memoha" && row.databaseId === 8 && row.state === "ONLINE") ||
    !databases.some(row => row.name === qaDatabase && row.databaseId === 9 && row.state === "ONLINE")) {
  throw new Error("Database identity verification failed");
}

const pool = await new sql.ConnectionPool(databaseConfig(urls.MIGRATION_DATABASE_URL)).connect();
try {
  const serverName = (await pool.request().query<{ serverName: string }>("SELECT @@SERVERNAME AS serverName")).recordset[0].serverName;
  const migrations = (await pool.request().input("version", sql.VarChar(3), "025").query<{ version: string; checksum: string }>(
    "SELECT version, checksum FROM dbo.schema_migrations WHERE version=@version",
  )).recordset;
  const account = (await pool.request().input("id", sql.VarChar(36), qaUserId).query<{
    id: string; email: string; emailVerified: number; account_status: string; app_role: string;
  }>("SELECT id,email,emailVerified,account_status,app_role FROM dbo.[user] WHERE id=@id")).recordset[0] ?? null;
  const counts = (await pool.request().query<{ total: number; testDomain: number; nonTestDomain: number }>(
    "SELECT COUNT(*) AS total,COALESCE(SUM(CASE WHEN email LIKE N'%@example.test' THEN 1 ELSE 0 END),0) AS testDomain,COALESCE(SUM(CASE WHEN email NOT LIKE N'%@example.test' THEN 1 ELSE 0 END),0) AS nonTestDomain FROM dbo.[user]",
  )).recordset[0];
  const databaseChecksum = migrations[0]?.checksum ?? null;
  const result = {
    checkedAtUtc: new Date().toISOString(),
    verification: "read-only after approved QA DB recreation",
    server: serverName,
    connectionTarget: new URL(urls.MIGRATION_DATABASE_URL).hostname,
    databases,
    appConnections: Object.fromEntries(names.map(name => [name, connections[name]])),
    v025: { applied: migrations.length === 1, databaseChecksum, sourceChecksum, checksumMatches: databaseChecksum?.toLowerCase() === sourceChecksum },
    fixture: account ? { userId: account.id, email: account.email, emailVerified: Boolean(account.emailVerified), appRole: account.app_role, accountStatus: account.account_status } : null,
    userCounts: counts,
    verificationCommand: "node --env-file-if-exists=.env.local --import tsx scripts/verify-qa-v025-readonly.ts",
    credentialsOrSecretsRecorded: false,
  };
  await mkdir(path.dirname(evidencePath), { recursive: true });
  await writeFile(evidencePath, `${JSON.stringify(result, null, 2)}\n`, "utf8");
  console.log(JSON.stringify({ ...result, evidencePath }));
  if (!result.v025.applied || !result.v025.checksumMatches || !result.fixture || counts.nonTestDomain !== 0) process.exitCode = 2;
} finally {
  await pool.close();
}
