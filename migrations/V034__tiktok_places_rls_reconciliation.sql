-- V034__tiktok_places_rls_reconciliation.sql
-- Codifies dbo.UserPlaceAccess and reconciles dbo.TenantPolicy on dbo.UserPlaces
-- Allows Catalog Admins (SESSION_CONTEXT catalog_admin_id) to inspect submissions in dbo.ListUserPlaceSubmissions
-- while maintaining tenant isolation for regular users (SESSION_CONTEXT user_id).

-- 1. Detach existing predicates on dbo.UserPlaces from dbo.TenantPolicy so the schemabound function can be updated
IF EXISTS (
  SELECT 1 FROM sys.security_predicates
  WHERE target_object_id = OBJECT_ID(N'dbo.UserPlaces')
    AND predicate_type = 0
)
BEGIN
  EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy DROP FILTER PREDICATE ON dbo.UserPlaces');
END;

IF EXISTS (
  SELECT 1 FROM sys.security_predicates
  WHERE target_object_id = OBJECT_ID(N'dbo.UserPlaces')
    AND predicate_type = 1
    AND operation = 1
)
BEGIN
  EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy DROP BLOCK PREDICATE ON dbo.UserPlaces AFTER INSERT');
END;

IF EXISTS (
  SELECT 1 FROM sys.security_predicates
  WHERE target_object_id = OBJECT_ID(N'dbo.UserPlaces')
    AND predicate_type = 1
    AND operation = 2
)
BEGIN
  EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy DROP BLOCK PREDICATE ON dbo.UserPlaces AFTER UPDATE');
END;

-- 2. Create or Alter dbo.UserPlaceAccess inline TVF (schemabound)
EXEC(N'CREATE OR ALTER FUNCTION dbo.UserPlaceAccess(@user_id varchar(36))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
  SELECT 1 AS allowed
  WHERE (@user_id = CONVERT(varchar(36), TRY_CONVERT(uniqueidentifier, TRY_CONVERT(nvarchar(4000), SESSION_CONTEXT(N''user_id''))))
         AND DATALENGTH(TRY_CONVERT(nvarchar(4000), SESSION_CONTEXT(N''user_id''))) = 72)
     OR (TRY_CONVERT(uniqueidentifier, TRY_CONVERT(nvarchar(4000), SESSION_CONTEXT(N''catalog_admin_id''))) IS NOT NULL)');

-- 3. Re-attach UserPlaces to dbo.TenantPolicy (FILTER + BLOCK AFTER INSERT + BLOCK AFTER UPDATE)
IF NOT EXISTS (
  SELECT 1 FROM sys.security_predicates
  WHERE target_object_id = OBJECT_ID(N'dbo.UserPlaces')
    AND predicate_type = 0
)
BEGIN
  EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy ADD FILTER PREDICATE dbo.UserPlaceAccess(user_id) ON dbo.UserPlaces');
END;

IF NOT EXISTS (
  SELECT 1 FROM sys.security_predicates
  WHERE target_object_id = OBJECT_ID(N'dbo.UserPlaces')
    AND predicate_type = 1
    AND operation = 1
)
BEGIN
  EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy ADD BLOCK PREDICATE dbo.UserPlaceAccess(user_id) ON dbo.UserPlaces AFTER INSERT');
END;

IF NOT EXISTS (
  SELECT 1 FROM sys.security_predicates
  WHERE target_object_id = OBJECT_ID(N'dbo.UserPlaces')
    AND predicate_type = 1
    AND operation = 2
)
BEGIN
  EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy ADD BLOCK PREDICATE dbo.UserPlaceAccess(user_id) ON dbo.UserPlaces AFTER UPDATE');
END;

-- 4. Table Grants & Denies (Idempotent)
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.UserPlaces TO memoha_runtime;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.UserPlaces TO memoha_auth, memoha_catalog, memoha_worker;
