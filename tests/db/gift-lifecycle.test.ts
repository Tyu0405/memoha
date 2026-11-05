import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";
import { migrate } from "../../scripts/migrate.ts";
import { withUserContext } from "../../src/server/db/tenant.ts";
import { createRelative } from "../../src/features/relationships/repository.ts";
import { createEvent } from "../../src/features/events/repository.ts";
import { seedEventTypesForTest } from "./seed-event-types.ts";
import { createGiftItem, findDuplicateGifts, listGiftItems, removeGiftItem, updateDelivery } from "../../src/features/gifts/canonical.ts";
import { actOnGiftFollowup, listDueGiftFollowups } from "../../src/features/gifts/followups.ts";

test("NHA-14 canonical gift lifecycle keeps recipients independent, archived history and 48h prompt", async () => {
  const adminUrl = new URL(process.env.TEST_DATABASE_URL!);
  assert.ok(["localhost", "127.0.0.1"].includes(adminUrl.hostname));
  const name = `memoha_gift_lifecycle_${randomUUID().replaceAll("-", "")}`;
  const dbUrl = new URL(adminUrl.href); dbUrl.pathname = `/${name}`;
  const admin = await new sql.ConnectionPool(databaseConfig(adminUrl.href)).connect();
  let db: sql.ConnectionPool | undefined;
  try {
    await admin.request().query(`CREATE DATABASE [${name}]`);
    await migrate(dbUrl.href);
    db = await new sql.ConnectionPool(databaseConfig(dbUrl.href)).connect();
    await db.request().query("CREATE USER app_runtime FOR LOGIN app_runtime; ALTER ROLE memoha_runtime ADD MEMBER app_runtime");
    const crmUrl = new URL(process.env.CRM_DATABASE_URL!); crmUrl.pathname = `/${name}`;
    const original = process.env.CRM_DATABASE_URL;
    process.env.CRM_DATABASE_URL = crmUrl.href;
    try {
      const owner = randomUUID(), other = randomUUID();
      await db.request().input("a", owner).input("b", other).query(`INSERT dbo.[user](id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
        VALUES(@a,N'A','gift-owner@example.test',1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER'),
              (@b,N'B','gift-other@example.test',1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER')`);
      await seedEventTypesForTest(owner);
      const recipients = await withUserContext(owner, async tx => [
        (await createRelative(tx, owner, { fullName: "Mẹ", relationshipGroup: "Gia đình" })).relativeId,
        (await createRelative(tx, owner, { fullName: "Bố", relationshipGroup: "Gia đình" })).relativeId,
      ]);
      const event = await withUserContext(owner, tx => createEvent(tx, owner, { title: "Dịp đã qua", eventType: "ANNIVERSARY", date: { recurrenceType: "ONE_TIME", solarDate: "2025-01-01" }, participantRelativeIds: recipients }));
      const gift = await withUserContext(owner, tx => createGiftItem(tx, owner, { giftName: "Hộp trà xanh", relativeIds: recipients, eventIds: [event.eventId] }));
      assert.equal(gift.deliveries.length, 2);
      assert.equal(gift.deliveries[0].events.length, 1);
      await withUserContext(owner, tx => updateDelivery(tx, owner, gift.deliveries[0].deliveryId, { status: "GIFTED", givenAt: "2025-01-01", reaction: "LOVED" }));
      const current = await withUserContext(owner, tx => listGiftItems(tx, owner));
      assert.equal(current[0].deliveries[0].status, "GIFTED");
      assert.equal(current[0].deliveries[1].status, "IDEA");
      const duplicate = await withUserContext(owner, tx => findDuplicateGifts(tx, owner, recipients[0], "Trà xanh"));
      assert.equal(duplicate.nameMatches.length, 1);
      const prompts = await withUserContext(owner, tx => listDueGiftFollowups(tx, owner));
      assert.equal(prompts.length, 1);
      await withUserContext(owner, tx => actOnGiftFollowup(tx, owner, prompts[0].deliveryId, prompts[0].eventId, prompts[0].occurrenceDate, { action: "SNOOZE" }));
      assert.equal((await withUserContext(owner, tx => listDueGiftFollowups(tx, owner))).length, 0);
      assert.equal(await withUserContext(owner, tx => removeGiftItem(tx, owner, gift.giftId)), "ARCHIVED");
      assert.equal((await withUserContext(owner, tx => listGiftItems(tx, owner))).length, 0);
      assert.equal((await withUserContext(owner, tx => listGiftItems(tx, owner, undefined, true))).length, 1);
      assert.equal((await withUserContext(other, tx => listGiftItems(tx, other, undefined, true))).length, 0);
    } finally { process.env.CRM_DATABASE_URL = original; }
  } finally {
    await db?.close();
    await admin.request().query(`ALTER DATABASE [${name}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${name}]`).catch(() => {});
    await admin.close();
  }
});
