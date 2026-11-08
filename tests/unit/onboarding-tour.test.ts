import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import {
  isValidTourStatus,
  isAllowedTourOrigin,
  getOnboardingTourStatus,
  updateOnboardingTourStatus,
} from "../../src/features/onboarding-tour/index.ts";
import {
  PATCH,
  handleRouteError,
  validateTourRequestBody,
} from "../../src/app/api/settings/onboarding-tour/route.ts";
import { exportTables } from "../../src/features/account/export-types.ts";

test("isValidTourStatus validates status enum correctly", () => {
  assert.equal(isValidTourStatus("NOT_STARTED"), true);
  assert.equal(isValidTourStatus("COMPLETED"), true);
  assert.equal(isValidTourStatus("SKIPPED"), true);

  assert.equal(isValidTourStatus("not_started"), false);
  assert.equal(isValidTourStatus("completed"), false);
  assert.equal(isValidTourStatus("PENDING"), false);
  assert.equal(isValidTourStatus("IN_PROGRESS"), false);
  assert.equal(isValidTourStatus(""), false);
  assert.equal(isValidTourStatus(null), false);
  assert.equal(isValidTourStatus(undefined), false);
  assert.equal(isValidTourStatus(123), false);
  assert.equal(isValidTourStatus({}), false);
  assert.equal(isValidTourStatus(["COMPLETED"]), false);
});

test("validateTourRequestBody enforces single-property strict schema", () => {
  assert.deepEqual(validateTourRequestBody({ status: "COMPLETED" }), { valid: true, status: "COMPLETED" });
  assert.deepEqual(validateTourRequestBody({ status: "SKIPPED" }), { valid: true, status: "SKIPPED" });
  assert.deepEqual(validateTourRequestBody({ status: "NOT_STARTED" }), { valid: true, status: "NOT_STARTED" });

  assert.deepEqual(validateTourRequestBody(null), { valid: false });
  assert.deepEqual(validateTourRequestBody(undefined), { valid: false });
  assert.deepEqual(validateTourRequestBody([]), { valid: false });
  assert.deepEqual(validateTourRequestBody({ status: "COMPLETED", extra: true }), { valid: false });
  assert.deepEqual(validateTourRequestBody({ status: "INVALID" }), { valid: false });
  assert.deepEqual(validateTourRequestBody({ other: "COMPLETED" }), { valid: false });
  assert.deepEqual(validateTourRequestBody("COMPLETED"), { valid: false });
});

test("isAllowedTourOrigin validates origins properly", () => {
  const originalEnv = process.env.BETTER_AUTH_URL;
  try {
    process.env.BETTER_AUTH_URL = "http://localhost:3001";

    // Matching configured origin
    const validReq = new Request("http://localhost:3001/api/settings/onboarding-tour", {
      method: "PATCH",
      headers: { origin: "http://localhost:3001" },
    });
    assert.equal(isAllowedTourOrigin(validReq), true);

    // Missing origin
    const noOriginReq = new Request("http://localhost:3001/api/settings/onboarding-tour", {
      method: "PATCH",
    });
    assert.equal(isAllowedTourOrigin(noOriginReq), false);

    // Cross origin
    const crossOriginReq = new Request("http://localhost:3001/api/settings/onboarding-tour", {
      method: "PATCH",
      headers: { origin: "https://evil.com" },
    });
    assert.equal(isAllowedTourOrigin(crossOriginReq), false);

    // Malformed origin
    const malformedReq = new Request("http://localhost:3001/api/settings/onboarding-tour", {
      method: "PATCH",
      headers: { origin: "not-a-url" },
    });
    assert.equal(isAllowedTourOrigin(malformedReq), false);
  } finally {
    process.env.BETTER_AUTH_URL = originalEnv;
  }
});

test("handleRouteError maps 401, 403, and 500 error formats correctly", async () => {
  // 401 unauthenticated
  const err401 = { status: "UNAUTHORIZED", statusCode: 401, message: "Vui lòng đăng nhập." };
  const res401 = handleRouteError(err401);
  assert.equal(res401.status, 401);
  assert.equal(res401.headers.get("cache-control"), "no-store, private");
  const json401 = await res401.json();
  assert.deepEqual(json401, {
    error: { code: "UNAUTHENTICATED", message: "Vui lòng đăng nhập." },
    message: "Vui lòng đăng nhập.",
  });

  // 403 forbidden
  const err403 = { status: "FORBIDDEN", statusCode: 403, message: "Tài khoản chưa có quyền truy cập." };
  const res403 = handleRouteError(err403);
  assert.equal(res403.status, 403);
  const json403 = await res403.json();
  assert.deepEqual(json403, {
    error: { code: "FORBIDDEN", message: "Tài khoản chưa có quyền truy cập." },
    message: "Tài khoản chưa có quyền truy cập.",
  });

  // 500 internal / database error
  const err500 = new Error("Database timeout or schema error");
  const res500 = handleRouteError(err500);
  assert.equal(res500.status, 500);
  const json500 = await res500.json();
  assert.deepEqual(json500, {
    error: { code: "TOUR_STATE_UNAVAILABLE", message: "Không thể lưu hoặc tải trạng thái hướng dẫn. Vui lòng thử lại." },
    message: "Không thể lưu hoặc tải trạng thái hướng dẫn. Vui lòng thử lại.",
  });
});

