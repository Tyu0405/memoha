import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MIGRATION_PATH = path.resolve(__dirname, "../../migrations/V034__tiktok_places_rls_reconciliation.sql");

describe("V034 TikTok Places RLS Reconciliation Migration", () => {
  it("migration file exists and is readable", () => {
    assert.equal(fs.existsSync(MIGRATION_PATH), true, "V034 migration file must exist");
  });

  it("defines dbo.UserPlaceAccess with SCHEMABINDING and dual context support", () => {
    const content = fs.readFileSync(MIGRATION_PATH, "utf8");
    assert.match(content, /CREATE\s+OR\s+ALTER\s+FUNCTION\s+dbo\.UserPlaceAccess/i);
    assert.match(content, /WITH\s+SCHEMABINDING/i);
    assert.match(content, /RETURNS\s+TABLE/i);
    assert.match(content, /SESSION_CONTEXT\(N'{1,2}user_id'{1,2}\)/i);
    assert.match(content, /DATALENGTH\(TRY_CONVERT\(nvarchar\(4000\),\s*SESSION_CONTEXT\(N'{1,2}user_id'{1,2}\)\)\)\s*=\s*72/i);
    assert.match(content, /SESSION_CONTEXT\(N'{1,2}catalog_admin_id'{1,2}\)/i);
  });

  it("manages FILTER and BLOCK predicates idempotently on dbo.UserPlaces", () => {
    const content = fs.readFileSync(MIGRATION_PATH, "utf8");
    // FILTER predicate
    assert.match(content, /ALTER\s+SECURITY\s+POLICY\s+dbo\.TenantPolicy\s+ADD\s+FILTER\s+PREDICATE\s+dbo\.UserPlaceAccess\(user_id\)\s+ON\s+dbo\.UserPlaces/i);
    // BLOCK AFTER INSERT
    assert.match(content, /ALTER\s+SECURITY\s+POLICY\s+dbo\.TenantPolicy\s+ADD\s+BLOCK\s+PREDICATE\s+dbo\.UserPlaceAccess\(user_id\)\s+ON\s+dbo\.UserPlaces\s+AFTER\s+INSERT/i);
    // BLOCK AFTER UPDATE
    assert.match(content, /ALTER\s+SECURITY\s+POLICY\s+dbo\.TenantPolicy\s+ADD\s+BLOCK\s+PREDICATE\s+dbo\.UserPlaceAccess\(user_id\)\s+ON\s+dbo\.UserPlaces\s+AFTER\s+UPDATE/i);

    // Stale predicate drop guards
    assert.match(content, /DROP\s+FILTER\s+PREDICATE\s+ON\s+dbo\.UserPlaces/i);
    assert.match(content, /DROP\s+BLOCK\s+PREDICATE\s+ON\s+dbo\.UserPlaces\s+AFTER\s+INSERT/i);
    assert.match(content, /DROP\s+BLOCK\s+PREDICATE\s+ON\s+dbo\.UserPlaces\s+AFTER\s+UPDATE/i);
  });

  it("configures strict table permissions on dbo.UserPlaces", () => {
    const content = fs.readFileSync(MIGRATION_PATH, "utf8");
    assert.match(content, /GRANT\s+SELECT,\s*INSERT,\s*UPDATE,\s*DELETE\s+ON\s+dbo\.UserPlaces\s+TO\s+memoha_runtime/i);
    assert.match(content, /DENY\s+SELECT,\s*INSERT,\s*UPDATE,\s*DELETE\s+ON\s+dbo\.UserPlaces\s+TO\s+memoha_auth,\s*memoha_catalog,\s*memoha_worker/i);
  });
});
