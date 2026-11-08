import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";
import { migrate } from "../../scripts/migrate.ts";
import { issueAgeAttestation } from "../../src/server/auth/age-attestation.ts";

const database = `memoha_test_${randomUUID().replaceAll("-", "")}`;
const testUrl = new URL(process.env.TEST_DATABASE_URL!);
assert.ok(["localhost", "127.0.0.1"].includes(testUrl.hostname));
let admin: sql.ConnectionPool;
let db: sql.ConnectionPool;
let auth: Awaited<ReturnType<typeof import("../../src/server/auth/auth.ts")["getAuth"]>>;
let guards: typeof import("../../src/server/auth/require-user.ts");
const origin = "http://localhost:3000";
let source = 0;
async function request(path: string, body?: object, ip = `192.0.2.${++source}`, cookie = "") {
  return auth.handler(new Request(`${origin}/api/auth${path}`, {
    method: body ? "POST" : "GET",
    headers: { "content-type": "application/json", origin, "x-forwarded-for": ip, cookie, host: "evil.example", "x-age-attestation": issueAgeAttestation({ isAtLeast16: true, termsAccepted: true, privacyAccepted: true })! },
    ...(body ? { body: JSON.stringify(body) } : {}),
  }));
}
async function message(email: string, subject: string) {
  const result = await fetch(`http://127.0.0.1:8025/api/v1/search?query=${encodeURIComponent(`to:${email} subject:${subject}`)}`).then(r => r.json());
  assert.ok(result.messages?.length, "SMTP delivered the expected message");
  return fetch(`http://127.0.0.1:8025/api/v1/message/${result.messages[0].ID}`).then(r => r.json());
}
async function emailLink(email: string, subject: string) {
  const mail = await message(email, subject);
  return new URL(mail.HTML.match(/href="([^"]+)"/)[1].replaceAll("&amp;", "&"));
}
const email = `auth-${randomUUID()}@example.test`;
let userId: string;
let cookie: string;
before(async () => {
  admin = await new sql.ConnectionPool(databaseConfig(testUrl.href)).connect();
  await admin.request().query(`CREATE DATABASE [${database}]`);
  testUrl.pathname = `/${database}`;
  await migrate(testUrl.href);
  db = await new sql.ConnectionPool(databaseConfig(testUrl.href)).connect();
  await db.request().query("CREATE USER app_auth FOR LOGIN app_auth; ALTER ROLE memoha_auth ADD MEMBER app_auth");
  const applicationUrl = new URL(process.env.AUTH_DATABASE_URL!);
  applicationUrl.pathname = `/${database}`;
  process.env.AUTH_DATABASE_URL = applicationUrl.href;
  process.env.BETTER_AUTH_URL = origin;
  process.env.BETTER_AUTH_SECRET = "test-only-secret-with-at-least-32-characters";
  process.env.SMTP_FROM = "Memoha <no-reply@example.test>";
  process.env.SMTP_HOST = "127.0.0.1";
  process.env.SMTP_PORT = "1025";
  const module = await import("../../src/server/auth/auth.ts");
  auth = module.getAuth();
  guards = await import("../../src/server/auth/require-user.ts");
});
after(async () => {
  if (auth) await (await import("../../src/server/auth/auth.ts")).getAuthDatabase().destroy();
  await db?.close();
  if (admin) {
    await admin.request().query(`ALTER DATABASE [${database}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${database}]`);
    await admin.close();
  }
});
test("password boundaries, Unicode, server-owned fields and unverified CRM denial", async () => {
  assert.equal((await request("/sign-up/email", { name: "Hoàng", email, password: "12345" })).status, 400);
  assert.equal((await request("/sign-up/email", { name: "Hoàng", email, password: "x".repeat(65) })).status, 400);
  for (const password of ["x".repeat(64), "      "]) {
    assert.equal((await request("/sign-up/email", { name: "Hoàng", email: `${randomUUID()}@example.test`, password })).status, 200);
  }
  const response = await request("/sign-up/email", { name: "Hoàng", email, password: "mật  6", account_status: "ACTIVE", app_role: "CATALOG_ADMIN" });
  assert.equal(response.status, 200);
  const result = await response.json();
  userId = result.user.id;
  assert.equal(result.token, null);
  assert.equal(result.user.account_status, "PENDING_EMAIL");
  assert.equal(result.user.app_role, "USER");
  const account = (await db.request().input("id", userId).query("SELECT password FROM dbo.account WHERE userId=@id")).recordset[0];
  assert.match(account.password, /^\$argon2id\$/);
  assert.equal((await request("/sign-in/email", { email, password: "mật  6" })).status, 403);
  await assert.rejects(guards.requireUser(new Headers()), { statusCode: 401 });
});
test("verification is single-use even concurrently and uses configured domain", async () => {
  const link = await emailLink(email, "Xác minh");
  assert.equal(link.origin, origin);
  const token = link.searchParams.get("token")!;
  const markers = (await db.request().input("id", userId).query("SELECT identifier FROM dbo.verification WHERE value=@id")).recordset;
  assert.ok(markers.length);
  assert.ok(markers.every(row => !row.identifier.includes(token)));
  const results = await Promise.all([request(`/verify-email?token=${token}`), request(`/verify-email?token=${token}`)]);
  assert.deepEqual(results.map(r => r.status).sort(), [200, 400]);
  assert.equal((await request(`/verify-email?token=${token}`)).status, 400);
  assert.equal((await db.request().input("id", userId).query("SELECT account_status FROM dbo.[user] WHERE id=@id")).recordset[0].account_status, "PENDING_CONSENT");
  const response = await request("/sign-in/email", { email, password: "mật  6" });
  assert.equal(response.status, 200);
  cookie = response.headers.getSetCookie().map(v => v.split(";")[0]).join("; ");
  assert.match(cookie, /session_token=/);
  await assert.rejects(guards.requireUser(new Headers({ cookie })), { statusCode: 403 });
});
test("actors require ACTIVE and exact role with database session reads", async () => {
  await db.request().input("id", userId).query("UPDATE dbo.[user] SET account_status='ACTIVE' WHERE id=@id");
  assert.deepEqual(await guards.requireUser(new Headers({ cookie })), { userId, role: "USER" });
  await assert.rejects(guards.requireCatalogAdmin(new Headers({ cookie })), { statusCode: 403 });
  await db.request().input("id", userId).query("UPDATE dbo.[user] SET app_role='CATALOG_ADMIN' WHERE id=@id");
  await assert.rejects(guards.requireUser(new Headers({ cookie })), { statusCode: 403 });
  assert.deepEqual(await guards.requireCatalogAdmin(new Headers({ cookie })), { userId, role: "CATALOG_ADMIN" });
  await db.request().input("id", userId).query("UPDATE dbo.[user] SET app_role='USER' WHERE id=@id");
});
test("forgot is uniform, reset expires at 30 minutes, is single-use and revokes sessions", async () => {
  const known = await request("/request-password-reset", { email, redirectTo: `${origin}/reset-password` });
  const unknown = await request("/request-password-reset", { email: `missing-${randomUUID()}@example.test`, redirectTo: `${origin}/reset-password` });
  assert.deepEqual(await known.json(), await unknown.json());
  const link = await emailLink(email, "Đặt lại");
  assert.equal(link.origin, origin);
  const token = link.pathname.split("/").at(-1)!;
  const stored = (await db.request().input("id", userId).query("SELECT identifier,value,expiresAt,createdAt FROM dbo.verification WHERE value=@id")).recordset;
  assert.ok(stored.length);
  assert.ok(stored.every(row => !JSON.stringify(row).includes(token)));
  assert.ok(Math.abs(stored[0].expiresAt.getTime() - stored[0].createdAt.getTime() - 1800000) < 2000);
  await db.request().input("id", userId).query("UPDATE dbo.verification SET expiresAt=DATEADD(second,-1,SYSUTCDATETIME()) WHERE value=@id");
  assert.equal((await request("/reset-password", { token, newPassword: "mới  6" })).status, 400);
  await request("/request-password-reset", { email, redirectTo: `${origin}/reset-password` });
  const freshToken = (await emailLink(email, "Đặt lại")).pathname.split("/").at(-1)!;
  const resets = await Promise.all([request("/reset-password", { token: freshToken, newPassword: "mới  6" }), request("/reset-password", { token: freshToken, newPassword: "mới  6" })]);
  assert.deepEqual(resets.map(r => r.status).sort(), [200, 400]);
  await assert.rejects(guards.requireUser(new Headers({ cookie })), { statusCode: 401 });
  assert.equal((await request("/sign-in/email", { email, password: "mật  6" })).status, 401);
  assert.equal((await request("/sign-in/email", { email, password: "mới  6" })).status, 200);
  const notification = await message(email, "Mật khẩu đã thay đổi");
  assert.ok(!notification.HTML.includes("mới  6"));
});
test("source and HMAC account buckets limit requests without raw emails", async () => {
  for (let n = 0; n < 5; n++) assert.equal((await request("/sign-in/email", { email: `unknown-${n}@example.test`, password: "123456" }, "198.51.100.1")).status, 401);
  assert.equal((await request("/sign-in/email", { email: "another@example.test", password: "123456" }, "198.51.100.1")).status, 429);
  const limited = `limited-${randomUUID()}@example.test`;
  for (let n = 0; n < 5; n++) assert.equal((await request("/request-password-reset", { email: n % 2 ? limited.toUpperCase() : limited })).status, 200);
  assert.equal((await request("/request-password-reset", { email: limited })).status, 429);
  const keys = (await db.request().query("SELECT [key] FROM dbo.rateLimit")).recordset.map(row => row.key);
  assert.ok(keys.some(key => key.startsWith("account:")));
  assert.ok(keys.every(key => !key.includes("@")));
});

