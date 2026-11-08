import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "../../../../../server/auth/require-user.ts";
import {
  getOwnerPlaceImageBytes,
  uploadAndAttachPlaceImage,
  PlaceImageError,
} from "../../../../../features/places/image.ts";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const actor = await requireUser(request.headers);
    const bytes = await getOwnerPlaceImageBytes(actor.userId, id);

    if (!bytes) {
      return NextResponse.json({ error: { code: "NOT_FOUND", message: "Ảnh không tồn tại." } }, { status: 404 });
    }

    const response = new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "private, no-cache",
        "X-Content-Type-Options": "nosniff",
      },
    });
    return response;
  } catch (err: any) {
    if (err.statusCode === 401 || err.message === "Vui lòng đăng nhập.") {
      return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Vui lòng đăng nhập." } }, { status: 401 });
    }
    return NextResponse.json({ error: { code: "INTERNAL_ERROR", message: "Đã có lỗi xảy ra." } }, { status: 500 });
  }
}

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

    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof Blob)) {
      return NextResponse.json(
        { error: { code: "FILE_REQUIRED", message: "Vui lòng gửi file ảnh trong trường 'file'." } },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const result = await uploadAndAttachPlaceImage(actor.userId, id, ifMatch, buffer);

    return NextResponse.json(result, {
      status: 200,
      headers: { ETag: `"${result.rowVersion}"` },
    });
  } catch (err: any) {
    if (err.statusCode === 401 || err.message === "Vui lòng đăng nhập.") {
      return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Vui lòng đăng nhập." } }, { status: 401 });
    }
    if (err instanceof PlaceImageError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.status });
    }
    return NextResponse.json({ error: { code: "UPLOAD_FAILED", message: err.message || "Không thể tải lên ảnh." } }, { status: 500 });
  }
}
