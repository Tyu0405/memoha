import sql from "mssql";
import { createAuthPool } from "../../server/db/pools.ts";

export const ACCOUNT_STATUSES = ["ACTIVE", "DISABLED", "DELETION_PENDING", "PENDING_EMAIL", "PENDING_CONSENT"] as const;
export type AccountStatus = typeof ACCOUNT_STATUSES[number];
export type AccountRole = "USER" | "CATALOG_ADMIN";

const initials = (name: string) => name.trim().split(/\s+/).slice(-2).map(part => part[0] || "").join("").toLocaleUpperCase("vi-VN");

async function withAuthPool<T>(action: (pool: sql.ConnectionPool) => Promise<T>): Promise<T> {
  const pool = createAuthPool();
  try { await pool.connect(); return await action(pool); }
  finally { await pool.close(); }
}

export async function getAccountStats(startOfWeekUtc: Date) {
  return withAuthPool(async pool => {
    const result = await pool.request().input("startOfWeekUtc", sql.DateTime2, startOfWeekUtc).query(`
      SELECT COUNT(1) AS totalUsers,
        SUM(CASE WHEN account_status = 'ACTIVE' THEN 1 ELSE 0 END) AS activeUsers,
        SUM(CASE WHEN createdAt >= @startOfWeekUtc THEN 1 ELSE 0 END) AS newUsersThisWeek,
        SUM(CASE WHEN account_status = 'DISABLED' THEN 1 ELSE 0 END) AS lockedUsers,
        SUM(CASE WHEN account_status = 'DELETION_PENDING' THEN 1 ELSE 0 END) AS pendingDeletion,
        SUM(CASE WHEN app_role = 'CATALOG_ADMIN' AND account_status = 'ACTIVE' THEN 1 ELSE 0 END) AS activeAdmins
      FROM dbo.[user];`);
    const row = result.recordset[0];
    return { totalUsers: row.totalUsers || 0, activeUsers: row.activeUsers || 0, newUsersThisWeek: row.newUsersThisWeek || 0, lockedUsers: row.lockedUsers || 0, pendingDeletion: row.pendingDeletion || 0, activeAdmins: row.activeAdmins || 0 };
  });
}

export async function listAccounts(options: { page: number; limit: number; search: string; status: string; role: string }) {
  return withAuthPool(async pool => {
    const request = pool.request()
      .input("offset", sql.Int, (options.page - 1) * options.limit)
      .input("limit", sql.Int, options.limit)
      .input("search", sql.NVarChar(202), `%${options.search.replace(/[\\%_\[\]]/g, "[$&]")}%`)
      .input("status", sql.VarChar(24), options.status)
      .input("role", sql.VarChar(16), options.role);
    const result = await request.query(`
      SELECT u.id, u.name, u.email, u.emailVerified, u.image, u.app_role AS appRole,
        u.account_status AS accountStatus, u.createdAt, activity.lastActivityAt,
        COUNT(1) OVER() AS totalItems
      FROM dbo.[user] u
      OUTER APPLY (SELECT TOP (1) s.updatedAt AS lastActivityAt FROM dbo.[session] s WHERE s.userId=u.id AND s.expiresAt>SYSUTCDATETIME() ORDER BY s.updatedAt DESC) activity
      WHERE (@search = '%%' OR u.name COLLATE Latin1_General_100_CI_AI LIKE @search OR u.email COLLATE Latin1_General_100_CI_AI LIKE @search)
        AND (@status = 'ALL' OR (@status = 'PENDING_ONBOARDING' AND u.account_status IN ('PENDING_EMAIL', 'PENDING_CONSENT')) OR u.account_status = @status)
        AND (@role = 'ALL' OR u.app_role = @role)
      ORDER BY u.createdAt DESC, u.id ASC
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY;`);
    const rows = result.recordset;
    let totalItems = rows[0]?.totalItems || 0;
    if (!rows.length) {
      const count = await pool.request()
        .input("search", sql.NVarChar(202), `%${options.search.replace(/[\\%_\[\]]/g, "[$&]")}%`)
        .input("status", sql.VarChar(24), options.status)
        .input("role", sql.VarChar(16), options.role)
        .query(`SELECT COUNT(1) AS totalItems FROM dbo.[user] u
          WHERE (@search = '%%' OR u.name COLLATE Latin1_General_100_CI_AI LIKE @search OR u.email COLLATE Latin1_General_100_CI_AI LIKE @search)
          AND (@status = 'ALL' OR (@status = 'PENDING_ONBOARDING' AND u.account_status IN ('PENDING_EMAIL', 'PENDING_CONSENT')) OR u.account_status = @status)
          AND (@role = 'ALL' OR u.app_role = @role);`);
      totalItems = count.recordset[0]?.totalItems || 0;
    }
    return { items: rows.map(({ totalItems: _count, ...row }) => ({ ...row, emailVerified: Boolean(row.emailVerified), initials: initials(row.name || "") })), totalItems };
  });
}

