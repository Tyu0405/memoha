import { createHmac, randomUUID } from "node:crypto";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { hash, verify, argon2id } from "argon2";
import { Kysely, MssqlDialect, sql } from "kysely";
import * as Tedious from "tedious";
import * as Tarn from "tarn";
import { databaseConfig } from "../db/pools.ts";
import { sendAuthEmail } from "./email.ts";
import { buildVerifyEmail, buildResetPasswordEmail, buildPasswordChangedEmail } from "./email-templates.ts";
import {
  POLICY_VERSION,
  type SignupAttestation,
  readSignupAttestation,
  verifyAgeAttestation,
} from "./age-attestation.ts";
import { withUserContext } from "../db/tenant.ts";
import { isPublicSignupEnabled } from "./public-signup.ts";

let database: Kysely<Record<string, never>> | undefined;
export function getAuthDatabase() {
  if (database) return database;
  const config = databaseConfig(process.env.AUTH_DATABASE_URL || "");
  const crm = databaseConfig(process.env.CRM_DATABASE_URL || "");
  if (config.user!.toLowerCase() === "sa" || config.user!.toLowerCase() === crm.user!.toLowerCase()) throw new Error("Auth requires a separate non-SA login");
  database = new Kysely({ dialect: new MssqlDialect({
    tarn: { ...Tarn, options: { min: 0, max: 5 } },
    tedious: { ...Tedious, connectionFactory: () => new Tedious.Connection({
      server: config.server,
      authentication: { type: "default", options: { userName: config.user, password: config.password } },
      options: { database: config.database, port: config.port, encrypt: true, trustServerCertificate: config.options?.trustServerCertificate },
    }) },
  }) });
  return database;
}

function digest(value: string) {
  return createHmac("sha256", process.env.BETTER_AUTH_SECRET!).update(value).digest("hex");
}

export async function limitAccount(path: string, account: string) {
  const key = `account:${path}:${digest(account.toLowerCase().trim())}`;
  const now = Date.now();
  const count = await getAuthDatabase().transaction().execute(async tx => {
    const result = await sql<{ count: number }>`SELECT [count],lastRequest FROM dbo.rateLimit WITH (UPDLOCK,HOLDLOCK) WHERE [key]=${key}`.execute(tx);
    const row = result.rows[0] as { count: number; lastRequest: string | number } | undefined;
    const next = row && now - Number(row.lastRequest) < 60000 ? row.count + 1 : 1;
    if (row) await sql`UPDATE dbo.rateLimit SET [count]=${next},lastRequest=${next === 1 ? now : Number(row.lastRequest)} WHERE [key]=${key}`.execute(tx);
    else await sql`INSERT dbo.rateLimit (id,[key],[count],lastRequest) VALUES (${randomUUID()},${key},1,${now})`.execute(tx);
    return next;
  });
  if (count > 5) throw new APIError("TOO_MANY_REQUESTS", { message: "Vui lòng thử lại sau một phút." });
}

