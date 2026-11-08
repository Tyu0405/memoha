import { randomUUID } from "node:crypto";
import sql from "mssql";
import { createCatalogPool } from "../../server/db/pools.ts";

const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type CampaignLifecycleStatus = "PAUSED" | "SCHEDULED" | "ACTIVE_BOOSTING" | "EXPIRED";

export interface SeasonalCampaign {
  id: string;
  campaignId: string;
  title: string;
  occasionCode: string;
  targetDate: string | null;
  eventMonth: number | null;
  eventDay: number | null;
  targetMonth: number | null;
  targetDay: number | null;
  leadDays: number;
  autoBoostWithinDays: number;
  boostScore: number;
  boostWeight: number;
  giftIds: string[];
  targetGroups: string[];
  isActive: boolean;
  daysUntil: number;
  lifecycleStatus: CampaignLifecycleStatus;
  effectiveBoost: number;
  createdAt: string;
  updatedAt: string;
}

export interface SeasonalCampaignInput {
  title?: string;
  occasionCode?: string;
  targetDate?: string | null;
  holidayDate?: string | null;
  targetMonth?: number | null;
  eventMonth?: number | null;
  targetDay?: number | null;
  eventDay?: number | null;
  leadDays?: number;
  autoBoostWithinDays?: number;
  boostScore?: number;
  boostWeight?: number;
  giftIds?: string[];
  targetGroups?: string[];
  isActive?: boolean;
}

export function getVietnamTodayParts(now: Date = new Date()): {
  year: number;
  month: number;
  day: number;
  utcMidnightMs: number;
} {
  // Asia/Ho_Chi_Minh is UTC+7 with no DST
  const vnTime = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const year = vnTime.getUTCFullYear();
  const month = vnTime.getUTCMonth() + 1;
  const day = vnTime.getUTCDate();
  const utcMidnightMs = Date.UTC(year, month - 1, day);
  return { year, month, day, utcMidnightMs };
}

function parseYmdToUtcMidnight(ymd: string): { year: number; month: number; day: number; utcMidnightMs: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(ymd || "").trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (dt.getUTCFullYear() !== year || dt.getUTCMonth() + 1 !== month || dt.getUTCDate() !== day) {
    return null;
  }
  return { year, month, day, utcMidnightMs: dt.getTime() };
}

