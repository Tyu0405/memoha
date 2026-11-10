import { NextResponse } from "next/server";
import { requireUser } from "../../../../../server/auth/require-user.ts";
import { withUserContext } from "../../../../../server/db/tenant.ts";
import {
  getEventPlaceResource,
  updateEventPlaceResource,
} from "../../../../../features/places/activity-repository.ts";
import {
  isValidIsoDate,
  parseIfMatchHeader,
  UUID_REGEX,
  validatePlaceSelection,
} from "../../../../../features/places/activity-validation.ts";

export async function GET(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(request.headers);
    const { id } = await props.params;

    if (!id || !UUID_REGEX.test(id)) {
      return NextResponse.json(
        { code: "INVALID_REQUEST", message: "ID sự kiện không hợp lệ." },
        { status: 400 }
      );
    }

    const { searchParams } = new URL(request.url);
    const occurrenceDate = searchParams.get("occurrenceDate");
    if (!occurrenceDate) {
      return NextResponse.json(
        { code: "OCCURRENCE_REQUIRED", message: "Yêu cầu ngày diễn ra sự kiện (occurrenceDate)." },
        { status: 400 }
      );
    }
    if (!isValidIsoDate(occurrenceDate)) {
      return NextResponse.json(
        { code: "INVALID_OCCURRENCE", message: "Ngày diễn ra không đúng định dạng YYYY-MM-DD hoặc không tồn tại." },
        { status: 400 }
      );
    }

    const resource = await withUserContext(user.userId, (tx) =>
      getEventPlaceResource(tx, user.userId, id, occurrenceDate)
    );

    return NextResponse.json(resource, {
      status: 200,
      headers: {
        ETag: `"${resource.version}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err: any) {
    if (err?.statusCode === 401 || err?.code === "UNAUTHENTICATED") {
      return NextResponse.json({ code: "UNAUTHENTICATED", message: "Chưa đăng nhập." }, { status: 401 });
    }
    if (err?.statusCode === 403 || err?.code === "FORBIDDEN") {
      return NextResponse.json({ code: "FORBIDDEN", message: "Không có quyền truy cập." }, { status: 403 });
    }
    const status = err?.statusCode || 500;
    const code = err?.code || (status === 500 ? "INTERNAL_ERROR" : "INVALID_REQUEST");
    const message = status === 500 ? "Đã có lỗi xảy ra trên hệ thống." : err?.message || "Yêu cầu không hợp lệ.";
    return NextResponse.json({ code, message }, { status });
  }
}

export async function PATCH(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(request.headers);
    const { id } = await props.params;

    if (!id || !UUID_REGEX.test(id)) {
      return NextResponse.json(
        { code: "INVALID_REQUEST", message: "ID sự kiện không hợp lệ." },
        { status: 400 }
      );
    }

    const ifMatch = request.headers.get("if-match");
    const { token } = parseIfMatchHeader(ifMatch, "EVENT_PLACE");

    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
      return NextResponse.json(
        { code: "INVALID_REQUEST", message: "Payload JSON không hợp lệ." },
        { status: 400 }
      );
    }

    const keys = Object.keys(rawBody);
    for (const k of keys) {
      if (k !== "occurrenceDate" && k !== "place") {
        return NextResponse.json(
          { code: "INVALID_REQUEST", message: `Trường '${k}' không được phép.` },
          { status: 400 }
        );
      }
    }

    const occurrenceDate = (rawBody as any).occurrenceDate;
    if (!occurrenceDate || typeof occurrenceDate !== "string") {
      return NextResponse.json(
        { code: "OCCURRENCE_REQUIRED", message: "Yêu cầu ngày diễn ra sự kiện (occurrenceDate)." },
        { status: 400 }
      );
    }
    if (!isValidIsoDate(occurrenceDate)) {
      return NextResponse.json(
        { code: "INVALID_OCCURRENCE", message: "Ngày diễn ra không hợp lệ." },
        { status: 400 }
      );
    }

    if (!("place" in rawBody)) {
      return NextResponse.json(
        { code: "INVALID_REQUEST", message: "Trường 'place' là bắt buộc (null hoặc object)." },
        { status: 400 }
      );
    }

    const placeRaw = (rawBody as any).place;
    let placeSelection = null;
    if (placeRaw !== null) {
      placeSelection = validatePlaceSelection(placeRaw, "EVENT");
    }

    const resource = await withUserContext(user.userId, (tx) =>
      updateEventPlaceResource(tx, user.userId, id, occurrenceDate, placeSelection, token)
    );

    return NextResponse.json(resource, {
      status: 200,
      headers: {
        ETag: `"${resource.version}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err: any) {
    if (err?.statusCode === 401 || err?.code === "UNAUTHENTICATED") {
      return NextResponse.json({ code: "UNAUTHENTICATED", message: "Chưa đăng nhập." }, { status: 401 });
    }
    if (err?.statusCode === 403 || err?.code === "FORBIDDEN") {
      return NextResponse.json({ code: "FORBIDDEN", message: "Không có quyền truy cập." }, { status: 403 });
    }
    const status = err?.statusCode || 500;
    const code = err?.code || (status === 500 ? "INTERNAL_ERROR" : "INVALID_REQUEST");
    const message = status === 500 ? "Đã có lỗi xảy ra trên hệ thống." : err?.message || "Yêu cầu không hợp lệ.";
    return NextResponse.json({ code, message }, { status });
  }
}
