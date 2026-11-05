import { deleteJourneyStop, patchJourneyStop } from "../../../../../../features/dates/repository.ts";
import { stopPathSchema, stopPatchSchema } from "../../../../../../features/dates/schemas.ts";
import { withUserContext } from "../../../../../../server/db/tenant.ts";
import { jsonWithEtag, noContent, parseJson, parsePath, withDatesActor } from "../../../../../../server/api/dates-http.ts";

type Context = { params: Promise<{ journeyId: string; stopId: string }> };

export async function PATCH(request: Request, context: Context) {
  return withDatesActor(request, async actor => {
    const path = parsePath<{ journeyId: string; stopId: string }>(stopPathSchema, await context.params);
    const input = await parseJson(request, stopPatchSchema);
    const result = await withUserContext(actor.userId, tx => patchJourneyStop(tx, actor.userId, path.journeyId, path.stopId, request.headers.get("if-match"), input));
    return jsonWithEtag(result.detail, result.etag);
  });
}

export async function DELETE(request: Request, context: Context) {
  return withDatesActor(request, async actor => {
    const path = parsePath<{ journeyId: string; stopId: string }>(stopPathSchema, await context.params);
    const result = await withUserContext(actor.userId, tx => deleteJourneyStop(tx, actor.userId, path.journeyId, path.stopId, request.headers.get("if-match")));
    return noContent(result.etag);
  });
}

