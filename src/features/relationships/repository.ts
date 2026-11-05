import type sql from "mssql";
import {
  type Relative,
  type RelativeInput,
  type SystemGroupCode,
  isValidRelationshipGroup,
} from "./types.ts";

function mapRelative(row: any): Relative {
  return {
    relativeId: row.relative_id,
    userId: row.user_id,
    fullName: row.full_name,
    nickname: row.nickname ?? null,
    groupId: row.group_id ?? null,
    relationshipGroup: row.group_name ?? row.relationship_group ?? "",
    systemCode: row.group_id
      ? ((row.system_code as SystemGroupCode) ?? null)
      : (row.system_code as SystemGroupCode) ?? (
          row.relationship_group === "Bạn thân" ? "CLOSE_FRIEND" :
          row.relationship_group === "Gia đình" ? "FAMILY" :
          row.relationship_group === "Người thương" ? "ROMANTIC" :
          row.relationship_group === "Bạn bè" ? "ACQUAINTANCE" : null
        ),
    privateNote: row.private_note ?? null,
    introducedByNote: row.introduced_by_note ?? null,
    birthdayCalendar: row.birthday_calendar ?? null,
    solarMonth: row.solar_month ?? null,
    solarDay: row.solar_day ?? null,
    lunarDay: row.lunar_day ?? null,
    lunarMonth: row.lunar_month ?? null,
    lunarIsLeapMonth: row.lunar_is_leap_month ?? null,
    lastContactAt: row.last_contact_at ? new Date(row.last_contact_at) : null,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

export function validateRelativeInput(input: Partial<RelativeInput>, isUpdate = false) {
  if (!isUpdate || input.fullName !== undefined) {
    if (!input.fullName || !input.fullName.trim()) {
      throw new Error("Tên người thân không được để trống.");
    }
  }

  if (!isUpdate || input.relationshipGroup !== undefined || input.groupId !== undefined) {
    if (input.relationshipGroup !== undefined && !isValidRelationshipGroup(input.relationshipGroup)) {
      throw new Error("Nhóm quan hệ không hợp lệ.");
    }
  }

  const cal = input.birthdayCalendar;
  const hasSolar = (input.solarMonth !== undefined && input.solarMonth !== null) || (input.solarDay !== undefined && input.solarDay !== null);
  const hasLunar = (input.lunarMonth !== undefined && input.lunarMonth !== null) || (input.lunarDay !== undefined && input.lunarDay !== null);

  if (hasSolar && hasLunar) {
    throw new Error("Xung đột ngày sinh: không thể cung cấp đồng thời ngày dương lịch và âm lịch.");
  }

  if (cal === "SOLAR") {
    if (!input.solarMonth || !input.solarDay || hasLunar) {
      throw new Error("Ngày sinh dương lịch yêu cầu tháng (1–12) và ngày (1–31) hợp lệ.");
    }
    if (input.solarMonth < 1 || input.solarMonth > 12 || input.solarDay < 1 || input.solarDay > 31) {
      throw new Error("Ngày hoặc tháng dương lịch nằm ngoài khoảng hợp lệ.");
    }
  } else if (cal === "LUNAR") {
    if (!input.lunarMonth || !input.lunarDay || hasSolar || input.lunarIsLeapMonth === undefined) {
      throw new Error("Ngày sinh âm lịch yêu cầu tháng (1–12), ngày (1–30) và cờ tháng nhuận.");
    }
    if (input.lunarMonth < 1 || input.lunarMonth > 12 || input.lunarDay < 1 || input.lunarDay > 30) {
      throw new Error("Ngày hoặc tháng âm lịch nằm ngoài khoảng hợp lệ.");
    }
  } else if (!cal && (hasSolar || hasLunar)) {
    throw new Error("Không được khai báo ngày sinh khi chưa chọn loại lịch (SOLAR hoặc LUNAR).");
  }
}

async function resolveGroup(
  tx: sql.Transaction,
  userId: string,
  groupId?: string | null,
  relationshipGroupName?: string | null
): Promise<{ groupId: string; groupName: string; systemCode: SystemGroupCode | null }> {
  if (groupId) {
    const res = await tx.request()
      .input("userId", userId)
      .input("groupId", groupId)
      .query("SELECT group_id, name, system_code FROM dbo.RelationshipGroups WHERE user_id = @userId AND group_id = @groupId");

    if (!res.recordset.length) {
      const err = new Error("Nhóm quan hệ không tồn tại.");
      (err as any).statusCode = 400;
      throw err;
    }
    const row = res.recordset[0];
    return { groupId: row.group_id, groupName: row.name, systemCode: row.system_code ?? null };
  }

  if (relationshipGroupName) {
    const trimmed = relationshipGroupName.trim();
    const res = await tx.request()
      .input("userId", userId)
      .input("name", trimmed)
      .query("SELECT TOP 1 group_id, name, system_code FROM dbo.RelationshipGroups WHERE user_id = @userId AND name = @name");

    if (res.recordset.length) {
      const row = res.recordset[0];
      return { groupId: row.group_id, groupName: row.name, systemCode: row.system_code ?? null };
    }

    // Check if user has no groups at all; self-heal by seeding 4 canonical groups
    const all = await tx.request()
      .input("userId", userId)
      .query("SELECT COUNT(1) AS count FROM dbo.RelationshipGroups WHERE user_id = @userId");

    if (Number(all.recordset[0]?.count || 0) === 0) {
      await tx.request().input("userId", userId).query(`
        INSERT INTO dbo.RelationshipGroups (group_id, user_id, name, system_code)
        VALUES
          (NEWID(), @userId, N'Gia đình', 'FAMILY'),
          (NEWID(), @userId, N'Người thương', 'ROMANTIC'),
          (NEWID(), @userId, N'Bạn thân', 'CLOSE_FRIEND'),
          (NEWID(), @userId, N'Bạn bè', 'ACQUAINTANCE');
      `);

      const retry = await tx.request()
        .input("userId", userId)
        .input("name", trimmed)
        .query("SELECT TOP 1 group_id, name, system_code FROM dbo.RelationshipGroups WHERE user_id = @userId AND name = @name");

      if (retry.recordset.length) {
        const row = retry.recordset[0];
        return { groupId: row.group_id, groupName: row.name, systemCode: row.system_code ?? null };
      }
    }

    const err = new Error(`Nhóm quan hệ '${trimmed}' không tồn tại.`);
    (err as any).statusCode = 400;
    throw err;
  }

  const err = new Error("Vui lòng chọn nhóm quan hệ.");
  (err as any).statusCode = 400;
  throw err;
}

export async function createRelative(
  tx: sql.Transaction,
  userId: string,
  input: RelativeInput
): Promise<Relative> {
  validateRelativeInput(input);

  const groupInfo = await resolveGroup(tx, userId, input.groupId, input.relationshipGroup);

  const request = tx.request()
    .input("userId", userId)
    .input("fullName", input.fullName.trim().slice(0, 255))
    .input("nickname", input.nickname?.trim().slice(0, 255) || null)
    .input("groupId", groupInfo.groupId)
    .input("relationshipGroup", groupInfo.groupName)
    .input("privateNote", input.privateNote?.trim() || null)
    .input("introducedByNote", input.introducedByNote?.trim().slice(0, 500) || null)
    .input("birthdayCalendar", input.birthdayCalendar || null)
    .input("solarMonth", input.solarMonth ?? null)
    .input("solarDay", input.solarDay ?? null)
    .input("lunarDay", input.lunarDay ?? null)
    .input("lunarMonth", input.lunarMonth ?? null)
    .input("lunarIsLeapMonth", input.lunarIsLeapMonth ?? null);

  const result = await request.query(`
    INSERT INTO dbo.Relatives (
      user_id, full_name, nickname, group_id, relationship_group, private_note, introduced_by_note,
      birthday_calendar, solar_month, solar_day, lunar_day, lunar_month, lunar_is_leap_month
    )
    OUTPUT INSERTED.*
    VALUES (
      @userId, @fullName, @nickname, @groupId, @relationshipGroup, @privateNote, @introducedByNote,
      @birthdayCalendar, @solarMonth, @solarDay, @lunarDay, @lunarMonth, @lunarIsLeapMonth
    )
  `);

  const inserted = result.recordset[0];
  inserted.group_name = groupInfo.groupName;
  inserted.system_code = groupInfo.systemCode;
  return mapRelative(inserted);
}

export async function getRelative(
  tx: sql.Transaction,
  userId: string,
  relativeId: string
): Promise<Relative | null> {
  const result = await tx.request()
    .input("userId", userId)
    .input("relativeId", relativeId)
    .query(`
      SELECT r.*, rg.name AS group_name, rg.system_code
      FROM dbo.Relatives r
      LEFT JOIN dbo.RelationshipGroups rg ON rg.user_id = r.user_id AND (rg.group_id = r.group_id OR (r.group_id IS NULL AND rg.name = r.relationship_group COLLATE DATABASE_DEFAULT))
      WHERE r.relative_id = @relativeId AND r.user_id = @userId AND r.is_hidden = 0
    `);

  if (!result.recordset.length) return null;
  return mapRelative(result.recordset[0]);
}

export async function listRelatives(
  tx: sql.Transaction,
  userId: string,
  options?: { group?: string; groupId?: string }
): Promise<Relative[]> {
  let query = `
    SELECT r.*, rg.name AS group_name, rg.system_code
    FROM dbo.Relatives r
    LEFT JOIN dbo.RelationshipGroups rg ON rg.user_id = r.user_id AND rg.group_id = r.group_id
    WHERE r.user_id = @userId AND r.is_hidden = 0
  `;
  const request = tx.request().input("userId", userId);

  if (options?.groupId) {
    query += " AND r.group_id = @groupId";
    request.input("groupId", options.groupId);
  } else if (options?.group) {
    query += " AND (rg.name = @group COLLATE DATABASE_DEFAULT OR r.relationship_group = @group COLLATE DATABASE_DEFAULT)";
    request.input("group", options.group);
  }

  query += " ORDER BY r.full_name ASC, r.created_at DESC";

  const result = await request.query(query);
  return result.recordset.map(mapRelative);
}

export async function updateRelative(
  tx: sql.Transaction,
  userId: string,
  relativeId: string,
  input: Partial<RelativeInput>
): Promise<Relative | null> {
  validateRelativeInput(input, true);

  const current = await getRelative(tx, userId, relativeId);
  if (!current) return null;

  let groupInfo = {
    groupId: current.groupId || "",
    groupName: current.relationshipGroup,
    systemCode: current.systemCode,
  };

  if (input.groupId !== undefined || input.relationshipGroup !== undefined) {
    groupInfo = await resolveGroup(
      tx,
      userId,
      input.groupId !== undefined ? input.groupId : current.groupId,
      input.relationshipGroup !== undefined ? input.relationshipGroup : current.relationshipGroup
    );
  }

  const merged: RelativeInput = {
    fullName: input.fullName ?? current.fullName,
    nickname: input.nickname !== undefined ? input.nickname : current.nickname,
    groupId: groupInfo.groupId,
    relationshipGroup: groupInfo.groupName,
    privateNote: input.privateNote !== undefined ? input.privateNote : current.privateNote,
    introducedByNote: input.introducedByNote !== undefined ? input.introducedByNote : current.introducedByNote,
    birthdayCalendar: input.birthdayCalendar !== undefined ? input.birthdayCalendar : current.birthdayCalendar,
    solarMonth: input.solarMonth !== undefined ? input.solarMonth : current.solarMonth,
    solarDay: input.solarDay !== undefined ? input.solarDay : current.solarDay,
    lunarDay: input.lunarDay !== undefined ? input.lunarDay : current.lunarDay,
    lunarMonth: input.lunarMonth !== undefined ? input.lunarMonth : current.lunarMonth,
    lunarIsLeapMonth: input.lunarIsLeapMonth !== undefined ? input.lunarIsLeapMonth : current.lunarIsLeapMonth,
  };

  validateRelativeInput(merged);

  const result = await tx.request()
    .input("userId", userId)
    .input("relativeId", relativeId)
    .input("fullName", merged.fullName.trim().slice(0, 255))
    .input("nickname", merged.nickname?.trim().slice(0, 255) || null)
    .input("groupId", merged.groupId)
    .input("relationshipGroup", merged.relationshipGroup)
    .input("privateNote", merged.privateNote?.trim() || null)
    .input("introducedByNote", merged.introducedByNote?.trim().slice(0, 500) || null)
    .input("birthdayCalendar", merged.birthdayCalendar || null)
    .input("solarMonth", merged.solarMonth ?? null)
    .input("solarDay", merged.solarDay ?? null)
    .input("lunarDay", merged.lunarDay ?? null)
    .input("lunarMonth", merged.lunarMonth ?? null)
    .input("lunarIsLeapMonth", merged.lunarIsLeapMonth ?? null)
    .query(`
      UPDATE dbo.Relatives
      SET
        full_name = @fullName,
        nickname = @nickname,
        group_id = @groupId,
        relationship_group = @relationshipGroup,
        private_note = @privateNote,
        introduced_by_note = @introducedByNote,
        birthday_calendar = @birthdayCalendar,
        solar_month = @solarMonth,
        solar_day = @solarDay,
        lunar_day = @lunarDay,
        lunar_month = @lunarMonth,
        lunar_is_leap_month = @lunarIsLeapMonth,
        updated_at = SYSUTCDATETIME()
      OUTPUT INSERTED.*
      WHERE relative_id = @relativeId AND user_id = @userId AND is_hidden = 0
    `);

  if (!result.recordset.length) return null;
  const updated = result.recordset[0];
  updated.group_name = groupInfo.groupName;
  updated.system_code = groupInfo.systemCode;
  return mapRelative(updated);
}

export async function deleteRelative(
  tx: sql.Transaction,
  userId: string,
  relativeId: string
): Promise<"HIDDEN" | "DELETED" | null> {
  const exists = await tx.request()
    .input("userId", userId)
    .input("relativeId", relativeId)
    .query("SELECT 1 AS found FROM dbo.Relatives WHERE relative_id = @relativeId AND user_id = @userId");
  if (!exists.recordset.length) return null;

  const result = await tx.request()
    .input("user_id", userId)
    .input("relative_id", relativeId)
    .execute("dbo.DeleteRelative");
  return result.recordset[0]?.status ?? null;
}
