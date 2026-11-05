import sql from "mssql";
import { createAuthPool } from "../../server/db/pools.ts";
import { withUserContext } from "../../server/db/tenant.ts";

type FeedbackStatus = "NEW" | "IN_PROGRESS" | "RESOLVED";

async function withAuthPool<T>(work: (pool: sql.ConnectionPool) => Promise<T>) {
  const pool = createAuthPool();
  try { await pool.connect(); return await work(pool); }
  finally { await pool.close(); }
}

export function submitFeedback(input: {
  id: string; userId: string; category: string; title: string; description: string;
  attachmentUrl: string | null; storageKey: string | null;
}) {
  return withUserContext(input.userId, async tx => {
    const result = await tx.request()
      .input("id", sql.UniqueIdentifier, input.id)
      .input("user_id", sql.VarChar(36), input.userId)
      .input("category", sql.VarChar(24), input.category)
      .input("title", sql.NVarChar(120), input.title)
      .input("description", sql.NVarChar(2000), input.description)
      .input("attachment_url", sql.NVarChar(256), input.attachmentUrl)
      .input("attachment_storage_key", sql.NVarChar(512), input.storageKey)
      .execute("dbo.SubmitFeedback");
    return result.recordset[0];
  });
}

export function enqueueAttachmentCleanup(userId: string, storageKey: string) {
  return withUserContext(userId, tx => tx.request()
    .input("user_id", sql.VarChar(36), userId)
    .input("storage_key", sql.NVarChar(512), storageKey)
    .execute("dbo.EnqueueFeedbackAttachmentCleanup"));
}

export function listFeedback(adminId: string) {
  return withAuthPool(async pool => {
    const result = await pool.request().input("admin_user_id", sql.VarChar(36), adminId).execute("dbo.AdminListFeedback");
    const recordsets = result.recordsets as unknown as Array<Array<Record<string, unknown>>>;
    return {
      items: recordsets[0] || [],
      counts: Object.fromEntries((recordsets[1] || []).map(row => [String(row.status), Number(row.total)])) as Record<FeedbackStatus, number>,
    };
  });
}

export function getFeedback(adminId: string, id: string) {
  return withAuthPool(async pool => {
    const result = await pool.request().input("admin_user_id", sql.VarChar(36), adminId).input("id", sql.UniqueIdentifier, id).execute("dbo.AdminGetFeedback");
    return result.recordset[0] || null;
  });
}

export function getFeedbackAttachmentKey(adminId: string, id: string) {
  return withAuthPool(async pool => {
    const result = await pool.request().input("admin_user_id", sql.VarChar(36), adminId).input("id", sql.UniqueIdentifier, id).execute("dbo.AdminGetFeedbackAttachment");
    return result.recordset[0]?.storageKey as string | undefined;
  });
}

export function updateFeedback(adminId: string, id: string, update: { status?: FeedbackStatus; internalNotes?: string | null }) {
  return withAuthPool(async pool => {
    const result = await pool.request()
      .input("admin_user_id", sql.VarChar(36), adminId)
      .input("id", sql.UniqueIdentifier, id)
      .input("update_status", sql.Bit, update.status !== undefined)
      .input("status", sql.VarChar(16), update.status || null)
      .input("update_notes", sql.Bit, update.internalNotes !== undefined)
      .input("internal_notes", sql.NVarChar(2000), update.internalNotes ?? null)
      .execute("dbo.AdminUpdateFeedback");
    return result.recordset[0];
  });
}

