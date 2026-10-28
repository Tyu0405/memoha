import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import sql from "mssql";
import { migrate } from "../../scripts/migrate.ts";

test("real SQL Server tenant and identity boundaries", { timeout: 120_000 }, async (t) => {
  assert.ok(process.env.TEST_DATABASE_URL, "Set TEST_DATABASE_URL");
  const url = new URL(process.env.TEST_DATABASE_URL);
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
  const database = `memoha_test_${randomUUID().replaceAll("-", "")}`;
  const config = {
    server: url.hostname, port: Number(url.port || 1433), database: "master",
    user: decodeURIComponent(url.username), password: decodeURIComponent(url.password),
    options: { encrypt: true, trustServerCertificate: true },
  };
  const admin = await new sql.ConnectionPool(config).connect();
  let db: sql.ConnectionPool | undefined;
  let auth: sql.ConnectionPool | undefined;
  let runtime: sql.ConnectionPool | undefined;
  let worker: sql.ConnectionPool | undefined;
  let catalog: sql.ConnectionPool | undefined;
  const authLogin = `${database}_auth`;
  const runtimeLogin = `${database}_runtime`;
  const workerLogin = `${database}_worker`;
  const catalogLogin = `${database}_catalog`;
  const originalEnv = { AUTH_DATABASE_URL: process.env.AUTH_DATABASE_URL, CRM_DATABASE_URL: process.env.CRM_DATABASE_URL, WORKER_DATABASE_URL: process.env.WORKER_DATABASE_URL, CATALOG_DATABASE_URL: process.env.CATALOG_DATABASE_URL };
  try {
    await admin.request().query(`CREATE DATABASE [${database}]`);
    url.pathname = `/${database}`;
    await migrate(url.href);
    db = await new sql.ConnectionPool({ ...config, database }).connect();
    assert.equal((await db.request().query("SELECT COUNT(*) n FROM sys.tables WHERE name IN ('ConsentRecords','UserSettings')")).recordset[0].n, 2, "V002 must create both tenant tables");
    const { provisionLocalDatabase } = await import("../../scripts/provision-local-db.ts");
    const authUrl = new URL(url);
    authUrl.username = authLogin;
    authUrl.password = `Aa1!' ]${randomUUID()}`;
    const runtimeUrl = new URL(url);
    runtimeUrl.username = runtimeLogin;
    runtimeUrl.password = `Bb2!' ]${randomUUID()}`;
    const workerUrl = new URL(url);
    workerUrl.username = workerLogin;
    workerUrl.password = `Cc3!' ]${randomUUID()}`;
    const catalogUrl = new URL(url);
    catalogUrl.username = catalogLogin;
    catalogUrl.password = `Dd4!' ]${randomUUID()}`;
    process.env.AUTH_DATABASE_URL = authUrl.href;
    process.env.CRM_DATABASE_URL = runtimeUrl.href;
    process.env.WORKER_DATABASE_URL = workerUrl.href;
    process.env.CATALOG_DATABASE_URL = catalogUrl.href;
    await provisionLocalDatabase(url.href, authUrl.href, runtimeUrl.href, workerUrl.href, catalogUrl.href);
    await provisionLocalDatabase(url.href, authUrl.href, runtimeUrl.href, workerUrl.href, catalogUrl.href);
    const { createAuthPool, createCrmPool, createWorkerPool, createCatalogPool } = await import("../../src/server/db/pools.ts");
    auth = await createAuthPool().connect();
    runtime = await new sql.ConnectionPool({ ...config, database, user: runtimeLogin, password: decodeURIComponent(runtimeUrl.password), pool: { min: 1, max: 1 } }).connect();
    worker = await createWorkerPool().connect();
    catalog = await createCatalogPool().connect();
    const crm = runtime;
    const a = randomUUID(), b = randomUUID(), emptyOwner = randomUUID();
    await auth.request().input("id", emptyOwner).query("INSERT dbo.[user](id,name,email,emailVerified) VALUES(@id,N'Giả lập',@id+'@example.test',0)");
    for (const id of [a, b]) {
      await auth.request().input("id", sql.VarChar(36), id).query("INSERT dbo.[user](id,name,email,emailVerified) VALUES(@id,N'Giả lập',@id+'@example.test',0)");
      await crm.request().input("id", sql.VarChar(36), id).query("EXEC sys.sp_set_session_context @key=N'user_id',@value=@id; INSERT dbo.UserSettings(user_id) VALUES(@id); INSERT dbo.ConsentRecords(consent_id,user_id,purpose,policy_version,status) VALUES(NEWID(),@id,'terms','test','GRANTED'); EXEC sys.sp_set_session_context @key=N'user_id',@value=NULL");
    }
    const { withUserContext } = await import("../../src/server/db/tenant.ts");
    const session = async (tx: sql.Transaction) => {
      const spid = (await tx.request().query("SELECT @@SPID id")).recordset[0].id;
      return (await admin.request().input("spid", sql.Int, spid).query("SELECT CONVERT(varchar(36),connection_id) id FROM sys.dm_exec_connections WHERE session_id=@spid")).recordset[0].id as string;
    };
    // connection_id on the server proves closure even when SQL Server recycles SPIDs.
    const closed = async (id: string) => {
      for (let i = 0; i < 20; i++) {
        const n = (await admin.request().input("id", sql.UniqueIdentifier, id).query("SELECT COUNT(*) n FROM sys.dm_exec_connections WHERE connection_id=@id")).recordset[0].n;
        if (n === 0) return;
        await new Promise(r => setTimeout(r, 25));
      }
      assert.equal((await admin.request().input("id", sql.UniqueIdentifier, id).query("SELECT COUNT(*) n FROM sys.dm_exec_connections WHERE connection_id=@id")).recordset[0].n, 0);
    };
    const denied = (error: unknown) => error instanceof sql.RequestError && error.number === 229;
    const blocked = (error: unknown) => error instanceof sql.RequestError && error.number === 33504;

    await t.test("provisioning rejects nonlocal, production, shared, mismatched and already privileged identities", async () => {
      const remote = new URL(url); remote.hostname = "example.test";
      await assert.rejects(provisionLocalDatabase(remote.href, authUrl.href, runtimeUrl.href, workerUrl.href, catalogUrl.href), /local SA/);
      await assert.rejects(provisionLocalDatabase(url.href, authUrl.href, authUrl.href, workerUrl.href, catalogUrl.href), /different logins/);
      await assert.rejects(provisionLocalDatabase(url.href, authUrl.href, runtimeUrl.href, workerUrl.href, workerUrl.href), /different logins/);
      const mismatched = new URL(runtimeUrl); mismatched.pathname = "/master";
      await assert.rejects(provisionLocalDatabase(url.href, authUrl.href, mismatched.href, workerUrl.href, catalogUrl.href), /identity/);
      const environment = process.env.NODE_ENV;
      try {
        Reflect.set(process.env, "NODE_ENV", "production");
        await assert.rejects(provisionLocalDatabase(url.href, authUrl.href, runtimeUrl.href, workerUrl.href, catalogUrl.href), /production/);
      } finally { if (environment === undefined) Reflect.deleteProperty(process.env, "NODE_ENV"); else Reflect.set(process.env, "NODE_ENV", environment); }
      await admin.request().query(`GRANT CONTROL SERVER TO [${runtimeLogin}]`);
      try { await assert.rejects(provisionLocalDatabase(url.href, authUrl.href, runtimeUrl.href, workerUrl.href, catalogUrl.href), /server permissions/); }
      finally { await admin.request().query(`REVOKE CONTROL SERVER FROM [${runtimeLogin}]`); }
      await db!.request().query(`GRANT CONTROL TO [${runtimeLogin}]`);
      try { await assert.rejects(provisionLocalDatabase(url.href, authUrl.href, runtimeUrl.href, workerUrl.href, catalogUrl.href), /database permissions/); }
      finally { await db!.request().query(`REVOKE CONTROL FROM [${runtimeLogin}]`); }
    });
    await t.test("provisioning rejects auth-table ownership without changing the existing owner", async () => {
      await db!.request().query(`ALTER AUTHORIZATION ON OBJECT::dbo.verification TO [${runtimeLogin}]`);
      try {
        await crm.request().query("SELECT * FROM dbo.verification; DELETE FROM dbo.verification WHERE 1=0");
        await assert.rejects(provisionLocalDatabase(url.href, authUrl.href, runtimeUrl.href, workerUrl.href, catalogUrl.href), /owns database securables/);
        assert.equal((await db!.request().query("SELECT USER_NAME(principal_id) owner FROM sys.objects WHERE object_id=OBJECT_ID('dbo.verification')")).recordset[0].owner, runtimeLogin);
      } finally {
        await db!.request().query("ALTER AUTHORIZATION ON OBJECT::dbo.verification TO SCHEMA OWNER; GRANT SELECT,INSERT,UPDATE,DELETE ON dbo.verification TO memoha_auth; DENY SELECT,INSERT,UPDATE,DELETE ON dbo.verification TO memoha_runtime");
      }
    });
    for (const securable of ["SCHEMA", "ROLE"] as const) {
      await t.test(`provisioning rejects ${securable.toLowerCase()} ownership without changing the existing owner`, async () => {
        await db!.request().query(`CREATE ${securable} owned_fixture AUTHORIZATION [${runtimeLogin}]`);
        try {
          await assert.rejects(provisionLocalDatabase(url.href, authUrl.href, runtimeUrl.href, workerUrl.href, catalogUrl.href), /owns database securables/);
          const source = securable === "SCHEMA" ? "sys.schemas" : "sys.database_principals";
          const owner = securable === "SCHEMA" ? "principal_id" : "owning_principal_id";
          assert.equal((await db!.request().query(`SELECT USER_NAME(${owner}) owner FROM ${source} WHERE name='owned_fixture'`)).recordset[0].owner, runtimeLogin);
        } finally { await db!.request().query(`DROP ${securable} owned_fixture`); }
      });
    }
    await t.test("application pools refuse missing, shared or SA credentials", () => {
      try {
        process.env.CRM_DATABASE_URL = authUrl.href;
        assert.throws(() => createCrmPool(), /distinct/);
        process.env.CRM_DATABASE_URL = url.href;
        assert.throws(() => createCrmPool(), /non-SA/);
        process.env.WORKER_DATABASE_URL = runtimeUrl.href;
        assert.throws(() => createWorkerPool(), /distinct/);
        process.env.CATALOG_DATABASE_URL = authUrl.href;
        assert.throws(() => createCatalogPool(), /distinct/);
        delete process.env.CRM_DATABASE_URL;
        assert.throws(() => createAuthPool(), /separate/);
      } finally { process.env.CRM_DATABASE_URL = runtimeUrl.href; process.env.WORKER_DATABASE_URL = workerUrl.href; process.env.CATALOG_DATABASE_URL = catalogUrl.href; }
    });
    await t.test("catalog identity can maintain the public catalog but cannot read private profiles", async () => {
      await catalog!.request().query("INSERT dbo.CatalogGifts(title,platform,affiliate_url) VALUES(N'Fixture','OTHER','https://shop.example/item')");
      assert.equal((await catalog!.request().query("SELECT COUNT(*) n FROM dbo.CatalogGifts")).recordset[0].n, 1);
      await assert.rejects(catalog!.request().query("SELECT * FROM dbo.Relatives"), denied);
      await assert.rejects(catalog!.request().query("SELECT * FROM dbo.RelativeTags"), denied);
      await assert.rejects(catalog!.request().query("SELECT * FROM dbo.UserGifts"), denied);
      assert.equal((await catalog!.request().query("SELECT IS_SRVROLEMEMBER('sysadmin') s,IS_ROLEMEMBER('db_owner') d")).recordset[0].s, 0);
    });
    await t.test("worker identity reads only minimal account and reminder data", async () => {
      const id = randomUUID();
      await auth!.request().input("id", sql.VarChar(36), id)
        .query("INSERT dbo.[user](id,name,email,emailVerified) VALUES(@id,N'Worker User',@id+'@example.test',1)");
      await crm.request().input("id", sql.VarChar(36), id)
        .query("EXEC sys.sp_set_session_context @key=N'user_id',@value=@id; INSERT dbo.UserSettings(user_id) VALUES(@id); EXEC sys.sp_set_session_context @key=N'user_id',@value=NULL");
      await withUserContext(id, async tx => {
        assert.equal((await tx.request().query("SELECT service_reminders_enabled FROM dbo.UserSettings")).recordset.length, 1);
      }, createWorkerPool);
      assert.deepEqual((await worker!.request().input("id", sql.VarChar(36), id)
        .query("SELECT id,name,email FROM dbo.[user] WHERE id=@id")).recordset, [{ id, name: "Worker User", email: `${id}@example.test` }]);
      await assert.rejects(worker!.request().query("SELECT * FROM dbo.account"), denied);
      await assert.rejects(worker!.request().query("SELECT * FROM dbo.InteractionNotes"), denied);
      await assert.rejects(worker!.request().query("UPDATE dbo.[user] SET name=name WHERE 1=0"), denied);
    });
    await t.test("context is cleared on the still-pinned transaction before commit and rollback", async () => {
      for (const failure of [false, true]) {
        let checked = false;
        const operation = withUserContext(a, async (tx) => {
          const method = failure ? "rollback" : "commit";
          const finish = tx[method].bind(tx);
          tx[method] = async () => {
            assert.deepEqual((await tx.request().query("SELECT SESSION_CONTEXT(N'user_id') context,@@TRANCOUNT depth")).recordset, [{ context: null, depth: 1 }]);
            checked = true;
            return finish();
          };
          if (failure) throw new Error("fake application failure");
        });
        if (failure) await assert.rejects(operation, /fake application failure/); else await operation;
        assert.ok(checked);
      }
    });

    await t.test("missing, malformed and overlong context fail closed on the same reused connection", async () => {
      const spid = (await crm.request().query("SELECT @@SPID id")).recordset[0].id;
      for (const context of [null, "not-a-uuid", a + "extra", a + " ", randomUUID()]) {
        await crm.request().input("id", sql.NVarChar(100), context).query("EXEC sys.sp_set_session_context @key=N'user_id',@value=@id");
        for (const table of ["UserSettings", "ConsentRecords"]) {
          assert.equal((await crm.request().query(`SELECT COUNT(*) n FROM dbo.${table}`)).recordset[0].n, 0);
        }
        await assert.rejects(crm.request().input("id", a).query("INSERT dbo.ConsentRecords(consent_id,user_id,purpose,policy_version,status) VALUES(NEWID(),@id,'terms','test','GRANTED')"), blocked);
      }
      await crm.request().query("EXEC sys.sp_set_session_context @key=N'user_id',@value=42");
      assert.equal((await crm.request().query("SELECT COUNT(*) n FROM dbo.UserSettings")).recordset[0].n, 0);
      assert.equal((await crm.request().query("SELECT @@SPID id")).recordset[0].id, spid);
      await crm.request().query("EXEC sys.sp_set_session_context @key=N'user_id',@value=NULL");
    });
    await t.test("A and B can read and update only their rows; wrong-owner inserts and transfers are blocked", async () => {
      for (const [owner, other] of [[a, b], [b, a]]) {
        await withUserContext(owner, async (tx) => {
          for (const table of ["UserSettings", "ConsentRecords"]) {
            assert.deepEqual((await tx.request().query(`SELECT user_id FROM dbo.${table}`)).recordset, [{ user_id: owner }]);
            assert.equal((await tx.request().input("other", other).query(`UPDATE dbo.${table} SET user_id=user_id WHERE user_id=@other`)).rowsAffected[0], 0);
            assert.equal((await tx.request().input("other", other).query(`DELETE dbo.${table} WHERE user_id=@other`)).rowsAffected[0], 0);
            assert.equal((await tx.request().query(`UPDATE dbo.${table} SET user_id=user_id`)).rowsAffected[0], 1);
            await assert.rejects(tx.request().input("other", emptyOwner).query(`UPDATE dbo.${table} SET user_id=@other`), blocked);
          }
          await assert.rejects(tx.request().input("other", other).query("INSERT dbo.ConsentRecords(consent_id,user_id,purpose,policy_version,status) VALUES(NEWID(),@other,'terms','test','GRANTED')"), blocked);
          await assert.rejects(tx.request().input("other", emptyOwner).query("INSERT dbo.UserSettings(user_id) VALUES(@other)"), blocked);
        });
      }
    });
    await t.test("auth cannot access CRM and runtime cannot access any of the five auth tables", async () => {
      for (const [pool, tables] of [[auth!, ["UserSettings", "ConsentRecords"]], [crm, ["user", "account", "session", "verification", "rateLimit"]]] as const) {
        for (const table of tables) {
          const column = table === "UserSettings" || table === "ConsentRecords" ? "user_id" : "id";
          for (const query of [`SELECT * FROM dbo.[${table}]`, `DELETE FROM dbo.[${table}] WHERE 1=0`, `UPDATE dbo.[${table}] SET ${column}=${column} WHERE 1=0`, `INSERT dbo.[${table}](${column}) SELECT 'x' WHERE 1=0`]) {
            await assert.rejects(pool.request().query(query), denied);
          }
        }
        await assert.rejects(pool.request().query("CREATE TABLE dbo.forbidden(id int)"), (error: unknown) => error instanceof sql.RequestError && error.number === 262);
        await assert.rejects(pool.request().query("ALTER SECURITY POLICY dbo.TenantPolicy WITH (STATE=OFF)"));
        assert.equal((await pool.request().query("SELECT IS_SRVROLEMEMBER('sysadmin') s, IS_ROLEMEMBER('db_owner') d")).recordset[0].s, 0);
        assert.equal((await pool.request().query("SELECT IS_ROLEMEMBER('db_owner') d")).recordset[0].d, 0);
      }
    });
    await t.test("success and application error close the dedicated pool, rollback writes, and isolate the next user", async () => {
      let connection = "";
      await withUserContext(a, async (tx) => { connection = await session(tx); });
      await closed(connection);
      await assert.rejects(withUserContext(a, async (tx) => {
        connection = await session(tx);
        await tx.request().query("UPDATE dbo.UserSettings SET service_reminders_enabled=1");
        throw new Error("fake application failure");
      }), /fake application failure/);
      await closed(connection);
      await withUserContext(b, async (tx) => {
        assert.notEqual(await session(tx), connection);
        assert.deepEqual((await tx.request().query("SELECT user_id FROM dbo.UserSettings")).recordset, [{ user_id: b }]);
      });
      await withUserContext(a, async (tx) => assert.equal((await tx.request().query("SELECT service_reminders_enabled enabled FROM dbo.UserSettings")).recordset[0].enabled, false));
    });
    await t.test("actual cleanup failure from read-only context closes the poisoned connection and rolls back", async () => {
      let connection = "";
      await assert.rejects(withUserContext(a, async (tx) => {
        connection = await session(tx);
        await tx.request().query("UPDATE dbo.UserSettings SET affiliate_email_enabled=1; EXEC sys.sp_set_session_context @key=N'user_id',@value=NULL");
        await tx.request().input("id", a).query("EXEC sys.sp_set_session_context @key=N'user_id',@value=@id,@read_only=1");
      }));
      await closed(connection);
      await withUserContext(b, async (tx) => assert.deepEqual((await tx.request().query("SELECT user_id FROM dbo.UserSettings")).recordset, [{ user_id: b }]));
      await withUserContext(a, async (tx) => assert.equal((await tx.request().query("SELECT affiliate_email_enabled enabled FROM dbo.UserSettings")).recordset[0].enabled, false));
    });
    await t.test("server rollback cannot return a context-bearing connection to a later user", async () => {
      let connection = "";
      await assert.rejects(withUserContext(a, async (tx) => {
        connection = await session(tx);
        await tx.request().query("SET XACT_ABORT ON; THROW 51000, 'fake server abort', 1");
      }));
      await closed(connection);
      await withUserContext(b, async (tx) => assert.deepEqual((await tx.request().query("SELECT user_id FROM dbo.UserSettings")).recordset, [{ user_id: b }]));
    });
    await t.test("invalid actor IDs are rejected before work runs", async () => {
      for (const id of ["", "not-uuid", a + "extra"]) await assert.rejects(withUserContext(id, async () => assert.fail("work must not run")), /UUID/);
    });
    t.diagnostic((await admin.request().query("SELECT @@VERSION version")).recordset[0].version);
  } finally {
    for (const [key, value] of Object.entries(originalEnv)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
    await worker?.close();
    await catalog?.close();
    await runtime?.close();
    await auth?.close();
    await db?.close();
    await admin.request().query(`IF DB_ID('${database}') IS NOT NULL BEGIN ALTER DATABASE [${database}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${database}]; END; IF SUSER_ID('${authLogin}') IS NOT NULL DROP LOGIN [${authLogin}]; IF SUSER_ID('${runtimeLogin}') IS NOT NULL DROP LOGIN [${runtimeLogin}]; IF SUSER_ID('${workerLogin}') IS NOT NULL DROP LOGIN [${workerLogin}]; IF SUSER_ID('${catalogLogin}') IS NOT NULL DROP LOGIN [${catalogLogin}];`);
    await admin.close();
  }
});
