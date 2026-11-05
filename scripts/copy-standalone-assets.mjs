import { cp, mkdir, access } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const distDir = process.env.MEMOHA_NEXT_DIST_DIR ?? ".next";
if (!/^\.next(?:-[A-Za-z0-9_-]{1,40})?$/.test(distDir)) throw new Error("MEMOHA_NEXT_DIST_DIR must be a project-local .next directory.");
const output = path.join(root, distDir);
const standalone = path.join(output, "standalone");

for (const [sourcePath, destinationPath] of [
  [path.join(output, "static"), path.join(standalone, distDir, "static")],
  [path.join(root, "public"), path.join(standalone, "public")],
]) {
  try {
    await access(sourcePath);
  } catch {
    continue;
  }

  await mkdir(path.dirname(destinationPath), { recursive: true });
  await cp(sourcePath, destinationPath, { recursive: true, force: true });
}
