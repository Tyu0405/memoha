import { NextResponse } from "next/server";
import { createJourney, listJourneys } from "../../../features/dates/repository.ts";
import { createJourneySchema, datesListQuerySchema } from "../../../features/dates/schemas.ts";
import { withUserContext } from "../../../server/db/tenant.ts";
import { jsonWithEtag, parseJson, withDatesActor } from "../../../server/api/dates-http.ts";

export async function GET(request: Request) {
  return withDatesActor(request, async actor => {
    const params = new URL(request.url).searchParams;
    const parsed = datesListQuerySchema.safeParse({
      view: params.get("view") ?? undefined,
      from: params.get("from") ?? undefined,
      to: params.get("to") ?? undefined,
      status: params.get("status") ?? undefined,
      cursor: params.get("cursor") ?? undefined,
      limit: params.get("limit") ?? undefined,
    });
    if (!parsed.success) {
      return NextResponse.json({ error: { code: "INVALID_REQUEST", message: "Invalid date filters." } }, { status: 400 });
    }
    const result = await withUserContext(actor.userId, tx => listJourneys(tx, actor.userId, parsed.data));
    return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
  });
}

export async function POST(request: Request) {
  return withDatesActor(request, async actor => {
    const input = await parseJson(request, createJourneySchema);
    const result = await withUserContext(actor.userId, tx => createJourney(tx, actor.userId, input));
    return jsonWithEtag(result.detail, result.etag, 201);
  });
}

