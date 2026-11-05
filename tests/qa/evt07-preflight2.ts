import sql from "mssql";
import { readFileSync } from "node:fs";

const url = process.env.MIGRATION_DATABASE_URL;
if (!url) { console.log("MIGRATION_DATABASE_URL MISSING"); process.exit(1); }
const u = new URL(url);
const pool = await new sql.ConnectionPool({
  server: u.hostname, port: Number(u.port || 1433),
  user: decodeURIComponent(u.username), password: decodeURIComponent(u.password),
  database: decodeURIComponent(u.pathname.slice(1)),
  options: { encrypt: true, trustServerCertificate: u.searchParams.get("trustServerCertificate") === "true" },
}).connect();

try {
  const fn = await pool.request().query("SELECT OBJECT_DEFINITION(OBJECT_ID('dbo.TenantAccess')) AS def");
  console.log("TenantAccess:", fn.recordset[0]?.def);

  const users = await pool.request().query("SELECT id FROM dbo.[user] WHERE account_status='ACTIVE'");
  let totalTypes = 0, totalEvents = 0, nullTyped = 0;
  const collisions: any[] = [];
  for (const { id } of users.recordset) {
    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      await tx.request().input("u", sql.VarChar(36), id).query("EXEC sys.sp_set_session_context @key=N'user_id',@value=@u");
      const c = await tx.request().query(`
        SELECT
          (SELECT COUNT(*) FROM dbo.UserEventTypes) AS types,
          (SELECT COUNT(*) FROM dbo.SchedulesEvents) AS events,
          (SELECT COUNT(*) FROM dbo.SchedulesEvents WHERE event_type_id IS NULL) AS null_typed`);
      totalTypes += Number(c.recordset[0].types);
      totalEvents += Number(c.recordset[0].events);
      nullTyped += Number(c.recordset[0].null_typed);
      const col = await tx.request().query(`
        SELECT t.display_name, t.normalized_name FROM dbo.UserEventTypes t
        JOIN (VALUES (N'Sinh nhật'),(N'Kỷ niệm'),(N'Cuộc hẹn'),(N'Ngày lễ'),(N'Khác')) s(name)
          ON t.normalized_name = s.name`);
      if (col.recordset.length) collisions.push({ user: id, rows: col.recordset });
      await tx.request().query("EXEC sys.sp_set_session_context @key=N'user_id',@value=NULL");
      await tx.commit();
    } catch (e) { await tx.rollback().catch(() => {}); throw e; }
  }
  console.log("active users:", users.recordset.length);
  console.log("types total:", totalTypes, "events total:", totalEvents, "events null type:", nullTyped);
  console.log("collisions:", JSON.stringify(collisions));

  const all = await pool.request().query(`
    SELECT seed_code, COUNT(*) AS n FROM dbo.UserEventTypes GROUP BY seed_code`);
  console.log("seed_code groups (may be RLS-filtered):", JSON.stringify(all.recordset));
} finally {
  await pool.close();
}