function formatDateYmd(val: unknown): string | null {
  if (!val) return null;
  if (val instanceof Date) {
    if (!Number.isFinite(val.getTime())) return null;
    const y = val.getUTCFullYear();
    const m = String(val.getUTCMonth() + 1).padStart(2, "0");
    const d = String(val.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  const s = String(val).trim();
  const parsed = parseYmdToUtcMidnight(s);
  if (!parsed) return null;
  return `${parsed.year}-${String(parsed.month).padStart(2, "0")}-${String(parsed.day).padStart(2, "0")}`;
}

export function evaluateCampaignLifecycle(input: {
  targetDate: string | null;
  targetMonth: number | null;
  targetDay: number | null;
  leadDays: number;
  boostScore: number;
  isActive: boolean;
  now?: Date;
}): {
  daysUntil: number;
  lifecycleStatus: CampaignLifecycleStatus;
  effectiveBoost: number;
} {
  const today = getVietnamTodayParts(input.now ?? new Date());
  let targetMidnightMs: number | null = null;

  if (input.targetDate) {
    const parsed = parseYmdToUtcMidnight(input.targetDate);
    if (parsed) {
      targetMidnightMs = parsed.utcMidnightMs;
    }
  }
  if (targetMidnightMs === null && input.targetMonth != null && input.targetDay != null) {
    const candidateDate = new Date(Date.UTC(today.year, input.targetMonth - 1, input.targetDay));
    targetMidnightMs = candidateDate.getTime();
  }
  if (targetMidnightMs === null) {
    targetMidnightMs = today.utcMidnightMs;
  }

  const daysUntil = Math.round((targetMidnightMs - today.utcMidnightMs) / (24 * 60 * 60 * 1000));
  const leadDays = Math.max(1, Math.min(90, Number(input.leadDays) || 30));
  const boostScore = Math.max(1, Math.min(500, Number(input.boostScore) || 50));

  if (!input.isActive) {
    return {
      daysUntil,
      lifecycleStatus: "PAUSED",
      effectiveBoost: 0,
    };
  }
  if (daysUntil > leadDays) {
    return {
      daysUntil,
      lifecycleStatus: "SCHEDULED",
      effectiveBoost: 0,
    };
  }
  if (daysUntil < 0) {
    return {
      daysUntil,
      lifecycleStatus: "EXPIRED",
      effectiveBoost: 0,
    };
  }

  const effectiveBoost = boostScore + (leadDays - daysUntil);
  return {
    daysUntil,
    lifecycleStatus: "ACTIVE_BOOSTING",
    effectiveBoost,
  };
}

function parseJsonStringArray(raw: unknown): string[] {
  if (!raw || typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(x => String(x || "").trim()).filter(Boolean);
  } catch {
    return [];
  }
}

export function mapCampaignRow(row: any, now: Date = new Date()): SeasonalCampaign {
  const targetDate = formatDateYmd(row.target_date);
  const parsedTarget = targetDate ? parseYmdToUtcMidnight(targetDate) : null;
  const targetMonth = row.target_month != null ? Number(row.target_month) : (parsedTarget?.month ?? null);
  const targetDay = row.target_day != null ? Number(row.target_day) : (parsedTarget?.day ?? null);
  const leadDays = Number(row.lead_days) || 30;
  const boostScore = Number(row.boost_score) || 50;
  const boostWeight = Number(row.boost_weight) || 1.5;
  const isActive = Boolean(row.is_active);
  const giftIds = parseJsonStringArray(row.gift_ids_json);
  const targetGroups = parseJsonStringArray(row.target_groups_json);

  const lifecycle = evaluateCampaignLifecycle({
    targetDate,
    targetMonth,
    targetDay,
    leadDays,
    boostScore,
    isActive,
    now,
  });

  const id = String(row.campaign_id);
  return {
    id,
    campaignId: id,
    title: row.title,
    occasionCode: row.occasion_code,
    targetDate,
    eventMonth: targetMonth,
    eventDay: targetDay,
    targetMonth,
    targetDay,
    leadDays,
    autoBoostWithinDays: leadDays,
    boostScore,
    boostWeight,
    giftIds,
    targetGroups,
    isActive,
    daysUntil: lifecycle.daysUntil,
    lifecycleStatus: lifecycle.lifecycleStatus,
    effectiveBoost: lifecycle.effectiveBoost,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString(),
  };
}

function normalizeCampaignPayload(
  input: SeasonalCampaignInput,
  existing?: SeasonalCampaign,
): {
  title: string;
  occasionCode: string;
  targetDate: string | null;
  targetMonth: number | null;
  targetDay: number | null;
  leadDays: number;
  boostScore: number;
  boostWeight: number;
  giftIds: string[];
  targetGroups: string[];
  isActive: boolean;
} {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw Object.assign(new Error("Dữ liệu chiến dịch không hợp lệ."), { statusCode: 400 });
  }

  const title = (input.title !== undefined ? String(input.title).trim() : existing?.title || "").trim();
  if (!title || title.length > 255) {
    throw Object.assign(new Error("Tên chiến dịch không hợp lệ (1..255 ký tự)."), { statusCode: 400 });
  }

  const occasionCode = (
    input.occasionCode !== undefined
      ? String(input.occasionCode).trim().toUpperCase()
      : existing?.occasionCode || "SEASONAL"
  ).slice(0, 64);
  if (!occasionCode) {
    throw Object.assign(new Error("Mã dịp kỷ niệm (occasionCode) không hợp lệ."), { statusCode: 400 });
  }

  const rawDateInput = input.targetDate !== undefined ? input.targetDate : input.holidayDate;
  let targetDate: string | null = existing?.targetDate ?? null;
  if (rawDateInput !== undefined) {
    if (rawDateInput === null || String(rawDateInput).trim() === "") {
      targetDate = null;
    } else {
      const parsed = parseYmdToUtcMidnight(String(rawDateInput));
      if (!parsed) {
        throw Object.assign(new Error("Ngày lễ targetDate phải có định dạng YYYY-MM-DD hợp lệ."), { statusCode: 400 });
      }
      targetDate = `${parsed.year}-${String(parsed.month).padStart(2, "0")}-${String(parsed.day).padStart(2, "0")}`;
    }
  }

  const rawMonth = input.targetMonth !== undefined ? input.targetMonth : input.eventMonth;
  const rawDay = input.targetDay !== undefined ? input.targetDay : input.eventDay;

  let targetMonth: number | null =
    rawMonth !== undefined ? (rawMonth === null ? null : Number(rawMonth)) : (existing?.targetMonth ?? null);
  let targetDay: number | null =
    rawDay !== undefined ? (rawDay === null ? null : Number(rawDay)) : (existing?.targetDay ?? null);

  if (targetDate) {
    const parsed = parseYmdToUtcMidnight(targetDate)!;
    if (targetMonth == null) targetMonth = parsed.month;
    if (targetDay == null) targetDay = parsed.day;
  }

  if (targetMonth != null && (!Number.isInteger(targetMonth) || targetMonth < 1 || targetMonth > 12)) {
    throw Object.assign(new Error("Tháng diễn ra chiến dịch không hợp lệ (1..12)."), { statusCode: 400 });
  }
  if (targetDay != null && (!Number.isInteger(targetDay) || targetDay < 1 || targetDay > 31)) {
    throw Object.assign(new Error("Ngày diễn ra chiến dịch không hợp lệ (1..31)."), { statusCode: 400 });
  }
  if (!targetDate && (targetMonth == null || targetDay == null)) {
    throw Object.assign(new Error("Vui lòng cung cấp targetDate hoặc bộ ngày/tháng diễn ra dịp lễ."), { statusCode: 400 });
  }

  const rawLead =
    input.leadDays !== undefined
      ? input.leadDays
      : input.autoBoostWithinDays !== undefined
        ? input.autoBoostWithinDays
        : existing?.leadDays ?? 30;
  const leadDays = Number(rawLead);
  if (!Number.isInteger(leadDays) || leadDays < 1 || leadDays > 90) {
    throw Object.assign(new Error("Số ngày kích hoạt trước lễ (leadDays) phải từ 1 đến 90."), { statusCode: 400 });
  }

  const rawBoostWeight = input.boostWeight !== undefined ? Number(input.boostWeight) : (existing?.boostWeight ?? 1.5);
  if (!Number.isFinite(rawBoostWeight) || rawBoostWeight < 1.0 || rawBoostWeight > 5.0) {
    throw Object.assign(new Error("Trọng số boostWeight phải nằm trong khoảng 1.0 đến 5.0."), { statusCode: 400 });
  }
  const boostWeight = Math.round(rawBoostWeight * 100) / 100;

  let boostScore: number;
  if (input.boostScore !== undefined) {
    boostScore = Number(input.boostScore);
  } else if (input.boostWeight !== undefined && existing?.boostScore === undefined) {
    boostScore = Math.max(10, Math.min(500, Math.round(boostWeight * 35)));
  } else {
    boostScore = existing?.boostScore ?? 50;
  }
  if (!Number.isInteger(boostScore) || boostScore < 1 || boostScore > 500) {
    throw Object.assign(new Error("Điểm ưu tiên boostScore phải là số nguyên từ 1 đến 500."), { statusCode: 400 });
  }

  let giftIds: string[] = existing?.giftIds ?? [];
  if (input.giftIds !== undefined) {
    if (!Array.isArray(input.giftIds) || input.giftIds.length > 200) {
      throw Object.assign(new Error("Danh sách sản phẩm giftIds không hợp lệ."), { statusCode: 400 });
    }
    const cleanSet = new Set<string>();
    for (const id of input.giftIds) {
      if (typeof id !== "string" || !uuidRegex.test(id.trim())) {
        throw Object.assign(new Error("Mã sản phẩm trong giftIds không hợp lệ."), { statusCode: 400 });
      }
      cleanSet.add(id.trim().toLowerCase());
    }
    giftIds = [...cleanSet];
  }

  let targetGroups: string[] = existing?.targetGroups ?? [];
  if (input.targetGroups !== undefined) {
    if (!Array.isArray(input.targetGroups) || input.targetGroups.length > 30) {
      throw Object.assign(new Error("Danh sách nhóm đối tượng targetGroups không hợp lệ."), { statusCode: 400 });
    }
    targetGroups = [...new Set(input.targetGroups.map(g => String(g || "").trim()).filter(Boolean))];
  }

  const isActive = input.isActive !== undefined ? Boolean(input.isActive) : (existing?.isActive ?? true);

  return {
    title,
    occasionCode,
    targetDate,
    targetMonth,
    targetDay,
    leadDays,
    boostScore,
    boostWeight,
    giftIds,
    targetGroups,
    isActive,
  };
}

export async function listSeasonalCampaigns(options?: {
  activeOnly?: boolean;
  now?: Date;
}): Promise<SeasonalCampaign[]> {
  const pool = createCatalogPool();
  try {
    await pool.connect();
    const rows = (
      await pool.request().query(`
        SELECT
          campaign_id,
          title,
          occasion_code,
          target_date,
          target_month,
          target_day,
          lead_days,
          boost_score,
          boost_weight,
          gift_ids_json,
          target_groups_json,
          is_active,
          created_at,
          updated_at
        FROM dbo.CatalogSeasonalCampaigns
        ORDER BY is_active DESC, created_at DESC
      `)
    ).recordset;

    const now = options?.now ?? new Date();
    const mapped = rows.map((row: any) => mapCampaignRow(row, now));
    if (options?.activeOnly) {
      return mapped.filter(c => c.isActive);
    }
    return mapped;
  } finally {
    await pool.close();
  }
}

export async function getSeasonalCampaignById(id: string, now: Date = new Date()): Promise<SeasonalCampaign | null> {
  if (!uuidRegex.test(String(id || "").trim())) {
    throw Object.assign(new Error("Mã chiến dịch campaignId không hợp lệ."), { statusCode: 400 });
  }
  const pool = createCatalogPool();
  try {
    await pool.connect();
    const row = (
      await pool
        .request()
        .input("id", sql.UniqueIdentifier, id.trim())
        .query("SELECT * FROM dbo.CatalogSeasonalCampaigns WHERE campaign_id = @id")
    ).recordset[0];
    return row ? mapCampaignRow(row, now) : null;
  } finally {
    await pool.close();
  }
}

export async function createSeasonalCampaign(
  input: SeasonalCampaignInput,
  now: Date = new Date(),
): Promise<SeasonalCampaign> {
  const values = normalizeCampaignPayload(input);
  const campaignId = randomUUID();
  const pool = createCatalogPool();
  try {
    await pool.connect();
    const row = (
      await pool
        .request()
        .input("id", sql.UniqueIdentifier, campaignId)
        .input("title", sql.NVarChar(255), values.title)
        .input("occasionCode", sql.VarChar(64), values.occasionCode)
        .input("targetDate", sql.Date, values.targetDate)
        .input("targetMonth", sql.TinyInt, values.targetMonth)
        .input("targetDay", sql.TinyInt, values.targetDay)
        .input("leadDays", sql.Int, values.leadDays)
        .input("boostScore", sql.Int, values.boostScore)
        .input("boostWeight", sql.Decimal(4, 2), values.boostWeight)
        .input("giftIdsJson", sql.NVarChar(sql.MAX), JSON.stringify(values.giftIds))
        .input("targetGroupsJson", sql.NVarChar(sql.MAX), JSON.stringify(values.targetGroups))
        .input("isActive", sql.Bit, values.isActive ? 1 : 0)
        .query(`
          INSERT INTO dbo.CatalogSeasonalCampaigns (
            campaign_id,
            title,
            occasion_code,
            target_date,
            target_month,
            target_day,
            lead_days,
            boost_score,
            boost_weight,
            gift_ids_json,
            target_groups_json,
            is_active
          )
          OUTPUT INSERTED.*
          VALUES (
            @id,
            @title,
            @occasionCode,
            @targetDate,
            @targetMonth,
            @targetDay,
            @leadDays,
            @boostScore,
            @boostWeight,
            @giftIdsJson,
            @targetGroupsJson,
            @isActive
          )
        `)
    ).recordset[0];

    return mapCampaignRow(row, now);
  } finally {
    await pool.close();
  }
}

export async function updateSeasonalCampaign(
  id: string,
  input: SeasonalCampaignInput,
  now: Date = new Date(),
): Promise<SeasonalCampaign> {
  if (!uuidRegex.test(String(id || "").trim())) {
    throw Object.assign(new Error("Mã chiến dịch campaignId không hợp lệ."), { statusCode: 400 });
  }
  const existing = await getSeasonalCampaignById(id, now);
  if (!existing) {
    throw Object.assign(new Error("Không tìm thấy chiến dịch mùa lễ."), { statusCode: 404 });
  }
  const values = normalizeCampaignPayload(input, existing);
  const pool = createCatalogPool();
  try {
    await pool.connect();
    const row = (
      await pool
        .request()
        .input("id", sql.UniqueIdentifier, id.trim())
        .input("title", sql.NVarChar(255), values.title)
        .input("occasionCode", sql.VarChar(64), values.occasionCode)
        .input("targetDate", sql.Date, values.targetDate)
        .input("targetMonth", sql.TinyInt, values.targetMonth)
        .input("targetDay", sql.TinyInt, values.targetDay)
        .input("leadDays", sql.Int, values.leadDays)
        .input("boostScore", sql.Int, values.boostScore)
        .input("boostWeight", sql.Decimal(4, 2), values.boostWeight)
        .input("giftIdsJson", sql.NVarChar(sql.MAX), JSON.stringify(values.giftIds))
        .input("targetGroupsJson", sql.NVarChar(sql.MAX), JSON.stringify(values.targetGroups))
        .input("isActive", sql.Bit, values.isActive ? 1 : 0)
        .query(`
          UPDATE dbo.CatalogSeasonalCampaigns
          SET
            title = @title,
            occasion_code = @occasionCode,
            target_date = @targetDate,
            target_month = @targetMonth,
            target_day = @targetDay,
            lead_days = @leadDays,
            boost_score = @boostScore,
            boost_weight = @boostWeight,
            gift_ids_json = @giftIdsJson,
            target_groups_json = @targetGroupsJson,
            is_active = @isActive,
            updated_at = SYSUTCDATETIME()
          OUTPUT INSERTED.*
          WHERE campaign_id = @id
        `)
    ).recordset[0];

    if (!row) {
      throw Object.assign(new Error("Không tìm thấy chiến dịch mùa lễ."), { statusCode: 404 });
    }
    return mapCampaignRow(row, now);
  } finally {
    await pool.close();
  }
}

export async function deleteSeasonalCampaign(id: string): Promise<{ deleted: true; campaignId: string }> {
  if (!uuidRegex.test(String(id || "").trim())) {
    throw Object.assign(new Error("Mã chiến dịch campaignId không hợp lệ."), { statusCode: 400 });
  }
  const cleanId = id.trim();
  const pool = createCatalogPool();
  try {
    await pool.connect();
    const res = await pool
      .request()
      .input("id", sql.UniqueIdentifier, cleanId)
      .query("DELETE FROM dbo.CatalogSeasonalCampaigns WHERE campaign_id = @id");
    if (!(res.rowsAffected?.[0] > 0)) {
      throw Object.assign(new Error("Không tìm thấy chiến dịch mùa lễ."), { statusCode: 404 });
    }
    return { deleted: true, campaignId: cleanId };
  } finally {
    await pool.close();
  }
}
