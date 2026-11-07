"use client";

import { useEffect, useState, type FormEvent } from "react";
import confetti from "canvas-confetti";
import { toVnDateString } from "../../features/calendar/occurrence.ts";

type Prompt = { deliveryId: string; eventId: string; occurrenceDate: string; giftName: string; recipientName: string; eventTitle: string };

export function GiftFollowupCards({ eventId, onChange }: { eventId?: string; onChange?: () => void | Promise<void> }) {
  const [items, setItems] = useState<Prompt[]>([]);
  const [selected, setSelected] = useState<Prompt | null>(null);
  const [givenAt, setGivenAt] = useState(toVnDateString(new Date()));
  const [reaction, setReaction] = useState("");
  const [reactionNote, setReactionNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  async function load() {
    const response = await fetch("/api/gift-followups");
    if (!response.ok) throw new Error("Chưa tải được lời nhắc quà.");
    setItems((await response.json()).items || []);
  }
  useEffect(() => { load().catch(() => setError("Chưa tải được lời nhắc quà.")); }, []);

  async function act(prompt: Prompt, body: Record<string, string>) {
    setBusy(prompt.deliveryId);
    setError("");
    try {
      const response = await fetch(`/api/gift-followups/${prompt.deliveryId}/${prompt.eventId}/${prompt.occurrenceDate}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Không thể xử lý lời nhắc.");
      setSelected(null);
      if (body.action === "GIFTED") confetti({ particleCount: 70, spread: 60, origin: { y: 0.75 } });
      await load();
      await onChange?.();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể xử lý lời nhắc."); }
    finally { setBusy(""); }
  }

  function submitGifted(event: FormEvent) {
    event.preventDefault();
    if (selected) void act(selected, { action: "GIFTED", givenAt, reaction, reactionNote });
  }

  const visible = eventId ? items.filter(item => item.eventId.toLowerCase() === eventId.toLowerCase()) : items;
  if (!visible.length && !error) return null;
  return <section aria-label="Nhắc quà sau sự kiện" className="space-y-3">
    {error && <p role="alert" className="rounded-xl bg-terracotta-soft p-3 text-sm text-terracotta">{error}</p>}
    {visible.map(prompt => <article key={`${prompt.deliveryId}:${prompt.eventId}:${prompt.occurrenceDate}`} className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
      <p className="memoha-sensitive sensitive-content">Sự kiện “{prompt.eventTitle}” đã diễn ra. Món quà “{prompt.giftName}” cho {prompt.recipientName} đã được trao gửi chưa?</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={!!busy} onClick={() => setSelected(prompt)} className="rounded-full bg-primary px-3 py-1.5 text-primary-foreground disabled:opacity-50">Đã tặng quà</button>
        <button type="button" disabled={!!busy} onClick={() => void act(prompt, { action: "SNOOZE" })} className="rounded-full border border-amber-300 px-3 py-1.5 disabled:opacity-50">Chưa tặng / Quà đến trễ</button>
        <button type="button" disabled={!!busy} onClick={() => void act(prompt, { action: "CANCEL_AND_UNLINK" })} className="rounded-full border border-amber-300 px-3 py-1.5 disabled:opacity-50">Hủy / Gỡ liên kết</button>
      </div>
    </article>)}
    {selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm"><form role="dialog" aria-modal="true" aria-label="Ghi nhận quà đã tặng" onKeyDown={event => { if (event.key === "Escape") setSelected(null); }} onSubmit={submitGifted} className="w-full max-w-md space-y-3 rounded-2xl bg-background p-5 shadow-lift">
      <h2 className="font-heading text-xl font-bold uppercase tracking-wide">Ghi nhận đã tặng</h2>
      <label className="block text-sm font-semibold">Ngày tặng<input autoFocus required type="date" value={givenAt} onChange={event => setGivenAt(event.target.value)} className="mt-1 w-full rounded-xl border border-input bg-card p-2" /></label>
      <label className="block text-sm font-semibold">Phản ứng<select required value={reaction} onChange={event => setReaction(event.target.value)} className="mt-1 w-full rounded-xl border border-input bg-card p-2"><option value="">Chọn phản ứng</option><option value="LOVED">Rất thích</option><option value="NEUTRAL">Bình thường</option><option value="UNUSED">Không dùng đến</option></select></label>
      <label className="block text-sm font-semibold">Ghi chú<textarea maxLength={1000} value={reactionNote} onChange={event => setReactionNote(event.target.value)} className="mt-1 w-full rounded-xl border border-input bg-card p-2" /></label>
      <div className="flex justify-end gap-2"><button type="button" onClick={() => setSelected(null)}>Hủy</button><button type="submit" disabled={!!busy} className="rounded-full bg-primary px-3 py-1.5 text-primary-foreground disabled:opacity-50">Lưu</button></div>
    </form></div>}
  </section>;
}
