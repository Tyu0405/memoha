import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { eventTypeInputError, validateEventTypeName } from "../../src/features/events/event-type-utils.ts";
import { validateReminderOffsets } from "../../src/features/reminders/offsets.ts";
import { validateEventInput } from "../../src/features/events/validation.ts";
import { decryptAppPassword, encryptAppPassword, safeSenderMetadata, sendFixedAdminTestEmail, validateSenderInput } from "../../src/server/mail/system-sender.ts";

test("event type names are trimmed, Unicode bounded, and duplicate checked against current rows", () => {
  assert.deepEqual(validateEventTypeName("  Thôi nôi  "), { name: "Thôi nôi", error: null });
  assert.equal(validateEventTypeName("  ").error, "Tên loại dịp phải có từ 1 đến 64 ký tự.");
  assert.equal(validateEventTypeName("Sinh nhật").error, null);
  assert.equal(validateEventTypeName("<img src=x>").error, "Tên loại dịp chứa ký tự không được hỗ trợ.");
  assert.equal(validateEventTypeName("🎂".repeat(65)).error, "Tên loại dịp phải có từ 1 đến 64 ký tự.");
  assert.equal(eventTypeInputError("thôi nôi", ["Thôi nôi"]), "Tên loại dịp đã tồn tại. Vui lòng chọn tên khác.");
});

test("event input accepts a custom type selector and rejects ambiguous selectors", () => {
  const base = { title: "Ngày đặc biệt", date: { recurrenceType: "SOLAR_ANNUAL" as const, solarMonth: 3, solarDay: 12 } };
  assert.equal(validateEventInput({ ...base, eventTypeId: "a78b5a25-4149-4f31-8f1d-ec865f37ae5b" }), null);
  assert.equal(validateEventInput({ ...base, eventTypeId: "invalid" }), "Loại dịp tùy chỉnh không hợp lệ.");
  assert.equal(validateEventInput({ ...base, eventTypeId: "a78b5a25-4149-4f31-8f1d-ec865f37ae5b", eventType: "OTHER" }), "Chỉ chọn một loại sự kiện.");
});

test("reminder offset preferences accept zero to five distinct integer offsets, sorted descending", () => {
  assert.deepEqual(validateReminderOffsets([1, 30, 7]), { offsets: [30, 7, 1], message: null });
  assert.deepEqual(validateReminderOffsets([]), { offsets: [], message: null });
  for (const bad of [[0], [91], [1.5], ["7"], [1, 1], [1, 2, 3, 4, 5, 6]]) {
    assert.equal(validateReminderOffsets(bad).offsets, null, JSON.stringify(bad));
  }
});

test("Gmail app passwords are encrypted with fresh AES-GCM nonces and never included in safe metadata", async () => {
  const prior = process.env.MAIL_SENDER_ENCRYPTION_KEY;
  process.env.MAIL_SENDER_ENCRYPTION_KEY = randomBytes(32).toString("base64");
  try {
    const first = encryptAppPassword("private-app-password");
    const second = encryptAppPassword("private-app-password");
    const record = {
      sender_email: "admin@example.test", sender_name: "Memoha", app_password_ciphertext: first.ciphertext,
      app_password_nonce: first.nonce, app_password_tag: first.tag, encryption_key_version: first.keyVersion,
      config_revision: "00000000-0000-0000-0000-000000000001", last_tested_revision: null,
      last_tested_at: null, last_test_succeeded: null, updated_at: new Date(0),
    };
    assert.equal(decryptAppPassword(record), "private-app-password");
    assert.notDeepEqual(first.nonce, second.nonce);
    const metadata = safeSenderMetadata(record, true);
    assert.equal(metadata.hasAppPassword, true);
    assert.equal(JSON.stringify(metadata).includes("private-app-password"), false);
    assert.equal(JSON.stringify(metadata).includes(first.ciphertext.toString("base64")), false);
  } finally {
    if (prior === undefined) delete process.env.MAIL_SENDER_ENCRYPTION_KEY;
    else process.env.MAIL_SENDER_ENCRYPTION_KEY = prior;
  }
});

test("Gmail sender validation rejects unexpected fields and the test mail targets only the verified admin", async () => {
  assert.equal(validateSenderInput({ senderEmail: "x@example.test", senderName: "Memoha", appPassword: "x", to: "other@example.test" }).input, null);
  const sender = {
    sender_email: "sender@example.test", sender_name: "Memoha", app_password_ciphertext: Buffer.from("cipher"),
    app_password_nonce: Buffer.alloc(12), app_password_tag: Buffer.alloc(16), encryption_key_version: "v1",
    config_revision: "00000000-0000-0000-0000-000000000001", last_tested_revision: null,
    last_tested_at: null, last_test_succeeded: null, updated_at: new Date(0),
  };
  let sent: Record<string, unknown> | undefined;
  let sends = 0;
  let closed = false;
  await sendFixedAdminTestEmail(sender, "verified-admin@example.test", (() => ({
    sendMail: async (message: Record<string, unknown>) => { sends++; sent = message; return { messageId: "sink-message" }; },
    close: () => { closed = true; },
  })) as never);
  assert.equal(sent?.to, "verified-admin@example.test");
  assert.equal(sends, 1);
  assert.equal(sent?.subject, "Kiểm tra cấu hình email Memoha");
  assert.equal(closed, true);
});

test("QA mail stub never opens Gmail and rejects non-test recipients", async () => {
  const previous = process.env.MAIL_SENDER_QA_TRANSPORT;
  try {
    const sender = {
      sender_email: "sender@example.test", sender_name: "Memoha", app_password_ciphertext: Buffer.from("cipher"),
      app_password_nonce: Buffer.alloc(12), app_password_tag: Buffer.alloc(16), encryption_key_version: "v1",
      config_revision: "00000000-0000-0000-0000-000000000001", last_tested_revision: null,
      last_tested_at: null, last_test_succeeded: null, updated_at: new Date(0),
    };
    delete process.env.MAIL_SENDER_QA_TRANSPORT;
    await assert.rejects(sendFixedAdminTestEmail(sender, "qa-admin@example.test"), /MAIL_TEST_SINK_NOT_ENABLED/);
    process.env.MAIL_SENDER_QA_TRANSPORT = "stub";
    const noNetwork = (() => { throw new Error("Gmail transport must not open"); }) as never;
    await sendFixedAdminTestEmail(sender, "qa-admin@example.test", noNetwork);
    await assert.rejects(sendFixedAdminTestEmail(sender, "real@gmail.com", noNetwork), /MAIL_TEST_SINK_REJECTED/);
  } finally {
    if (previous === undefined) delete process.env.MAIL_SENDER_QA_TRANSPORT;
    else process.env.MAIL_SENDER_QA_TRANSPORT = previous;
  }
});

test("V013 defines forward-only tenant tables, custom type ownership and reminder offset constraints", async () => {
  const migration = await readFile("migrations/V013__events_ux_types_settings.sql", "utf8");
  assert.match(migration, /CREATE TABLE dbo\.UserEventTypes/);
  assert.match(migration, /FOREIGN KEY \(user_id, event_type_id\) REFERENCES dbo\.UserEventTypes/);
  assert.match(migration, /ADD BLOCK PREDICATE dbo\.TenantAccess\(user_id\) ON dbo\.UserReminderOffsets/);
  assert.match(migration, /offset_days BETWEEN 1 AND 90/);
  assert.match(migration, /SyncReminderDeliveriesV2/);
  assert.match(migration, /Reminder entries must be a JSON array/);
});
