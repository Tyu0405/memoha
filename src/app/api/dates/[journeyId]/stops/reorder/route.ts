import { reorderJourneyStops } from "../../../../../../features/dates/repository.ts";
import { journeyPathSchema, reorderStopsSchema } from "../../../../../../features/dates/schemas.ts";
import { withUserContext } from "../../../../../../server/db/tenant.ts";
import { jsonWithEtag, parseJson, parsePath, withDatesActor } from "../../../../../../server/api/dates-http.ts";

type Context = { params: Promise<{ journeyId: string }> };

export async function PUT(request: Request, context: Context) {
  return withDatesActor(request, async actor => {
    const { journeyId } = parsePath<{ journeyId: string }>(journeyPathSchema, await context.params);
    const input = await parseJson(request, reorderStopsSchema);
    const result = await withUserContext(actor.userId, tx => reorderJourneyStops(tx, actor.userId, journeyId, request.headers.get("if-match"), input.stopIds));
    return jsonWithEtag({ stopIds: result.detail.stops.map(stop => stop.stopId) }, result.etag);
  });
}

