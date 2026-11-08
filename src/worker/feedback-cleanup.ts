import sql from "mssql";
import { createWorkerPool } from "../server/db/pools.ts";
import { deleteUploadedObject, deleteUploadedPrefix, feedbackStorageKey, uploadsRoot, userStoragePrefix } from "../server/uploads/storage.ts";
import { removeUserUploadDirectory } from "../server/uploads/cleanup.ts";

export async function processFeedbackAttachmentCleanup() {
  const pool = createWorkerPool();
  try {
    await pool.connect();
    const batch = await pool.request().input("batch_size", sql.Int, 20).execute("dbo.ClaimFeedbackAttachmentCleanup");
    for (const item of batch.recordset as { id: string; storageKey: string }[]) {
      let success = false;
      try {
        await deleteUploadedObject(feedbackStorageKey(item.storageKey));
        success = true;
      } catch (error) {
        success = !!error && typeof error === "object" && "code" in error && error.code === "ENOENT";
      }
      await pool.request().input("id", sql.UniqueIdentifier, item.id).input("success", sql.Bit, success).execute("dbo.CompleteFeedbackAttachmentCleanup");
    }
  } finally { await pool.close(); }
}

export async function processUserUploadCleanup() {
  const pool = createWorkerPool();
  try {
    await pool.connect();
    const batch = await pool.request().input("batch_size", sql.Int, 20).execute("dbo.ClaimUserUploadCleanup");
    for (const item of batch.recordset as { id: string; userHash: string; leaseToken: string; attemptCount: number }[]) {
      let success = false;
      try {
        await deleteUploadedPrefix(userStoragePrefix(item.userHash));
        try {
          await removeUserUploadDirectory(uploadsRoot(), item.userHash);
        } catch (err: any) {
          if (!err || typeof err !== "object" || err.code !== "ENOENT") throw err;
        }
        success = true;
      } catch (error) {
        const code = error && typeof error === "object" && "code" in error && typeof error.code === "string" ? error.code : "CLEANUP_ERROR";
        console.warn("User upload cleanup failed", { code, attemptCount: item.attemptCount });
      }
      try {
        await pool.request().input("id", sql.UniqueIdentifier, item.id)
          .input("lease_token", sql.UniqueIdentifier, item.leaseToken)
          .input("success", sql.Bit, success)
          .execute("dbo.CompleteUserUploadCleanup");
      } catch {
        console.warn("User upload cleanup lease expired before completion");
      }
    }
    const health = await pool.request().execute("dbo.GetUserUploadCleanupHealth");
    const row = health.recordset[0] as { pendingJobs: number | string; oldestAgeSeconds: number | string; maxAttempts: number | string };
    if (Number(row.pendingJobs) > 0) {
      console.warn("User upload cleanup backlog", {
        pendingJobs: Number(row.pendingJobs),
        oldestAgeSeconds: Number(row.oldestAgeSeconds),
        maxAttempts: Number(row.maxAttempts),
      });
    }
  } finally { await pool.close(); }
}
