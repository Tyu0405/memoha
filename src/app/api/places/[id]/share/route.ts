import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "../../../../../server/auth/require-user.ts";
import { submitUserPlace, PlaceServiceError } from "../../../../../features/places/service.ts";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const actor = await requireUser(request.headers);
    const ifMatch = request.headers.get("if-match");
    if (!ifMatch) {
      return NextResponse.json(
        { error: { code: "PRECONDITION_REQUIRED", message: "Yêu cầu header If-Match để tránh xung đột ghi đè." } },
        { status: 428 }
      );
    }

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: { code: "INVALID_JSON", message: "Payload JSON không hợp lệ." } }, { status: 400 });
    }

    const item = await submitUserPlace(actor.userId, id, body, ifMatch);
    return NextResponse.json({ item }, {
      status: 200,
      headers: { ETag: `"${item.version}"` },
    });
  } catch (err: any) {
    if (err.statusCode === 401 || err.message === "Vui lòng đăng nhập.") {
      return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Vui lòng đăng nhập." } }, { status: 401 });
    }
    if (err.statusCode === 403) {
      return NextResponse.json({ error: { code: "FORBIDDEN", message: "Tài khoản chưa có quyền truy cập." } }, { status: 403 });
    }
    if (err instanceof PlaceServiceError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.status });
    }
    return NextResponse.json({ error: { code: "INTERNAL_ERROR", message: "Đã có lỗi xảy ra." } }, { status: 500 });
  }
}
