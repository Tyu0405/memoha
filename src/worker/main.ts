import { setTimeout as delay } from "node:timers/promises";
import { claimDueReminders } from "./claim.ts";
import { processReminderBatch } from "./cycle.ts";
import { sendReminder } from "./send-reminder.ts";
import { createWorkerPool } from "../server/db/pools.ts";
import { processFeedbackAttachmentCleanup, processUserUploadCleanup } from "./feedback-cleanup.ts";
import { processDateMediaCleanup } from "./date-media-cleanup.ts";
import { runCatalogWatchdogBatch } from "./catalog-watchdog.ts";
import { isSystemSenderReady, readSystemMailSender } from "../server/mail/system-sender.ts";

const intervalMs = 60_000;
const shutdown = new AbortController();

process.once("SIGINT", () => shutdown.abort());
process.once("SIGTERM", () => shutdown.abort());

async function runReminderCycle(now: Date): Promise<void> {
  const pool = createWorkerPool();
  try {
    await pool.connect();
    const sender = await readSystemMailSender(pool);
    if (!isSystemSenderReady(sender)) {
      // Khi chưa cấu hình Gmail hợp lệ: Worker bỏ qua chu kỳ nhắc nhở nhẹ nhàng thay vì ghi nhận lỗi WORKER_ERROR
      return;
    }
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
    console.warn("Reminder worker cycle skipped/failed:", error instanceof Error ? error.message : error);
  }

  try { await processFeedbackAttachmentCleanup(); }
  catch (error) {
    console.warn("Feedback attachment cleanup skipped/failed:", error instanceof Error ? error.message : error);
  }

  try { await processUserUploadCleanup(); }
  catch (error) {
    console.warn("User upload cleanup skipped/failed:", error instanceof Error ? error.message : error);
  }

  try { await processDateMediaCleanup(); }
  catch (error) {
    console.warn("Date media cleanup skipped/failed:", error instanceof Error ? error.message : error);
  }

  try { await runCatalogWatchdogBatch(new Date()); }
  catch (error) {
    console.warn("Catalog watchdog batch skipped/failed:", error instanceof Error ? error.message : error);
  }

  if (!shutdown.signal.aborted) {
    await delay(intervalMs, undefined, { signal: shutdown.signal }).catch(() => undefined);
  }
}
