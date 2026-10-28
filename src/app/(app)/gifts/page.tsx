"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import type { UserGift, GiftStatus } from "../../../features/gifts/types.ts";
import type { Relative } from "../../../features/relationships/types.ts";

const labels: Record<GiftStatus, string> = { IDEA: "Ý tưởng", ORDERED: "Đã đặt", READY: "Đã chuẩn bị", GIVEN: "Đã tặng" };

export default function GiftsPage() {
  const [items, setItems] = useState<UserGift[]>([]);
  const [relatives, setRelatives] = useState<Relative[]>([]);
  const [relativeId, setRelativeId] = useState("");
  const [giftName, setGiftName] = useState("");
  const [occasion, setOccasion] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    const [giftResponse, relativeResponse] = await Promise.all([fetch("/api/gifts"), fetch("/api/relatives")]);
    if (giftResponse.ok) setItems((await giftResponse.json()).items);
    if (relativeResponse.ok) setRelatives((await relativeResponse.json()).items);
  }

  useEffect(() => { load().catch(() => setError("Chưa tải được khu vườn quà tặng.")); }, []);

  async function addGift(event: FormEvent) {
    event.preventDefault(); setError(""); setNotice("");
    const response = await fetch("/api/gifts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ relativeId, giftName, targetOccasion: occasion || null }) });
    const data = await response.json();
    if (!response.ok) { setError(data.message || "Chưa lưu được ý tưởng quà."); return; }
    setGiftName(""); setOccasion(""); setNotice("Đã lưu một ý tưởng quà nhỏ."); await load();
  }

  async function changeStatus(item: UserGift, status: GiftStatus) {
    const response = await fetch(`/api/gifts/${item.giftId}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status }) });
    const data = await response.json();
    if (!response.ok) setError(data.message || "Chưa cập nhật được trạng thái.");
    else setItems(current => current.map(gift => gift.giftId === item.giftId ? data : gift));
  }

  return (
    <main aria-label="Góc quà tặng" style={{ maxWidth: 960, margin: "0 auto", padding: "clamp(1rem,4vw,2.5rem)", color: "#2D312E" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem", flexWrap: "wrap", marginBottom: "1.5rem" }}>
        <div><p style={{ color: "#58735E", margin: 0 }}>Một chút chuẩn bị, nhiều niềm vui</p><h1 style={{ margin: ".25rem 0", fontSize: "clamp(1.6rem,4vw,2.2rem)" }}>Góc quà tặng 🎁</h1><p style={{ margin: 0, color: "#717873" }}>Gom những ý tưởng nhỏ dành cho người bạn thương.</p></div>
        <Link href="/" style={{ color: "#58735E" }}>← Về khu vườn</Link>
      </header>
      <form onSubmit={addGift} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: ".8rem", padding: "1.2rem", background: "#E8EFE9", borderRadius: 20, boxShadow: "0 10px 30px -5px rgba(45,49,46,.05)" }}>
        <label>Người nhận<select className="memoha-sensitive" required value={relativeId} onChange={e => setRelativeId(e.target.value)} style={fieldStyle}><option value="">Chọn một người</option>{relatives.map(relative => <option key={relative.relativeId} value={relative.relativeId}>{relative.fullName}</option>)}</select></label>
        <label>Ý tưởng quà<input required maxLength={255} value={giftName} onChange={e => setGiftName(e.target.value)} placeholder="Một chiếc khăn len…" style={fieldStyle} /></label>
        <label>Dịp tặng (tùy chọn)<input maxLength={255} value={occasion} onChange={e => setOccasion(e.target.value)} placeholder="Sinh nhật, ngày kỷ niệm…" style={fieldStyle} /></label>
        <button type="submit" style={{ alignSelf: "end", border: 0, borderRadius: 999, padding: ".75rem 1rem", color: "white", background: "#58735E", cursor: "pointer", font: "inherit" }}>Lưu ý tưởng</button>
      </form>
      {error && <p role="alert" style={{ color: "#A55252" }}>{error}</p>}{notice && <p role="status" style={{ color: "#58735E" }}>{notice}</p>}
      <section aria-label="Lịch sử quà tặng" style={{ marginTop: "1.5rem" }}>
        <h2 style={{ fontSize: "1.15rem" }}>Những món quà đang được ấp ủ</h2>
        {items.length === 0 ? <p style={{ padding: "2rem", borderRadius: 20, background: "#F4EFEA", color: "#717873", textAlign: "center" }}>Chưa có ý tưởng nào. Bạn có thể bắt đầu bằng một điều thật giản dị.</p> : <ul style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: ".85rem", listStyle: "none", padding: 0 }}>
          {items.map(item => <li key={item.giftId} style={{ padding: "1.1rem", borderRadius: 20, background: "white", boxShadow: "0 10px 30px -5px rgba(45,49,46,.05)" }}><p style={{ margin: 0, color: "#717873", fontSize: ".9rem" }}>Dành cho <span className="memoha-sensitive">{item.relativeName}</span></p><h3 className="memoha-sensitive" style={{ margin: ".4rem 0" }}>{item.giftNameSnapshot}</h3>{item.targetOccasion && <p className="memoha-sensitive" style={{ color: "#717873" }}>{item.targetOccasion}</p>}<label>Trạng thái<select aria-label={`Trạng thái ${item.giftNameSnapshot}`} value={item.status} onChange={e => changeStatus(item, e.target.value as GiftStatus)} style={fieldStyle}>{Object.entries(labels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>{item.givenAt && <p className="memoha-sensitive" style={{ color: "#717873" }}>Đã tặng {item.givenAt}{item.reactionNote ? ` · ${item.reactionNote}` : ""}</p>}</li>)}
        </ul>}
      </section>
    </main>
  );
}

const fieldStyle = { width: "100%", marginTop: ".35rem", padding: ".7rem .8rem", border: "1px solid #D8E3DA", borderRadius: 12, background: "#FDFBF7", color: "#2D312E", font: "inherit", boxSizing: "border-box" as const };
