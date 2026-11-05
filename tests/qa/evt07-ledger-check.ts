import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import sql from "mssql";

const keys = ["MIGRATION_DATABASE_URL", "AUTH_DATABASE_URL", "CRM_DATABASE_URL", "WORKER_DATABASE_URL", "CATALOG_DATABASE_URL"];
for (const key of keys) console.log(`${key}: ${process.env[key] ? "present" : "MISSING"}`);

const directory = new URL("../../migrations/", import.meta.url);
const files: { version: string; checksum: string }[] = [];
for (const file of (await readdir(directory)).filter(n => n.endsWith(".sql")).sort()) {
  const match = /^V(\d{3})__[a-zA-Z0-9_]+\.sql$/.exec(file);
  if (!match) continue;
  const source = (await readFile(new URL(file, directory), "utf8")).replaceAll("\r\n", "\n");
  files.push({ version: match[1], checksum: createHash("sha256").update(source).digest("hex") });
}
console.log("files:", files.map(f => f.version).join(","));

const url = process.env.MIGRATION_DATABASE_URL;
if (!url) { console.log("LEDGER: unavailable (no MIGRATION_DATABASE_URL)"); process.exit(0); }
const u = new URL(url);
const pool = await new sql.ConnectionPool({
  server: u.hostname, port: Number(u.port || 1433),
  user: decodeURIComponent(u.username), password: decodeURIComponent(u.password),
  database: decodeURIComponent(u.pathname.slice(1)),
  options: { encrypt: true, trustServerCertificate: u.searchParams.get("trustServerCertificate") === "true" },
}).connect();
try {
  const who = await pool.request().query("SELECT SUSER_SNAME() AS login_name, DB_NAME() AS db");
  console.log("login:", who.recordset[0].login_name, "db:", who.recordset[0].db);
  const ledger = await pool.request().query("SELECT version, checksum, applied_at, applied_by FROM dbo.schema_migrations ORDER BY version");
  for (const row of ledger.recordset) {
    const file = files.find(f => f.version === row.version);
    console.log(`ledger V${row.version} ${file && file.checksum === row.checksum ? "checksum-OK" : "CHECKSUM-MISMATCH"} applied_by=${row.applied_by}`);
  }
  console.log("applied versions:", ledger.recordset.map(r => r.version).join(","));
  const objects = await pool.request().query(`
    SELECT
      COL_LENGTH('dbo.UserEventTypes','seed_code') AS seed_code_len,
      OBJECT_ID('dbo.UserEventTypeSeedState','U') AS seed_state_table
  `);
  console.log("V014 objects:", JSON.stringify(objects.recordset[0]));
} finally { await pool.close(); }
