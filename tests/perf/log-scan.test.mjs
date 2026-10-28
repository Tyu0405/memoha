import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { scanLogs } from "./log-scan.mjs";

test("safe operational logs pass the sensitive-data scan", async () => {
  const safe = await readFile("tests/fixtures/logs/safe.ndjson", "utf8");
  assert.deepEqual(scanLogs(safe), []);
});

test("notes, TABOO, tokens and affiliate query strings are reported", async () => {
  const unsafe = await readFile("tests/fixtures/logs/unsafe.ndjson", "utf8");
  assert.deepEqual(scanLogs(unsafe).sort(), ["affiliate_query", "note", "taboo", "token"].sort());
});
