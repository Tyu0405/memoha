import { hash, argon2id } from "argon2";
import { randomUUID } from "node:crypto";
import { access, chmod, writeFile } from "node:fs/promises";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";
import { withUserContext } from "../../src/server/db/tenant.ts";

const sessionFile = process.env.PERF_SESSIONS_FILE || ".perf-sessions.json";
const baseUrl = process.env.PERF_BASE_URL || "http://127.0.0.1:3000";
const seedUrl = process.env.PERF_SEED_URL || baseUrl;
const authOrigin = process.env.PERF_AUTH_ORIGIN || new URL(baseUrl).origin;
const password = "memoha-perf-2026";
const accounts = Array.from({ length: 20 }, (_, index) => ({ id: randomUUID(), email: `memoha-perf-${randomUUID()}@example.test`, index }));

function requireLocalDatabase(url: string | undefined, name: string) {
  if (!url || !["localhost", "127.0.0.1"].includes(new URL(url).hostname)) throw new Error(`${name} must point to local SQL Server`);
}

async function removeSeededAccounts() {
  for (const account of accounts) {
    await withUserContext(account.id, async tx => {
      await tx.request().input("userId", sql.VarChar(36), account.id).query(`
        DELETE dbo.InteractionNotes WHERE user_id=@userId;
        DELETE dbo.EventCompletions WHERE user_id=@userId;
        DELETE dbo.EventParticipants WHERE user_id=@userId;
        DELETE dbo.SchedulesEvents WHERE user_id=@userId;
        DELETE dbo.Relatives WHERE user_id=@userId;
        DELETE dbo.UserSettings WHERE user_id=@userId;
      `);
    }).catch(() => undefined);
  }
  const auth = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  try {
    for (const account of accounts) await auth.request().input("userId", account.id).query(`
      DELETE dbo.[session] WHERE userId=@userId;
      DELETE dbo.account WHERE userId=@userId;
      DELETE dbo.[user] WHERE id=@userId;
    `);
  } finally { await auth.close(); }
}

async function main() {
  requireLocalDatabase(process.env.AUTH_DATABASE_URL, "AUTH_DATABASE_URL");
  requireLocalDatabase(process.env.CRM_DATABASE_URL, "CRM_DATABASE_URL");
  try { await access(sessionFile); throw new Error("Perf session file already exists; clean it up before reseeding"); }
  catch (error) { if (error instanceof Error && error.message.startsWith("Perf session file")) throw error; }
  const auth = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  try {
    await auth.request().query("DELETE dbo.rateLimit");
    const passwordHash = await hash(password, { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
    for (const account of accounts) await auth.request().input("id", account.id).input("email", account.email).input("password", passwordHash).query(`
      INSERT dbo.[user] (id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
      VALUES (@id,N'Perf user ${account.index + 1}',@email,1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER');
      INSERT dbo.account (id,userId,accountId,providerId,password,createdAt,updatedAt)
      VALUES (NEWID(),@id,@id,'credential',@password,SYSUTCDATETIME(),SYSUTCDATETIME());
    `);
  } finally { await auth.close(); }

  const sessions: { userId: string; cookie: string }[] = [];
  try {
    for (const account of accounts) {
      await withUserContext(account.id, async tx => {
        await tx.request().input("userId", sql.VarChar(36), account.id).query(`
          INSERT dbo.UserSettings (user_id) VALUES (@userId);
          DECLARE @rel TABLE (relative_id uniqueidentifier NOT NULL);
          WITH n AS (SELECT TOP (50) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS n FROM sys.all_objects a CROSS JOIN sys.all_objects b)
          INSERT dbo.Relatives (user_id,full_name,relationship_group)
          OUTPUT inserted.relative_id INTO @rel(relative_id)
          SELECT @userId,CONCAT(N'Perf relative ',n.n),N'Bạn bè' FROM n;
          DECLARE @ranked TABLE (relative_id uniqueidentifier NOT NULL, n int NOT NULL);
          INSERT @ranked SELECT relative_id,ROW_NUMBER() OVER (ORDER BY relative_id) FROM @rel;
          WITH n AS (SELECT TOP (500) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS n FROM sys.all_objects a CROSS JOIN sys.all_objects b)
          INSERT dbo.InteractionNotes (user_id,relative_id,interaction_type,occurred_at_utc,note)
          SELECT @userId,r.relative_id,N'Perf',DATEADD(minute,-n.n,SYSUTCDATETIME()),CONCAT(N'Perf note ',n.n)
          FROM n JOIN @ranked r ON r.n=((n.n-1)%50)+1;
          WITH n AS (SELECT TOP (200) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS n FROM sys.all_objects a CROSS JOIN sys.all_objects b)
          INSERT dbo.SchedulesEvents (user_id,title,event_type,recurrence_type,event_date_solar)
          SELECT @userId,CONCAT(N'Perf event ',n.n),N'OTHER','ONE_TIME',DATEADD(day,n.n,CONVERT(date,SYSUTCDATETIME())) FROM n;
        `);
      });
    }
    for (const [index, account] of accounts.entries()) {
      const response = await fetch(new URL("/api/auth/sign-in/email", seedUrl), {
        method: "POST",
        headers: { "content-type": "application/json", origin: authOrigin, "x-forwarded-for": `192.0.2.${index + 1}` },
        body: JSON.stringify({ email: account.email, password }),
      });
      if (!response.ok) throw new Error(`Could not create performance session (${response.status}): ${(await response.text()).slice(0, 160)}`);
      const cookie = response.headers.getSetCookie().map(value => value.split(";", 1)[0]).filter(Boolean).join("; ");
      if (!cookie) throw new Error("Sign-in did not return a session cookie");
      sessions.push({ userId: account.id, cookie });
    }
    await writeFile(sessionFile, `${JSON.stringify(sessions, null, 2)}\n`, { flag: "wx", mode: 0o600 });
    await chmod(sessionFile, 0o600).catch(() => undefined);
    console.log(`Seeded 20 synthetic accounts; each has 50 relatives, 500 notes and 200 events. Session cookies saved to ${sessionFile}.`);
  } catch (error) {
    try { await removeSeededAccounts(); }
    catch (cleanupError) { throw new AggregateError([error, cleanupError], "Performance seed failed and cleanup also failed"); }
    throw error;
  }
}

try { await main(); }
catch (error) {
  console.error(error instanceof Error ? error.message : "Performance seed failed");
  process.exitCode = 1;
}
