import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";
import { migrate } from "../../scripts/migrate.ts";
import { withUserContext } from "../../src/server/db/tenant.ts";
import { createRelative, getRelative } from "../../src/features/relationships/repository.ts";
import {
  recordInteraction,
  listInteractions,
  listInteractionTypes,
  createInteractionType,
  updateInteractionType,
  deleteInteractionType,
  getInteractionById,
  updateInteraction,
  deleteInteraction,
} from "../../src/features/interactions/repository.ts";

const database = `memoha_interact_test_${randomUUID().replaceAll("-", "")}`;
const testUrl = new URL(process.env.TEST_DATABASE_URL!);
assert.ok(["localhost", "127.0.0.1"].includes(testUrl.hostname));
let admin: sql.ConnectionPool;
let db: sql.ConnectionPool;

const userA = randomUUID();
const userB = randomUUID();
let relativeAId: string;
let relativeA2Id: string;
let relativeBId: string;

before(async () => {
  admin = await new sql.ConnectionPool(databaseConfig(testUrl.href)).connect();
  await admin.request().query(`CREATE DATABASE [${database}]`);
  testUrl.pathname = `/${database}`;
  await migrate(testUrl.href);
  db = await new sql.ConnectionPool(databaseConfig(testUrl.href)).connect();
  await db.request().query(`
    CREATE USER app_auth FOR LOGIN app_auth; ALTER ROLE memoha_auth ADD MEMBER app_auth;
    CREATE USER app_runtime FOR LOGIN app_runtime; ALTER ROLE memoha_runtime ADD MEMBER app_runtime;
  `);

  const crmUrl = new URL(process.env.CRM_DATABASE_URL!);
  crmUrl.pathname = `/${database}`;
  process.env.CRM_DATABASE_URL = crmUrl.href;

  await db.request().query(`
    INSERT INTO dbo.[user] (id, name, email, emailVerified, createdAt, updatedAt, account_status, app_role)
    VALUES
      ('${userA}', N'User A', 'usera-interact@example.test', 1, SYSUTCDATETIME(), SYSUTCDATETIME(), 'ACTIVE', 'USER'),
      ('${userB}', N'User B', 'userb-interact@example.test', 1, SYSUTCDATETIME(), SYSUTCDATETIME(), 'ACTIVE', 'USER');
  `);

  const relA = await withUserContext(userA, async (tx) => {
    return createRelative(tx, userA, { fullName: "Bạn A1", relationshipGroup: "Bạn thân" });
  });
  relativeAId = relA.relativeId;

  const relA2 = await withUserContext(userA, async (tx) => {
    return createRelative(tx, userA, { fullName: "Bạn A2", relationshipGroup: "Gia đình" });
  });
  relativeA2Id = relA2.relativeId;

  const relB = await withUserContext(userB, async (tx) => {
    return createRelative(tx, userB, { fullName: "Bạn B", relationshipGroup: "Bạn bè" });
  });
  relativeBId = relB.relativeId;
});

after(async () => {
  await db?.close();
  if (admin) {
    await admin
      .request()
      .query(`ALTER DATABASE [${database}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${database}]`);
    await admin.close();
  }
});

test("recordInteraction creates note and updates last_contact_at using MAX(old, new)", async () => {
  const contactDate1 = new Date("2026-10-10T10:00:00Z");
  const note1 = await withUserContext(userA, async (tx) => {
    return recordInteraction(tx, userA, {
      relativeId: relativeAId,
      type: "Cà phê",
      occurredAtUtc: contactDate1,
      note: "Gặp ở quán quen, nói chuyện về dự án mới.",
    });
  });

  assert.ok(note1.interactionId);
  assert.equal(note1.interactionType, "Cà phê");
  assert.equal(note1.note, "Gặp ở quán quen, nói chuyện về dự án mới.");

  const relAfter1 = await withUserContext(userA, async (tx) => getRelative(tx, userA, relativeAId));
  assert.equal(relAfter1?.lastContactAt?.toISOString(), contactDate1.toISOString());

  // Older note does NOT push last_contact_at backwards
  const olderDate = new Date("2026-10-05T08:00:00Z");
  await withUserContext(userA, async (tx) => {
    return recordInteraction(tx, userA, {
      relativeId: relativeAId,
      type: "Nhắn tin",
      occurredAtUtc: olderDate,
      note: "Hỏi thăm sức khỏe tuần trước.",
    });
  });

  const relAfterOlder = await withUserContext(userA, async (tx) => getRelative(tx, userA, relativeAId));
  assert.equal(relAfterOlder?.lastContactAt?.toISOString(), contactDate1.toISOString());

  // Newer note DOES advance last_contact_at
  const newerDate = new Date("2026-10-20T15:00:00Z");
  await withUserContext(userA, async (tx) => {
    return recordInteraction(tx, userA, {
      relativeId: relativeAId,
      type: "Gọi điện",
      occurredAtUtc: newerDate,
      note: "Gọi điện chúc mừng sinh nhật.",
    });
  });

  const relAfterNewer = await withUserContext(userA, async (tx) => getRelative(tx, userA, relativeAId));
  assert.equal(relAfterNewer?.lastContactAt?.toISOString(), newerDate.toISOString());
});

