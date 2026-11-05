import assert from "node:assert/strict";
import { test } from "node:test";
import path from "node:path";
import { uploadDirectory } from "../../src/server/uploads/storage.ts";

test("uploads stay in the project across standalone rebuilds", () => {
  const original = process.cwd();
  try {
    const project = original;
    const dev = uploadDirectory("test-user");
    process.chdir(path.join(project, ".next", "standalone"));
    assert.equal(uploadDirectory("test-user"), dev);
    assert.ok(dev.startsWith(path.join(project, "uploads")));
  } finally { process.chdir(original); }
});
