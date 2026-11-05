import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { argon2id, hash } from "argon2";
import sql from "mssql";
import { getAuth } from "../../src/server/auth/auth.ts";
import { databaseConfig } from "../../src/server/db/pools.ts";
import { withUserContext } from "../../src/server/db/tenant.ts";
import { uploadDirectory } from "../../src/server/uploads/storage.ts";

const qaDatabase = "memoha_qa_sprint05_974ffb8ee3";
const baseURL = "http://localhost:3000";
const runId = "c7d304f0";
const adminId = "761457f6-bb0e-4452-bc85-0f0db4f2ba39";
const adminEmail = process.env.QA_ADMIN_EMAIL || "qa.sprint05.20261105@example.test";
const userEmail = "qa.sprint05.user.20261105@example.test";
const databaseVariables = ["AUTH_DATABASE_URL", "CRM_DATABASE_URL", "WORKER_DATABASE_URL", "CATALOG_DATABASE_URL", "MIGRATION_DATABASE_URL"] as const;

if (process.env.QA_SPRINT04_DISPOSABLE_DB !== "1") throw new Error("Refused: cleanup requires QA_SPRINT04_DISPOSABLE_DB=1.");
process.env.BETTER_AUTH_URL = baseURL;
for (const name of databaseVariables) {
  const url = new URL(process.env[name] || "");
  if (url.protocol !== "mssql:" || !["localhost", "127.0.0.1"].includes(url.hostname) || !url.username || !url.password || !["memoha", qaDatabase].includes(decodeURIComponent(url.pathname.slice(1)))) {
    throw new Error(`Refused: ${name} is not an expected local Memoha connection.`);
  }
  url.pathname = `/${qaDatabase}`;
  process.env[name] = url.toString();
}

const connections: Record<string, { databaseName: string; databaseId: number }> = {};
for (const name of databaseVariables) {
  const pool = await new sql.ConnectionPool(databaseConfig(process.env[name]!)).connect();
  try {
    const identity = (await pool.request().query<{ databaseName: string; databaseId: number }>("SELECT DB_NAME() AS databaseName, DB_ID() AS databaseId")).recordset[0];
    connections[name] = identity;
    if (identity.databaseName !== qaDatabase || identity.databaseId !== 9) throw new Error(`Refused: ${name} is not DB_ID 9.`);
  } finally {
    await pool.close();
  }
}

const masterURL = new URL(process.env.MIGRATION_DATABASE_URL!);
masterURL.pathname = "/master";
const master = await new sql.ConnectionPool(databaseConfig(masterURL.toString())).connect();
try {
  const databases = (await master.request().query<{ name: string; databaseId: number; state: string }>(
    "SELECT name,database_id AS databaseId,state_desc AS state FROM sys.databases WHERE name IN (N'memoha',N'memoha_qa_sprint05_974ffb8ee3')",
  )).recordset;
  if (!databases.some(db => db.name === "memoha" && db.databaseId === 8 && db.state === "ONLINE") ||
      !databases.some(db => db.name === qaDatabase && db.databaseId === 9 && db.state === "ONLINE")) throw new Error("Refused: database identities changed.");
} finally {
  await master.close();
}

const buildId = (await import("node:fs/promises")).readFile(new URL("../../.next/BUILD_ID", import.meta.url), "utf8").then(value => value.trim());
const servedBuild = await buildId;
const health = await fetch(`${baseURL}/api/health`);
if (health.status !== 200 || servedBuild !== "Qbcjf4gONCX7VhsVRSHb_" || (await fetch(`${baseURL}/_next/static/${servedBuild}/_buildManifest.js`)).status !== 200) {
  throw new Error("Refused: the single existing :3000 server is not healthy on the approved build.");
}

const pool = await new sql.ConnectionPool(databaseConfig(process.env.MIGRATION_DATABASE_URL!)).connect();
let candidates: Array<{ id: string; email: string; app_role: string; account_status: string }>;
try {
  const users = (await pool.request().query<{ id: string; email: string; app_role: string; account_status: string }>(
    "SELECT id,email,app_role,account_status FROM dbo.[user] ORDER BY email",
  )).recordset;
  if (users.length !== 14 || users.some(user => !user.email.endsWith("@example.test"))) throw new Error("Refused: QA DB does not contain exactly the two base fixtures plus this run's 12 test accounts.");
  const admin = users.find(user => user.id === adminId && user.email === adminEmail && user.app_role === "CATALOG_ADMIN" && user.account_status === "ACTIVE");
  const ordinary = users.find(user => user.email === userEmail && user.app_role === "USER" && user.account_status === "ACTIVE");
  if (!admin || !ordinary) throw new Error("Refused: base QA fixtures do not match the approved Admin/USER identities.");
  candidates = users.filter(user => new RegExp(`^qa-sprint04-${runId}-(?:[1-9]|1[0-2])@example\\.test$`).test(user.email));
  if (candidates.length !== 12 || candidates.some(user => user.account_status !== "ACTIVE" && user.account_status !== "DISABLED")) {
    throw new Error("Refused: the 12 generated candidates do not match the interrupted test run.");
  }
  if (candidates.some(user => user.email.endsWith("-12@example.test") ? user.app_role !== "CATALOG_ADMIN" : user.app_role !== "USER")) {
    throw new Error("Refused: generated fixture roles do not match the interrupted test run.");
  }
  const candidateIds = new Set(candidates.map(user => user.id));
  if (users.some(user => user.id !== adminId && user.email !== userEmail && !candidateIds.has(user.id))) throw new Error("Refused: an unexpected account is present in QA DB.");
  for (const user of candidates) {
    if (existsSync(resolve(uploadDirectory(user.id)))) throw new Error("Refused: an interrupted fixture has an upload directory; preserve it for manual review.");
    const consent = await withUserContext(user.id, async tx => (await tx.request()
      .input("id", sql.VarChar(36), user.id)
      .query<{ count: number }>("SELECT COUNT(*) AS count FROM dbo.ConsentRecords WHERE user_id=@id AND purpose='TERMS_AND_PRIVACY' AND policy_version='v1.0' AND status='GRANTED'"))
      .recordset[0].count);
    if (consent < 1) throw new Error("Refused: a generated fixture lacks its official onboarding consent record.");
  }
} finally {
  await pool.close();
}

