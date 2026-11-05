import sql from "mssql";
import { validateEventTypeName, type EventTypeModel } from "./event-type-utils.ts";
export { validateEventTypeName, type EventTypeModel } from "./event-type-utils.ts";

export async function listEventTypes(tx: sql.Transaction, userId: string): Promise<EventTypeModel[]> {
  const result = await tx.request().input("userId", sql.VarChar(36), userId).query(`
    SELECT t.event_type_id, t.display_name, t.seed_code, COUNT(e.event_id) AS used_events_count
    FROM dbo.UserEventTypes t
    LEFT JOIN dbo.SchedulesEvents e
      ON e.user_id=t.user_id AND e.event_type_id=t.event_type_id
    WHERE t.user_id=@userId
    GROUP BY t.event_type_id,t.display_name,t.seed_code
    ORDER BY t.display_name,t.event_type_id
  `);
  return result.recordset.map(row => ({
    id: String(row.event_type_id), code: row.seed_code ? String(row.seed_code) : null,
    seedCode: row.seed_code ? String(row.seed_code) : null, name: String(row.display_name),
    usedEventsCount: Number(row.used_events_count), isStarter: row.seed_code != null,
  }));
}

export class EventTypeError extends Error {
  constructor(readonly code: string, readonly statusCode: number, message: string, readonly usedEventsCount?: number) {
    super(message);
    this.name = "EventTypeError";
  }
}

function isSqlConflict(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && [2601, 2627].includes(Number((error as { number?: number }).number)));
}

export async function createEventType(tx: sql.Transaction, userId: string, rawName: unknown): Promise<EventTypeModel> {
  const { name, error } = validateEventTypeName(rawName);
  if (error) throw new EventTypeError("INVALID_REQUEST", 400, error);
  const normalizedName = name.normalize("NFC");
  const duplicate = await tx.request().input("userId", sql.VarChar(36), userId)
    .input("name", sql.NVarChar(64), normalizedName)
    .query("SELECT TOP (1) display_name FROM dbo.UserEventTypes WITH (UPDLOCK,HOLDLOCK,INDEX(UQ_UserEventTypes_User_Name)) WHERE user_id=@userId AND normalized_name=@name");
  if (duplicate.recordset.length) throw new EventTypeError("EVENT_TYPE_EXISTS", 409, "Tên loại dịp đã tồn tại. Vui lòng chọn tên khác.");
  let result;
  try {
    result = await tx.request().input("userId", sql.VarChar(36), userId)
      .input("name", sql.NVarChar(64), name).input("normalizedName", sql.NVarChar(64), normalizedName)
      .query(`INSERT dbo.UserEventTypes(user_id,display_name,normalized_name)
        OUTPUT inserted.event_type_id AS id, inserted.display_name AS name
        VALUES(@userId,@name,@normalizedName)`);
  } catch (cause) {
    if (isSqlConflict(cause)) throw new EventTypeError("EVENT_TYPE_EXISTS", 409, "Tên loại dịp đã tồn tại. Vui lòng chọn tên khác.");
    throw cause;
  }
  const row = result.recordset[0];
  return { id: String(row.id), code: null, seedCode: null, name: String(row.name), usedEventsCount: 0, isStarter: false };
}

