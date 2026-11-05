import { completeJourney } from "../../../../../features/dates/repository.ts";
import { completeJourneySchema, journeyPathSchema } from "../../../../../features/dates/schemas.ts";
import { withUserContext } from "../../../../../server/db/tenant.ts";
import { jsonWithEtag, parseJson, parsePath, withDatesActor } from "../../../../../server/api/dates-http.ts";

type Context = { params: Promise<{ journeyId: string }> };

export async function POST(request: Request, context: Context) {
  return withDatesActor(request, async actor => {
    const { journeyId } = parsePath<{ journeyId: string }>(journeyPathSchema, await context.params);
    const input = await parseJson(request, completeJourneySchema);
    const result = await withUserContext(actor.userId, tx => completeJourney(tx, actor.userId, journeyId, request.headers.get("if-match"), input.giftReactions));
    return jsonWithEtag(result.detail, result.etag);
  });
}