const ephemeralPassword = `QaRecover-${randomUUID()}-Aa1!`;
const passwordHash = await hash(ephemeralPassword, { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
const authPool = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
try {
  const update = await authPool.request()
    .input("id", sql.NVarChar(36), adminId)
    .input("email", sql.NVarChar(255), adminEmail)
    .input("password", sql.NVarChar(sql.MAX), passwordHash)
    .query(`UPDATE a SET password=@password,updatedAt=SYSUTCDATETIME()
      FROM dbo.account a JOIN dbo.[user] u ON u.id=a.userId
      WHERE u.id=@id AND u.email=@email AND u.app_role='CATALOG_ADMIN' AND u.account_status='ACTIVE' AND a.providerId='credential';`);
  if (update.rowsAffected[0] !== 1) throw new Error("Refused: did not rotate exactly one disposable Admin credential.");
} finally {
  await authPool.close();
}

const signIn = await getAuth().api.signInEmail({ body: { email: adminEmail, password: ephemeralPassword }, asResponse: true });
if (!signIn.ok) throw new Error(`In-process QA Admin sign-in failed with HTTP ${signIn.status}.`);
const setCookie = signIn.headers.getSetCookie().find(value => /(?:__Secure-)?better-auth\.session_token=/i.test(value.split(";", 1)[0]));
if (!setCookie) throw new Error("In-process QA Admin sign-in did not issue a session cookie.");
const cookiePair = setCookie.split(";", 1)[0];
const session = await getAuth().api.getSession({ headers: new Headers({ cookie: cookiePair }), query: { disableCookieCache: true } });
if (!session?.user || session.user.id !== adminId || session.user.app_role !== "CATALOG_ADMIN" || session.user.account_status !== "ACTIVE") {
  throw new Error("In-process session identity/state check failed for the QA Admin fixture.");
}
const liveSessionResponse = await fetch(`${baseURL}/api/auth/get-session`, { headers: { cookie: cookiePair } });
const liveSession = liveSessionResponse.ok ? await liveSessionResponse.json() as { user?: { id?: string; app_role?: string; account_status?: string } } : null;
if (!liveSession?.user || liveSession.user.id !== adminId || liveSession.user.app_role !== "CATALOG_ADMIN" || liveSession.user.account_status !== "ACTIVE") {
  throw new Error("The existing :3000 app did not accept the in-process Admin session.");
}

const outcomes: Array<{ accountId: string; httpStatus: number; businessStatus: string | null }> = [];
for (const user of candidates) {
  const response = await fetch(`${baseURL}/api/admin/users/${user.id}`, {
    method: "DELETE",
    headers: { cookie: cookiePair, "content-type": "application/json", origin: baseURL },
    body: JSON.stringify({ emailConfirmation: user.email, reason: "QA cleanup after interrupted Sprint-04 run" }),
  });
  const body = await response.json().catch(() => null) as { status?: string } | null;
  outcomes.push({ accountId: user.id, httpStatus: response.status, businessStatus: body?.status ?? null });
  if (![200, 202, 404].includes(response.status)) throw new Error(`QA Admin API cleanup failed with HTTP ${response.status} for one generated fixture.`);
}

const verifyPool = await new sql.ConnectionPool(databaseConfig(process.env.MIGRATION_DATABASE_URL!)).connect();
let remaining: Array<{ id: string; email: string }>;
try {
  remaining = (await verifyPool.request().query<{ id: string; email: string }>("SELECT id,email FROM dbo.[user] ORDER BY email")).recordset;
} finally {
  await verifyPool.close();
}

const result = {
  checkedAtUtc: new Date().toISOString(),
  action: "QA Admin API cleanup after interrupted suite; no extra web server started",
  runId,
  buildId: servedBuild,
  healthStatus: health.status,
  appConnections: connections,
  mainDatabasePreserved: { name: "memoha", databaseId: 8 },
  qaDatabase: { name: qaDatabase, databaseId: 9 },
  attemptedDeletes: outcomes.length,
  outcomes,
  remainingUserCount: remaining.length,
  remainingAccountsAreOnlyBaseFixtures: remaining.length === 2 && remaining.some(user => user.id === adminId) && remaining.some(user => user.email === userEmail),
  secretsRecorded: false,
};
const evidencePath = resolve("tests/qa/evidence/sprint05-orphaned-fixture-cleanup-20261105.json");
await mkdir(dirname(evidencePath), { recursive: true });
await writeFile(evidencePath, `${JSON.stringify(result, null, 2)}\n`, "utf8");
console.log(JSON.stringify({ ...result, evidencePath }, null, 2));
if (!result.remainingAccountsAreOnlyBaseFixtures) process.exitCode = 2;
