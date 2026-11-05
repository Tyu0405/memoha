export const DEFAULT_REMINDER_OFFSETS = [14, 7, 1] as const;

export function validateReminderOffsets(value: unknown): { offsets: number[] | null; message: string | null } {
  if (!Array.isArray(value) || value.length > 5 || value.some(item => typeof item !== "number" || !Number.isInteger(item) || item < 1 || item > 90)) {
    return { offsets: null, message: "Các mốc nhắc phải gồm tối đa 5 số nguyên khác nhau từ 1 đến 90." };
  }
  const offsets = [...value] as number[];
  if (new Set(offsets).size !== offsets.length) return { offsets: null, message: "Các mốc nhắc không được trùng nhau." };
  return { offsets: offsets.sort((a, b) => b - a), message: null };
}
