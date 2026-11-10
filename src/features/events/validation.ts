import type { EventInput } from "./types.ts";
import { nextOccurrence } from "../calendar/occurrence.ts";
import { validateOccurrenceMembership } from "./occurrence-place.ts";
import { isValidIsoDate, validatePlaceSelection } from "../places/activity-validation.ts";

const THIRTY_DAY_SOLAR_MONTHS = [4, 6, 9, 11];

function isInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value);
}

function hasError(input: EventInput): { code?: string; message: string } | null {
  const title = typeof input?.title === "string" ? input.title.trim() : "";
  if (!title) return { message: "Tiêu đề sự kiện không được để trống" };
  if (title.length > 255) return { message: "Tiêu đề sự kiện không được vượt quá 255 ký tự" };

  const eventType = input.eventType?.trim() || "";
  if (!input.eventTypeId && !eventType) return { message: "Loại dịp là bắt buộc." };
  if (eventType.length > 64) return { message: "Loại sự kiện không được vượt quá 64 ký tự" };
  if (input.eventTypeId !== undefined && input.eventType !== undefined) return { message: "Chỉ chọn một loại sự kiện." };
  if (input.eventTypeId !== undefined && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.eventTypeId)) {
    return { message: "Loại dịp tùy chỉnh không hợp lệ." };
  }
  if (input.eventType !== undefined && !["BIRTHDAY", "ANNIVERSARY", "MEETING", "HOLIDAY", "OTHER"].includes(input.eventType)) {
    return { message: "Loại sự kiện mặc định không hợp lệ." };
  }

  const date = input?.date;
  if (!date) return { message: "Ngày sự kiện là bắt buộc" };

  if (date.recurrenceType === "ONE_TIME") {
    if (typeof date.solarDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date.solarDate)) {
      return { message: "Ngày dương lịch không hợp lệ (cần định dạng YYYY-MM-DD)" };
    }
  } else if (date.recurrenceType === "SOLAR_ANNUAL") {
    if (!isInt(date.solarMonth) || date.solarMonth < 1 || date.solarMonth > 12) {
      return { message: "Tháng dương lịch không hợp lệ (1-12)" };
    }
    if (!isInt(date.solarDay) || date.solarDay < 1 || date.solarDay > 31) {
      return { message: "Ngày dương lịch không hợp lệ (1-31)" };
    }
    if (date.solarMonth === 2 && date.solarDay > 29) {
      return { message: "Tháng 2 chỉ có tối đa 29 ngày" };
    }
    if (THIRTY_DAY_SOLAR_MONTHS.includes(date.solarMonth) && date.solarDay > 30) {
      return { message: "Tháng này chỉ có tối đa 30 ngày" };
    }
  } else if (date.recurrenceType === "LUNAR_ANNUAL") {
    if (!isInt(date.lunarMonth) || date.lunarMonth < 1 || date.lunarMonth > 12) {
      return { message: "Tháng âm lịch không hợp lệ (1-12)" };
    }
    if (!isInt(date.lunarDay) || date.lunarDay < 1 || date.lunarDay > 30) {
      return { message: "Ngày âm lịch không hợp lệ (1-30)" };
    }
  } else {
    return { message: "Kiểu lặp sự kiện không hợp lệ" };
  }

  // Calendar-existence gate
  try {
    nextOccurrence(date, new Date());
  } catch {
    return { message: "Ngày sự kiện không tồn tại trong lịch" };
  }

  // Place and occurrenceDate validation
  if (input.place !== undefined && input.place !== null) {
    if (!input.occurrenceDate) {
      return { code: "OCCURRENCE_REQUIRED", message: "Vui lòng chỉ định ngày diễn ra khi gắn địa điểm cho sự kiện." };
    }
    if (!isValidIsoDate(input.occurrenceDate)) {
      return { code: "INVALID_OCCURRENCE", message: "Ngày kỳ không hợp lệ." };
    }
    if (!validateOccurrenceMembership(date, input.occurrenceDate)) {
      return { code: "INVALID_OCCURRENCE", message: "Ngày kỳ không thuộc chu kỳ của sự kiện." };
    }
    try {
      validatePlaceSelection(input.place, "EVENT");
    } catch (err: any) {
      return { code: err.code || "INVALID_REQUEST", message: err.message || "Dữ liệu địa điểm không hợp lệ." };
    }
  } else if (input.occurrenceDate !== undefined && input.place === undefined) {
    return { code: "INVALID_REQUEST", message: "Không thể chỉ định ngày kỳ mà không có thông tin địa điểm." };
  }

  return null;
}

export function validateEventInput(input: EventInput): string | null {
  const err = hasError(input);
  return err ? err.message : null;
}

export function validateEventInputWithCode(input: EventInput): { code?: string; message: string } | null {
  return hasError(input);
}
