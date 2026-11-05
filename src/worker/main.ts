import { setTimeout as delay } from "node:timers/promises";
import { claimDueReminders } from "./claim.ts";
import { processReminderBatch } from "./cycle.ts";
import { sendReminder } from "./send-reminder.ts";
import { createWorkerPool } from "../server/db/pools.ts";
import { processFeedbackAttachmentCleanup, processUserUploadCleanup } from "./feedback-cleanup.ts";
import { processDateMediaCleanup } from "./date-media-cleanup.ts";

const intervalMs = 60_000;
const shutdown = new AbortController();

process.once("SIGINT", () => shutdown.abort());
process.once("SIGTERM", () => shutdown.abort());

async function runReminderCycle(now: Date): Promise<void> {
  const pool = createWorkerPool();
  try {
    await pool.connect();
    await processReminderBatch(now, {
      claim: (claimNow, limit) => claimDueReminders(pool, claimNow, limit),
      send: (job, sendNow) => sendReminder(pool, job, sendNow),
    });
  } finally {
    await pool.close();
  }
}

while (!shutdown.signal.aborted) {
  try {
    await runReminderCycle(new Date());
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error && typeof error.code === "string"
      ? error.code
      : "WORKER_ERROR";
    console.error("Reminder worker cycle failed", { code });
  }

  try { await processFeedbackAttachmentCleanup(); }
  catch (error) {
    const code = error && typeof error === "object" && "code" in error && typeof error.code === "string" ? error.code : "WORKER_ERROR";
    console.error("Feedback attachment cleanup failed", { code });
  }

  try { await processUserUploadCleanup(); }
  catch (error) {
    const code = error && typeof error === "object" && "code" in error && typeof error.code === "string" ? error.code : "WORKER_ERROR";
    console.error("User upload cleanup cycle failed", { code });
  }

  try { await processDateMediaCleanup(); }
  catch (error) {
    const code = error && typeof error === "object" && "code" in error && typeof error.code === "string" ? error.code : "WORKER_ERROR";
    console.error("Date media cleanup cycle failed", { code });
  }

  if (!shutdown.signal.aborted) {
    await delay(intervalMs, undefined, { signal: shutdown.signal }).catch(() => undefined);
  }
}
