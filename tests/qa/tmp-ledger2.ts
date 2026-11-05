import sql from "mssql";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { databaseConfig } from "../../src/server/db/pools.ts";
const pool = await new sql.ConnectionPool(databaseConfig(process.env.MIGRATION_DATABASE_URL!)).connect();
try {
  const rows = await pool.request().query("SELECT version, checksum FROM dbo.schema_migrations ORDER BY version");
  const dir = new URL("../../migrations/", import.meta.url);
  const files = (await readdir(dir)).filter(f=>f.endsWith(".sql")).sort();
  const drift: string[] = [];
  for (const f of files) {
    const v = f.slice(1,4);
    const src = (await readFile(new URL(f, dir), "utf8")).replaceAll("\r\n","\n");
    const sum = createHash("sha256").update(src).digest("hex");
    const row = rows.recordset.find((r:any)=>r.version===v);
    if (!row) drift.push(`NOT-APPLIED ${f}`);
    else if (row.checksum !== sum) drift.push(`CHECKSUM-DRIFT ${f}`);
  }
  console.log("applied:", rows.recordset.map((r:any)=>r.version).join(","));
  console.log("files:", files.map(f=>f.slice(0,4)).join(","));
  console.log("status:", drift.length ? drift.join(" | ") : "clean");
} finally { await pool.close(); }
