import { APIError } from "better-auth/api";
import { getAuth } from "./auth.ts";

export type ActiveRole = "USER" | "CATALOG_ADMIN";

export async function requireActiveActor(headers: Headers): Promise<{
  userId: string; role: ActiveRole; name: string; email: string; image: string | null; emailVerified: boolean; createdAt: Date;
}> {
  const session = await getAuth().api.getSession({ headers, query: { disableCookieCache: true } });
  if (!session) throw new APIError("UNAUTHORIZED", { message: "Vui lòng đăng nhập." });
  if (!session.user.emailVerified || session.user.account_status !== "ACTIVE" || !["USER", "CATALOG_ADMIN"].includes(session.user.app_role)) {
    throw new APIError("FORBIDDEN", { message: "Tài khoản chưa có quyền truy cập." });
  }
  return {
    userId: session.user.id, role: session.user.app_role as ActiveRole,
    name: session.user.name, email: session.user.email, image: session.user.image || null,
    emailVerified: Boolean(session.user.emailVerified), createdAt: new Date(session.user.createdAt),
  };
}

async function requireActor<R extends "USER" | "CATALOG_ADMIN">(headers: Headers, role: R): Promise<{ userId: string; role: R }> {
  const actor = await requireActiveActor(headers);
  if (actor.role !== role) throw new APIError("FORBIDDEN", { message: "Tài khoản chưa có quyền truy cập." });
  return { userId: actor.userId, role };
}
export function requireUser(headers: Headers): Promise<{ userId: string; role: "USER" }> { return requireActor(headers, "USER"); }
export function requireCatalogAdmin(headers: Headers): Promise<{ userId: string; role: "CATALOG_ADMIN" }> { return requireActor(headers, "CATALOG_ADMIN"); }
