"use client";

import Link from "next/link";
import { ActivityPlaceField } from "../../../../components/places/activity-place-field.tsx";
import { creationRequest, type PlaceChoice } from "../../../../components/places/place-selector.tsx";
import { nextOccurrence } from "../../../../features/calendar/occurrence.ts";
import type { EventDate } from "../../../../features/calendar/types.ts";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { EventTypeModel } from "../../../../features/events/event-type-utils.ts";
import { searchRelatives } from "../../../../features/events/relative-search.ts";
import type { Relative } from "../../../../features/relationships/types.ts";
import type { RelativeTag } from "../../../../features/relationships/tags.ts";
import type { RecurrenceType } from "../../../../features/calendar/types.ts";

export default function NewEventPage({ drawer = false }: { drawer?: boolean }) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDivElement>(null);

  const [title, setTitle] = useState("");
  const [eventType, setEventType] = useState("");
  const [eventTypes, setEventTypes] = useState<EventTypeModel[]>([]);
  const [typesLoading, setTypesLoading] = useState(true);
  const [typesError, setTypesError] = useState(false);
  const [recurrenceType, setRecurrenceType] = useState<RecurrenceType>("SOLAR_ANNUAL");

  // Date inputs
  const [solarDate, setSolarDate] = useState("");
  const [solarMonth, setSolarMonth] = useState(1);
  const [solarDay, setSolarDay] = useState(1);
  const [lunarMonth, setLunarMonth] = useState(1);
  const [lunarDay, setLunarDay] = useState(1);
  const [lunarIsLeapMonth, setLunarIsLeapMonth] = useState(false);
  const [placeChoice, setPlaceChoice] = useState<PlaceChoice | null | undefined>(undefined);
  const [placeReady, setPlaceReady] = useState(false);
  const createRequest = useRef<{ body: string; key: string } | null>(null);
  const saveLock = useRef(false);
  const previewAfter = useRef(new Date());
  const occurrenceDate = useMemo(() => {
    const date: EventDate = recurrenceType === "ONE_TIME" ? { recurrenceType, solarDate }
      : recurrenceType === "SOLAR_ANNUAL" ? { recurrenceType, solarMonth: Number(solarMonth), solarDay: Number(solarDay) }
      : { recurrenceType, lunarMonth: Number(lunarMonth), lunarDay: Number(lunarDay), lunarIsLeapMonth };
    try { return recurrenceType === "ONE_TIME" ? solarDate : nextOccurrence(date, previewAfter.current)?.date || ""; }
    catch { return ""; }
  }, [recurrenceType, solarDate, solarMonth, solarDay, lunarMonth, lunarDay, lunarIsLeapMonth]);

  // Relatives and Taboo tags
  const [relatives, setRelatives] = useState<Relative[]>([]);
  const [selectedRelativeIds, setSelectedRelativeIds] = useState<string[]>([]);
  const [relativeTagsMap, setRelativeTagsMap] = useState<Record<string, RelativeTag[]>>({});
  const [relativeQuery, setRelativeQuery] = useState("");
  const [relativeOpen, setRelativeOpen] = useState(false);
  const [relativeActive, setRelativeActive] = useState(0);
  const relativeInputRef = useRef<HTMLInputElement>(null);
  const matchingRelatives = searchRelatives(relatives, relativeQuery).filter(item => !selectedRelativeIds.includes(item.relativeId));

  // Special persons (main characters) — a separate list from regular participants.
  const [selectedSpecialIds, setSelectedSpecialIds] = useState<string[]>([]);
  const [specialQuery, setSpecialQuery] = useState("");
  const [specialOpen, setSpecialOpen] = useState(false);
  const [specialActive, setSpecialActive] = useState(0);
  const specialInputRef = useRef<HTMLInputElement>(null);
  const matchingSpecialPersons = searchRelatives(relatives, specialQuery).filter(item => !selectedSpecialIds.includes(item.relativeId));

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!drawer) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusable = () => dialog?.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])') ?? [];
    window.requestAnimationFrame(() => focusable()[0]?.focus());
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { if (event.defaultPrevented) return; event.preventDefault(); router.back(); }
      if (event.key !== "Tab") return;
      const nodes = focusable();
      if (!nodes.length) return;
      const first = nodes[0]; const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => { document.removeEventListener("keydown", onKeyDown); document.body.style.overflow = previousOverflow; if (previousFocus?.isConnected) previousFocus.focus(); };
  }, [drawer, router]);

  useEffect(() => {
    async function loadRelatives() {
      try {
        const [res, typesRes] = await Promise.all([fetch("/api/relatives"), fetch("/api/event-types", { cache: "no-store" })]);
        if (typesRes.ok) {
          const typesData = await typesRes.json();
          if (Array.isArray(typesData.items)) {
            setEventTypes(typesData.items);
            setEventType(current => typesData.items.some((item: EventTypeModel) => item.id === current) ? current : typesData.items[0]?.id || "");
          } else throw new Error("Dữ liệu loại dịp không hợp lệ.");
        } else {
          setTypesError(true);
          setError("Không thể tải loại dịp. Vui lòng thử lại.");
        }
        setTypesLoading(false);
        if (res.ok) {
          const data = await res.json();
          const items: Relative[] = data.items || [];
          setRelatives(items);
          if (typeof window !== "undefined") {
            const params = new URLSearchParams(window.location.search);
            const participantId = params.get("participantId") || params.get("relativeId");
            const matchedParticipant = items.find(r => r.relativeId.toLowerCase() === participantId?.toLowerCase());
            if (matchedParticipant) {
              setSelectedRelativeIds([matchedParticipant.relativeId]);
            }
          }
        }
      } catch {
        setTypesLoading(false);
        setTypesError(true);
        setError("Không thể tải dữ liệu biểu mẫu. Vui lòng thử lại.");
      }
    }
    loadRelatives();
  }, []);

  // When a relative is toggled, if we haven't loaded their tags, load them
  async function toggleRelative(relativeId: string) {
    const isSelected = selectedRelativeIds.includes(relativeId);
    const nextSelected = isSelected
      ? selectedRelativeIds.filter(id => id !== relativeId)
      : [...selectedRelativeIds, relativeId];

    setSelectedRelativeIds(nextSelected);

    if (!isSelected && !relativeTagsMap[relativeId]) {
      try {
        const res = await fetch(`/api/relatives/${relativeId}/tags`);
        if (res.ok) {
          const data = await res.json();
          setRelativeTagsMap(prev => ({ ...prev, [relativeId]: data.items || data.tags || [] }));
        }
      } catch {
        // Silently handled
      }
    }
  }

  function toggleSpecial(relativeId: string) {
    setSelectedSpecialIds(current => current.includes(relativeId) ? current.filter(id => id !== relativeId) : [...current, relativeId]);
  }

  // Aggregate taboo tags for all selected relatives
  const selectedTabooTags = selectedRelativeIds.flatMap(id => {
    const tags = relativeTagsMap[id] || [];
    return tags.filter(t => t.tagType === "TABOO");
  });

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saveLock.current || !placeReady) return;
    if (placeChoice && !occurrenceDate) { setError("Hãy chọn ngày kỳ hợp lệ trước khi gắn địa điểm."); return; }
    setError("");
    if (!title.trim()) { setError("Tiêu đề sự kiện không được để trống."); return; }
    if (!eventType || !eventTypes.some(type => type.id === eventType)) { setError("Hãy tạo và chọn một loại dịp trước khi lưu sự kiện."); return; }
    saveLock.current = true;
    setSubmitting(true);

    try {
      const payload: Record<string, unknown> & { date: Record<string, unknown> } = {
        title: title.trim(),
        eventTypeId: eventType,
        ...(placeChoice ? { place: placeChoice.selection, occurrenceDate } : {}),
        participantRelativeIds: selectedRelativeIds,
        specialPersonRelativeIds: selectedSpecialIds,
        date: {
          recurrenceType,
        },
      };

      if (recurrenceType === "ONE_TIME") {
        payload.date.solarDate = solarDate;
      } else if (recurrenceType === "SOLAR_ANNUAL") {
        payload.date.solarMonth = Number(solarMonth);
        payload.date.solarDay = Number(solarDay);
      } else if (recurrenceType === "LUNAR_ANNUAL") {
        payload.date.lunarMonth = Number(lunarMonth);
        payload.date.lunarDay = Number(lunarDay);
        payload.date.lunarIsLeapMonth = Boolean(lunarIsLeapMonth);
      }

      const res = await fetch("/api/events", {
        method: "POST",
        ...creationRequest(createRequest, payload),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Tạo sự kiện thất bại.");
      }

      try { sessionStorage.setItem("memoha:event-created", title.trim()); } catch { /* Storage is optional after a committed POST. */ }
      if (drawer) router.back();
      else router.push("/events");
    } catch (err: any) {
      setError(err.message || "Đã xảy ra lỗi.");
    } finally {
      setSubmitting(false);
      saveLock.current = false;
    }
  }

  return (
    <div ref={dialogRef} className={drawer ? "event-drawer-panel" : "event-form-page"} role={drawer ? "dialog" : undefined} aria-modal={drawer || undefined} aria-labelledby="new-event-title" tabIndex={-1}>
      <div className="event-form-heading">
        {drawer ? <button type="button" className="event-form-back" onClick={() => router.back()}>← Đóng</button> : <Link href="/events" className="event-form-back">← Quay lại danh sách</Link>}
        <h1 id="new-event-title" className="uppercase font-bold tracking-wide">Tạo sự kiện mới</h1>
      </div>

      {error && (
        <div role="alert" style={{ color: "#9b2c2c", backgroundColor: "#ffebeb", padding: "0.75rem", borderRadius: "0.375rem", marginBottom: "1rem" }}>
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="occasion-form">
        <div>
          <label htmlFor="new-event-title-input" style={{ display: "block", marginBottom: "0.35rem", fontWeight: 600 }}>Tên sự kiện *</label>
          <input
            id="new-event-title-input"
            type="text"
            required
            value={title}
            onChange={e => setTitle(e.target.value)}
            onInvalid={() => setError("Vui lòng nhập tên sự kiện.")}
            placeholder="Nhập tên sự kiện..."
          />
        </div>

        <div>
          <label htmlFor="new-event-type" style={{ display: "block", marginBottom: "0.35rem", fontWeight: 600 }}>Loại sự kiện *</label>
          <select id="new-event-type" value={eventType} onChange={e => setEventType(e.target.value)} disabled={typesLoading || eventTypes.length === 0} required>
            {!eventType && <option value="">Chọn loại dịp</option>}
            {eventTypes.map(type => <option key={type.id} value={type.id}>{type.name}</option>)}
          </select>
          {!typesLoading && !typesError && eventTypes.length === 0 && <p>Bạn chưa có loại dịp nào. <Link href="/events?manageTypes=1">Thêm loại dịp mới</Link> trước khi tạo sự kiện.</p>}
        </div>

        <div>
          <label style={{ display: "block", marginBottom: "0.35rem", fontWeight: 600 }}>⭐ Người đặc biệt (Nhân vật chính)</label>
          {relatives.length === 0 ? (
            <p style={{ fontSize: "0.85rem", color: "#666" }}>
              Bạn chưa có người thân nào. <Link href="/relationships?new=1">Thêm mối quan hệ</Link> trước.
            </p>
          ) : (
            <div className="event-relative-picker" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setSpecialOpen(false); }}>
              {selectedSpecialIds.length > 0 && <div className="event-relative-chips" aria-label="Người đặc biệt đã chọn">{selectedSpecialIds.map(id => {
                const person = relatives.find(item => item.relativeId === id);
                return person && <span key={id} className="event-relative-chip memoha-sensitive">{person.fullName}<button type="button" aria-label={`Bỏ chọn ${person.fullName}`} onClick={() => { toggleSpecial(id); specialInputRef.current?.focus(); }}>×</button></span>;
              })}</div>}
              <input ref={specialInputRef} role="combobox" aria-label="Tìm người đặc biệt" aria-autocomplete="list" aria-expanded={specialOpen} aria-controls="event-special-options" aria-activedescendant={specialOpen && matchingSpecialPersons[specialActive] ? `event-special-${matchingSpecialPersons[specialActive].relativeId}` : undefined} placeholder="Tìm theo tên hoặc biệt danh…" value={specialQuery} onFocus={() => setSpecialOpen(true)} onChange={event => { setSpecialQuery(event.target.value); setSpecialActive(0); setSpecialOpen(true); }} onKeyDown={event => {
                if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setSpecialOpen(false); }
                if (event.key === "ArrowDown") { event.preventDefault(); setSpecialOpen(true); setSpecialActive(index => matchingSpecialPersons.length ? Math.min(index + 1, matchingSpecialPersons.length - 1) : 0); }
                if (event.key === "ArrowUp") { event.preventDefault(); setSpecialActive(index => Math.max(index - 1, 0)); }
                if (event.key === "Enter") { event.preventDefault(); if (specialOpen && matchingSpecialPersons[specialActive]) { toggleSpecial(matchingSpecialPersons[specialActive].relativeId); setSpecialQuery(""); setSpecialActive(0); } }
              }} />
              {specialOpen && <ul id="event-special-options" role="listbox" aria-multiselectable="true" className="event-relative-options">{matchingSpecialPersons.length ? matchingSpecialPersons.map(person => <li key={person.relativeId} id={`event-special-${person.relativeId}`} role="option" aria-selected={false} className="memoha-sensitive" onMouseDown={event => event.preventDefault()} onClick={() => { toggleSpecial(person.relativeId); setSpecialQuery(""); setSpecialActive(0); specialInputRef.current?.focus(); }}>{person.fullName}{person.nickname ? ` (${person.nickname})` : ""}<small>{person.relationshipGroup}</small></li>) : <li>Không tìm thấy người phù hợp.</li>}</ul>}
            </div>
          )}
        </div>

        <div>
          <label style={{ display: "block", marginBottom: "0.35rem", fontWeight: 600 }}>Người liên quan</label>
          {relatives.length === 0 ? (
            <p style={{ fontSize: "0.85rem", color: "#666" }}>
              Bạn chưa có người thân nào. <Link href="/relationships?new=1">Thêm mối quan hệ</Link> trước để gắn vào sự kiện.
            </p>
          ) : (
            <div className="event-relative-picker" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setRelativeOpen(false); }}>
              {selectedRelativeIds.length > 0 && <div className="event-relative-chips" aria-label="Người đã chọn">{selectedRelativeIds.map(id => {
                const person = relatives.find(item => item.relativeId === id);
                return person && <span key={id} className="event-relative-chip memoha-sensitive">{person.fullName}<button type="button" aria-label={`Bỏ chọn ${person.fullName}`} onClick={() => { void toggleRelative(id); relativeInputRef.current?.focus(); }}>×</button></span>;
              })}</div>}
              <input ref={relativeInputRef} role="combobox" aria-label="Tìm người liên quan" aria-autocomplete="list" aria-expanded={relativeOpen} aria-controls="event-relative-options" aria-activedescendant={relativeOpen && matchingRelatives[relativeActive] ? `event-relative-${matchingRelatives[relativeActive].relativeId}` : undefined} placeholder="Tìm theo tên hoặc biệt danh…" value={relativeQuery} onFocus={() => setRelativeOpen(true)} onChange={event => { setRelativeQuery(event.target.value); setRelativeActive(0); setRelativeOpen(true); }} onKeyDown={event => {
                if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setRelativeOpen(false); }
                if (event.key === "ArrowDown") { event.preventDefault(); setRelativeOpen(true); setRelativeActive(index => matchingRelatives.length ? Math.min(index + 1, matchingRelatives.length - 1) : 0); }
                if (event.key === "ArrowUp") { event.preventDefault(); setRelativeActive(index => Math.max(index - 1, 0)); }
                if (event.key === "Enter") { event.preventDefault(); if (relativeOpen && matchingRelatives[relativeActive]) { void toggleRelative(matchingRelatives[relativeActive].relativeId); setRelativeQuery(""); setRelativeActive(0); } }
              }} />
              {relativeOpen && <ul id="event-relative-options" role="listbox" aria-multiselectable="true" className="event-relative-options">{matchingRelatives.length ? matchingRelatives.map(person => <li key={person.relativeId} id={`event-relative-${person.relativeId}`} role="option" aria-selected={false} className="memoha-sensitive" onMouseDown={event => event.preventDefault()} onClick={() => { void toggleRelative(person.relativeId); setRelativeQuery(""); setRelativeActive(0); relativeInputRef.current?.focus(); }}>{person.fullName}{person.nickname ? ` (${person.nickname})` : ""}<small>{person.relationshipGroup}</small></li>) : <li>Không tìm thấy người phù hợp.</li>}</ul>}
            </div>
          )}
        </div>

        {selectedTabooTags.length > 0 && (
          <section aria-label="Lưu ý điều kiêng kỵ" style={{ backgroundColor: "#fff5f5", border: "1px solid #ffcccc", padding: "0.75rem", borderRadius: "0.375rem" }}>
            <h4 style={{ margin: "0 0 0.5rem 0", color: "#c53030", fontSize: "0.85rem" }}>
              ⚠️ Điều kiêng kỵ của người liên quan:
            </h4>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
              {selectedTabooTags.map((tag, idx) => (
                <span
                  key={idx}
                  style={{
                    backgroundColor: "#ffe3e3",
                    color: "#9b2c2c",
                    padding: "0.2rem 0.5rem",
                    borderRadius: "0.25rem",
                    fontSize: "0.75rem",
                  }}
                >
                  <span className="memoha-sensitive">{tag.tagText}</span>
                </span>
              ))}
            </div>
          </section>
        )}

        <details className="event-date-accordion" open>
        <summary>Ngày và cách lặp</summary>
        <div className="event-accordion-body">
        <div>
          <label style={{ display: "block", marginBottom: "0.35rem", fontWeight: 600 }}>Kiểu lặp lại *</label>
          <select value={recurrenceType} onChange={e => setRecurrenceType(e.target.value as RecurrenceType)}>
            <option value="SOLAR_ANNUAL">Hằng năm (Dương lịch)</option>
            <option value="LUNAR_ANNUAL">Hằng năm (Âm lịch)</option>
            <option value="ONE_TIME">Một lần duy nhất</option>
          </select>
        </div>

        {recurrenceType === "ONE_TIME" && (
          <div>
            <label style={{ display: "block", marginBottom: "0.35rem", fontWeight: 600 }}>Ngày diễn ra (Dương lịch) *</label>
            <input
              type="date"
              required
              value={solarDate}
              onChange={e => setSolarDate(e.target.value)}
              style={fieldStyle}
            />
          </div>
        )}

        {recurrenceType === "SOLAR_ANNUAL" && (
          <div style={{ display: "flex", gap: "1rem" }}>
            <div style={{ flex: 1 }}>
              <label style={{ display: "block", marginBottom: "0.35rem", fontWeight: 600 }}>Tháng (Dương) *</label>
              <input
                type="number"
                min={1}
                max={12}
                required
                value={solarMonth}
                onChange={e => setSolarMonth(Number(e.target.value))}
                style={fieldStyle}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ display: "block", marginBottom: "0.35rem", fontWeight: 600 }}>Ngày (Dương) *</label>
              <input
                type="number"
                min={1}
                max={31}
                required
                value={solarDay}
                onChange={e => setSolarDay(Number(e.target.value))}
                style={fieldStyle}
              />
            </div>
          </div>
        )}

        {recurrenceType === "LUNAR_ANNUAL" && (
          <div>
            <div style={{ display: "flex", gap: "1rem" }}>
              <div style={{ flex: 1 }}>
                <label style={{ display: "block", marginBottom: "0.35rem", fontWeight: 600 }}>Tháng (Âm) *</label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  required
                  value={lunarMonth}
                  onChange={e => setLunarMonth(Number(e.target.value))}
                  style={fieldStyle}
                />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ display: "block", marginBottom: "0.35rem", fontWeight: 600 }}>Ngày (Âm) *</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  required
                  value={lunarDay}
                  onChange={e => setLunarDay(Number(e.target.value))}
                  style={fieldStyle}
                />
              </div>
            </div>
            <div style={{ marginTop: "0.5rem" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.9rem", fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={lunarIsLeapMonth}
                  onChange={e => setLunarIsLeapMonth(e.target.checked)}
                />
                Là tháng nhuận
              </label>
            </div>
          </div>
        )}
        </div>
        </details>

        <ActivityPlaceField value={placeChoice} onChange={setPlaceChoice} disabled={submitting} prefill onReady={setPlaceReady} />
        {placeChoice && <p className="text-sm" role="status">Chỉ lần này: {occurrenceDate || "Chưa có ngày kỳ hợp lệ"}. Các lần khác giữ nguyên.</p>}

        <button
          type="submit"
          disabled={submitting || !placeReady || typesLoading || eventTypes.length === 0}
          style={{
            backgroundColor: "var(--sage-deep, #4b443e)",
            color: "#FAF8F5",
            padding: "0.75rem",
            borderRadius: "0.375rem",
            border: "none",
            fontWeight: 600,
            cursor: "pointer",
            marginTop: "1rem",
          }}
        >
          {submitting ? "Đang lưu..." : "Lưu sự kiện"}
        </button>
      </form>
    </div>
  );
}

const fieldStyle = {
  width: "100%",
  padding: "0.6rem",
  borderRadius: "0.375rem",
  border: "1px solid #ccc",
  backgroundColor: "#fff",
  boxSizing: "border-box" as const,
};
