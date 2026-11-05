const normalize = (name: string) => name.trim().normalize("NFC");
const compareName = (name: string) => normalize(name).toLocaleLowerCase("vi-VN");

export function validateEventTypeName(value: unknown): { name: string; error: string | null } {
  if (typeof value !== "string") return { name: "", error: "Tên loại dịp phải là văn bản." };
  const name = normalize(value);
  const length = Array.from(name).length;
  if (!length || length > 64) return { name, error: "Tên loại dịp phải có từ 1 đến 64 ký tự." };
  if (/[\u0000-\u001f\u007f<>]/u.test(name)) return { name, error: "Tên loại dịp chứa ký tự không được hỗ trợ." };
  return { name, error: null };
}

export function eventTypeInputError(name: string, customNames: string[], currentName?: string): string | null {
  const validation = validateEventTypeName(name);
  if (validation.error) return validation.error;
  return customNames.some(candidate => candidate !== currentName && compareName(candidate) === compareName(validation.name))
    ? "Tên loại dịp đã tồn tại. Vui lòng chọn tên khác."
    : null;
}

export type EventTypeModel = { id: string; code: string | null; seedCode: string | null; name: string; usedEventsCount: number; isStarter: boolean };
