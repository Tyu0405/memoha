import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";
import { migrate } from "../../scripts/migrate.ts";
import { withUserContext } from "../../src/server/db/tenant.ts";
import { seedEventTypesForTest } from "./seed-event-types.ts";
import { createRelative } from "../../src/features/relationships/repository.ts";
import { addTag } from "../../src/features/relationships/tags.ts";
import { recordInteraction } from "../../src/features/interactions/repository.ts";
import { createEvent } from "../../src/features/events/repository.ts";
import { saveGift } from "../../src/features/gifts/repository.ts";
import { exportAccount, exportCsv, exportProfile } from "../../src/features/account/export.ts";
import { setServiceReminders } from "../../src/features/reminders/planner.ts";

const database = `memoha_export_test_${randomUUID().replaceAll("-", "")}`;
const testUrl = new URL(process.env.TEST_DATABASE_URL!);
assert.ok(["localhost", "127.0.0.1"].includes(testUrl.hostname));
let admin: sql.ConnectionPool;
let db: sql.ConnectionPool;
let auth: sql.ConnectionPool;
let userA = randomUUID();
let userB = randomUUID();
let relativeA = "";
let relativeB = "";
const emailA = "export-a@example.test";
const emailB = "export-b@example.test";
const originalAuth = process.env.AUTH_DATABASE_URL;
const originalCrm = process.env.CRM_DATABASE_URL;

before(async () => {
  admin = await new sql.ConnectionPool(databaseConfig(testUrl.href)).connect();
  await admin.request().query(`CREATE DATABASE [${database}]`);
  testUrl.pathname = `/${database}`;
  await migrate(testUrl.href);
  db = await new sql.ConnectionPool(databaseConfig(testUrl.href)).connect();
  await db.request().query(`
    CREATE USER app_auth FOR LOGIN app_auth; ALTER ROLE memoha_auth ADD MEMBER app_auth;
    CREATE USER app_runtime FOR LOGIN app_runtime; ALTER ROLE memoha_runtime ADD MEMBER app_runtime;
    INSERT dbo.[user] (id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
    VALUES ('${userA}',N'Người dùng Việt', '${emailA}',1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER'),
           ('${userB}',N'Người khác', '${emailB}',1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER');
    INSERT dbo.account(id,accountId,providerId,userId,password,accessToken,createdAt,updatedAt)
    VALUES (NEWID(),'${userA}','credential','${userA}','PASSWORD_SECRET','TOKEN_SECRET',SYSUTCDATETIME(),SYSUTCDATETIME());
  `);
  const authUrl = new URL(process.env.AUTH_DATABASE_URL!); authUrl.pathname = `/${database}`; process.env.AUTH_DATABASE_URL = authUrl.href;
  const crmUrl = new URL(process.env.CRM_DATABASE_URL!); crmUrl.pathname = `/${database}`; process.env.CRM_DATABASE_URL = crmUrl.href;
  await seedEventTypesForTest(userA);
  await seedEventTypesForTest(userB);
  auth = await new sql.ConnectionPool(databaseConfig(authUrl.href)).connect();
  await withUserContext(userA, tx => tx.request().input("userId", userA).query("INSERT dbo.UserSettings(user_id,affiliate_personalization_enabled) VALUES(@userId,1)"));
  await withUserContext(userB, tx => tx.request().input("userId", userB).query("INSERT dbo.UserSettings(user_id,affiliate_personalization_enabled) VALUES(@userId,1)"));
  relativeA = (await withUserContext(userA, tx => createRelative(tx, userA, { fullName: "Bạn, Lan", nickname: "Bé \"Lúa\"", relationshipGroup: "Bạn thân", privateNote: "=HYPERLINK(\"https://bad.example\")" }))).relativeId;
  relativeB = (await withUserContext(userB, tx => createRelative(tx, userB, { fullName: "Dữ liệu người khác", relationshipGroup: "Bạn bè" }))).relativeId;
  await withUserContext(userA, async tx => {
    await addTag(tx, userA, relativeA, "TABOO", "Dị ứng hạt");
    await recordInteraction(tx, userA, { relativeId: relativeA, type: "Cà phê", occurredAtUtc: new Date().toISOString(), note: "Dòng 1, \"ấm áp\"\nDòng 2" });
    await createEvent(tx, userA, { title: "Sinh nhật Lan", eventType: "BIRTHDAY", date: { recurrenceType: "ONE_TIME", solarDate: "2027-03-04" }, participantRelativeIds: [relativeA] });
    await setServiceReminders(tx, userA, true);
    await saveGift(tx, userA, { relativeId: relativeA, giftName: "Khăn len" });
    await tx.request().input("userId", userA).query("INSERT dbo.ConsentRecords(user_id,purpose,policy_version,status) VALUES(@userId,'AFFILIATE_EMAIL','privacy-test','GRANTED')");
  });
});

