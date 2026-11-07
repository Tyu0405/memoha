import { NextResponse } from "next/server";
import { requireCatalogAdmin } from "../../server/auth/require-user.ts";

export function fail(code: string, message: string, status = 400) {
  return NextResponse.json({ error: { code, message } }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function guard(request: Request) {
  try {
    await requireCatalogAdmin(request.headers);
    if (request.method !== "GET") {
      const origin = request.headers.get("origin");
      if (origin && new URL(origin).host !== new URL(request.url).host) return fail("FORBIDDEN", "Origin không hợp lệ.", 403);
    }
    return null;
  } catch (error: any) {
    return fail(error?.status === "UNAUTHORIZED" ? "UNAUTHENTICATED" : "FORBIDDEN", "Không có quyền quản lý danh mục.", error?.status === "UNAUTHORIZED" ? 401 : 403);
  }
}

export function apiError(error: unknown) {
  const status = Number((error as any)?.statusCode) || 400;
  const code = status === 409 ? "CONFLICT" : status === 404 ? "NOT_FOUND" : status === 502 ? "UPSTREAM_UNAVAILABLE" : status === 504 ? "UPSTREAM_TIMEOUT" : "VALIDATION_ERROR";
  return fail(code, status >= 500 ? "Dịch vụ tạm thời không khả dụng." : String((error as Error)?.message || "Dữ liệu không hợp lệ."), status);
}