test("getOnboardingTourStatus returns record when exists or defaults to NOT_STARTED", async () => {
  // Case 1: Existing record
  const mockDate = new Date("2026-11-08T18:00:00.000Z");
  const fakeTxExists = {
    request: () => ({
      input: () => ({
        query: async () => ({
          recordset: [
            {
              onboarding_tour_status: "COMPLETED",
              onboarding_tour_updated_at: mockDate,
            },
          ],
        }),
      }),
    }),
  } as any;

  const res1 = await getOnboardingTourStatus(fakeTxExists, "test-user-id");
  assert.deepEqual(res1, {
    status: "COMPLETED",
    updatedAt: mockDate.toISOString(),
  });

  // Case 2: Record does not exist -> fallback NOT_STARTED, null
  const fakeTxEmpty = {
    request: () => ({
      input: () => ({
        query: async () => ({ recordset: [] }),
      }),
    }),
  } as any;

  const res2 = await getOnboardingTourStatus(fakeTxEmpty, "test-user-id");
  assert.deepEqual(res2, {
    status: "NOT_STARTED",
    updatedAt: null,
  });
});

test("updateOnboardingTourStatus executes upsert and preserves idempotent timestamp", async () => {
  let executedQuery = "";
  const params: Record<string, unknown> = {};

  const mockDate = new Date("2026-11-08T18:15:00.000Z");
  const fakeTx = {
    request: () => {
      const req = {
        input: (key: string, val: unknown) => {
          params[key] = val;
          return req;
        },
        query: async (sqlText: string) => {
          executedQuery = sqlText;
          return {
            recordset: [
              {
                onboarding_tour_status: params.status,
                onboarding_tour_updated_at: mockDate,
              },
            ],
          };
        },
      };
      return req;
    },
  } as any;

  const result = await updateOnboardingTourStatus(fakeTx, "11111111-2222-3333-4444-555555555555", "SKIPPED");
  assert.deepEqual(result, {
    status: "SKIPPED",
    updatedAt: mockDate.toISOString(),
  });

  assert.equal(params.userId, "11111111-2222-3333-4444-555555555555");
  assert.equal(params.status, "SKIPPED");

  // Verify SQL semantics for idempotent timestamp and privacy preservation
  assert.ok(executedQuery.includes("UPDLOCK,HOLDLOCK"), "Query must lock range on PK to prevent race");
  assert.ok(executedQuery.includes("INSERT dbo.UserSettings(user_id) VALUES(@userId);"), "Insert missing row with default privacy flags = 0");
  assert.ok(executedQuery.includes("onboarding_tour_status<>@status"), "Must not bump timestamp if status unchanged");
});

test("PATCH /api/settings/onboarding-tour rejects cross-origin and missing origin with 403", async () => {
  const originalEnv = process.env.BETTER_AUTH_URL;
  try {
    process.env.BETTER_AUTH_URL = "http://localhost:3001";

    // Missing origin
    const noOriginReq = new Request("http://localhost:3001/api/settings/onboarding-tour", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: "COMPLETED" }),
    });
    const resNoOrigin = await PATCH(noOriginReq);
    assert.equal(resNoOrigin.status, 403);
    assert.equal(resNoOrigin.headers.get("cache-control"), "no-store, private");
    const bodyNoOrigin = await resNoOrigin.json();
    assert.deepEqual(bodyNoOrigin, {
      error: { code: "FORBIDDEN", message: "Yêu cầu không cùng nguồn." },
      message: "Yêu cầu không cùng nguồn.",
    });

    // Cross origin
    const crossReq = new Request("http://localhost:3001/api/settings/onboarding-tour", {
      method: "PATCH",
      headers: { origin: "https://malicious-site.com", "content-type": "application/json" },
      body: JSON.stringify({ status: "COMPLETED" }),
    });
    const resCross = await PATCH(crossReq);
    assert.equal(resCross.status, 403);
    const bodyCross = await resCross.json();
    assert.deepEqual(bodyCross, {
      error: { code: "FORBIDDEN", message: "Yêu cầu không cùng nguồn." },
      message: "Yêu cầu không cùng nguồn.",
    });
  } finally {
    process.env.BETTER_AUTH_URL = originalEnv;
  }
});

test("export.ts queries.settings exports onboarding_tour_status and onboarding_tour_updated_at", async () => {
  const exportSrc = await readFile(new URL("../../src/features/account/export.ts", import.meta.url), "utf8");
  assert.ok(
    exportSrc.includes("onboarding_tour_status,onboarding_tour_updated_at"),
    "export.ts settings query must project onboarding_tour_status and onboarding_tour_updated_at"
  );
  assert.ok(exportTables.includes("settings"), "settings must be in exportTables");
});

test("V032 migration SQL complies with idempotency, RLS session context and check constraints", async () => {
  const v032Src = await readFile(new URL("../../migrations/V032__onboarding_guided_tour.sql", import.meta.url), "utf8");

  assert.ok(v032Src.includes("onboarding_tour_status varchar(16) NOT NULL"), "Must add onboarding_tour_status");
  assert.ok(v032Src.includes("onboarding_tour_updated_at datetime2(3) NULL"), "Must add onboarding_tour_updated_at");
  assert.ok(v032Src.includes("CK_UserSettings_OnboardingTourStatus"), "Must add CK constraint");
  assert.ok(v032Src.includes("''NOT_STARTED'',''COMPLETED'',''SKIPPED''"), "Constraint must allow exactly 3 states");

  // Check RLS backfill
  assert.ok(v032Src.includes("sp_set_session_context @key = N'user_id'"), "Cursor must set tenant session context per user");
  assert.ok(v032Src.includes("onboarding_tour_status=''SKIPPED''"), "Existing users must backfill to SKIPPED");
  assert.ok(v032Src.includes("onboarding_tour_updated_at=NULL"), "Backfilled timestamp must be NULL");
});
