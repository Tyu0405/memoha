import type { EventInput } from "./types.ts";
import { nextOccurrence } from "../calendar/occurrence.ts";

const THIRTY_DAY_SOLAR_MONTHS = [4, 6, 9, 11];

function isInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value);
}

function hasError(input: EventInput): string | null {
  const title = typeof input?.title === "string" ? input.title.trim() : "";
  if (!title) return "Tiêu đề sự kiện không được để trống";
  if (title.length > 255) return "Tiêu đề sự kiện không được vượt quá 255 ký tự";

  const eventType = input.eventType?.trim() || "";
  if (!input.eventTypeId && !eventType) return "Loại dịp là bắt buộc.";
  if (eventType.length > 64) return "Loại sự kiện không được vượt quá 64 ký tự";
  if (input.eventTypeId !== undefined && input.eventType !== undefined) return "Chỉ chọn một loại sự kiện.";
  if (input.eventTypeId !== undefined && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.eventTypeId)) {
    return "Loại dịp tùy chỉnh không hợp lệ.";
  }
  if (input.eventType !== undefined && !["BIRTHDAY", "ANNIVERSARY", "MEETING", "HOLIDAY", "OTHER"].includes(input.eventType)) {
    return "Loại sự kiện mặc định không hợp lệ.";
  }

  const date = input?.date;
  if (!date) return "Ngày sự kiện là bắt buộc";

  if (date.recurrenceType === "ONE_TIME") {
    if (typeof date.solarDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date.solarDate)) {
      return "Ngày dương lịch không hợp lệ (cần định dạng YYYY-MM-DD)";
    }
  } else if (date.recurrenceType === "SOLAR_ANNUAL") {
    if (!isInt(date.solarMonth) || date.solarMonth < 1 || date.solarMonth > 12) {
      return "Tháng dương lịch không hợp lệ (1-12)";
    }
    if (!isInt(date.solarDay) || date.solarDay < 1 || date.solarDay > 31) {
      return "Ngày dương lịch không hợp lệ (1-31)";
    }
    if (date.solarMonth === 2 && date.solarDay > 29) {
      return "Tháng 2 chỉ có tối đa 29 ngày";
    }
    if (THIRTY_DAY_SOLAR_MONTHS.includes(date.solarMonth) && date.solarDay > 30) {
      return "Tháng này chỉ có tối đa 30 ngày";
    }
  } else if (date.recurrenceType === "LUNAR_ANNUAL") {
    if (!isInt(date.lunarMonth) || date.lunarMonth < 1 || date.lunarMonth > 12) {
      return "Tháng âm lịch không hợp lệ (1-12)";
    }
    if (!isInt(date.lunarDay) || date.lunarDay < 1 || date.lunarDay > 30) {
      return "Ngày âm lịch không hợp lệ (1-30)";
    }
  } else {
    return "Kiểu lặp sự kiện không hợp lệ";
  }

  // Calendar-existence gate (e.g. 31/02, lunar day with no conversion) shared
  // with occurrence computation; range checks above only narrow the input.
  try {
    nextOccurrence(date, new Date());
  } catch {
    return "Ngày sự kiện không tồn tại trong lịch";
  }

  return null;
}

export function validateEventInput(input: EventInput): string | null {
  return hasError(input);
}
