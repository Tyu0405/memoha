import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROUTE_PATH = path.resolve(__dirname, "../../src/app/api/catalog-gifts/route.ts");

describe("NHA-108-BUG-01: Catalog Gifts Health Filter Regression Tests", () => {
  it("route file exists and contains link health filtering", () => {
    assert.equal(fs.existsSync(ROUTE_PATH), true, "route.ts must exist");
    const content = fs.readFileSync(ROUTE_PATH, "utf8");

    // Must filter active gifts and exclude known broken or out of stock items
    assert.match(content, /is_active\s*=\s*1/i);
    assert.match(content, /link_health_status\s+NOT\s+IN\s*\(\s*'OUT_OF_STOCK'\s*,\s*'LINK_BROKEN'\s*\)/i);
  });

  it("does not hardcode specific catalog item IDs", () => {
    const content = fs.readFileSync(ROUTE_PATH, "utf8");
    // Ensure no hardcoded fake IDs
    assert.doesNotMatch(content, /C920F188/i);
    assert.doesNotMatch(content, /A0F4264E/i);
    assert.doesNotMatch(content, /E792E071/i);
  });

  it("does not prematurely restrict to only verified healthy statuses", () => {
    const content = fs.readFileSync(ROUTE_PATH, "utf8");
    // UNKNOWN and RATE_LIMITED items should not be treated as strictly verified healthy
    // and should not be filtered out by an overzealous IN ('OK', 'HEALTHY') clause.
    assert.doesNotMatch(content, /link_health_status\s+IN\s*\(\s*'(OK|HEALTHY)'/i);
  });

  it("preserves authentication, tenant context, and pagination semantics", () => {
    const content = fs.readFileSync(ROUTE_PATH, "utf8");
    assert.match(content, /requireUser\(request\.headers\)/);
    assert.match(content, /withUserContext\(user\.userId/);
    assert.match(content, /limit\s*<\s*1\s*\|\|\s*limit\s*>\s*50/);
    assert.match(content, /SELECT\s+TOP\s+\(@limit\)/i);
  });

  it("correctly partitions candidate statuses under filter logic", () => {
    // Pure logic simulation of the SQL predicate:
    // is_active = 1 AND link_health_status NOT IN ('OUT_OF_STOCK', 'LINK_BROKEN')
    const candidateItems = [
      { id: "1", is_active: 1, link_health_status: "OK", expected: true },
      { id: "2", is_active: 1, link_health_status: "HEALTHY", expected: true },
      { id: "3", is_active: 1, link_health_status: "PRICE_DRIFT", expected: true },
      { id: "4", is_active: 1, link_health_status: "UNKNOWN", expected: true },
      { id: "5", is_active: 1, link_health_status: "RATE_LIMITED", expected: true },
      { id: "6", is_active: 1, link_health_status: "OUT_OF_STOCK", expected: false },
      { id: "7", is_active: 1, link_health_status: "LINK_BROKEN", expected: false },
      { id: "8", is_active: 0, link_health_status: "OK", expected: false },
      { id: "9", is_active: 0, link_health_status: "LINK_BROKEN", expected: false },
    ];

    const isVisibleToUser = (item: { is_active: number; link_health_status: string }) => {
      const knownUnhealthy = new Set(["OUT_OF_STOCK", "LINK_BROKEN"]);
      return item.is_active === 1 && !knownUnhealthy.has(item.link_health_status);
    };

    for (const item of candidateItems) {
      assert.equal(
        isVisibleToUser(item),
        item.expected,
        `Item ${item.id} with status ${item.link_health_status} (active: ${item.is_active}) visibility mismatch`
      );
    }
  });
});
