import { getMediaRecord } from "../../../../../../features/dates/repository.ts";
import { readAttachedDateMedia } from "../../../../../../features/dates/media.ts";
import { mediaContentQuerySchema, mediaPathSchema } from "../../../../../../features/dates/schemas.ts";
import { DatesError } from "../../../../../../features/dates/errors.ts";
import { withUserContext } from "../../../../../../server/db/tenant.ts";
import { parsePath, withDatesActor } from "../../../../../../server/api/dates-http.ts";

type Context = { params: Promise<{ mediaId: string }> };

export async function GET(request: Request, context: Context) {
  return withDatesActor(request, async actor => {
    const { mediaId } = parsePath<{ mediaId: string }>(mediaPathSchema, await context.params);
    const query = mediaContentQuerySchema.safeParse({ variant: new URL(request.url).searchParams.get("variant") ?? undefined });
    if (!query.success) throw new DatesError("INVALID_REQUEST", 400, "The media variant is invalid.");
    const result = await withUserContext(actor.userId, async tx => {
      const media = await getMediaRecord(tx, actor.userId, mediaId);
      return readAttachedDateMedia(actor.userId, {
        file_name: String(media.file_name),
        thumbnail_file_name: media.thumbnail_file_name == null ? null : String(media.thumbnail_file_name),
        mime_type: String(media.mime_type),
        state: String(media.state),
      }, query.data.variant);
    });
    return new Response(result.bytes, { status: 200, headers: {
      "Content-Type": result.mimeType,
      "Content-Length": String(result.bytes.byteLength),
      "Content-Disposition": "inline",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    } });
  });
}

