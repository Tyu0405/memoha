import sql from "mssql";

const url = process.env.MIGRATION_DATABASE_URL;
if (!url) {
  console.log("MIGRATION_DATABASE_URL: MISSING");
  process.exit(1);
}
const u = new URL(url);
const pool = await new sql.ConnectionPool({
  server: u.hostname, port: Number(u.port || 1433),
  user: decodeURIComponent(u.username), password: decodeURIComponent(u.password),
  database: decodeURIComponent(u.pathname.slice(1)),
  options: { encrypt: true, trustServerCertificate: u.searchParams.get("trustServerCertificate") === "true" },
}).connect();

try {
  const who = await pool.request().query("SELECT SUSER_SNAME() AS login_name, DB_NAME() AS db, IS_SRVROLEMEMBER('sysadmin') AS is_sysadmin");
  console.log("login:", JSON.stringify(who.recordset[0]));

  const roles = await pool.request().query(`
    SELECT name FROM sys.database_principals WHERE name IN ('memoha_runtime','memoha_auth')
    ORDER BY name`);
  console.log("roles:", roles.recordset.map(r => r.name).join(",") || "none");

  const policy = await pool.request().query(`
    SELECT p.name, t.name AS target_table
    FROM sys.security_policies p
    JOIN sys.security_predicates sp ON sp.object_id = p.object_id
    JOIN sys.tables t ON t.object_id = sp.target_object_id
    WHERE p.name='TenantPolicy'
    ORDER BY t.name, sp.predicate_type_desc`);
  console.log("tenant policy tables:", policy.recordset.map(r => r.target_table).join(",") || "none");

  const counts = await pool.request().query(`
    SELECT
      (SELECT COUNT(*) FROM dbo.[user] WHERE account_status='ACTIVE') AS active_users,
      (SELECT COUNT(*) FROM dbo.[user]) AS all_users,
      (SELECT COUNT(*) FROM dbo.UserEventTypes) AS event_types,
      (SELECT COUNT(*) FROM dbo.SchedulesEvents) AS events,
      (SELECT COUNT(*) FROM dbo.SchedulesEvents WHERE event_type_id IS NULL) AS events_null_type,
      (SELECT COUNT(*) FROM dbo.SchedulesEvents WHERE event_type_id IS NULL AND event_type IS NOT NULL) AS null_type_with_legacy
  `);
  console.log("pre-migration counts:", JSON.stringify(counts.recordset[0]));

  const legacy = await pool.request().query(`
    SELECT UPPER(event_type) AS legacy_code, COUNT(*) AS n
    FROM dbo.SchedulesEvents
    WHERE event_type_id IS NULL AND event_type IS NOT NULL
    GROUP BY UPPER(event_type)`);
  console.log("null-type legacy codes:", JSON.stringify(legacy.recordset));

  const collisions = await pool.request().query(`
    SELECT u.id AS user_id, t.display_name, t.normalized_name
    FROM dbo.[user] u
    JOIN dbo.UserEventTypes t ON t.user_id=u.id
    JOIN (VALUES (N'Sinh nhật'),(N'Kỷ niệm'),(N'Cuộc hẹn'),(N'Ngày lễ'),(N'Khác')) s(name)
      ON t.normalized_name = s.name
    WHERE u.account_status='ACTIVE'`);
  console.log("starter-name collisions:", JSON.stringify(collisions.recordset));

  const dupNames = await pool.request().query(`
    SELECT user_id, normalized_name, COUNT(*) AS n FROM dbo.UserEventTypes
    GROUP BY user_id, normalized_name HAVING COUNT(*) > 1`);
  console.log("existing duplicate normalized names:", JSON.stringify(dupNames.recordset));

  const seedCol = await pool.request().query(`
    SELECT COL_LENGTH('dbo.UserEventTypes','seed_code') AS seed_code_len,
           OBJECT_ID('dbo.UserEventTypeSeedState','U') AS seed_state_table`);
  console.log("V014 objects present:", JSON.stringify(seedCol.recordset[0]));
} finally {
  await pool.close();
}
