import sql from "mssql";
import { createCatalogPool } from "../../server/db/pools.ts";
import type { CatalogPlatform } from "./types.ts";

export async function listCatalogPlatforms(): Promise<CatalogPlatform[]> {
  const pool = createCatalogPool();
  try {
    await pool.connect();
    const rows = (await pool.request().query(`
      SELECT p.platform_code,p.name,p.is_active,COUNT_BIG(g.catalog_item_id) AS gift_count
      FROM dbo.CatalogPlatforms p LEFT JOIN dbo.CatalogGifts g ON g.platform=p.platform_code
      GROUP BY p.platform_code,p.name,p.is_active ORDER BY p.name,p.platform_code
    `)).recordset;
    return rows.map(row => ({ code: row.platform_code, name: row.name, isActive: row.is_active, giftCount: Number(row.gift_count) }));
  } finally { await pool.close(); }
}

export async function createCatalogPlatform(codeInput: string, nameInput: string): Promise<void> {
  const code = codeInput.trim().toUpperCase();
  const name = nameInput.trim();
  if (!/^[A-Z0-9][A-Z0-9 _.-]{0,31}$/.test(code) || !name || name.length > 255) throw Object.assign(new Error("Mã nền tảng hoặc tên nền tảng không hợp lệ."), { statusCode: 400 });
  const pool = createCatalogPool();
  try {
    await pool.connect();
    await pool.request().input("code", sql.NVarChar(32), code).input("name", sql.NVarChar(255), name)
      .query("INSERT dbo.CatalogPlatforms(platform_code,name) VALUES(@code,@name)");
  } finally { await pool.close(); }
}

export async function updateCatalogPlatform(codeInput: string, nameInput: string): Promise<boolean> {
  const code = codeInput.trim().toUpperCase();
  const name = nameInput.trim();
  if (!/^[A-Z0-9][A-Z0-9 _.-]{0,31}$/.test(code) || !name || name.length > 255) throw Object.assign(new Error("Mã nền tảng hoặc tên nền tảng không hợp lệ."), { statusCode: 400 });
  const pool = createCatalogPool();
  try {
    await pool.connect();
    const result = await pool.request().input("code", sql.NVarChar(32), code).input("name", sql.NVarChar(255), name)
      .query("UPDATE dbo.CatalogPlatforms SET name=@name,updated_at=SYSUTCDATETIME() WHERE platform_code=@code");
    return result.rowsAffected[0] > 0;
  } finally { await pool.close(); }
}

export async function setCatalogPlatformActive(codeInput: string, isActive: boolean): Promise<boolean> {
  const code = codeInput.trim().toUpperCase();
  const pool = createCatalogPool();
  try {
    await pool.connect();
    const result = await pool.request().input("code", sql.NVarChar(32), code).input("active", isActive ? 1 : 0)
      .query("UPDATE dbo.CatalogPlatforms SET is_active=@active,updated_at=SYSUTCDATETIME() WHERE platform_code=@code");
    return result.rowsAffected[0] > 0;
  } finally { await pool.close(); }
}

export async function deleteUnusedCatalogPlatform(codeInput: string): Promise<"DELETED" | "IN_USE" | "NOT_FOUND"> {
  const code = codeInput.trim().toUpperCase();
  const pool = createCatalogPool();
  const tx = new sql.Transaction(pool);
  let active = false;
  try {
    await pool.connect();
    await tx.begin(); active = true;
    const platform = await tx.request().input("code", sql.NVarChar(32), code)
      .query("SELECT 1 FROM dbo.CatalogPlatforms WITH (UPDLOCK,HOLDLOCK) WHERE platform_code=@code");
    if (!platform.recordset.length) { await tx.rollback(); active = false; return "NOT_FOUND"; }
    const used = await tx.request().input("code", sql.NVarChar(32), code)
      .query("SELECT TOP 1 1 AS used FROM dbo.CatalogGifts WITH (UPDLOCK,HOLDLOCK) WHERE platform=@code");
    if (used.recordset.length) { await tx.rollback(); active = false; return "IN_USE"; }
    await tx.request().input("code", sql.NVarChar(32), code).query("DELETE dbo.CatalogPlatforms WHERE platform_code=@code");
    await tx.commit(); active = false;
    return "DELETED";
  } catch (error) {
    if (active) await tx.rollback();
    throw error;
  } finally { await pool.close(); }
}