export async function renameEventType(tx: sql.Transaction, userId: string, id: string, rawName: unknown): Promise<EventTypeModel> {
  const { name, error } = validateEventTypeName(rawName);
  if (error) throw new EventTypeError("INVALID_REQUEST", 400, error);
  const normalizedName = name.normalize("NFC");
  const existing = await tx.request().input("userId", sql.VarChar(36), userId)
    .input("id", sql.UniqueIdentifier, id)
    .query("SELECT display_name,seed_code FROM dbo.UserEventTypes WITH (UPDLOCK,HOLDLOCK) WHERE user_id=@userId AND event_type_id=@id");
  if (!existing.recordset.length) throw new EventTypeError("EVENT_TYPE_NOT_FOUND", 404, "Không tìm thấy loại dịp.");
  const duplicate = await tx.request().input("userId", sql.VarChar(36), userId).input("id", sql.UniqueIdentifier, id)
    .input("name", sql.NVarChar(64), normalizedName)
    .query("SELECT TOP (1) event_type_id FROM dbo.UserEventTypes WITH (UPDLOCK,HOLDLOCK,INDEX(UQ_UserEventTypes_User_Name)) WHERE user_id=@userId AND normalized_name=@name AND event_type_id<>@id");
  if (duplicate.recordset.length) throw new EventTypeError("EVENT_TYPE_EXISTS", 409, "Tên loại dịp đã tồn tại. Vui lòng chọn tên khác.");
  try {
    await tx.request().input("userId", sql.VarChar(36), userId).input("id", sql.UniqueIdentifier, id)
      .input("name", sql.NVarChar(64), name).input("normalizedName", sql.NVarChar(64), normalizedName)
      .query(`UPDATE dbo.UserEventTypes SET display_name=@name,normalized_name=@normalizedName,updated_at=SYSUTCDATETIME()
        WHERE user_id=@userId AND event_type_id=@id;
        UPDATE dbo.SchedulesEvents SET event_type=@name,updated_at=SYSUTCDATETIME()
        WHERE user_id=@userId AND event_type_id=@id;`);
  } catch (cause) {
    if (isSqlConflict(cause)) throw new EventTypeError("EVENT_TYPE_EXISTS", 409, "Tên loại dịp đã tồn tại. Vui lòng chọn tên khác.");
    throw cause;
  }
  const count = await tx.request().input("userId", sql.VarChar(36), userId).input("id", sql.UniqueIdentifier, id)
    .query("SELECT COUNT(*) AS count FROM dbo.SchedulesEvents WHERE user_id=@userId AND event_type_id=@id");
  const seedCode = existing.recordset[0].seed_code ? String(existing.recordset[0].seed_code) : null;
  return { id, code: seedCode, seedCode, name, usedEventsCount: Number(count.recordset[0].count), isStarter: seedCode != null };
}

export async function deleteEventType(tx: sql.Transaction, userId: string, id: string): Promise<void> {
  const result = await tx.request().input("userId", sql.VarChar(36), userId).input("id", sql.UniqueIdentifier, id)
    .query(`SELECT COUNT(e.event_id) AS used_events_count
      FROM dbo.UserEventTypes t WITH (UPDLOCK,HOLDLOCK)
      LEFT JOIN dbo.SchedulesEvents e WITH (UPDLOCK,HOLDLOCK,INDEX(IX_SchedulesEvents_user_event_type))
        ON e.user_id=t.user_id AND e.event_type_id=t.event_type_id
      WHERE t.user_id=@userId AND t.event_type_id=@id
      GROUP BY t.event_type_id`);
  if (!result.recordset.length) throw new EventTypeError("EVENT_TYPE_NOT_FOUND", 404, "Không tìm thấy loại dịp.");
  const usedEventsCount = Number(result.recordset[0].used_events_count);
  if (usedEventsCount > 0) throw new EventTypeError("EVENT_TYPE_IN_USE", 409,
    `Không thể xóa loại dịp vì đang có ${usedEventsCount} sự kiện sử dụng. Vui lòng chuyển các sự kiện này sang loại khác trước khi xóa.`, usedEventsCount);
  try {
    await tx.request().input("userId", sql.VarChar(36), userId).input("id", sql.UniqueIdentifier, id)
      .query("DELETE dbo.UserEventTypes WHERE user_id=@userId AND event_type_id=@id");
  } catch (cause) {
    if (Number((cause as { number?: number })?.number) === 547) {
      throw new EventTypeError("EVENT_TYPE_IN_USE", 409, "Không thể xóa loại dịp đang được một sự kiện sử dụng.", 1);
    }
    throw cause;
  }
}
