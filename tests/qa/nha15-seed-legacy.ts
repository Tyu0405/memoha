import { randomUUID } from "node:crypto";
import { hash, argon2id } from "argon2";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";

// QA NHA-15: seed pre-V015 data with raw SQL (app repositories already require V015's is_hidden).
const admin = await new sql.ConnectionPool(databaseConfig(process.env.MIGRATION_DATABASE_URL!)).connect();
const auth = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
const ids = {
  userA: randomUUID(), userB: randomUUID(), relA1: randomUUID(), relA2: randomUUID(), relB1: randomUUID(),
  eventA: randomUUID(), giftIds: Array.from({ length: 5 }, () => randomUUID()),
};
const password = "nha15 qa pass 15";

try {
  // TenantPolicy blocks raw fixture inserts for non-dbo logins; disable for seconds, re-enable in finally.
  await admin.request().batch("ALTER SECURITY POLICY dbo.TenantPolicy WITH (STATE = OFF);");
  const passwordHash = await hash(password, { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
  for (const [user, email, name] of [
    [ids.userA, `nha15-a-${ids.userA}@example.test`, "NHA15 A"],
    [ids.userB, `nha15-b-${ids.userB}@example.test`, "NHA15 B"],
  ]) {
    await auth.request().input("id", user).input("email", email).input("name", name).input("password", passwordHash).query(`
      INSERT dbo.[user](id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
      VALUES(@id,@name,@email,1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER');
      INSERT dbo.account(id,userId,accountId,providerId,password,createdAt,updatedAt)
      VALUES(NEWID(),@id,@id,'credential',@password,SYSUTCDATETIME(),SYSUTCDATETIME());`);
  }
  for (const [rel, user, name, group] of [
    [ids.relA1, ids.userA, "Mẹ Lan", "Gia đình"],
    [ids.relA2, ids.userA, "Ba Nam", "Gia đình"],
    [ids.relB1, ids.userB, "Bạn B", "Bạn bè"],
  ]) {
    await admin.request().input("r", rel).input("u", user).input("n", name).input("g", group)
      .query("INSERT dbo.Relatives(relative_id,user_id,full_name,relationship_group) VALUES(@r,@u,@n,@g)");
  }
  await admin.request().input("e", ids.eventA).input("u", ids.userA).query(`
    INSERT dbo.SchedulesEvents(event_id,user_id,title,event_type,recurrence_type,solar_month,solar_day)
    VALUES(@e,@u,N'Sinh nhật Mẹ (legacy)',N'BIRTHDAY','SOLAR_ANNUAL',3,8);
    INSERT dbo.EventParticipants(event_id,user_id,relative_id) VALUES(@e,@u,'${ids.relA1}');`);

  const legacy = [
    { rel: ids.relA1, status: "IDEA", name: "Khăn len legacy", url: "https://shopee.vn/khan-len", occasion: "Sinh nhật", event: null, given: null, note: null },
    { rel: ids.relA1, status: "ORDERED", name: "Trà sen legacy", url: null, occasion: "Tết", event: null, given: null, note: null },
    { rel: ids.relA2, status: "READY", name: "Áo sơ mi legacy", url: null, occasion: null, event: null, given: null, note: null },
    { rel: ids.relA1, status: "GIVEN", name: "Cà phê Robusta legacy", url: null, occasion: "Sinh nhật", event: ids.eventA, given: "2025-03-08", note: "Rất thích" },
    { rel: ids.relA2, status: "GIVEN", name: "Sách legacy", url: "https://tiki.vn/sach", occasion: null, event: null, given: "2024-12-20", note: null },
  ];
  for (const [index, row] of legacy.entries()) {
    await admin.request()
      .input("g", ids.giftIds[index]).input("u", ids.userA).input("r", row.rel).input("n", row.name)
      .input("url", row.url).input("o", row.occasion).input("e", row.event).input("s", row.status)
      .input("given", row.given).input("note", row.note)
      .query(`INSERT dbo.UserGifts(gift_id,user_id,relative_id,gift_name_snapshot,target_occasion,direct_product_url,event_id,gift_status,given_at,reaction_note)
        VALUES(@g,@u,@r,@n,@o,@url,@e,@s,@given,@note)`);
  }
  console.log(JSON.stringify({ ...ids, password }));
  console.log("legacy rows:", (await admin.request().query("SELECT COUNT(1) n FROM dbo.UserGifts")).recordset[0].n);
} finally {
  await admin.request().batch("ALTER SECURITY POLICY dbo.TenantPolicy WITH (STATE = ON);").catch(() => {});
  await auth.close(); await admin.close();
}
