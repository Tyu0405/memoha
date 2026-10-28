import assert from "node:assert/strict";
import { test } from "node:test";
import { assertSyntheticAccounts } from "./cleanup-guard.mjs";

const sessions = Array.from({ length: 20 }, (_, index) => ({ userId: `abcdefab-0000-0000-0000-${String(index + 1).padStart(12, "0")}` }));
const users = sessions.map(({ userId }) => ({ id: userId, email: `memoha-perf-${userId}@example.test` }));

test("cleanup accepts only the complete set of generated performance accounts", () => {
  assert.equal(assertSyntheticAccounts(sessions, users), true);
  assert.equal(assertSyntheticAccounts(sessions, users.map(user => ({ ...user, id: user.id.toUpperCase() }))), true);
  assert.throws(() => assertSyntheticAccounts(sessions, users.slice(1)), /refusing to delete/);
  assert.throws(() => assertSyntheticAccounts(sessions, users.map((user, index) => index ? user : { ...user, email: "owner@example.test" })), /refusing to delete/);
});
