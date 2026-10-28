import sql from "mssql";
import { createCrmPool } from "./pools.ts";

// The caller supplies a server-authenticated actor; work must await queries and must not end the transaction.
export async function withUserContext<T>(
  userId: string,
  work: (tx: sql.Transaction) => Promise<T>,
  poolFactory: () => sql.ConnectionPool = createCrmPool,
): Promise<T> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
    throw new Error("User context requires a UUID");
  }
  const pool = poolFactory();
  const tx = new sql.Transaction(pool);
  let active = false;
  tx.on("rollback", () => { active = false; });
  tx.on("commit", () => { active = false; });
  const clear = () => tx.request().query("EXEC sys.sp_set_session_context @key=N'user_id',@value=NULL");
  try {
    await pool.connect();
    await tx.begin();
    active = true;
    await tx.request().input("user_id", sql.VarChar(36), userId)
      .query("EXEC sys.sp_set_session_context @key=N'user_id',@value=@user_id");
    const value = await work(tx);
    await clear();
    await tx.commit();
    return value;
  } catch (error) {
    const errors = [error];
    if (active) {
      try { await clear(); } catch (cleanupError) { errors.push(cleanupError); }
      try { await tx.rollback(); } catch (rollbackError) { errors.push(rollbackError); }
    }
    if (errors.length > 1) throw new AggregateError(errors, "Tenant transaction failed during cleanup");
    throw error;
  } finally {
    // Server aborts may release before cleanup; this private pool is never shared with another request.
    await pool.close();
  }
}
