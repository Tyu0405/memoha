import sql from "mssql";
import { createWorkerPool } from "../server/db/pools.ts";
import { deleteUploadedObject, userStorageKey } from "../server/uploads/storage.ts";

type CleanupItem = {
  cleanup_id: string;
  user_hash: string;
  file_name: string;
  thumbnail_file_name: string | null;
  lease_token: string;
  attempt_count: number;
};

const validOriginal = /^[0-9a-f-]{36}\.(?:jpg|png|webp|heic)$/i;
const validThumbnail = /^[0-9a-f-]{36}\.thumb\.webp$/i;

export async function processDateMediaCleanup() {
  const pool = createWorkerPool();
  try {
    await pool.connect();
    await pool.request().input("limit", sql.Int, 100).execute("dbo.ExpireStagedDateMedia");
    const batch = await pool.request().input("limit", sql.Int, 20).execute("dbo.ClaimDateMediaCleanup");
    for (const item of batch.recordset as CleanupItem[]) {
      let succeeded = false;
      try {
        if (!/^[a-f0-9]{64}$/.test(item.user_hash)) throw new Error("Invalid owner hash");
        if (!validOriginal.test(item.file_name)) throw new Error("Invalid cleanup filename");
        await deleteUploadedObject(userStorageKey(item.user_hash, item.file_name));
        if (item.thumbnail_file_name) {
          if (!validThumbnail.test(item.thumbnail_file_name)) throw new Error("Invalid cleanup thumbnail filename");
          await deleteUploadedObject(userStorageKey(item.user_hash, item.thumbnail_file_name));
        }
        succeeded = true;
      } catch (error) {
        const code = error && typeof error === "object" && "code" in error && typeof error.code === "string" ? error.code : "CLEANUP_ERROR";
        console.warn("Date media cleanup failed", { code, attemptCount: item.attempt_count });
      }
      try {
        await pool.request().input("cleanup_id", sql.UniqueIdentifier, item.cleanup_id)
          .input("lease_token", sql.UniqueIdentifier, item.lease_token).input("succeeded", sql.Bit, succeeded)
          .execute("dbo.CompleteDateMediaCleanup");
      } catch {
        console.warn("Date media cleanup lease expired before completion");
      }
    }
  } finally {
    await pool.close();
  }
}
