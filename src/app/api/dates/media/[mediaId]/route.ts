import { deleteMedia, getMediaRecord, patchMedia } from "../../../../../features/dates/repository.ts";
import { mediaPatchSchema, mediaPathSchema } from "../../../../../features/dates/schemas.ts";
import { withUserContext } from "../../../../../server/db/tenant.ts";
import { jsonWithEtag, noContent, parseJson, parsePath, withDatesActor } from "../../../../../server/api/dates-http.ts";

type Context = { params: Promise<{ mediaId: string }> };

export async function PATCH(request: Request, context: Context) {
  return withDatesActor(request, async actor => {
    const { mediaId } = parsePath<{ mediaId: string }>(mediaPathSchema, await context.params);
    const input = await parseJson(request, mediaPatchSchema);
    const result = await withUserContext(actor.userId, async tx => {
      const before = await getMediaRecord(tx, actor.userId, mediaId);
      if (!before.journey_id) return null;
      const journey = await patchMedia(tx, actor.userId, mediaId, request.headers.get("if-match"), input);
      const media = journey.detail.stops.flatMap(stop => stop.media).find(item => item.mediaId === mediaId);
      return { media, etag: journey.etag };
    });
    if (!result?.media) throw new Error("Media record unavailable after update.");
    return jsonWithEtag(result.media, result.etag);
  });
}

export async function DELETE(request: Request, context: Context) {
  return withDatesActor(request, async actor => {
    const { mediaId } = parsePath<{ mediaId: string }>(mediaPathSchema, await context.params);
    const result = await withUserContext(actor.userId, tx => deleteMedia(tx, actor.userId, mediaId, request.headers.get("if-match")));
    return noContent(result.etag);
  });
}

