CREATE ROLE memoha_auth AUTHORIZATION dbo;
CREATE ROLE memoha_runtime AUTHORIZATION dbo;

CREATE TABLE dbo.UserSettings (
  user_id varchar(36) NOT NULL PRIMARY KEY REFERENCES dbo.[user](id),
  service_reminders_enabled bit NOT NULL DEFAULT 0,
  affiliate_personalization_enabled bit NOT NULL DEFAULT 0,
  affiliate_email_enabled bit NOT NULL DEFAULT 0,
  updated_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME()
);
CREATE TABLE dbo.ConsentRecords (
  consent_id uniqueidentifier NOT NULL PRIMARY KEY DEFAULT NEWID(),
  user_id varchar(36) NOT NULL REFERENCES dbo.[user](id),
  purpose varchar(64) NOT NULL,
  policy_version varchar(64) NOT NULL,
  status varchar(16) NOT NULL CHECK (status IN ('GRANTED','WITHDRAWN')),
  captured_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  withdrawn_at datetime2(3) NULL,
  evidence_minimal nvarchar(1000) NULL
);
CREATE INDEX IX_ConsentRecords_user_id ON dbo.ConsentRecords(user_id);

-- Dynamic batch lets CREATE FUNCTION be the first statement without client-side GO parsing.
EXEC(N'CREATE FUNCTION dbo.TenantAccess(@user_id varchar(36))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
  SELECT 1 AS allowed
  WHERE @user_id = CONVERT(varchar(36), TRY_CONVERT(uniqueidentifier, TRY_CONVERT(nvarchar(4000), SESSION_CONTEXT(N''user_id''))))
    AND DATALENGTH(TRY_CONVERT(nvarchar(4000), SESSION_CONTEXT(N''user_id''))) = 72');

-- Every tenant table must have a filter plus INSERT/UPDATE block predicates.
EXEC(N'CREATE SECURITY POLICY dbo.TenantPolicy
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.UserSettings,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.UserSettings AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.UserSettings AFTER UPDATE,
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.ConsentRecords,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.ConsentRecords AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.ConsentRecords AFTER UPDATE
WITH (STATE = ON, SCHEMABINDING = ON)');

GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.[user] TO memoha_auth;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.account TO memoha_auth;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.[session] TO memoha_auth;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.verification TO memoha_auth;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.rateLimit TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.[user] TO memoha_runtime;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.account TO memoha_runtime;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.[session] TO memoha_runtime;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.verification TO memoha_runtime;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.rateLimit TO memoha_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.UserSettings TO memoha_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.ConsentRecords TO memoha_runtime;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.UserSettings TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.ConsentRecords TO memoha_auth;
