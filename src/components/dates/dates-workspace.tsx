"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, List, Plus, RefreshCw, Sparkles, Telescope } from "lucide-react";
import { DateDrawer } from "./date-drawer.tsx";
import { JourneyDetail, JourneyStatus, JourneySummary, apiMessage, formatDate, formatMoney, statusLabel, themeColors, timeSlotLabel } from "./date-types.ts";
import { StarrySky } from "./starry-sky.tsx";

type ViewMode = "sky" | "timeline";

export function DatesWorkspace() {
  const [journeys, setJourneys] = useState<JourneySummary[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [status, setStatus] = useState<JourneyStatus | "">("");
  const [view, setView] = useState<ViewMode>("sky");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const selectedJourney = useMemo(() => journeys.find(item => item.journeyId === selectedId) ?? null, [journeys, selectedId]);
  const closeDrawer = useCallback(() => setSelectedId(null), []);

  const loadPage = useCallback(async (append: boolean, nextCursor?: string | null, nextStatus?: JourneyStatus | "") => {
    append ? setLoadingMore(true) : setLoading(true);
    setError("");
    const query = new URLSearchParams({ view: "sky", limit: "30" });
    const filterStatus = nextStatus === undefined ? status : nextStatus;
    if (filterStatus) query.set("status", filterStatus);
    if (append && nextCursor) query.set("cursor", nextCursor);
    try {
      const response = await fetch(`/api/dates?${query}`, { cache: "no-store" });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(apiMessage(body, "Không thể tải các cuộc hẹn."));
      const page = body as { items: JourneySummary[]; nextCursor: string | null };
      setJourneys(current => append ? [...current, ...page.items.filter(item => !current.some(existing => existing.journeyId === item.journeyId))] : page.items);
      setCursor(page.nextCursor);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không thể tải các cuộc hẹn.");
    } finally {
      setLoading(false); setLoadingMore(false);
    }
  }, [status]);

  useEffect(() => { void loadPage(false); }, [loadPage]);

  const handleUpdated = useCallback((detail: JourneyDetail) => {
    setJourneys(current => current.map(item => item.journeyId === detail.journeyId ? {
      ...item, title: detail.title, journeyDate: detail.journeyDate, status: detail.status, theme: detail.theme,
      totals: detail.totals, stops: detail.stops.map(stop => ({ stopId: stop.stopId, orderIndex: stop.orderIndex, timeSlot: stop.timeSlot, specificTime: stop.specificTime, locationName: stop.locationName, participantNames: stop.participants.map(person => person.nameSnapshot), mediaCount: stop.media.length, thumbnailUrl: stop.media[0]?.thumbnailUrl ?? null })), updatedAt: detail.updatedAt,
    } : item));
  }, []);

  function updateStatus(value: string) {
    setStatus(value as JourneyStatus | "");
    setJourneys([]); setCursor(null);
    void loadPage(false, null, value as JourneyStatus | "");
  }

  return (
    <div className="space-y-6 pb-3">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[.18em] text-stone-500"><Sparkles className="h-3.5 w-3.5 text-amber-500" /> Cuộc hẹn & ký ức</p>
          <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-stone-900 sm:text-[38px]">Bầu trời của chúng ta</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-stone-500">Những chặng đường nhỏ, những khoảnh khắc còn sáng mãi.</p>
        </div>
        <Link href="/dates/new" className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-full bg-[#1c1917] px-5 text-sm font-semibold text-white transition hover:bg-stone-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-800 sm:self-auto"><Plus className="h-4 w-4" />Tạo cuộc hẹn</Link>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-stone-200 bg-white p-1" role="group" aria-label="Chế độ xem cuộc hẹn">
          <button type="button" aria-pressed={view === "sky"} onClick={() => setView("sky")} className={`inline-flex min-h-9 items-center gap-2 rounded-full px-3.5 text-xs font-medium transition ${view === "sky" ? "bg-[#111522] text-white" : "text-stone-500 hover:text-stone-900"}`}><Telescope className="h-4 w-4" />Bầu trời sao</button>
          <button type="button" aria-pressed={view === "timeline"} onClick={() => setView("timeline")} className={`inline-flex min-h-9 items-center gap-2 rounded-full px-3.5 text-xs font-medium transition ${view === "timeline" ? "bg-[#111522] text-white" : "text-stone-500 hover:text-stone-900"}`}><List className="h-4 w-4" />Dòng thời gian</button>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="dates-status-filter" className="sr-only">Lọc theo trạng thái</label>
          <div className="relative">
            <select id="dates-status-filter" value={status} onChange={event => updateStatus(event.target.value)} className="min-h-10 appearance-none rounded-full border border-stone-200 bg-white py-2 pl-3.5 pr-9 text-xs font-medium text-stone-600 outline-none transition focus:border-stone-400 focus:ring-2 focus:ring-stone-200">
              <option value="">Mọi trạng thái</option><option value="PLANNED">Sắp tới</option><option value="ONGOING">Đang diễn ra</option><option value="COMPLETED">Đã hoàn thành</option><option value="CANCELLED">Đã hủy</option>
            </select><ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
          </div>
          <button type="button" onClick={() => void loadPage(false)} aria-label="Làm mới danh sách" title="Làm mới" className="grid h-10 w-10 place-items-center rounded-full border border-stone-200 bg-white text-stone-500 hover:text-stone-900"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /></button>
        </div>
      </div>

      {error && <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"><span>{error}</span><button type="button" onClick={() => void loadPage(false)} className="shrink-0 text-xs font-semibold underline">Thử lại</button></div>}
      {loading && journeys.length === 0 ? <div className="min-h-[430px] animate-pulse rounded-[28px] border border-stone-200 bg-stone-100" aria-label="Đang tải cuộc hẹn" /> : view === "sky" ? <StarrySky journeys={journeys} onOpen={setSelectedId} /> : <TimelineList journeys={journeys} onOpen={setSelectedId} />}

      {cursor && <div className="flex justify-center"><button type="button" disabled={loadingMore} onClick={() => void loadPage(true, cursor)} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-stone-200 bg-white px-4 text-xs font-medium text-stone-700 hover:border-stone-300 disabled:opacity-50">{loadingMore ? "Đang tải…" : "Xem thêm"}<ChevronRight className="h-4 w-4" /></button></div>}
      {selectedJourney && <DateDrawer journey={selectedJourney} onClose={closeDrawer} onUpdated={handleUpdated} />}
    </div>
  );
}

function TimelineList({ journeys, onOpen }: { journeys: JourneySummary[]; onOpen: (id: string) => void }) {
  if (!journeys.length) return <div className="grid min-h-[360px] place-items-center rounded-[28px] border border-dashed border-stone-300 bg-white px-6 py-14 text-center"><div><div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-stone-100 text-stone-500"><CalendarDays className="h-6 w-6" /></div><h2 className="mt-4 font-serif text-2xl text-stone-900">Chưa có cuộc hẹn nào</h2><p className="mt-2 text-sm text-stone-500">Bắt đầu bằng một chặng đường bạn muốn ghi nhớ.</p><Link href="/dates/new" className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-full bg-stone-900 px-4 text-sm font-semibold text-white"><Plus className="h-4 w-4" />Tạo cuộc hẹn</Link></div></div>;
  return <div className="relative mx-auto max-w-4xl space-y-3 before:absolute before:bottom-6 before:left-[21px] before:top-6 before:w-px before:bg-gradient-to-b before:from-stone-300 before:to-transparent sm:before:left-[25px]">
    {journeys.map(journey => <button key={journey.journeyId} type="button" onClick={() => onOpen(journey.journeyId)} className="group relative block w-full rounded-2xl border border-stone-200 bg-white p-4 pl-12 text-left transition hover:border-stone-300 hover:bg-[#fbfaf8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-500 sm:p-5 sm:pl-16">
      <span className="absolute left-[12px] top-5 grid h-[19px] w-[19px] place-items-center rounded-full border-[3px] border-white shadow-[0_0_0_1px_#d6d3d1] sm:left-[16px] sm:top-6" style={{ background: themeColors[journey.theme].node }} />
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start"><div className="min-w-0"><p className="text-[11px] font-semibold uppercase tracking-[.14em] text-stone-500">{formatDate(journey.journeyDate)} <span className="mx-1 text-stone-300">·</span>{statusLabel[journey.status]}</p><h2 className="mt-1.5 truncate font-serif text-xl font-semibold text-stone-900">{journey.title}</h2><p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-stone-500"><span>{journey.stops.length} điểm dừng</span><span>{journey.stops[0] ? `${timeSlotLabel[journey.stops[0].timeSlot]} · ${journey.stops[0].locationName}` : "Chưa có điểm dừng"}</span></p></div><div className="flex shrink-0 items-center gap-3">{journey.totals.length > 0 && <span className="text-xs font-medium text-stone-600">{journey.totals.map(total => formatMoney(total.amount, total.currency)).join(" · ")}</span>}<ChevronRight className="h-4 w-4 text-stone-400 transition group-hover:translate-x-0.5 group-hover:text-stone-700" /></div></div>
      {journey.stops.length > 1 && <p className="mt-3 truncate text-xs text-stone-400">{journey.stops.map(stop => stop.locationName).join("  →  ")}</p>}
    </button>)}
  </div>;
}
