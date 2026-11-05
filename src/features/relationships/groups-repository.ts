import type sql from "mssql";
import type { RelationshipGroupItem, SystemGroupCode } from "./types.ts";

export async function listGroups(
  tx: sql.Transaction,
  userId: string
): Promise<RelationshipGroupItem[]> {
  const result = await tx.request()
    .input("userId", userId)
    .query(`
      SELECT
        rg.group_id,
        rg.name,
        rg.system_code,
        COUNT(r.relative_id) AS relatives_count
      FROM dbo.RelationshipGroups rg
      LEFT JOIN dbo.Relatives r ON r.group_id = rg.group_id AND r.user_id = rg.user_id AND r.is_hidden = 0
      WHERE rg.user_id = @userId
      GROUP BY rg.group_id, rg.name, rg.system_code
      ORDER BY
        CASE rg.system_code
          WHEN 'FAMILY' THEN 1
          WHEN 'ROMANTIC' THEN 2
          WHEN 'CLOSE_FRIEND' THEN 3
          WHEN 'ACQUAINTANCE' THEN 4
          ELSE 5
        END,
        rg.name ASC
    `);

  return result.recordset.map((row: any) => ({
    groupId: row.group_id,
    name: row.name,
    systemCode: (row.system_code as SystemGroupCode) ?? null,
    isSystemDefault: row.system_code !== null,
    relativesCount: Number(row.relatives_count || 0),
  }));
}

export async function createGroup(
  tx: sql.Transaction,
  userId: string,
  name: string
): Promise<RelationshipGroupItem> {
  const trimmed = name?.trim();
  if (!trimmed || trimmed.length === 0) {
    const err = new Error("Tên nhóm không được để trống.");
    (err as any).statusCode = 400;
    throw err;
  }
  if (trimmed.length > 64) {
    const err = new Error("Tên nhóm tối đa 64 ký tự.");
    (err as any).statusCode = 400;
    throw err;
  }

  // Check duplicate case-insensitive
  const existing = await tx.request()
    .input("userId", userId)
    .input("name", trimmed)
    .query("SELECT name FROM dbo.RelationshipGroups WHERE user_id = @userId AND name = @name");

  if (existing.recordset.length > 0) {
    const canonicalName = existing.recordset[0].name || trimmed;
    const err = new Error(`Tên nhóm '${canonicalName}' đã tồn tại.`);
    (err as any).code = "GROUP_NAME_EXISTS";
    (err as any).statusCode = 409;
    throw err;
  }

  let row: any;
  try {
    const result = await tx.request()
      .input("userId", userId)
      .input("name", trimmed)
      .query(`
        INSERT INTO dbo.RelationshipGroups (user_id, name, system_code)
        OUTPUT INSERTED.*
        VALUES (@userId, @name, NULL)
      `);
    row = result.recordset[0];
  } catch (sqlErr: any) {
    if (
      sqlErr.number === 2627 ||
      sqlErr.number === 2601 ||
      sqlErr.message?.includes("UQ_RelationshipGroups_User_Name")
    ) {
      const err = new Error(`Tên nhóm '${trimmed}' đã tồn tại.`);
      (err as any).code = "GROUP_NAME_EXISTS";
      (err as any).statusCode = 409;
      throw err;
    }
    throw sqlErr;
  }

  return {
    groupId: row.group_id,
    name: row.name,
    systemCode: null,
    isSystemDefault: false,
    relativesCount: 0,
  };
}

export async function updateGroup(
  tx: sql.Transaction,
  userId: string,
  groupId: string,
  name: string
): Promise<RelationshipGroupItem | null> {
  const trimmed = name?.trim();
  if (!trimmed || trimmed.length === 0) {
    const err = new Error("Tên nhóm không được để trống.");
    (err as any).statusCode = 400;
    throw err;
  }
  if (trimmed.length > 64) {
    const err = new Error("Tên nhóm tối đa 64 ký tự.");
    (err as any).statusCode = 400;
    throw err;
  }

  const current = await tx.request()
    .input("userId", userId)
    .input("groupId", groupId)
    .query("SELECT group_id, system_code FROM dbo.RelationshipGroups WHERE user_id = @userId AND group_id = @groupId");

  if (!current.recordset.length) return null;

  // Check duplicate with another group
  const dup = await tx.request()
    .input("userId", userId)
    .input("groupId", groupId)
    .input("name", trimmed)
    .query("SELECT name FROM dbo.RelationshipGroups WHERE user_id = @userId AND name = @name AND group_id <> @groupId");

  if (dup.recordset.length > 0) {
    const canonicalName = dup.recordset[0].name || trimmed;
    const err = new Error(`Tên nhóm '${canonicalName}' đã tồn tại.`);
    (err as any).code = "GROUP_NAME_EXISTS";
    (err as any).statusCode = 409;
    throw err;
  }

  const result = await tx.request()
    .input("userId", userId)
    .input("groupId", groupId)
    .input("name", trimmed)
    .query(`
      UPDATE dbo.RelationshipGroups
      SET name = @name, updated_at = SYSUTCDATETIME()
      OUTPUT INSERTED.*
      WHERE user_id = @userId AND group_id = @groupId;

      -- Update denormalized relationship_group column in Relatives
      UPDATE dbo.Relatives
      SET relationship_group = @name
      WHERE user_id = @userId AND group_id = @groupId;
    `);

  const countRes = await tx.request()
    .input("userId", userId)
    .input("groupId", groupId)
    .query("SELECT COUNT(1) AS count FROM dbo.Relatives WHERE user_id = @userId AND group_id = @groupId AND is_hidden = 0");

  const row = result.recordset[0];
  return {
    groupId: row.group_id,
    name: row.name,
    systemCode: (row.system_code as SystemGroupCode) ?? null,
    isSystemDefault: row.system_code !== null,
    relativesCount: Number(countRes.recordset[0]?.count || 0),
  };
}

export async function deleteGroup(
  tx: sql.Transaction,
  userId: string,
  groupId: string
): Promise<void> {
  const current = await tx.request()
    .input("userId", userId)
    .input("groupId", groupId)
    .query(`
      SELECT
        group_id,
        name,
        (SELECT COUNT(1) FROM dbo.Relatives WHERE user_id = @userId AND group_id = @groupId AND is_hidden = 0) AS relatives_count
      FROM dbo.RelationshipGroups
      WHERE user_id = @userId AND group_id = @groupId
    `);

  if (!current.recordset.length) {
    const err = new Error("Không tìm thấy nhóm quan hệ.");
    (err as any).statusCode = 404;
    throw err;
  }

  const row = current.recordset[0];
  const count = Number(row.relatives_count || 0);

  if (count > 0) {
    const err = new Error("Không thể xóa nhóm đang có người thân. Vui lòng chuyển những người này sang nhóm khác trước khi xóa.");
    (err as any).code = "GROUP_IN_USE";
    (err as any).statusCode = 409;
    throw err;
  }

  await tx.request()
    .input("userId", userId)
    .input("groupId", groupId)
    .query("DELETE FROM dbo.RelationshipGroups WHERE user_id = @userId AND group_id = @groupId");
}
