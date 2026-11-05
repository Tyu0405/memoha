import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";
import { migrate } from "../../scripts/migrate.ts";
import { withUserContext } from "../../src/server/db/tenant.ts";
import {
  createRelative,
  getRelative,
  updateRelative,
  deleteRelative,
  listRelatives,
} from "../../src/features/relationships/repository.ts";
import {
  listGroups,
  createGroup,
  updateGroup,
  deleteGroup,
} from "../../src/features/relationships/groups-repository.ts";
import type { RelationshipGroup } from "../../src/features/relationships/types.ts";

const database = `memoha_rel_test_${randomUUID().replaceAll("-", "")}`;
const testUrl = new URL(process.env.TEST_DATABASE_URL!);
assert.ok(["localhost", "127.0.0.1"].includes(testUrl.hostname));
let admin: sql.ConnectionPool;
let db: sql.ConnectionPool;

const userA = randomUUID();
const userB = randomUUID();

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

  // Insert mock users in dbo.[user]
  await db.request().query(`
    INSERT INTO dbo.[user] (id, name, email, emailVerified, createdAt, updatedAt, account_status, app_role)
    VALUES
      ('${userA}', N'User A', 'usera@example.test', 1, SYSUTCDATETIME(), SYSUTCDATETIME(), 'ACTIVE', 'USER'),
      ('${userB}', N'User B', 'userb@example.test', 1, SYSUTCDATETIME(), SYSUTCDATETIME(), 'ACTIVE', 'USER');
  `);

  // Seed default groups under each tenant's context
  await withUserContext(userA, async tx => {
    await tx.request().input("userId", userA).query(`
      INSERT INTO dbo.RelationshipGroups (group_id, user_id, name, system_code)
      VALUES
        (NEWID(), @userId, N'Gia đình', 'FAMILY'),
        (NEWID(), @userId, N'Người thương', 'ROMANTIC'),
        (NEWID(), @userId, N'Bạn thân', 'CLOSE_FRIEND'),
        (NEWID(), @userId, N'Bạn bè', 'ACQUAINTANCE');
    `);
  });

  await withUserContext(userB, async tx => {
    await tx.request().input("userId", userB).query(`
      INSERT INTO dbo.RelationshipGroups (group_id, user_id, name, system_code)
      VALUES
        (NEWID(), @userId, N'Gia đình', 'FAMILY'),
        (NEWID(), @userId, N'Người thương', 'ROMANTIC'),
        (NEWID(), @userId, N'Bạn thân', 'CLOSE_FRIEND'),
        (NEWID(), @userId, N'Bạn bè', 'ACQUAINTANCE');
    `);
  });
});

after(async () => {
  await db?.close();
  if (admin) {
    await admin.request().query(`ALTER DATABASE [${database}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${database}]`);
    await admin.close();
  }
});

test("createRelative creates relative with allowed group, Unicode name and birthday", async () => {
  const relative = await withUserContext(userA, async tx => {
    return createRelative(tx, userA, {
      fullName: "Nguyễn Văn An",
      nickname: "An Tồ",
      relationshipGroup: "Bạn thân",
      privateNote: "Thích cà phê vợt",
      birthdayCalendar: "SOLAR",
      solarMonth: 10,
      solarDay: 15,
    });
  });

  assert.ok(relative.relativeId);
  assert.equal(relative.userId, userA);
  assert.equal(relative.fullName, "Nguyễn Văn An");
  assert.equal(relative.nickname, "An Tồ");
  assert.equal(relative.relationshipGroup, "Bạn thân");
  assert.equal(relative.systemCode, "CLOSE_FRIEND");
  assert.equal(relative.solarMonth, 10);
  assert.equal(relative.solarDay, 15);
  assert.equal(relative.birthdayCalendar, "SOLAR");
});

test("invalid group or conflicting birthday types are rejected", async () => {
  await assert.rejects(
    withUserContext(userA, async tx => {
      return createRelative(tx, userA, {
        fullName: "Sai Nhóm",
        relationshipGroup: "Nhóm Chưa Có" as RelationshipGroup,
      });
    }),
    /nhóm/i
  );

  // Both solar and lunar provided -> reject
  await assert.rejects(
    withUserContext(userA, async tx => {
      return createRelative(tx, userA, {
        fullName: "Xung Đột Lịch",
        relationshipGroup: "Gia đình",
        birthdayCalendar: "SOLAR",
        solarMonth: 5,
        solarDay: 10,
        lunarMonth: 4,
        lunarDay: 8,
      });
    }),
    /sinh|lịch/i
  );
});

