import { lunarToSolar } from "@baostudio/viet-lunar";
import type { EventDate } from "../calendar/types.ts";
import { isSolarLeapYear } from "../calendar/occurrence.ts";
import { isValidIsoDate } from "../places/activity-validation.ts";

export function toHex16(buf: Buffer | Uint8Array | string | null | undefined): string {
  if (!buf) return "0000000000000000";
  if (typeof buf === "string") {
    let clean = buf.trim();
    if (clean.startsWith("0x") || clean.startsWith("0X")) {
      clean = clean.slice(2);
    }
    return clean.padStart(16, "0").toLowerCase();
  }
  return Buffer.from(buf).toString("hex").padStart(16, "0").toLowerCase();
}

export function buildScopedEventPlaceToken(
  occurrenceDate: string,
  parentRowVersion: Buffer | Uint8Array | string,
  overrideRowVersion?: Buffer | Uint8Array | string | null
): string {
  const dateClean = occurrenceDate.replace(/-/g, "");
  const parentHex = toHex16(parentRowVersion);
  const overrideHex = overrideRowVersion ? toHex16(overrideRowVersion) : "0000000000000000";
  return `ep1-${dateClean}-${parentHex}-${overrideHex}`;
}

export function parseScopedEventPlaceToken(token: string): {
  dateStr: string;
  parentHex: string;
  overrideHex: string;
} {
  const parts = token.split("-");
  if (parts.length !== 4 || parts[0] !== "ep1") {
    const err = new Error("Token phiên bản địa điểm sự kiện không hợp lệ.");
    Object.assign(err, { code: "INVALID_REQUEST", statusCode: 400 });
    throw err;
  }
  const d = parts[1];
  const dateStr = `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
  return {
    dateStr,
    parentHex: parts[2].toLowerCase(),
    overrideHex: parts[3].toLowerCase(),
  };
}

function convertLunarWithFallback(
  year: number,
  month: number,
  day: number,
  isLeapMonth: boolean
): string | null {
  const pad = (n: number) => String(n).padStart(2, "0");
  const format = (res: { year: number; month: number; day: number }) =>
    `${res.year}-${pad(res.month)}-${pad(res.day)}`;

  if (isLeapMonth) {
    try {
      const res = lunarToSolar({ year, month, day, leapMonth: true });
      return format(res);
    } catch {
      if (day === 30) {
        try {
          const res = lunarToSolar({ year, month, day: 29, leapMonth: true });
          return format(res);
        } catch {}
      }
    }
    try {
      const res = lunarToSolar({ year, month, day, leapMonth: false });
      return format(res);
    } catch {
      if (day === 30) {
        try {
          const res = lunarToSolar({ year, month, day: 29, leapMonth: false });
          return format(res);
        } catch {
          return null;
        }
      }
      return null;
    }
  } else {
    try {
      const res = lunarToSolar({ year, month, day, leapMonth: false });
      return format(res);
    } catch {
      if (day === 30) {
        try {
          const res = lunarToSolar({ year, month, day: 29, leapMonth: false });
          return format(res);
        } catch {
          return null;
        }
      }
      return null;
    }
  }
}

export function validateOccurrenceMembership(
  eventDate: EventDate,
  occurrenceDate: string
): boolean {
  if (!isValidIsoDate(occurrenceDate)) return false;

  if (eventDate.recurrenceType === "ONE_TIME") {
    return eventDate.solarDate === occurrenceDate;
  }

  const [yearStr, monthStr, dayStr] = occurrenceDate.split("-");
  const year = Number.parseInt(yearStr, 10);
  const month = Number.parseInt(monthStr, 10);
  const day = Number.parseInt(dayStr, 10);

  if (eventDate.recurrenceType === "SOLAR_ANNUAL") {
    if (month !== eventDate.solarMonth) return false;
    if (eventDate.solarMonth === 2 && eventDate.solarDay === 29) {
      const candidateDay = isSolarLeapYear(year) ? 29 : 28;
      return day === candidateDay;
    }
    return day === eventDate.solarDay;
  }

  if (eventDate.recurrenceType === "LUNAR_ANNUAL") {
    // Check candidate lunar years around the occurrence Gregorian year
    for (let lunarYear = year - 1; lunarYear <= year + 1; lunarYear++) {
      const converted = convertLunarWithFallback(
        lunarYear,
        eventDate.lunarMonth,
        eventDate.lunarDay,
        eventDate.lunarIsLeapMonth
      );
      if (converted === occurrenceDate) {
        return true;
      }
    }
    return false;
  }

  return false;
}

export function assertOccurrenceMembership(
  eventDate: EventDate,
  occurrenceDate: string
): void {
  if (!isValidIsoDate(occurrenceDate)) {
    const err = new Error("Ngày kỳ không hợp lệ.");
    Object.assign(err, { code: "INVALID_OCCURRENCE", statusCode: 400 });
    throw err;
  }

  const isMember = validateOccurrenceMembership(eventDate, occurrenceDate);
  if (!isMember) {
    const err = new Error("Ngày kỳ không thuộc chu kỳ xuất hiện của sự kiện.");
    Object.assign(err, { code: "INVALID_OCCURRENCE", statusCode: 400 });
    throw err;
  }
}