test("future date is rejected and cannot be recorded as an interaction", async () => {
  const futureDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
  await assert.rejects(
    withUserContext(userA, async (tx) => {
      return recordInteraction(tx, userA, {
        relativeId: relativeAId,
        type: "Gặp mặt",
        occurredAtUtc: futureDate,
        note: "Tương tác trong tương lai",
      });
    }),
    /tương lai/i
  );
});

test("tenant isolation: B cannot record interaction on A's relative", async () => {
  await assert.rejects(
    withUserContext(userB, async (tx) => {
      return recordInteraction(tx, userB, {
        relativeId: relativeAId,
        type: "Xâm nhập",
        occurredAtUtc: new Date(),
        note: "Ghi chú trái phép",
      });
    }),
    /không tìm thấy|quyền/i
  );
});

test("lazy seeding seeds 5 default starter interaction types", async () => {
  const types = await withUserContext(userA, async (tx) => listInteractionTypes(tx, userA));
  assert.equal(types.length, 5);
  const names = types.map((t) => t.name);
  assert.deepEqual(names, ["Gọi điện", "Gặp mặt", "Nhắn tin", "Ăn uống", "Khác"]);
  assert.ok(types.every((t) => t.isSystem === true));
  assert.ok(types.every((t) => t.isActive === true));
});

test("create, update, and validate custom interaction types with per-user uniqueness", async () => {
  // Create new type for userA
  const created = await withUserContext(userA, async (tx) => {
    return createInteractionType(tx, userA, { name: "Xem phim", icon: "Camera" });
  });
  assert.ok(created.typeId);
  assert.equal(created.name, "Xem phim");
  assert.equal(created.icon, "Camera");
  assert.equal(created.isSystem, false);

  // Duplicate name for userA rejected
  await assert.rejects(
    withUserContext(userA, async (tx) => {
      return createInteractionType(tx, userA, { name: "Xem phim", icon: "Video" });
    }),
    /tồn tại/i
  );

  // UserB can create the same name independently
  const createdB = await withUserContext(userB, async (tx) => {
    return createInteractionType(tx, userB, { name: "Xem phim", icon: "Camera" });
  });
  assert.equal(createdB.name, "Xem phim");

  // Update type
  const updated = await withUserContext(userA, async (tx) => {
    return updateInteractionType(tx, userA, created.typeId, { name: "Rạp chiếu phim", icon: "Video" });
  });
  assert.equal(updated.name, "Rạp chiếu phim");
  assert.equal(updated.icon, "Video");
});

test("multi-participant interaction records participants and updates all relatives last_contact_at", async () => {
  const multiDate = new Date("2026-10-25T19:00:00Z");
  const types = await withUserContext(userA, async (tx) => listInteractionTypes(tx, userA));
  const eatType = types.find((t) => t.name === "Ăn uống")!;

  const multiNote = await withUserContext(userA, async (tx) => {
    return recordInteraction(tx, userA, {
      relativeIds: [relativeAId, relativeA2Id],
      interactionTypeId: eatType.typeId,
      occurredAtUtc: multiDate,
      note: "Bữa tối ấm cúng cùng gia đình và bạn thân tại nhà.",
    });
  });

  assert.ok(multiNote.interactionId);
  assert.equal(multiNote.participants.length, 2);
  assert.equal(multiNote.interactionType, "Ăn uống");

  const rel1 = await withUserContext(userA, async (tx) => getRelative(tx, userA, relativeAId));
  const rel2 = await withUserContext(userA, async (tx) => getRelative(tx, userA, relativeA2Id));

  assert.equal(rel1?.lastContactAt?.toISOString(), multiDate.toISOString());
  assert.equal(rel2?.lastContactAt?.toISOString(), multiDate.toISOString());
});

