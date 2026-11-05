import { pathToFileURL } from "node:url";
import sql from "mssql";
import { databaseConfig } from "../src/server/db/pools.ts";

export async function provisionLocalDatabase(adminUrl: string, authUrl: string, crmUrl: string, workerUrl: string, catalogUrl: string): Promise<void> {
  const admin = databaseConfig(adminUrl);
  const identities = [databaseConfig(authUrl), databaseConfig(crmUrl), databaseConfig(workerUrl), databaseConfig(catalogUrl)];
  if (process.env.NODE_ENV === "production" || !["127.0.0.1", "localhost"].includes(admin.server) || admin.user?.toLowerCase() !== "sa") {
    throw new Error("Provisioning requires local SA and is forbidden in production");
  }
  if (new Set(identities.map(identity => identity.user!.toLowerCase())).size !== identities.length) throw new Error("Application roles need different logins");
  for (const identity of identities) {
    if (identity.server !== admin.server || identity.port !== admin.port || identity.database !== admin.database ||
        !/^[a-zA-Z][a-zA-Z0-9_]{0,127}$/.test(identity.user!) || identity.user!.toLowerCase() === "sa" ||
        identity.password!.length > 128) throw new Error("Invalid local application identity");
  }
  const pool = new sql.ConnectionPool(admin);
  try {
    await pool.connect();
    for (const [index, identity] of identities.entries()) {
      await pool.request().input("login", sql.NVarChar(128), identity.user)
        .input("password", sql.NVarChar(128), identity.password)
        .input("role", sql.NVarChar(128), ["memoha_auth", "memoha_runtime", "memoha_worker", "memoha_catalog"][index])
        .query(`
          IF EXISTS (SELECT 1 FROM sys.server_role_members WHERE member_principal_id=SUSER_ID(@login))
            THROW 51000, 'Application login must not have server roles', 1;
          IF EXISTS (SELECT 1 FROM sys.server_permissions WHERE grantee_principal_id=SUSER_ID(@login) AND permission_name<>'CONNECT SQL')
            THROW 51000, 'Application login has unexpected server permissions', 1;
          IF DATABASE_PRINCIPAL_ID(@role) IS NULL
            THROW 51000, 'Run migrations before provisioning', 1;
          DECLARE @statement nvarchar(max);
          IF SUSER_ID(@login) IS NULL
          BEGIN
            SET @statement=N'CREATE LOGIN '+QUOTENAME(@login)+N' WITH PASSWORD='+QUOTENAME(@password,'''')+N', CHECK_POLICY=ON';
            EXEC(@statement);
          END;
          IF USER_ID(@login) IS NULL
          BEGIN
            SET @statement=N'CREATE USER '+QUOTENAME(@login)+N' FOR LOGIN '+QUOTENAME(@login);
            EXEC(@statement);
          END;
          IF EXISTS (SELECT 1 FROM sys.database_principals WHERE name=@login AND sid<>SUSER_SID(@login))
            THROW 51000, 'Application user maps to a different login', 1;
          IF EXISTS (SELECT 1 FROM sys.objects WHERE principal_id=USER_ID(@login))
            OR EXISTS (SELECT 1 FROM sys.schemas WHERE principal_id=USER_ID(@login))
            OR EXISTS (SELECT 1 FROM sys.database_principals WHERE owning_principal_id=USER_ID(@login))
            THROW 51000, 'Application user owns database securables', 1;
          IF EXISTS (SELECT 1 FROM sys.database_role_members m JOIN sys.database_principals r ON r.principal_id=m.role_principal_id WHERE m.member_principal_id=USER_ID(@login) AND r.name<>@role)
            THROW 51000, 'Application user has unexpected database roles', 1;
          IF EXISTS (
            SELECT 1
            FROM sys.database_permissions p
            WHERE p.grantee_principal_id=USER_ID(@login)
              AND p.permission_name<>'CONNECT'
              AND NOT (
                @login=N'app_catalog'
                AND p.class=1
                AND p.major_id=OBJECT_ID(N'dbo.usp_CheckCatalogGiftInUse',N'P')
                AND p.minor_id=0
                AND p.permission_name=N'EXECUTE'
                AND p.state=N'G'
              )
          )
            THROW 51000, 'Application user has unexpected database permissions', 1;
          IF IS_ROLEMEMBER(@role,@login) <> 1
          BEGIN
            SET @statement=N'ALTER ROLE '+QUOTENAME(@role)+N' ADD MEMBER '+QUOTENAME(@login);
            EXEC(@statement);
          END;
        `);
    }
  } finally {
    await pool.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { MIGRATION_DATABASE_URL, AUTH_DATABASE_URL, CRM_DATABASE_URL, WORKER_DATABASE_URL, CATALOG_DATABASE_URL } = process.env;
    if (!MIGRATION_DATABASE_URL || !AUTH_DATABASE_URL || !CRM_DATABASE_URL || !WORKER_DATABASE_URL || !CATALOG_DATABASE_URL) throw new Error("Missing local database URLs");
    await provisionLocalDatabase(MIGRATION_DATABASE_URL, AUTH_DATABASE_URL, CRM_DATABASE_URL, WORKER_DATABASE_URL, CATALOG_DATABASE_URL);
    console.log("Local database identities provisioned");
  } catch {
    console.error("Local provisioning failed; verify local URLs, credentials, migration roles and login privileges");
    process.exitCode = 1;
  }
}
