"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Relative } from "../../../features/relationships/types.ts";
import type { GiftRecommendation } from "../../../features/recommendations/match.ts";

const control = { width: "100%", boxSizing: "border-box" as const, padding: ".7rem .8rem", border: "1px solid #eddcce", borderRadius: 12, background: "#fdf8f4", color: "#291e19", font: "inherit" };

export default function GiftIdeasPage() {
  const [relatives, setRelatives] = useState<Relative[]>([]);
  const [relativeId, setRelativeId] = useState("");
  const [items, setItems] = useState<GiftRecommendation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [savingId, setSavingId] = useState("");

  useEffect(() => {
    fetch("/api/relatives").then(async response => {
      if (!response.ok) return;
      const data = await response.json();
      setRelatives(data.items || []);
      const requestedId = new URLSearchParams(window.location.search).get("relativeId");
      setRelativeId(data.items.some((item: Relative) => item.relativeId === requestedId) ? requestedId : data.items[0]?.relativeId || "");
    }).catch(() => setError("Chưa tải được danh sách người thân."));
  }, []);

  useEffect(() => {
    if (!relativeId) { setItems([]); return; }
    let cancelled = false;
    setLoading(true); setError(""); setNotice("");
    fetch(`/api/relatives/${relativeId}/gift-recommendations`)
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Không thể tải gợi ý quà.");
        if (!cancelled) setItems(data.items);
      })
      .catch(err => { if (!cancelled) setError(err.message || "Không thể tải gợi ý quà."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [relativeId]);

  async function save(item: GiftRecommendation) {
    setError(""); setNotice(""); setSavingId(item.catalogItemId);
    try {
    const check = await fetch(`/api/gift-duplicates?${new URLSearchParams({ relativeId, name: item.title, ...(item.categorySnapshot ? { category: item.categorySnapshot } : {}) })}`);
    if (check.ok) {
      const warning = await check.json();
      if ((warning.nameMatches.length || warning.categoryCount >= 2) && !window.confirm("Món quà có thể trùng với lịch sử đã tặng. Bạn vẫn muốn lưu?")) { setSavingId(""); return; }
    }
    const response = await fetch("/api/gift-items", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ relativeIds: [relativeId], catalogItemId: item.catalogItemId }) });
    const data = await response.json();
    if (!response.ok) setError(data.message || "Chưa lưu được món quà.");
    else setNotice(`Đã lưu “${data.giftNameSnapshot}” vào kế hoạch quà.`);
    } catch { setError("Chưa lưu được món quà. Vui lòng thử lại."); }
    finally { setSavingId(""); }
  }

  return <section aria-label="Gợi ý quà tặng" className="gift-ideas-page">
    <header className="gift-page-header"><div><p className="gift-eyebrow">Một gợi ý nhỏ, chọn theo cách của bạn</p><h1>Ý tưởng quà tặng</h1><p>Sở thích chỉ được dùng khi bạn đã bật cá nhân hóa; điều cần tránh luôn được tôn trọng.</p></div><Link href="/gifts">Kế hoạch quà</Link></header>
    <label className="gift-recipient" htmlFor="gift-relative">Gợi ý cho<select className="memoha-sensitive" id="gift-relative" value={relativeId} onChange={e => setRelativeId(e.target.value)} style={{ ...control }}><option value="">Chọn người nhận</option>{relatives.map(relative => <option key={relative.relativeId} value={relative.relativeId}>{relative.fullName} · {relative.relationshipGroup}</option>)}</select></label>
    {error && <p role="alert" className="gift-feedback">{error}</p>}{notice && <p role="status" className="gift-feedback">{notice}</p>}
    {loading ? <p role="status" className="gift-feedback">Đang tìm một vài ý tưởng…</p> : !relativeId ? <p className="gift-empty">Thêm một người thân để bắt đầu xem gợi ý nhé.</p> : items.length === 0 ? <section className="gift-empty"><h2>Chưa có món quà phù hợp lúc này</h2><p>Danh mục sẽ được bổ sung dần. Bạn vẫn có thể tự lưu một ý tưởng trong kế hoạch quà.</p><Link href="/gifts">Mở kế hoạch quà</Link></section> : <ul className="gift-recommendations">
      {items.map(item => <li key={item.catalogItemId}>{item.imageUrl && <img src={item.imageUrl} alt="" loading="lazy" />}<p>{item.platform}</p><h2>{item.title}</h2>{item.description && <p>{item.description}</p>}<p>{item.reason}</p><div><Link href={`/go/${item.catalogItemId}`} target="_blank" rel="sponsored nofollow noreferrer">Liên kết tiếp thị</Link><button type="button" disabled={savingId === item.catalogItemId} onClick={() => save(item)}>{savingId === item.catalogItemId ? "Đang lưu…" : "Lưu ý tưởng"}</button></div></li>)}
    </ul>}
  </section>;
}
