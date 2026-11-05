import { NextResponse } from "next/server";
import { requireUser } from "../../../server/auth/require-user.ts";
import { createRelativeService, listRelativesService } from "../../../features/relationships/service.ts";

export async function GET(request: Request) {
  try {
    const actor = await requireUser(request.headers);
    const { searchParams } = new URL(request.url);
    const group = searchParams.get("group") || undefined;
    const groupId = searchParams.get("groupId") || undefined;
    const relatives = await listRelativesService(actor.userId, { group, groupId });
    return NextResponse.json({ items: relatives });
  } catch (err: any) {
    const status = err.statusCode || (err.message?.includes("đăng nhập") ? 401 : 500);
    return NextResponse.json({ message: err.message || "Lỗi lấy danh sách người thân." }, { status });
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireUser(request.headers);
    const body = await request.json();
    const relative = await createRelativeService(actor.userId, body);
    return NextResponse.json(relative, { status: 201 });
  } catch (err: any) {
    const status = err.statusCode || 400;
    return NextResponse.json({ message: err.message || "Dữ liệu không hợp lệ." }, { status });
  }
}
