import assert from "node:assert/strict";
import { test } from "node:test";
import { migrate } from "../../scripts/migrate.ts";

test("production migrations reject every login except app_migrator before connecting", async () => {
  const previous = process.env.NODE_ENV;
  Reflect.set(process.env, "NODE_ENV", "production");
  try {
    await assert.rejects(migrate("mssql://sa:sample@localhost/memoha"), /app_migrator/);
  } finally {
    if (previous === undefined) Reflect.deleteProperty(process.env, "NODE_ENV");
    else Reflect.set(process.env, "NODE_ENV", previous);
  }
});
