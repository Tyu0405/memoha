import { NextResponse } from "next/server";
import { sql } from "kysely";
import { requireActiveActor } from "../../../../server/auth/require-user.ts";
import { getAuthDatabase } from "../../../../server/auth/auth.ts";

const headers = { "Cache-Control": "no-store" };

function toProfile(user: { name: string; email: string; emailVerified: boolean; role: string; createdAt: Date }) {
  return { name: user.name, email: user.email, emailVerified: user.emailVerified, appRole: user.role, createdAt: user.createdAt.toISOString() };
}

export async function GET(request: Request) {
  try {
    const actor = await requireActiveActor(request.headers);
    return NextResponse.json(toProfile(actor), { headers });
  } catch (error: any) {
    return NextResponse.json({ code: error?.statusCode === 401 ? "UNAUTHENTICATED" : "FORBIDDEN", message: error?.message || "Không thể tải hồ sơ." }, { status: error?.statusCode || 500, headers });
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requireActiveActor(request.headers);
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length !== 1 || !Object.hasOwn(body, "name")) {
      return NextResponse.json({ code: "INVALID_REQUEST", message: "Chỉ được cập nhật tên hiển thị." }, { status: 400, headers });
    }
    if (typeof body.name !== "string") return NextResponse.json({ code: "INVALID_REQUEST", message: "Tên hiển thị không hợp lệ." }, { status: 400, headers });
    const name = body.name.trim();
    if (!name) return NextResponse.json({ code: "INVALID_REQUEST", message: "Tên hiển thị không được để trống." }, { status: 400, headers });
    if (Array.from(name).length > 255) return NextResponse.json({ code: "INVALID_REQUEST", message: "Tên hiển thị không được vượt quá 255 ký tự." }, { status: 400, headers });
    const result = await sql<{ name: string; email: string; emailVerified: boolean; app_role: string; createdAt: Date }>`
      UPDATE dbo.[user] SET name=${name},updatedAt=SYSUTCDATETIME()
      OUTPUT inserted.name,inserted.email,inserted.emailVerified,inserted.app_role,inserted.createdAt
      WHERE id=${actor.userId}
    `.execute(getAuthDatabase());
    if (!result.rows.length) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Không tìm thấy hồ sơ tài khoản." }, { status: 404, headers });
    const updated = result.rows[0];
    return NextResponse.json(toProfile({ name: updated.name, email: updated.email, emailVerified: Boolean(updated.emailVerified), role: updated.app_role, createdAt: new Date(updated.createdAt) }), { headers });
  } catch (error: any) {
    return NextResponse.json({ code: error?.statusCode === 401 ? "UNAUTHENTICATED" : "INTERNAL_ERROR", message: error?.statusCode ? error.message : "Không thể cập nhật hồ sơ." }, { status: error?.statusCode || 500, headers });
  }
}
