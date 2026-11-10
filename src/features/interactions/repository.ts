import crypto from "node:crypto";
import sql from "mssql";
import type {
  InteractionNote,
  InteractionParticipant,
  InteractionType,
  ListInteractionsQuery,
  ListInteractionsResult,
  RecordInteractionInput,
} from "./types.ts";
import { resolveActivityPlace, toRowVersionHex } from "../places/activity-repository.ts";
import type { SavedActivityPlace } from "../places/activity-types.ts";

export const DEFAULT_INTERACTION_TYPES = [
  { name: "Gọi điện", icon: "Phone", sortOrder: 1, isSystem: true },
  { name: "Gặp mặt", icon: "Users", sortOrder: 2, isSystem: true },
  { name: "Nhắn tin", icon: "MessageSquare", sortOrder: 3, isSystem: true },
  { name: "Ăn uống", icon: "Utensils", sortOrder: 4, isSystem: true },
  { name: "Khác", icon: "MoreHorizontal", sortOrder: 5, isSystem: true },
];

export interface RecordInteractionOptions {
  idempotencyKey?: string | null;
  requestHash?: Buffer | null;
}

export interface RecordInteractionResult {
  note: InteractionNote;
  isReplayed?: boolean;
}

export async function ensureDefaultInteractionTypes(
  tx: sql.Transaction,
  userId: string
): Promise<void> {
  const countRes = await tx
    .request()
    .input("userId", userId)
    .query("SELECT COUNT(*) AS cnt FROM dbo.InteractionTypes WHERE user_id = @userId");

  if (countRes.recordset[0].cnt === 0) {
    for (const item of DEFAULT_INTERACTION_TYPES) {
      await tx
        .request()
        .input("userId", userId)
        .input("name", item.name)
        .input("icon", item.icon)
        .input("isSystem", item.isSystem ? 1 : 0)
        .input("sortOrder", item.sortOrder)
        .query(`
          IF NOT EXISTS (SELECT 1 FROM dbo.InteractionTypes WHERE user_id = @userId AND name = @name)
          BEGIN
            INSERT INTO dbo.InteractionTypes (type_id, user_id, name, icon, is_system, is_active, sort_order)
            VALUES (NEWID(), @userId, @name, @icon, @isSystem, 1, @sortOrder)
          END
        `);
    }
  }
}

export async function listInteractionTypes(
  tx: sql.Transaction,
  userId: string
): Promise<InteractionType[]> {
  await ensureDefaultInteractionTypes(tx, userId);

  const res = await tx
    .request()
    .input("userId", userId)
    .query(`
      SELECT type_id, user_id, name, icon, is_system, is_active, sort_order, created_at, updated_at
      FROM dbo.InteractionTypes
      WHERE user_id = @userId
      ORDER BY sort_order ASC, name ASC
    `);

  return res.recordset.map((row) => ({
    typeId: row.type_id.toLowerCase(),
    userId: row.user_id,
    name: row.name,
    icon: row.icon,
    isSystem: Boolean(row.is_system),
    isActive: Boolean(row.is_active),
    sortOrder: Number(row.sort_order),
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  }));
}

