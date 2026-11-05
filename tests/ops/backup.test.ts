import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { test } from "node:test";

const root = resolve(".");
const work = await mkdtemp(join(root, ".tmp-backup-"));
const bin = join(work, "bin");
const log = join(work, "calls.log");
const bashIsMsys = process.platform === "win32" && /^(MINGW|MSYS)/.test(spawnSync("bash", ["-lc", "uname -s"], { encoding: "utf8" }).stdout ?? "");
const bashPath = (path: string) => {
  const slashes = path.replaceAll("\\", "/");
  return slashes.replace(/^([A-Za-z]):\//, (_, drive: string) =>
    bashIsMsys ? `/${drive.toLowerCase()}/` : `/mnt/${drive.toLowerCase()}/`,
  );
};
await mkdir(bin);
await writeFile(log, "");
await writeFile(join(bin, "docker"), `#!/bin/sh
printf 'docker %s\\n' "$*" >> "$CALL_LOG"
expect_cp=0
for arg do
  if [ "$expect_cp" = 1 ]; then source="$arg"; expect_cp=2; continue; fi
  if [ "$expect_cp" = 2 ]; then destination="$arg"; break; fi
  [ "$arg" = cp ] && expect_cp=1
done
case "\${source:-}" in db:*) printf 'fake-backup' > "$destination";; esac
case "$*" in *"RESTORE FILELISTONLY"*) printf 'memoha|/var/opt/mssql/data/memoha.mdf|D|PRIMARY|1|2|1\\n';; esac
case "$*" in *"SELECT COUNT(*) FROM sys.tables"*) printf '4\\n';; esac
case "$*" in *"SELECT COUNT(*) FROM dbo.schema_migrations"*) printf '10\\n';; esac
[ "\${FAIL_DB:-0}" = "1" ] && exit 7
case "$*" in *"rm -f"*) [ "\${FAIL_CLEANUP:-0}" = "1" ] && exit 8;; esac
exit 0
`, { mode: 0o755 });
await writeFile(join(bin, "aws"), `#!/bin/sh
printf 'aws %s\\n' "$*" >> "$CALL_LOG"
if [ "$1" = s3api ]; then if [ "\${FAIL_CHECKSUM:-0}" = 1 ]; then printf '%064d\\n' 0; else printf '%s\\n' "$(printf fake-backup | sha256sum | cut -d' ' -f1)"; fi; fi
if [ "$1" = s3 ] && [ "$2" = cp ]; then case "$3" in s3://*) printf 'fake-backup' > "$4";; esac; fi
exit 0
`, { mode: 0o755 });

function run(script: string, args: string[], extra: Record<string, string> = {}) {
  const q = (value: string) => `'${value.replaceAll("'", "'\\''")}'`;
  const command = [
    `export CALL_LOG=${q(bashPath(log))}`,
    `export RELEASE_ENV_FILE=${q(bashPath(join(work, "release.env")))}`,
    `export BACKUP_BUCKET=memoha-private BACKUP_KMS_KEY_ID=alias/memoha-backups BACKUP_ALERT_TOPIC_ARN=arn:aws:sns:ap-southeast-1:123456789012:memoha-alerts AWS_REGION=ap-southeast-1`,
    ...Object.entries(extra).map(([name, value]) => `export ${name}=${q(value)}`),
    `export PATH=${q(bashPath(bin))}:"$PATH"`,
    `bash ${script} ${args.map(q).join(" ")}`,
  ].join("; ");
  return spawnSync("bash", ["-lc", command], { cwd: root, encoding: "utf8" });
}

test("backup uploads a checksum tagged SQL backup with KMS and fails closed when SQL backup fails", async () => {
  await writeFile(join(work, "release.env"), "DOMAIN=memoha.example.test\n");
  const result = run("deploy/backup.sh", []);
  assert.equal(result.status, 0, result.stderr);
  const calls = await import("node:fs/promises").then(fs => fs.readFile(log, "utf8"));
  assert.match(calls, /BACKUP DATABASE \[memoha\]/);
  assert.match(calls, /aws s3 cp .*--sse aws:kms.*--metadata sha256=/);
  await writeFile(log, "");
  const failed = run("deploy/backup.sh", [], { FAIL_DB: "1" });
  assert.notEqual(failed.status, 0);
  const failedCalls = await import("node:fs/promises").then(fs => fs.readFile(log, "utf8"));
  assert.doesNotMatch(failedCalls, /aws s3 cp/);
  assert.match(failedCalls, /aws sns publish.*job=backup,status=FAIL/);
  await writeFile(log, "");
  const cleanupFailure = run("deploy/backup.sh", [], { FAIL_CLEANUP: "1" });
  assert.notEqual(cleanupFailure.status, 0);
  assert.match(await import("node:fs/promises").then(fs => fs.readFile(log, "utf8")), /aws sns publish.*job=backup,status=FAIL/);
});

test("restore drill rejects traversal and restores into a disposable database name", async () => {
  assert.notEqual(run("deploy/restore-drill.sh", ["../latest.bak"]).status, 0);
  await writeFile(log, "");
  const result = run("deploy/restore-drill.sh", ["memoha/full/2026-10-28T120000Z.bak"]);
  assert.equal(result.status, 0, result.stderr);
  const calls = await import("node:fs/promises").then(fs => fs.readFile(log, "utf8"));
  assert.match(calls, /RESTORE DATABASE \[memoha_restore_/);
  assert.doesNotMatch(calls, /DROP DATABASE \[memoha\]/);
  assert.match(result.stdout, /"migration_count":10/);
  await writeFile(log, "");
  const corrupt = run("deploy/restore-drill.sh", ["memoha/full/2026-10-28T120000Z.bak"], { FAIL_CHECKSUM: "1" });
  assert.notEqual(corrupt.status, 0);
  const corruptCalls = await import("node:fs/promises").then(fs => fs.readFile(log, "utf8"));
  assert.doesNotMatch(corruptCalls, /RESTORE DATABASE/);
  assert.match(corruptCalls, /aws sns publish.*job=restore,status=FAIL/);
});

test.after(async () => { await rm(work, { recursive: true, force: true }); });
