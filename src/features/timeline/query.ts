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
    .input("topCount", queryLimit);

  let whereClause = "WHERE i.user_id = @userId";

  if (input.relativeId) {
    req.input("relativeId", input.relativeId);
    whereClause += " AND i.relative_id = @relativeId";
  }

  if (input.before) {
    req.input("beforeAt", input.before.at);
    req.input("beforeId", input.before.id);
    whereClause += " AND (i.occurred_at_utc < @beforeAt OR (i.occurred_at_utc = @beforeAt AND i.interaction_id < @beforeId))";
  }

  const result = await req.query(`
    SELECT TOP (@topCount)
      i.interaction_id,
      i.relative_id,
      r.full_name,
      i.interaction_type,
      i.occurred_at_utc,
      i.note
    FROM dbo.InteractionNotes i
    INNER JOIN dbo.Relatives r
      ON i.relative_id = r.relative_id AND i.user_id = r.user_id
    ${whereClause}
    ORDER BY i.occurred_at_utc DESC, i.interaction_id DESC
  `);

  const hasMore = result.recordset.length > limit;
  const pageRows = hasMore ? result.recordset.slice(0, limit) : result.recordset;

  const items: TimelineItem[] = pageRows.map(row => ({
    id: row.interaction_id,
    relativeId: row.relative_id,
    relativeName: row.full_name,
    type: row.interaction_type,
    occurredAtUtc: new Date(row.occurred_at_utc),
    note: row.note,
    source: "INTERACTION",
  }));

  let nextCursor: string | null = null;
  if (hasMore && items.length > 0) {
    const lastItem = items[items.length - 1];
    nextCursor = encodeCursor(lastItem.occurredAtUtc, lastItem.id);
  }

  return { items, nextCursor };
}
