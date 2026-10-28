"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Relative } from "../../../features/relationships/types.ts";
import type { GiftRecommendation } from "../../../features/recommendations/match.ts";

const control = { width: "100%", boxSizing: "border-box" as const, padding: ".7rem .8rem", border: "1px solid #d8e3da", borderRadius: 12, background: "#fdfbf7", color: "#2d312e", font: "inherit" };

export default function GiftIdeasPage() {
  const [relatives, setRelatives] = useState<Relative[]>([]);
  const [relativeId, setRelativeId] = useState("");
  const [items, setItems] = useState<GiftRecommendation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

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
    const response = await fetch("/api/gifts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ relativeId, catalogItemId: item.catalogItemId }) });
    const data = await response.json();
    if (!response.ok) setError(data.message || "Chưa lưu được món quà.");
    else setNotice(`Đã lưu “${data.giftNameSnapshot}” vào kế hoạch quà.`);
  }

  return <main aria-label="Gợi ý quà tặng" style={{ maxWidth: 1000, margin: "0 auto", padding: "clamp(1rem,4vw,2.5rem)", color: "#2d312e" }}>
    <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem", flexWrap: "wrap", marginBottom: "1.5rem" }}><div><p style={{ margin: 0, color: "#58735e" }}>Một gợi ý nhỏ, chọn theo cách của bạn</p><h1 style={{ margin: ".25rem 0", fontSize: "clamp(1.6rem,4vw,2.1rem)" }}>Ý tưởng quà tặng ✨</h1><p style={{ margin: 0, color: "#717873" }}>Sở thích chỉ được dùng khi bạn đã bật cá nhân hóa; điều cần tránh luôn được tôn trọng.</p></div><Link href="/gifts" style={{ color: "#58735e" }}>Kế hoạch quà →</Link></header>
    <label htmlFor="gift-relative">Gợi ý cho<select className="memoha-sensitive" id="gift-relative" value={relativeId} onChange={e => setRelativeId(e.target.value)} style={{ ...control, maxWidth: 440, display: "block", marginTop: ".35rem" }}><option value="">Chọn người nhận</option>{relatives.map(relative => <option key={relative.relativeId} value={relative.relativeId}>{relative.fullName} · {relative.relationshipGroup}</option>)}</select></label>
    {error && <p role="alert" style={{ color: "#a55252" }}>{error}</p>}{notice && <p role="status" style={{ color: "#58735e" }}>{notice}</p>}
    {loading ? <p role="status">Đang tìm một vài ý tưởng…</p> : !relativeId ? <p style={{ marginTop: "1.5rem", padding: "2rem", borderRadius: 20, background: "#f4efea", textAlign: "center", color: "#717873" }}>Thêm một người thân để bắt đầu xem gợi ý nhé.</p> : items.length === 0 ? <section style={{ marginTop: "1rem", padding: "2rem", borderRadius: 20, background: "#f4efea", textAlign: "center", color: "#717873" }}><h2 style={{ marginTop: 0, color: "#2d312e" }}>Chưa có món quà phù hợp lúc này</h2><p>Danh mục sẽ được bổ sung dần. Bạn vẫn có thể tự lưu một ý tưởng trong kế hoạch quà.</p><Link href="/gifts" style={{ color: "#58735e" }}>Mở kế hoạch quà</Link></section> : <ul style={{ listStyle: "none", padding: 0, marginTop: "1.25rem", display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: ".9rem" }}>
      {items.map(item => <li key={item.catalogItemId} style={{ background: "white", padding: "1rem", borderRadius: 20, boxShadow: "0 10px 30px -5px rgba(45,49,46,.05)" }}>{item.imageUrl && <img src={item.imageUrl} alt="" loading="lazy" style={{ width: "100%", aspectRatio: "1 / 1", objectFit: "cover", borderRadius: 14, background: "#f4efea" }} />}<p style={{ margin: ".65rem 0 0", color: "#717873", fontSize: ".85rem" }}>{item.platform}</p><h2 style={{ fontSize: "1.08rem", margin: ".35rem 0" }}>{item.title}</h2>{item.description && <p style={{ color: "#717873" }}>{item.description}</p>}<p style={{ color: "#58735e", fontSize: ".9rem" }}>{item.reason}</p><div style={{ display: "flex", gap: ".5rem", flexWrap: "wrap" }}><Link href={`/go/${item.catalogItemId}`} target="_blank" rel="sponsored nofollow noreferrer" style={{ display: "inline-block", borderRadius: 999, padding: ".55rem .8rem", background: "#58735e", color: "white", textDecoration: "none" }}>Liên kết tiếp thị ↗</Link><button type="button" onClick={() => save(item)} style={{ border: "1px solid #cad8cd", borderRadius: 999, padding: ".55rem .8rem", background: "#fdfbf7", color: "#405b46", cursor: "pointer", font: "inherit" }}>Lưu ý tưởng</button></div></li>)}
    </ul>}
  </main>;
}
