import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";
import { migrate } from "../../scripts/migrate.ts";

const database = `memoha_delete_types_${randomUUID().replaceAll("-", "")}`;
const adminUrl = new URL(process.env.TEST_DATABASE_URL!);
assert.ok(["localhost", "127.0.0.1"].includes(adminUrl.hostname));
const databaseUrl = new URL(adminUrl.href);
databaseUrl.pathname = `/${database}`;
const authUrl = new URL(process.env.AUTH_DATABASE_URL!);
authUrl.pathname = `/${database}`;
const runtimeUrl = new URL(process.env.CRM_DATABASE_URL!);
runtimeUrl.pathname = `/${database}`;
const selfUserId = randomUUID();
const adminId = randomUUID();
const adminTargetId = randomUUID();
let admin: sql.ConnectionPool;
let db: sql.ConnectionPool;
let auth: sql.ConnectionPool;
let runtime: sql.ConnectionPool;

before(async () => {
  admin = await new sql.ConnectionPool(databaseConfig(adminUrl.href)).connect();
  await admin.request().query(`CREATE DATABASE [${database}]`);
  const bootstrap = await new sql.ConnectionPool(databaseConfig(databaseUrl.href)).connect();
  try { await bootstrap.request().query("CREATE USER app_catalog WITHOUT LOGIN"); }
  finally { await bootstrap.close(); }
  await migrate(databaseUrl.href);
  db = await new sql.ConnectionPool({ ...databaseConfig(databaseUrl.href), pool: { min: 0, max: 1 } }).connect();
  await db.request().query(`
    CREATE USER app_auth FOR LOGIN app_auth; ALTER ROLE memoha_auth ADD MEMBER app_auth;
    CREATE USER app_runtime FOR LOGIN app_runtime; ALTER ROLE memoha_runtime ADD MEMBER app_runtime;
    INSERT dbo.[user] (id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
    VALUES ('${selfUserId}',N'Self delete','self-delete@example.test',1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER'),
           ('${adminId}',N'Admin','admin-delete@example.test',1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','CATALOG_ADMIN'),
           ('${adminTargetId}',N'Admin target','admin-target@example.test',1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER');
    INSERT dbo.[session](id,expiresAt,token,updatedAt,userId)
    VALUES (NEWID(),DATEADD(day,1,SYSUTCDATETIME()),'SELF-DELETE-SESSION',SYSUTCDATETIME(),'${selfUserId}'),
           (NEWID(),DATEADD(day,1,SYSUTCDATETIME()),'ADMIN-DELETE-SESSION',SYSUTCDATETIME(),'${adminTargetId}');
  `);
  await db.request().batch(`
    EXEC sys.sp_set_session_context @key=N'user_id', @value='${selfUserId}';
    INSERT dbo.InteractionTypes(user_id,name,icon) VALUES ('${selfUserId}',N'Test type',N'Heart');
    EXEC sys.sp_set_session_context @key=N'user_id', @value='${adminTargetId}';
    INSERT dbo.InteractionTypes(user_id,name,icon) VALUES ('${adminTargetId}',N'Test type',N'Heart');
    EXEC sys.sp_set_session_context @key=N'user_id', @value=NULL;
  `);
  auth = await new sql.ConnectionPool({ ...databaseConfig(authUrl.href), pool: { min: 0, max: 1 } }).connect();
  runtime = await new sql.ConnectionPool({ ...databaseConfig(runtimeUrl.href), pool: { min: 0, max: 1 } }).connect();
});

after(async () => {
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
  } finally {
    await db.request().query("EXEC sys.sp_set_session_context @key=N'user_id', @value=NULL");
  }
}

test("self-delete purges InteractionTypes and the user record", async () => {
  assert.deepEqual((await countForUser(selfUserId)).recordset[0], { users: 1, interactionTypes: 1, sessions: 1 });
  await runtime.request().input("userId", sql.VarChar(36), selfUserId)
    .query("EXEC sys.sp_set_session_context @key=N'user_id', @value=@userId");
  const result = await runtime.request().input("userId", sql.VarChar(36), selfUserId)
    .query("EXEC dbo.RequestAndDeleteAccount @user_id=@userId");
  assert.equal(result.recordset[0].status, "DELETED");
  assert.deepEqual((await countForUser(selfUserId)).recordset[0], { users: 0, interactionTypes: 0, sessions: 0 });
});

test("admin-delete purges InteractionTypes and the target user record", async () => {
  assert.deepEqual((await countForUser(adminTargetId)).recordset[0], { users: 1, interactionTypes: 1, sessions: 1 });
  const result = await auth.request()
    .input("adminId", sql.VarChar(36), adminId)
    .input("targetId", sql.VarChar(36), adminTargetId)
    .query("EXEC dbo.AdminDeleteAccount @admin_user_id=@adminId, @target_user_id=@targetId");
  assert.equal(result.recordset[0].status, "DELETED");
  assert.deepEqual((await countForUser(adminTargetId)).recordset[0], { users: 0, interactionTypes: 0, sessions: 0 });
  assert.deepEqual((await countForUser(adminId)).recordset[0], { users: 1, interactionTypes: 0, sessions: 0 });
});