test("deleteInteractionType: blocks deletion if in use, succeeds if unused", async () => {
  // 1. Try to delete "Ăn uống" which was used in multiNote above
  const types = await withUserContext(userA, async (tx) => listInteractionTypes(tx, userA));
  const eatType = types.find((t) => t.name === "Ăn uống")!;

  await assert.rejects(
    withUserContext(userA, async (tx) => {
      return deleteInteractionType(tx, userA, eatType.typeId);
    }),
    (err: any) => {
      assert.equal(err.code, "TYPE_IN_USE");
      assert.equal(err.statusCode, 409);
      assert.ok(err.usedInteractionsCount >= 1);
      return true;
    }
  );

  // 2. Create an unused type and delete it
  const unused = await withUserContext(userA, async (tx) => {
    return createInteractionType(tx, userA, { name: "Đi dạo", icon: "Sun" });
  });

  const delRes = await withUserContext(userA, async (tx) => {
    return deleteInteractionType(tx, userA, unused.typeId);
  });
  assert.deepEqual(delRes, { success: true });
});

test("listInteractions supports pagination, participant join, and search filter", async () => {
  // Query with q search
  const searchResult = await withUserContext(userA, async (tx) => {
    return listInteractions(tx, userA, { q: "Bữa tối" });
  });
  assert.ok(searchResult.total >= 1);
  assert.ok(searchResult.items.some((i) => i.note.includes("Bữa tối")));

  // Query filtering by relativeId
  const relResult = await withUserContext(userA, async (tx) => {
    return listInteractions(tx, userA, { relativeId: relativeA2Id });
  });
  assert.ok(relResult.total >= 1);
  assert.ok(relResult.items[0].relativeIds.map(x => x.toLowerCase()).includes(relativeA2Id.toLowerCase()));

  // Pagination
  const paged = await withUserContext(userA, async (tx) => {
    return listInteractions(tx, userA, { page: 1, pageSize: 2 });
  });
  assert.equal(paged.page, 1);
  assert.equal(paged.pageSize, 2);
  assert.ok(paged.items.length <= 2);
});

test("getInteractionById, updateInteraction, and deleteInteraction", async () => {
  // Create an interaction to test CRUD
  const note = await withUserContext(userA, async (tx) => {
    return recordInteraction(tx, userA, {
      relativeIds: [relativeAId],
      type: "Gọi điện",
      occurredAtUtc: new Date("2026-10-26T10:00:00Z"),
      note: "Gọi điện bàn công việc.",
    });
  });

  // Get by ID
  const fetched = await withUserContext(userA, async (tx) => {
    return getInteractionById(tx, userA, note.interactionId);
  });
  assert.equal(fetched.interactionId, note.interactionId);
  assert.equal(fetched.note, "Gọi điện bàn công việc.");

  // Update
  const updated = await withUserContext(userA, async (tx) => {
    return updateInteraction(tx, userA, note.interactionId, {
      relativeIds: [relativeAId, relativeA2Id],
      occurredAtUtc: new Date("2026-10-26T11:00:00Z"),
      note: "Gọi điện họp nhóm 3 người.",
    });
  });
  assert.equal(updated.note, "Gọi điện họp nhóm 3 người.");
  assert.equal(updated.participants.length, 2);

  // Delete
  const delRes = await withUserContext(userA, async (tx) => {
    return deleteInteraction(tx, userA, note.interactionId);
  });
  assert.deepEqual(delRes, { success: true });

  // Verify deleted
  await assert.rejects(
    withUserContext(userA, async (tx) => {
      return getInteractionById(tx, userA, note.interactionId);
    }),
    /không tìm thấy/i
  );
});
