import { NextResponse } from "next/server";
import { requireCatalogAdmin } from "../../server/auth/require-user.ts";

export function fail(code: string, message: string, status = 400) {
  return NextResponse.json({ error: { code, message } }, { status, headers: { "Cache-Control": "no-store" } });
}

export function isAllowedMutationOrigin(request: Request): boolean {
  const rawOrigin = request.headers.get("origin");
  if (!rawOrigin) return true;
  let origin: URL;
  try { origin = new URL(rawOrigin); } catch { return false; }
  if (!["http:", "https:"].includes(origin.protocol) || origin.username || origin.password ||
      origin.pathname !== "/" || origin.search || origin.hash) return false;

  const configured = new Set((process.env.CATALOG_ALLOWED_HOSTS || "").split(",").map(host => host.trim().toLowerCase()).filter(Boolean));
  try { if (process.env.BETTER_AUTH_URL) configured.add(new URL(process.env.BETTER_AUTH_URL).host.toLowerCase()); }
  catch { /* invalid optional config cannot authorize an origin */ }
  const requestHost = new URL(request.url).host.toLowerCase();
  const forwarded = request.headers.get("x-forwarded-host")?.trim().toLowerCase();
  const host = request.headers.get("host")?.trim().toLowerCase();
  const expected = forwarded || host || requestHost;
  if (!expected || expected.includes(",")) return false;
  const originHost = origin.host.toLowerCase();
  if (originHost === expected) return expected === requestHost || configured.has(expected);
  return expected === requestHost && configured.has(originHost);
}

export async function guard(request: Request) {
  try {
    await requireCatalogAdmin(request.headers);
    if (request.method !== "GET") {
      if (!isAllowedMutationOrigin(request)) return fail("FORBIDDEN", "Origin không hợp lệ.", 403);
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
