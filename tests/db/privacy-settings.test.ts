import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";
import { migrate } from "../../scripts/migrate.ts";
import { withUserContext } from "../../src/server/db/tenant.ts";
import { createRelative } from "../../src/features/relationships/repository.ts";
import { addTag } from "../../src/features/relationships/tags.ts";
import { recommendGifts } from "../../src/features/recommendations/match.ts";
import { getPrivacySettings, setPrivacyChoice } from "../../src/features/privacy/settings.ts";

const database = `memoha_privacy_test_${randomUUID().replaceAll("-", "")}`;
const testUrl = new URL(process.env.TEST_DATABASE_URL!);
assert.ok(["localhost", "127.0.0.1"].includes(testUrl.hostname));
let admin: sql.ConnectionPool;
let db: sql.ConnectionPool;
const userA = randomUUID();
const userB = randomUUID();
let relativeA: string;
const catalogItemId = randomUUID();
const originalCrmUrl = process.env.CRM_DATABASE_URL;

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
    VALUES ('${userA}',N'A','privacy-a@example.test',1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER'),
           ('${userB}',N'B','privacy-b@example.test',1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER');
    INSERT dbo.CatalogGifts(catalog_item_id,title,platform,affiliate_url)
    VALUES ('${catalogItemId}',N'Bộ cắm trại',N'SHOPEE',N'https://shop.example/1');
    INSERT dbo.CatalogGiftTags(catalog_item_id,tag_type,tag_text,normalized_tag)
    VALUES ('${catalogItemId}','LIKE',N'Cắm trại',N'cắm trại');
  `);
  const crmUrl = new URL(process.env.CRM_DATABASE_URL!); crmUrl.pathname = `/${database}`; process.env.CRM_DATABASE_URL = crmUrl.href;
  relativeA = (await withUserContext(userA, tx => createRelative(tx, userA, { fullName: "Lan", relationshipGroup: "Bạn bè" }))).relativeId;
  await withUserContext(userA, tx => addTag(tx, userA, relativeA, "LIKE", "Cắm trại"));
});

after(async () => {
  if (originalCrmUrl === undefined) delete process.env.CRM_DATABASE_URL; else process.env.CRM_DATABASE_URL = originalCrmUrl;
  await db?.close();
  if (admin) {
    await admin.request().query(`ALTER DATABASE [${database}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${database}]`);
    await admin.close();
  }
});

test("privacy defaults are off and consent choices update independently with a history", async () => {
  await withUserContext(userA, async tx => {
    assert.deepEqual(await getPrivacySettings(tx, userA), {
      affiliatePersonalizationEnabled: false, affiliateEmailEnabled: false, serviceRemindersEnabled: false,
    });
    await setPrivacyChoice(tx, userA, "affiliate_personalization", true, "privacy-v1");
    await setPrivacyChoice(tx, userA, "affiliate_email", true, "privacy-v2");
    await setPrivacyChoice(tx, userA, "service_reminders", true, "privacy-v3");
    assert.deepEqual(await getPrivacySettings(tx, userA), {
      affiliatePersonalizationEnabled: true, affiliateEmailEnabled: true, serviceRemindersEnabled: true,
    });
    await setPrivacyChoice(tx, userA, "affiliate_personalization", false, "privacy-v4");
    assert.deepEqual(await getPrivacySettings(tx, userA), {
      affiliatePersonalizationEnabled: false, affiliateEmailEnabled: true, serviceRemindersEnabled: true,
    });
    const history = await tx.request().input("userId", userA).query("SELECT purpose,policy_version,status,evidence_minimal FROM dbo.ConsentRecords WHERE user_id=@userId ORDER BY captured_at,consent_id");
    assert.deepEqual(history.recordset.map(row => [row.purpose,row.policy_version,row.status]), [
      ["AFFILIATE_PERSONALIZATION","privacy-v1","GRANTED"], ["AFFILIATE_EMAIL","privacy-v2","GRANTED"],
      ["SERVICE_REMINDERS","privacy-v3","GRANTED"], ["AFFILIATE_PERSONALIZATION","privacy-v4","WITHDRAWN"],
    ]);
    assert.ok(history.recordset.every(row => row.evidence_minimal === null));
    const suggestions = await recommendGifts(tx, userA, relativeA, 10);
    assert.ok(suggestions.every(item => item.reason !== "Hợp với sở thích bạn đã lưu"));
  });
});

test("a user cannot change another account's privacy choice", async () => {
  await withUserContext(userA, async tx => {
    await assert.rejects(setPrivacyChoice(tx, userB, "affiliate_email", true, "privacy-v1"));
  });
});
