import type sql from "mssql";
import type { GetTimelineInput, TimelineCursor, TimelineItem, TimelineResult } from "./types.ts";

export function encodeCursor(at: Date, id: string): string {
  return Buffer.from(`${at.toISOString()}|${id}`, "utf8").toString("base64url");
}

export function decodeCursor(cursor: string): TimelineCursor {
  try {
    const raw = Buffer.from(cursor, "base64url").toString("utf8");
    const sep = raw.indexOf("|");
    if (sep === -1) throw new Error("Invalid cursor format");
    const isoDate = raw.slice(0, sep);
    const id = raw.slice(sep + 1);
    if (!isoDate || !id) throw new Error("Invalid cursor format");
    const at = new Date(isoDate);
    if (Number.isNaN(at.getTime())) throw new Error("Invalid cursor date");
    return { at, id };
  } catch {
    throw new Error("Invalid pagination cursor");
  }
}

export async function getTimeline(
  tx: sql.Transaction,
  userId: string,
  input: GetTimelineInput,
): Promise<TimelineResult> {
  const limit = Math.max(1, Math.min(input.limit ?? 20, 50));
  const queryLimit = limit + 1;

  const req = tx.request()
    .input("userId", userId)
    .input("topCount", queryLimit)
    .input("targetRelId", input.relativeId || null);

  let filterWhere = "WHERE user_id = @userId";

  if (input.relativeId) {
    filterWhere += " AND matches_relative = 1";
  }

  if (input.before) {
    req.input("beforeAt", input.before.at);
    req.input("beforeId", input.before.id);
    filterWhere += " AND (occurred_at_utc < @beforeAt OR (occurred_at_utc = @beforeAt AND id < @beforeId))";
  }

  const result = await req.query(`
    WITH CombinedTimeline AS (
      SELECT
        i.interaction_id AS id,
        i.relative_id,
        r.full_name AS relative_name,
        i.interaction_type AS type,
        i.occurred_at_utc,
        i.note,
        'INTERACTION' AS source,
        i.user_id,
        CASE WHEN @targetRelId IS NOT NULL AND i.relative_id = @targetRelId THEN 1 ELSE 0 END AS matches_relative
      FROM dbo.InteractionNotes i
      INNER JOIN dbo.Relatives r
        ON i.relative_id = r.relative_id AND i.user_id = r.user_id
      WHERE i.user_id = @userId

      UNION ALL

      SELECT
        c.completion_id AS id,
        ISNULL(p.relative_id, '00000000-0000-0000-0000-000000000000') AS relative_id,
        ISNULL(p.full_name, e.title) AS relative_name,
        e.event_type AS type,
        c.completed_at_utc AS occurred_at_utc,
        e.title AS note,
        'EVENT' AS source,
        c.user_id,
        CASE
          WHEN @targetRelId IS NOT NULL AND EXISTS (
            SELECT 1 FROM dbo.EventParticipants ep
            WHERE ep.event_id = c.event_id AND ep.user_id = c.user_id AND ep.relative_id = @targetRelId
          ) THEN 1
          ELSE 0
        END AS matches_relative
      FROM dbo.EventCompletions c
      INNER JOIN dbo.SchedulesEvents e
        ON c.event_id = e.event_id AND c.user_id = e.user_id
      OUTER APPLY (
        SELECT TOP 1 ep.relative_id, r.full_name
        FROM dbo.EventParticipants ep
        INNER JOIN dbo.Relatives r
          ON ep.relative_id = r.relative_id AND ep.user_id = r.user_id
        WHERE ep.event_id = c.event_id AND ep.user_id = c.user_id
        ORDER BY CASE WHEN @targetRelId IS NOT NULL AND ep.relative_id = @targetRelId THEN 0 ELSE 1 END
      ) p
      WHERE c.user_id = @userId
    )
    SELECT TOP (@topCount)
      id,
      relative_id,
      relative_name,
      type,
      occurred_at_utc,
      note,
      source
    FROM CombinedTimeline
    ${filterWhere}
    ORDER BY occurred_at_utc DESC, id DESC
  `);

  const hasMore = result.recordset.length > limit;
  const pageRows = hasMore ? result.recordset.slice(0, limit) : result.recordset;

  const items: TimelineItem[] = pageRows.map(row => ({
    id: row.id,
    relativeId: row.relative_id,
    relativeName: row.relative_name,
    type: row.type,
    occurredAtUtc: new Date(row.occurred_at_utc),
    note: row.note,
    source: row.source,
  }));

  let nextCursor: string | null = null;
  if (hasMore && items.length > 0) {
    const lastItem = items[items.length - 1];
    nextCursor = encodeCursor(lastItem.occurredAtUtc, lastItem.id);
  }

  return { items, nextCursor };
}
