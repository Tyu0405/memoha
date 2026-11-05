import { createHash } from "node:crypto";
import { lstat, realpath, rm } from "node:fs/promises";
import path from "node:path";

const catalogHash = createHash("sha256").update("catalog").digest("hex");

export async function removeUserUploadDirectory(root: string, userHash: string): Promise<void> {
  if (!/^[a-f0-9]{64}$/.test(userHash) || userHash === catalogHash) {
    throw new Error("Invalid user upload directory hash");
  }
  const canonicalRoot = await realpath(root);
  if (!(await lstat(canonicalRoot)).isDirectory()) throw new Error("Upload root is not a directory");
  const target = path.resolve(canonicalRoot, userHash);
  if (path.dirname(target) !== canonicalRoot || path.basename(target) !== userHash) {
    throw new Error("Upload directory escaped its root");
  }
  let targetStat;
  try { targetStat = await lstat(target); }
  catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") return;
    throw error;
  }
  if (targetStat.isSymbolicLink() || !targetStat.isDirectory()) {
    throw new Error("User upload target is not an ordinary directory");
  }
  await rm(target, { recursive: true, force: false });
}
