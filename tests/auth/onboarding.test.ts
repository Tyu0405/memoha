import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";
import { migrate } from "../../scripts/migrate.ts";
import { issueAgeAttestation, verifyAgeAttestation } from "../../src/server/auth/age-attestation.ts";
import { withUserContext } from "../../src/server/db/tenant.ts";

const database = `memoha_onboarding_test_${randomUUID().replaceAll("-", "")}`;
const testUrl = new URL(process.env.TEST_DATABASE_URL!);
assert.ok(["localhost", "127.0.0.1"].includes(testUrl.hostname));
let admin: sql.ConnectionPool;
let db: sql.ConnectionPool;
let auth: Awaited<ReturnType<typeof import("../../src/server/auth/auth.ts")["getAuth"]>>;
let guards: typeof import("../../src/server/auth/require-user.ts");
const origin = "http://localhost:3000";
let source = 0;

async function request(path: string, body?: object, ip = `192.0.2.${++source}`, cookie = "", headers: Record<string, string> = {}) {
  return auth.handler(new Request(`${origin}/api/auth${path}`, {
    method: body ? "POST" : "GET",
    headers: { "content-type": "application/json", origin, "x-forwarded-for": ip, cookie, host: "localhost:3000", ...headers },
    ...(body ? { body: JSON.stringify(body) } : {}),
  }));
}

