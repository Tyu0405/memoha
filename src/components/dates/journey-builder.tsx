"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, Reorder, motion, useDragControls, useReducedMotion } from "framer-motion";
import { ArrowLeft, Check, ChevronDown, CircleDollarSign, GripVertical, ImagePlus, MapPin, Plus, Quote, Sparkles, Trash2, X } from "lucide-react";
import { JourneyDetail, JourneyTheme, RelativeOption, GiftOption, StagedMedia, apiMessage, formatDate, themeColors, timeSlotLabel } from "./date-types.ts";

type PayerType = "USER" | "SPLIT" | "PARTICIPANT" | "OTHER";
type MediaDraft = { mediaId: string; thumbnailUrl: string; previewUrl?: string; caption?: string | null };
type StopDraft = {
  key: string; stopId?: string; orderIndex: number; timeSlot: "MORNING" | "NOON" | "AFTERNOON" | "EVENING" | "LATE_NIGHT" | "CUSTOM";
  specificTime: string; locationName: string; locationAddress: string; expenseAmount: string; expenseCurrency: string;
  payerType: PayerType; payerRelativeId: string; payerLabel: string; expenseNote: string; stopNotes: string;
  participants: Array<{ relativeId: string; role: "MAIN" | "COMPANION" }>; giftDeliveryIds: string[]; media: MediaDraft[];
};

const newStop = (orderIndex: number): StopDraft => ({
  key: crypto.randomUUID(), orderIndex, timeSlot: "EVENING", specificTime: "", locationName: "", locationAddress: "",
  expenseAmount: "0", expenseCurrency: "VND", payerType: "USER", payerRelativeId: "", payerLabel: "", expenseNote: "", stopNotes: "",
  participants: [], giftDeliveryIds: [], media: [],
});

const themes: Array<{ value: JourneyTheme; title: string; color: string }> = [
  { value: "GOLDEN_SUN", title: "Nắng vàng", color: "#fbbf24" },
  { value: "NEBULA_PURPLE", title: "Tinh vân tím", color: "#a78bfa" },
  { value: "AMBER_GLOW", title: "Ánh hổ phách", color: "#fb923c" },
  { value: "EMERALD_AURORA", title: "Cực quang lục", color: "#e65c21" },
];

interface Props { journeyId?: string }

