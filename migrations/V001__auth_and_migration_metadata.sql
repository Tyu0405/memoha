-- Generated from Better Auth 1.7.14 getMigrations/compileMigrations (MSSQL, UUID IDs,
-- database rate limits, server-only additionalFields account_status and app_role).
-- Reviewed changes: Unicode display name, UTC defaults, finite status/role defaults and checks.
-- schema_migrations is bootstrapped by the runner under its application lock.
SET QUOTED_IDENTIFIER ON;

create table "user" ("id" varchar(36) not null primary key, "name" nvarchar(255) not null, "email" varchar(255) not null unique, "emailVerified" smallint not null, "image" varchar(8000), "createdAt" datetime2(3) default SYSUTCDATETIME() not null, "updatedAt" datetime2(3) default SYSUTCDATETIME() not null, "account_status" varchar(32) not null default 'PENDING_EMAIL' constraint CK_user_account_status check ("account_status" in ('PENDING_EMAIL','PENDING_CONSENT','ACTIVE','DELETION_PENDING','DISABLED')), "app_role" varchar(32) not null default 'USER' constraint CK_user_app_role check ("app_role" in ('USER','CATALOG_ADMIN')));

create table "session" ("id" varchar(36) not null primary key, "expiresAt" datetime2(3) not null, "token" varchar(255) not null unique, "createdAt" datetime2(3) default SYSUTCDATETIME() not null, "updatedAt" datetime2(3) not null, "ipAddress" varchar(8000), "userAgent" varchar(8000), "userId" varchar(36) not null references "user" ("id") on delete cascade);

create table "account" ("id" varchar(36) not null primary key, "accountId" varchar(8000) not null, "providerId" varchar(8000) not null, "userId" varchar(36) not null references "user" ("id") on delete cascade, "accessToken" varchar(8000), "refreshToken" varchar(8000), "idToken" varchar(8000), "accessTokenExpiresAt" datetime2(3), "refreshTokenExpiresAt" datetime2(3), "scope" varchar(8000), "password" varchar(8000), "createdAt" datetime2(3) default SYSUTCDATETIME() not null, "updatedAt" datetime2(3) not null);

create table "verification" ("id" varchar(36) not null primary key, "identifier" varchar(8000) not null, "value" varchar(8000) not null, "expiresAt" datetime2(3) not null, "createdAt" datetime2(3) default SYSUTCDATETIME() not null, "updatedAt" datetime2(3) default SYSUTCDATETIME() not null);

create table "rateLimit" ("id" varchar(36) not null primary key, "key" varchar(255) not null unique, "count" integer not null, "lastRequest" bigint not null);

create index "session_userId_idx" on "session" ("userId");

create index "account_userId_idx" on "account" ("userId");

create index "verification_identifier_idx" on "verification" ("identifier");