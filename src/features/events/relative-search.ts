export function searchRelatives<T extends { fullName: string; nickname: string | null }>(items: T[], query: string): T[] {
  const plain = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLocaleLowerCase("vi-VN");
  const term = plain(query.trim());
  return items.filter(item => plain(`${item.fullName} ${item.nickname || ""}`).includes(term));
}
