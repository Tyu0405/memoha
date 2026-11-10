import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "../../../server/auth/require-user.ts";
import {
  listCatalogPlaces,
  listUserPlaces,
  createUserPlaceWithReplay,
  savePlaceFromCatalogWithReplay,
  validateMapUrl,
  PlaceServiceError,
} from "../../../features/places/service.ts";
import { computeIdempotencyHash, UUID_REGEX } from "../../../features/places/activity-validation.ts";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const scope = (searchParams.get("scope") || "catalog").toLowerCase();

  try {
    const q = searchParams.get("q") || undefined;
    const city = searchParams.get("city") || undefined;
    const cursor = searchParams.get("cursor");
    const limit = Number(searchParams.get("limit")) || 20;

    if (scope === "mine") {
      const actor = await requireUser(request.headers);
      const shareStatus = searchParams.get("shareStatus") || undefined;

      const result = await listUserPlaces(actor.userId, { q, city, shareStatus, cursor, limit });
      return NextResponse.json(result, { status: 200 });
    } else {
      const category = searchParams.get("category") || undefined;
      const priceBand = searchParams.get("priceBand") || undefined;

      const result = await listCatalogPlaces({ q, city, category, priceBand, cursor, limit });
      return NextResponse.json(result, { status: 200 });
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

export async function POST(request: NextRequest) {
  try {
    const actor = await requireUser(request.headers);

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: { code: "INVALID_JSON", message: "Payload JSON không hợp lệ." } }, { status: 400 });
    }

    const idempotencyKey = request.headers.get("idempotency-key");
    if (idempotencyKey && !UUID_REGEX.test(idempotencyKey.trim())) {
      return NextResponse.json({ error: { code: "INVALID_REQUEST", message: "Header Idempotency-Key không đúng định dạng UUID." } }, { status: 400 });
    }
    const requestHash = idempotencyKey ? computeIdempotencyHash(body) : null;
    const options = {
      idempotencyKey: idempotencyKey?.trim() || null,
      requestHash,
    };

    if (body.catalogPlaceId) {
      const { item, isReplayed } = await savePlaceFromCatalogWithReplay(actor.userId, body.catalogPlaceId, options);
      const headers: Record<string, string> = {
        Location: `/api/places/${item.userPlaceId}`,
      };
      if (isReplayed) {
        headers["Idempotent-Replayed"] = "true";
      }
      return NextResponse.json({ item }, {
        status: isReplayed ? 200 : 201,
        headers,
      });
    }

    if (!body.title || !body.category || !body.city) {
      return NextResponse.json(
        { error: { code: "VALIDATION_FAILED", message: "Tên địa điểm, phân loại và thành phố là bắt buộc." } },
        { status: 400 }
      );
    }

    if (body.mapUrl) {
      validateMapUrl(body.mapUrl);
    }

    const { item, isReplayed } = await createUserPlaceWithReplay(actor.userId, body, options);
    const headers: Record<string, string> = {
      Location: `/api/places/${item.userPlaceId}`,
    };
    if (isReplayed) {
      headers["Idempotent-Replayed"] = "true";
    }
    return NextResponse.json({ item }, {
      status: isReplayed ? 200 : 201,
      headers,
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
