"use client";

import { useEffect, useId, useRef, useState } from "react";
import { RefreshCw, Trash2, RotateCcw } from "lucide-react";
import type { SavedActivityPlace, EventPlaceResource } from "../../features/places/activity-types.ts";
import {
  PlaceSelector,
  choiceFromRow,
  readPlaceResponse,
  placeButtonClass,
  placeInputClass,
  type PlaceChoice,
  type PlaceHint,
} from "./place-selector.tsx";

export function readPlaceHint(): PlaceHint | undefined {
  if (typeof window === "undefined") return undefined;
  const params = new URLSearchParams(window.location.search);
  const source = params.get("placeSource"), placeId = params.get("placeId");
  if ((source === "CATALOG" || source === "USER") && placeId && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(placeId)) return { source, placeId };
}

export function ActivityPlaceField({
  value,
  onChange,
  current,
  disabled = false,
  hint,
  prefill = false,
  onReady,
  eventSource,
}: {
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
  const [isChanging, setIsChanging] = useState(false);

  useEffect(() => {
    const source = hint || (prefill ? readPlaceHint() : undefined);
    if (!source) { onReady?.(true); return; }
    const controller = new AbortController();
    setLoading(true); setError(""); setErrorSource("hint"); onReady?.(false);
    void (async () => {
      try {
        const data = await readPlaceResponse(
          await fetch(`/api/places/${encodeURIComponent(source.placeId)}?scope=${source.source === "CATALOG" ? "catalog" : "mine"}`, {
            cache: "no-store",
            signal: controller.signal,
          })
        );
        if (!controller.signal.aborted) {
          onChange(choiceFromRow(data.item, source.source));
          onReady?.(true);
        }
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Không thể đọc địa điểm đã chọn.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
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
      const data = await readPlaceResponse(
        await fetch(`/api/events/${encodeURIComponent(eventSource.eventId)}/place?occurrenceDate=${encodeURIComponent(sourceDate)}`, {
          cache: "no-store",
          signal: controller.signal,
        })
      );
      if (!controller.signal.aborted) setEventPreview(data);
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Không thể xem địa điểm sự kiện.");
    } finally {
      if (eventRequest.current === controller) setLoading(false);
    }
  }

  const shown = value === undefined ? current?.snapshot : value;

  return (
    <fieldset
      disabled={disabled}
      className="min-w-0 space-y-3 rounded-2xl border border-border bg-card p-3.5 sm:p-4 text-card-foreground shadow-sm"
      onKeyDown={e => {
        if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault();
      }}
    >
      <div className="flex items-center justify-between">
        <legend className="text-sm font-semibold text-foreground">Địa điểm gắn kèm (Sổ tay riêng)</legend>
        {current && value !== undefined && !isChanging && (
          <button
            type="button"
            className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2"
            onClick={() => {
              onChange(undefined);
              setIsChanging(false);
            }}
          >
            Giữ bản sao đã lưu
          </button>
        )}
      </div>

      {/* 1. TRẠNG THÁI ATTACHED: Thẻ địa điểm duy nhất kèm 2 nút [Thay đổi] và [Gỡ] */}
      {shown && !isChanging && value !== null ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-accent/30 dark:bg-accent/20 p-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full bg-emerald-500 flex-shrink-0" />
              <p className="truncate text-sm font-medium text-foreground">{shown.name}</p>
            </div>
            {[shown.address, shown.city].filter(Boolean).length > 0 && (
              <p className="truncate text-xs text-muted-foreground pl-3.5">
                {[shown.address, shown.city].filter(Boolean).join(", ")}
              </p>
            )}
            <p className="text-[11px] text-muted-foreground/80 pl-3.5 pt-0.5">
              {value === undefined
                ? "Bản sao đã lưu; không tự đồng bộ theo nguồn."
                : "Đã chọn, sẽ gắn khi bấm Lưu hoạt động."}
            </p>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              type="button"
              disabled={disabled}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 text-xs font-medium text-stone-700 shadow-2xs hover:bg-stone-50 hover:text-stone-900 transition-colors"
              onClick={() => setIsChanging(true)}
              title="Thay đổi địa điểm"
            >
              <RefreshCw className="h-3.5 w-3.5 text-stone-500" />
              <span>Thay đổi</span>
            </button>
            <button
              type="button"
              disabled={disabled}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-xs font-medium text-rose-700 hover:bg-rose-100 hover:text-rose-800 transition-colors"
              onClick={() => {
                onChange(null);
                setIsChanging(false);
              }}
              title="Gỡ địa điểm"
            >
              <Trash2 className="h-3.5 w-3.5 text-rose-600" />
              <span>Gỡ</span>
            </button>
          </div>
        </div>
      ) : null}

      {/* 2. TRẠNG THÁI PENDING_UNATTACH: Banner thông báo chờ gỡ kèm nút Hoàn tác */}
      {value === null ? (
        <div className="flex items-center justify-between rounded-xl border border-dashed border-amber-400 bg-amber-50/70 dark:bg-amber-950/20 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <span>⚠️ Sẽ gỡ địa điểm khi bạn bấm Lưu hoạt động.</span>
          </div>
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md bg-amber-100 dark:bg-amber-900/40 px-2.5 py-1 text-xs font-medium text-amber-900 dark:text-amber-100 hover:bg-amber-200 transition-colors"
            onClick={() => {
              onChange(undefined);
              setIsChanging(false);
            }}
          >
            <RotateCcw className="h-3 w-3" />
            <span>Hoàn tác</span>
          </button>
        </div>
      ) : null}

      {/* 3. TRẠNG THÁI CHANGING: Banner thông báo đang chọn thay thế kèm nút Hủy */}
      {isChanging && shown ? (
        <div className="flex items-center justify-between rounded-xl bg-muted/60 px-3 py-2 text-xs text-muted-foreground border border-border/60">
          <span className="truncate">
            Đang chọn địa điểm thay thế cho: <strong className="text-foreground">{shown.name}</strong>
          </span>
          <button
            type="button"
            className="ml-2 flex-shrink-0 text-xs font-medium text-foreground underline hover:text-primary transition-colors"
            onClick={() => setIsChanging(false)}
          >
            Hủy thay đổi
          </button>
        </div>
      ) : null}

      {loading && <p role="status" className="text-xs text-muted-foreground">Đang xử lý địa điểm…</p>}
      {error && (
        <div role="alert" className="space-y-1">
          <p className="text-xs text-destructive">{error}</p>
          <div className="flex gap-2">
            <button
              type="button"
              className={placeButtonClass}
              onClick={() => {
                if (errorSource === "event") void previewEventPlace();
                else setReload(x => x + 1);
              }}
            >
              Thử lại
            </button>
            <button
              type="button"
              className={placeButtonClass}
              onClick={() => {
                onChange(null);
                onReady?.(true);
                setError("");
              }}
            >
              Bỏ qua
            </button>
          </div>
        </div>
      )}

      {/* 4. SELECTOR COMBOBOX: Chỉ xuất hiện khi:
          - Chưa có địa điểm nào (!shown && value !== null), HOẶC
          - Đang trong chế độ Thay đổi (isChanging === true), HOẶC
          - Đang ở trạng thái chờ gỡ (value === null) */}
      {((!shown && value !== null) || isChanging || value === null) && (
        <PlaceSelector
          disabled={disabled || loading}
          selectedChoice={shown ? { selection: { source: "USER", placeId: "", version: "" }, name: shown.name, address: shown.address, city: shown.city } : null}
          onChoose={choice => {
            onChange(choice);
            setIsChanging(false);
            setError("");
            onReady?.(true);
          }}
          onClear={() => {
            onChange(null);
            setIsChanging(false);
          }}
        />
      )}

      {/* Tùy chọn sao chép địa điểm từ sự kiện nguồn (nếu có context) */}
      {eventSource && (
        <div className="space-y-2 border-t pt-3">
          <p className="text-xs text-muted-foreground">Sao chép địa điểm từ một kỳ sự kiện cụ thể:</p>
          <div className="flex items-center gap-2">
            <input
              id={`${id}-date`}
              type="date"
              className={`${placeInputClass} flex-1 text-xs`}
              value={sourceDate}
              onChange={e => {
                setSourceDate(e.target.value);
                setEventPreview(null);
              }}
            />
            <button
              type="button"
              className={`${placeButtonClass} text-xs py-1.5`}
              disabled={loading || !sourceDate}
              onClick={() => void previewEventPlace()}
            >
              Xem kỳ này
            </button>
          </div>
          {eventPreview && (
            <div className="space-y-1.5 rounded-xl border bg-muted/40 p-2.5 text-xs">
              <p className="font-medium">
                Kỳ {eventPreview.occurrenceDate}: {eventPreview.effectiveLocation || "Chưa có địa điểm"}
              </p>
              <button
                type="button"
                className={`${placeButtonClass} text-xs bg-primary text-primary-foreground`}
                disabled={!eventPreview.effectiveLocation}
                onClick={() => {
                  onChange({
                    selection: {
                      source: "EVENT",
                      placeId: eventPreview.eventId,
                      version: eventPreview.version,
                      occurrenceDate: eventPreview.occurrenceDate,
                    },
                    name: eventPreview.place?.snapshot.name || eventPreview.effectiveLocation!,
                    address: eventPreview.place?.snapshot.address || null,
                    city: eventPreview.place?.snapshot.city || null,
                  });
                }}
              >
                Dùng địa điểm này
              </button>
            </div>
          )}
        </div>
      )}
    </fieldset>
  );
}

export function EventPlaceSummary({
  eventId,
  occurrenceDate,
  refreshKey = 0,
}: {
  eventId: string;
  occurrenceDate: string;
  refreshKey?: number;
}) {
  const [resource, setResource] = useState<EventPlaceResource | null>(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setResource(null);
    setError("");
    void fetch(`/api/events/${encodeURIComponent(eventId)}/place?occurrenceDate=${encodeURIComponent(occurrenceDate)}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(readPlaceResponse)
      .then(data => {
        if (!controller.signal.aborted) setResource(data);
      })
      .catch(cause => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Không đọc được địa điểm kỳ này.");
      });
    return () => controller.abort();
  }, [eventId, occurrenceDate, refreshKey, reload]);

  return (
    <div className="my-2 text-sm [overflow-wrap:anywhere]">
      <p className="text-xs text-muted-foreground">Kỳ: {occurrenceDate}</p>
      {resource ? (
        <>
          <p className="font-medium">{resource.effectiveLocation || "Chưa có địa điểm."}</p>
          {resource.place && (
            <p className="text-xs text-muted-foreground">
              Bản sao đã lưu · {[resource.place.snapshot.address, resource.place.snapshot.city].filter(Boolean).join(", ")}
            </p>
          )}
        </>
      ) : error ? (
        <>
          <p role="alert" className="text-xs text-destructive">{error}</p>
          <button type="button" className={`${placeButtonClass} text-xs`} onClick={() => setReload(x => x + 1)}>
            Đọc lại
          </button>
        </>
      ) : (
        <p role="status" className="text-xs text-muted-foreground">Đang đọc địa điểm kỳ này…</p>
      )}
    </div>
  );
}
