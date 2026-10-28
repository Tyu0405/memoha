const required = Array.from({ length: 8 }, (_, index) => `G-0${index + 1}`);

export function checkReleaseGates(gates) {
  const entries = Array.isArray(gates) ? gates : gates?.gates;
  if (!Array.isArray(entries)) return { ready: false, blockers: required };
  const byId = new Map(entries.map(gate => [gate?.id, gate]));
  const blockers = required.filter(id => {
    const gate = byId.get(id);
    return !gate || gate.status !== "PASS" || typeof gate.owner !== "string" || !gate.owner.trim() ||
      typeof gate.checkedAt !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(gate.checkedAt) ||
      typeof gate.evidence !== "string" || !gate.evidence.trim();
  });
  return { ready: blockers.length === 0, blockers };
}
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";


if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = process.env.BETA_GATES_FILE || "docs/reports/beta-gates.json";
  const result = checkReleaseGates(JSON.parse(await readFile(file, "utf8")));
  if (!result.ready) {
    process.stderr.write(`Public release blocked by: ${result.blockers.join(", ")}\n`);
    process.exitCode = 1;
  } else process.stdout.write("All beta gates have PASS status and evidence.\n");
}
