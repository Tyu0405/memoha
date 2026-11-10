import { NextResponse } from "next/server";
import { requireUser } from "../../../server/auth/require-user.ts";
import {
  listInteractionsService,
  recordInteractionService,
} from "../../../features/interactions/service.ts";
import type { ListInteractionsQuery, ListInteractionsResult } from "../../../features/interactions/types.ts";
import { computeIdempotencyHash, UUID_REGEX } from "../../../features/places/activity-validation.ts";

export async function GET(request: Request) {
  try {
    const actor = await requireUser(request.headers);
    const { searchParams } = new URL(request.url);

    const query: ListInteractionsQuery = {
      relativeId: searchParams.get("relativeId") || undefined,
      eventId: searchParams.get("eventId") || undefined,
      typeId: searchParams.get("typeId") || searchParams.get("interactionTypeId") || undefined,
      fromUtc: searchParams.get("fromUtc") || undefined,
      toUtc: searchParams.get("toUtc") || undefined,
      q: searchParams.get("q") || undefined,
      page: searchParams.has("page") ? Number(searchParams.get("page")) : undefined,
      pageSize: searchParams.has("pageSize") ? Number(searchParams.get("pageSize")) : undefined,
    };

    const result = (await listInteractionsService(actor.userId, query)) as ListInteractionsResult;
    return NextResponse.json(result);
  } catch (err: any) {
    if (err?.statusCode === 401 || err?.code === "UNAUTHENTICATED") {
      return NextResponse.json({ code: "UNAUTHENTICATED", message: "Chưa đăng nhập." }, { status: 401 });
    }
    const status = err.statusCode || 500;
    return NextResponse.json({ message: err.message || "Lỗi truy vấn tương tác." }, { status });
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireUser(request.headers);
    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
      return NextResponse.json({ code: "INVALID_REQUEST", message: "Dữ liệu tương tác không hợp lệ." }, { status: 400 });
    }

    const payload = {
      ...rawBody,
      relativeIds:
        rawBody.relativeIds && rawBody.relativeIds.length > 0
          ? rawBody.relativeIds
          : rawBody.relativeId
          ? [rawBody.relativeId]
          : [],
    };

    const idempotencyKey = request.headers.get("idempotency-key");
    if (idempotencyKey && !UUID_REGEX.test(idempotencyKey.trim())) {
      return NextResponse.json({ code: "INVALID_REQUEST", message: "Header Idempotency-Key không đúng định dạng UUID." }, { status: 400 });
    }

    const requestHash = idempotencyKey ? computeIdempotencyHash(payload) : null;

    const { note, isReplayed } = await recordInteractionService(actor.userId, payload, {
      idempotencyKey: idempotencyKey?.trim() || null,
      requestHash,
    });

    const headers: Record<string, string> = {};
    if (isReplayed) {
      headers["Idempotent-Replayed"] = "true";
    }

    return NextResponse.json(note, {
      status: isReplayed ? 200 : 201,
      headers: Object.keys(headers).length > 0 ? headers : undefined,
    });
  } catch (err: any) {
    if (err?.statusCode === 401 || err?.code === "UNAUTHENTICATED") {
      return NextResponse.json({ code: "UNAUTHENTICATED", message: "Chưa đăng nhập." }, { status: 401 });
    }
    if (err?.statusCode === 409 && err?.code === "IDEMPOTENCY_CONFLICT") {
      return NextResponse.json({ code: "IDEMPOTENCY_CONFLICT", message: err.message }, { status: 409 });
    }
    const status = err.statusCode || 400;
    return NextResponse.json({ code: err.code || "INVALID_REQUEST", message: err.message || "Dữ liệu tương tác không hợp lệ." }, { status });
  }
}
