import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { mkdtemp, mkdir, readFile, rm, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { after, before, test } from "node:test";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";
import { removeUserUploadDirectory } from "../../src/server/uploads/cleanup.ts";
import { withActiveUserUploadLease } from "../../src/server/uploads/user-upload-lease.ts";
import { processUserUploadCleanup } from "../../src/worker/feedback-cleanup.ts";
import { migrate } from "../../scripts/migrate.ts";

const database = `memoha_delete_v025_${randomUUID().replaceAll("-", "")}`;
const adminUrl = new URL(process.env.TEST_DATABASE_URL!);
assert.ok(["localhost", "127.0.0.1"].includes(adminUrl.hostname), "DB mutation tests must use local SQL Server");
const databaseUrl = new URL(adminUrl.href);
databaseUrl.pathname = `/${database}`;
const authUrl = new URL(process.env.AUTH_DATABASE_URL!);
authUrl.pathname = `/${database}`;
const runtimeUrl = new URL(process.env.CRM_DATABASE_URL!);
runtimeUrl.pathname = `/${database}`;
const workerUrl = new URL(process.env.WORKER_DATABASE_URL!);
workerUrl.pathname = `/${database}`;

const selfUserId = randomUUID();
const adminId = randomUUID();
const adminTargetId = randomUUID();
const rollbackSelfId = randomUUID();
const rollbackAdminTargetId = randomUUID();
const uploadFirstId = randomUUID();
const deleteFirstId = randomUUID();
const failureUploadId = randomUUID();
const workerCleanupId = randomUUID();
const pendingBackfillId = randomUUID();
const orphanAuditTargetId = randomUUID();
const hashUser = (id: string) => createHash("sha256").update(id).digest("hex");
const scratch = path.join(process.cwd(), "scratch");
let admin: sql.ConnectionPool;
let db: sql.ConnectionPool;
let auth: sql.ConnectionPool;
let runtime: sql.ConnectionPool;
let worker: sql.ConnectionPool;

before(async () => {
  admin = await new sql.ConnectionPool(databaseConfig(adminUrl.href)).connect();
  await admin.request().query(`CREATE DATABASE [${database}]`);
  const bootstrap = await new sql.ConnectionPool(databaseConfig(databaseUrl.href)).connect();
  try { await bootstrap.request().query("CREATE USER app_catalog WITHOUT LOGIN"); }
  finally { await bootstrap.close(); }
  await migrate(databaseUrl.href, "024");
  db = await new sql.ConnectionPool({ ...databaseConfig(databaseUrl.href), pool: { min: 0, max: 1 } }).connect();
  await db.request().query(`
    INSERT dbo.[user] (id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
    VALUES ('${adminId}',N'Admin','admin-delete-v025@example.test',1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','CATALOG_ADMIN'),
           ('${pendingBackfillId}',N'Pending backfill','pending-backfill-v025@example.test',1,SYSUTCDATETIME(),SYSUTCDATETIME(),'DELETION_PENDING','USER');
    INSERT dbo.AdminAuditLog(admin_id,target_id,action,reason,metadata_json)
    VALUES ('${adminId}','${orphanAuditTargetId}','DELETE_ACCOUNT',N'legacy orphan target',N'{"marker":"legacy-orphan"}'),
           ('${adminId}','${adminId}','LOCK_ACCOUNT',N'live target preserved',N'{"marker":"live-target"}');
  `);
  await migrate(databaseUrl.href);
  const appliedV025 = await db.request().query("SELECT version, checksum FROM dbo.schema_migrations WHERE version='025'");
  assert.equal(appliedV025.recordset.length, 1);
  assert.match(appliedV025.recordset[0].checksum, /^[0-9a-f]{64}$/i);
  const migrationAudit = await db.request().input("adminId", sql.VarChar(36), adminId).query(`
    SELECT reason,target_id FROM dbo.AdminAuditLog WHERE admin_id=@adminId
  `);
  assert.deepEqual(migrationAudit.recordset, [{ reason: "live target preserved", target_id: adminId }]);
  const fkShape = await db.request().query(`
    SELECT c.is_nullable AS adminNullable,fk.delete_referential_action AS deleteAction
    FROM sys.foreign_keys fk
    JOIN sys.foreign_key_columns fkc ON fkc.constraint_object_id=fk.object_id
    JOIN sys.columns c ON c.object_id=fkc.parent_object_id AND c.column_id=fkc.parent_column_id
    WHERE fk.name=N'FK_AdminAuditLog_Admin'
  `);
  assert.deepEqual(fkShape.recordset, [{ adminNullable: false, deleteAction: 0 }]);
  assert.equal(await queueCount(pendingBackfillId), 1);
  await db.request().query(`
    CREATE USER app_auth FOR LOGIN app_auth; ALTER ROLE memoha_auth ADD MEMBER app_auth;
    CREATE USER app_runtime FOR LOGIN app_runtime; ALTER ROLE memoha_runtime ADD MEMBER app_runtime;
    CREATE USER app_worker FOR LOGIN app_worker; ALTER ROLE memoha_worker ADD MEMBER app_worker;
    INSERT dbo.[user] (id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
    VALUES ('${selfUserId}',N'Self delete','self-delete-v025@example.test',1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER'),
           ('${adminTargetId}',N'Admin target','admin-target-v025@example.test',1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER'),
           ('${rollbackSelfId}',N'Rollback self','rollback-self-v025@example.test',1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER'),
           ('${rollbackAdminTargetId}',N'Rollback admin target','rollback-admin-v025@example.test',1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER'),
           ('${uploadFirstId}',N'Upload first','upload-first-v025@example.test',1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER'),
           ('${deleteFirstId}',N'Delete first','delete-first-v025@example.test',1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER'),
           ('${failureUploadId}',N'Failure upload','failure-upload-v025@example.test',1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER'),
           ('${workerCleanupId}',N'Worker cleanup','worker-cleanup-v025@example.test',1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER');
    INSERT dbo.[session](id,expiresAt,token,updatedAt,userId)
    VALUES (NEWID(),DATEADD(day,1,SYSUTCDATETIME()),'SELF-DELETE-V025',SYSUTCDATETIME(),'${selfUserId}'),
           (NEWID(),DATEADD(day,1,SYSUTCDATETIME()),'ADMIN-DELETE-V025',SYSUTCDATETIME(),'${adminTargetId}');
    CREATE TABLE dbo.DeleteBlocker (
      user_id varchar(36) NOT NULL PRIMARY KEY,
      CONSTRAINT FK_DeleteBlocker_User FOREIGN KEY(user_id) REFERENCES dbo.[user](id)
    );
    INSERT dbo.DeleteBlocker(user_id) VALUES ('${rollbackSelfId}'),('${rollbackAdminTargetId}');
    INSERT dbo.AdminAuditLog(admin_id,target_id,action,reason,metadata_json)
    VALUES ('${selfUserId}','${adminId}','LOCK_ACCOUNT',N'self actor',N'{"marker":"self-actor"}'),
           ('${adminId}','${selfUserId}','UNLOCK_ACCOUNT',N'self target',N'{"marker":"self-target"}'),
           ('${selfUserId}','${selfUserId}','DELETE_ACCOUNT',N'self both',N'{"marker":"self-both"}'),
           ('${adminTargetId}','${adminId}','LOCK_ACCOUNT',N'admin actor',N'{"marker":"admin-actor"}'),
           ('${adminId}','${adminTargetId}','UNLOCK_ACCOUNT',N'admin target',N'{"marker":"admin-target"}'),
           ('${adminTargetId}','${adminTargetId}','DELETE_ACCOUNT',N'admin both',N'{"marker":"admin-both"}'),
           ('${rollbackSelfId}','${adminId}','LOCK_ACCOUNT',N'rollback self',N'{"marker":"rollback-self"}'),
           ('${adminId}','${adminId}','LOCK_ACCOUNT',N'unrelated fixture',N'{"marker":"unrelated"}');
  `);
  await db.request().batch(`
    EXEC sys.sp_set_session_context @key=N'user_id', @value='${selfUserId}';
    INSERT dbo.InteractionTypes(user_id,name,icon) VALUES ('${selfUserId}',N'Self type',N'Heart');
    EXEC sys.sp_set_session_context @key=N'user_id', @value='${adminTargetId}';
    INSERT dbo.InteractionTypes(user_id,name,icon) VALUES ('${adminTargetId}',N'Admin target type',N'Heart');
    EXEC sys.sp_set_session_context @key=N'user_id', @value='${rollbackSelfId}';
    INSERT dbo.InteractionTypes(user_id,name,icon) VALUES ('${rollbackSelfId}',N'Rollback self type',N'Heart');
    EXEC sys.sp_set_session_context @key=N'user_id', @value='${rollbackAdminTargetId}';
    INSERT dbo.InteractionTypes(user_id,name,icon) VALUES ('${rollbackAdminTargetId}',N'Rollback admin type',N'Heart');
    EXEC sys.sp_set_session_context @key=N'user_id', @value=NULL;
  `);
  auth = await new sql.ConnectionPool({ ...databaseConfig(authUrl.href), pool: { min: 0, max: 1 } }).connect();
  runtime = await new sql.ConnectionPool({ ...databaseConfig(runtimeUrl.href), pool: { min: 0, max: 1 } }).connect();
  worker = await new sql.ConnectionPool({ ...databaseConfig(workerUrl.href), pool: { min: 0, max: 1 } }).connect();
});

after(async () => {
  await worker?.close();
  await runtime?.close();
  await auth?.close();
  await db?.close();
  if (admin) {
    await admin.request().query(`ALTER DATABASE [${database}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${database}]`);
    await admin.close();
  }
});

async function countForUser(userId: string) {
  await db.request().input("userId", sql.VarChar(36), userId)
    .query("EXEC sys.sp_set_session_context @key=N'user_id', @value=@userId");
  try {
    return await db.request().input("userId", sql.VarChar(36), userId).query(`
      SELECT (SELECT COUNT(*) FROM dbo.[user] WHERE id=@userId) users,
        (SELECT COUNT(*) FROM dbo.InteractionTypes WHERE user_id=@userId) interactionTypes,
        (SELECT COUNT(*) FROM dbo.[session] WHERE userId=@userId) sessions
    `);
  } finally { await db.request().query("EXEC sys.sp_set_session_context @key=N'user_id', @value=NULL"); }
}

async function queueCount(userId: string) {
  return (await db.request().input("hash", sql.Char(64), hashUser(userId))
    .query("SELECT COUNT(*) AS total FROM dbo.UserUploadCleanup WHERE user_hash=@hash")).recordset[0].total as number;
}

async function relatedAuditCount(userId: string) {
  return (await db.request().input("userId", sql.VarChar(36), userId)
    .query("SELECT COUNT(*) AS total FROM dbo.AdminAuditLog WHERE admin_id=@userId OR target_id=@userId")).recordset[0].total as number;
}

async function adminDelete(targetId: string) {
  return auth.request().input("adminId", sql.VarChar(36), adminId).input("targetId", sql.VarChar(36), targetId)
    .query("EXEC dbo.AdminDeleteAccount @admin_user_id=@adminId, @target_user_id=@targetId");
}

test("V025 self and admin purge delete InteractionTypes and every linked audit row, preserving unrelated audit", async () => {
  assert.deepEqual((await countForUser(selfUserId)).recordset[0], { users: 1, interactionTypes: 1, sessions: 1 });
  await runtime.request().input("userId", sql.VarChar(36), selfUserId).query(`
    EXEC sys.sp_set_session_context @key=N'user_id', @value=@userId;
    EXEC dbo.RequestAndDeleteAccount @user_id=@userId;
  `);
  assert.deepEqual((await countForUser(selfUserId)).recordset[0], { users: 0, interactionTypes: 0, sessions: 0 });
  assert.equal(await relatedAuditCount(selfUserId), 0);
  assert.equal(await queueCount(selfUserId), 1);

  assert.deepEqual((await countForUser(adminTargetId)).recordset[0], { users: 1, interactionTypes: 1, sessions: 1 });
  const result = await adminDelete(adminTargetId);
  assert.equal(result.recordset[0].status, "DELETED");
  assert.deepEqual((await countForUser(adminTargetId)).recordset[0], { users: 0, interactionTypes: 0, sessions: 0 });
  assert.equal(await relatedAuditCount(adminTargetId), 0);
  assert.equal(await queueCount(adminTargetId), 1);
  const unrelated = await db.request().input("adminId", sql.VarChar(36), adminId).query(`
    SELECT COUNT(*) AS total FROM dbo.AdminAuditLog WHERE admin_id=@adminId AND target_id=@adminId AND reason=N'unrelated fixture'
  `);
  assert.equal(unrelated.recordset[0].total, 1);
});

test("self and admin phase-two rollback preserve pending accounts and audit, then retry atomically", async () => {
  await runtime.request().input("userId", sql.VarChar(36), rollbackSelfId).query(`
    EXEC sys.sp_set_session_context @key=N'user_id', @value=@userId;
    EXEC dbo.RequestAndDeleteAccount @user_id=@userId;
  `);
  assert.deepEqual((await countForUser(rollbackSelfId)).recordset[0], { users: 1, interactionTypes: 1, sessions: 0 });
  assert.equal(await relatedAuditCount(rollbackSelfId), 1);
  assert.equal(await queueCount(rollbackSelfId), 0);
  await db.request().input("userId", sql.VarChar(36), rollbackSelfId).query("DELETE dbo.DeleteBlocker WHERE user_id=@userId");
  await runtime.request().input("userId", sql.VarChar(36), rollbackSelfId).query(`
    EXEC sys.sp_set_session_context @key=N'user_id', @value=@userId;
    EXEC dbo.RequestAndDeleteAccount @user_id=@userId;
  `);
  assert.deepEqual((await countForUser(rollbackSelfId)).recordset[0], { users: 0, interactionTypes: 0, sessions: 0 });
  assert.equal(await relatedAuditCount(rollbackSelfId), 0);
  assert.equal(await queueCount(rollbackSelfId), 1);

  const failedAdminPurge = await adminDelete(rollbackAdminTargetId);
  assert.equal(failedAdminPurge.recordset[0].status, "PENDING");
  assert.deepEqual((await countForUser(rollbackAdminTargetId)).recordset[0], { users: 1, interactionTypes: 1, sessions: 0 });
  assert.equal(await relatedAuditCount(rollbackAdminTargetId), 1);
  assert.equal(await queueCount(rollbackAdminTargetId), 0);
  await db.request().input("userId", sql.VarChar(36), rollbackAdminTargetId).query("DELETE dbo.DeleteBlocker WHERE user_id=@userId");
  const retried = await adminDelete(rollbackAdminTargetId);
  assert.equal(retried.recordset[0].status, "DELETED");
  assert.deepEqual((await countForUser(rollbackAdminTargetId)).recordset[0], { users: 0, interactionTypes: 0, sessions: 0 });
  assert.equal(await relatedAuditCount(rollbackAdminTargetId), 0);
  assert.equal(await queueCount(rollbackAdminTargetId), 1);
});

test("user upload cleanup worker cycle deletes the isolated directory and drains its queue", async () => {
  await mkdir(scratch, { recursive: true });
  const root = await mkdtemp(path.join(scratch, "v025-worker-cycle-"));
  const originalCwd = process.cwd();
  const originalWorkerUrl = process.env.WORKER_DATABASE_URL;
  const file = path.join(root, "uploads", hashUser(workerCleanupId), "gift.png");
  try {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, "fixture");
    assert.equal((await adminDelete(workerCleanupId)).recordset[0].status, "DELETED");
    assert.equal(await queueCount(workerCleanupId), 1);
    process.env.WORKER_DATABASE_URL = workerUrl.href;
    process.chdir(root);
    await processUserUploadCleanup();
    await assert.rejects(readFile(file), { code: "ENOENT" });
    assert.equal(await queueCount(workerCleanupId), 0);
  } finally {
    process.chdir(originalCwd);
    if (originalWorkerUrl === undefined) delete process.env.WORKER_DATABASE_URL;
    else process.env.WORKER_DATABASE_URL = originalWorkerUrl;
    await rm(root, { recursive: true, force: true });
  }
});

