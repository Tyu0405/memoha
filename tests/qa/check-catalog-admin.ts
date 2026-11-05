import sql from 'mssql';
import { databaseConfig } from '../../src/server/db/pools.ts';
import { randomUUID } from 'node:crypto';
import { hash, argon2id } from 'argon2';

async function main() {
  const auth = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  const res = await auth.request().query('SELECT id, email, app_role FROM dbo.[user]');
  console.log('USERS:', res.recordset);
  
  const adminEmail = 'catalog-admin@example.test';
  const existing = res.recordset.find((u: any) => u.email === adminEmail);
  if (!existing) {
    const pwHash = await hash('catalog-pass-12345', { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
    const id = randomUUID();
    await auth.request().input('id', id).input('e', adminEmail).input('p', pwHash).query(
      `INSERT dbo.[user](id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
      VALUES(@id,N'Catalog Admin',@e,1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','CATALOG_ADMIN')`
    );
    console.log('Created catalog-admin@example.test');
  } else {
    await auth.request().input('e', adminEmail).query(`UPDATE dbo.[user] SET app_role='CATALOG_ADMIN' WHERE email=@e`);
    console.log('Updated catalog-admin@example.test to CATALOG_ADMIN');
  }
  await auth.close();
}
main().catch(console.error);
