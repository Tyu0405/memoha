import assert from "node:assert/strict";
import { test } from "node:test";
import { processReminderBatch } from "../../src/worker/cycle.ts";
import type { ReminderJob } from "../../src/worker/types.ts";

test("worker claims one bounded batch and sends each job sequentially", async () => {
  const now = new Date("2026-05-09T01:00:00Z");
  const jobs = ["one", "two"].map(reminderId => ({
    reminderId,
    userId: "usr-1",
    userEmail: "owner@example.test",
    userName: "Hoàng",
    eventId: "evt-1",
    eventTitle: "Sinh nhật Mẹ",
    occurrenceDate: "2026-05-10",
    offsetDays: 1,
    attemptCount: 1,
  })) satisfies ReminderJob[];
  const sequence: string[] = [];

  const count = await processReminderBatch(now, {
    claim: async (claimNow, limit) => {
      assert.equal(claimNow, now);
      assert.equal(limit, 25);
      sequence.push("claimed");
      return jobs;
    },
    send: async (job, sendNow) => {
      assert.equal(sendNow, now);
      sequence.push(job.reminderId);
      return "SENT";
    },
  });

  assert.equal(count, 2);
  assert.deepEqual(sequence, ["claimed", "one", "two"]);
});