test("query-string reset tokens cannot bypass the account limit by rotating IPs", async () => {
  const resetEmail = `reset-limit-${randomUUID()}@example.test`;
  assert.equal((await request("/sign-up/email", { name: "Hoàng", email: resetEmail, password: "123456" })).status, 200);
  await request("/request-password-reset", { email: resetEmail, redirectTo: `${origin}/reset-password` });
  const token = (await emailLink(resetEmail, "Đặt lại")).pathname.split("/").at(-1)!;
  for (let n = 0; n < 5; n++) assert.equal((await request(`/reset-password?token=${token}`, { newPassword: "12345" })).status, 400);
  assert.equal((await request(`/reset-password?token=${token}`, { newPassword: "123456" })).status, 429);
});

test("concurrent requests share an atomic HMAC account bucket", async () => {
  const limited = `parallel-${randomUUID()}@example.test`;
  const responses = await Promise.all(Array.from({ length: 8 }, () => request("/request-password-reset", { email: limited })));
  assert.deepEqual(responses.map(response => response.status).sort(), [200, 200, 200, 200, 200, 429, 429, 429]);
});

test("expired verification markers cannot activate an account", async () => {
  const expiredEmail = `expired-${randomUUID()}@example.test`;
  const response = await request("/sign-up/email", { name: "Hoàng", email: expiredEmail, password: "123456" });
  const id = (await response.json()).user.id;
  const token = (await emailLink(expiredEmail, "Xác minh")).searchParams.get("token")!;
  await db.request().input("id", id).query("UPDATE dbo.verification SET expiresAt=DATEADD(second,-1,SYSUTCDATETIME()) WHERE value=@id");
  assert.equal((await request(`/verify-email?token=${token}`)).status, 400);
  const user = (await db.request().input("id", id).query("SELECT emailVerified,account_status FROM dbo.[user] WHERE id=@id")).recordset[0];
  assert.equal(user.emailVerified, 0);
  assert.equal(user.account_status, "PENDING_EMAIL");
});
