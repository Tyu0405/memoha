import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";

const pool = await new sql.ConnectionPool(databaseConfig(process.env.CRM_DATABASE_URL!)).connect();
try {
  const t = await pool.request().query("SELECT COUNT(*) AS c FROM sys.tables WHERE name='RelationshipGroups'");
  console.log("table", t.recordset[0]);
  const m = await pool.request().query("SELECT name FROM sys.tables WHERE name LIKE '%migration%'");
  console.log("migration tables", m.recordset);
  const g = await pool.request().query("SELECT TOP 8 user_id,name,system_code FROM dbo.RelationshipGroups");
  console.log("groups", g.recordset);
  const r = await pool.request().query("SELECT COUNT(*) AS total, SUM(CASE WHEN group_id IS NULL THEN 1 ELSE 0 END) AS orphan FROM dbo.Relatives");
  console.log("relatives", r.recordset[0]);
} finally {
  await pool.close();
}