after(async () => {
  await auth?.close(); await db?.close();
  if (originalAuth === undefined) delete process.env.AUTH_DATABASE_URL; else process.env.AUTH_DATABASE_URL = originalAuth;
  if (originalCrm === undefined) delete process.env.CRM_DATABASE_URL; else process.env.CRM_DATABASE_URL = originalCrm;
  if (admin) {
    await admin.request().query(`ALTER DATABASE [${database}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${database}]`);
    await admin.close();
  }
});

async function collect(source: AsyncIterable<Uint8Array>) {
  let text = "";
  for await (const chunk of source) text += new TextDecoder().decode(chunk);
  return text;
}

test("JSON export contains only the actor's public profile and CRM records, excluding auth secrets", async () => {
  const profile = await exportProfile(auth, userA);
  assert.equal(profile?.email, emailA);
  assert.equal(profile?.name, "Người dùng Việt");
  await withUserContext(userA, async tx => {
    const payload = JSON.parse(await collect(exportAccount(tx, userA, profile!)));
    assert.equal(payload.profile.name, "Người dùng Việt");
    assert.equal(payload.relatives.length, 1);
    assert.equal(payload.relatives[0].nickname, "Bé \"Lúa\"");
    assert.equal(payload.relativeTags[0].tag_text, "Dị ứng hạt");
    assert.equal(payload.interactions[0].note, "Dòng 1, \"ấm áp\"\nDòng 2");
    assert.equal(payload.events[0].title, "Sinh nhật Lan");
    assert.equal(payload.eventTypes.length, 5);
    assert.ok(payload.eventTypes.some((type: { seed_code: string }) => type.seed_code === "BIRTHDAY"));
    const otherTypes = JSON.parse(await collect(exportAccount(tx, userB, profile!))).eventTypes;
    assert.equal(otherTypes.length, 0, "RLS must not export another tenant's type rows");
    assert.equal(payload.eventParticipants.length, 1);
    assert.equal(payload.reminders.length, 3);
    assert.equal(payload.gifts[0].gift_name_snapshot, "Khăn len");
    assert.equal(payload.consents[0].policy_version, "privacy-test");
    assert.equal(JSON.stringify(payload).includes(emailB), false);
    assert.equal(JSON.stringify(payload).includes("Dữ liệu người khác"), false);
    assert.equal(JSON.stringify(payload).includes(relativeB), false);
    assert.equal(JSON.stringify(payload).includes("PASSWORD_SECRET"), false);
    assert.equal(JSON.stringify(payload).includes("TOKEN_SECRET"), false);
  });
});

test("CSV escapes delimiters, quotes and newlines and neutralizes spreadsheet formulas", async () => {
  await withUserContext(userA, async tx => {
    for (const fullName of ["+SUM(1)", "-1+1", "@SUM(1)"]) {
      await createRelative(tx, userA, { fullName, relationshipGroup: "Bạn bè" });
    }
    const csv = await collect(exportCsv(tx, userA, "relatives"));
    assert.match(csv, /"Bạn, Lan"/);
    assert.match(csv, /"Bé ""Lúa"""/);
    assert.match(csv, /'=HYPERLINK/);
    assert.match(csv, /'\+SUM/);
    assert.match(csv, /'-1\+1/);
    assert.match(csv, /'@SUM/);
    assert.doesNotMatch(csv, /TOKEN_SECRET|PASSWORD_SECRET|Người khác/);
  });
});

test("CSV export rejects tables outside the allowlist", async () => {
  await withUserContext(userA, async tx => {
    await assert.rejects(collect(exportCsv(tx, userA, "session" as never)), /bảng/i);
  });
});
