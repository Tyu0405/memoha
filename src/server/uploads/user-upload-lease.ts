import sql from "mssql";

export async function withActiveUserUploadLease<T>(
  pool: sql.ConnectionPool,
  userId: string,
  write: () => Promise<T>,
  cleanupAfterFailure: () => Promise<void> = async () => undefined,
): Promise<T> {
  const transaction = new sql.Transaction(pool);
  let active = false;
  try {
    await transaction.begin();
    active = true;
    await transaction.request().input("userId", sql.VarChar(36), userId).query(`
      EXEC sys.sp_set_session_context @key=N'user_id', @value=@userId;
      EXEC dbo.AssertActiveUserUpload @user_id=@userId;
    `);
    const result = await write();
    await transaction.request().query("EXEC sys.sp_set_session_context @key=N'user_id', @value=NULL");
    await transaction.commit();
    active = false;
    return result;
  } catch (error) {
    if (active) {
      await transaction.request().query("EXEC sys.sp_set_session_context @key=N'user_id', @value=NULL").catch(() => undefined);
      await transaction.rollback().catch(() => undefined);
    }
    await cleanupAfterFailure().catch(() => undefined);
    throw error;
  }
}
