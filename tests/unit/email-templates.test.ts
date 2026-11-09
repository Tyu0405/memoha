import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildVerifyEmail,
  buildResetPasswordEmail,
  buildPasswordChangedEmail,
  buildReminderTemplate,
  escapeHtml,
} from "../../src/server/auth/email-templates.ts";

test("escapeHtml sanitizes dangerous characters", () => {
  assert.equal(
    escapeHtml('<script>alert("xss")</script>'),
    "&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;"
  );
});

test("buildVerifyEmail renders warm-minimalist layout with static brand logo and safe content", () => {
  const email = buildVerifyEmail({
    userName: '<script>alert(1)</script>Lan',
    actionUrl: "https://memoha.giaiphapmktvn.id.vn/verify?token=abc",
    expireMinutes: 60,
    userEmail: "lan@example.com",
  });

  assert.ok(email.subject.includes("Xác minh"));
  assert.ok(!email.html.includes("<script>"));
  assert.ok(email.html.includes("&lt;script&gt;alert(1)&lt;/script&gt;Lan"));
  assert.ok(email.html.includes("https://memoha.giaiphapmktvn.id.vn/verify?token=abc"));
  assert.ok(email.html.includes("https://memoha.giaiphapmktvn.id.vn/memoha.png"));
  assert.ok(email.html.includes('alt="Memoha"'));
  assert.ok(email.html.includes("#4B443E")); // Forest green primary button
  assert.ok(email.html.includes("#F7F5F0")); // Warm background
  assert.ok(email.text.includes("https://memoha.giaiphapmktvn.id.vn/verify?token=abc"));
});

test("buildResetPasswordEmail renders reset layout with static brand logo and expire note", () => {
  const email = buildResetPasswordEmail({
    userName: "Minh",
    actionUrl: "https://memoha.giaiphapmktvn.id.vn/reset?token=xyz",
    expireMinutes: 30,
    userEmail: "minh@example.com",
  });

  assert.ok(email.subject.includes("đặt lại"));
  assert.ok(email.html.includes("30"));
  assert.ok(email.html.includes("https://memoha.giaiphapmktvn.id.vn/reset?token=xyz"));
  assert.ok(email.html.includes("https://memoha.giaiphapmktvn.id.vn/memoha.png"));
  assert.ok(email.html.includes('alt="Memoha"'));
  assert.ok(email.text.includes("30"));
});

test("buildPasswordChangedEmail renders security advisory with static brand logo", () => {
  const email = buildPasswordChangedEmail({
    userName: "Minh",
    userEmail: "minh@example.com",
    resetPasswordUrl: "https://memoha.giaiphapmktvn.id.vn/forgot-password",
    changeTime: "14:00, 06/11/2026",
  });

  assert.ok(email.subject.includes("thay đổi"));
  assert.ok(email.html.includes("14:00, 06/11/2026"));
  assert.ok(email.html.includes("https://memoha.giaiphapmktvn.id.vn/forgot-password"));
  assert.ok(email.html.includes("https://memoha.giaiphapmktvn.id.vn/memoha.png"));
  assert.ok(email.html.includes('alt="Memoha"'));
  assert.ok(email.text.includes("14:00, 06/11/2026"));
});

test("buildReminderTemplate renders personalized reminder with static brand logo and without XSS", () => {
  const email = buildReminderTemplate({
    userName: "<b>Hoàng</b>",
    eventTitle: '<img src=x onerror=alert(1)>Sinh nhật Mẹ',
    occurrenceDate: "10/05/2026",
    offsetDays: 1,
    eventsUrl: "https://memoha.giaiphapmktvn.id.vn/events",
    settingsUrl: "https://memoha.giaiphapmktvn.id.vn/settings",
  });

  assert.ok(email.subject.includes("Sinh nhật Mẹ"));
  assert.ok(!email.html.includes("<img src=x"));
  assert.ok(!email.html.includes("<b>Hoàng</b>"));
  assert.ok(email.html.includes("&lt;img src=x onerror=alert(1)&gt;Sinh nhật Mẹ"));
  assert.ok(email.html.includes("https://memoha.giaiphapmktvn.id.vn/memoha.png"));
  assert.ok(email.html.includes('alt="Memoha"'));
  assert.ok(email.html.includes("10/05/2026"));
  assert.ok(email.html.includes("https://memoha.giaiphapmktvn.id.vn/events"));
});