function configureAuth() {
  const baseURL = process.env.BETTER_AUTH_URL;
  if (!baseURL || !process.env.BETTER_AUTH_SECRET || process.env.BETTER_AUTH_SECRET.length < 32) throw new Error("Set BETTER_AUTH_URL and a secret of at least 32 characters");
  const parsed = new URL(baseURL);
  if (process.env.NODE_ENV === "production" && parsed.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(parsed.hostname)) throw new Error("Production auth requires HTTPS");
  const emailBody = (url: string, label: string) => `<p><a href="${url.replaceAll("&", "&amp;").replaceAll('"', "&quot;")}">${label}</a></p>`;
  return betterAuth({
    baseURL, secret: process.env.BETTER_AUTH_SECRET,
    database: { db: getAuthDatabase(), type: "mssql" },
    logger: { disabled: true },
    advanced: { database: { generateId: "uuid" }, ipAddress: { ipAddressHeaders: ["x-forwarded-for"] } },
    user: { additionalFields: {
      account_status: { type: "string", required: true, defaultValue: "PENDING_EMAIL", input: false },
      app_role: { type: "string", required: true, defaultValue: "USER", input: false },
    } },
    session: { cookieCache: { enabled: false } },
    verification: { storeIdentifier: "hashed" },
    account: { accountLinking: { disableImplicitLinking: true } },
    socialProviders: {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID || "mock-client-id",
        clientSecret: process.env.GOOGLE_CLIENT_SECRET || "mock-client-secret",
      },
    },
    databaseHooks: {
      user: {
        create: {
          after: async (user, context) => {
            if (user.emailVerified && user.account_status === "PENDING_EMAIL") {
              await sql`UPDATE dbo.[user] SET account_status='PENDING_CONSENT' WHERE id=${user.id}`.execute(getAuthDatabase());
            }
            const claims = (context as any)?.signupClaims
              || readSignupAttestation(
                (context as any)?.headers?.get?.("x-age-attestation")
                || (context as any)?.request?.headers?.get?.("x-age-attestation")
                || ((context as any)?.headers?.get?.("cookie") || "").split(";").map((c: string) => c.trim()).find((c: string) => c.startsWith("memoha_age_attestation="))?.split("=")[1]
                || (typeof (context as any)?.body?.ageAttestation === "string" ? (context as any).body.ageAttestation : undefined)
              );
            if (claims) {
              try {
                await withUserContext(user.id, async tx => {
                  const evidence = JSON.stringify({
                    source: "signup",
                    attestationVersion: claims.v,
                    age16: claims.age16,
                    terms: claims.terms,
                    privacy: claims.privacy,
                    policyVersion: claims.policyVersion,
                    issuedAt: claims.issuedAt,
                    acceptedAt: Date.now(),
                    nonce: claims.nonce,
                  });
                  await tx.request()
                    .input("userId", user.id)
                    .input("policyVersion", claims.policyVersion)
                    .input("evidence", evidence)
                    .query(`
                      IF NOT EXISTS (SELECT 1 FROM dbo.UserSettings WITH (UPDLOCK, HOLDLOCK) WHERE user_id=@userId)
                      BEGIN
                        INSERT INTO dbo.UserSettings (user_id, service_reminders_enabled, affiliate_personalization_enabled, affiliate_email_enabled)
                        VALUES (@userId, 0, 0, 0);
                      END;

                      IF NOT EXISTS (SELECT 1 FROM dbo.ConsentRecords WHERE user_id=@userId AND purpose='TERMS_OF_SERVICE' AND policy_version=@policyVersion)
                      BEGIN
                        INSERT INTO dbo.ConsentRecords (user_id, purpose, policy_version, status, captured_at, evidence_minimal)
                        VALUES (@userId, 'TERMS_OF_SERVICE', @policyVersion, 'GRANTED', SYSUTCDATETIME(), @evidence);
                      END;

                      IF NOT EXISTS (SELECT 1 FROM dbo.ConsentRecords WHERE user_id=@userId AND purpose='PERSONAL_DATA_PROCESSING' AND policy_version=@policyVersion)
                      BEGIN
                        INSERT INTO dbo.ConsentRecords (user_id, purpose, policy_version, status, captured_at, evidence_minimal)
                        VALUES (@userId, 'PERSONAL_DATA_PROCESSING', @policyVersion, 'GRANTED', SYSUTCDATETIME(), @evidence);
                      END;
                    `);
                });
              } catch (err) {
                console.error("Failed to persist signup consent under tenant context:", err);
              }
            }
          },
        },
      },
    },
    rateLimit: { enabled: true, storage: "database", window: 60, max: 60, customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60, max: 5 },
      "/request-password-reset": { window: 60, max: 5 },
      "/reset-password": { window: 60, max: 5 },
      "/verify-email": { window: 60, max: 5 },
      "/send-verification-email": { window: 60, max: 5 },
    } },
    emailAndPassword: {
      enabled: true, autoSignIn: false, requireEmailVerification: true,
      minPasswordLength: 6, maxPasswordLength: 64,
      password: { hash: password => hash(password, { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 }), verify: ({ hash: encoded, password }) => verify(encoded, password) },
      resetPasswordTokenExpiresIn: 1800, revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        const credential = await sql<{ id: string }>`SELECT id FROM dbo.account WHERE userId=${user.id} AND (password IS NOT NULL OR providerId='credential')`.execute(getAuthDatabase());
        if (!credential.rows.length) {
          // Google-only user: remove any generated verification token and do not send email
          await sql`DELETE FROM dbo.verification WHERE value=${user.id} AND identifier LIKE 'reset-password:%'`.execute(getAuthDatabase());
          return;
        }
        const mail = buildResetPasswordEmail({
          userName: user.name,
          actionUrl: url,
          userEmail: user.email,
          expireMinutes: 30,
        });
        await sendAuthEmail(user.email, mail.subject, mail.html, mail.text);
      },
      onPasswordReset: async ({ user }) => {
        const resetPasswordUrl = `${baseURL.replace(/\/$/, "")}/forgot-password`;
        const mail = buildPasswordChangedEmail({
          userName: user.name,
          userEmail: user.email,
          resetPasswordUrl,
        });
        await sendAuthEmail(user.email, mail.subject, mail.html, mail.text);
      },
    },
    emailVerification: {
      sendOnSignUp: true, autoSignInAfterVerification: false,
      sendVerificationEmail: async ({ user, url, token }) => {
        const identifier = `email-verification:${digest(token)}`;
        // Better Auth email JWTs are replayable; this hashed marker makes our verification single-use.
        await sql`INSERT dbo.verification (id,identifier,value,expiresAt) SELECT ${randomUUID()},${identifier},${user.id},DATEADD(hour,1,SYSUTCDATETIME()) WHERE NOT EXISTS (SELECT 1 FROM dbo.verification WHERE identifier=${identifier})`.execute(getAuthDatabase());
        const mail = buildVerifyEmail({
          userName: user.name,
          actionUrl: url,
          userEmail: user.email,
          expireMinutes: 60,
        });
        await sendAuthEmail(user.email, mail.subject, mail.html, mail.text);
      },
      afterEmailVerification: async user => { await sql`UPDATE dbo.[user] SET account_status='PENDING_CONSENT' WHERE id=${user.id} AND account_status='PENDING_EMAIL'`.execute(getAuthDatabase()); },
    },
    hooks: { before: createAuthMiddleware(async ctx => {
      if (ctx.path === "/sign-up/email") {
        if (!isPublicSignupEnabled()) throw new APIError("FORBIDDEN", { message: "Đăng ký công khai hiện chưa được mở." });
        const headerAttestation = ctx.headers?.get("x-age-attestation") || (ctx.request as Request | undefined)?.headers?.get("x-age-attestation");
        const cookieHeader = ctx.headers?.get("cookie") || (ctx.request as Request | undefined)?.headers?.get("cookie") || "";
        const cookieAttestation = cookieHeader.split(";").map(c => c.trim()).find(c => c.startsWith("memoha_age_attestation="))?.split("=")[1];
        const bodyAttestation = typeof ctx.body?.ageAttestation === "string" ? ctx.body.ageAttestation : undefined;
        const attestation = headerAttestation || cookieAttestation || bodyAttestation;
        const claims = readSignupAttestation(attestation);
        if (!claims) {
          throw new APIError("BAD_REQUEST", { message: "Vui lòng xác nhận bạn từ đủ 16 tuổi trở lên và tích chọn đồng ý riêng với Điều khoản dịch vụ cùng Chính sách bảo vệ dữ liệu cá nhân để tiếp tục." });
        }
        (ctx as any).signupClaims = claims;
      }
      if (["/sign-in/email", "/sign-up/email", "/request-password-reset", "/send-verification-email"].includes(ctx.path) && typeof ctx.body?.email === "string") await limitAccount(ctx.path, ctx.body.email);
      const resetToken = ctx.body?.token || ctx.query?.token;
      if (ctx.path === "/reset-password" && typeof resetToken === "string") {
        // shortcut: Better Auth 1.7.14 internal adapter; rerun reset-limit tests before upgrading.
        const verification = await ctx.context.internalAdapter.findVerificationValue(`reset-password:${resetToken}`);
        if (verification) await limitAccount(ctx.path, verification.value);
      }
      if (ctx.path === "/verify-email") {
        const token = ctx.query?.token;
        if (typeof token !== "string") throw new APIError("BAD_REQUEST", { message: "Link xác minh không hợp lệ." });
        const result = await sql<{ value: string }>`DELETE FROM dbo.verification OUTPUT deleted.value WHERE identifier=${`email-verification:${digest(token)}`} AND expiresAt>SYSUTCDATETIME()`.execute(getAuthDatabase());
        if (!result.rows.length) throw new APIError("BAD_REQUEST", { message: "Link xác minh đã dùng hoặc hết hạn." });
        await limitAccount(ctx.path, result.rows[0].value);
      }
    }) },
  });
}
let auth: ReturnType<typeof configureAuth> | undefined;
export function getAuth() { return auth ??= configureAuth(); }
