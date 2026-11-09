import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import { test } from "node:test";
import nodemailer from "nodemailer";
import { EMAIL_LOGO_CID, withEmailBrand } from "../../src/server/mail/email-brand.ts";
import { buildVerifyEmail, buildResetPasswordEmail, buildPasswordChangedEmail, buildReminderTemplate } from "../../src/server/auth/email-templates.ts";

test("all four templates compile a self-contained CID PNG with unchanged action links and text", async () => {
  const actionUrl = 'http://localhost:3001/example?a=1&b="quoted"';
  const templates = [
    buildVerifyEmail({ userEmail: "example@example.test", userName: "<script>example</script>", actionUrl }),
    buildResetPasswordEmail({ userEmail: "example@example.test", actionUrl }),
    buildPasswordChangedEmail({ userEmail: "example@example.test", resetPasswordUrl: actionUrl }),
    buildReminderTemplate({ userName: "<script>example</script>", eventTitle: "Example", occurrenceDate: "09/11/2026", offsetDays: 1, eventsUrl: actionUrl, settingsUrl: actionUrl }),
  ];
  const original = await fs.readFile("public/memoha.png");
  const hash = (value: Buffer) => createHash("sha256").update(value).digest("hex");
  const transport = nodemailer.createTransport({ streamTransport: true, buffer: true, newline: "windows" });
  try {
    for (const template of templates) {
      const brand = await withEmailBrand(template.html);
      assert.equal(brand.html, template.html);
      assert.equal(brand.attachments.length, 1);
      assert.ok(!brand.html.includes("<script>"));
      assert.ok(brand.html.includes('href="http://localhost:3001/example?a=1&amp;b=&quot;quoted&quot;"'));
      assert.ok(!/<img[^>]+src="https?:/.test(brand.html));
      const info = await transport.sendMail({ from: "example@example.test", to: "example@example.test", subject: template.subject, text: template.text, ...brand });
      const raw = info.message.toString();
      assert.match(raw, /multipart\/related/);
      assert.equal((raw.match(/Content-ID:/g) || []).length, 1);
      const part = raw.split(/\r\n--[^\r\n]+\r\n/).find(p => p.includes(`Content-ID: <${EMAIL_LOGO_CID}>`));
      assert.ok(part);
      const [headers, body] = part.split("\r\n\r\n");
      assert.match(headers, /Content-Type: image\/png/);
      assert.match(headers, /Content-Disposition: inline; filename=memoha.png/);
      assert.match(headers, /Content-Transfer-Encoding: base64/);
      const decoded = Buffer.from(body.replace(/\r\n--[\s\S]*$/, ""), "base64");
      assert.equal(hash(decoded), hash(original));
    }
  } finally { transport.close(); }
});

test("missing and corrupt assets fall back to the wordmark, without a dangling CID", async t => {
  const html = buildVerifyEmail({ userEmail: "example@example.test", actionUrl: "http://localhost:3001/example" }).html;
  for (const read of [async () => { throw new Error("ENOENT"); }, async () => Buffer.from("broken PNG")]) {
    const mock = t.mock.method(fs, "readFile", read as unknown as typeof fs.readFile);
    const brand = await withEmailBrand(html);
    assert.deepEqual(brand.attachments, []);
    assert.ok(!brand.html.includes("cid:"));
    assert.ok(brand.html.includes("MEMOHA"));
    assert.ok(brand.html.includes('href="http://localhost:3001/example"'));
    mock.mock.restore();
  }
});

test("unbranded email is not modified and does not read an asset", async t => {
  const read = t.mock.method(fs, "readFile", async () => { throw new Error("must not read"); });
  assert.deepEqual(await withEmailBrand("<p>Example</p>"), { html: "<p>Example</p>", attachments: [] });
  assert.equal(read.mock.callCount(), 0);
});
