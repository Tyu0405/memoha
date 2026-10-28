import sql from "mssql";
import type { ReminderJob } from "./types.ts";
import { createWorkerPool } from "../server/db/pools.ts";
import { withUserContext } from "../server/db/tenant.ts";

export async function claimDueReminders(
  poolOrTx: sql.ConnectionPool | sql.Transaction,
  now: Date,
  limit: number,
): Promise<ReminderJob[]> {
  const req = poolOrTx.request()
    .input("now", now)
    .input("limit", Math.max(1, limit));

  // Atomic claim using UPDLOCK + READPAST so concurrent workers receive disjoint sets
  const claimed = await req.query(`
    WITH NextJobs AS (
      SELECT TOP (@limit) *
      FROM dbo.ReminderDeliveries WITH (UPDLOCK, READPAST, ROWLOCK)
      WHERE (
        (status = 'PENDING' AND due_at_utc <= @now AND (next_attempt_at IS NULL OR next_attempt_at <= @now))
        OR
        (status = 'PROCESSING' AND lease_until IS NOT NULL AND lease_until < @now)
      )
      AND attempt_count < 3
      ORDER BY due_at_utc ASC
    )
    UPDATE NextJobs
    SET
      status = 'PROCESSING',
      lease_until = DATEADD(minute, 5, @now),
      attempt_count = attempt_count + 1,
      updated_at = SYSUTCDATETIME()
    OUTPUT
      inserted.reminder_id,
      inserted.user_id,
      inserted.event_id,
      CONVERT(varchar(10), inserted.occurrence_date, 23) AS occurrence_date,
      inserted.offset_days,
      inserted.attempt_count;
  `);

  if (claimed.recordset.length === 0) return [];

  const claimedRows = claimed.recordset;
  const userIds = Array.from(new Set(claimedRows.map(r => String(r.user_id))));
  const usersRequest = poolOrTx.request();
  const userParams = userIds.map((id, index) => {
    const name = `user${index}`;
    usersRequest.input(name, sql.VarChar(36), id);
    return `@${name}`;
  });
  const usersRes = await usersRequest.query(`SELECT id, email, name FROM dbo.[user] WHERE id IN (${userParams.join(",")})`);

  const userMap = new Map<string, { email: string; name: string }>();
  for (const u of usersRes.recordset) {
    userMap.set(String(u.id).toLowerCase(), { email: u.email, name: u.name });
  }

  const eventMap = new Map<string, string>();
  for (const userId of userIds) {
    const eventIds = Array.from(new Set(claimedRows
      .filter(row => String(row.user_id) === userId)
      .map(row => String(row.event_id))));
    const titles = await withUserContext(userId, async tx => {
      const request = tx.request();
      const eventParams = eventIds.map((id, index) => {
        const name = `event${index}`;
        request.input(name, sql.UniqueIdentifier, id);
        return `@${name}`;
      });
      return request.query<{ event_id: string; title: string }>(`
        SELECT event_id, title FROM dbo.SchedulesEvents WHERE event_id IN (${eventParams.join(",")});
      `);
    }, createWorkerPool);
    for (const event of titles.recordset) {
      eventMap.set(String(event.event_id).toLowerCase(), event.title);
    }
  }

  const jobs: ReminderJob[] = [];
  for (const row of claimedRows) {
    const user = userMap.get(String(row.user_id).toLowerCase()) || { email: "", name: "" };
    const title = eventMap.get(String(row.event_id).toLowerCase()) || "Dịp quan trọng";

    jobs.push({
      reminderId: String(row.reminder_id).toLowerCase(),
      userId: String(row.user_id).toLowerCase(),
      userEmail: user.email,
      userName: user.name,
      eventId: String(row.event_id).toLowerCase(),
      eventTitle: title,
      occurrenceDate: row.occurrence_date,
      offsetDays: row.offset_days,
      attemptCount: row.attempt_count,
    });
  }

  return jobs;
}
