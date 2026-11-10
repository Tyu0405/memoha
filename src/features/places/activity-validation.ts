import { createHash } from "node:crypto";
import type { PlaceSelection } from "./activity-types.ts";

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const ROWVERSION_HEX_REGEX = /^0x[0-9a-fA-F]{16}$/;
export const SCOPED_EVENT_PLACE_TOKEN_REGEX = /^ep1-\d{8}-[0-9a-fA-F]{16}-[0-9a-fA-F]{16}$/;

export function isValidIsoDate(str: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split("-").map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function unquoteHeader(val: string): string {
  const trimmed = val.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

export function parseIfMatchHeader(
  headerVal: string | null | undefined,
  expectedType: "EVENT_PLACE" | "PARENT_VERSION"
): { token: string } {
  if (!headerVal || !headerVal.trim()) {
    const err = new Error("Thiếu header If-Match.");
    Object.assign(err, { code: "PRECONDITION_REQUIRED", statusCode: 428 });
    throw err;
  }
  const raw = headerVal.trim();
  if (raw === "*" || raw.startsWith("W/") || raw.includes(",")) {
    const err = new Error("Header If-Match không hợp lệ hoặc chứa wildcard/weak tag.");
    Object.assign(err, { code: "INVALID_REQUEST", statusCode: 400 });
    throw err;
  }
  const token = unquoteHeader(raw);
  if (expectedType === "EVENT_PLACE") {
    if (!SCOPED_EVENT_PLACE_TOKEN_REGEX.test(token)) {
      const err = new Error("Header If-Match cho địa điểm sự kiện không đúng định dạng token.");
      Object.assign(err, { code: "INVALID_REQUEST", statusCode: 400 });
      throw err;
    }
  } else {
    if (!ROWVERSION_HEX_REGEX.test(token)) {
      const err = new Error("Header If-Match không đúng định dạng rowversion hex.");
      Object.assign(err, { code: "INVALID_REQUEST", statusCode: 400 });
      throw err;
    }
  }
  return { token };
}

export function validatePlaceSelection(
  raw: unknown,
  parentKind: "EVENT" | "INTERACTION"
): PlaceSelection {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    const err = new Error("Dữ liệu địa điểm không hợp lệ.");
    Object.assign(err, { code: "INVALID_REQUEST", statusCode: 400 });
    throw err;
  }

  const obj = raw as Record<string, unknown>;
  const allowedKeys =
    obj.source === "EVENT"
      ? ["source", "placeId", "version", "occurrenceDate"]
      : ["source", "placeId", "version"];

  for (const k of Object.keys(obj)) {
    if (!allowedKeys.includes(k)) {
      const err = new Error(`Trường không hợp lệ: ${k}`);
      Object.assign(err, { code: "INVALID_REQUEST", statusCode: 400 });
      throw err;
    }
  }

  const { source, placeId, version } = obj;
  if (source !== "CATALOG" && source !== "USER" && source !== "EVENT") {
    const err = new Error("Nguồn địa điểm phải là CATALOG, USER hoặc EVENT.");
    Object.assign(err, { code: "INVALID_REQUEST", statusCode: 400 });
    throw err;
  }

  if (parentKind === "EVENT" && source === "EVENT") {
    const err = new Error("Sự kiện không thể chọn nguồn địa điểm từ EVENT.");
    Object.assign(err, { code: "INVALID_REQUEST", statusCode: 400 });
    throw err;
  }

  if (typeof placeId !== "string" || !UUID_REGEX.test(placeId)) {
    const err = new Error("placeId phải là chuỗi UUID hợp lệ.");
    Object.assign(err, { code: "INVALID_REQUEST", statusCode: 400 });
    throw err;
  }

  if (typeof version !== "string") {
    const err = new Error("version phải là chuỗi.");
    Object.assign(err, { code: "INVALID_REQUEST", statusCode: 400 });
    throw err;
  }

  if (source === "CATALOG" || source === "USER") {
    if ("occurrenceDate" in obj && obj.occurrenceDate !== undefined) {
      const err = new Error("occurrenceDate chỉ áp dụng cho nguồn EVENT.");
      Object.assign(err, { code: "INVALID_REQUEST", statusCode: 400 });
      throw err;
    }
    if (!ROWVERSION_HEX_REGEX.test(version)) {
      const err = new Error("version của CATALOG hoặc USER phải có định dạng 0x<16_hex>.");
      Object.assign(err, { code: "INVALID_REQUEST", statusCode: 400 });
      throw err;
    }
    return {
      source,
      placeId: placeId.toLowerCase(),
      version: version.toLowerCase(),
    };
  }

  // source === "EVENT"
  const occurrenceDate = obj.occurrenceDate;
  if (typeof occurrenceDate !== "string" || !isValidIsoDate(occurrenceDate)) {
    const err = new Error("Nguồn EVENT bắt buộc ngày kỳ hợp lệ (YYYY-MM-DD).");
    Object.assign(err, { code: "OCCURRENCE_REQUIRED", statusCode: 400 });
    throw err;
  }

  if (!SCOPED_EVENT_PLACE_TOKEN_REGEX.test(version)) {
    const err = new Error("version của EVENT phải là scoped token định dạng ep1-<YYYYMMDD>-<parentHex>-<overrideHex>.");
    Object.assign(err, { code: "INVALID_REQUEST", statusCode: 400 });
    throw err;
  }

  // Token's embedded occurrence date must match the requested occurrenceDate
  const tokenDateClean = version.split("-")[1]; // YYYYMMDD
  const reqDateClean = occurrenceDate.replace(/-/g, "");
  if (tokenDateClean !== reqDateClean) {
    const err = new Error("Token version không khớp với ngày kỳ đã chỉ định.");
    Object.assign(err, { code: "INVALID_REQUEST", statusCode: 400 });
    throw err;
  }

  return {
    source: "EVENT",
    placeId: placeId.toLowerCase(),
    version,
    occurrenceDate,
  };
}

function canonicalizeForHash(val: unknown): unknown {
  if (val === null || val === undefined) return val;
  if (Array.isArray(val)) return val.map(canonicalizeForHash);
  if (typeof val === "object") {
    const sortedObj: Record<string, unknown> = {};
    const keys = Object.keys(val as Record<string, unknown>).sort();
    for (const k of keys) {
      const v = (val as Record<string, unknown>)[k];
      if (v !== undefined) {
        sortedObj[k] = canonicalizeForHash(v);
      }
    }
    return sortedObj;
  }
  return val;
}

export function computeIdempotencyHash(dto: unknown): Buffer {
  const canonical = canonicalizeForHash(dto);
  const json = JSON.stringify(canonical);
  return createHash("sha256").update(json).digest();
}
