const legacySuggestions = new Set([
  ["Hộp trà thảo mộc...", "https://shopee.vn/search?keyword=tra%20thao%20moc"],
  ["Viên dầu cá Ome...", "https://tiki.vn/search?q=dau%20ca%20omega%203"],
  ["Ví da nam thủ cô...", "https://www.lazada.vn/catalog/?q=vi%20da%20nam"],
  ["Túi xách da mềm màu trắng", "https://shopee.vn/search?keyword=t%C3%BAi%20x%C3%A1ch%20da%20m%E1%BB%81m"],
  ["Túi tote canvas trắng ngà", "https://tiki.vn/search?q=tui%20tote%20canvas"],
  ["Nồi chiên không dầu mini 4L", "https://shopee.vn/search?keyword=noi%20chien%20khong%20dau%20mini"],
].map(([name, url]) => `${name}\u0000${url}`));

export function isSuggestedGift(item: { catalogItemId?: string | null; giftNameSnapshot: string; directProductUrl?: string | null; notes?: string | null }) {
  if (item.catalogItemId) return true;
  try {
    if (JSON.parse(item.notes || "null")?.suggested === true) return true;
  } catch { /* Plain user notes. */ }
  // shortcut: old demo suggestions have no source marker; remove this list after backfill.
  return legacySuggestions.has(`${item.giftNameSnapshot}\u0000${item.directProductUrl || ""}`);
}
