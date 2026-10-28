const patterns = [
  ["note", /\bnote\b\s*[:=]/i],
  ["taboo", /\btaboo\b/i],
  ["token", /\b(?:access[_-]?token|refresh[_-]?token|reset[_-]?token|token)\s*[:=]/i],
  ["affiliate_query", /[?&](?:aff(?:iliate)?[_-]?(?:id|sub|click)|clickid)=/i],
];

export function scanLogs(logs) {
  return [...new Set(patterns.filter(([, pattern]) => pattern.test(logs)).map(([name]) => name))];
}
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";


if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const findings = scanLogs(await readFile(process.argv[2] || "tests/fixtures/logs/safe.ndjson", "utf8"));
  if (findings.length) {
    process.stderr.write(`Sensitive log markers found: ${findings.join(", ")}\n`);
    process.exitCode = 1;
  } else process.stdout.write("No configured sensitive log markers found.\n");
}
