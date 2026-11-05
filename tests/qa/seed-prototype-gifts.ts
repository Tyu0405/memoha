import { withUserContext } from "../../src/server/db/tenant.ts";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";
import { randomUUID } from "node:crypto";
import { hash, argon2id } from "argon2";
import { createRelative } from "../../src/features/relationships/repository.ts";
import { createEvent } from "../../src/features/events/repository.ts";
import { saveGift, transitionGift } from "../../src/features/gifts/repository.ts";

const email = "feedback-user@example.test";
const password = "feedback-pass-12345";

async function seed() {
  const auth = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  let userId = "";
  try {
    const existing = (await auth.request().input("e", email).query("SELECT id FROM dbo.[user] WHERE email=@e")).recordset[0];
    if (existing) {
      userId = existing.id;
    } else {
      userId = randomUUID();
      const pwHash = await hash(password, { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
      await auth.request().input("id", userId).input("e", email).input("p", pwHash).query(`
        INSERT dbo.[user](id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
        VALUES(@id,N'User Feedback',@e,1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER');
        INSERT dbo.account(id,userId,accountId,providerId,password,createdAt,updatedAt)
        VALUES(NEWID(),@id,@id,'credential',@p,SYSUTCDATETIME(),SYSUTCDATETIME());
      `);
    }
  } finally {
    await auth.close();
  }

  console.log("User ID:", userId);
  await withUserContext(userId, async tx => {
    // Clear old data for clean parity test
    await tx.request().input("u", userId).query(`
      DELETE FROM dbo.GiftDeliveryEvents WHERE user_id=@u;
      DELETE FROM dbo.GiftFollowups WHERE user_id=@u;
      DELETE FROM dbo.GiftDeliveries WHERE user_id=@u;
      DELETE FROM dbo.GiftItems WHERE user_id=@u;
      DELETE FROM dbo.EventParticipants WHERE user_id=@u;
      DELETE FROM dbo.SchedulesEvents WHERE user_id=@u;
      DELETE FROM dbo.Relatives WHERE user_id=@u;
    `);

    const groupsRes = await tx.request().input("u", userId).query("SELECT name FROM dbo.RelationshipGroups WHERE user_id=@u");
    console.log("Existing groups for user:", groupsRes.recordset.map(g => g.name));

    const defaultGroup = groupsRes.recordset[0]?.name || "Gia đình";
    const relMe = await createRelative(tx, userId, { fullName: "Mẹ", relationshipGroup: defaultGroup });
    const relBa = await createRelative(tx, userId, { fullName: "Ba", relationshipGroup: defaultGroup });
    const relLinh = await createRelative(tx, userId, { fullName: "Linh", relationshipGroup: defaultGroup });
    const relHanh = await createRelative(tx, userId, { fullName: "Cô Hạnh", relationshipGroup: defaultGroup });
    const relNgoai = await createRelative(tx, userId, { fullName: "Bà Ngoại", relationshipGroup: defaultGroup });

    // 2. Events:
    // Sinh nhật Mẹ (2026-11-03)
    const evMe = await createEvent(tx, userId, {
      title: "Sinh nhật Mẹ",
      eventType: "BIRTHDAY",
      date: { recurrenceType: "ONE_TIME", solarDate: "2026-11-03" },
      participantRelativeIds: [relMe.relativeId],
    });
    // Cà phê cùng Linh (2026-11-14)
    const evLinh = await createEvent(tx, userId, {
      title: "Cà phê cùng Linh",
      eventType: "MEETING",
      date: { recurrenceType: "ONE_TIME", solarDate: "2026-11-14" },
      participantRelativeIds: [relLinh.relativeId],
    });
    // Ngày Nhà giáo (2026-11-20)
    const evHanh = await createEvent(tx, userId, {
      title: "Ngày Nhà giáo",
      eventType: "ANNIVERSARY",
      date: { recurrenceType: "ONE_TIME", solarDate: "2026-11-20" },
      participantRelativeIds: [relHanh.relativeId],
    });
    // Thăm Bà Ngoại (2026-10-31) in the past!
    const evNgoai = await createEvent(tx, userId, {
      title: "Thăm Bà Ngoại",
      eventType: "OTHER",
      date: { recurrenceType: "ONE_TIME", solarDate: "2026-10-31" },
      participantRelativeIds: [relNgoai.relativeId],
    });

    // 3. Gifts matching Prototype:
    // Gift 1: Một bó cúc trắng (Mẹ, READY, 350.000 ₫, Sinh nhật Mẹ, Tiệm hoa gần nhà)
    const g1 = await saveGift(tx, userId, {
      relativeId: relMe.relativeId,
      giftName: "Một bó cúc trắng",
      eventId: evMe.eventId,
      targetOccasion: "Sinh nhật Mẹ · 03/11/2026",
      notes: JSON.stringify({ source: "Tiệm hoa gần nhà", price: "350.000 ₫" }),
    });
    await tx.request().input("u", userId).input("g", g1.itemId).input("img", "https://images.unsplash.com/photo-1563241527-3004b7be0ffd?w=600&q=80&auto=format&fit=crop").query("UPDATE dbo.GiftItems SET image_url=@img WHERE user_id=@u AND gift_id=@g");
    await transitionGift(tx, userId, g1.giftId, "READY");

    // Gift 2: Bộ tách gốm thủ công (Linh, IDEA, 420.000 ₫, Cà phê cùng Linh, Gốm Mộc)
    const g2 = await saveGift(tx, userId, {
      relativeId: relLinh.relativeId,
      giftName: "Bộ tách gốm thủ công",
      eventId: evLinh.eventId,
      targetOccasion: "Cà phê cùng Linh · 14/11/2026",
      notes: JSON.stringify({ source: "Gốm Mộc", price: "420.000 ₫" }),
    });
    await tx.request().input("u", userId).input("g", g2.itemId).input("img", "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=600&q=80&auto=format&fit=crop").query("UPDATE dbo.GiftItems SET image_url=@img WHERE user_id=@u AND gift_id=@g");

    // Gift 3: Sổ tay & một lời cảm ơn (Cô Hạnh, IDEA, 185.000 ₫, Ngày Nhà giáo, Tiệm giấy nhỏ)
    const g3 = await saveGift(tx, userId, {
      relativeId: relHanh.relativeId,
      giftName: "Sổ tay & một lời cảm ơn",
      eventId: evHanh.eventId,
      targetOccasion: "Ngày Nhà giáo · 20/11/2026",
      notes: JSON.stringify({ source: "Tiệm giấy nhỏ", price: "185.000 ₫" }),
    });
    await tx.request().input("u", userId).input("g", g3.itemId).input("img", "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&q=80&auto=format&fit=crop").query("UPDATE dbo.GiftItems SET image_url=@img WHERE user_id=@u AND gift_id=@g");

    // Gift 4: Trà sen cho buổi chiều (Bà Ngoại, READY, 280.000 ₫, Thăm Bà Ngoại - 31/10/2026)
    const g4 = await saveGift(tx, userId, {
      relativeId: relNgoai.relativeId,
      giftName: "Trà sen cho buổi chiều",
      eventId: evNgoai.eventId,
      targetOccasion: "Thăm Bà Ngoại · 31/10/2026",
      notes: JSON.stringify({ source: "Trà Việt", price: "280.000 ₫" }),
    });
    await transitionGift(tx, userId, g4.giftId, "READY");

    // Gift 5: Một lá thư viết tay (Ba, IDEA, Chưa đặt ngân sách, Tự làm)
    await saveGift(tx, userId, {
      relativeId: relBa.relativeId,
      giftName: "Một lá thư viết tay",
      notes: JSON.stringify({ source: "Tự làm", price: "Chưa đặt ngân sách" }),
    });

    // Gift 6: Album ảnh gia đình (Mẹ, GIVEN, 250.000 ₫, In ảnh kỷ niệm)
    const g6 = await saveGift(tx, userId, {
      relativeId: relMe.relativeId,
      giftName: "Album ảnh gia đình",
      notes: JSON.stringify({ source: "In ảnh kỷ niệm", price: "250.000 ₫" }),
    });
    await transitionGift(tx, userId, g6.giftId, "GIVEN", "2026-10-25", "Rất thích", undefined, "LOVED");

    console.log("Seed completed: 5 relatives, 4 events, 6 gifts seeded!");
  });
}

seed().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
