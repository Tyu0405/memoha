import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { removeUserUploadDirectory } from "../../src/server/uploads/cleanup.ts";

const scratch = path.join(process.cwd(), "scratch");
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

test("user upload cleanup removes the hashed directory and is idempotent", async () => {
  await mkdir(scratch, { recursive: true });
  const root = await mkdtemp(path.join(scratch, "user-upload-cleanup-"));
  const userHash = hash(randomUUID());
  const folder = path.join(root, userHash);
  try {
    await mkdir(folder);
    await writeFile(path.join(folder, "legacy-image.png"), "fixture");
    await removeUserUploadDirectory(root, userHash);
    await removeUserUploadDirectory(root, userHash);
    await assert.rejects(readFile(path.join(folder, "legacy-image.png")), { code: "ENOENT" });
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("user upload cleanup rejects a missing shared root so the worker can retry the queued job", async () => {
  await mkdir(scratch, { recursive: true });
  const missingRoot = path.join(scratch, `missing-upload-root-${randomUUID()}`);
  await assert.rejects(removeUserUploadDirectory(missingRoot, hash(randomUUID())), { code: "ENOENT" });
});

test("user upload cleanup fails closed for invalid paths, the catalog scope, and a symlink target", async () => {
  await mkdir(scratch, { recursive: true });
  const root = await mkdtemp(path.join(scratch, "user-upload-cleanup-"));
  const outside = path.join(root, "outside");
  const catalogHash = hash("catalog");
  try {
    await mkdir(outside);
    await writeFile(path.join(outside, "keep.txt"), "keep");
    await assert.rejects(removeUserUploadDirectory(root, "../outside"));
    await assert.rejects(removeUserUploadDirectory(root, catalogHash));
    const link = path.join(root, hash(randomUUID()));
    await symlink(outside, link, "junction");
    await assert.rejects(removeUserUploadDirectory(root, path.basename(link)));
    assert.equal(await readFile(path.join(outside, "keep.txt"), "utf8"), "keep");
  } finally { await rm(root, { recursive: true, force: true }); }
});