export async function getAccountDetail(id: string) {
  return withAuthPool(async pool => {
    const accountResult = await pool.request().input("id", sql.VarChar(36), id).query(`
      SELECT id, name, email, emailVerified, image, app_role AS appRole, account_status AS accountStatus, createdAt, updatedAt
      FROM dbo.[user] WHERE id = @id;`);
    const account = accountResult.recordset[0];
    if (!account) return null;
    const sessionResult = await pool.request().input("id", sql.VarChar(36), id).query(`
      SELECT TOP (1) updatedAt AS lastLoginAt, ipAddress, userAgent
      FROM dbo.[session] WHERE userId = @id AND expiresAt > SYSUTCDATETIME()
      ORDER BY updatedAt DESC;`);
    const metricsResult = await pool.request()
      .input("target_user_id", sql.VarChar(36), id)
      .output("total_relatives", sql.Int).output("total_events", sql.Int)
      .execute("dbo.AdminGetAccountMetrics");
    return {
      account: { ...account, emailVerified: Boolean(account.emailVerified) },
      session: sessionResult.recordset[0] || null,
      recentSession: sessionResult.recordset[0] ? {
        updatedAt: sessionResult.recordset[0].lastLoginAt,
        ipAddress: sessionResult.recordset[0].ipAddress,
        userAgent: sessionResult.recordset[0].userAgent,
      } : null,
      metrics: { totalRelatives: metricsResult.output.total_relatives || 0, totalEvents: metricsResult.output.total_events || 0 },
    };
  });
}

export async function setAccountStatus(adminId: string, id: string, status: "ACTIVE" | "DISABLED", reason: string | null) {
  return withAuthPool(async pool => {
    const result = await pool.request()
      .input("admin_user_id", sql.VarChar(36), adminId)
      .input("target_user_id", sql.VarChar(36), id)
      .input("new_status", sql.VarChar(16), status)
      .input("reason", sql.NVarChar(500), reason)
      .execute("dbo.AdminSetAccountStatus");
    const updatedAt = result.recordset[0]?.updatedAt || new Date();
    return { updatedAt };
  });
}

export async function requestAccountDeletion(adminId: string, id: string, reason: string | null) {
  return withAuthPool(async pool => {
    const result = await pool.request()
      .input("admin_user_id", sql.VarChar(36), adminId)
      .input("target_user_id", sql.VarChar(36), id)
      .input("reason", sql.NVarChar(500), reason)
      .execute("dbo.AdminDeleteAccount");
    return result.recordset[0]?.status === "DELETED" ? "DELETED" as const : "PENDING" as const;
  });
}

export async function getAccountEmail(id: string) {
  return withAuthPool(async pool => {
    const result = await pool.request().input("id", sql.VarChar(36), id).query("SELECT email FROM dbo.[user] WHERE id=@id;");
    return result.recordset[0]?.email as string | undefined;
  });
}