before(async () => {
  process.env.BETTER_AUTH_SECRET = "test-only-secret-with-at-least-32-characters";
  admin = await new sql.ConnectionPool(databaseConfig(testUrl.href)).connect();
  await admin.request().query(`CREATE DATABASE [${database}]`);
  testUrl.pathname = `/${database}`;
  await migrate(testUrl.href);
  db = await new sql.ConnectionPool(databaseConfig(testUrl.href)).connect();
  await db.request().query("CREATE USER app_auth FOR LOGIN app_auth; ALTER ROLE memoha_auth ADD MEMBER app_auth; CREATE USER app_runtime FOR LOGIN app_runtime; ALTER ROLE memoha_runtime ADD MEMBER app_runtime;");
  const applicationUrl = new URL(process.env.AUTH_DATABASE_URL!);
  applicationUrl.pathname = `/${database}`;
  process.env.AUTH_DATABASE_URL = applicationUrl.href;
  const crmUrl = new URL(process.env.CRM_DATABASE_URL!);
  crmUrl.pathname = `/${database}`;
  process.env.CRM_DATABASE_URL = crmUrl.href;
  process.env.BETTER_AUTH_URL = origin;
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

test("issueAgeAttestation and verifyAgeAttestation handle boundaries, forgery and expiry", async () => {
  assert.equal(issueAgeAttestation(false), null);
  assert.equal(issueAgeAttestation(true), null); // legacy boolean true is not accepted for legal consent
  assert.equal(issueAgeAttestation({ isAtLeast16: false, termsAccepted: true, privacyAccepted: true }), null);
  assert.equal(issueAgeAttestation({ isAtLeast16: true, termsAccepted: false, privacyAccepted: true }), null);
  assert.equal(issueAgeAttestation({ isAtLeast16: true, termsAccepted: true, privacyAccepted: false }), null);
  assert.equal(issueAgeAttestation({ isAtLeast16: true, termsAccepted: true, privacyAccepted: true, policyVersion: "invalid-version" }), null);

  const token = issueAgeAttestation({ isAtLeast16: true, termsAccepted: true, privacyAccepted: true });
  assert.ok(token && typeof token === "string");
  assert.equal(verifyAgeAttestation(token), true);

  assert.equal(verifyAgeAttestation(null), false);
  assert.equal(verifyAgeAttestation(""), false);
  assert.equal(verifyAgeAttestation("garbage"), false);
  assert.equal(verifyAgeAttestation(`${token}tampered`), false);

  const [encodedPayload, sig] = token.split(".");
  assert.ok(encodedPayload && sig);
  const payload = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8"));
  payload.issuedAt = Date.now() - 11 * 60 * 1000;
  payload.expiresAt = payload.issuedAt + 10 * 60 * 1000;
  const expiredPayload = Buffer.from(JSON.stringify(payload)).toString("base64url");
  assert.equal(verifyAgeAttestation(`${expiredPayload}.${sig}`), false);
});

test("signup without valid 16+ attestation is rejected at server", async () => {
  const email = `noage-${randomUUID()}@example.test`;
  const noAttestation = await request("/sign-up/email", { name: "Nam", email, password: "mật  6" });
  assert.equal(noAttestation.status, 400);

  const fakeAttestation = await request("/sign-up/email", { name: "Nam", email, password: "mật  6" }, undefined, "", { "x-age-attestation": "fake-attestation" });
  assert.equal(fakeAttestation.status, 400);

  const validToken = issueAgeAttestation({ isAtLeast16: true, termsAccepted: true, privacyAccepted: true })!;
  const withAttestation = await request("/sign-up/email", { name: "Nam", email, password: "mật  6" }, undefined, "", { "x-age-attestation": validToken });
  assert.equal(withAttestation.status, 200);
});

test("PENDING_CONSENT blocks CRM until required consent is recorded and optional toggles default to off", async () => {
  const email = `consent-${randomUUID()}@example.test`;
  const validToken = issueAgeAttestation({ isAtLeast16: true, termsAccepted: true, privacyAccepted: true })!;
  const signupRes = await request("/sign-up/email", { name: "Linh", email, password: "mật  6" }, undefined, "", { "x-age-attestation": validToken });
  assert.equal(signupRes.status, 200);
  const user = (await signupRes.json()).user;

  // Simulate verified email -> enters PENDING_CONSENT
  await db.request().input("id", user.id).query("UPDATE dbo.[user] SET emailVerified=1, account_status='PENDING_CONSENT' WHERE id=@id");
  const loginRes = await request("/sign-in/email", { email, password: "mật  6" });
  assert.equal(loginRes.status, 200);
  const cookie = loginRes.headers.getSetCookie().map(v => v.split(";")[0]).join("; ");

  // CRM access blocked
  await assert.rejects(guards.requireUser(new Headers({ cookie })), { statusCode: 403 });

  // Onboarding consent route
  const consentHandler = (await import("../../src/app/api/onboarding/consent/route.ts")).POST;
  const consentReq = new Request(`${origin}/api/onboarding/consent`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({
      purpose: "TERMS_AND_PRIVACY",
      policyVersion: "v1.0",
      accepted: true,
    }),
  });
  const consentRes = await consentHandler(consentReq);
  assert.equal(consentRes.status, 200);

  // UserSettings initialized with optional toggles OFF (checked under tenant context)
  const settings = await withUserContext(user.id, async tx => {
    const res = await tx.request().input("id", user.id).query("SELECT service_reminders_enabled, affiliate_personalization_enabled, affiliate_email_enabled FROM dbo.UserSettings WHERE user_id=@id");
    return res.recordset[0];
  });
  assert.ok(settings);
  assert.equal(settings.service_reminders_enabled, false);
  assert.equal(settings.affiliate_personalization_enabled, false);
  assert.equal(settings.affiliate_email_enabled, false);

  // ConsentRecords has entry (checked under tenant context)
  const consents = await withUserContext(user.id, async tx => {
    const res = await tx.request().input("id", user.id).query("SELECT purpose, policy_version, status FROM dbo.ConsentRecords WHERE user_id=@id");
    return res.recordset;
  });
  assert.equal(consents.length, 1);
  assert.equal(consents[0].purpose, "TERMS_AND_PRIVACY");
  assert.equal(consents[0].status, "GRANTED");

  // User is now ACTIVE in dbo.[user] and can access CRM
  const refreshedUser = (await db.request().input("id", user.id).query("SELECT account_status FROM dbo.[user] WHERE id=@id")).recordset[0];
  assert.equal(refreshedUser.account_status, "ACTIVE");
  const actor = await guards.requireUser(new Headers({ cookie }));
  assert.deepEqual(actor, { userId: user.id, role: "USER" });
});

test("Google-only user without password hash cannot request password reset token", async () => {
  const googleUserId = randomUUID();
  const googleEmail = `google-${randomUUID()}@example.test`;
  await db.request().query(`
    INSERT INTO dbo.[user] (id, name, email, emailVerified, createdAt, updatedAt, account_status, app_role)
    VALUES ('${googleUserId}', N'Google User', '${googleEmail}', 1, SYSUTCDATETIME(), SYSUTCDATETIME(), 'ACTIVE', 'USER');
    INSERT INTO dbo.account (id, userId, accountId, providerId, createdAt, updatedAt)
    VALUES ('${randomUUID()}', '${googleUserId}', 'google-sub-123', 'google', SYSUTCDATETIME(), SYSUTCDATETIME());
  `);

  // Request password reset for Google-only user
  const resetRes = await request("/request-password-reset", { email: googleEmail, redirectTo: `${origin}/reset-password` });
  assert.equal(resetRes.status, 200);
  // No verification token should be generated for password reset for this user
  const tokens = (await db.request().input("id", googleUserId).query("SELECT identifier FROM dbo.verification WHERE value=@id AND identifier LIKE 'reset-password:%'")).recordset;
  assert.equal(tokens.length, 0);
});
