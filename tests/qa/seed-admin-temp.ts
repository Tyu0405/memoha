import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";
import { randomUUID } from "node:crypto";
import { hash, argon2id } from "argon2";

async function main() {
  const auth = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  const res = await auth.request().query("SELECT id, email, app_role FROM dbo.[user]");
  console.log("USERS:", res.recordset.length);

  const adminEmail = "catalog-admin@example.test";
  const existing = res.recordset.find((u: any) => u.email === adminEmail);
  const pwHash = await hash("catalog-pass-12345", { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
  let adminId = "";
  if (!existing) {
    adminId = randomUUID();
    await auth.request().input("id", adminId).input("e", adminEmail).input("p", pwHash).query(`
      INSERT dbo.[user](id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
      VALUES(@id,N'Catalog Admin',@e,1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','CATALOG_ADMIN');
      INSERT dbo.account(id,userId,accountId,providerId,password,createdAt,updatedAt)
      VALUES(NEWID(),@id,@id,'credential',@p,SYSUTCDATETIME(),SYSUTCDATETIME());
    `);
    console.log("Created catalog-admin@example.test with account");
  } else {
    adminId = existing.id;
    await auth.request().input("id", adminId).input("e", adminEmail).input("p", pwHash).query(`
      UPDATE dbo.[user] SET app_role='CATALOG_ADMIN' WHERE email=@e;
      DELETE FROM dbo.account WHERE userId=@id AND providerId='credential';
      INSERT dbo.account(id,userId,accountId,providerId,password,createdAt,updatedAt)
      VALUES(NEWID(),@id,@id,'credential',@p,SYSUTCDATETIME(),SYSUTCDATETIME());
    `);
    console.log("Updated catalog-admin@example.test to CATALOG_ADMIN with credential account");
  }
  // Clear rate limits
  await auth.request().query("DELETE dbo.rateLimit");
  await auth.close();
}

main().catch(console.error);