export async function createInteractionType(
  tx: sql.Transaction,
  userId: string,
  data: { name: string; icon: string }
): Promise<InteractionType> {
  const trimmedName = data.name?.trim();
  if (!trimmedName || trimmedName.length < 1 || trimmedName.length > 50) {
    const err = new Error("Tên kiểu tương tác phải từ 1 đến 50 ký tự.") as any;
    err.statusCode = 400;
    throw err;
  }

  const trimmedIcon = data.icon?.trim() || "MessageSquare";

  const dupCheck = await tx
    .request()
    .input("userId", userId)
    .input("name", trimmedName)
    .query("SELECT 1 FROM dbo.InteractionTypes WHERE user_id = @userId AND name = @name");

  if (dupCheck.recordset.length > 0) {
    const err = new Error("Tên kiểu tương tác đã tồn tại. Vui lòng chọn tên khác.") as any;
    err.statusCode = 409;
    throw err;
  }

  const insertRes = await tx
    .request()
    .input("userId", userId)
    .input("name", trimmedName)
    .input("icon", trimmedIcon)
    .query(`
      DECLARE @maxSort int;
      SELECT @maxSort = ISNULL(MAX(sort_order), 0) FROM dbo.InteractionTypes WHERE user_id = @userId;
      INSERT INTO dbo.InteractionTypes (type_id, user_id, name, icon, is_system, is_active, sort_order)
      OUTPUT INSERTED.*
      VALUES (NEWID(), @userId, @name, @icon, 0, 1, @maxSort + 1);
    `);

  const row = insertRes.recordset[0];
  return {
    typeId: row.type_id.toLowerCase(),
    userId: row.user_id,
    name: row.name,
    icon: row.icon,
    isSystem: Boolean(row.is_system),
    isActive: Boolean(row.is_active),
    sortOrder: Number(row.sort_order),
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

export async function updateInteractionType(
  tx: sql.Transaction,
  userId: string,
  typeId: string,
  data: { name?: string; icon?: string; isActive?: boolean; sortOrder?: number }
): Promise<InteractionType> {
  const existingRes = await tx
    .request()
    .input("userId", userId)
    .input("typeId", typeId)
    .query("SELECT * FROM dbo.InteractionTypes WHERE user_id = @userId AND type_id = @typeId");

  if (existingRes.recordset.length === 0) {
    const err = new Error("Không tìm thấy kiểu tương tác.") as any;
    err.statusCode = 404;
    throw err;
  }

  const current = existingRes.recordset[0];
  let newName = current.name;
  if (data.name !== undefined) {
    const trimmed = data.name.trim();
    if (trimmed.length < 1 || trimmed.length > 50) {
      const err = new Error("Tên kiểu tương tác phải từ 1 đến 50 ký tự.") as any;
      err.statusCode = 400;
      throw err;
    }
    if (trimmed.toLowerCase() !== current.name.toLowerCase()) {
      const dupCheck = await tx
        .request()
        .input("userId", userId)
        .input("name", trimmed)
        .input("typeId", typeId)
        .query("SELECT 1 FROM dbo.InteractionTypes WHERE user_id = @userId AND name = @name AND type_id <> @typeId");
      if (dupCheck.recordset.length > 0) {
        const err = new Error("Tên kiểu tương tác đã tồn tại. Vui lòng chọn tên khác.") as any;
        err.statusCode = 409;
        throw err;
      }
    }
    newName = trimmed;
  }

  const newIcon = data.icon !== undefined ? data.icon.trim() : current.icon;
  const newActive = data.isActive !== undefined ? (data.isActive ? 1 : 0) : current.is_active;
  const newSort = data.sortOrder !== undefined ? data.sortOrder : current.sort_order;

  const updateRes = await tx
    .request()
    .input("userId", userId)
    .input("typeId", typeId)
    .input("name", newName)
    .input("icon", newIcon)
    .input("isActive", newActive)
    .input("sortOrder", newSort)
    .query(`
      UPDATE dbo.InteractionTypes
      SET
        name = @name,
        icon = @icon,
        is_active = @isActive,
        sort_order = @sortOrder,
        updated_at = SYSUTCDATETIME()
      OUTPUT INSERTED.*
      WHERE user_id = @userId AND type_id = @typeId
    `);

  const row = updateRes.recordset[0];
  return {
    typeId: row.type_id.toLowerCase(),
    userId: row.user_id,
    name: row.name,
    icon: row.icon,
    isSystem: Boolean(row.is_system),
    isActive: Boolean(row.is_active),
    sortOrder: Number(row.sort_order),
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

export async function deleteInteractionType(
  tx: sql.Transaction,
  userId: string,
  typeId: string
): Promise<{ success: true }> {
  const existingRes = await tx
    .request()
    .input("userId", userId)
    .input("typeId", typeId)
    .query("SELECT * FROM dbo.InteractionTypes WHERE user_id = @userId AND type_id = @typeId");

  if (existingRes.recordset.length === 0) {
    const err = new Error("Không tìm thấy kiểu tương tác.") as any;
    err.statusCode = 404;
    throw err;
  }

  const usageRes = await tx
    .request()
    .input("userId", userId)
    .input("typeId", typeId)
    .query("SELECT COUNT(*) AS cnt FROM dbo.InteractionNotes WHERE user_id = @userId AND interaction_type_id = @typeId");

  const count = usageRes.recordset[0].cnt;
  if (count > 0) {
    const err = new Error("Kiểu tương tác đang được sử dụng trong các ghi chú tương tác, không thể xóa.") as any;
    err.statusCode = 409;
    err.code = "TYPE_IN_USE";
    err.usedInteractionsCount = count;
    throw err;
  }

  await tx
    .request()
    .input("userId", userId)
    .input("typeId", typeId)
    .query("DELETE FROM dbo.InteractionTypes WHERE user_id = @userId AND type_id = @typeId");

  return { success: true };
}

export async function recordInteraction(
  tx: sql.Transaction,
  userId: string,
  input: RecordInteractionInput,
  options?: RecordInteractionOptions
): Promise<InteractionNote> {
  const res = await recordInteractionWithReplay(tx, userId, input, options);
  return res.note;
}

export async function recordInteractionWithReplay(
  tx: sql.Transaction,
  userId: string,
  input: RecordInteractionInput,
  options?: RecordInteractionOptions
): Promise<RecordInteractionResult> {
  const creationKey = options?.idempotencyKey?.trim() || null;
  const creationHash = options?.requestHash || null;

  if (creationKey) {
    const replayCheck = await tx
      .request()
      .input("userId", sql.VarChar(36), userId)
      .input("creationKey", sql.UniqueIdentifier, creationKey)
      .query<{ interaction_id: string; creation_request_hash: Buffer }>(`
        SELECT interaction_id, creation_request_hash
        FROM dbo.InteractionNotes WITH (UPDLOCK, HOLDLOCK)
        WHERE user_id = @userId AND creation_key = @creationKey
      `);

    if (replayCheck.recordset.length > 0) {
      const existingRow = replayCheck.recordset[0];
      if (
        creationHash &&
        existingRow.creation_request_hash &&
        Buffer.compare(existingRow.creation_request_hash, creationHash) !== 0
      ) {
        const err = new Error("Khóa yêu cầu trùng lặp với nội dung khác.");
        Object.assign(err, { code: "IDEMPOTENCY_CONFLICT", statusCode: 409 });
        throw err;
      }
      const existingNote = await getInteractionById(tx, userId, String(existingRow.interaction_id));
      return { note: existingNote, isReplayed: true };
    }
  }

  const rawIds =
    input.relativeIds && input.relativeIds.length > 0
      ? input.relativeIds
      : input.relativeId
      ? [input.relativeId]
      : [];
  const relativeIds = Array.from(new Set(rawIds.map((id) => id?.trim()).filter(Boolean)));

  if (relativeIds.length === 0) {
    const err = new Error("Vui lòng chọn ít nhất một người thân liên quan.") as any;
    err.statusCode = 400;
    throw err;
  }

  const trimmedNote = input.note?.trim();
  if (!trimmedNote || trimmedNote.length < 2 || trimmedNote.length > 2000) {
    const err = new Error("Nội dung ghi chú tương tác phải từ 2 đến 2000 ký tự.") as any;
    err.statusCode = 400;
    throw err;
  }

  const occurredAt = new Date(input.occurredAtUtc);
  if (isNaN(occurredAt.getTime())) {
    const err = new Error("Thời điểm tương tác không hợp lệ.") as any;
    err.statusCode = 400;
    throw err;
  }

  const now = Date.now();
  if (occurredAt.getTime() > now + 60 * 1000) {
    const err = new Error("Thời điểm tương tác không thể ở tương lai.") as any;
    err.statusCode = 400;
    throw err;
  }

  // Validate all relatives belong to user and are active
  const relCheck = await tx
    .request()
    .input("userId", userId)
    .query(`
      SELECT relative_id, full_name, nickname, relationship_group
      FROM dbo.Relatives WITH (UPDLOCK, HOLDLOCK)
      WHERE user_id = @userId AND is_hidden = 0
    `);

  const userRelativesMap = new Map<string, any>();
  for (const row of relCheck.recordset) {
    userRelativesMap.set(row.relative_id.toLowerCase(), row);
  }

  const participants: InteractionParticipant[] = [];
  for (const relId of relativeIds) {
    const found = userRelativesMap.get(relId.toLowerCase());
    if (!found) {
      const err = new Error("Không tìm thấy một hoặc nhiều người thân đã chọn hoặc không có quyền thao tác.") as any;
      err.statusCode = 404;
      throw err;
    }
    participants.push({
      relativeId: found.relative_id,
      fullName: found.full_name,
      nickname: found.nickname,
      relationshipGroup: found.relationship_group,
    });
  }

  let eventId = input.eventId?.trim() || null;
  let eventTitle: string | null = null;
  if (eventId) {
    const eventRes = await tx
      .request()
      .input("userId", userId)
      .input("eventId", eventId)
      .query("SELECT event_id, title FROM dbo.SchedulesEvents WHERE user_id = @userId AND event_id = @eventId AND is_active = 1");
    if (eventRes.recordset.length === 0) {
      const err = new Error("Sự kiện được chọn không tồn tại hoặc đã bị xóa.") as any;
      err.statusCode = 404;
      throw err;
    }
    eventTitle = eventRes.recordset[0].title;
  }

  let interactionTypeId = input.interactionTypeId?.trim() || null;
  let typeName = input.type?.trim() || "";
  let typeIcon: string | null = null;

  if (interactionTypeId) {
    const typeRes = await tx
      .request()
      .input("userId", userId)
      .input("typeId", interactionTypeId)
      .query("SELECT type_id, name, icon FROM dbo.InteractionTypes WHERE user_id = @userId AND type_id = @typeId AND is_active = 1");
    if (typeRes.recordset.length === 0) {
      const err = new Error("Kiểu tương tác không tồn tại hoặc đã bị vô hiệu hóa.") as any;
      err.statusCode = 404;
      throw err;
    }
    typeName = typeRes.recordset[0].name;
    typeIcon = typeRes.recordset[0].icon;
  } else if (eventId && !typeName) {
    typeName = "Sự kiện";
  } else if (!typeName) {
    typeName = "Khác";
  }

  let placeKind: string | null = null;
  let placeSourceId: string | null = null;
  let placeName: string | null = null;
  let placeAddress: string | null = null;
  let placeCity: string | null = null;
  let placeSnapshotAt: Date | null = null;
  let savedPlace: SavedActivityPlace | null = null;

  if (input.place) {
    const resolved = await resolveActivityPlace(tx, userId, input.place, "INTERACTION");
    placeKind = resolved.source;
    placeSourceId = resolved.sourceId;
    placeName = resolved.snapshot.name;
    placeAddress = resolved.snapshot.address;
    placeCity = resolved.snapshot.city;
    placeSnapshotAt = new Date(resolved.snapshot.capturedAt);
    savedPlace = resolved;
  }

  const interactionId = crypto.randomUUID();
  const primaryRelativeId = participants[0].relativeId;

  // Insert Note
  await tx
    .request()
    .input("interactionId", interactionId)
    .input("userId", userId)
    .input("relativeId", primaryRelativeId)
    .input("eventId", eventId)
    .input("type", typeName.slice(0, 64))
    .input("interactionTypeId", interactionTypeId)
    .input("occurredAtUtc", occurredAt)
    .input("note", trimmedNote)
    .input("placeKind", sql.VarChar(8), placeKind)
    .input("placeSourceId", sql.UniqueIdentifier, placeSourceId)
    .input("placeName", sql.NVarChar(255), placeName)
    .input("placeAddress", sql.NVarChar(500), placeAddress)
    .input("placeCity", sql.NVarChar(120), placeCity)
    .input("placeSnapshotAt", sql.DateTime2(3), placeSnapshotAt)
    .input("creationKey", sql.UniqueIdentifier, creationKey)
    .input("creationHash", sql.VarBinary(32), creationHash)
    .query(`
      INSERT INTO dbo.InteractionNotes (
        interaction_id, user_id, relative_id, event_id, interaction_type, interaction_type_id, occurred_at_utc, note, created_at,
        place_source_kind, place_source_id, place_name_snapshot, place_address_snapshot, place_city_snapshot, place_snapshot_at,
        creation_key, creation_request_hash
      )
      VALUES (
        @interactionId, @userId, @relativeId, @eventId, @type, @interactionTypeId, @occurredAtUtc, @note, SYSUTCDATETIME(),
        @placeKind, @placeSourceId, @placeName, @placeAddress, @placeCity, @placeSnapshotAt,
        @creationKey, @creationHash
      )
    `);

  // Insert Participants
  for (const p of participants) {
    await tx
      .request()
      .input("userId", userId)
      .input("interactionId", interactionId)
      .input("relativeId", p.relativeId)
      .query(`
        IF NOT EXISTS (
          SELECT 1 FROM dbo.InteractionParticipants
          WHERE user_id = @userId AND interaction_id = @interactionId AND relative_id = @relativeId
        )
        BEGIN
          INSERT INTO dbo.InteractionParticipants (user_id, interaction_id, relative_id)
          VALUES (@userId, @interactionId, @relativeId)
        END
      `);

    // Advance last_contact_at
    await tx
      .request()
      .input("userId", userId)
      .input("relativeId", p.relativeId)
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
  }

  const inserted = await getInteractionById(tx, userId, interactionId);
  return { note: inserted, isReplayed: false };
}

export async function listInteractions(
  tx: sql.Transaction,
  userId: string,
  query: ListInteractionsQuery = {}
): Promise<ListInteractionsResult> {
  const page = Math.max(1, Number(query.page) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(query.pageSize) || 10));
  const offset = (page - 1) * pageSize;

  let whereClause = "WHERE i.user_id = @userId";
  const req = tx.request().input("userId", userId);

  if (query.relativeId) {
    whereClause += ` AND EXISTS (
      SELECT 1 FROM dbo.InteractionParticipants p
      WHERE p.user_id = i.user_id AND p.interaction_id = i.interaction_id AND p.relative_id = @relativeId
    )`;
    req.input("relativeId", query.relativeId);
  }

  if (query.eventId) {
    whereClause += " AND i.event_id = @eventId";
    req.input("eventId", query.eventId);
  }

  if (query.typeId) {
    whereClause += " AND i.interaction_type_id = @typeId";
    req.input("typeId", query.typeId);
  }

  if (query.fromUtc) {
    whereClause += " AND i.occurred_at_utc >= @fromUtc";
    req.input("fromUtc", new Date(query.fromUtc));
  }

  if (query.toUtc) {
    whereClause += " AND i.occurred_at_utc <= @toUtc";
    req.input("toUtc", new Date(query.toUtc));
  }

  if (query.q) {
    whereClause += " AND i.note LIKE @searchQ";
    req.input("searchQ", `%${query.q}%`);
  }

  const countSql = `
    SELECT COUNT(*) AS total
    FROM dbo.InteractionNotes i
    ${whereClause}
  `;
  const countRes = await req.query(countSql);
  const total = countRes.recordset[0].total;

  const dataSql = `
    SELECT
      i.interaction_id,
      i.user_id,
      i.relative_id,
      i.event_id,
      i.interaction_type,
      i.interaction_type_id,
      i.occurred_at_utc,
      i.note,
      i.created_at,
      i.place_source_kind,
      i.place_source_id,
      i.place_name_snapshot,
      i.place_address_snapshot,
      i.place_city_snapshot,
      i.place_snapshot_at,
      i.activity_version,
      e.title AS event_title,
      t.icon AS type_icon
    FROM dbo.InteractionNotes i
    LEFT JOIN dbo.SchedulesEvents e ON e.user_id = i.user_id AND e.event_id = i.event_id
    LEFT JOIN dbo.InteractionTypes t ON t.user_id = i.user_id AND t.type_id = i.interaction_type_id
    ${whereClause}
    ORDER BY i.occurred_at_utc DESC, i.interaction_id DESC
    OFFSET ${offset} ROWS FETCH NEXT ${pageSize} ROWS ONLY
  `;

  const dataRes = await req.query(dataSql);
  const interactionRows = dataRes.recordset;

  if (interactionRows.length === 0) {
    return { items: [], total, page, pageSize };
  }

  // Fetch participants for this batch
  const interactionIds = interactionRows.map((r) => `'${r.interaction_id}'`).join(",");
  const partRes = await tx
    .request()
    .input("userId", userId)
    .query(`
      SELECT
        p.interaction_id,
        p.relative_id,
        r.full_name,
        r.nickname,
        r.relationship_group
      FROM dbo.InteractionParticipants p
      JOIN dbo.Relatives r ON r.user_id = p.user_id AND r.relative_id = p.relative_id
      WHERE p.user_id = @userId AND p.interaction_id IN (${interactionIds})
      ORDER BY r.full_name ASC
    `);

  const participantsByInteraction = new Map<string, InteractionParticipant[]>();
  for (const pRow of partRes.recordset) {
    const iId = pRow.interaction_id.toLowerCase();
    const list = participantsByInteraction.get(iId) || [];
    list.push({
      relativeId: pRow.relative_id.toLowerCase(),
      fullName: pRow.full_name,
      nickname: pRow.nickname,
      relationshipGroup: pRow.relationship_group,
    });
    participantsByInteraction.set(iId, list);
  }

  const items: InteractionNote[] = interactionRows.map((row) => {
    const iId = row.interaction_id.toLowerCase();
    const parts = participantsByInteraction.get(iId) || [];

    let place: SavedActivityPlace | null = null;
    if (row.place_source_kind && row.place_name_snapshot) {
      place = {
        source: row.place_source_kind,
        sourceId: String(row.place_source_id).toLowerCase(),
        snapshot: {
          name: row.place_name_snapshot,
          address: row.place_address_snapshot || null,
          city: row.place_city_snapshot || null,
          capturedAt: new Date(row.place_snapshot_at).toISOString(),
        },
      };
    }

    return {
      interactionId: row.interaction_id.toLowerCase(),
      userId: row.user_id,
      relativeId: row.relative_id ? row.relative_id.toLowerCase() : null,
      relativeIds: parts.map((p) => p.relativeId),
      participants: parts,
      eventId: row.event_id ? row.event_id.toLowerCase() : null,
      eventTitle: row.event_title,
      interactionType: row.interaction_type,
      interactionTypeId: row.interaction_type_id ? row.interaction_type_id.toLowerCase() : null,
      typeIcon: row.type_icon,
      contextMode: row.event_id ? "EVENT" : "CUSTOM",
      occurredAtUtc: new Date(row.occurred_at_utc),
      note: row.note,
      createdAt: new Date(row.created_at),
      place,
      version: toRowVersionHex(row.activity_version),
    };
  });

  return { items, total, page, pageSize };
}

export async function getInteractionById(
  tx: sql.Transaction,
  userId: string,
  interactionId: string
): Promise<InteractionNote> {
  const req = tx.request().input("userId", userId).input("interactionId", interactionId);
  const noteRes = await req.query(`
    SELECT
      i.interaction_id,
      i.user_id,
      i.relative_id,
      i.event_id,
      i.interaction_type,
      i.interaction_type_id,
      i.occurred_at_utc,
      i.note,
      i.created_at,
      i.place_source_kind,
      i.place_source_id,
      i.place_name_snapshot,
      i.place_address_snapshot,
      i.place_city_snapshot,
      i.place_snapshot_at,
      i.activity_version,
      e.title AS event_title,
      t.icon AS type_icon
    FROM dbo.InteractionNotes i
    LEFT JOIN dbo.SchedulesEvents e ON e.user_id = i.user_id AND e.event_id = i.event_id
    LEFT JOIN dbo.InteractionTypes t ON t.user_id = i.user_id AND t.type_id = i.interaction_type_id
    WHERE i.user_id = @userId AND i.interaction_id = @interactionId
  `);

  if (noteRes.recordset.length === 0) {
    const err = new Error("Không tìm thấy tương tác.") as any;
    err.statusCode = 404;
    throw err;
  }

  const row = noteRes.recordset[0];
  const partRes = await tx
    .request()
    .input("userId", userId)
    .input("interactionId", interactionId)
    .query(`
      SELECT
        p.relative_id,
        r.full_name,
        r.nickname,
        r.relationship_group
      FROM dbo.InteractionParticipants p
      JOIN dbo.Relatives r ON r.user_id = p.user_id AND r.relative_id = p.relative_id
      WHERE p.user_id = @userId AND p.interaction_id = @interactionId
      ORDER BY r.full_name ASC
    `);

  const participants: InteractionParticipant[] = partRes.recordset.map((pRow) => ({
    relativeId: pRow.relative_id.toLowerCase(),
    fullName: pRow.full_name,
    nickname: pRow.nickname,
    relationshipGroup: pRow.relationship_group,
  }));

  let place: SavedActivityPlace | null = null;
  if (row.place_source_kind && row.place_name_snapshot) {
    place = {
      source: row.place_source_kind,
      sourceId: String(row.place_source_id).toLowerCase(),
      snapshot: {
        name: row.place_name_snapshot,
        address: row.place_address_snapshot || null,
        city: row.place_city_snapshot || null,
        capturedAt: new Date(row.place_snapshot_at).toISOString(),
      },
    };
  }

  return {
    interactionId: row.interaction_id.toLowerCase(),
    userId: row.user_id,
    relativeId: row.relative_id ? row.relative_id.toLowerCase() : null,
    relativeIds: participants.map((p) => p.relativeId),
    participants,
    eventId: row.event_id ? row.event_id.toLowerCase() : null,
    eventTitle: row.event_title,
    interactionType: row.interaction_type,
    interactionTypeId: row.interaction_type_id ? row.interaction_type_id.toLowerCase() : null,
    typeIcon: row.type_icon,
    contextMode: row.event_id ? "EVENT" : "CUSTOM",
    occurredAtUtc: new Date(row.occurred_at_utc),
    note: row.note,
    createdAt: new Date(row.created_at),
    place,
    version: toRowVersionHex(row.activity_version),
  };
}

export async function updateInteraction(
  tx: sql.Transaction,
  userId: string,
  interactionId: string,
  input: RecordInteractionInput
): Promise<InteractionNote> {
  // Check exists
  const checkRes = await tx
    .request()
    .input("userId", userId)
    .input("interactionId", interactionId)
    .query(`
      SELECT interaction_id, user_id, relative_id, event_id, interaction_type, interaction_type_id,
             occurred_at_utc, note, created_at, place_source_kind, place_name_snapshot, activity_version
      FROM dbo.InteractionNotes WITH (UPDLOCK, HOLDLOCK)
      WHERE user_id = @userId AND interaction_id = @interactionId
    `);

  if (checkRes.recordset.length === 0) {
    const err = new Error("Không tìm thấy tương tác.") as any;
    err.statusCode = 404;
    throw err;
  }

  const current = checkRes.recordset[0];
  const rawIds =
    input.relativeIds && input.relativeIds.length > 0
      ? input.relativeIds
      : input.relativeId
      ? [input.relativeId]
      : [];
  const relativeIds = Array.from(new Set(rawIds.map((id) => id?.trim()).filter(Boolean)));

  if (relativeIds.length === 0) {
    const err = new Error("Vui lòng chọn ít nhất một người thân liên quan.") as any;
    err.statusCode = 400;
    throw err;
  }

  const trimmedNote = input.note?.trim();
  if (!trimmedNote || trimmedNote.length < 2 || trimmedNote.length > 2000) {
    const err = new Error("Nội dung ghi chú tương tác phải từ 2 đến 2000 ký tự.") as any;
    err.statusCode = 400;
    throw err;
  }

  const occurredAt = new Date(input.occurredAtUtc);
  if (isNaN(occurredAt.getTime())) {
    const err = new Error("Thời điểm tương tác không hợp lệ.") as any;
    err.statusCode = 400;
    throw err;
  }

  const now = Date.now();
  if (occurredAt.getTime() > now + 60 * 1000) {
    const err = new Error("Thời điểm tương tác không thể ở tương lai.") as any;
    err.statusCode = 400;
    throw err;
  }

  // Validate relatives
  const relCheck = await tx
    .request()
    .input("userId", userId)
    .query(`
      SELECT relative_id, full_name, nickname, relationship_group
      FROM dbo.Relatives WITH (UPDLOCK, HOLDLOCK)
      WHERE user_id = @userId AND is_hidden = 0
    `);

  const userRelativesMap = new Map<string, any>();
  for (const row of relCheck.recordset) {
    userRelativesMap.set(row.relative_id.toLowerCase(), row);
  }

  const participants: InteractionParticipant[] = [];
  for (const relId of relativeIds) {
    const found = userRelativesMap.get(relId.toLowerCase());
    if (!found) {
      const err = new Error("Không tìm thấy một hoặc nhiều người thân đã chọn hoặc không có quyền thao tác.") as any;
      err.statusCode = 404;
      throw err;
    }
    participants.push({
      relativeId: found.relative_id,
      fullName: found.full_name,
      nickname: found.nickname,
      relationshipGroup: found.relationship_group,
    });
  }

  let eventId = input.eventId !== undefined ? input.eventId?.trim() || null : current.event_id;
  let eventTitle: string | null = null;
  if (eventId) {
    const eventRes = await tx
      .request()
      .input("userId", userId)
      .input("eventId", eventId)
      .query("SELECT event_id, title FROM dbo.SchedulesEvents WHERE user_id = @userId AND event_id = @eventId AND is_active = 1");
    if (eventRes.recordset.length === 0) {
      const err = new Error("Sự kiện được chọn không tồn tại hoặc đã bị xóa.") as any;
      err.statusCode = 404;
      throw err;
    }
    eventTitle = eventRes.recordset[0].title;
  }

  let interactionTypeId =
    input.interactionTypeId !== undefined ? input.interactionTypeId?.trim() || null : current.interaction_type_id;
  let typeName = input.type?.trim() || current.interaction_type;
  let typeIcon: string | null = null;

  if (interactionTypeId) {
    const typeRes = await tx
      .request()
      .input("userId", userId)
      .input("typeId", interactionTypeId)
      .query("SELECT type_id, name, icon FROM dbo.InteractionTypes WHERE user_id = @userId AND type_id = @typeId AND is_active = 1");
    if (typeRes.recordset.length === 0) {
      const err = new Error("Kiểu tương tác không tồn tại hoặc đã bị vô hiệu hóa.") as any;
      err.statusCode = 404;
      throw err;
    }
    typeName = typeRes.recordset[0].name;
    typeIcon = typeRes.recordset[0].icon;
  }

  const primaryRelativeId = participants[0].relativeId;

  // Handle place update if provided
  let updatePlaceClause = "";
  const req = tx
    .request()
    .input("userId", userId)
    .input("interactionId", interactionId)
    .input("relativeId", primaryRelativeId)
    .input("eventId", eventId)
    .input("type", typeName.slice(0, 64))
    .input("interactionTypeId", interactionTypeId)
    .input("occurredAtUtc", occurredAt)
    .input("note", trimmedNote);

  if (input.place !== undefined) {
    if (input.place === null) {
      updatePlaceClause = `, place_source_kind = NULL, place_source_id = NULL,
        place_name_snapshot = NULL, place_address_snapshot = NULL, place_city_snapshot = NULL, place_snapshot_at = NULL`;
    } else {
      const resolved = await resolveActivityPlace(tx, userId, input.place, "INTERACTION");
      req.input("placeKind", sql.VarChar(8), resolved.source);
      req.input("placeSourceId", sql.UniqueIdentifier, resolved.sourceId);
      req.input("placeName", sql.NVarChar(255), resolved.snapshot.name);
      req.input("placeAddress", sql.NVarChar(500), resolved.snapshot.address);
      req.input("placeCity", sql.NVarChar(120), resolved.snapshot.city);
      req.input("placeSnapshotAt", sql.DateTime2(3), new Date(resolved.snapshot.capturedAt));
      updatePlaceClause = `, place_source_kind = @placeKind, place_source_id = @placeSourceId,
        place_name_snapshot = @placeName, place_address_snapshot = @placeAddress, place_city_snapshot = @placeCity, place_snapshot_at = @placeSnapshotAt`;
    }
  }

  // Update note
  await req.query(`
    UPDATE dbo.InteractionNotes
    SET
      relative_id = @relativeId,
      event_id = @eventId,
      interaction_type = @type,
      interaction_type_id = @interactionTypeId,
      occurred_at_utc = @occurredAtUtc,
      note = @note
      ${updatePlaceClause}
    WHERE user_id = @userId AND interaction_id = @interactionId
  `);

  // Replace participants
  await tx
    .request()
    .input("userId", userId)
    .input("interactionId", interactionId)
    .query("DELETE FROM dbo.InteractionParticipants WHERE user_id = @userId AND interaction_id = @interactionId");

  for (const p of participants) {
    await tx
      .request()
      .input("userId", userId)
      .input("interactionId", interactionId)
      .input("relativeId", p.relativeId)
      .query(`
        INSERT INTO dbo.InteractionParticipants (user_id, interaction_id, relative_id)
        VALUES (@userId, @interactionId, @relativeId)
      `);

    await tx
      .request()
      .input("userId", userId)
      .input("relativeId", p.relativeId)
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
  }

  return getInteractionById(tx, userId, interactionId);
}

export async function deleteInteraction(
  tx: sql.Transaction,
  userId: string,
  interactionId: string
): Promise<{ success: true }> {
  const checkRes = await tx
    .request()
    .input("userId", userId)
    .input("interactionId", interactionId)
    .query("SELECT 1 FROM dbo.InteractionNotes WHERE user_id = @userId AND interaction_id = @interactionId");

  if (checkRes.recordset.length === 0) {
    const err = new Error("Không tìm thấy tương tác.") as any;
    err.statusCode = 404;
    throw err;
  }

  await tx
    .request()
    .input("userId", userId)
    .input("interactionId", interactionId)
    .query("DELETE FROM dbo.InteractionParticipants WHERE user_id = @userId AND interaction_id = @interactionId");

  await tx
    .request()
    .input("userId", userId)
    .input("interactionId", interactionId)
    .query("DELETE FROM dbo.InteractionNotes WHERE user_id = @userId AND interaction_id = @interactionId");

  return { success: true };
}
