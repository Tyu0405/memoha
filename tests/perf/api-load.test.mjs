import assert from "node:assert/strict";
import { test } from "node:test";
import { apiPaths, parseSessions, percentile95, runLoad, sessionsRequired } from "./api-load.mjs";

test("load runner requires 20 distinct authenticated-session records", () => {
  const sessions = Array.from({ length: 20 }, (_, index) => ({ userId: String(index), cookie: `session=${index}` }));
  assert.throws(() => parseSessions(JSON.stringify(sessions.slice(1))), /exactly 20/);
  assert.throws(() => parseSessions(JSON.stringify(sessions.map(session => ({ ...session, userId: "same" })))), /exactly 20/);
  assert.equal(parseSessions(JSON.stringify(sessions)).length, sessionsRequired);
});

test("p95 uses nearest-rank percentile", () => {
  assert.equal(percentile95(Array.from({ length: 20 }, (_, index) => index + 1)), 19);
});

test("load runner runs 20 concurrent sessions and fails a slow endpoint", async () => {
  const sessions = Array.from({ length: 20 }, (_, index) => ({ userId: String(index), cookie: `session=${index}` }));
  let active = 0;
  let peak = 0;
  const report = await runLoad({ baseUrl: "http://localhost:3000", sessions, rounds: 1, thresholdMs: 800, fetchImpl: async url => {
    active++;
    peak = Math.max(peak, active);
    await new Promise(resolve => setTimeout(resolve, 1));
    active--;
    return { ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(0) };
  } });
  assert.equal(peak, 20);
  assert.equal(report.requestsPerEndpoint, 20);
  await assert.rejects(runLoad({ baseUrl: "http://localhost:3000", sessions, rounds: 1, thresholdMs: 1, fetchImpl: async () => {
    await new Promise(resolve => setTimeout(resolve, 5));
    return { ok: true, status: 200, arrayBuffer: async () => new Promise(resolve => setTimeout(() => resolve(new ArrayBuffer(0)), 5)) };
  } }), error => error.report && Object.values(error.report.p95Ms).some(value => value > 1));
});
