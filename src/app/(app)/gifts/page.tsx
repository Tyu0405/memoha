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
  const [saving, setSaving] = useState(false);
  const [updatingGiftId, setUpdatingGiftId] = useState("");

  async function load() {
    const [giftResponse, relativeResponse] = await Promise.all([fetch("/api/gifts"), fetch("/api/relatives")]);
    if (giftResponse.ok) setItems((await giftResponse.json()).items);
    if (relativeResponse.ok) setRelatives((await relativeResponse.json()).items);
  }

  useEffect(() => { load().catch(() => setError("Chưa tải được khu vườn quà tặng.")); }, []);

  async function addGift(event: FormEvent) {
    event.preventDefault(); setError(""); setNotice("");
    setSaving(true);
    const response = await fetch("/api/gifts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ relativeId, giftName, targetOccasion: occasion || null }) });
    const data = await response.json();
    if (!response.ok) setError(data.message || "Chưa lưu được ý tưởng quà.");
    else { setGiftName(""); setOccasion(""); setNotice("Đã lưu một ý tưởng quà nhỏ."); await load(); }
    setSaving(false);
  }

  async function changeStatus(item: UserGift, status: GiftStatus) {
    setError(""); setUpdatingGiftId(item.giftId);
    const response = await fetch(`/api/gifts/${item.giftId}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status }) });
    const data = await response.json();
    if (!response.ok) setError(data.message || "Chưa cập nhật được trạng thái.");
    else setItems(current => current.map(gift => gift.giftId === item.giftId ? data : gift));
    setUpdatingGiftId("");
  }

  return (
    <main aria-label="Góc quà tặng" className="gifts-page">
      <header className="gift-page-header">
        <div><p className="gift-eyebrow">Một chút chuẩn bị, nhiều niềm vui</p><h1>Góc quà tặng</h1><p>Gom những ý tưởng nhỏ dành cho người bạn thương.</p></div>
        <Link href="/">Về khu vườn</Link>
      </header>
      <form onSubmit={addGift} className="gift-plan-form" aria-busy={saving}>
        <label>Người nhận<select className="memoha-sensitive" required value={relativeId} onChange={e => setRelativeId(e.target.value)} style={fieldStyle}><option value="">Chọn một người</option>{relatives.map(relative => <option key={relative.relativeId} value={relative.relativeId}>{relative.fullName}</option>)}</select></label>
        <label>Ý tưởng quà<input required maxLength={255} value={giftName} onChange={e => setGiftName(e.target.value)} placeholder="Một chiếc khăn len…" style={fieldStyle} /></label>
        <label>Dịp tặng (tùy chọn)<input maxLength={255} value={occasion} onChange={e => setOccasion(e.target.value)} placeholder="Sinh nhật, ngày kỷ niệm…" style={fieldStyle} /></label>
        <button type="submit" disabled={saving}>{saving ? "Đang lưu…" : "Lưu ý tưởng"}</button>
      </form>
      {error && <p role="alert" className="gift-feedback">{error}</p>}{notice && <p role="status" className="gift-feedback">{notice}</p>}
      <section aria-label="Lịch sử quà tặng" className="gift-history">
        <h2>Những món quà đang được ấp ủ</h2>
        {items.length === 0 ? <p className="gift-empty">Chưa có ý tưởng nào. Bạn có thể bắt đầu bằng một điều thật giản dị.</p> : <ul>
          {items.map(item => <li key={item.giftId}><p>Dành cho <span className="memoha-sensitive">{item.relativeName}</span></p><h3 className="memoha-sensitive">{item.giftNameSnapshot}</h3>{item.targetOccasion && <p className="memoha-sensitive">{item.targetOccasion}</p>}<label>Trạng thái<select aria-label={`Trạng thái ${item.giftNameSnapshot}`} value={item.status} disabled={updatingGiftId === item.giftId} onChange={e => changeStatus(item, e.target.value as GiftStatus)} style={fieldStyle}>{Object.entries(labels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>{item.givenAt && <p className="memoha-sensitive">Đã tặng {item.givenAt}{item.reactionNote ? ` · ${item.reactionNote}` : ""}</p>}</li>)}
        </ul>}
      </section>
    </main>
  );
}

const fieldStyle = { width: "100%", marginTop: ".35rem", padding: ".7rem .8rem", border: "1px solid #D8E3DA", borderRadius: 12, background: "#FDFBF7", color: "#2D312E", font: "inherit", boxSizing: "border-box" as const };
