import { lstat, unlink } from "node:fs/promises";
import path from "node:path";
import sql from "mssql";
import { createWorkerPool } from "../server/db/pools.ts";
import { uploadsRoot } from "../server/uploads/storage.ts";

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

async function removeFile(root: string, userHash: string, fileName: string, pattern: RegExp) {
  if (!pattern.test(fileName)) throw new Error("Invalid cleanup filename");
  const directory = path.resolve(root, userHash);
  if (path.dirname(directory) !== path.resolve(root) || path.basename(directory) !== userHash) {
    throw new Error("Cleanup directory escaped uploads root");
  }
  let directoryInfo;
  try { directoryInfo = await lstat(directory); }
  catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") return;
    throw error;
  }
  if (directoryInfo.isSymbolicLink() || !directoryInfo.isDirectory()) throw new Error("Cleanup owner folder is not a regular directory");
  const target = path.resolve(directory, fileName);
  if (path.dirname(target) !== directory) throw new Error("Cleanup file escaped owner folder");
  try {
    const fileInfo = await lstat(target);
    if (fileInfo.isSymbolicLink() || !fileInfo.isFile()) throw new Error("Cleanup target is not a regular file");
    await unlink(target);
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") return;
    throw error;
  }
}

export async function processDateMediaCleanup() {
  const root = uploadsRoot();
  const rootInfo = await lstat(root);
  if (rootInfo.isSymbolicLink() || !rootInfo.isDirectory()) throw new Error("Uploads root is unavailable");

  const pool = createWorkerPool();
  try {
    await pool.connect();
    await pool.request().input("limit", sql.Int, 100).execute("dbo.ExpireStagedDateMedia");
    const batch = await pool.request().input("limit", sql.Int, 20).execute("dbo.ClaimDateMediaCleanup");
    for (const item of batch.recordset as CleanupItem[]) {
      let succeeded = false;
      try {
        if (!/^[a-f0-9]{64}$/.test(item.user_hash)) throw new Error("Invalid owner hash");
        await removeFile(root, item.user_hash, item.file_name, validOriginal);
        if (item.thumbnail_file_name) await removeFile(root, item.user_hash, item.thumbnail_file_name, validThumbnail);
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
