import type sql from "mssql";
import type { InteractionNote, RecordInteractionInput } from "./types.ts";

function mapInteraction(row: any): InteractionNote {
  return {
    interactionId: row.interaction_id,
    userId: row.user_id,
    relativeId: row.relative_id,
    eventId: row.event_id ?? null,
    interactionType: row.interaction_type,
    occurredAtUtc: new Date(row.occurred_at_utc),
    note: row.note,
    createdAt: new Date(row.created_at),
  };
}

export async function recordInteraction(
  tx: sql.Transaction,
  userId: string,
  input: RecordInteractionInput
): Promise<InteractionNote> {
  if (!input.relativeId) {
    throw new Error("Chưa chọn người thân cho tương tác.");
  }
  const trimmedType = input.type?.trim();
  if (!trimmedType) {
    throw new Error("Loại tương tác không được để trống.");
  }
  const trimmedNote = input.note?.trim();
  if (!trimmedNote) {
    throw new Error("Nội dung ghi chú tương tác không được để trống.");
  }

  const occurredAt = new Date(input.occurredAtUtc);
  if (isNaN(occurredAt.getTime())) {
    throw new Error("Thời điểm tương tác không hợp lệ.");
  }

  const now = Date.now();
  if (occurredAt.getTime() > now + 60 * 1000) {
    throw new Error("Thời điểm tương tác không thể ở tương lai.");
  }

  // Verify relative belongs to user
  const relCheck = await tx.request()
    .input("userId", userId)
    .input("relativeId", input.relativeId)
    .query("SELECT relative_id, last_contact_at FROM dbo.Relatives WHERE relative_id = @relativeId AND user_id = @userId");

  if (!relCheck.recordset.length) {
    throw new Error("Không tìm thấy người thân hoặc không có quyền thao tác.");
  }

  // 1. Insert note
  const noteResult = await tx.request()
    .input("userId", userId)
    .input("relativeId", input.relativeId)
    .input("eventId", input.eventId ?? null)
    .input("type", trimmedType.slice(0, 64))
    .input("occurredAtUtc", occurredAt)
    .input("note", trimmedNote)
    .query(`
      INSERT INTO dbo.InteractionNotes (user_id, relative_id, event_id, interaction_type, occurred_at_utc, note)
      OUTPUT INSERTED.*
      VALUES (@userId, @relativeId, @eventId, @type, @occurredAtUtc, @note)
    `);

  // 2. Advance last_contact_at only if occurredAt is newer
  await tx.request()
    .input("userId", userId)
    .input("relativeId", input.relativeId)
    .input("occurredAtUtc", occurredAt)
    .query(`
      UPDATE dbo.Relatives
      SET
        last_contact_at = CASE
          WHEN last_contact_at IS NULL OR @occurredAtUtc > last_contact_at THEN @occurredAtUtc
          ELSE last_contact_at
        END,
        updated_at = SYSUTCDATETIME()
      WHERE relative_id = @relativeId AND user_id = @userId
    `);

  return mapInteraction(noteResult.recordset[0]);
}

export async function listInteractions(
  tx: sql.Transaction,
  userId: string,
  relativeId?: string
): Promise<InteractionNote[]> {
  let query = "SELECT * FROM dbo.InteractionNotes WHERE user_id = @userId";
  const request = tx.request().input("userId", userId);

  if (relativeId) {
    query += " AND relative_id = @relativeId";
    request.input("relativeId", relativeId);
  }

  query += " ORDER BY occurred_at_utc DESC, created_at DESC";

  const result = await request.query(query);
  return result.recordset.map(mapInteraction);
}
