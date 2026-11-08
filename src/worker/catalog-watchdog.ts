import { createWorkerPool } from "../server/db/pools.ts";
import { runWatchdogScan, type WatchdogRunResponse } from "../features/catalog/watchdog.ts";

const WATCHDOG_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours
let lastWatchdogRunAtMs: number | null = null;

export async function runCatalogWatchdogBatch(
  now: Date = new Date(),
  options?: { force?: boolean; batchSize?: number },
): Promise<WatchdogRunResponse | null> {
  if (
    !options?.force &&
    lastWatchdogRunAtMs !== null &&
    now.getTime() - lastWatchdogRunAtMs < WATCHDOG_INTERVAL_MS
  ) {
    return null;
  }

  const pool = createWorkerPool();
  try {
    await pool.connect();
    const result = await runWatchdogScan(
      {
        limit: options?.batchSize ?? 25,
        autoHideBroken: false,
      },
      pool,
    );
    lastWatchdogRunAtMs = now.getTime();
    console.log(`[CatalogWatchdog] Batch completed: attemptedCount=${result.attemptedCount}, checkedCount=${result.checkedCount}, pendingCount=${result.pendingCount}`);
    return result;
  } finally {
    await pool.close();
  }
}
