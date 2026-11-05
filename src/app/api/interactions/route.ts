import { NextResponse } from "next/server";
import { requireUser } from "../../../server/auth/require-user.ts";
import {
  listInteractionsService,
  recordInteractionService,
} from "../../../features/interactions/service.ts";
import type { ListInteractionsQuery, ListInteractionsResult } from "../../../features/interactions/types.ts";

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
    const status = err.statusCode || 500;
    return NextResponse.json({ message: err.message || "Lỗi truy vấn tương tác." }, { status });
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireUser(request.headers);
    const body = await request.json();

    // Adapt legacy payload if relativeId was given without relativeIds
    const payload = {
      ...body,
      relativeIds:
        body.relativeIds && body.relativeIds.length > 0
          ? body.relativeIds
          : body.relativeId
          ? [body.relativeId]
          : [],
    };

    const note = await recordInteractionService(actor.userId, payload);
    return NextResponse.json(note, { status: 201 });
  } catch (err: any) {
    const status = err.statusCode || 400;
    return NextResponse.json({ message: err.message || "Dữ liệu tương tác không hợp lệ." }, { status });
  }
}
