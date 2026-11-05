import sql from "mssql";
import { readFileSync } from "node:fs";

const u = new URL(process.env.MIGRATION_DATABASE_URL!);
const pool = await new sql.ConnectionPool({
  server: u.hostname, port: Number(u.port || 1433),
  user: decodeURIComponent(u.username), password: decodeURIComponent(u.password),
  database: decodeURIComponent(u.pathname.slice(1)),
  options: { encrypt: true, trustServerCertificate: u.searchParams.get("trustServerCertificate") === "true" },
  pool: { max: 1, min: 1 }, requestTimeout: 60_000,
}).connect();
const source = readFileSync("migrations/V014__user_event_type_starters.sql", "utf8");
const tx = new sql.Transaction(pool);
await tx.begin();
try {
  await tx.request().batch(source);
  console.log("V014 batch: OK (rolled back)");
} catch (e: any) {
  console.log("V014 batch FAILED -> number:", e?.number, "line:", e?.lineNumber, "msg:", String(e?.message).slice(0, 200));
} finally {
  await tx.rollback().catch((r: any) => console.log("rollback note:", String(r?.message).slice(0, 100)));
  await pool.close();
}
