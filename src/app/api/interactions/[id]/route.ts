import { NextResponse } from "next/server";
import { requireUser } from "../../../../server/auth/require-user.ts";
import {
  deleteInteractionService,
  getInteractionByIdService,
  updateInteractionService,
} from "../../../../features/interactions/service.ts";
import { parseIfMatchHeader } from "../../../../features/places/activity-validation.ts";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireUser(request.headers);
    const { id } = await params;
    const note = await getInteractionByIdService(actor.userId, id);
    return NextResponse.json(note, {
      headers: note.version ? { ETag: `"${note.version}"` } : undefined,
    });
  } catch (err: any) {
    if (err?.statusCode === 401 || err?.code === "UNAUTHENTICATED") {
      return NextResponse.json({ code: "UNAUTHENTICATED", message: "Chưa đăng nhập." }, { status: 401 });
    }
    const status = err.statusCode || 404;
    return NextResponse.json({ code: err.code || "PARENT_NOT_FOUND", message: err.message || "Không tìm thấy tương tác." }, { status });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireUser(request.headers);
    const { id } = await params;
    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
      return NextResponse.json({ code: "INVALID_REQUEST", message: "Dữ liệu tương tác không hợp lệ." }, { status: 400 });
    }

    const ifMatch = request.headers.get("if-match");
    if (rawBody.place !== undefined) {
      if (!ifMatch) {
        return NextResponse.json({ code: "PRECONDITION_REQUIRED", message: "Thiếu header If-Match khi cập nhật tương tác có địa điểm." }, { status: 428 });
      }
      const { token } = parseIfMatchHeader(ifMatch, "PARENT_VERSION");
      const current = await getInteractionByIdService(actor.userId, id);
      if (current.version && token.toLowerCase() !== current.version.toLowerCase()) {
        return NextResponse.json({ code: "CONCURRENCY_CONFLICT", message: "Phiên bản tương tác đã thay đổi." }, { status: 412 });
      }
    } else if (ifMatch) {
      const { token } = parseIfMatchHeader(ifMatch, "PARENT_VERSION");
      const current = await getInteractionByIdService(actor.userId, id);
      if (current.version && token.toLowerCase() !== current.version.toLowerCase()) {
        return NextResponse.json({ code: "CONCURRENCY_CONFLICT", message: "Phiên bản tương tác đã thay đổi." }, { status: 412 });
      }
    }

    const payload = {
      ...rawBody,
      relativeIds:
        rawBody.relativeIds && rawBody.relativeIds.length > 0
          ? rawBody.relativeIds
          : rawBody.relativeId
          ? [rawBody.relativeId]
          : undefined,
    };
    const note = await updateInteractionService(actor.userId, id, payload);
    return NextResponse.json(note, {
      headers: note.version ? { ETag: `"${note.version}"` } : undefined,
    });
  } catch (err: any) {
    if (err?.statusCode === 401 || err?.code === "UNAUTHENTICATED") {
      return NextResponse.json({ code: "UNAUTHENTICATED", message: "Chưa đăng nhập." }, { status: 401 });
    }
    const status = err.statusCode || 400;
    return NextResponse.json({ code: err.code || "INVALID_REQUEST", message: err.message || "Lỗi cập nhật tương tác." }, { status });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireUser(request.headers);
    const { id } = await params;
    const result = await deleteInteractionService(actor.userId, id);
    return NextResponse.json(result);
  } catch (err: any) {
    if (err?.statusCode === 401 || err?.code === "UNAUTHENTICATED") {
      return NextResponse.json({ code: "UNAUTHENTICATED", message: "Chưa đăng nhập." }, { status: 401 });
    }
    const status = err.statusCode || 400;
    return NextResponse.json({ code: err.code || "DELETE_FAILED", message: err.message || "Lỗi xóa tương tác." }, { status });
  }
}
