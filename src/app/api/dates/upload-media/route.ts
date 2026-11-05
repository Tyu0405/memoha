import { NextResponse } from "next/server";
import { stageDateMedia, multipartBodyLimit } from "../../../../features/dates/media.ts";
import { withDatesActor } from "../../../../server/api/dates-http.ts";
import { RequestBodyTooLargeError, readBoundedFormData } from "../../../../server/uploads/form-data.ts";

export async function POST(request: Request) {
  return withDatesActor(request, async actor => {
    let form: FormData;
    try { form = await readBoundedFormData(request, multipartBodyLimit); }
    catch (error) {
      if (error instanceof RequestBodyTooLargeError) return NextResponse.json({ error: { code: "FILE_TOO_LARGE", message: "The multipart request is too large." } }, { status: 413 });
      return NextResponse.json({ error: { code: "INVALID_REQUEST", message: "The multipart request is invalid." } }, { status: 400 });
    }
    if ([...form.keys()].some(key => key !== "file")) {
      return NextResponse.json({ error: { code: "INVALID_REQUEST", message: "Only the file multipart field is accepted." } }, { status: 400 });
    }
    const media = await stageDateMedia(actor.userId, form);
    return NextResponse.json(media, { status: 201, headers: { "Cache-Control": "private, no-store" } });
  });
}

