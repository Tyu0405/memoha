import sql from "mssql";
const u = new URL(process.env.MIGRATION_DATABASE_URL!);
const pool = await new sql.ConnectionPool({
  server: u.hostname, port: Number(u.port || 1433),
  user: decodeURIComponent(u.username), password: decodeURIComponent(u.password),
  database: decodeURIComponent(u.pathname.slice(1)),
  options: { encrypt: true, trustServerCertificate: u.searchParams.get("trustServerCertificate") === "true" },
}).connect();
const q = async (sqlText: string) => (await pool.request().query(sqlText)).recordset;
console.log("seed_code col:", JSON.stringify(await q("SELECT COL_LENGTH('dbo.UserEventTypes','seed_code') AS c")));
console.log("index:", JSON.stringify(await q("SELECT name FROM sys.indexes WHERE name='UX_UserEventTypes_User_SeedCode'")));
console.log("seed state table:", JSON.stringify(await q("SELECT OBJECT_ID('dbo.UserEventTypeSeedState') AS t")));
console.log("policy preds:", JSON.stringify(await q("SELECT COUNT(*) AS n FROM sys.security_predicates p JOIN sys.objects o ON o.object_id=p.target_object_id WHERE o.name='UserEventTypeSeedState'")));
const users = await q("SELECT COUNT(*) AS n FROM dbo.[user] WHERE account_status='ACTIVE'");
console.log("active users:", users[0].n);
let seeded = 0, types = 0, nullType = 0;
for (const row of await q("SELECT id FROM dbo.[user] WHERE account_status='ACTIVE'")) {
  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    await tx.request().input("u", sql.VarChar(36), row.id).query("EXEC sys.sp_set_session_context @key=N'user_id',@value=@u");
    const r = (await tx.request().query(`SELECT
       (SELECT COUNT(*) FROM dbo.UserEventTypeSeedState) AS s,
       (SELECT COUNT(*) FROM dbo.UserEventTypes) AS t,
       (SELECT COUNT(*) FROM dbo.SchedulesEvents WHERE event_type_id IS NULL) AS nt`)).recordset[0];
    seeded += Number(r.s); types += Number(r.t); nullType += Number(r.nt);
    await tx.request().query("EXEC sys.sp_set_session_context @key=N'user_id',@value=NULL");
    await tx.commit();
  } catch (e) { await tx.rollback().catch(() => {}); throw e; }
}
console.log("seed state rows:", seeded, "types:", types, "events with NULL event_type_id:", nullType);
console.log("seed_code distribution:", JSON.stringify(await q("SELECT seed_code, COUNT(*) AS n FROM dbo.UserEventTypes GROUP BY seed_code ORDER BY seed_code")));
await pool.close();
