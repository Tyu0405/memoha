import { APIError } from "better-auth/api";
import { getAuth } from "./auth.ts";

async function requireActor<R extends "USER" | "CATALOG_ADMIN">(headers: Headers, role: R): Promise<{ userId: string; role: R }> {
  const session = await getAuth().api.getSession({ headers, query: { disableCookieCache: true } });
  if (!session) throw new APIError("UNAUTHORIZED", { message: "Vui lòng đăng nhập." });
  if (!session.user.emailVerified || session.user.account_status !== "ACTIVE" || session.user.app_role !== role) throw new APIError("FORBIDDEN", { message: "Tài khoản chưa có quyền truy cập." });
  return { userId: session.user.id, role };
}
export function requireUser(headers: Headers): Promise<{ userId: string; role: "USER" }> { return requireActor(headers, "USER"); }
export function requireCatalogAdmin(headers: Headers): Promise<{ userId: string; role: "CATALOG_ADMIN" }> { return requireActor(headers, "CATALOG_ADMIN"); }
