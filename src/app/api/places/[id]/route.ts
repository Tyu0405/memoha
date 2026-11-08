import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "../../../../server/auth/require-user.ts";
import {
  getCatalogPlace,
  getUserPlace,
  updateUserPlace,
  submitUserPlace,
  withdrawUserPlace,
  PlaceServiceError,
} from "../../../../features/places/service.ts";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const scope = (request.nextUrl.searchParams.get("scope") || "mine").toLowerCase();

  try {
    if (scope === "catalog") {
      const item = await getCatalogPlace(id);
      if (!item) {
        return NextResponse.json({ error: { code: "NOT_FOUND", message: "Không tìm thấy địa điểm." } }, { status: 404 });
      }
      return NextResponse.json({ item }, {
        status: 200,
        headers: { ETag: `"${item.version}"` },
      });
    } else {
      const actor = await requireUser(request.headers);
      const item = await getUserPlace(actor.userId, id);
      if (!item) {
        return NextResponse.json({ error: { code: "NOT_FOUND", message: "Không tìm thấy địa điểm." } }, { status: 404 });
      }
      return NextResponse.json({ item }, {
        status: 200,
        headers: { ETag: `"${item.version}"` },
      });
    }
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

export async function PATCH(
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

    const action = (body.action || "UPDATE").toUpperCase();

    if (action === "SUBMIT") {
      const item = await submitUserPlace(actor.userId, id, body, ifMatch);
      return NextResponse.json({ item }, {
        status: 200,
        headers: { ETag: `"${item.version}"` },
      });
    }

    if (action === "WITHDRAW") {
      const res = await withdrawUserPlace(actor.userId, id, ifMatch, false);
      const item = await getUserPlace(actor.userId, id);
      return NextResponse.json({ item, ...res }, {
        status: 200,
        headers: res.version ? { ETag: `"${res.version}"` } : {},
      });
    }

    // Default action: UPDATE
    const changes = body.changes || body;
    const item = await updateUserPlace(actor.userId, id, changes, ifMatch);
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

export async function DELETE(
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

    await withdrawUserPlace(actor.userId, id, ifMatch, true);
    return new NextResponse(null, { status: 204 });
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