test("upload lease first makes deletion wait, then the cleanup worker removes the uploaded directory", async () => {
  await mkdir(scratch, { recursive: true });
  const root = await mkdtemp(path.join(scratch, "v025-upload-race-"));
  const folder = path.join(root, hashUser(uploadFirstId));
  let acquire!: () => void;
  let release!: () => void;
  const acquired = new Promise<void>(resolve => { acquire = resolve; });
  const hold = new Promise<void>(resolve => { release = resolve; });
  try {
    const upload = withActiveUserUploadLease(runtime, uploadFirstId, async () => {
      acquire();
      await hold;
      await mkdir(folder, { recursive: true });
      await writeFile(path.join(folder, "uploaded.png"), "fixture");
      return "written";
    }, async () => rm(folder, { recursive: true, force: true }));
    await acquired;
    let deletionFinished = false;
    const deletion = adminDelete(uploadFirstId).finally(() => { deletionFinished = true; });
    await new Promise(resolve => setTimeout(resolve, 150));
    assert.equal(deletionFinished, false, "account transition must wait for an in-flight upload lease");
    release();
    assert.equal(await upload, "written");
    assert.equal((await deletion).recordset[0].status, "DELETED");
    assert.equal(await queueCount(uploadFirstId), 1);
    await removeUserUploadDirectory(root, hashUser(uploadFirstId));
    await assert.rejects(readFile(path.join(folder, "uploaded.png")), { code: "ENOENT" });
  } finally { release(); await rm(root, { recursive: true, force: true }); }
});

