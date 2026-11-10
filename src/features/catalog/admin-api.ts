import { NextResponse } from "next/server";
import { requireCatalogAdmin } from "../../server/auth/require-user.ts";

export function fail(code: string, message: string, status = 400) {
  return NextResponse.json({ error: { code, message } }, { status, headers: { "Cache-Control": "no-store" } });
}

function isPrivateOrLocalHost(hostWithPort: string): boolean {
  const host = hostWithPort.split(":")[0].toLowerCase();
  if (host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0" || host === "::1") return true;
  const parts = host.split(".").map(Number);
  if (parts.length === 4 && parts.every(p => !isNaN(p) && p >= 0 && p <= 255)) {
    if (parts[0] === 10) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
    if (parts[0] === 127) return true;
  }
  return false;
}

export function isAllowedMutationOrigin(request: Request): boolean {
  const rawOrigin = request.headers.get("origin");
  if (!rawOrigin) return true;
  let origin: URL;
  try { origin = new URL(rawOrigin); } catch { return false; }
  if (!["http:", "https:"].includes(origin.protocol) || origin.username || origin.password ||
      origin.pathname !== "/" || origin.search || origin.hash) return false;

  const configured = new Set<string>();
  for (const raw of [process.env.CATALOG_ALLOWED_HOSTS, process.env.BETTER_AUTH_TRUSTED_ORIGINS]) {
    for (const host of (raw || "").split(",")) {
      const trimmed = host.trim().toLowerCase();
      if (!trimmed) continue;
      try {
        const u = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
        configured.add(u.host.toLowerCase());
        configured.add(u.hostname.toLowerCase());
      } catch {
        configured.add(trimmed);
        configured.add(trimmed.split(":")[0]);
      }
    }
  }
  for (const raw of [process.env.BETTER_AUTH_URL, process.env.STAGING_ORIGIN]) {
    if (raw) {
      try {
        const u = new URL(raw);
        configured.add(u.host.toLowerCase());
        configured.add(u.hostname.toLowerCase());
      } catch {}
    }
  }

  const requestHost = new URL(request.url).host.toLowerCase();
  const forwarded = request.headers.get("x-forwarded-host")?.trim().toLowerCase();
  const host = request.headers.get("host")?.trim().toLowerCase();
  const expected = forwarded || host || requestHost;
  if (!expected || expected.includes(",")) return false;
  const originHost = origin.host.toLowerCase();
  const originHostname = origin.hostname.toLowerCase();
  const expectedHostname = expected.split(":")[0].toLowerCase();

  const isConfiguredHost = (h: string) => configured.has(h) || configured.has(h.split(":")[0]);

  if (originHost === expected || originHostname === expectedHostname) {
    return expected === requestHost || isConfiguredHost(expected) || isPrivateOrLocalHost(expected);
  }
  return expected === requestHost && (isConfiguredHost(originHost) || isPrivateOrLocalHost(originHost));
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