export function JourneyBuilder({ journeyId }: Props) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [journeyDate, setJourneyDate] = useState(() => new Date().toLocaleDateString("en-CA"));
  const [theme, setTheme] = useState<JourneyTheme>("GOLDEN_SUN");
  const [takeawayNotes, setTakeawayNotes] = useState("");
  const [stops, setStops] = useState<StopDraft[]>(() => [newStop(0)]);
  const [aiPlacesOpen, setAiPlacesOpen] = useState(false);
  const [aiPlacesLoading, setAiPlacesLoading] = useState(false);
  const [aiPlacesList, setAiPlacesList] = useState<any[]>([]);
  const [aiPlacesWarning, setAiPlacesWarning] = useState<string | null>(null);
  const stopsRef = useRef(stops);
  const [openStop, setOpenStop] = useState<string | null>(null);
  const [relatives, setRelatives] = useState<RelativeOption[]>([]);
  const [gifts, setGifts] = useState<GiftOption[]>([]);
  const [etag, setEtag] = useState<string | null>(null);
  const etagRef = useRef<string | null>(null);
  const persistedOrderRef = useRef<string[]>([]);
  const orderRequestRef = useRef(false);
  const [loading, setLoading] = useState(Boolean(journeyId));
  const [saving, setSaving] = useState(false);
  const [ordering, setOrdering] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [progress, setProgress] = useState<Record<string, number>>({});
  const notesRef = useRef<HTMLTextAreaElement>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => { etagRef.current = etag; }, [etag]);
  useEffect(() => {
    if (journeyId) return;
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const locName = params.get("locationName");
    const locAddress = params.get("locationAddress");
    if (locName) {
      setStops(current => {
        if (current.length === 1 && !current[0].locationName) {
          return [{ ...current[0], locationName: locName, locationAddress: locAddress || "" }];
        }
        return current;
      });
    }
  }, [journeyId]);
  useEffect(() => { stopsRef.current = stops; }, [stops]);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/relatives", { cache: "no-store", signal: controller.signal })
      .then(async response => { const body = await response.json(); if (response.ok) setRelatives(Array.isArray(body.items) ? body.items : []); })
      .catch(() => undefined);
    fetch("/api/gifts", { cache: "no-store", signal: controller.signal })
      .then(async response => { const body = await response.json(); if (response.ok) setGifts(Array.isArray(body.items) ? body.items : []); })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!journeyId) return;
    const controller = new AbortController();
    setLoading(true);
    fetch(`/api/dates/${journeyId}`, { cache: "no-store", signal: controller.signal })
      .then(async response => {
        const body = await response.json().catch(() => null);
        if (!response.ok) throw new Error(apiMessage(body, "Không thể tải hành trình này."));
        const detail = body as JourneyDetail;
        setTitle(detail.title); setJourneyDate(detail.journeyDate); setTheme(detail.theme); setTakeawayNotes(detail.takeawayNotes ?? "");
        const loadedStops: StopDraft[] = detail.stops.map(stop => ({
          key: stop.stopId, stopId: stop.stopId, orderIndex: stop.orderIndex, timeSlot: stop.timeSlot, specificTime: stop.specificTime ?? "",
          locationName: stop.locationName, locationAddress: stop.locationAddress ?? "", expenseAmount: String(stop.expenseAmount), expenseCurrency: stop.expenseCurrency,
          payerType: stop.payer.type, payerRelativeId: stop.payer.type === "PARTICIPANT" ? stop.payer.relativeId ?? "" : "", payerLabel: stop.payer.type === "OTHER" ? stop.payer.label : "",
          expenseNote: stop.expenseNote ?? "", stopNotes: stop.stopNotes ?? "", participants: stop.participants.flatMap(person => person.relativeId ? [{ relativeId: person.relativeId, role: person.role }] : []),
          giftDeliveryIds: stop.gifts.map(gift => gift.deliveryId), media: stop.media.map(media => ({ mediaId: media.mediaId, thumbnailUrl: media.thumbnailUrl, caption: media.caption })),
        }));
        setStops(loadedStops); setOpenStop(loadedStops[0]?.key ?? null);
        persistedOrderRef.current = loadedStops.flatMap(stop => stop.stopId ? [stop.stopId] : []);
        const nextEtag = response.headers.get("etag"); setEtag(nextEtag); etagRef.current = nextEtag;
      })
      .catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Không thể tải hành trình này."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [journeyId]);

  const fetchAiPlaces = useCallback(async () => {
    setAiPlacesOpen(true);
    setAiPlacesLoading(true);
    setAiPlacesWarning(null);
    try {
      const firstRelativeId = relatives[0]?.relativeId;
      const res = await fetch("/api/places/recommendations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ relativeId: firstRelativeId, limit: 3 }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.items)) {
        setAiPlacesList(data.items);
        if (data.warnings && data.warnings.length > 0) {
          setAiPlacesWarning(data.warnings[0]);
        }
      }
    } catch {
      // fallback
    } finally {
      setAiPlacesLoading(false);
    }
  }, [relatives]);

  const selectAiPlace = (place: any) => {
    const nextOrder = stops.length;
    const stop = newStop(nextOrder);
    stop.locationName = place.title || "";
    stop.locationAddress = place.address || `${place.district ? place.district + ", " : ""}${place.city || ""}`.trim();
    setStops(cur => [...cur, stop]);
    setOpenStop(stop.key);
    setAiPlacesOpen(false);
  };

  const updateStop = useCallback((key: string, patch: Partial<StopDraft>) => {
    setStops(current => current.map(stop => stop.key === key ? { ...stop, ...patch } : stop));
  }, []);

  async function persistOrder(nextStops: StopDraft[]) {
    if (!journeyId || !nextStops.every(stop => stop.stopId) || orderRequestRef.current) return;
    const nextIds = nextStops.map(stop => stop.stopId as string);
    const previousIds = persistedOrderRef.current;
    if (nextIds.every((id, index) => id === previousIds[index])) return;
    orderRequestRef.current = true; setOrdering(true); setNotice(""); setError("");
    try {
      const response = await fetch(`/api/dates/${journeyId}/stops/reorder`, {
        method: "PUT", headers: { "Content-Type": "application/json", "If-Match": etagRef.current ?? "" },
        body: JSON.stringify({ stopIds: nextIds }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(apiMessage(body, "Không thể lưu thứ tự điểm dừng."));
      persistedOrderRef.current = nextIds;
      const nextEtag = response.headers.get("etag"); etagRef.current = nextEtag; setEtag(nextEtag);
      setNotice("Đã lưu thứ tự các điểm dừng.");
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Không thể lưu thứ tự điểm dừng.";
      setError(message);
      setStops(current => {
        const byId = new Map(current.flatMap(stop => stop.stopId ? [[stop.stopId, stop] as const] : []));
        const ordered = previousIds.flatMap(id => { const stop = byId.get(id); return stop ? [stop] : []; });
        const newItems = current.filter(stop => !stop.stopId);
        const combined = [...ordered, ...newItems];
        return combined.map((stop, index) => ({ ...stop, orderIndex: index }));
      });
    } finally { orderRequestRef.current = false; setOrdering(false); }
  }

  function reorder(values: string[], persist = false) {
    if (ordering || orderRequestRef.current) return;
    const byKey = new Map(stopsRef.current.map(stop => [stop.key, stop]));
    const ordered = values.flatMap(key => { const stop = byKey.get(key); return stop ? [stop] : []; }).map((stop, index) => ({ ...stop, orderIndex: index }));
    stopsRef.current = ordered;
    setStops(ordered);
    if (persist) void persistOrder(ordered);
  }

  function addStop() {
    if (stops.length >= 100) return;
    const item = newStop(stops.length);
    setStops(current => [...current, item]); setOpenStop(item.key); setNotice("");
  }

  function removeStop(key: string) {
    if (stops.length <= 1) return;
    if (!window.confirm("Xóa điểm dừng này khỏi hành trình? Ảnh đã gắn sẽ được đưa vào hàng đợi dọn dẹp sau khi lưu.")) return;
    const next = stops.filter(stop => stop.key !== key).map((stop, index) => ({ ...stop, orderIndex: index }));
    setStops(next); if (openStop === key) setOpenStop(next[0]?.key ?? null); setNotice("");
  }

  function toggleParticipant(stop: StopDraft, relativeId: string) {
    const exists = stop.participants.some(person => person.relativeId === relativeId);
    const participants = exists ? stop.participants.filter(person => person.relativeId !== relativeId) : [...stop.participants, { relativeId, role: "COMPANION" as const }];
    const giftsStillEligible = stop.giftDeliveryIds.filter(id => {
      const gift = gifts.find(item => item.giftId === id);
      return !gift || participants.some(person => person.relativeId === gift.relativeId);
    });
    const payerRemoved = stop.payerType === "PARTICIPANT" && stop.payerRelativeId === relativeId && exists;
    updateStop(stop.key, { participants, giftDeliveryIds: giftsStillEligible, ...(payerRemoved ? { payerType: "USER", payerRelativeId: "" } : {}) });
  }

  function uploadFile(stop: StopDraft, file: File) {
    if (progress[stop.key] !== undefined) return;
    if (stop.media.length >= 5) { setError("Mỗi điểm dừng lưu tối đa 5 ảnh."); return; }
    if (file.size < 1 || file.size > 10 * 1024 * 1024) { setError("Mỗi ảnh cần nhỏ hơn hoặc bằng 10 MiB."); return; }
    if (!["image/jpeg", "image/png", "image/webp", "image/heic"].includes(file.type)) { setError("Chỉ hỗ trợ ảnh JPG, PNG, WEBP hoặc HEIC."); return; }
    setError("");
    const previewUrl = URL.createObjectURL(file);
    setProgress(current => ({ ...current, [stop.key]: 1 }));
    const form = new FormData(); form.append("file", file);
    const xhr = new XMLHttpRequest(); xhr.open("POST", "/api/dates/upload-media");
    xhr.upload.onprogress = event => { if (event.lengthComputable) setProgress(current => ({ ...current, [stop.key]: Math.round(event.loaded / event.total * 100) })); };
    xhr.onerror = () => { URL.revokeObjectURL(previewUrl); setError("Tải ảnh không thành công. Hãy thử lại."); setProgress(current => { const next = { ...current }; delete next[stop.key]; return next; }); };
    xhr.onload = () => {
      setProgress(current => { const next = { ...current }; delete next[stop.key]; return next; });
      let body: unknown = null; try { body = JSON.parse(xhr.responseText); } catch { /* handled below */ }
      if (xhr.status < 200 || xhr.status >= 300) { URL.revokeObjectURL(previewUrl); setError(apiMessage(body, "Không thể tải ảnh này.")); return; }
      const media = body as StagedMedia;
      setStops(current => {
        const next = current.map(item => item.key === stop.key && item.media.length < 5 && !item.media.some(existing => existing.mediaId === media.mediaId)
          ? { ...item, media: [...item.media, { mediaId: media.mediaId, thumbnailUrl: media.thumbnailUrl, previewUrl }] }
          : item);
        stopsRef.current = next;
        return next;
      });
    };
    xhr.send(form);
  }

  function removeMedia(stop: StopDraft, mediaId: string) {
    const removed = stop.media.find(item => item.mediaId === mediaId);
    if (removed?.previewUrl) URL.revokeObjectURL(removed.previewUrl);
    updateStop(stop.key, { media: stop.media.filter(item => item.mediaId !== mediaId) });
  }

  function insertNote(before: string, after = "") {
    const textarea = notesRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart, end = textarea.selectionEnd;
    const selected = takeawayNotes.slice(start, end) || "ghi chú";
    const next = `${takeawayNotes.slice(0, start)}${before}${selected}${after}${takeawayNotes.slice(end)}`;
    setTakeawayNotes(next);
    requestAnimationFrame(() => { textarea.focus(); textarea.setSelectionRange(start + before.length, start + before.length + selected.length); });
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setNotice("");
    if (stops.some(stop => stop.timeSlot === "CUSTOM" && !stop.specificTime)) { setError("Điền giờ cụ thể cho mỗi điểm dừng chọn Giờ riêng."); return; }
    if (stops.some(stop => stop.payerType === "PARTICIPANT" && !stop.participants.some(person => person.relativeId === stop.payerRelativeId))) { setError("Người trả tiền cần có tên trong danh sách người tham gia của điểm dừng."); return; }
    if (stops.some(stop => stop.payerType === "OTHER" && !stop.payerLabel.trim())) { setError("Điền tên người trả tiền khác."); return; }
    const payload = {
      title, journeyDate, theme, takeawayNotes: takeawayNotes.trim() || null,
      stops: stops.map((stop, index) => ({
        ...(stop.stopId ? { stopId: stop.stopId } : {}), orderIndex: index, timeSlot: stop.timeSlot,
        specificTime: stop.timeSlot === "CUSTOM" ? stop.specificTime || null : null,
        locationName: stop.locationName, locationAddress: stop.locationAddress.trim() || null,
        expenseAmount: Number(stop.expenseAmount || 0), expenseCurrency: stop.expenseCurrency,
        payer: stop.payerType === "PARTICIPANT" ? { type: "PARTICIPANT", relativeId: stop.payerRelativeId }
          : stop.payerType === "OTHER" ? { type: "OTHER", label: stop.payerLabel.trim() } : { type: stop.payerType },
        expenseNote: stop.expenseNote.trim() || null, stopNotes: stop.stopNotes.trim() || null,
        participants: stop.participants, giftDeliveryIds: stop.giftDeliveryIds,
        mediaIds: stop.media.map(media => media.mediaId),
      })),
    };
    setSaving(true);
    try {
      const response = await fetch(journeyId ? `/api/dates/${journeyId}` : "/api/dates", {
        method: journeyId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json", ...(journeyId ? { "If-Match": etagRef.current ?? "" } : {}) },
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(apiMessage(body, "Không thể lưu hành trình."));
      setNotice("Đã lưu cuộc hẹn.");
      router.push(`/dates/${(body as JourneyDetail).journeyId}/edit`);
      router.refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Không thể lưu hành trình."); }
    finally { setSaving(false); }
  }

  if (loading) return <div className="mx-auto max-w-4xl animate-pulse space-y-4 py-8" aria-label="Đang tải hành trình"><div className="h-12 rounded-xl bg-stone-200" /><div className="h-28 rounded-2xl bg-stone-100" /><div className="h-56 rounded-2xl bg-stone-100" /></div>;

  return (
    <form onSubmit={save} className="mx-auto max-w-4xl space-y-7 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/dates" className="inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-sm font-medium text-stone-500 hover:bg-stone-100 hover:text-stone-900"><ArrowLeft className="h-4 w-4" />Quay lại ký ức</Link>
        <div className="flex items-center gap-2"><Link href="/dates" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-stone-200 bg-white px-3.5 text-xs font-medium text-stone-600 hover:border-stone-300"><Sparkles className="h-4 w-4 text-amber-500" />Xem bầu trời sao</Link><button type="submit" disabled={saving || ordering} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#1c1917] px-4 text-sm font-semibold text-white hover:bg-stone-700 disabled:opacity-50"><Check className="h-4 w-4" />{saving ? "Đang lưu…" : "Lưu hành trình"}</button></div>
      </div>

      {error && <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}
      {notice && <div role="status" className="rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-800">{notice}</div>}

      <section className="rounded-[28px] border border-stone-200 bg-white p-5 shadow-[0_1px_2px_rgba(28,25,23,.04)] sm:p-8">
        <label htmlFor="journey-title" className="block text-xs font-semibold text-stone-700 mb-1">Tên cuộc hẹn *</label>
        <input id="journey-title" required minLength={2} maxLength={120} value={title} onChange={event => setTitle(event.target.value)} placeholder="Đặt tên cho ngày kỷ niệm này…" className="w-full border-0 border-b border-transparent bg-transparent px-0 py-1 font-serif text-[28px] font-semibold leading-tight text-stone-900 outline-none placeholder:text-stone-300 hover:border-stone-200 focus:border-terracotta focus:ring-0 sm:text-4xl" />
        <div className="mt-6 grid gap-5 sm:grid-cols-[minmax(190px,.75fr)_minmax(0,1.25fr)] sm:items-start">
          <label className="block text-xs font-semibold text-stone-500">Ngày diễn ra<input type="date" required value={journeyDate} onChange={event => setJourneyDate(event.target.value)} className="mt-2 block min-h-11 w-full rounded-xl border border-stone-200 bg-cream px-3 text-sm font-medium text-stone-800 outline-none focus:border-stone-400 focus:ring-2 focus:ring-stone-200" /></label>
          <fieldset><legend className="text-xs font-semibold text-stone-500">Ánh sáng của chòm sao</legend><div className="mt-2 flex flex-wrap gap-2">{themes.map(item => <button key={item.value} type="button" aria-pressed={theme === item.value} title={item.title} onClick={() => setTheme(item.value)} className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-3 text-xs font-medium transition ${theme === item.value ? "border-stone-700 bg-stone-900 text-white" : "border-stone-200 bg-cream text-stone-600 hover:border-stone-300"}`}><span className="h-2.5 w-2.5 rounded-full" style={{ background: item.color, boxShadow: `0 0 9px ${item.color}` }} />{item.title}</button>)}</div></fieldset>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-stone-400"><CalendarDaysIcon />{journeyDate ? formatDate(journeyDate) : "Chọn ngày diễn ra"}<span aria-hidden="true">·</span><span style={{ color: themeColors[theme].node }}>Tông sao cập nhật tức thì</span></div>
      </section>

      <section aria-labelledby="journey-stops-title">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><p className="text-[11px] font-semibold uppercase tracking-[.17em] text-stone-400">Hành trình trong ngày</p><h2 id="journey-stops-title" className="mt-1 font-serif text-2xl font-bold uppercase tracking-wide text-stone-900">Từng chặng mình đi qua</h2></div><span className="text-xs text-stone-400">{stops.length}/100 điểm dừng</span></div>
        <div className="relative">
          <div className="absolute bottom-7 left-[17px] top-8 w-px bg-gradient-to-b from-terracotta/45 via-stone-200 to-transparent" aria-hidden="true" />
          <Reorder.Group axis="y" values={stops.map(stop => stop.key)} onReorder={values => reorder(values)} className="relative space-y-3" as="div" role="list" aria-label="Các điểm dừng trong hành trình">
            <AnimatePresence initial={false}>
              {stops.map((stop, index) => <DraggableStopItem key={stop.key} stop={stop} index={index} values={stops} reduceMotion={reduceMotion ?? false} isOpen={openStop === stop.key} relatives={relatives} gifts={gifts} progress={progress[stop.key] ?? null} disabled={ordering || saving} onToggle={() => setOpenStop(current => current === stop.key ? null : stop.key)} onChange={patch => updateStop(stop.key, patch)} onRemove={() => removeStop(stop.key)} onUpload={file => uploadFile(stop, file)} onRemoveMedia={mediaId => removeMedia(stop, mediaId)} onReorder={reorder} onDragEnd={() => void persistOrder(stopsRef.current)} onToggleParticipant={relativeId => toggleParticipant(stop, relativeId)} />)}
            </AnimatePresence>
          </Reorder.Group>
        </div>
        <div className="ml-10 mt-4 flex flex-wrap items-center gap-3">
          <button type="button" onClick={addStop} disabled={stops.length >= 100} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-dashed border-stone-300 bg-white/60 px-5 text-sm font-semibold text-stone-600 transition hover:border-terracotta/60 hover:bg-[#fdf2ee] hover:text-[#c2410c] disabled:opacity-50"><Plus className="h-4 w-4 transition-transform group-hover:rotate-90" />Thêm điểm dừng tiếp theo</button>
          <button type="button" data-tour="dates-ai-places-suggest-btn" onClick={fetchAiPlaces} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-amber-300 bg-amber-50/90 px-5 text-sm font-semibold text-amber-900 transition hover:bg-amber-100 hover:border-amber-400 shadow-xs"><Sparkles className="h-4 w-4 text-amber-600" />✨ Gợi ý 3 nhà hàng tự động</button>
        </div>
      </section>

      <section className="rounded-[26px] border border-stone-200 bg-white p-5 sm:p-7">
        <div className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-amber-500" /><h2 className="font-serif text-xl font-bold uppercase tracking-wide text-stone-900">Lắng đọng cuối ngày</h2></div>
        <p className="mt-1 text-xs text-stone-500">Một vài dòng để sau này nhớ lại cảm giác của hôm nay.</p>
        <div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => setTakeawayNotes(value => `${value}${value ? "\n\n" : ""}Khoảnh khắc làm mình cười nhiều nhất: `)} className="min-h-8 rounded-full bg-amber-50 px-3 text-[11px] font-medium text-amber-800 hover:bg-amber-100">💡 Điều làm mình cười?</button><button type="button" onClick={() => setTakeawayNotes(value => `${value}${value ? "\n\n" : ""}Điều bất ngờ mình nhận được: `)} className="min-h-8 rounded-full bg-rose-50 px-3 text-[11px] font-medium text-rose-800 hover:bg-rose-100">♥ Điều bất ngờ hôm nay?</button><button type="button" onClick={() => setTakeawayNotes(value => `${value}${value ? "\n\n" : ""}Điều mình muốn nhớ cho lần hẹn sau: `)} className="min-h-8 rounded-full bg-orange-50 px-3 text-[11px] font-medium text-orange-800 hover:bg-orange-100">🌿 Lần sau mình muốn…</button></div>
        <div className="mt-3 flex items-center gap-2 border-b border-stone-200 pb-2"><button type="button" aria-label="Chèn chữ đậm" onClick={() => insertNote("**", "**")} className="grid h-8 w-8 place-items-center rounded-lg text-sm font-bold text-stone-500 hover:bg-stone-100">B</button><button type="button" aria-label="Chèn chữ nghiêng" onClick={() => insertNote("*", "*")} className="grid h-8 w-8 place-items-center rounded-lg text-sm italic text-stone-500 hover:bg-stone-100">I</button><button type="button" aria-label="Chèn trích dẫn" onClick={() => insertNote("> ")} className="grid h-8 w-8 place-items-center rounded-lg text-stone-500 hover:bg-stone-100"><Quote className="h-4 w-4" /></button><span className="ml-auto text-[10px] text-stone-400">Có thể dùng Markdown</span></div>
        <label htmlFor="takeaway-notes" className="block text-xs font-semibold text-stone-700 mb-1">Cảm nghĩ tổng kết</label><textarea ref={notesRef} id="takeaway-notes" maxLength={5000} rows={6} value={takeawayNotes} onChange={event => setTakeawayNotes(event.target.value)} placeholder="Khoảnh khắc nào hôm nay làm bạn nhớ nhất?" className="mt-3 min-h-36 w-full resize-y rounded-xl border border-stone-200 bg-cream p-4 text-sm leading-6 text-stone-800 outline-none placeholder:text-stone-400 focus:border-stone-400 focus:ring-2 focus:ring-stone-200" /><p className="mt-1 text-right text-[10px] text-stone-400">{takeawayNotes.length}/5000</p>
      </section>

      <div className="flex justify-end"><button type="submit" disabled={saving || ordering} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-terracotta px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-[#ea6a30] disabled:opacity-50"><Check className="h-4 w-4" />{saving ? "Đang lưu…" : journeyId ? "Lưu thay đổi" : "Lưu cuộc hẹn"}</button></div>
      {aiPlacesOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs" role="dialog" aria-modal="true" aria-label="Gợi ý nhà hàng & địa điểm tự động">
          <div className="relative w-full max-w-xl rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-amber-100 text-amber-800">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="font-heading text-lg font-bold text-stone-900">Gợi ý địa điểm hẹn hò</h3>
                  <p className="text-xs text-stone-500">Tự động chọn lọc theo sở thích & loại trừ điều kiêng kỵ</p>
                </div>
              </div>
              <button type="button" onClick={() => setAiPlacesOpen(false)} className="rounded-full p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700">
                <X className="h-5 w-5" />
              </button>
            </div>

            {aiPlacesWarning && (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                ⚠️ {aiPlacesWarning}
              </div>
            )}

            <div className="mt-4 space-y-3 max-h-[60vh] overflow-y-auto">
              {aiPlacesLoading ? (
                <div className="py-12 text-center text-sm text-stone-500 animate-pulse">
                  Đang tìm kiếm địa điểm phù hợp nhất...
                </div>
              ) : aiPlacesList.length === 0 ? (
                <div className="py-8 text-center text-sm text-stone-500">
                  Không tìm thấy gợi ý phù hợp. Vui lòng thử lại sau.
                </div>
              ) : (
                aiPlacesList.map((place: any) => (
                  <div key={place.placeId} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50/50 p-4 transition hover:border-terracotta/40 hover:bg-orange-50/20">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-stone-900 text-sm">{place.title}</span>
                        <span className="rounded-full bg-stone-200 px-2 py-0.5 text-[10px] font-medium text-stone-700">{place.category}</span>
                      </div>
                      <p className="mt-1 text-xs text-stone-500 truncate">{place.address || `${place.district || ""}, ${place.city || ""}`}</p>
                      {place.matchReason && (
                        <p className="mt-1 text-[11px] text-emerald-800">✨ {place.matchReason}</p>
                      )}
                      {place.dishesToTry && (
                        <p className="mt-0.5 text-[11px] text-stone-600">🍽️ Món nên thử: {place.dishesToTry}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => selectAiPlace(place)}
                      className="shrink-0 rounded-full bg-terracotta px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[#ea6a30] transition"
                    >
                      Chọn quán này
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="mt-5 flex justify-end border-t border-stone-100 pt-3">
              <button
                type="button"
                onClick={() => setAiPlacesOpen(false)}
                className="rounded-full border border-stone-200 px-4 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-50"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}

function CalendarDaysIcon() { return <span aria-hidden="true" className="inline-grid h-4 w-4 place-items-center text-stone-400">▦</span>; }

function DraggableStopItem({ stop, index, values, reduceMotion, isOpen, relatives, gifts, progress, disabled, onToggle, onChange, onRemove, onUpload, onRemoveMedia, onReorder, onDragEnd, onToggleParticipant }: {
  stop: StopDraft; index: number; values: StopDraft[]; reduceMotion: boolean; isOpen: boolean; relatives: RelativeOption[]; gifts: GiftOption[];
  progress: number | null; disabled: boolean; onToggle: () => void; onChange: (patch: Partial<StopDraft>) => void; onRemove: () => void;
  onUpload: (file: File) => void; onRemoveMedia: (mediaId: string) => void; onReorder: (keys: string[], persist?: boolean) => void; onDragEnd: () => void; onToggleParticipant: (relativeId: string) => void;
}) {
  const controls = useDragControls();
  function move(delta: number) {
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= values.length) return;
    const keys = values.map(item => item.key); [keys[index], keys[nextIndex]] = [keys[nextIndex], keys[index]]; onReorder(keys, true);
  }
  return <Reorder.Item value={stop.key} as="div" role="listitem" drag="y" dragListener={false} dragControls={controls} onDragEnd={onDragEnd} layout transition={reduceMotion ? { duration: 0 } : { type: "spring", damping: 25, stiffness: 300 }} whileDrag={{ scale: 1.01, zIndex: 5 }} className="relative pl-10">
    <span className="absolute left-[7px] top-4 z-[1] grid h-[22px] w-[22px] place-items-center rounded-full border-[3px] border-cream bg-terracotta text-[9px] font-bold text-white shadow-[0_0_0_1px_rgba(194,94,62,.22)]">{index + 1}</span>
    <StopAccordion stop={stop} index={index} isOpen={isOpen} onToggle={onToggle} onChange={onChange} onRemove={onRemove} onUpload={onUpload} onRemoveMedia={onRemoveMedia} relatives={relatives} gifts={gifts} allStops={values} progress={progress} disabled={disabled} onMove={move} onDragStart={event => controls.start(event)} onToggleParticipant={onToggleParticipant} />
  </Reorder.Item>;
}

function StopAccordion({ stop, index, isOpen, onToggle, onChange, onRemove, onUpload, onRemoveMedia, relatives, gifts, allStops, progress, disabled, onMove, onDragStart, onToggleParticipant }: {
  stop: StopDraft; index: number; isOpen: boolean; onToggle: () => void; onChange: (patch: Partial<StopDraft>) => void; onRemove: () => void;
  onUpload: (file: File) => void; onRemoveMedia: (mediaId: string) => void; relatives: RelativeOption[]; gifts: GiftOption[]; allStops: StopDraft[];
  progress: number | null; disabled: boolean; onMove: (delta: number) => void; onDragStart: (event: React.PointerEvent<HTMLButtonElement>) => void; onToggleParticipant: (relativeId: string) => void;
}) {
  const [participantSearch, setParticipantSearch] = useState("");
  const [participantMenuOpen, setParticipantMenuOpen] = useState(false);
  const timeLabel = stop.timeSlot === "CUSTOM" ? stop.specificTime || "Chọn giờ" : timeSlotLabel[stop.timeSlot];
  const currentGiftIds = new Set(stop.giftDeliveryIds);
  const linkedGiftIdsElsewhere = new Set(allStops.filter(item => item.key !== stop.key).flatMap(item => item.giftDeliveryIds));
  const participantIds = new Set(stop.participants.map(item => item.relativeId));
  const selectedRelatives = relatives.filter(relative => participantIds.has(relative.relativeId));
  const normalizedQuery = participantSearch.trim().normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("vi");
  const filteredRelatives = relatives.filter(relative => {
    const searchable = [relative.fullName, relative.nickname, relative.relationshipGroup]
      .filter((value): value is string => Boolean(value))
      .join(" ").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("vi");
    return !normalizedQuery || searchable.includes(normalizedQuery);
  });
  const participantName = (relative: RelativeOption) => relative.nickname?.trim() || relative.fullName;
  const relevantGifts = gifts.filter(gift => participantIds.has(gift.relativeId) && (gift.status === "READY" || gift.status === "ORDERED" || currentGiftIds.has(gift.giftId)) && !linkedGiftIdsElsewhere.has(gift.giftId));
  const previewAt = (index: number) => stop.media[index]?.previewUrl ?? stop.media[index]?.thumbnailUrl;
  return <motion.section layout className={`overflow-hidden rounded-2xl border bg-white transition ${isOpen ? "border-terracotta/35 shadow-[0_8px_25px_rgba(28,25,23,.055)]" : "border-stone-200 hover:border-stone-300"}`}>
    <div className="flex min-h-[66px] items-center gap-2 px-2.5 sm:px-4">
      <button type="button" disabled={disabled} onPointerDown={onDragStart} aria-label={`Kéo để sắp xếp điểm dừng ${index + 1}`} title="Kéo để sắp xếp" className="grid h-9 w-8 shrink-0 touch-none cursor-grab place-items-center rounded-lg text-stone-300 hover:bg-stone-100 hover:text-stone-700 active:cursor-grabbing disabled:opacity-30"><GripVertical className="h-4 w-4" /></button>
      <div className="flex min-w-0 flex-1 items-center gap-2.5 py-2 text-left">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-stone-100 text-xs font-semibold text-stone-600">{index + 1}</span>
        <button type="button" onClick={onToggle} aria-expanded={isOpen} className="flex min-w-0 flex-1 items-center gap-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta">
          <span className="shrink-0 rounded-full bg-[#fdf2ee] px-2.5 py-1 text-[10px] font-medium text-[#c2410c]">{timeLabel}</span><span className={`truncate text-sm font-semibold ${stop.locationName ? "text-stone-900" : "text-stone-400"}`}>{stop.locationName || "Tên điểm dừng"}</span>
          <span className="hidden shrink-0 text-[10px] text-stone-400 sm:inline">{stop.participants.length ? `${stop.participants.length} người` : ""}{stop.giftDeliveryIds.length ? ` · ${stop.giftDeliveryIds.length} quà` : ""}</span>
        </button>
      </div>
      {stop.media[0] && <img src={previewAt(0)} alt="Ảnh xem trước" className="h-8 w-8 shrink-0 rounded-lg object-cover" />}
      <button type="button" disabled={disabled || allStops.length <= 1} onClick={onRemove} aria-label={`Xóa điểm dừng ${index + 1}`} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-stone-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"><Trash2 className="h-4 w-4" /></button>
      <button type="button" onClick={onToggle} aria-label={isOpen ? "Thu gọn điểm dừng" : "Mở rộng điểm dừng"} aria-expanded={isOpen} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-stone-400 hover:bg-stone-100"><ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`} /></button>
    </div>
    <div className="flex justify-end border-t border-stone-100 px-3 pb-2"><div className="flex gap-1"><button type="button" disabled={disabled || index === 0} onClick={() => onMove(-1)} className="min-h-7 rounded px-2 text-[10px] text-stone-400 hover:bg-stone-100 disabled:opacity-30">Lên</button><button type="button" disabled={disabled || index === allStops.length - 1} onClick={() => onMove(1)} className="min-h-7 rounded px-2 text-[10px] text-stone-400 hover:bg-stone-100 disabled:opacity-30">Xuống</button></div></div>
    <AnimatePresence initial={false}>
      {isOpen && <motion.div key="content" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: .22 }} className="overflow-hidden">
        <div className="grid gap-6 border-t border-stone-100 p-4 sm:grid-cols-2 sm:p-5">
          <div className="space-y-4">
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(110px,.8fr)] gap-3"><label className="block text-[11px] font-semibold text-stone-500">Thời điểm<select value={stop.timeSlot} onChange={event => onChange({ timeSlot: event.target.value as StopDraft["timeSlot"] })} className="mt-1.5 min-h-10 w-full rounded-xl border border-stone-200 bg-cream px-2.5 text-xs text-stone-800 outline-none focus:border-stone-400"><option value="MORNING">Buổi sáng</option><option value="NOON">Buổi trưa</option><option value="AFTERNOON">Buổi chiều</option><option value="EVENING">Buổi tối</option><option value="LATE_NIGHT">Đêm muộn</option><option value="CUSTOM">Giờ riêng</option></select></label>{stop.timeSlot === "CUSTOM" && <label className="block text-[11px] font-semibold text-stone-500">Giờ cụ thể<input type="time" required value={stop.specificTime} onChange={event => onChange({ specificTime: event.target.value })} className="mt-1.5 min-h-10 w-full rounded-xl border border-stone-200 bg-cream px-2.5 text-xs outline-none focus:border-stone-400" /></label>}</div>
            <label className="block text-[11px] font-semibold text-stone-500"><span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />Địa điểm</span><input required minLength={2} maxLength={150} value={stop.locationName} onChange={event => onChange({ locationName: event.target.value })} placeholder="Quán cà phê, công viên…" className="mt-1.5 min-h-10 w-full rounded-xl border border-stone-200 bg-cream px-3 text-sm font-medium text-stone-800 outline-none placeholder:font-normal placeholder:text-stone-400 focus:border-stone-400" /></label>
            <label className="block text-[11px] font-semibold text-stone-500">Địa chỉ hoặc ghi chú đường đi<input maxLength={500} value={stop.locationAddress} onChange={event => onChange({ locationAddress: event.target.value })} placeholder="Địa chỉ, khu vực hoặc liên kết Maps" className="mt-1.5 min-h-10 w-full rounded-xl border border-stone-200 bg-cream px-3 text-xs text-stone-800 outline-none placeholder:text-stone-400 focus:border-stone-400" /></label>
            <fieldset className="min-w-0" onBlur={event => {
              const nextFocus = event.relatedTarget;
              if (!(nextFocus instanceof Node) || !event.currentTarget.contains(nextFocus)) setParticipantMenuOpen(false);
            }}>
              <legend className="text-[11px] font-semibold text-stone-500">Người cùng tham gia</legend>
              {relatives.length ? <div className="relative mt-2">
                <div className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-xl border border-stone-200 bg-cream px-2.5 py-1.5 focus-within:border-stone-400">
                  {selectedRelatives.map(relative => <span key={relative.relativeId} className="inline-flex max-w-full items-center gap-1 rounded-full bg-[#fdf2ee] py-1 pl-2.5 pr-1 text-[11px] font-medium text-[#9a3412]">
                    <span className="max-w-40 truncate">{participantName(relative)}</span>
                    <button type="button" disabled={disabled} onClick={() => onToggleParticipant(relative.relativeId)} aria-label={`Bỏ chọn ${participantName(relative)}`} className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-[#9a3412] hover:bg-terracotta/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-terracotta disabled:opacity-50"><X className="h-3.5 w-3.5" /></button>
                  </span>)}
                  <input
                    type="search"
                    role="combobox"
                    aria-label="Tìm người cùng tham gia"
                    aria-autocomplete="list"
                    aria-expanded={participantMenuOpen}
                    aria-controls={`participants-${stop.key}`}
                    aria-activedescendant={participantMenuOpen && filteredRelatives[0] ? `participant-option-${stop.key}-${filteredRelatives[0].relativeId}` : undefined}
                    autoComplete="off"
                    disabled={disabled}
                    value={participantSearch}
                    onFocus={() => setParticipantMenuOpen(true)}
                    onChange={event => { setParticipantSearch(event.target.value); setParticipantMenuOpen(true); }}
                    onKeyDown={event => {
                      if (event.key === "Escape") { setParticipantMenuOpen(false); return; }
                      if (event.key === "ArrowDown") { event.preventDefault(); setParticipantMenuOpen(true); }
                      if (event.key === "Enter" && participantMenuOpen && filteredRelatives[0]) {
                        event.preventDefault(); onToggleParticipant(filteredRelatives[0].relativeId);
                      }
                    }}
                    placeholder={selectedRelatives.length ? "Thêm người…" : "Tìm theo tên hoặc mối quan hệ…"}
                    className="min-h-9 min-w-[130px] flex-1 bg-transparent px-1 text-xs text-stone-800 outline-none placeholder:text-stone-500"
                  />
                </div>
                {participantMenuOpen && <>
                  <div id={`participants-${stop.key}`} role="listbox" aria-label="Kết quả người tham gia" aria-multiselectable="true" className="mt-1 max-h-52 overflow-y-auto rounded-xl border border-stone-200 bg-white p-1 shadow-[0_10px_24px_rgba(28,25,23,.12)]">
                  {filteredRelatives.length ? filteredRelatives.map(relative => {
                    const selected = participantIds.has(relative.relativeId);
                    const label = participantName(relative);
                    return <button key={relative.relativeId} id={`participant-option-${stop.key}-${relative.relativeId}`} type="button" role="option" aria-selected={selected} disabled={disabled} onMouseDown={event => event.preventDefault()} onClick={() => onToggleParticipant(relative.relativeId)} className={`flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-xs transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-terracotta ${selected ? "bg-[#fdf2ee] text-[#9a3412]" : "text-stone-700 hover:bg-stone-50"}`}>
                      <span aria-hidden="true" className={`grid h-4 w-4 shrink-0 place-items-center rounded border ${selected ? "border-terracotta bg-terracotta text-white" : "border-stone-300 bg-white"}`}>{selected ? <Check className="h-3 w-3" /> : null}</span>
                      <span className="min-w-0 flex-1 truncate">{label}{relative.relationshipGroup ? ` - ${relative.relationshipGroup}` : ""}</span>
                    </button>;
                  }) : null}
                  </div>
                  {!filteredRelatives.length && <p className="mt-1 rounded-xl bg-white px-3 py-3 text-xs text-stone-500" role="status">Không tìm thấy người phù hợp.</p>}
                </>}
              </div> : <p className="mt-2 rounded-xl bg-stone-50 px-3 py-2 text-xs text-stone-500">Chưa có người thân để chọn. <Link href="/relationships" className="font-semibold text-[#c2410c] underline">Thêm mối quan hệ</Link></p>}
            </fieldset>
            <div className="rounded-xl border border-stone-200 bg-cream p-3.5"><div className="flex items-center gap-1.5 text-[11px] font-semibold text-stone-500"><CircleDollarSign className="h-3.5 w-3.5" />Chi phí & người trả</div><div className="mt-2 grid grid-cols-[minmax(0,1fr)_90px] gap-2"><label className="sr-only">Số tiền</label><input type="number" min="0" max="999999999" step="1" value={stop.expenseAmount} onChange={event => onChange({ expenseAmount: event.target.value })} className="min-h-10 min-w-0 rounded-lg border border-stone-200 bg-white px-3 text-sm outline-none focus:border-stone-400" /><label className="sr-only">Đơn vị tiền</label><select value={stop.expenseCurrency} onChange={event => onChange({ expenseCurrency: event.target.value })} className="min-h-10 rounded-lg border border-stone-200 bg-white px-2 text-xs outline-none focus:border-stone-400"><option>VND</option><option>USD</option><option>EUR</option><option>JPY</option><option>SGD</option><option>THB</option></select></div><div className="mt-2 grid grid-cols-2 gap-1.5">{(["USER", "PARTICIPANT", "SPLIT", "OTHER"] as const).map(type => <button key={type} type="button" onClick={() => onChange({ payerType: type, payerRelativeId: type === "PARTICIPANT" ? stop.payerRelativeId : "" })} className={`min-h-8 rounded-lg border px-2 text-[10px] font-medium transition ${stop.payerType === type ? "border-stone-700 bg-stone-800 text-white" : "border-stone-200 bg-white text-stone-600 hover:border-stone-300"}`}>{type === "USER" ? "Tôi trả" : type === "PARTICIPANT" ? "Người tham gia trả" : type === "SPLIT" ? "Chia đôi" : "Khác"}</button>)}</div>{stop.payerType === "PARTICIPANT" && <select value={stop.payerRelativeId} onChange={event => onChange({ payerRelativeId: event.target.value })} className="mt-2 min-h-9 w-full rounded-lg border border-stone-200 bg-white px-2 text-xs outline-none"><option value="">Chọn người trả</option>{stop.participants.map(person => { const relative = relatives.find(item => item.relativeId === person.relativeId); return <option key={person.relativeId} value={person.relativeId}>{relative?.nickname || relative?.fullName || "Người tham gia"}</option>; })}</select>}{stop.payerType === "OTHER" && <input maxLength={80} value={stop.payerLabel} onChange={event => onChange({ payerLabel: event.target.value })} placeholder="Ai đã trả?" className="mt-2 min-h-9 w-full rounded-lg border border-stone-200 bg-white px-2 text-xs outline-none" />}<input maxLength={255} value={stop.expenseNote} onChange={event => onChange({ expenseNote: event.target.value })} placeholder="Ghi chú chi phí" className="mt-2 min-h-9 w-full rounded-lg border border-stone-200 bg-white px-2 text-xs outline-none" /></div>
          </div>

          <div className="space-y-5">
            <fieldset><legend className="text-[11px] font-semibold text-stone-500">Ảnh kỷ niệm <span className="font-normal">({stop.media.length}/5)</span></legend><div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-3">{stop.media.map((media, mediaIndex) => <div key={media.mediaId} className="group relative aspect-square overflow-hidden rounded-xl border border-stone-200 bg-stone-100"><img src={previewAt(mediaIndex)} alt={`Ảnh ${mediaIndex + 1} · ${stop.locationName || "điểm dừng"}`} className="h-full w-full object-cover" /><button type="button" onClick={() => onRemoveMedia(media.mediaId)} aria-label={`Gỡ ảnh ${mediaIndex + 1}`} className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-full bg-black/65 text-white opacity-100 transition hover:bg-rose-600 sm:opacity-0 sm:group-hover:opacity-100"><X className="h-3.5 w-3.5" /></button><span className="absolute bottom-1.5 left-1.5 max-w-[calc(100%-12px)] truncate rounded bg-black/60 px-1.5 py-1 text-[9px] text-white">Ảnh {mediaIndex + 1}</span></div>)}{stop.media.length < 5 && <label onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); const file = event.dataTransfer.files[0]; if (file && progress === null) onUpload(file); }} className={`flex aspect-square ${progress !== null ? "pointer-events-none cursor-wait opacity-60" : "cursor-pointer"} flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-stone-300 bg-stone-50/70 text-center text-[10px] font-medium text-stone-500 transition hover:border-terracotta hover:bg-[#fdf2ee] hover:text-[#c2410c]`}><ImagePlus className="h-5 w-5" /><span>{progress !== null ? "Đang tải…" : "Thêm ảnh"}</span><input type="file" disabled={progress !== null} accept="image/jpeg,image/png,image/webp,image/heic" aria-label="Chọn ảnh cho điểm dừng" className="sr-only" onChange={event => { const file = event.target.files?.[0]; if (file) onUpload(file); event.currentTarget.value = ""; }} /></label>}</div>{progress !== null && <div className="mt-2" role="status"><div className="h-1.5 overflow-hidden rounded-full bg-stone-100"><div className="h-full rounded-full bg-terracotta transition-all" style={{ width: `${progress}%` }} /></div><p className="mt-1 text-[10px] text-stone-400">Đang tải ảnh {progress}%</p></div>}<p className="mt-2 text-[10px] leading-4 text-stone-400">JPG, PNG, WEBP hoặc HEIC · tối đa 10 MiB/ảnh. Ảnh mới được gắn khi lưu hành trình.</p></fieldset>
            <fieldset><legend className="text-[11px] font-semibold text-stone-500">Quà tặng tại chặng này</legend>{relevantGifts.length ? <div className="mt-2 space-y-1.5">{relevantGifts.map(gift => { const checked = currentGiftIds.has(gift.giftId); return <label key={gift.giftId} className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-2.5 text-xs transition ${checked ? "border-amber-300 bg-amber-50" : "border-stone-200 hover:bg-stone-50"}`}><input type="checkbox" checked={checked} onChange={() => onChange({ giftDeliveryIds: checked ? stop.giftDeliveryIds.filter(id => id !== gift.giftId) : [...stop.giftDeliveryIds, gift.giftId] })} className="accent-amber-600" /><span className="min-w-0 flex-1 truncate font-medium text-stone-700">{gift.giftNameSnapshot}</span><span className="shrink-0 text-[10px] text-stone-400">{gift.relativeName}</span></label>; })}</div> : <p className="mt-2 rounded-xl bg-stone-50 px-3 py-2 text-xs leading-5 text-stone-500">Thêm người tham gia để chọn món quà đã chuẩn bị cho họ. <Link href="/gifts" className="font-semibold text-[#c2410c] underline">Mở kho quà</Link></p>}</fieldset>
            <label className="block text-[11px] font-semibold text-stone-500">Ghi chú riêng cho điểm dừng<textarea maxLength={2000} rows={3} value={stop.stopNotes} onChange={event => onChange({ stopNotes: event.target.value })} placeholder="Một điều bạn muốn nhớ về nơi này…" className="mt-1.5 w-full resize-y rounded-xl border border-stone-200 bg-cream p-3 text-xs leading-5 text-stone-800 outline-none placeholder:text-stone-400 focus:border-stone-400" /></label>
          </div>
        </div>
      </motion.div>}
    </AnimatePresence>
  </motion.section>;
}
