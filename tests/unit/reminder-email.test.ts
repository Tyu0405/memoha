import assert from "node:assert/strict";
import { test } from "node:test";
import { buildReminderEmail } from "../../src/worker/reminder-email.ts";
import type { ReminderJob } from "../../src/worker/types.ts";

test("reminder email builds minimal non-PII notification with static brand logo", () => {
  const job: ReminderJob = {
    reminderId: "rem-123",
    userId: "usr-123",
    userEmail: "owner@example.test",
    userName: "Hoàng",
    eventId: "evt-123",
    eventTitle: "Sinh nhật Mẹ",
    occurrenceDate: "2026-05-10",
    offsetDays: 7,
    attemptCount: 1,
  };

  const email = buildReminderEmail(job, "http://localhost:3000");

  assert.equal(email.to, "owner@example.test");
  assert.ok(email.subject.includes("Sinh nhật Mẹ"));
  assert.ok(email.subject.includes("7 ngày"));

  // Check content
  assert.ok(email.html.includes("Sinh nhật Mẹ"));
  assert.ok(email.html.includes("10/05/2026") || email.html.includes("2026-05-10"));
  assert.ok(email.html.includes("http://localhost:3000/events"));
  assert.ok(email.html.includes("http://localhost:3000/memoha.png"));
  assert.ok(email.html.includes('alt="Memoha"'));

  // Critical privacy checks: no notes, no TABOO, no affiliate
  assert.ok(!email.html.toLowerCase().includes("taboo"));
  assert.ok(!email.html.toLowerCase().includes("shopee"));
  assert.ok(!email.html.toLowerCase().includes("affiliate"));
});

test("reminder email escapes user-provided HTML in its body and maintains trusted logo", () => {
  const email = buildReminderEmail({
    reminderId: "rem-456",
    userId: "usr-456",
    userEmail: "owner@example.test",
    userName: "<img src=x onerror=alert(1)>",
    eventId: "evt-456",
    eventTitle: "<script>alert(1)</script>",
    occurrenceDate: "2026-05-10",
    offsetDays: 1,
    attemptCount: 1,
  }, "http://localhost:3000");

  // Injected HTML must be sanitized - no injected unescaped tags
  assert.ok(!email.html.includes("<img src=x"));
  assert.ok(!email.html.includes("<script>"));
  assert.ok(email.html.includes("&lt;img src=x onerror=alert(1)&gt;"));
  assert.ok(email.html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));

  // Trusted logo must be present
  assert.ok(email.html.includes("http://localhost:3000/memoha.png"));
  assert.ok(email.html.includes('alt="Memoha"'));
});
