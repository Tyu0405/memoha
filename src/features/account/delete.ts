import { APIError } from "better-auth/api";
import sql from "mssql";
import { getAuth } from "../../server/auth/auth.ts";
import { createCrmPool } from "../../server/db/pools.ts";

export type AccountDeletionStatus = "DELETED" | "PENDING";

export async function deleteAccount(headers: Headers): Promise<{ status: AccountDeletionStatus; storageCleanup: "PENDING" }> {
  const session = await getAuth().api.getSession({ headers, query: { disableCookieCache: true } });
  if (!session) throw new APIError("UNAUTHORIZED", { message: "Vui lòng đăng nhập." });
  if (!session.user.emailVerified || session.user.app_role !== "USER" || !["ACTIVE", "DELETION_PENDING"].includes(session.user.account_status)) {
    throw new APIError("FORBIDDEN", { message: "Tài khoản chưa có quyền xóa." });
  }

  const pool = createCrmPool();
  try {
    await pool.connect();
    const result = await pool.request().input("userId", sql.VarChar(36), session.user.id).query(`
      EXEC sys.sp_set_session_context @key=N'user_id', @value=@userId;
      BEGIN TRY
        EXEC dbo.RequestAndDeleteAccount @user_id=@userId;
        EXEC sys.sp_set_session_context @key=N'user_id', @value=NULL;
      END TRY
      BEGIN CATCH
        EXEC sys.sp_set_session_context @key=N'user_id', @value=NULL;
        THROW;
      END CATCH;
    `);
    return { status: result.recordset[0]?.status === "DELETED" ? "DELETED" : "PENDING", storageCleanup: "PENDING" };
  } finally { await pool.close(); }
}
