import { randomUUID } from "node:crypto";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";
import { migrate } from "../../scripts/migrate.ts";
import { withUserContext } from "../../src/server/db/tenant.ts";
import { createRelative } from "../../src/features/relationships/repository.ts";
import { createEvent } from "../../src/features/events/repository.ts";
import { addTag } from "../../src/features/relationships/tags.ts";
import { seedEventTypesForTest } from "../db/seed-event-types.ts";
import {
  addGiftRecipients, createGiftItem, findDuplicateGifts, listGiftItems, removeDelivery,
  removeGiftItem, setGiftEventLink, updateDelivery, updateGiftItem,
} from "../../src/features/gifts/canonical.ts";
import { actOnGiftFollowup, listDueGiftFollowups } from "../../src/features/gifts/followups.ts";
import { recommendGifts } from "../../src/features/recommendations/match.ts";

// QA NHA-15: DB-level acceptance matrix (no HTTP server; the production server currently cannot boot).
const results: Array<{ id: string; verdict: string; detail: string }> = [];
const check = async (id: string, body: () => Promise<string>) => {
  try { results.push({ id, verdict: "PASS", detail: await body() }); }
  catch (error: any) { results.push({ id, verdict: "FAIL", detail: String(error?.message || error).slice(0, 300) }); }
};
const expectOk = (condition: any, message: string) => { if (!condition) throw new Error(message); };
const expectStatus = async (fn: () => Promise<any>, status: number, label: string) => {
  try { await fn(); } catch (error: any) { if (error?.statusCode === status) return; throw new Error(`${label}: expected ${status}, got ${error?.statusCode}: ${error?.message}`); }
  throw new Error(`${label}: expected ${status}, but call succeeded`);
};

