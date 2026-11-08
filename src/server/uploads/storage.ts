import { createHash } from "node:crypto";
import { lstat, mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { s3DeleteObject, s3DeletePrefix, s3GetObject, s3PutObject } from "./s3.ts";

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

export function isS3Enabled(): boolean {
  return Boolean(process.env.AWS_S3_BUCKET?.trim());
}

export function catalogStorageKey(name: string): string {
  return `catalog/${name}`;
}

export function userStorageKey(userIdOrHash: string, name: string): string {
  const hash = /^[a-f0-9]{64}$/.test(userIdOrHash)
    ? userIdOrHash
    : createHash("sha256").update(userIdOrHash).digest("hex");
  return `users/${hash}/${name}`;
}

export function userStoragePrefix(userIdOrHash: string): string {
  const hash = /^[a-f0-9]{64}$/.test(userIdOrHash)
    ? userIdOrHash
    : createHash("sha256").update(userIdOrHash).digest("hex");
  return `users/${hash}/`;
}

export function feedbackStorageKey(storageKey: string): string {
  return `feedback/${storageKey}`;
}

function getPrimaryLocalPath(key: string): string {
  if (key.startsWith("catalog/")) {
    const name = key.slice("catalog/".length);
    return path.join(uploadDirectory("catalog"), name);
  }
  if (key.startsWith("users/")) {
    const sub = key.slice("users/".length);
    return path.join(uploadsRoot(), sub);
  }
  if (key.startsWith("feedback/")) {
    const storageKey = key.slice("feedback/".length);
    return feedbackAttachmentPath(storageKey);
  }
  return path.join(uploadsRoot(), key);
}

function getLocalCandidatePaths(key: string): string[] {
  const root = uploadsRoot();
  const paths: string[] = [];

  if (key.startsWith("catalog/")) {
    const name = key.slice("catalog/".length);
    paths.push(path.join(uploadDirectory("catalog"), name));
    paths.push(path.join(root, "catalog", name));
  } else if (key.startsWith("users/")) {
    const sub = key.slice("users/".length);
    paths.push(path.join(root, sub));
    paths.push(path.join(root, "users", sub));
  } else if (key.startsWith("feedback/")) {
    const storageKey = key.slice("feedback/".length);
    try {
      paths.push(feedbackAttachmentPath(storageKey));
    } catch {
      paths.push(path.join(root, storageKey));
    }
    paths.push(path.join(root, "feedback", storageKey));
  } else {
    paths.push(path.join(root, key));
  }
  return paths;
}

export async function putUploadedObject(key: string, bytes: Buffer, contentType: string): Promise<void> {
  if (isS3Enabled()) {
    await s3PutObject(key, bytes, contentType);
    return;
  }
  const localPath = getPrimaryLocalPath(key);
  await mkdir(path.dirname(localPath), { recursive: true });
  await writeFile(localPath, bytes);
}

export async function getUploadedObject(key: string): Promise<Buffer | null> {
  if (isS3Enabled()) {
    try {
      const s3Data = await s3GetObject(key);
      if (s3Data) return s3Data;
    } catch (error) {
      console.warn("S3 getObject failed, attempting local fallback", { key, error });
    }
  }

  const candidates = getLocalCandidatePaths(key);
  for (const candidate of candidates) {
    try {
      const info = await lstat(candidate);
      if (info.isFile() && !info.isSymbolicLink()) {
        return await readFile(candidate);
      }
    } catch {
      // not found on local disk, try next
    }
  }
  return null;
}

export async function deleteUploadedObject(key: string): Promise<void> {
  if (isS3Enabled()) {
    try {
      await s3DeleteObject(key);
    } catch (error) {
      console.warn("S3 deleteObject failed", { key, error });
    }
  }

  const candidates = getLocalCandidatePaths(key);
  for (const candidate of candidates) {
    try {
      await unlink(candidate);
    } catch {
      // ignore ENOENT
    }
  }
}

export async function deleteUploadedPrefix(prefix: string): Promise<void> {
  if (isS3Enabled()) {
    try {
      await s3DeletePrefix(prefix);
    } catch (error) {
      console.warn("S3 deletePrefix failed", { prefix, error });
    }
  }

  if (prefix.startsWith("users/")) {
    const userHash = prefix.slice("users/".length).replace(/\/$/, "");
    if (/^[a-f0-9]{64}$/.test(userHash)) {
      const dir = path.join(uploadsRoot(), userHash);
      try {
        const { rm } = await import("node:fs/promises");
        await rm(dir, { recursive: true, force: true });
      } catch {
        // ignore
      }
    }
  }
}
