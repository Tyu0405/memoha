"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, CalendarDays, Check, ChevronRight, CircleDollarSign, Clock3, MapPin, Pencil, Sparkles, X } from "lucide-react";
import { JourneyDetail, JourneySummary, apiMessage, formatDate, formatMoney, statusLabel, timeSlotLabel } from "./date-types.ts";

interface Props {
  journey: JourneySummary;
  onClose: () => void;
  onUpdated: (journey: JourneyDetail, etag: string | null) => void;
}

export function DateDrawer({ journey, onClose, onUpdated }: Props) {
  const [detail, setDetail] = useState<JourneyDetail | null>(null);
  const [etag, setEtag] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [lightbox, setLightbox] = useState<{ images: Array<{ src: string; alt: string }>; index: number } | null>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const lightboxRef = useRef(lightbox);
  const onCloseRef = useRef(onClose);
  const reduceMotion = useReducedMotion();

  useEffect(() => { lightboxRef.current = lightbox; }, [lightbox]);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

  useEffect(() => {
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (lightboxRef.current) setLightbox(null);
        else onCloseRef.current();
      }
    };
    document.addEventListener("keydown", closeOnEscape);
    drawerRef.current?.querySelector<HTMLElement>("button, a")?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", closeOnEscape);
      previousFocus.current?.focus();
    };
  }, [journey.journeyId]);

  useEffect(() => {
    if (!lightbox) return;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.querySelector<HTMLElement>("[aria-label='Đóng ảnh']")?.focus();
    return () => trigger?.focus();
  }, [lightbox]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    fetch(`/api/dates/${journey.journeyId}`, { cache: "no-store", signal: controller.signal })
      .then(async response => {
        const body = await response.json().catch(() => null);
        if (!response.ok) throw new Error(apiMessage(body, "Không thể tải chi tiết cuộc hẹn."));
        setDetail(body as JourneyDetail);
        setEtag(response.headers.get("etag"));
      })
      .catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Không thể tải chi tiết cuộc hẹn."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [journey.journeyId]);

  async function complete() {
    if (!detail || !etag) return;
    const giftReactions = detail.stops.flatMap(stop => stop.gifts
      .filter(gift => gift.status !== "GIFTED")
      .map(gift => ({ deliveryId: gift.deliveryId, reaction: "NEUTRAL" as const })));
    if (!window.confirm("Đánh dấu cuộc hẹn đã hoàn thành? Các món quà được liên kết sẽ chuyển sang trạng thái đã trao.")) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/dates/${detail.journeyId}/complete`, {
        method: "POST", headers: { "Content-Type": "application/json", "If-Match": etag }, body: JSON.stringify({ giftReactions }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(apiMessage(body, "Không thể hoàn thành cuộc hẹn."));
      const nextEtag = response.headers.get("etag");
      setDetail(body as JourneyDetail); setEtag(nextEtag); onUpdated(body as JourneyDetail, nextEtag);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Không thể hoàn thành cuộc hẹn."); }
    finally { setBusy(false); }
  }

  async function cancel() {
    if (!detail || !etag || !window.confirm("Hủy cuộc hẹn này? Bạn vẫn có thể xem lại kỷ niệm sau đó.")) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/dates/${detail.journeyId}/cancel`, {
        method: "POST", headers: { "Content-Type": "application/json", "If-Match": etag }, body: "{}",
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(apiMessage(body, "Không thể hủy cuộc hẹn."));
      const nextEtag = response.headers.get("etag");
      setDetail(body as JourneyDetail); setEtag(nextEtag); onUpdated(body as JourneyDetail, nextEtag);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Không thể hủy cuộc hẹn."); }
    finally { setBusy(false); }
  }

  function showImage(images: Array<{ src: string; alt: string }>, index: number) { setLightbox({ images, index }); }

  const motionTransition = reduceMotion ? { duration: 0 } : { type: "spring" as const, damping: 28, stiffness: 280 };

  return (
    <AnimatePresence>
      <motion.div className="fixed inset-0 z-[90] flex justify-end bg-stone-950/45 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
        <motion.aside ref={drawerRef} role="dialog" aria-modal="true" aria-labelledby="date-drawer-title" className="relative flex h-full w-full max-w-[min(100vw,560px)] flex-col overflow-hidden border-l border-white/20 bg-[#0b101c] text-stone-50 shadow-2xl" initial={{ x: reduceMotion ? 0 : "100%" }} animate={{ x: 0 }} exit={{ x: reduceMotion ? 0 : "100%" }} transition={motionTransition}>
          <div className="absolute inset-x-0 top-0 h-48 bg-[radial-gradient(ellipse_at_55%_0%,rgba(124,89,220,.22),transparent_67%)]" aria-hidden="true" />
          <header className="relative flex items-start justify-between gap-4 border-b border-white/10 px-5 py-5 sm:px-7">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[.18em] text-stone-400"><Sparkles className="h-3.5 w-3.5 text-amber-200" /> Ký ức của bạn</p>
              <h2 id="date-drawer-title" className="mt-2 truncate font-serif text-2xl font-bold uppercase tracking-wide sm:text-[28px]">{detail?.title ?? journey.title}</h2>
              <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-400"><span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" />{formatDate(detail?.journeyDate ?? journey.journeyDate)}</span><span className="rounded-full border border-white/10 px-2 py-1">{statusLabel[detail?.status ?? journey.status]}</span></p>
            </div>
            <button type="button" onClick={onClose} aria-label="Đóng chi tiết" className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 text-stone-300 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-200"><X className="h-5 w-5" /></button>
          </header>

          <div className="relative flex-1 overflow-y-auto px-5 py-5 sm:px-7">
            {loading && <div className="space-y-3" aria-label="Đang tải chi tiết"><div className="h-24 animate-pulse rounded-2xl bg-white/[.06]" /><div className="h-40 animate-pulse rounded-2xl bg-white/[.06]" /></div>}
            {error && <div role="alert" className="mb-4 rounded-xl border border-rose-300/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-100">{error}</div>}
            {!loading && detail && <>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl border border-white/10 bg-white/[.04] p-3.5"><p className="text-xs text-stone-400">Điểm dừng</p><p className="mt-1 text-lg font-semibold tabular-nums">{detail.stops.length}</p></div>
                <div className="rounded-2xl border border-white/10 bg-white/[.04] p-3.5"><p className="text-xs text-stone-400">Tổng chi</p><p className="mt-1 truncate text-sm font-semibold">{detail.totals.length ? detail.totals.map(total => formatMoney(total.amount, total.currency)).join(" · ") : "Chưa ghi nhận"}</p></div>
              </div>

              <section className="mt-7" aria-labelledby="date-drawer-stops">
                <div className="mb-4 flex items-center justify-between"><h3 id="date-drawer-stops" className="text-sm font-semibold tracking-wide">Dòng thời gian</h3><span className="text-xs text-stone-500">{detail.stops.length} chặng</span></div>
                <div className="relative space-y-3 before:absolute before:bottom-6 before:left-[17px] before:top-6 before:w-px before:bg-gradient-to-b before:from-amber-200/65 before:via-stone-600 before:to-transparent">
                  {detail.stops.map((stop, index) => {
                    const images = stop.media.filter(item => item.kind === "IMAGE").map(item => ({ src: item.contentUrl, alt: item.caption || stop.locationName }));
                    return <article key={stop.stopId} className="relative ml-8 rounded-2xl border border-white/10 bg-white/[.035] p-4">
                      <span className="absolute -left-[41px] top-4 grid h-6 w-6 place-items-center rounded-full border border-amber-100/50 bg-[#111522] text-[10px] font-semibold text-amber-100 shadow-[0_0_15px_rgba(253,224,71,.13)]">{index + 1}</span>
                      <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-semibold">{stop.locationName}</p><p className="mt-1 flex items-center gap-1.5 text-xs text-stone-400"><Clock3 className="h-3.5 w-3.5" />{timeSlotLabel[stop.timeSlot]}{stop.specificTime ? ` · ${stop.specificTime}` : ""}</p></div><span className="shrink-0 text-xs text-stone-400">#{index + 1}</span></div>
                      {stop.locationAddress && <p className="mt-3 flex items-start gap-1.5 text-xs leading-5 text-stone-400"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />{stop.locationAddress}</p>}
                      {stop.participants.length > 0 && <p className="mt-3 text-xs text-stone-300">Cùng đi: {stop.participants.map(person => person.nameSnapshot).join(", ")}</p>}
                      {stop.expenseAmount > 0 && <p className="mt-2 flex items-center gap-1.5 text-xs text-stone-300"><CircleDollarSign className="h-3.5 w-3.5 text-orange-300" />{formatMoney(stop.expenseAmount, stop.expenseCurrency)}{stop.payer.type === "PARTICIPANT" ? ` · ${stop.payer.nameSnapshot} trả` : stop.payer.type === "SPLIT" ? " · Chia đôi" : stop.payer.type === "OTHER" ? ` · ${stop.payer.label}` : " · Bạn trả"}</p>}
                      {stop.stopNotes && <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-stone-300">{stop.stopNotes}</p>}
                      {stop.gifts.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{stop.gifts.map(gift => <span key={gift.deliveryId} className="rounded-full border border-amber-200/15 bg-amber-100/[.06] px-2.5 py-1 text-[11px] text-amber-100">🎁 {gift.giftNameSnapshot} · {gift.relativeNameSnapshot}</span>)}</div>}
                      {images.length > 0 && <div className="mt-3 grid grid-cols-3 gap-2">{images.map((image, imageIndex) => <button key={image.src} type="button" aria-label={`Phóng to ảnh ${imageIndex + 1} tại ${stop.locationName}`} onClick={() => showImage(images, imageIndex)} className="aspect-square overflow-hidden rounded-xl border border-white/10 bg-stone-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-200"><img src={image.src} alt={image.alt} loading="lazy" className="h-full w-full object-cover transition duration-300 hover:scale-105" /></button>)}</div>}
                    </article>;
                  })}
                </div>
              </section>

              {detail.takeawayNotes && <section className="mt-6 rounded-2xl border border-violet-100/10 bg-violet-200/[.04] p-4"><h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.12em] text-violet-100"><Sparkles className="h-3.5 w-3.5" /> Lắng đọng cuối ngày</h3><p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-stone-300">{detail.takeawayNotes}</p></section>}
            </>}
          </div>

          <footer className="relative flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#0b101c]/95 px-5 py-4 sm:px-7">
            {detail && (detail.status === "PLANNED" || detail.status === "ONGOING") ? <>
              <button type="button" disabled={busy} onClick={cancel} className="min-h-10 rounded-full px-3 text-xs font-medium text-stone-400 hover:bg-white/5 hover:text-stone-200 disabled:opacity-50">Hủy cuộc hẹn</button>
              <div className="ml-auto flex gap-2"><Link href={`/dates/${detail.journeyId}/edit`} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-white/15 px-4 text-sm font-medium hover:bg-white/10"><Pencil className="h-4 w-4" />Chỉnh sửa</Link><button type="button" disabled={busy} onClick={complete} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-amber-200 px-4 text-sm font-semibold text-stone-950 hover:bg-amber-100 disabled:opacity-50"><Check className="h-4 w-4" />{busy ? "Đang lưu…" : "Hoàn thành"}</button></div>
            </> : <button type="button" onClick={onClose} className="ml-auto inline-flex min-h-10 items-center gap-2 rounded-full border border-white/15 px-4 text-sm hover:bg-white/10">Đóng<ChevronRight className="h-4 w-4" /></button>}
          </footer>
        </motion.aside>
      </motion.div>

      <AnimatePresence>
        {lightbox && <motion.div className="fixed inset-0 z-[110] grid place-items-center bg-black/90 p-5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="dialog" aria-modal="true" aria-label="Xem ảnh" onMouseDown={event => { if (event.target === event.currentTarget) setLightbox(null); }}>
          <button type="button" onClick={() => setLightbox(null)} aria-label="Đóng ảnh" className="absolute right-5 top-5 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"><X className="h-5 w-5" /></button>
          {lightbox.images.length > 1 && <button type="button" aria-label="Ảnh trước" onClick={() => setLightbox(state => state ? { ...state, index: (state.index - 1 + state.images.length) % state.images.length } : state)} className="absolute left-3 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:left-6"><ArrowLeft className="h-5 w-5" /></button>}
          <img src={lightbox.images[lightbox.index]?.src} alt={lightbox.images[lightbox.index]?.alt} className="max-h-[82vh] max-w-[min(90vw,1200px)] rounded-lg object-contain" />
          {lightbox.images.length > 1 && <button type="button" aria-label="Ảnh tiếp theo" onClick={() => setLightbox(state => state ? { ...state, index: (state.index + 1) % state.images.length } : state)} className="absolute right-3 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:right-6"><ArrowRight className="h-5 w-5" /></button>}
        </motion.div>}
      </AnimatePresence>
    </AnimatePresence>
  );
}