test("tenant isolation: B cannot read, update or delete A's relative", async () => {
  const relA = await withUserContext(userA, async tx => {
    return createRelative(tx, userA, {
      fullName: "Người Thân Của A",
      relationshipGroup: "Người thương",
    });
  });

  // B tries to read A's relative -> returns null
  const bReadA = await withUserContext(userB, async tx => {
    return getRelative(tx, userB, relA.relativeId);
  });
  assert.equal(bReadA, null);

  // B tries to update A's relative -> returns null / fails
  const bUpdateA = await withUserContext(userB, async tx => {
    return updateRelative(tx, userB, relA.relativeId, { fullName: "Hack Name" });
  });
  assert.equal(bUpdateA, null);

  // A's relative is unchanged
  const aReadA = await withUserContext(userA, async tx => {
    return getRelative(tx, userA, relA.relativeId);
  });
  assert.equal(aReadA?.fullName, "Người Thân Của A");

  // B tries to delete A's relative -> returns false
  const bDeleteA = await withUserContext(userB, async tx => {
    return deleteRelative(tx, userB, relA.relativeId);
  });
  assert.equal(bDeleteA, false);

  // A deletes their own relative -> returns true
  const aDeleteA = await withUserContext(userA, async tx => {
    return deleteRelative(tx, userA, relA.relativeId);
  });
  assert.equal(aDeleteA, true);

  // After delete, relative no longer exists
  const aReadAfterDelete = await withUserContext(userA, async tx => {
    return getRelative(tx, userA, relA.relativeId);
  });
  assert.equal(aReadAfterDelete, null);
});

test("RELGRP: CRUD relationship groups with tenant isolation, validation and relative counts", async () => {
  // 1. User A lists groups: initial 4 default groups
  const initialGroups = await withUserContext(userA, async tx => {
    return listGroups(tx, userA);
  });
  assert.equal(initialGroups.length, 4);
  assert.deepEqual(initialGroups.map(g => g.name), ["Gia đình", "Người thương", "Bạn thân", "Bạn bè"]);

  // 2. User A creates custom group "Đồng nghiệp"
  const dongNghiep = await withUserContext(userA, async tx => {
    return createGroup(tx, userA, "Đồng nghiệp");
  });
  assert.ok(dongNghiep.groupId);
  assert.equal(dongNghiep.name, "Đồng nghiệp");
  assert.equal(dongNghiep.systemCode, null);
  assert.equal(dongNghiep.isSystemDefault, false);
  assert.equal(dongNghiep.relativesCount, 0);

  // 3. Duplicate name (case-insensitive) rejected
  await assert.rejects(
    withUserContext(userA, async tx => {
      return createGroup(tx, userA, "đồng nghiệp");
    }),
    /đã tồn tại/i
  );

  // 4. Create relative in custom group
  const relDongNghiep = await withUserContext(userA, async tx => {
    return createRelative(tx, userA, {
      fullName: "Nguyễn Đồng Nghiệp",
      groupId: dongNghiep.groupId,
    });
  });
  assert.equal(relDongNghiep.relationshipGroup, "Đồng nghiệp");
  assert.equal(relDongNghiep.systemCode, null);

  // 5. GRP-DECISION-01: Deleting group in use is blocked
  await assert.rejects(
    withUserContext(userA, async tx => {
      return deleteGroup(tx, userA, dongNghiep.groupId);
    }),
    (err: any) => err.code === "GROUP_IN_USE"
  );

  // 6. Rename group: "Bạn thân" -> "Tri kỷ" preserves systemCode = 'CLOSE_FRIEND'
  const banThanGroup = initialGroups.find(g => g.systemCode === "CLOSE_FRIEND")!;
  const renamed = await withUserContext(userA, async tx => {
    return updateGroup(tx, userA, banThanGroup.groupId, "Tri kỷ");
  });
  assert.equal(renamed?.name, "Tri kỷ");
  assert.equal(renamed?.systemCode, "CLOSE_FRIEND");

  // Relative in that group now has relationshipGroup "Tri kỷ" and systemCode "CLOSE_FRIEND"
  const relInBanThan = await withUserContext(userA, async tx => {
    const list = await listRelatives(tx, userA, { groupId: banThanGroup.groupId });
    return list[0];
  });
  if (relInBanThan) {
    assert.equal(relInBanThan.relationshipGroup, "Tri kỷ");
    assert.equal(relInBanThan.systemCode, "CLOSE_FRIEND");
  }

  // 7. GRP-DECISION-02: Deleting empty default group ("Bạn bè") succeeds
  const banBeGroup = initialGroups.find(g => g.systemCode === "ACQUAINTANCE")!;
  await withUserContext(userA, async tx => {
    return deleteGroup(tx, userA, banBeGroup.groupId);
  });
  const groupsAfterDelete = await withUserContext(userA, async tx => {
    return listGroups(tx, userA);
  });
  assert.ok(!groupsAfterDelete.some(g => g.groupId === banBeGroup.groupId));

  // 8. Tenant isolation: User B does not see "Đồng nghiệp" or "Tri kỷ"
  const bGroups = await withUserContext(userB, async tx => {
    return listGroups(tx, userB);
  });
  assert.ok(!bGroups.some(g => g.name === "Đồng nghiệp" || g.name === "Tri kỷ"));

  // User B cannot delete User A's group
  await assert.rejects(
    withUserContext(userB, async tx => {
      return deleteGroup(tx, userB, dongNghiep.groupId);
    }),
    /không tìm thấy/i
  );
});
