import assert from "node:assert/strict";
import { test } from "node:test";
import type sql from "mssql";
import { sendReminder } from "../../src/worker/send-reminder.ts";
import type { ReminderJob } from "../../src/worker/types.ts";
import nodemailer, { type SendMailOptions } from "nodemailer";
import { randomBytes, createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import { encryptAppPassword } from "../../src/server/mail/system-sender.ts";

const exampleJob: ReminderJob = {
  reminderId: "example-reminder", userId: "example-user", userEmail: "example@example.test",
  userName: "Example", eventId: "example-event", eventTitle: "Example",
  occurrenceDate: "2026-11-10", offsetDays: 1, attemptCount: 1,
};

function fakePool(statements: string[], sender: unknown = null): sql.ConnectionPool {
  return { request: () => ({
    input() { return this; },
    async query(statement: string) {
      statements.push(statement);
      return { recordset: statement.includes("FROM dbo.SystemMailSender") && sender ? [sender] : [] };
    },
  }) } as unknown as sql.ConnectionPool;
}

test("reminder Gmail and legacy SMTP each compile exactly one inline PNG, with safe missing/corrupt fallback", async t => {
  const saved = { ...process.env };
  process.env.SMTP_HOST = "smtp.example.invalid";
  process.env.SMTP_FROM = "example@example.test";
  delete process.env.SMTP_USER;
  process.env.MAIL_SENDER_ENCRYPTION_KEY = randomBytes(32).toString("hex");
  const encrypted = encryptAppPassword(randomBytes(16).toString("hex"));
  const sender = {
    sender_email: "example@example.test", sender_name: "Example",
    app_password_ciphertext: encrypted.ciphertext, app_password_nonce: encrypted.nonce,
    app_password_tag: encrypted.tag, encryption_key_version: encrypted.keyVersion,
  };
  const createTransport = nodemailer.createTransport.bind(nodemailer);
  const messages: string[] = [];
  const hosts: string[] = [];
  t.mock.method(nodemailer, "createTransport", ((options: { host: string }) => {
    hosts.push(options.host);
    const transport = createTransport({ streamTransport: true, buffer: true, newline: "windows" });
    const send = transport.sendMail.bind(transport);
    t.mock.method(transport, "sendMail", async (mail: SendMailOptions) => {
      const result = await send(mail);
      messages.push(result.message.toString());
      return result;
    });
    return transport;
  }) as typeof nodemailer.createTransport);
  const original = await fs.readFile("public/memoha.png");
  try {
    for (const config of [sender, null]) {
      const statements: string[] = [];
      const pool = fakePool(statements, config);
      const result = await sendReminder(pool, exampleJob, new Date(), { isRemindersEnabled: async () => true });
      assert.equal(result, "SENT");
      assert.equal(hosts.at(-1), config ? "smtp.gmail.com" : "smtp.example.invalid");
      const raw = messages.at(-1)!;
      assert.match(raw, /multipart\/related/);
      assert.equal((raw.match(/Content-ID:/g) || []).length, 1);
      const part = raw.split(/\r\n--[^\r\n]+\r\n/).find(p => p.includes("Content-ID: <memoha-logo@memoha>"))!;
      assert.ok(part);
      const [headers, body] = part.split("\r\n\r\n");
      assert.match(headers, /Content-Disposition: inline; filename=memoha.png/);
      const decoded = Buffer.from(body.replace(/\r\n--[\s\S]*$/, ""), "base64");
      const hash = (value: Buffer) => createHash("sha256").update(value).digest("hex");
      assert.equal(hash(decoded), hash(original));
      for (const read of [async () => { throw new Error("ENOENT"); }, async () => Buffer.from("broken")]) {
        const mock = t.mock.method(fs, "readFile", read as unknown as typeof fs.readFile);
        assert.equal(await sendReminder(pool, exampleJob, new Date(), { isRemindersEnabled: async () => true }), "SENT");
        assert.ok(!messages.at(-1)!.includes("Content-ID:"));
        assert.ok(messages.at(-1)!.includes("MEMOHA"));
        mock.mock.restore();
      }
    }
    assert.equal(messages.length, 6);
  } finally { process.env = saved; }
});

test("opt-out skips sending and asset reads", async t => {
  const statements: string[] = [];
  const read = t.mock.method(fs, "readFile", async () => { throw new Error("must not read"); });
  let sent = false;
  const result = await sendReminder(fakePool(statements), exampleJob, new Date(), {
    isRemindersEnabled: async () => false,
    transport: async () => { sent = true; return {}; },
  });
  assert.equal(result, "SKIPPED");
  assert.equal(sent, false);
  assert.equal(read.mock.callCount(), 0);
  assert.ok(statements.some(s => s.includes("status = 'SKIPPED'")));
});

for (const scenario of ["timeout", "retry", "exhausted"] as const) {
  test(`reminder preserves ${scenario} behavior`, async () => {
    const statements: string[] = [];
    const job = { ...exampleJob, attemptCount: scenario === "exhausted" ? 3 : 1 };
    const result = await sendReminder(fakePool(statements), job, new Date(), {
      isRemindersEnabled: async () => true,
      transport: async () => { throw Object.assign(new Error("example failure"), { code: scenario === "timeout" ? "ETIMEDOUT" : "EAUTH" }); },
    });
    assert.equal(result, scenario === "timeout" ? "UNKNOWN" : "FAILED");
    assert.ok(statements.some(s => s.includes(`status = '${scenario === "timeout" ? "UNKNOWN" : scenario === "retry" ? "PENDING" : "FAILED"}'`)));
    if (scenario === "timeout") assert.ok(!statements.some(s => s.includes("status = 'PENDING'")));
  });
}

test("accepted email with failed SENT persistence becomes UNKNOWN, never retryable", async () => {
  const statements: string[] = [];
  const pool = {
    request() {
      return {
        input() { return this; },
        async query(statement: string) {
          statements.push(statement);
          if (statement.includes("SELECT service_reminders_enabled")) {
            return { recordset: [{ service_reminders_enabled: true }] };
          }
          if (statement.includes("status = 'SENT'")) throw new Error("database unavailable");
          return { recordset: [] };
        },
      };
    },
  } as unknown as sql.ConnectionPool;
  const job: ReminderJob = {
    reminderId: "rem-789",
    userId: "usr-789",
    userEmail: "owner@example.test",
    userName: "Hoàng",
    eventId: "evt-789",
    eventTitle: "Sinh nhật Mẹ",
    occurrenceDate: "2026-05-10",
    offsetDays: 1,
    attemptCount: 1,
  };

  const result = await sendReminder(pool, job, new Date("2026-05-09T01:00:00Z"), {
    transport: async () => ({ messageId: "accepted-1" }),
    isRemindersEnabled: async () => true,
  });

  assert.equal(result, "UNKNOWN");
  assert.ok(statements.some(statement => statement.includes("status = 'UNKNOWN'")));
  assert.ok(!statements.some(statement => statement.includes("status = 'PENDING'")));
});
