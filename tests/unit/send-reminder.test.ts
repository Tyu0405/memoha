import assert from "node:assert/strict";
import { test } from "node:test";
import type sql from "mssql";
import { sendReminder } from "../../src/worker/send-reminder.ts";
import type { ReminderJob } from "../../src/worker/types.ts";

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
