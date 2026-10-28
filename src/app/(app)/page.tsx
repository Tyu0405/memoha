"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { nextOccurrence } from "../../features/calendar/occurrence.ts";
import type { OccurrenceResult } from "../../features/calendar/types.ts";
import type { EventModel } from "../../features/events/types.ts";
import type { Relative } from "../../features/relationships/types.ts";

export default function Home() {
  const [relatives, setRelatives] = useState<Relative[]>([]);
  const [warmthSuggestions, setWarmthSuggestions] = useState<Relative[]>([]);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState("");
  const [upcomingEvents, setUpcomingEvents] = useState<{ event: EventModel; occurrence: OccurrenceResult }[]>([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState("");
  const [selectedRelativeId, setSelectedRelativeId] = useState("");
  const [interactionType, setInteractionType] = useState("Cà phê");
  const [noteContent, setNoteContent] = useState("");
  const [submittingNote, setSubmittingNote] = useState(false);
  const [noteSuccess, setNoteSuccess] = useState("");
  const [noteError, setNoteError] = useState("");

  async function loadDashboard() {
    setDashboardError("");
    try {
      const res = await fetch("/api/dashboard");
      if (!res.ok) throw new Error("Dashboard unavailable");
      const data = await res.json();
      setRelatives(data.relatives);
      setWarmthSuggestions(data.warmthSuggestions);
      setSelectedRelativeId(current => current || data.relatives[0]?.relativeId || "");
    } catch {
      setDashboardError("Chưa tải được người thân. Bạn có thể thử lại.");
    } finally {
      setLoading(false);
    }
  }

  async function loadEvents() {
    setEventsLoading(true);
    setEventsError("");
    try {
      const res = await fetch("/api/events");
      if (!res.ok) throw new Error("Events unavailable");
      const data: { events: EventModel[] } = await res.json();
      const now = new Date();
      setUpcomingEvents(data.events.filter(event => event.isActive).flatMap(event => {
        const occurrence = nextOccurrence(event.date, now);
        return occurrence ? [{ event, occurrence }] : [];
      }).sort((a, b) => a.occurrence.date.localeCompare(b.occurrence.date)).slice(0, 3));
    } catch {
      setEventsError("Chưa tải được sự kiện. Bạn có thể thử lại.");
    } finally {
      setEventsLoading(false);
    }
  }

  useEffect(() => {
    void loadDashboard();
    void loadEvents();
  }, []);

  async function handleQuickNote(e: FormEvent) {
    e.preventDefault();
    if (submittingNote || !selectedRelativeId || !noteContent.trim()) return;
    setSubmittingNote(true);
    setNoteSuccess("");
    setNoteError("");
    try {
      const res = await fetch("/api/interactions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          relativeId: selectedRelativeId,
          type: interactionType,
          occurredAtUtc: new Date().toISOString(),
          note: noteContent,
        }),
      });
      if (res.ok) {
        setNoteContent("");
        setNoteSuccess("Đã lưu khoảnh khắc tương tác thành công.");
        await loadDashboard();
      } else {
        const data = await res.json().catch(() => null);
        setNoteError(data?.message || "Không thể lưu ghi chú. Hãy thử lại.");
      }
    } catch {
      setNoteError("Lỗi kết nối khi lưu ghi chú. Hãy thử lại.");
    } finally {
      setSubmittingNote(false);
    }
  }

  const activeSuggestions = warmthSuggestions.filter(r => !dismissedIds.has(r.relativeId));

  return <main aria-label="Memoha" className="garden-home">
    <header className="garden-greeting">
      <p className="garden-eyebrow">Một chút nhớ, một mối thân</p>
      <h1>Khu vườn Memoha</h1>
      <p>Hôm nay, bạn muốn lưu lại điều gì?</p>
    </header>

    <section aria-labelledby="quick-note-heading" className="garden-note">
      <h2 id="quick-note-heading">Ghi chú nhanh (Quick Note)</h2>
      <p className="garden-muted">Một cuộc trò chuyện, một lần gặp — giữ lại khi còn nhớ.</p>
      {loading ? <p role="status">Đang tải người thân…</p> : dashboardError && relatives.length === 0 ? <>
        <p role="alert">{dashboardError}</p>
        <button className="garden-secondary" onClick={() => { setLoading(true); void loadDashboard(); }}>Thử lại</button>
      </> : relatives.length === 0 ? <div className="garden-empty">
        <p>Bạn chưa có hồ sơ người thân nào để ghi chú.</p>
        <Link href="/relationships">Thêm người thân</Link>
      </div> : <form onSubmit={handleQuickNote} aria-busy={submittingNote} onChange={() => setNoteSuccess("")}>
        <div className="garden-note-fields">
          <label htmlFor="quick-relative">Người thân
            <select className="memoha-sensitive" id="quick-relative" value={selectedRelativeId} disabled={submittingNote} onChange={e => setSelectedRelativeId(e.target.value)}>
              {relatives.map(r => <option key={r.relativeId} value={r.relativeId}>{r.fullName} ({r.relationshipGroup})</option>)}
            </select>
          </label>
          <label htmlFor="quick-type">Hình thức tương tác
            <select id="quick-type" value={interactionType} disabled={submittingNote} onChange={e => setInteractionType(e.target.value)}>
              {["Cà phê", "Gọi điện", "Gặp mặt", "Nhắn tin", "Ăn uống", "Khác"].map(type => <option key={type} value={type}>{type}</option>)}
            </select>
          </label>
        </div>
        <label htmlFor="quick-note">Nội dung ghi nhớ
          <textarea className="memoha-sensitive" id="quick-note" value={noteContent} onChange={e => setNoteContent(e.target.value)} required rows={3} disabled={submittingNote} aria-describedby={noteError ? "quick-note-error" : undefined} placeholder="Ví dụ: Vừa hỏi thăm công việc, bạn đang chuẩn bị chuyển nhà…" />
        </label>
        <div className="garden-note-footer">
          <button className="garden-primary" type="submit" disabled={submittingNote || !selectedRelativeId || !noteContent.trim()}>{submittingNote ? "Đang lưu…" : "Lưu ghi chú tương tác"}</button>
          <span className="garden-muted">Chỉ lưu khi bạn sẵn sàng.</span>
        </div>
      </form>}
      {noteSuccess && <p role="status" className="garden-success">{noteSuccess}</p>}
      {noteError && <p id="quick-note-error" role="alert" className="garden-error">{noteError}</p>}
    </section>

    <section aria-labelledby="next-events-heading" className="garden-section">
      <div className="garden-section-heading"><h2 id="next-events-heading">Những dịp sắp tới</h2><Link href="/events">Xem tất cả sự kiện</Link></div>
      {eventsLoading ? <p role="status">Đang tải sự kiện…</p> : eventsError ? <>
        <p role="alert">{eventsError}</p><button className="garden-secondary" onClick={() => void loadEvents()}>Thử lại</button>
      </> : upcomingEvents.length === 0 ? <div className="garden-empty">
        <p>Chưa có dịp sắp tới. Thêm một ngày bạn muốn nhớ.</p><Link href="/events/new">Tạo sự kiện đầu tiên</Link>
      </div> : <ul className="garden-list">
        {upcomingEvents.map(({ event, occurrence }) => <li key={event.eventId} className="garden-event">
          <time dateTime={occurrence.date}>{occurrence.date.split("-").reverse().join("/")}</time>
          <div><h3 className="memoha-sensitive">{event.title}</h3>
            {event.participants.length > 0 && <p className="garden-muted memoha-sensitive">{event.participants.map(person => person.fullName).join(", ")}</p>}
            <p className="garden-muted">{event.date.recurrenceType === "LUNAR_ANNUAL" ? "Hằng năm âm lịch" : event.date.recurrenceType === "SOLAR_ANNUAL" ? "Hằng năm dương lịch" : "Một lần"}{occurrence.fallback !== "NONE" ? " · Ngày đã điều chỉnh theo quy tắc lịch" : ""}</p>
          </div>
        </li>)}
      </ul>}
    </section>

    <section aria-labelledby="warmth-heading" className="garden-section garden-warmth">
      <h2 id="warmth-heading">Lời nhắc ấm áp</h2>
      <p className="garden-muted">Một lời hỏi thăm, khi bạn thấy thuận tiện.</p>
      {loading ? <p role="status">Đang tải lời nhắc…</p> : dashboardError ? <>
        <p role="alert">{dashboardError}</p><button className="garden-secondary" onClick={() => { setLoading(true); void loadDashboard(); }}>Thử lại</button>
      </> : activeSuggestions.length === 0 ? <p className="garden-muted">Chưa có lời nhắc mới. Cứ chăm chút những mối thân theo nhịp của bạn.</p> : <ul className="garden-list">
        {activeSuggestions.map(r => <li key={r.relativeId} className="garden-reminder">
          <div><Link className="memoha-sensitive" href={`/relationships/${r.relativeId}`}>{r.fullName}</Link><p className="garden-muted">{r.lastContactAt ? `Lần gần nhất: ${new Date(r.lastContactAt).toLocaleDateString("vi-VN")}` : "Chưa có tương tác được ghi lại"}</p></div>
          <div className="garden-reminder-actions">
            <button className="garden-secondary" disabled={submittingNote} onClick={() => {
              setSelectedRelativeId(r.relativeId); setInteractionType("Gọi điện"); setNoteSuccess("");
              document.getElementById("quick-note")?.focus();
            }}>Ghi tương tác</button>
            <button className="garden-text-button" aria-label={`Để sau cho ${r.fullName}`} onClick={() => setDismissedIds(current => new Set([...current, r.relativeId]))}>Để sau</button>
          </div>
        </li>)}
      </ul>}
    </section>
  </main>;
}
