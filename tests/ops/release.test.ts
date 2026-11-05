import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { after, before, test } from "node:test";

const root = resolve(".");
const work = await mkdtemp(join(root, ".tmp-release-"));
const bin = join(work, "bin");
const envFile = join(work, ".env.production");
const callLog = join(work, "calls.log");
const previous = `registry.example/memoha@sha256:${"a".repeat(64)}`;
const next = `registry.example/memoha@sha256:${"b".repeat(64)}`;
const bashIsMsys = process.platform === "win32" && /^(MINGW|MSYS)/.test(spawnSync("bash", ["-lc", "uname -s"], { encoding: "utf8" }).stdout ?? "");
const bashPath = (path: string) => {
  const slashes = path.replaceAll("\\", "/");
  return slashes.replace(/^([A-Za-z]):\//, (_, drive: string) =>
    bashIsMsys ? `/${drive.toLowerCase()}/` : `/mnt/${drive.toLowerCase()}/`,
  );
};

before(async () => {
  await import("node:fs/promises").then(({ mkdir }) => mkdir(bin));
  await writeFile(envFile, `MEMOHA_IMAGE=${previous}\nDOMAIN=memoha.example.test\nSMOKE_URL=https://memoha.example.test/api/health\n`);
  await writeFile(callLog, "");
  await writeFile(join(bin, "docker"), `#!/bin/sh
env_file=""
previous=""
for arg do
  if [ "$previous" = "--env-file" ]; then env_file="$arg"; fi
  previous="$arg"
done
image=""
[ -n "$env_file" ] && image="$(sed -n 's/^MEMOHA_IMAGE=//p' "$env_file")"
printf 'docker %s image=%s\\n' "$*" "$image" >> "$CALL_LOG"
case "$*" in
  *"run --rm migrate"*) [ "$FAIL_MIGRATION" = "1" ] && exit 41 ;;
esac
exit 0
`, { mode: 0o755 });
  await writeFile(join(bin, "curl"), `#!/bin/sh
printf 'curl %s\\n' "$*" >> "$CALL_LOG"
[ "$FAIL_SMOKE" = "1" ] && exit 22
exit 0
`, { mode: 0o755 });
});

after(async () => { await rm(work, { recursive: true, force: true }); });

function run(options: { failMigration?: boolean; failSmoke?: boolean } = {}) {
  const q = (value: string) => `'${value.replaceAll("'", "'\\''")}'`;
  const command = [
    `export RELEASE_ENV_FILE=${q(bashPath(envFile))}`,
    `export RELEASE_STATE_DIR=${q(bashPath(join(work, "state")))}`,
    `export CALL_LOG=${q(bashPath(callLog))}`,
    `export SCHEMA_CHANGE=false FAIL_MIGRATION=${options.failMigration ? 1 : 0} FAIL_SMOKE=${options.failSmoke ? 1 : 0}`,
    `export PATH=${q(bashPath(bin))}:"$PATH"`,
    `bash deploy/release.sh ${q(next)}`,
  ].join("; ");
  return spawnSync("bash", ["-lc", command], { cwd: root, encoding: "utf8" });
}

test("migration failure leaves the current web/worker image and environment unchanged", async () => {
  const result = run({ failMigration: true });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Migration failed/, `env=${bashPath(envFile)}`);
  assert.match(await readFile(envFile, "utf8"), new RegExp(previous));
  const calls = await readFile(callLog, "utf8");
  assert.match(calls, /run --rm migrate/);
  assert.doesNotMatch(calls, /up -d --no-deps web worker/);
});

test("smoke failure restores the previous image without attempting a destructive down migration", async () => {
  await writeFile(callLog, "");
  const result = run({ failSmoke: true });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /health\/smoke verification/);
  assert.match(await readFile(envFile, "utf8"), new RegExp(previous));
  const calls = await readFile(callLog, "utf8");
  assert.match(calls, new RegExp(`up -d --no-deps web worker image=${next}`));
  assert.match(calls, new RegExp(`up -d --no-deps web worker image=${previous}`));
  assert.doesNotMatch(calls, /down migration|migrate:down/);
});
