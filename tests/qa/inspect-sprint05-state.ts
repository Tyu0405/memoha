import { mkdir, writeFile } from "node:fs/promises";
import { createHmac } from "node:crypto";
import { resolve } from "node:path";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";

const qaDatabase = "memoha_qa_sprint05_974ffb8ee3";
const fixtureRunId = "a5fb7faa";
const configuredConnection = process.env.MIGRATION_DATABASE_URL;
if (!configuredConnection) throw new Error("MIGRATION_DATABASE_URL is required.");
const connectionUrl = new URL(configuredConnection);
if (connectionUrl.protocol !== "mssql:" || !["localhost", "127.0.0.1"].includes(connectionUrl.hostname) ||
    !["memoha", qaDatabase].includes(decodeURIComponent(connectionUrl.pathname.slice(1)))) {
  throw new Error("Refused: MIGRATION_DATABASE_URL is not an expected local Memoha connection.");
}
connectionUrl.pathname = `/${qaDatabase}`;

const pool = await new sql.ConnectionPool(databaseConfig(connectionUrl.toString())).connect();
let result: Record<string, unknown>;
try {
  const identity = (await pool.request().query<{ databaseName: string; databaseId: number }>(
    "SELECT DB_NAME() AS databaseName, DB_ID() AS databaseId",
  )).recordset[0];
  if (identity.databaseName !== qaDatabase || identity.databaseId !== 9) throw new Error("Refused: inspection is not on QA DB_ID 9.");
  const users = (await pool.request()
    .input("run", sql.NVarChar(40), `%${fixtureRunId}-%@example.test`)
    .query<{ id: string; email: string; app_role: string; account_status: string }>(`
      SELECT id,email,app_role,account_status FROM dbo.[user]
      WHERE id IN (N'761457f6-bb0e-4452-bc85-0f0db4f2ba39',N'031c180a-35a9-40ca-8e28-25f7a3daea31')
         OR email LIKE @run
      ORDER BY email
    `)).recordset;
  const activeAdmins = (await pool.request().query<{ count: number }>(
    "SELECT COUNT(*) AS count FROM dbo.[user] WHERE app_role='CATALOG_ADMIN' AND account_status='ACTIVE'",
  )).recordset[0].count;
  const sessionCounts = (await pool.request().query<{ userId: string; count: number; latestExpiry: Date | null }>(`
    SELECT userId,COUNT(*) AS count,MAX(expiresAt) AS latestExpiry
    FROM dbo.[session]
    WHERE userId IN (N'761457f6-bb0e-4452-bc85-0f0db4f2ba39',N'031c180a-35a9-40ca-8e28-25f7a3daea31')
    GROUP BY userId
  `)).recordset;
  const secret = process.env.BETTER_AUTH_SECRET;
  const rateLimits: Array<{ fixture: string; count: number | null; ageSeconds: number | null }> = [];
  if (secret) {
    const emails = [
      ["base-admin", "qa.sprint05.20261105@example.test"],
      ["base-user", "qa.sprint05.user.20261105@example.test"],
      ["run-user-1", `qa-sprint04-${fixtureRunId}-1@example.test`],
      ["run-admin-12", `qa-sprint04-${fixtureRunId}-12@example.test`],
    ] as const;
    for (const [fixture, email] of emails) {
      const digest = createHmac("sha256", secret).update(email.toLowerCase().trim()).digest("hex");
      const key = `account:/sign-in/email:${digest}`;
      const row = (await pool.request().input("key", sql.NVarChar(255), key).query<{ count: number; lastRequest: number | string }>(
        "SELECT [count],lastRequest FROM dbo.rateLimit WHERE [key]=@key",
      )).recordset[0];
      rateLimits.push({ fixture, count: row?.count ?? null, ageSeconds: row ? Math.round((Date.now() - Number(row.lastRequest)) / 1000) : null });
    }
  }
  result = {
    checkedAtUtc: new Date().toISOString(),
    database: identity,
    fixtureRunId,
    inspectedFixtureCount: users.length,
    users,
    activeAdminCount: activeAdmins,
    remainingBaseSessionMetadata: sessionCounts,
    signInRateLimitMetadata: rateLimits,
    secretsRecorded: false,
  };
} finally {
  await pool.close();
}

const evidencePath = resolve("tests/qa/evidence/sprint05-post-suite-state-20261105.json");
await mkdir(resolve("tests/qa/evidence"), { recursive: true });
await writeFile(evidencePath, `${JSON.stringify(result, null, 2)}\n`, "utf8");
console.log(JSON.stringify({ ...result, evidencePath }, null, 2));
