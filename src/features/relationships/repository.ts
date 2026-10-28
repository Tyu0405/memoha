import type sql from "mssql";
import {
  type Relative,
  type RelativeInput,
  isValidRelationshipGroup,
} from "./types.ts";

function mapRelative(row: any): Relative {
  return {
    relativeId: row.relative_id,
    userId: row.user_id,
    fullName: row.full_name,
    nickname: row.nickname ?? null,
    relationshipGroup: row.relationship_group,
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

  if (!isUpdate || input.relationshipGroup !== undefined) {
    if (!isValidRelationshipGroup(input.relationshipGroup)) {
      throw new Error("Nhóm quan hệ không hợp lệ. Chỉ chấp nhận: Gia đình, Người thương, Bạn thân, Bạn bè.");
    }
  }

  const cal = input.birthdayCalendar;
  const hasSolar = input.solarMonth !== undefined && input.solarMonth !== null || input.solarDay !== undefined && input.solarDay !== null;
  const hasLunar = input.lunarMonth !== undefined && input.lunarMonth !== null || input.lunarDay !== undefined && input.lunarDay !== null;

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

export async function createRelative(
  tx: sql.Transaction,
  userId: string,
  input: RelativeInput
): Promise<Relative> {
  validateRelativeInput(input);

  const request = tx.request()
    .input("userId", userId)
    .input("fullName", input.fullName.trim().slice(0, 255))
    .input("nickname", input.nickname?.trim().slice(0, 255) || null)
    .input("relationshipGroup", input.relationshipGroup)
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
      user_id, full_name, nickname, relationship_group, private_note, introduced_by_note,
      birthday_calendar, solar_month, solar_day, lunar_day, lunar_month, lunar_is_leap_month
    )
    OUTPUT INSERTED.*
    VALUES (
      @userId, @fullName, @nickname, @relationshipGroup, @privateNote, @introducedByNote,
      @birthdayCalendar, @solarMonth, @solarDay, @lunarDay, @lunarMonth, @lunarIsLeapMonth
    )
  `);

  return mapRelative(result.recordset[0]);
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
      SELECT * FROM dbo.Relatives
      WHERE relative_id = @relativeId AND user_id = @userId
    `);

  if (!result.recordset.length) return null;
  return mapRelative(result.recordset[0]);
}

export async function listRelatives(
  tx: sql.Transaction,
  userId: string,
  options?: { group?: string }
): Promise<Relative[]> {
  let query = "SELECT * FROM dbo.Relatives WHERE user_id = @userId";
  const request = tx.request().input("userId", userId);

  if (options?.group) {
    query += " AND relationship_group = @group";
    request.input("group", options.group);
  }

  query += " ORDER BY full_name ASC, created_at DESC";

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

  const merged: RelativeInput = {
    fullName: input.fullName ?? current.fullName,
    nickname: input.nickname !== undefined ? input.nickname : current.nickname,
    relationshipGroup: input.relationshipGroup ?? current.relationshipGroup,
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
      WHERE relative_id = @relativeId AND user_id = @userId
    `);

  if (!result.recordset.length) return null;
  return mapRelative(result.recordset[0]);
}

export async function deleteRelative(
  tx: sql.Transaction,
  userId: string,
  relativeId: string
): Promise<boolean> {
  const exists = await tx.request().input("userId", userId).input("relativeId", relativeId)
    .query("SELECT 1 AS found FROM dbo.Relatives WHERE relative_id=@relativeId AND user_id=@userId");
  if (!exists.recordset.length) return false;
  await tx.request().input("user_id", userId).input("relative_id", relativeId)
    .execute("dbo.DeleteRelative");
  return true;
}
