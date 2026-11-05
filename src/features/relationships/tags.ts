import type sql from "mssql";

export type TagType = "LIKE" | "TABOO";

export interface RelativeTag {
  tagId: string;
  userId: string;
  relativeId: string;
  tagType: TagType;
  tagText: string;
  normalizedTag: string;
  createdAt: Date;
}

export function normalizeTag(text: string): string {
  if (!text) return "";
  return text.trim().toLowerCase().normalize("NFC").replace(/\s+/g, " ");
}

function mapTag(row: any): RelativeTag {
  return {
    tagId: row.tag_id,
    userId: row.user_id,
    relativeId: row.relative_id,
    tagType: row.tag_type,
    tagText: row.tag_text,
    normalizedTag: row.normalized_tag,
    createdAt: new Date(row.created_at),
  };
}

export async function addTag(
  tx: sql.Transaction,
  userId: string,
  relativeId: string,
  type: TagType,
  text: string
): Promise<RelativeTag> {
  if (type !== "LIKE" && type !== "TABOO") {
    throw new Error("Loại thẻ không hợp lệ. Chỉ chấp nhận: LIKE hoặc TABOO.");
  }

  const trimmed = text?.trim();
  if (!trimmed || trimmed.length === 0 || trimmed.length > 128) {
    throw new Error("Nội dung thẻ không được để trống và tối đa 128 ký tự.");
  }

  // Ensure relative belongs to user
  const relCheck = await tx.request()
    .input("userId", userId)
    .input("relativeId", relativeId)
    .query("SELECT 1 FROM dbo.Relatives WITH (UPDLOCK,HOLDLOCK) WHERE relative_id = @relativeId AND user_id = @userId AND is_hidden = 0");

  if (!relCheck.recordset.length) {
    throw new Error("Không tìm thấy người thân hoặc không có quyền thao tác.");
  }

  const normalized = normalizeTag(trimmed);

  const result = await tx.request()
    .input("userId", userId)
    .input("relativeId", relativeId)
    .input("tagType", type)
    .input("tagText", trimmed.slice(0, 128))
    .input("normalizedTag", normalized.slice(0, 128))
    .query(`
      INSERT INTO dbo.RelativeTags (user_id, relative_id, tag_type, tag_text, normalized_tag)
      OUTPUT INSERTED.*
      VALUES (@userId, @relativeId, @tagType, @tagText, @normalizedTag)
    `);

  return mapTag(result.recordset[0]);
}

export async function removeTag(
  tx: sql.Transaction,
  userId: string,
  tagId: string
): Promise<boolean> {
  const result = await tx.request()
    .input("userId", userId)
    .input("tagId", tagId)
    .query(`
      DELETE FROM dbo.RelativeTags
      WHERE tag_id = @tagId AND user_id = @userId
    `);

  return (result.rowsAffected[0] ?? 0) > 0;
}

export async function listTags(
  tx: sql.Transaction,
  userId: string,
  relativeId: string
): Promise<RelativeTag[]> {
  const result = await tx.request()
    .input("userId", userId)
    .input("relativeId", relativeId)
    .query(`
      SELECT * FROM dbo.RelativeTags
      WHERE user_id = @userId AND relative_id = @relativeId
      ORDER BY tag_type ASC, created_at ASC
    `);

  return result.recordset.map(mapTag);
}
