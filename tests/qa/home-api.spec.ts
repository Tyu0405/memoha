import { test, expect, type APIRequestContext } from "@playwright/test";
import { hash, argon2id } from "argon2";
import { randomUUID } from "node:crypto";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools";
import { withUserContext } from "../../src/server/db/tenant";

/**
 * Real-API QA spec for HOME-05: tenant isolation, timeline count and Warmth eligibility.
 * No route mocks here; every assertion comes from the running Next.js server + local SQL Server.
 */

const password = "home api pass 6";
const userA = { id: randomUUID(), email: `home-api-a-${randomUUID()}@example.test` };
const userB = { id: randomUUID(), email: `home-api-b-${randomUUID()}@example.test` };
const relIds = {
  tuan: randomUUID(),
  minhAnh: randomUUID(),
  hoangNam: randomUUID(),
  baNgoai: randomUUID(),
};

async function seedUser(user: { id: string; email: string }) {
  const db = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  try {
    const passwordHash = await hash(password, { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
    await db
      .request()
      .input("id", user.id)
      .input("email", user.email)
      .input("password", passwordHash)
      .query(`
        INSERT dbo.[user] (id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
        VALUES (@id,N'API QA',@email,1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER');
        INSERT dbo.account (id,userId,accountId,providerId,password,createdAt,updatedAt)
        VALUES (NEWID(),@id,@id,'credential',@password,SYSUTCDATETIME(),SYSUTCDATETIME());
      `);
    await withUserContext(user.id, tx =>
      tx.request().input("id", user.id).query("INSERT dbo.UserSettings (user_id) VALUES (@id)")
    );
  } finally {
    await db.close();
  }
}

async function insertRelative(userId: string, relativeId: string, fullName: string, group: string, lastContactAt: string) {
  await withUserContext(userId, tx =>
    tx
      .request()
      .input("relativeId", sql.UniqueIdentifier, relativeId)
      .input("userId", userId)
      .input("fullName", sql.NVarChar(255), fullName)
      .input("group", sql.NVarChar(64), group)
      .input("lastContactAt", sql.DateTime2(3), new Date(lastContactAt))
      .query(`
        INSERT dbo.Relatives (relative_id,user_id,full_name,relationship_group,last_contact_at)
        VALUES (@relativeId,@userId,@fullName,@group,@lastContactAt)
      `)
  );
}

async function insertNote(userId: string, relativeId: string, note: string, occurredAt: string) {
  await withUserContext(userId, tx =>
    tx
      .request()
      .input("userId", userId)
      .input("relativeId", sql.UniqueIdentifier, relativeId)
      .input("note", sql.NVarChar(sql.MAX), note)
      .input("occurredAt", sql.DateTime2(3), new Date(occurredAt))
      .query(`
        INSERT dbo.InteractionNotes (user_id,relative_id,interaction_type,occurred_at_utc,note)
        VALUES (@userId,@relativeId,N'Cà phê',@occurredAt,@note)
      `)
  );
}

async function signIn(request: APIRequestContext, user: { email: string }) {
  const response = await request.post("/api/auth/sign-in/email", { data: { email: user.email, password } });
  expect(response.status(), `sign-in ${user.email}`).toBe(200);
}

test.beforeAll(async () => {
  const db = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  try {
    await db.request().query("DELETE dbo.rateLimit");
  } finally {
    await db.close();
  }
  await seedUser(userA);
  await seedUser(userB);
});

test.afterAll(async () => {
  for (const user of [userA, userB]) {
    try {
      await withUserContext(user.id, tx =>
        tx.request().query(`
          DELETE FROM dbo.InteractionNotes WHERE user_id = '${user.id}';
          DELETE FROM dbo.RelativeTags WHERE user_id = '${user.id}';
          DELETE FROM dbo.Relatives WHERE user_id = '${user.id}';
          DELETE FROM dbo.UserSettings WHERE user_id = '${user.id}';
        `)
      );
    } catch (error) {
      console.error("API QA CRM cleanup failed", user.id, error);
    }
    const db = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
    try {
      await db.request().query(`
        DELETE FROM dbo.[session] WHERE userId = '${user.id}';
        DELETE FROM dbo.account WHERE userId = '${user.id}';
        DELETE FROM dbo.[user] WHERE id = '${user.id}';
      `);
    } finally {
      await db.close();
    }
  }
});

test("AC-06.1/06.2 API thật: /api/timeline/count trả 0 cho user mới và tăng theo ghi chú", async ({ request, playwright }) => {
  await signIn(request, userA);
  const empty = await request.get("/api/timeline/count");
  expect(empty.status()).toBe(200);
  expect(await empty.json()).toEqual({ count: 0 });

  await insertRelative(userA.id, relIds.tuan, "Tuấn", "Bạn thân", "2026-08-26T03:00:00.000Z");
  await insertNote(userA.id, relIds.tuan, "Ghi chú 1", "2026-10-30T03:00:00.000Z");
  await insertNote(userA.id, relIds.tuan, "Ghi chú 2", "2026-10-31T03:00:00.000Z");

  const filled = await request.get("/api/timeline/count");
  expect(filled.status()).toBe(200);
  expect(await filled.json()).toEqual({ count: 2 });

  const contextB = await playwright.request.newContext({
    baseURL: process.env.PERF_BASE_URL || "http://localhost:3000",
  });
  try {
    await signIn(contextB, userB);
    const isolated = await contextB.get("/api/timeline/count");
    expect(isolated.status()).toBe(200);
    expect(await isolated.json()).toEqual({ count: 0 });
  } finally {
    await contextB.dispose();
  }
});

test("AC-06.1 API bảo mật: /api/timeline/count trả 401 khi chưa đăng nhập", async ({ playwright }) => {
  const anonymous = await playwright.request.newContext({
    baseURL: process.env.PERF_BASE_URL || "http://localhost:3000",
  });
  try {
    const response = await anonymous.get("/api/timeline/count");
    expect(response.status()).toBe(401);
    expect(await response.json()).toMatchObject({ message: "Chưa đăng nhập" });
  } finally {
    await anonymous.dispose();
  }
});

test("AC-04.1 API thật: Warmth lọc >30 ngày đúng nhóm và đúng thứ tự Tuấn → Minh Anh", async ({ request }) => {
  await signIn(request, userA);
  await insertRelative(userA.id, relIds.minhAnh, "Minh Anh", "Bạn thân", "2026-09-20T03:00:00.000Z");
  await insertRelative(userA.id, relIds.hoangNam, "Hoàng Nam", "Bạn thân", "2026-10-15T03:00:00.000Z");
  await insertRelative(userA.id, relIds.baNgoai, "Bà Ngoại", "Gia đình", "2026-10-11T03:00:00.000Z");

  const response = await request.get("/api/dashboard");
  expect(response.status()).toBe(200);
  const body = await response.json();
  const names: string[] = body.warmthSuggestions.map((r: any) => r.fullName);
  expect(names).toEqual(["Tuấn", "Minh Anh"]);
});
