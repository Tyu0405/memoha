import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { performance } from "node:perf_hooks";

export const sessionsRequired = 20;
export const apiPaths = ["/api/dashboard", "/api/relatives", "/api/events", "/api/timeline?limit=15"];

export function parseSessions(value) {
  const sessions = JSON.parse(value);
  if (!Array.isArray(sessions) || sessions.length !== sessionsRequired || sessions.some(session => typeof session.userId !== "string" || !session.userId || typeof session.cookie !== "string" || !session.cookie.includes("=")) || new Set(sessions.map(session => session.userId)).size !== sessionsRequired) {
    throw new Error(`Expected exactly ${sessionsRequired} authenticated sessions with cookie values`);
  }
  return sessions;
}

export function percentile95(values) {
  if (!values.length) throw new Error("At least one sample is required");
  return [...values].sort((a, b) => a - b)[Math.ceil(values.length * 0.95) - 1];
}

export async function runLoad({ baseUrl, sessions, rounds = 5, thresholdMs = 800, fetchImpl = fetch }) {
  assert.equal(sessions.length, sessionsRequired);
  const samples = Object.fromEntries(apiPaths.map(path => [path, []]));
  const failures = [];
  for (let round = 0; round < rounds; round++) {
    await Promise.all(sessions.map(async session => {
      for (const path of apiPaths) {
        const start = performance.now();
        try {
          const response = await fetchImpl(new URL(path, baseUrl), { headers: { cookie: session.cookie } });
          await response.arrayBuffer();
          const duration = performance.now() - start;
          if (!response.ok) failures.push(`${path}: HTTP ${response.status}`);
          else samples[path].push(duration);
        } catch (error) {
          failures.push(`${path}: ${error instanceof Error ? error.name : "request failed"}`);
        }
      }
    }));
  }
  const p95 = Object.fromEntries(Object.entries(samples).map(([path, values]) => [path, Math.round(percentile95(values))]));
  const report = { baseUrl: new URL(baseUrl).origin, sessions: sessions.length, rounds, requestsPerEndpoint: sessions.length * rounds, thresholdMs, p95Ms: p95, failures };
  if (failures.length || Object.values(p95).some(value => value > thresholdMs)) {
    const error = new Error("API load acceptance failed");
    error.report = report;
    throw error;
  }
  return report;
}

async function main() {
  const file = process.env.PERF_SESSIONS_FILE || ".perf-sessions.json";
  const sessions = parseSessions(await readFile(file, "utf8"));
  const report = await runLoad({
    baseUrl: process.env.PERF_BASE_URL || "http://127.0.0.1:3000",
    sessions,
    rounds: Number(process.env.PERF_ROUNDS || 5),
    thresholdMs: Number(process.env.PERF_API_P95_MS || 800),
  });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { await main(); }
  catch (error) {
    if (error?.report) process.stderr.write(`${JSON.stringify(error.report, null, 2)}\n`);
    else process.stderr.write(`${error instanceof Error ? error.message : "Load test failed"}\n`);
    process.exitCode = 1;
  }
}
