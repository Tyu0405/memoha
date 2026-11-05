import sql from "mssql";
import { createCrmPool } from "./pools.ts";

export async function withGlobalCrmTransaction<T>(work: (tx: sql.Transaction) => Promise<T>): Promise<T> {
  const pool = createCrmPool();
  const tx = new sql.Transaction(pool);
  let active = false;
  tx.on("commit", () => { active = false; });
  tx.on("rollback", () => { active = false; });
  try {
    await pool.connect();
    await tx.begin();
    active = true;
    const result = await work(tx);
    await tx.commit();
    return result;
  } catch (error) {
    if (active) await tx.rollback().catch(() => undefined);
    throw error;
  } finally { await pool.close(); }
}
