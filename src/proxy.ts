import { NextRequest, NextResponse } from "next/server";
import { getAuth } from "./server/auth/auth.ts";

export async function proxy(request: NextRequest) {
  const isApi = request.nextUrl.pathname.startsWith("/api/admin/") || request.nextUrl.pathname === "/api/admin";
  try {
    const session = await getAuth().api.getSession({ headers: request.headers, query: { disableCookieCache: true } });
    if (!session) {
      if (isApi) return NextResponse.json({ code: "UNAUTHORIZED", message: "Vui lòng đăng nhập." }, { status: 401 });
      const login = new URL("/login", request.url);
      login.searchParams.set("redirect", `${request.nextUrl.pathname}${request.nextUrl.search}`);
      return NextResponse.redirect(login);
    }
    const user = session.user as typeof session.user & { app_role?: string; account_status?: string };
    if (user.emailVerified !== true || user.account_status !== "ACTIVE" || user.app_role !== "CATALOG_ADMIN") {
      if (isApi) return NextResponse.json({ code: "FORBIDDEN", message: "Bạn không có quyền quản trị." }, { status: 403 });
      return NextResponse.redirect(new URL("/home", request.url));
    }
    return NextResponse.next();
  } catch {
    return isApi
      ? NextResponse.json({ message: "Dịch vụ xác thực hiện chưa sẵn sàng." }, { status: 503 })
      : new NextResponse("Dịch vụ xác thực hiện chưa sẵn sàng.", { status: 503 });
  }
}

export const config = { matcher: ["/admin/:path*", "/api/admin/:path*"] };
