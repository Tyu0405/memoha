import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";
import { migrate } from "../../scripts/migrate.ts";

const database = `memoha_delete_test_${randomUUID().replaceAll("-", "")}`;
const adminUrl = new URL(process.env.TEST_DATABASE_URL!);
assert.ok(["localhost", "127.0.0.1"].includes(adminUrl.hostname));
const databaseUrl = new URL(adminUrl.href);
databaseUrl.pathname = `/${database}`;
const authUrl = new URL(process.env.AUTH_DATABASE_URL!);
authUrl.pathname = `/${database}`;
const runtimeUrl = new URL(process.env.CRM_DATABASE_URL!);
runtimeUrl.pathname = `/${database}`;
const userA = randomUUID();
const userB = randomUUID();
const relativeA = randomUUID();
const relativeB = randomUUID();
const eventA = randomUUID();
const eventB = randomUUID();
let admin: sql.ConnectionPool;
let db: sql.ConnectionPool;
let auth: sql.ConnectionPool;
let runtime: sql.ConnectionPool;

before(async () => {
  admin = await new sql.ConnectionPool(databaseConfig(adminUrl.href)).connect();
  await admin.request().query(`CREATE DATABASE [${database}]`);
  await migrate(databaseUrl.href);
  db = await new sql.ConnectionPool({ ...databaseConfig(databaseUrl.href), pool: { min: 0, max: 1 } }).connect();
  await db.request().query(`
    CREATE USER app_auth FOR LOGIN app_auth; ALTER ROLE memoha_auth ADD MEMBER app_auth;
    CREATE USER app_runtime FOR LOGIN app_runtime; ALTER ROLE memoha_runtime ADD MEMBER app_runtime;
    INSERT dbo.[user] (id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
    VALUES ('${userA}',N'A','delete-a@example.test',1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER'),
           ('${userB}',N'B','delete-b@example.test',1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER');
    INSERT dbo.account(id,accountId,providerId,userId,password,createdAt,updatedAt)
    VALUES (NEWID(),'${userA}','credential','${userA}','HASH',SYSUTCDATETIME(),SYSUTCDATETIME()),
           (NEWID(),'${userB}','credential','${userB}','HASH',SYSUTCDATETIME(),SYSUTCDATETIME());
    INSERT dbo.[session](id,expiresAt,token,updatedAt,userId)
    VALUES (NEWID(),DATEADD(day,1,SYSUTCDATETIME()),'SESSION-A',SYSUTCDATETIME(),'${userA}'),
           (NEWID(),DATEADD(day,1,SYSUTCDATETIME()),'SESSION-B',SYSUTCDATETIME(),'${userB}');
    INSERT dbo.verification(id,identifier,value,expiresAt,updatedAt)
    VALUES (NEWID(),'email-verification:a','${userA}',DATEADD(day,1,SYSUTCDATETIME()),SYSUTCDATETIME()),
           (NEWID(),'email-verification:b','${userB}',DATEADD(day,1,SYSUTCDATETIME()),SYSUTCDATETIME());
  `);
  await db.request().batch(`
    EXEC sys.sp_set_session_context @key=N'user_id', @value='${userA}';
    INSERT dbo.Relatives(user_id,relative_id,full_name,relationship_group) VALUES ('${userA}','${relativeA}',N'Lan',N'Bạn bè');
    INSERT dbo.RelativeTags(user_id,relative_id,tag_type,tag_text,normalized_tag)
    VALUES ('${userA}','${relativeA}','LIKE',N'Trà',N'trà');
    INSERT dbo.SchedulesEvents(user_id,event_id,title,event_type,recurrence_type,event_date_solar)
    VALUES ('${userA}','${eventA}',N'Sinh nhật nhóm',N'OTHER','ONE_TIME','2027-01-01');
    INSERT dbo.EventParticipants(user_id,event_id,relative_id) VALUES ('${userA}','${eventA}','${relativeA}');
    INSERT dbo.EventCompletions(user_id,event_id,occurrence_date) VALUES ('${userA}','${eventA}','2027-01-01');
    INSERT dbo.InteractionNotes(user_id,relative_id,event_id,interaction_type,occurred_at_utc,note)
    VALUES ('${userA}','${relativeA}','${eventA}',N'Cà phê',SYSUTCDATETIME(),N'Ghi chú');
    INSERT dbo.UserGifts(user_id,relative_id,gift_name_snapshot)
    VALUES ('${userA}','${relativeA}',N'Tặng sách');
    INSERT dbo.ReminderDeliveries(user_id,event_id,occurrence_date,offset_days,status,due_at_utc)
    VALUES ('${userA}','${eventA}','2027-01-01',7,'PENDING',SYSUTCDATETIME());
    EXEC sys.sp_set_session_context @key=N'user_id', @value='${userB}';
    INSERT dbo.Relatives(user_id,relative_id,full_name,relationship_group) VALUES ('${userB}','${relativeB}',N'Nam',N'Bạn bè');
    INSERT dbo.SchedulesEvents(user_id,event_id,title,event_type,recurrence_type,event_date_solar)
    VALUES ('${userB}','${eventB}',N'Sinh nhật Nam',N'OTHER','ONE_TIME','2027-02-01');
    INSERT dbo.EventParticipants(user_id,event_id,relative_id) VALUES ('${userB}','${eventB}','${relativeB}');
    INSERT dbo.InteractionNotes(user_id,relative_id,event_id,interaction_type,occurred_at_utc,note)
    VALUES ('${userB}','${relativeB}','${eventB}',N'Cà phê',SYSUTCDATETIME(),N'Ghi chú');
    INSERT dbo.UserGifts(user_id,relative_id,gift_name_snapshot) VALUES ('${userB}','${relativeB}',N'Sách');
    INSERT dbo.ReminderDeliveries(user_id,event_id,occurrence_date,offset_days,status,due_at_utc)
    VALUES ('${userB}','${eventB}','2027-02-01',7,'PENDING',SYSUTCDATETIME());
    EXEC sys.sp_set_session_context @key=N'user_id', @value=NULL;
  `);
  auth = await new sql.ConnectionPool(databaseConfig(authUrl.href)).connect();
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

async function executeAs(userId: string, statement: string) {
  await runtime.request().input("userId", userId).query("EXEC sys.sp_set_session_context @key=N'user_id', @value=@userId");
  try { return await runtime.request().query(statement); }
  finally { await runtime.request().query("EXEC sys.sp_set_session_context @key=N'user_id', @value=NULL"); }
}

async function selectAs(userId: string, statement: string) {
  await db.request().input("userId", userId).query("EXEC sys.sp_set_session_context @key=N'user_id', @value=@userId");
  try { return await db.request().query(statement); }
  finally { await db.request().query("EXEC sys.sp_set_session_context @key=N'user_id', @value=NULL"); }
}

test("deleting a relative removes private children but preserves shared event and completion", async () => {
  await executeAs(userA, `EXEC dbo.DeleteRelative @user_id='${userA}',@relative_id='${relativeA}'`);
  const rows = await selectAs(userA, `
    SELECT (SELECT COUNT(*) FROM dbo.Relatives WHERE relative_id='${relativeA}') relatives,
      (SELECT COUNT(*) FROM dbo.RelativeTags WHERE relative_id='${relativeA}') tags,
      (SELECT COUNT(*) FROM dbo.InteractionNotes WHERE relative_id='${relativeA}') notes,
      (SELECT COUNT(*) FROM dbo.UserGifts WHERE relative_id='${relativeA}') gifts,
      (SELECT COUNT(*) FROM dbo.EventParticipants WHERE relative_id='${relativeA}') participants,
      (SELECT COUNT(*) FROM dbo.SchedulesEvents WHERE event_id='${eventA}') events,
      (SELECT COUNT(*) FROM dbo.EventCompletions WHERE event_id='${eventA}') completions`);
  assert.deepEqual(rows.recordset[0], { relatives: 0, tags: 0, notes: 0, gifts: 0, participants: 0, events: 1, completions: 1 });
  await executeAs(userA, `EXEC dbo.DeleteRelative @user_id='${userA}',@relative_id='${relativeA}'`);
  await assert.rejects(executeAs(userA, `EXEC dbo.DeleteRelative @user_id='${userB}',@relative_id='${relativeB}'`), /owner|context/i);
  assert.equal((await selectAs(userB, `SELECT COUNT(*) n FROM dbo.Relatives WHERE relative_id='${relativeB}'`)).recordset[0].n, 1);
});

test("account deletion stays pending after purge failure and authenticated retry completes", async () => {
  await assert.rejects(runtime.request().query(`DELETE dbo.[user] WHERE id='${userB}'`), /permission|denied/i);
  await assert.rejects(runtime.request().query(`DELETE dbo.account WHERE userId='${userB}'`), /permission|denied/i);
  await assert.rejects(executeAs(userA, `EXEC dbo.RequestAndDeleteAccount @user_id='${userB}'`), /owner|context/i);
  assert.equal((await auth.request().query(`SELECT account_status FROM dbo.[user] WHERE id='${userB}'`)).recordset[0].account_status, "ACTIVE");
  await db.request().batch(`CREATE TRIGGER dbo.fail_account_purge ON dbo.InteractionNotes AFTER DELETE AS THROW 51000, 'PURGE_TEST_FAILURE', 1`);
  const first = await executeAs(userB, `EXEC dbo.RequestAndDeleteAccount @user_id='${userB}'`);
  assert.equal(first.recordset[0].status, "PENDING");
  assert.equal((await auth.request().query(`SELECT account_status FROM dbo.[user] WHERE id='${userB}'`)).recordset[0].account_status, "DELETION_PENDING");
  assert.equal((await selectAs(userB, `SELECT COUNT(*) n FROM dbo.InteractionNotes WHERE user_id='${userB}'`)).recordset[0].n, 1);
  await db.request().query("DROP TRIGGER dbo.fail_account_purge");
  const retry = await executeAs(userB, `EXEC dbo.RequestAndDeleteAccount @user_id='${userB}'`);
  assert.equal(retry.recordset[0].status, "DELETED");
  for (const table of ["[user]", "account", "session", "UserSettings", "ConsentRecords", "Relatives", "SchedulesEvents", "ReminderDeliveries"]) {
    const result = await db.request().query(`SELECT COUNT(*) n FROM dbo.${table} WHERE ${table === "[user]" ? `id='${userB}'` : ["account", "session"].includes(table) ? `userId='${userB}'` : `user_id='${userB}'`}`);
    assert.equal(result.recordset[0].n, 0, `${table} must be removed`);
  }
  const otherAccount = await db.request().query(`SELECT COUNT(*) n FROM dbo.[user] WHERE id='${userA}'`);
  assert.equal(otherAccount.recordset[0].n, 1);
  const repeat = await executeAs(userB, `EXEC dbo.RequestAndDeleteAccount @user_id='${userB}'`);
  assert.equal(repeat.recordset[0].status, "DELETED");
});
