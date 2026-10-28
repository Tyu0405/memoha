import type { ReminderJob, SendResult } from "./types.ts";

export interface ReminderBatchDependencies {
  claim(now: Date, limit: number): Promise<ReminderJob[]>;
  send(job: ReminderJob, now: Date): Promise<SendResult>;
}

export async function processReminderBatch(
  now: Date,
  dependencies: ReminderBatchDependencies,
): Promise<number> {
  const jobs = await dependencies.claim(now, 25);
  for (const job of jobs) await dependencies.send(job, now);
  return jobs.length;
}
