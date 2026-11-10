import assert from "node:assert/strict";
import { test } from "node:test";
import sql from "mssql";
import { migrate, validateMigrationIdentity, validateConnectedStagingIdentity } from "../../scripts/migrate.ts";

const staging = { NODE_ENV: "production", MEMOHA_STAGING_MIGRATION: "1" } as const;
const target = "mssql://stg_migrator:example@db/memoha_staging";
const identity = { database_name: "memoha_staging", login_name: "stg_migrator", user_name: "app_migrator" };

test("staging requires explicit opt-in and the exact target tuple", () => {
  assert.equal(validateMigrationIdentity(new URL(target), staging), true);
  for (const url of [target.replace("@db/", "@localhost/"), target.replace("/memoha_staging", "/memoha"),
    target.replace("stg_migrator", "app_migrator"), target.replace("stg_migrator", "STG_MIGRATOR")]) {
    assert.throws(() => validateMigrationIdentity(new URL(url), staging), /mismatch/);
  }
  assert.throws(() => validateMigrationIdentity(new URL(target), { NODE_ENV: "production" }), /app_migrator/);
  for (const value of ["", "0", "true"]) {
    assert.throws(() => validateMigrationIdentity(new URL(target), { ...staging, MEMOHA_STAGING_MIGRATION: value }), /opt-in/);
  }
  assert.throws(() => validateMigrationIdentity(new URL(target), { ...staging, NODE_ENV: "development" }), /mismatch/);
});

test("production and ordinary development retain their previous login rules", () => {
  assert.equal(validateMigrationIdentity(new URL("mssql://app_migrator:example@db/memoha"), { NODE_ENV: "production" }), false);
  assert.equal(validateMigrationIdentity(new URL("mssql://APP_MIGRATOR:example@db/memoha"), { NODE_ENV: "production" }), false);
  assert.throws(() => validateMigrationIdentity(new URL("mssql://sa:example@db/memoha"), { NODE_ENV: "production" }), /app_migrator/);
  assert.equal(validateMigrationIdentity(new URL(target), { NODE_ENV: "development" }), false);
});

test("connected staging tuple must match every field", () => {
  assert.doesNotThrow(() => validateConnectedStagingIdentity(identity));
  assert.throws(() => validateConnectedStagingIdentity(undefined), /mismatch/);
  for (const key of ["database_name", "login_name", "user_name"] as const) {
    assert.throws(() => validateConnectedStagingIdentity({ ...identity, [key]: "wrong" }), /mismatch/);
  }
});

test("actual runner rejects connected mismatch before any applock or DDL and closes pool", async (t) => {
  const previous = { NODE_ENV: process.env.NODE_ENV, MEMOHA_STAGING_MIGRATION: process.env.MEMOHA_STAGING_MIGRATION };
  Object.assign(process.env, staging);
  let closed = false;
  const queries: string[] = [];
  t.mock.method(sql.ConnectionPool.prototype, "connect", async function (this: sql.ConnectionPool) { return this; });
  t.mock.method(sql.ConnectionPool.prototype, "request", () => ({
    query: async (query: string) => { queries.push(query); return { recordset: [{ ...identity, database_name: "wrong" }] }; },
    batch: async () => { assert.fail("No applock or DDL allowed before identity validation"); },
  }));
  t.mock.method(sql.ConnectionPool.prototype, "close", async () => { closed = true; });
  try {
    await assert.rejects(migrate(target, "000"), /Connected staging migration identity mismatch/);
    assert.equal(queries.length, 1);
    assert.match(queries[0], /DB_NAME\(\).*ORIGINAL_LOGIN\(\).*USER_NAME\(\)/);
    assert.equal(closed, true);
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});

test("actual runner accepts verified staging identity before taking the lock", async (t) => {
  const previous = { NODE_ENV: process.env.NODE_ENV, MEMOHA_STAGING_MIGRATION: process.env.MEMOHA_STAGING_MIGRATION };
  Object.assign(process.env, staging);
  const calls: string[] = [];
  t.mock.method(sql.ConnectionPool.prototype, "connect", async function (this: sql.ConnectionPool) { calls.push("connect"); return this; });
  t.mock.method(sql.ConnectionPool.prototype, "request", () => ({
    query: async (query: string) => {
      if (query.includes("ORIGINAL_LOGIN")) { calls.push("identity"); return { recordset: [identity] }; }
      calls.push("history"); return { recordset: [] };
    },
    batch: async () => { calls.push("lock"); },
  }));
  t.mock.method(sql.ConnectionPool.prototype, "close", async () => { calls.push("close"); });
  try {
    await migrate(target, "000");
    assert.deepEqual(calls, ["connect", "identity", "lock", "history", "close"]);
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});
