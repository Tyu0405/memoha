"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { SavedActivityPlace, EventPlaceResource } from "../../features/places/activity-types.ts";
import { PlaceSelector, choiceFromRow, readPlaceResponse, placeButtonClass, placeInputClass, type PlaceChoice, type PlaceHint } from "./place-selector.tsx";

export function readPlaceHint(): PlaceHint | undefined {
  const params = new URLSearchParams(window.location.search);
  const source = params.get("placeSource"), placeId = params.get("placeId");
  if ((source === "CATALOG" || source === "USER") && placeId && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(placeId)) return { source, placeId };
}

export function ActivityPlaceField({ value, onChange, current, disabled = false, hint, prefill = false, onReady, eventSource }: {
  value: PlaceChoice | null | undefined;
  onChange: (value: PlaceChoice | null | undefined) => void;
  current?: SavedActivityPlace | null;
  disabled?: boolean;
  hint?: PlaceHint;
  prefill?: boolean;
  onReady?: (ready: boolean) => void;
  eventSource?: { eventId: string; occurrenceDate: string };
}) {
  const id = useId();
  const [error, setError] = useState("");
  const [errorSource, setErrorSource] = useState<"hint" | "event">("hint");
  const [loading, setLoading] = useState(false);
  const [reload, setReload] = useState(0);
  const [sourceDate, setSourceDate] = useState(eventSource?.occurrenceDate || "");
  const eventRequest = useRef<AbortController | null>(null);
  const [eventPreview, setEventPreview] = useState<EventPlaceResource | null>(null);

  useEffect(() => {
    const source = hint || (prefill ? readPlaceHint() : undefined);
    if (!source) { onReady?.(true); return; }
    const controller = new AbortController();
    setLoading(true); setError(""); setErrorSource("hint"); onReady?.(false);
    void (async () => {
      try {
        const data = await readPlaceResponse(await fetch(`/api/places/${encodeURIComponent(source.placeId)}?scope=${source.source === "CATALOG" ? "catalog" : "mine"}`, { cache: "no-store", signal: controller.signal }));
        if (!controller.signal.aborted) { onChange(choiceFromRow(data.item, source.source)); onReady?.(true); }
      } catch (cause) { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Không thể đọc địa điểm đã chọn."); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    })();
    return () => controller.abort();
  }, [hint?.source, hint?.placeId, prefill, reload, onChange, onReady]);

  useEffect(() => { setEventPreview(null); setSourceDate(eventSource?.occurrenceDate || ""); }, [eventSource?.eventId, eventSource?.occurrenceDate]);

  useEffect(() => { eventRequest.current?.abort(); setEventPreview(null); return () => eventRequest.current?.abort(); }, [eventSource?.eventId, sourceDate]);

  async function previewEventPlace() {
    if (!eventSource || !sourceDate) return;
    eventRequest.current?.abort();
    const controller = new AbortController(); eventRequest.current = controller;
    setLoading(true); setError(""); setErrorSource("event"); setEventPreview(null);
    try {
      const data = await readPlaceResponse(await fetch(`/api/events/${encodeURIComponent(eventSource.eventId)}/place?occurrenceDate=${encodeURIComponent(sourceDate)}`, { cache: "no-store", signal: controller.signal }));
      if (!controller.signal.aborted) setEventPreview(data);
    } catch (cause) { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Không thể xem địa điểm sự kiện."); }
    finally { if (eventRequest.current === controller) setLoading(false); }
  }

  const shown = value === undefined ? current?.snapshot : value;
  return <fieldset disabled={disabled} className="min-w-0 space-y-3 rounded-xl border border-border p-3" onKeyDown={e => { if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault(); }}>
    <legend className="text-sm font-semibold">Địa điểm (tùy chọn, một nơi)</legend>
    {shown ? <div className="text-sm [overflow-wrap:anywhere]">
      <p className="font-medium">{shown.name}</p><p className="text-muted-foreground">{[shown.address, shown.city].filter(Boolean).join(", ")}</p>
      <p className="text-xs">{value === undefined ? "Bản sao đã lưu; không tự đồng bộ theo nguồn." : "Đã chọn, chỉ gắn khi bạn bấm Lưu hoạt động."}</p>
    </div> : <p className="text-sm text-muted-foreground">{value === null ? "Sẽ gỡ địa điểm khi bạn bấm Lưu." : "Chưa chọn địa điểm."}</p>}
    <div className="flex flex-wrap gap-2">
      {(shown || value === null) && <button type="button" className={placeButtonClass} onClick={() => onChange(null)}>Gỡ địa điểm</button>}
      {current && value !== undefined && <button type="button" className={placeButtonClass} onClick={() => onChange(undefined)}>Giữ bản sao đã lưu</button>}
    </div>
    {loading && <p role="status">Đang đọc địa điểm…</p>}
    {error && <div role="alert"><p className="text-sm text-destructive">{error}</p><button type="button" className={placeButtonClass} onClick={() => { if (errorSource === "event") void previewEventPlace(); else setReload(x => x + 1); }}>Đọc lại nguồn để xem và chọn lại</button><button type="button" className={placeButtonClass} onClick={() => { onChange(null); onReady?.(true); setError(""); }}>Không gắn địa điểm</button></div>}
    <PlaceSelector disabled={disabled || loading} onChoose={choice => { onChange(choice); setError(""); onReady?.(true); }} />
    {eventSource && <div className="space-y-2 border-t pt-3">
      <p className="text-xs">Đổi bối cảnh sự kiện không tự thay địa điểm. Bạn có thể chủ động sao chép kỳ đã xem.</p>
      <label htmlFor={`${id}-date`} className="block text-xs">Ngày kỳ nguồn<input id={`${id}-date`} type="date" className={placeInputClass} value={sourceDate} onChange={e => { setSourceDate(e.target.value); setEventPreview(null); }} /></label>
      <button type="button" className={placeButtonClass} disabled={loading || !sourceDate} onClick={() => void previewEventPlace()}>Xem địa điểm kỳ sự kiện</button>
      {eventPreview && <div className="space-y-2 text-sm [overflow-wrap:anywhere]">
        <p>Chỉ lần này: {eventPreview.occurrenceDate} — {eventPreview.effectiveLocation || "Chưa có địa điểm"}</p>
        <button type="button" className={placeButtonClass} disabled={!eventPreview.effectiveLocation} onClick={() => {
          onChange({ selection: { source: "EVENT", placeId: eventPreview.eventId, version: eventPreview.version, occurrenceDate: eventPreview.occurrenceDate }, name: eventPreview.place?.snapshot.name || eventPreview.effectiveLocation!, address: eventPreview.place?.snapshot.address || null, city: eventPreview.place?.snapshot.city || null });
        }}>Dùng địa điểm của kỳ này</button>
      </div>}
    </div>}
  </fieldset>;
}

export function EventPlaceSummary({ eventId, occurrenceDate, refreshKey = 0 }: { eventId: string; occurrenceDate: string; refreshKey?: number }) {
  const [resource, setResource] = useState<EventPlaceResource | null>(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController(); setResource(null); setError("");
    void fetch(`/api/events/${encodeURIComponent(eventId)}/place?occurrenceDate=${encodeURIComponent(occurrenceDate)}`, { cache: "no-store", signal: controller.signal })
      .then(readPlaceResponse).then(data => { if (!controller.signal.aborted) setResource(data); })
      .catch(cause => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Không đọc được địa điểm kỳ này."); });
    return () => controller.abort();
  }, [eventId, occurrenceDate, refreshKey, reload]);
  return <div className="my-2 text-sm [overflow-wrap:anywhere]">
    <p>Chỉ lần này: {occurrenceDate}</p>
    {resource ? <><p>{resource.effectiveLocation || "Chưa có địa điểm."}</p>{resource.place && <p className="text-xs text-muted-foreground">Bản sao đã lưu · {[resource.place.snapshot.address, resource.place.snapshot.city].filter(Boolean).join(", ")}</p>}</> : error ? <><p role="alert">{error}</p><button type="button" className={placeButtonClass} onClick={() => setReload(x => x + 1)}>Đọc lại địa điểm</button></> : <p role="status">Đang đọc địa điểm kỳ này…</p>}
  </div>;
}
