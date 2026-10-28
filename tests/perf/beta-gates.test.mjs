import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { checkReleaseGates } from "./beta-gates.mjs";

test("public release remains blocked while gates are open or evidence is missing", async () => {
  const gates = JSON.parse(await readFile("docs/reports/beta-gates.json", "utf8"));
  const result = checkReleaseGates(gates);
  assert.equal(result.ready, false);
  assert.deepEqual(result.blockers, ["G-01", "G-02", "G-03", "G-04", "G-05", "G-06", "G-07", "G-08"]);
});

test("a gate marked PASS without evidence still blocks public release", () => {
  const gates = [{ id: "G-01", status: "PASS", evidence: "" }];
  assert.equal(checkReleaseGates(gates).ready, false);
  assert.ok(checkReleaseGates(gates).blockers.includes("G-01"));
});

test("all eight gates need an owner, check date and evidence before release", () => {
  const gates = Array.from({ length: 8 }, (_, index) => ({ id: `G-0${index + 1}`, status: "PASS", owner: "reviewer", checkedAt: "2026-10-28", evidence: "docs/evidence.md" }));
  assert.deepEqual(checkReleaseGates(gates), { ready: true, blockers: [] });
});
