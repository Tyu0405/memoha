import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MIGRATION_PATH = path.resolve(__dirname, "../../../migrations/V035__fix_admin_list_feedback_status.sql");

describe("NHA-117 Regression — AdminListFeedback Status Column in Output", () => {
  it("migration file V035 exists and is readable", () => {
    assert.equal(fs.existsSync(MIGRATION_PATH), true, "V035 migration file must exist");
  });

  it("V035 defines CREATE OR ALTER PROCEDURE dbo.AdminListFeedback", () => {
    const content = fs.readFileSync(MIGRATION_PATH, "utf8");
    assert.match(content, /CREATE\s+OR\s+ALTER\s+PROCEDURE\s+dbo\.AdminListFeedback/i);
    assert.match(content, /@admin_user_id\s+varchar\(36\)/i);
    assert.match(content, /WITH\s+EXECUTE\s+AS\s+OWNER/i);
  });

  it("V035 enforces active CATALOG_ADMIN requirement and RLS feedback_admin context", () => {
    const content = fs.readFileSync(MIGRATION_PATH, "utf8");
    assert.match(content, /app_role\s*=\s*'{1,2}CATALOG_ADMIN'{1,2}\s+AND\s+account_status\s*=\s*'{1,2}ACTIVE'{1,2}/i);
    assert.match(content, /EXEC\s+sys\.sp_set_session_context\s+@key\s*=\s*N'{1,2}feedback_admin'{1,2},\s*@value\s*=\s*1/i);
    assert.match(content, /EXEC\s+sys\.sp_set_session_context\s+@key\s*=\s*N'{1,2}feedback_admin'{1,2},\s*@value\s*=\s*NULL/i);
  });

  it("V035 explicitly includes status column in the first SELECT item list (fixes TS/UI filter regression)", () => {
    const content = fs.readFileSync(MIGRATION_PATH, "utf8");
    // Matches SELECT id, status, category... or SELECT ..., status, ... FROM dbo.[feedback]
    assert.match(content, /SELECT\s+id,\s*status,\s*category,\s*title,\s*userName/i, "SELECT statement must explicitly include status column");
  });

  it("V035 preserves status aggregation query and permission grant", () => {
    const content = fs.readFileSync(MIGRATION_PATH, "utf8");
    assert.match(content, /SELECT\s+status,\s*COUNT\(1\)\s+AS\s+total\s+FROM\s+dbo\.\[feedback\]\s+GROUP\s+BY\s+status/i);
    assert.match(content, /GRANT\s+EXECUTE\s+ON\s+dbo\.AdminListFeedback\s+TO\s+memoha_auth/i);
  });

  it("verifies the Kanban filter logic: missing status drops all items, present status distributes properly", () => {
    const columns = ["NEW", "IN_PROGRESS", "RESOLVED"] as const;

    // Defective item (before V035): status is undefined
    const defectiveItem = {
      id: "fb-1",
      category: "SYSTEM_BUG",
      title: "Sample feedback",
      userName: "Nhật Hoàng",
      userAvatar: null,
      createdAt: new Date().toISOString(),
      hasAttachment: false,
      hasInternalNotes: false,
      // status omitted
    };

    const defectiveCounts = Object.fromEntries(
      columns.map(c => [c, [defectiveItem].filter(i => (i as any).status === c).length])
    );
    assert.deepEqual(defectiveCounts, { NEW: 0, IN_PROGRESS: 0, RESOLVED: 0 }, "Missing status must produce 0 in all columns (reproducing the bug)");

    // Fixed item (after V035): status is present with valid DB enum
    const fixedItem = {
      ...defectiveItem,
      status: "NEW" as const,
    };

    const fixedCounts = Object.fromEntries(
      columns.map(c => [c, [fixedItem].filter(i => i.status === c).length])
    );
    assert.deepEqual(fixedCounts, { NEW: 1, IN_PROGRESS: 0, RESOLVED: 0 }, "Item with status NEW must be counted in NEW column");
  });
});
