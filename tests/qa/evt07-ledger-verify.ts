import sql from "mssql";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";

const url = process.env.MIGRATION_DATABASE_URL!;
const u = new URL(url);
const pool = await new sql.ConnectionPool({
  server: u.hostname, port: Number(u.port || 1433),
  user: decodeURIComponent(u.username), password: decodeURIComponent(u.password),
  database: decodeURIComponent(u.pathname.slice(1)),
  options: { encrypt: true, trustServerCertificate: u.searchParams.get("trustServerCertificate") === "true" },
}).connect();

const rows = (await pool.request().query("SELECT version, checksum FROM dbo.schema_migrations ORDER BY version")).recordset;
const files = readdirSync("migrations").filter((f) => f.endsWith(".sql")).sort();
let drift = 0;
for (const f of files) {
  const version = f.slice(1, 4);
  const source = readFileSync("migrations/" + f, "utf8").replaceAll("\r\n", "\n");
  const sha = createHash("sha256").update(source).digest("hex");
  const row = rows.find((r: any) => String(r.version) === version);
  if (!row) { console.log("V" + version, "NOT-APPLIED"); continue; }
  const ok = String(row.checksum).toLowerCase() === sha;
  if (!ok) drift++;
  console.log("V" + version, ok ? "checksum MATCH" : "DRIFT");
}
console.log("drift count:", drift, "| applied rows:", rows.length);
await pool.close();