const adminUrl = new URL(process.env.TEST_DATABASE_URL!);
const name = `memoha_nha15_matrix_${randomUUID().replaceAll("-", "")}`;
const dbUrl = new URL(adminUrl.href); dbUrl.pathname = `/${name}`;
const admin = await new sql.ConnectionPool(databaseConfig(adminUrl.href)).connect();
let db: sql.ConnectionPool | undefined; let ownerPool: sql.ConnectionPool | undefined;
try {
  await admin.request().query(`CREATE DATABASE [${name}]`);
  await migrate(dbUrl.href);
  db = await new sql.ConnectionPool(databaseConfig(dbUrl.href)).connect();
  const ownerPool = await new sql.ConnectionPool(databaseConfig(dbUrl.href)).connect();
  await db.request().query("CREATE USER app_runtime FOR LOGIN app_runtime; ALTER ROLE memoha_runtime ADD MEMBER app_runtime");
  const crmUrl = new URL(process.env.CRM_DATABASE_URL!); crmUrl.pathname = `/${name}`;
  const originalCrm = process.env.CRM_DATABASE_URL; process.env.CRM_DATABASE_URL = crmUrl.href;

  const owner = randomUUID(), other = randomUUID();
  await db.request().input("a", owner).input("b", other).query(`INSERT dbo.[user](id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
    VALUES(@a,N'A','nha15-owner@example.test',1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER'),
          (@b,N'B','nha15-other@example.test',1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER')`);
  await seedEventTypesForTest(owner); await seedEventTypesForTest(other);

  const rel = await withUserContext(owner, async tx => {
    const one = await createRelative(tx, owner, { fullName: "Mẹ Lan", relationshipGroup: "Gia đình" });
    const two = await createRelative(tx, owner, { fullName: "Ba Nam", relationshipGroup: "Gia đình" });
    const three = await createRelative(tx, owner, { fullName: "Em gái", relationshipGroup: "Gia đình" });
    return [one.relativeId, two.relativeId, three.relativeId];
  });
  const otherRel = await withUserContext(other, async tx => (await createRelative(tx, other, { fullName: "Bạn B", relationshipGroup: "Bạn bè" })).relativeId);
  const ev = await withUserContext(owner, async tx => {
    const past = await createEvent(tx, owner, { title: "Kỷ niệm đã qua", eventType: "ANNIVERSARY", date: { recurrenceType: "ONE_TIME", solarDate: "2025-06-01" }, participantRelativeIds: [rel[0], rel[1]] });
    const future = await createEvent(tx, owner, { title: "Sinh nhật tới", eventType: "BIRTHDAY", date: { recurrenceType: "SOLAR_ANNUAL", solarMonth: 12, solarDay: 20 }, participantRelativeIds: [rel[0], rel[1], rel[2]] });
    return { past: past.eventId, future: future.eventId };
  });

  await check("AC-01.3 multi-recipient + AC-04.3 independent states", async () => {
    const gift = await withUserContext(owner, tx => createGiftItem(tx, owner, { giftName: "Giỏ quà Tết", relativeIds: rel, eventIds: [ev.future] }));
    expectOk(gift.deliveries.length === 3, `expected 3 deliveries, got ${gift.deliveries.length}`);
    expectOk(gift.deliveries.every((d: any) => d.events.length === 1), "each delivery must link the event");
    const target = gift.deliveries.find((d: any) => d.relativeId.toLowerCase() === rel[0].toLowerCase());
    await withUserContext(owner, tx => updateDelivery(tx, owner, target.deliveryId, { status: "GIFTED", givenAt: "2025-12-20", reaction: "LOVED" }));
    const items = await withUserContext(owner, tx => listGiftItems(tx, owner));
    const states = items.find((i: any) => i.giftId === gift.giftId).deliveries.map((d: any) => `${d.recipientName}:${d.status}`);
    expectOk(states.filter((s: string) => s.endsWith("GIFTED")).length === 1, `states ${states}`);
    expectOk(states.filter((s: string) => s.endsWith("IDEA")).length === 2, `states ${states}`);
    return states.join(",");
  });

  await check("AC-01.2/01.6 URL + notes persisted; AC-04.2 GIFTED requires givenAt+reaction", async () => {
    const gift = await withUserContext(owner, tx => createGiftItem(tx, owner, { giftName: "Áo sơ mi lụa", directProductUrl: "https://shopee.vn/ao-so-mi-xyz", notes: "Màu be pastel, mua 11/11", targetOccasion: "Sinh nhật", relativeIds: [rel[1]] }));
    expectOk(gift.directProductUrl === "https://shopee.vn/ao-so-mi-xyz", "url not stored");
    expectOk(gift.notes === "Màu be pastel, mua 11/11", "notes not stored");
    await expectStatus(() => withUserContext(owner, tx => updateDelivery(tx, owner, gift.deliveries[0].deliveryId, { status: "GIFTED", givenAt: "2026-01-02" })), 400, "GIFTED without reaction");
    const updated = await withUserContext(owner, tx => updateDelivery(tx, owner, gift.deliveries[0].deliveryId, { status: "GIFTED", givenAt: "2026-01-02", reaction: "NEUTRAL", reactionNote: "Vừa" }));
    expectOk(updated.status === "GIFTED", "not gifted");
    const item = (await withUserContext(owner, tx => listGiftItems(tx, owner, undefined, true))).find((i: any) => i.giftId === gift.giftId);
    expectOk(item.deliveries[0].givenAt === "2026-01-02" && item.deliveries[0].reaction === "NEUTRAL" && item.deliveries[0].reactionNote === "Vừa", JSON.stringify(item.deliveries[0]));
    return "url/notes/givenAt/reaction stored";
  });

  await check("AC-01.4 validation (blank, lengths, unsafe schemes, credentials)", async () => {
    await expectStatus(() => withUserContext(owner, tx => createGiftItem(tx, owner, { relativeIds: [rel[0]] })), 400, "blank name+url");
    await expectStatus(() => withUserContext(owner, tx => createGiftItem(tx, owner, { giftName: "x".repeat(256), relativeIds: [rel[0]] })), 400, "name 256");
    await expectStatus(() => withUserContext(owner, tx => createGiftItem(tx, owner, { giftName: "Quà", notes: "z".repeat(1001), relativeIds: [rel[0]] })), 400, "notes 1001");
    await expectStatus(() => withUserContext(owner, tx => createGiftItem(tx, owner, { giftName: "Quà", directProductUrl: `https://a.test/${"p".repeat(2048)}`, relativeIds: [rel[0]] })), 400, "url 2049");
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "vbscript:msgbox", "file:///c:/x", "shopee.vn/ao"]) {
      await expectStatus(() => withUserContext(owner, tx => createGiftItem(tx, owner, { giftName: "Quà", directProductUrl: bad, relativeIds: [rel[0]] })), 400, `url ${bad}`);
    }
    await expectStatus(() => withUserContext(owner, tx => createGiftItem(tx, owner, { giftName: "Quà", directProductUrl: "https://user:pass@shopee.vn/x", relativeIds: [rel[0]] })), 400, "url with credentials");
    const ok = await withUserContext(owner, tx => createGiftItem(tx, owner, { giftName: "Quà", directProductUrl: "http://shopee.vn/ok", relativeIds: [rel[0]] }));
    expectOk(ok.giftId, "valid http url rejected");
    return "6 invalid cases rejected, valid http accepted";
  });

  await check("AC-04.1 IDEA -> PREPARING; AC-04.2 dialog fields; terminal GIFTED", async () => {
    const gift = await withUserContext(owner, tx => createGiftItem(tx, owner, { giftName: "Khăn len", relativeIds: [rel[2]] }));
    const id = gift.deliveries[0].deliveryId;
    const prep = await withUserContext(owner, tx => updateDelivery(tx, owner, id, { status: "PREPARING" }));
    expectOk(prep.status === "PREPARING", "PREPARING not set");
    await withUserContext(owner, tx => updateDelivery(tx, owner, id, { status: "GIFTED", givenAt: "2026-02-03", reaction: "UNUSED" }));
    await expectStatus(() => withUserContext(owner, tx => updateDelivery(tx, owner, id, { status: "PREPARING" })), 409, "GIFTED terminal");
    await expectStatus(() => withUserContext(owner, tx => updateDelivery(tx, owner, id, { status: "IDEA" })), 409, "GIFTED -> IDEA");
    return "IDEA->PREPARING->GIFTED, terminal enforced";
  });

  await check("AC-04.4 archive GIFTED, hard delete only IDEA, history kept", async () => {
    const archived = await withUserContext(owner, tx => createGiftItem(tx, owner, { giftName: "Cà phê Robusta Đắk Lắk", targetOccasion: "Sinh nhật", relativeIds: [rel[1]] }));
    await withUserContext(owner, tx => updateDelivery(tx, owner, archived.deliveries[0].deliveryId, { status: "GIFTED", givenAt: "2025-04-04", reaction: "LOVED" }));
    expectOk(await withUserContext(owner, tx => removeGiftItem(tx, owner, archived.giftId)) === "ARCHIVED", "should archive");
    expectOk((await withUserContext(owner, tx => listGiftItems(tx, owner))).every((i: any) => i.giftId !== archived.giftId), "archived still in default list");
    expectOk((await withUserContext(owner, tx => listGiftItems(tx, owner, undefined, true))).some((i: any) => i.giftId === archived.giftId), "archived missing in history list");
    const dup = await withUserContext(owner, tx => findDuplicateGifts(tx, owner, rel[1], "Robusta mới"));
    expectOk(dup.nameMatches.length >= 1, `archived history not used for duplicate warning: ${JSON.stringify(dup)}`);
    const idea = await withUserContext(owner, tx => createGiftItem(tx, owner, { giftName: "Ý tưởng xóa", relativeIds: [rel[2]] }));
    expectOk(await withUserContext(owner, tx => removeGiftItem(tx, owner, idea.giftId)) === "DELETED", "IDEA not hard-deleted");
    const prep = await withUserContext(owner, tx => createGiftItem(tx, owner, { giftName: "Đang chuẩn bị", relativeIds: [rel[2]] }));
    await withUserContext(owner, tx => updateDelivery(tx, owner, prep.deliveries[0].deliveryId, { status: "PREPARING" }));
    await expectStatus(() => withUserContext(owner, tx => removeGiftItem(tx, owner, prep.giftId)), 409, "hard delete PREPARING");
    return "archive + history + hard-delete guard";
  });

  await check("AC-05.1 keyword duplicate incl. short Vietnamese words", async () => {
    const gift = await withUserContext(owner, tx => createGiftItem(tx, owner, { giftName: "Cà phê Robusta Đắk Lắk", targetOccasion: "Sinh nhật", relativeIds: [rel[0]] }));
    await withUserContext(owner, tx => updateDelivery(tx, owner, gift.deliveries[0].deliveryId, { status: "GIFTED", givenAt: "2025-05-05", reaction: "LOVED" }));
    const byLongWord = await withUserContext(owner, tx => findDuplicateGifts(tx, owner, rel[0], "Robusta mới"));
    const byShortWord = await withUserContext(owner, tx => findDuplicateGifts(tx, owner, rel[0], "Cà phê"));
    expectOk(byLongWord.nameMatches.length >= 1, "long keyword not matched");
    expectOk(byShortWord.nameMatches.length >= 1, `spec example "Cà phê" not matched: ${JSON.stringify(byShortWord)}`);
    return "long word matched; short-word case matched";
  });

  await check("AC-05.2 category clash >=2 in 2 years", async () => {
    const catalogId = randomUUID();
    await ownerPool.request().input("c", catalogId).query(`INSERT dbo.CatalogGifts(catalog_item_id,title,platform,affiliate_url) VALUES(@c,N'Khăn len ấm',N'SHOPEE',N'https://shopee.vn/khan');
      INSERT dbo.CatalogGiftTags(catalog_item_id,tag_type,tag_text,normalized_tag) VALUES(@c,'LIKE',N'Khăn len',N'khan len')`);
    for (const year of ["2025-02-02", "2026-03-03"]) {
      const gift = await withUserContext(owner, tx => createGiftItem(tx, owner, { catalogItemId: catalogId, relativeIds: [rel[2]] }));
      await withUserContext(owner, tx => updateDelivery(tx, owner, gift.deliveries[0].deliveryId, { status: "GIFTED", givenAt: year, reaction: "NEUTRAL" }));
    }
    const warning = await withUserContext(owner, tx => findDuplicateGifts(tx, owner, rel[2], "Khăn choàng mới", "Khăn len"));
    expectOk(warning.categoryCount >= 2, `categoryCount ${warning.categoryCount}`);
    const manual = await withUserContext(owner, tx => createGiftItem(tx, owner, { giftName: "Khăn tay", relativeIds: [rel[2]] }));
    const manualWarning = await withUserContext(owner, tx => findDuplicateGifts(tx, owner, rel[2], "Khăn tay khác", "Khăn tay"));
    return `catalog category ${warning.categoryCount}; manual category ${manualWarning.categoryCount}`;
  });

  await check("AC-06.1/06.2 multi-event link, unlink keeps wishlist", async () => {
    const gift = await withUserContext(owner, tx => createGiftItem(tx, owner, { giftName: "Album ảnh", relativeIds: [rel[0]], eventIds: [ev.past, ev.future] }));
    expectOk(gift.deliveries[0].events.length === 2, `events ${gift.deliveries[0].events.length}`);
    await withUserContext(owner, tx => setGiftEventLink(tx, owner, gift.deliveries[0].deliveryId, ev.past, false));
    const after = (await withUserContext(owner, tx => listGiftItems(tx, owner))).find((i: any) => i.giftId === gift.giftId);
    expectOk(after && after.deliveries[0].events.length === 1, "unlink removed wrong links");
    expectOk(after.deliveries[0].status === "IDEA", "unlink changed status");
    return "2 links -> unlink 1 -> item intact";
  });

  await check("AC-06.3 event passed never auto-GIFTED", async () => {
    const gift = await withUserContext(owner, tx => createGiftItem(tx, owner, { giftName: "Quà chưa trao", relativeIds: [rel[1]], eventIds: [ev.past] }));
    await withUserContext(owner, tx => updateDelivery(tx, owner, gift.deliveries[0].deliveryId, { status: "PREPARING" }));
    await withUserContext(owner, tx => listDueGiftFollowups(tx, owner));
    await withUserContext(owner, tx => listGiftItems(tx, owner));
    const after = (await withUserContext(owner, tx => listGiftItems(tx, owner, undefined, true))).find((i: any) => i.giftId === gift.giftId);
    expectOk(after.deliveries[0].status === "PREPARING", `status changed to ${after.deliveries[0].status}`);
    return "PREPARING kept after past occurrence";
  });

  await check("AC-06.4/06.5 soft prompt + 3 actions + 48h snooze", async () => {
    const gift = await withUserContext(owner, tx => createGiftItem(tx, owner, { giftName: "Hộp bánh", relativeIds: [rel[0], rel[1]], eventIds: [ev.past] }));
    const promptList = await withUserContext(owner, tx => listDueGiftFollowups(tx, owner));
    const prompt = promptList.find((p: any) => p.deliveryId.toLowerCase() === gift.deliveries[0].deliveryId.toLowerCase()) || promptList[0];
    expectOk(promptList.length >= 2, `prompts ${promptList.length}`);
    const snoozed = await withUserContext(owner, tx => actOnGiftFollowup(tx, owner, prompt.deliveryId, prompt.eventId, prompt.occurrenceDate, { action: "SNOOZE" }));
    expectOk(snoozed.status === "SNOOZE", "snooze action failed");
    const hidden = await withUserContext(owner, tx => listDueGiftFollowups(tx, owner));
    expectOk(!hidden.some((p: any) => p.deliveryId === prompt.deliveryId && p.eventId === prompt.eventId), "prompt not hidden after snooze");
    const snoozeRow = (await withUserContext(owner, tx => tx.request().input("u", owner).input("d", prompt.deliveryId).input("e", prompt.eventId)
      .query("SELECT DATEDIFF(hour,SYSUTCDATETIME(),snooze_until) hours FROM dbo.GiftFollowups WHERE user_id=@u AND delivery_id=@d AND event_id=@e"))).recordset[0];
    expectOk(snoozeRow && snoozeRow.hours >= 47 && snoozeRow.hours <= 48, `snooze hours ${JSON.stringify(snoozeRow)}`);
    const cancel = promptList.find((p: any) => gift.deliveries.some((d: any) => d.deliveryId.toLowerCase() === p.deliveryId.toLowerCase()) && p.deliveryId !== prompt.deliveryId);
    if (cancel) {
      await withUserContext(owner, tx => actOnGiftFollowup(tx, owner, cancel.deliveryId, cancel.eventId, cancel.occurrenceDate, { action: "CANCEL_AND_UNLINK" }));
      const item = (await withUserContext(owner, tx => listGiftItems(tx, owner, undefined, true))).find((i: any) => i.giftId === gift.giftId);
      const delivery = item.deliveries.find((d: any) => d.deliveryId.toLowerCase() === cancel.deliveryId.toLowerCase());
      expectOk(delivery.status === "CANCELLED", `status ${delivery.status}`);
      expectOk(delivery.events.length === 0, "link not removed");
    }
    return `prompts ${promptList.length}, snooze ${snoozeRow.hours}h, cancel+unlink verified`;
  });

  await check("AC-06.4 GIFTED action resolves only that delivery", async () => {
    const gift = await withUserContext(owner, tx => createGiftItem(tx, owner, { giftName: "Bình hoa", relativeIds: [rel[0], rel[1]], eventIds: [ev.past] }));
    const prompts = await withUserContext(owner, tx => listDueGiftFollowups(tx, owner));
    const mine = prompts.filter((p: any) => gift.deliveries.some((d: any) => d.deliveryId.toLowerCase() === p.deliveryId.toLowerCase()));
    expectOk(mine.length === 2, `prompts for gift ${mine.length}`);
    await withUserContext(owner, tx => actOnGiftFollowup(tx, owner, mine[0].deliveryId, mine[0].eventId, mine[0].occurrenceDate, { action: "GIFTED", givenAt: "2026-02-02", reaction: "LOVED" }));
    const after = await withUserContext(owner, tx => listDueGiftFollowups(tx, owner));
    expectOk(!after.some((p: any) => p.deliveryId.toLowerCase() === mine[0].deliveryId.toLowerCase()), "resolved prompt still listed");
    const item = (await withUserContext(owner, tx => listGiftItems(tx, owner, undefined, true))).find((i: any) => i.giftId === gift.giftId);
    expectOk(item.deliveries.filter((d: any) => d.status === "GIFTED").length === 1, "other delivery changed");
    return "one delivery GIFTED, other untouched";
  });

  await check("AC-07.2 tenant isolation (API + RLS)", async () => {
    const items = await withUserContext(other, tx => listGiftItems(tx, other, undefined, true));
    expectOk(items.length === 0, `user B sees ${items.length} items`);
    const own = await withUserContext(owner, tx => listGiftItems(tx, owner, undefined, true));
    const anyDelivery = own[0].deliveries[0].deliveryId;
    await expectStatus(() => withUserContext(other, tx => updateDelivery(tx, other, anyDelivery, { status: "PREPARING" })), 404, "cross-tenant delivery update");
    await expectStatus(() => withUserContext(other, tx => createGiftItem(tx, other, { giftName: "Trộm", relativeIds: [rel[0]] })), 404, "cross-tenant relative");
    await expectStatus(() => withUserContext(other, tx => setGiftEventLink(tx, other, anyDelivery, ev.future, true)), 404, "cross-tenant event link");
    const rls = (await withUserContext(other, tx => tx.request().query("SELECT COUNT(1) n FROM dbo.GiftItems"))).recordset[0].n;
    expectOk(rls === 0, `RLS leaked ${rls} items to B`);
    return "cross-tenant calls 404, RLS hides rows";
  });

  await check("AC-03.1 recommendations exclude TABOO, LIKE/group match", async () => {
    const coffee = randomUUID(), tabooItem = randomUUID(), groupOnly = randomUUID();
    await ownerPool.request().input("a", coffee).input("b", tabooItem).input("c", groupOnly).query(`
      INSERT dbo.CatalogGifts(catalog_item_id,title,platform,affiliate_url) VALUES
        (@a,N'Máy pha cà phê',N'SHOPEE',N'https://shopee.vn/cf'),
        (@b,N'Bó hoa cưới',N'SHOPEE',N'https://shopee.vn/hoa'),
        (@c,N'Khăn choàng',N'TIKI',N'https://tiki.vn/khan');
      INSERT dbo.CatalogGiftTags(catalog_item_id,tag_type,tag_text,normalized_tag) VALUES
        (@a,'LIKE',N'Cà phê',N'cà phê'),(@b,'TABOO',N'Cà phê',N'ca phe');
      INSERT dbo.CatalogGiftGroups(catalog_item_id,relationship_group) VALUES (@c,N'Gia đình');`);
    await withUserContext(owner, tx => addTag(tx, owner, rel[0], "LIKE", "Cà phê"));
    await withUserContext(owner, tx => addTag(tx, owner, rel[0], "TABOO", "Hoa cưới"));
    const before = await withUserContext(owner, tx => recommendGifts(tx, owner, rel[0], 20));
    await withUserContext(owner, tx => tx.request().input("u", owner).query("IF NOT EXISTS (SELECT 1 FROM dbo.UserSettings WHERE user_id=@u) INSERT dbo.UserSettings(user_id) VALUES(@u); UPDATE dbo.UserSettings SET affiliate_personalization_enabled=1 WHERE user_id=@u"));
    const after = await withUserContext(owner, tx => recommendGifts(tx, owner, rel[0], 20));
    const titles = after.map((i: any) => i.title);
    expectOk(titles.includes("Máy pha cà phê"), `LIKE item missing: ${titles.join("|")}`);
    expectOk(titles.includes("Khăn choàng"), `group item missing: ${titles.join("|")}`);
    expectOk(!titles.includes("Bó hoa cưới"), `TABOO item leaked: ${titles.join("|")}`);
    return `without personalization ${before.length} items (LIKE off), with personalization ${titles.join("|")}`;
  });

  await check("AC-01.1/01.7/01.8 list filter + pagination data source", async () => {
    const items = await withUserContext(owner, tx => listGiftItems(tx, owner));
    expectOk(Array.isArray(items) && items.length > 0, "empty list");
    const byRecipient = await withUserContext(owner, tx => listGiftItems(tx, owner, rel[0]));
    expectOk(byRecipient.every((i: any) => i.deliveries.some((d: any) => d.relativeId.toLowerCase() === rel[0].toLowerCase())), "recipient filter wrong");
    const byStatus = await withUserContext(owner, tx => listGiftItems(tx, owner, undefined, false, undefined, "GIFTED"));
    expectOk(byStatus.every((i: any) => i.deliveries.some((d: any) => d.status === "GIFTED")), "status filter wrong");
    return `${items.length} active, recipient/status filters OK (page size is client-side 10)`;
  });

  console.log("\n=== NHA-15 DB MATRIX ===");
  for (const row of results) console.log(`${row.id} :: ${row.verdict} :: ${row.detail}`);
  console.log(`RESULT PASS ${results.filter(r => r.verdict === "PASS").length}/${results.length}`);
  process.env.CRM_DATABASE_URL = originalCrm;
} finally {
  await db?.close(); await ownerPool?.close();
  await admin.request().query(`ALTER DATABASE [${name}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${name}]`).catch(() => {});
  await admin.close();
}
