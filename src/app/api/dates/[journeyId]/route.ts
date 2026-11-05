import { NextResponse } from "next/server";
import { deleteJourney, getJourney, patchJourney, replaceJourney } from "../../../../features/dates/repository.ts";
import { journeyPathSchema, journeyPatchSchema, replaceJourneySchema } from "../../../../features/dates/schemas.ts";
import { withUserContext } from "../../../../server/db/tenant.ts";
import { jsonWithEtag, noContent, parseJson, parsePath, withDatesActor } from "../../../../server/api/dates-http.ts";

type Context = { params: Promise<{ journeyId: string }> };

export async function GET(request: Request, context: Context) {
  return withDatesActor(request, async actor => {
    const { journeyId } = parsePath<{ journeyId: string }>(journeyPathSchema, await context.params);
    const result = await withUserContext(actor.userId, tx => getJourney(tx, actor.userId, journeyId));
    return jsonWithEtag(result.detail, result.etag);
  });
}

export async function PUT(request: Request, context: Context) {
  return withDatesActor(request, async actor => {
    const { journeyId } = parsePath<{ journeyId: string }>(journeyPathSchema, await context.params);
    const input = await parseJson(request, replaceJourneySchema);
    const result = await withUserContext(actor.userId, tx => replaceJourney(tx, actor.userId, journeyId, request.headers.get("if-match"), input));
    return jsonWithEtag(result.detail, result.etag);
  });
}

export async function PATCH(request: Request, context: Context) {
  return withDatesActor(request, async actor => {
    const { journeyId } = parsePath<{ journeyId: string }>(journeyPathSchema, await context.params);
    const input = await parseJson(request, journeyPatchSchema);
    const result = await withUserContext(actor.userId, tx => patchJourney(tx, actor.userId, journeyId, request.headers.get("if-match"), input));
    return jsonWithEtag(result.detail, result.etag);
  });
}

export async function DELETE(request: Request, context: Context) {
  return withDatesActor(request, async actor => {
    const { journeyId } = parsePath<{ journeyId: string }>(journeyPathSchema, await context.params);
    await withUserContext(actor.userId, tx => deleteJourney(tx, actor.userId, journeyId, request.headers.get("if-match")));
    return noContent();
  });
}

