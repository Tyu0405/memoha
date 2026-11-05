import { createHash } from "node:crypto";
import path from "node:path";

export function uploadsRoot() {
  const cwd = process.cwd();
  const root = cwd.endsWith(path.join(".next", "standalone")) ? path.resolve(cwd, "../..") : cwd;
  return path.join(root, "uploads");
}

export function uploadDirectory(userId: string) {
  return path.join(uploadsRoot(), createHash("sha256").update(userId).digest("hex"));
}

export function feedbackAttachmentPath(storageKey: string) {
  if (!/^[a-f0-9]{64}\/[0-9a-f-]{36}\.(?:png|jpg|webp)$/i.test(storageKey)) throw new Error("Invalid feedback storage key");
  const root = uploadsRoot();
  const file = path.resolve(root, storageKey);
  if (!file.startsWith(`${root}${path.sep}`)) throw new Error("Invalid feedback storage key");
  return file;
}
