import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";
import { migrate } from "../../scripts/migrate.ts";
import { withUserContext } from "../../src/server/db/tenant.ts";
import { createRelative } from "../../src/features/relationships/repository.ts";
import { createEvent, listEvents } from "../../src/features/events/repository.ts";
import { seedEventTypesForTest } from "../db/seed-event-types.ts";
import { createGiftItem, listGiftItems, updateDelivery } from "../../src/features/gifts/canonical.ts";
import { listDueGiftFollowups } from "../../src/features/gifts/followups.ts";

// QA NHA-15 probe: why does the developer followup assertion fail?
const adminUrl = new URL(process.env.TEST_DATABASE_URL!);
const name = `memoha_nha15_probe_${randomUUID().replaceAll("-", "")}`;
const dbUrl = new URL(adminUrl.href); dbUrl.pathname = `/${name}`;
const admin = await new sql.ConnectionPool(databaseConfig(adminUrl.href)).connect();
let db: sql.ConnectionPool | undefined;
try {
  await admin.request().query(`CREATE DATABASE [${name}]`);
  await migrate(dbUrl.href);
  db = await new sql.ConnectionPool(databaseConfig(dbUrl.href)).connect();
  await db.request().query("CREATE USER app_runtime FOR LOGIN app_runtime; ALTER ROLE memoha_runtime ADD MEMBER app_runtime");
  const crmUrl = new URL(process.env.CRM_DATABASE_URL!); crmUrl.pathname = `/${name}`;
  process.env.CRM_DATABASE_URL = crmUrl.href;
  const owner = randomUUID();
  await db.request().input("a", owner).query(`INSERT dbo.[user](id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
    VALUES(@a,N'A','nha15-probe@example.test',1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER')`);
  await seedEventTypesForTest(owner);
  const rels = await withUserContext(owner, async tx => [
    (await createRelative(tx, owner, { fullName: "Mẹ", relationshipGroup: "Gia đình" })).relativeId,
    (await createRelative(tx, owner, { fullName: "Bố", relationshipGroup: "Gia đình" })).relativeId,
  ]);
  const event = await withUserContext(owner, tx => createEvent(tx, owner, { title: "Dịp đã qua", eventType: "ANNIVERSARY", date: { recurrenceType: "ONE_TIME", solarDate: "2025-01-01" }, participantRelativeIds: rels }));
  const events = await withUserContext(owner, tx => listEvents(tx, owner));
  console.log("events", events.map(e => ({ id: e.eventId, date: e.date })));
  const gift = await withUserContext(owner, tx => createGiftItem(tx, owner, { giftName: "Hộp trà xanh", relativeIds: rels, eventIds: [event.eventId] }));
  console.log("deliveries", gift.deliveries.map((d: any) => ({ id: d.deliveryId, status: d.status, events: d.events })));
  const links = (await db.request().query("SELECT delivery_id,event_id FROM dbo.GiftDeliveryEvents")).recordset;
  console.log("links rows", links.length);
  await withUserContext(owner, tx => updateDelivery(tx, owner, gift.deliveries[0].deliveryId, { status: "GIFTED", givenAt: "2025-01-01", reaction: "LOVED" }));
  const statuses = (await db.request().query("SELECT delivery_id,status FROM dbo.GiftDeliveries")).recordset;
  console.log("statuses after gift", statuses);
  const promptsBefore = await withUserContext(owner, tx => listDueGiftFollowups(tx, owner));
  console.log("promptsAfter", promptsBefore.length);
  console.log("followups table", (await db.request().query("SELECT COUNT(1) n FROM dbo.GiftFollowups")).recordset[0].n);
  console.log("relatives", (await db.request().query("SELECT COUNT(1) n FROM dbo.Relatives")).recordset[0].n);
} finally {
  await db?.close();
  await admin.request().query(`ALTER DATABASE [${name}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${name}]`).catch(() => {});
  await admin.close();
}