test("deletion first rejects a later upload before it writes a file", async () => {
  await mkdir(scratch, { recursive: true });
  const root = await mkdtemp(path.join(scratch, "v025-upload-race-"));
  const folder = path.join(root, hashUser(deleteFirstId));
  let wrote = false;
  try {
    const deleted = await adminDelete(deleteFirstId);
    assert.equal(deleted.recordset[0].status, "DELETED");
    await assert.rejects(withActiveUserUploadLease(runtime, deleteFirstId, async () => {
      wrote = true;
      await mkdir(folder, { recursive: true });
      await writeFile(path.join(folder, "must-not-exist.png"), "fixture");
    }), error => Boolean(error && typeof error === "object" && "number" in error && error.number === 51035));
    assert.equal(wrote, false);
    await assert.rejects(readFile(path.join(folder, "must-not-exist.png")), { code: "ENOENT" });
    assert.equal(await queueCount(deleteFirstId), 1);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("cleanup queue lease tokens reject stale workers and complete idempotently", async () => {
  const first = await worker.request().input("batch_size", sql.Int, 100).execute("dbo.ClaimUserUploadCleanup");
  const item = (first.recordset as { id: string; userHash: string; leaseToken: string }[]).find(row => row.userHash === hashUser(deleteFirstId));
  assert.ok(item);
  await db.request().input("id", sql.UniqueIdentifier, item.id).query("UPDATE dbo.UserUploadCleanup SET locked_until=DATEADD(second,-1,SYSUTCDATETIME()) WHERE id=@id");
  const second = await worker.request().input("batch_size", sql.Int, 100).execute("dbo.ClaimUserUploadCleanup");
  const renewed = (second.recordset as { id: string; userHash: string; leaseToken: string }[]).find(row => row.userHash === hashUser(deleteFirstId));
  assert.ok(renewed);
  assert.notEqual(renewed.leaseToken, item.leaseToken);
  await assert.rejects(worker.request().input("id", sql.UniqueIdentifier, item.id)
    .input("lease_token", sql.UniqueIdentifier, item.leaseToken).input("success", sql.Bit, true)
    .execute("dbo.CompleteUserUploadCleanup"), /stale/i);
  await worker.request().input("id", sql.UniqueIdentifier, renewed.id)
    .input("lease_token", sql.UniqueIdentifier, renewed.leaseToken).input("success", sql.Bit, true)
    .execute("dbo.CompleteUserUploadCleanup");
  assert.equal(await queueCount(deleteFirstId), 0);
});

test("upload lease failure removes a file already written by the request", async () => {
  await mkdir(scratch, { recursive: true });
  const root = await mkdtemp(path.join(scratch, "v025-upload-failure-"));
  const file = path.join(root, "partial.png");
  try {
    await assert.rejects(withActiveUserUploadLease(runtime, failureUploadId, async () => {
      await writeFile(file, "partial upload");
      throw new Error("simulated write failure");
    }, async () => unlink(file)));
    await assert.rejects(readFile(file), { code: "ENOENT" });
  } finally { await rm(root, { recursive: true, force: true }); }
});
