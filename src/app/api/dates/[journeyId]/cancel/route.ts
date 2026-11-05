import { cancelJourney } from "../../../../../features/dates/repository.ts";
import { journeyPathSchema } from "../../../../../features/dates/schemas.ts";
import { withUserContext } from "../../../../../server/db/tenant.ts";
import { jsonWithEtag, parsePath, withDatesActor } from "../../../../../server/api/dates-http.ts";

type Context = { params: Promise<{ journeyId: string }> };

export async function POST(request: Request, context: Context) {
  return withDatesActor(request, async actor => {
    const { journeyId } = parsePath<{ journeyId: string }>(journeyPathSchema, await context.params);
    const result = await withUserContext(actor.userId, tx => cancelJourney(tx, actor.userId, journeyId, request.headers.get("if-match")));
    return jsonWithEtag(result.detail, result.etag);
  });
}

