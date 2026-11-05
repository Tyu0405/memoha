import assert from "node:assert/strict";
import { test } from "node:test";
import { RequestBodyTooLargeError, readBoundedFormData } from "../../src/server/uploads/form-data.ts";

test("rejects an over-limit multipart stream without Content-Length before parsing", async () => {
  let cancelled = false;
  let pulls = 0;
  const request = new Request("http://localhost/api/feedbacks", {
    method: "POST",
    headers: { "content-type": "multipart/form-data; boundary=test-boundary" },
    body: new ReadableStream<Uint8Array>({
      pull(controller) {
        if (pulls++ === 0) controller.enqueue(new TextEncoder().encode("x".repeat(65)));
      },
      cancel() { cancelled = true; },
    }),
    duplex: "half",
  } as RequestInit & { duplex: "half" });

  assert.equal(request.headers.has("content-length"), false);
  await assert.rejects(readBoundedFormData(request, 64), RequestBodyTooLargeError);
  assert.equal(cancelled, true);
});

test("parses a bounded multipart request after checking its full byte count", async () => {
  const boundary = "test-boundary";
  const body = "--" + boundary + "\r\nContent-Disposition: form-data; name=\"title\"\r\n\r\nHi\r\n--" + boundary + "--\r\n";
  const request = new Request("http://localhost/api/feedbacks", {
    method: "POST",
    headers: { "content-type": "multipart/form-data; boundary=" + boundary },
    body: new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(body));
        controller.close();
      },
    }),
    duplex: "half",
  } as RequestInit & { duplex: "half" });

  assert.equal(request.headers.has("content-length"), false);
  const form = await readBoundedFormData(request, 512);
  assert.equal(form.get("title"), "Hi");
});

