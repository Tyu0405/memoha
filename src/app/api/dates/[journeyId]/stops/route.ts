import { jsonWithEtag, parseJson, parsePath, withDatesActor } from "../../../../../server/api/dates-http.ts";
import { addJourneyStop, getJourney } from "../../../../../features/dates/repository.ts";
import { createStopSchema, journeyPathSchema } from "../../../../../features/dates/schemas.ts";
import { withUserContext } from "../../../../../server/db/tenant.ts";

type Context = { params: Promise<{ journeyId: string }> };

export async function POST(request: Request, context: Context) {
  return withDatesActor(request, async actor => {
    const { journeyId } = parsePath<{ journeyId: string }>(journeyPathSchema, await context.params);
    const input = await parseJson(request, createStopSchema);
    const result = await withUserContext(actor.userId, async tx => {
      const current = await getJourney(tx, actor.userId, journeyId);
      const created = await addJourneyStop(tx, actor.userId, journeyId, request.headers.get("if-match"), input);
      return { ...created, etag: (await getJourney(tx, actor.userId, journeyId)).etag ?? current.etag };
    });
    return jsonWithEtag(result.detail, result.etag, 201);
  });
}

