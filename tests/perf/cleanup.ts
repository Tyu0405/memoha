import { rm } from "node:fs/promises";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";
import { withUserContext } from "../../src/server/db/tenant.ts";
import { assertSyntheticAccounts } from "./cleanup-guard.mjs";

const sessionFile = process.env.PERF_SESSIONS_FILE || ".perf-sessions.json";
for (const name of ["AUTH_DATABASE_URL", "CRM_DATABASE_URL"]) {
  const value = process.env[name];
  if (!value || !["localhost", "127.0.0.1"].includes(new URL(value).hostname)) throw new Error(`${name} must point to local SQL Server`);
}
const sessions = JSON.parse(await (await import("node:fs/promises")).readFile(sessionFile, "utf8")) as { userId: string }[];
if (!Array.isArray(sessions)) throw new Error("Invalid performance session manifest; refusing to delete data");
const auth = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
try {
  const users = [];
  for (const { userId } of sessions) {
    const result = await auth.request().input("userId", userId).query("SELECT id, email FROM dbo.[user] WHERE id=@userId");
    users.push(...result.recordset);
  }
  assertSyntheticAccounts(sessions, users);
  for (const { userId } of sessions) await withUserContext(userId, async tx => {
    await tx.request().input("userId", sql.VarChar(36), userId).query(`
      DELETE dbo.InteractionNotes WHERE user_id=@userId;
      DELETE dbo.EventCompletions WHERE user_id=@userId;
      DELETE dbo.EventParticipants WHERE user_id=@userId;
      DELETE dbo.SchedulesEvents WHERE user_id=@userId;
      DELETE dbo.Relatives WHERE user_id=@userId;
      DELETE dbo.UserSettings WHERE user_id=@userId;
    `);
  });
  for (const { userId } of sessions) await auth.request().input("userId", userId).query(`
    DELETE dbo.[session] WHERE userId=@userId;
    DELETE dbo.account WHERE userId=@userId;
    DELETE dbo.[user] WHERE id=@userId;
  `);
} finally { await auth.close(); }
await rm(sessionFile, { force: true });
console.log("Removed the 20 synthetic accounts and their CRM data.");
