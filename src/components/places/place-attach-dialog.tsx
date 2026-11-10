"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { EventModel } from "../../features/events/types.ts";
import type { InteractionNote } from "../../features/interactions/types.ts";
import type { EventPlaceResource, InteractionPlaceResource } from "../../features/places/activity-types.ts";
import { nextOccurrence } from "../../features/calendar/occurrence.ts";
import { ActivityPlaceField } from "./activity-place-field.tsx";
import { placeInputClass, placeButtonClass, readPlaceResponse, type PlaceChoice, type PlaceHint } from "./place-selector.tsx";

export type ActivityTarget = { kind: "events" | "interactions"; id: string; label: string; occurrenceDate?: string };

export function PlaceAttachDialog({ hint, target, onClose, onSaved }: { hint?: PlaceHint; target?: ActivityTarget; onClose: () => void; onSaved?: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  const saveLock = useRef(false);
  const [kind, setKind] = useState<"events" | "interactions">(target?.kind || "events");
  const [id, setId] = useState(target?.id || "");
  const [date, setDate] = useState(target?.occurrenceDate || "");
  const [events, setEvents] = useState<EventModel[]>([]);
  const [interactions, setInteractions] = useState<InteractionNote[]>([]);
  const [choice, setChoice] = useState<PlaceChoice | null | undefined>(undefined);
  const [ready, setReady] = useState(!hint);
  const [resource, setResource] = useState<EventPlaceResource | InteractionPlaceResource | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [refreshRequired, setRefreshRequired] = useState(false);
  const [reload, setReload] = useState(0);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState("");
  const [listReload, setListReload] = useState(0);
  const [activityPage, setActivityPage] = useState(1);
  const [interactionTotal, setInteractionTotal] = useState(0);
  const [sourceEvent, setSourceEvent] = useState<{ eventId: string; occurrenceDate: string }>();

  useEffect(() => {
    const prior = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    return () => prior?.focus();
  }, []);

  useEffect(() => {
    if (target?.kind === "events") return;
    const controller = new AbortController(); setListLoading(true); setListError("");
    void Promise.all([
      fetch("/api/events", { cache: "no-store", signal: controller.signal }).then(readPlaceResponse),
      fetch(`/api/interactions?pageSize=50&page=${activityPage}`, { cache: "no-store", signal: controller.signal }).then(readPlaceResponse),
    ]).then(([eventData, interactionData]) => { if (!controller.signal.aborted) { setEvents(eventData.events); setInteractions(interactionData.items); setInteractionTotal(interactionData.total); } })
      .catch(cause => { if (!controller.signal.aborted) setListError(cause instanceof Error ? cause.message : "Không thể tải hoạt động."); })
      .finally(() => { if (!controller.signal.aborted) setListLoading(false); });
    return () => controller.abort();
  }, [target, listReload, activityPage]);

  useEffect(() => {
    const controller = new AbortController();
    setResource(null); setError(""); setSaved(false); setRefreshRequired(false);
    if (!id || (kind === "events" && !date)) { setLoading(false); return; }
    setLoading(true);
    void fetch(`/api/${kind}/${encodeURIComponent(id)}/place${kind === "events" ? `?occurrenceDate=${encodeURIComponent(date)}` : ""}`, { cache: "no-store", signal: controller.signal })
      .then(readPlaceResponse).then(data => { if (!controller.signal.aborted) setResource(data); })
      .catch(cause => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Không đọc được địa điểm hiện tại."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [kind, id, date, reload]);

  async function save() {
    if (saveLock.current || !resource || choice === undefined || !ready || refreshRequired) return;
    saveLock.current = true; setSaving(true); setError("");
    const path = `/api/${kind}/${encodeURIComponent(id)}/place`;
    try {
      const response = await fetch(path, {
        method: "PATCH", headers: { "Content-Type": "application/json", "If-Match": `"${resource.version}"` },
        body: JSON.stringify({ ...(kind === "events" ? { occurrenceDate: date } : {}), place: choice?.selection || null }),
      });
      const data = await readPlaceResponse(response);
      setResource(data); setSaved(true); setChoice(undefined); onSaved?.();
      try {
        const verified = await readPlaceResponse(await fetch(`${path}${kind === "events" ? `?occurrenceDate=${encodeURIComponent(date)}` : ""}`, { cache: "no-store" }));
        setResource(verified);
      } catch { setError("Đã lưu, nhưng chưa đọc lại được. Đóng rồi mở lại để kiểm tra; không gửi lại thao tác lưu."); }
    } catch (cause) {
      setError(`${cause instanceof Error ? cause.message : "Chưa rõ kết quả lưu."} Đọc lại cùng hoạt động/kỳ và kiểm tra trước khi bấm Lưu lại. Nếu nguồn thay đổi, chọn lại nguồn để xem phiên bản mới.`);
      setRefreshRequired(true);
    } finally { setSaving(false); saveLock.current = false; }
  }

  const newQuery = choice && choice.selection.source !== "EVENT" ? new URLSearchParams({ placeSource: choice.selection.source, placeId: choice.selection.placeId }).toString() : "";
  const rows = kind === "events" ? events.map(e => ({ id: e.eventId, label: e.title })) : interactions.map(i => ({ id: i.interactionId, label: `${new Date(i.occurredAtUtc).toLocaleDateString("vi-VN")} · ${i.note.slice(0, 100)}` }));
  return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-3">
    <div ref={panel} role="dialog" aria-modal="true" aria-labelledby="place-attach-title" tabIndex={-1} className="max-h-[90dvh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl bg-background p-4 shadow-xl sm:p-6" onKeyDown={e => {
      if (e.key === "Escape" && !saving) { e.stopPropagation(); onClose(); }
      if (e.key === "Tab") {
        const items = [...(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled)') || [])].filter(x => x.getClientRects().length);
        const first = items[0], last = items.at(-1);
        if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) { e.preventDefault(); last?.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
    }}>
      <h2 id="place-attach-title" className="text-lg font-semibold">Gắn địa điểm vào hoạt động</h2>
      {target ? <p className="text-sm [overflow-wrap:anywhere]">{target.label}</p> : <>
        <label className="block text-sm">Gắn vào<select className={placeInputClass} value={kind} disabled={saving} onChange={e => { setKind(e.target.value as typeof kind); setId(""); setDate(""); setSourceEvent(undefined); if (choice?.selection.source === "EVENT") setChoice(undefined); }}><option value="events">Sự kiện / dịp</option><option value="interactions">Tương tác</option></select></label>
        {listLoading && <p role="status">Đang tải hoạt động…</p>}
        {listError && <p role="alert">{listError}</p>}
        <label className="block text-sm">Chọn bản có sẵn<select className={placeInputClass} value={id} disabled={saving || listLoading} onChange={e => {
          setId(e.target.value);
          if (kind === "events") { const event = events.find(x => x.eventId === e.target.value); try { setDate(event ? nextOccurrence(event.date, new Date())?.date || "" : ""); } catch { setDate(""); } }
        }}><option value="">Chọn hoạt động…</option>{rows.map(row => <option key={row.id} value={row.id}>{row.label}</option>)}</select></label>
        {!listLoading && !rows.length && <p className="text-sm">Chưa có bản ghi phù hợp. Bạn có thể mở form tạo mới bên dưới; chỉ Lưu trong form mới tạo hoạt động.</p>}
        {kind === "interactions" && <div className="flex flex-wrap gap-2">
          {activityPage > 1 && <button type="button" className={placeButtonClass} disabled={saving || listLoading} onClick={() => { setId(""); setActivityPage(x => x - 1); }}>Trang trước</button>}
          {activityPage * 50 < interactionTotal && <button type="button" className={placeButtonClass} disabled={saving || listLoading} onClick={() => { setId(""); setActivityPage(x => x + 1); }}>Trang tiếp</button>}
        </div>}
        <button type="button" className={placeButtonClass} disabled={saving} onClick={() => setListReload(x => x + 1)}>Tải lại danh sách hoạt động</button>
      </>}
      {kind === "events" && <label className="block text-sm">Chỉ lần này: ngày kỳ đang chọn<input className={placeInputClass} type="date" value={date} disabled={saving || saved} onChange={e => setDate(e.target.value)} /><span className="text-xs text-muted-foreground">Các kỳ khác giữ nguyên. Ngày phải thuộc lịch của sự kiện.</span></label>}
      {loading && <p role="status">Đang đọc địa điểm hiện tại…</p>}
      {resource && "effectiveLocation" in resource && !resource.place && resource.effectiveLocation && <p className="text-sm [overflow-wrap:anywhere]">Địa điểm chữ đã lưu của kỳ: {resource.effectiveLocation}</p>}
      {kind === "interactions" && <label className="block text-sm">Sao chép nơi từ sự kiện (tùy chọn)
        <select className={placeInputClass} disabled={saving || saved || listLoading} value={sourceEvent?.eventId || ""} onChange={e => {
          const event = events.find(x => x.eventId === e.target.value);
          try { const occurrenceDate = event ? nextOccurrence(event.date, new Date())?.date : undefined; setSourceEvent(event && occurrenceDate ? { eventId: event.eventId, occurrenceDate } : undefined); }
          catch { setSourceEvent(undefined); }
        }}><option value="">Chọn sự kiện nguồn…</option>{events.map(event => <option key={event.eventId} value={event.eventId}>{event.title}</option>)}</select>
      </label>}
      <ActivityPlaceField value={choice} onChange={setChoice} current={resource?.place} hint={hint} onReady={setReady} eventSource={kind === "interactions" ? sourceEvent : undefined} disabled={saving || saved} />
      {resource && !resource.place && !("effectiveLocation" in resource && resource.effectiveLocation) && <p className="text-xs">Hoạt động/kỳ hiện chưa có địa điểm.</p>}
      {resource && choice === undefined && !saved && <button type="button" className={placeButtonClass} disabled={saving} onClick={() => setChoice(null)}>Gỡ địa điểm của hoạt động / kỳ này</button>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {refreshRequired && <button type="button" className={placeButtonClass} disabled={saving} onClick={() => setReload(x => x + 1)}>Đọc lại để kiểm tra và xác nhận</button>}
      {saved && <p role="status" className="text-sm">Đã lưu địa điểm. Bản sao đã lưu không tự đổi theo nguồn.</p>}
      {!target && newQuery && !saving && <div className="flex flex-wrap gap-2">
        <Link className={placeButtonClass} href={`/events/new?${newQuery}`} onClick={onClose}>Mở form sự kiện mới</Link>
        <Link className={placeButtonClass} href={`/interactions?${newQuery}`} onClick={onClose}>Mở form tương tác mới</Link>
      </div>}
      <div className="flex flex-wrap justify-end gap-2 border-t pt-3">
        <button type="button" className={placeButtonClass} disabled={saving} onClick={onClose}>{saved ? "Đóng" : "Hủy"}</button>
        <button type="button" className={`${placeButtonClass} bg-primary text-primary-foreground`} disabled={saving || loading || saved || !ready || !resource || choice === undefined || refreshRequired} onClick={() => void save()}>{saving ? "Đang lưu…" : "Lưu địa điểm"}</button>
      </div>
    </div>
  </div>;
}
