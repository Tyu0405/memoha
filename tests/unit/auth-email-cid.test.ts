import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import { test } from "node:test";
import nodemailer, { type SendMailOptions } from "nodemailer";
import { sendAuthEmail } from "../../src/server/auth/email.ts";
import { buildVerifyEmail, buildResetPasswordEmail, buildPasswordChangedEmail } from "../../src/server/auth/email-templates.ts";

test("auth SMTP composes each auth template with one inline PNG; missing/corrupt logo still sends", async t => {
  const saved = { ...process.env };
  process.env.SMTP_HOST = "smtp.example.invalid";
  process.env.SMTP_FROM = "example@example.test";
  const createTransport = nodemailer.createTransport.bind(nodemailer);
  const messages: string[] = [];
  t.mock.method(nodemailer, "createTransport", (() => {
    const transport = createTransport({ streamTransport: true, buffer: true, newline: "windows" });
    const send = transport.sendMail.bind(transport);
    t.mock.method(transport, "sendMail", async (mail: SendMailOptions) => {
      const result = await send(mail);
      messages.push(result.message.toString());
      return result;
    });
    return transport;
  }) as typeof nodemailer.createTransport);
  const templates = [
    buildVerifyEmail({ userEmail: "example@example.test", actionUrl: "http://localhost:3001/example" }),
    buildResetPasswordEmail({ userEmail: "example@example.test", actionUrl: "http://localhost:3001/example" }),
    buildPasswordChangedEmail({ userEmail: "example@example.test", resetPasswordUrl: "http://localhost:3001/example" }),
  ];
  try {
    for (const mail of templates) {
      await sendAuthEmail("example@example.test", mail.subject, mail.html, mail.text);
      assert.equal((messages.at(-1)!.match(/Content-ID: <memoha-logo@memoha>/g) || []).length, 1);
    }
    for (const read of [async () => { throw new Error("ENOENT"); }, async () => Buffer.from("broken")]) {
      const mock = t.mock.method(fs, "readFile", read as unknown as typeof fs.readFile);
      for (const mail of templates) {
        await sendAuthEmail("example@example.test", mail.subject, mail.html, mail.text);
        assert.ok(!messages.at(-1)!.includes("Content-ID:"));
        assert.ok(messages.at(-1)!.includes("MEMOHA"));
      }
      mock.mock.restore();
    }
    assert.equal(messages.length, 9);
  } finally { process.env = saved; }
});
