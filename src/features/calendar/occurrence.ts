import { lunarToSolar } from "@baostudio/viet-lunar";
import type { EventDate, OccurrenceResult } from "./types.ts";

export function toVnDateString(date: Date): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(date); // "YYYY-MM-DD"
}

export function isSolarLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getSolarMonthDays(year: number, month: number): number {
  if (month === 2) return isSolarLeapYear(year) ? 29 : 28;
  if ([4, 6, 9, 11].includes(month)) return 30;
  return 31;
}

function convertLunarWithFallback(
  year: number,
  month: number,
  day: number,
  isLeapMonth: boolean,
): { date: string; fallback: OccurrenceResult["fallback"] } | null {
  const format = (res: { year: number; month: number; day: number }) =>
    `${res.year}-${String(res.month).padStart(2, "0")}-${String(res.day).padStart(2, "0")}`;

  if (isLeapMonth) {
    // 1. Try exact: leap month, exact day
    try {
      const res = lunarToSolar({ year, month, day, leapMonth: true });
      return { date: format(res), fallback: "NONE" };
    } catch {
      // If day 30, try day 29 in leap month
      if (day === 30) {
        try {
          const res = lunarToSolar({ year, month, day: 29, leapMonth: true });
          return { date: format(res), fallback: "LUNAR_DAY_30" };
        } catch {
          // Leap month doesn't exist
        }
      }
    }

    // 2. Fallback to ordinary month
    try {
      const res = lunarToSolar({ year, month, day, leapMonth: false });
      return { date: format(res), fallback: "LUNAR_LEAP_MONTH" };
    } catch {
      if (day === 30) {
        try {
          const res = lunarToSolar({ year, month, day: 29, leapMonth: false });
          return { date: format(res), fallback: "LUNAR_LEAP_MONTH" };
        } catch {
          return null;
        }
      }
      return null;
    }
  } else {
    // Non-leap month
    try {
      const res = lunarToSolar({ year, month, day, leapMonth: false });
      return { date: format(res), fallback: "NONE" };
    } catch {
      if (day === 30) {
        try {
          const res = lunarToSolar({ year, month, day: 29, leapMonth: false });
          return { date: format(res), fallback: "LUNAR_DAY_30" };
        } catch {
          return null;
        }
      }
      return null;
    }
  }
}

export function nextOccurrence(event: EventDate, after: Date): OccurrenceResult | null {
  const afterVnStr = toVnDateString(after);
  const afterYear = Number.parseInt(afterVnStr.slice(0, 4), 10);

  if (event.recurrenceType === "ONE_TIME") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(event.solarDate)) {
      throw new Error("Invalid solar date format (expected YYYY-MM-DD)");
    }
    const [y, m, d] = event.solarDate.split("-").map(Number);
    if (m < 1 || m > 12 || d < 1 || d > getSolarMonthDays(y, m)) {
      throw new Error("Invalid solar date");
    }
    if (event.solarDate > afterVnStr) {
      return { date: event.solarDate, fallback: "NONE" };
    }
    return null;
  }

  if (event.recurrenceType === "SOLAR_ANNUAL") {
    if (event.solarMonth < 1 || event.solarMonth > 12) {
      throw new Error("Invalid solar month");
    }
    if (event.solarDay < 1 || event.solarDay > 31) {
      throw new Error("Invalid solar day");
    }
    if (event.solarMonth === 2 && event.solarDay > 29) {
      throw new Error("Invalid solar day for February");
    }
    if ([4, 6, 9, 11].includes(event.solarMonth) && event.solarDay > 30) {
      throw new Error("Invalid solar day for month");
    }

    for (let year = afterYear; year <= afterYear + 2; year++) {
      let candidateDay = event.solarDay;
      let fallback: OccurrenceResult["fallback"] = "NONE";

      if (event.solarMonth === 2 && event.solarDay === 29) {
        if (isSolarLeapYear(year)) {
          candidateDay = 29;
          fallback = "NONE";
        } else {
          candidateDay = 28;
          fallback = "SOLAR_FEB_29";
        }
      }

      const dateStr = `${year}-${String(event.solarMonth).padStart(2, "0")}-${String(candidateDay).padStart(2, "0")}`;
      if (dateStr > afterVnStr) {
        return { date: dateStr, fallback };
      }
    }
    return null;
  }

  if (event.recurrenceType === "LUNAR_ANNUAL") {
    if (event.lunarMonth < 1 || event.lunarMonth > 12) {
      throw new Error("Invalid lunar month");
    }
    if (event.lunarDay < 1 || event.lunarDay > 30) {
      throw new Error("Invalid lunar day");
    }

    const candidates: OccurrenceResult[] = [];

    for (let lunarYear = afterYear - 1; lunarYear <= afterYear + 3; lunarYear++) {
      const converted = convertLunarWithFallback(
        lunarYear,
        event.lunarMonth,
        event.lunarDay,
        event.lunarIsLeapMonth,
      );
      if (converted && converted.date > afterVnStr) {
        candidates.push(converted);
      }
    }

    if (candidates.length === 0) return null;

    // Pick earliest date
    candidates.sort((a, b) => a.date.localeCompare(b.date));
    return candidates[0];
  }

  throw new Error(`Unsupported recurrence type: ${(event as any).recurrenceType}`);
}
