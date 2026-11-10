"use client";

import Link from "next/link";
import { PlaceAttachDialog, type ActivityTarget } from "../../../components/places/place-attach-dialog.tsx";
import { EventPlaceSummary } from "../../../components/places/activity-place-field.tsx";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { Calendar, CalendarDays, Pencil, Plus, Tag, Trash2, X, Gift, CheckCircle2, Circle, Search, Sparkles } from "lucide-react";
import { GiftEscalationBanner } from "../../../components/reminders/gift-escalation-banner.tsx";
import { GreetingStudioModal } from "../../../components/greetings/greeting-studio-modal.tsx";
import { GiftFollowupCards } from "../../../components/gifts/followup-cards.tsx";
import type { EventModel } from "../../../features/events/types.ts";
import type { UserGift } from "../../../features/gifts/types.ts";
import { nextOccurrence } from "../../../features/calendar/occurrence.ts";
import { PageHeader } from "../../../components/common/page-header.tsx";
import type { EventTypeModel } from "../../../features/events/event-type-utils.ts";
import type { Relative } from "../../../features/relationships/types.ts";
import type { RecurrenceType } from "../../../features/calendar/types.ts";
import { searchRelatives } from "../../../features/events/relative-search.ts";

type ReminderCounts = Record<string, { pending: number; skipped: number; sent: number }>;
const normalise = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("vi-VN");
const errorText = (value: unknown, fallback: string) => value instanceof Error ? value.message : fallback;

function occursInMonth(date: EventModel["date"], now: Date): boolean {
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  if (date.recurrenceType === "ONE_TIME") {
    const [ey, em] = date.solarDate.split("-").map(Number);
    return ey === year && em === month;
  }
  // Annual recurrences: ask for the first occurrence after the last day of the
  // previous month, then keep it only when it still lands in the current month.
  const after = new Date(year, month - 1, 0);
  const next = nextOccurrence(date, after);
  if (!next) return false;
  const [ny, nm] = next.date.split("-").map(Number);
  return ny === year && nm === month;
}

export default function EventsPage() {
  const searchParams = useSearchParams();
  const [placeRefresh, setPlaceRefresh] = useState(0);
  const [placeTarget, setPlaceTarget] = useState<ActivityTarget | null>(null);
  const router = useRouter();
  const pathname = usePathname();
  const participantId = searchParams.get("participantId")?.toLowerCase() || "";
  const reduceMotion = useReducedMotion();
  const [events, setEvents] = useState<EventModel[]>([]);
  const [eventTypes, setEventTypes] = useState<EventTypeModel[]>([]);
  const [typesLoading, setTypesLoading] = useState(true);
  const [typesLoadError, setTypesLoadError] = useState("");
  const [toast, setToast] = useState("");
  const [remindersEnabled, setRemindersEnabled] = useState(false);
  const [reminderCounts, setReminderCounts] = useState<ReminderCounts>({});
  const [selectingGiftEvent, setSelectingGiftEvent] = useState<EventModel | null>(null);
  const [allGifts, setAllGifts] = useState<UserGift[]>([]);
  const [giftsLoading, setGiftsLoading] = useState(false);
  const [giftSearchQuery, setGiftSearchQuery] = useState("");
  const [selectedDeliveryId, setSelectedDeliveryId] = useState<string | null>(null);
  const [linkingGift, setLinkingGift] = useState(false);
  const [giftModalError, setGiftModalError] = useState("");
  const [completingEvent, setCompletingEvent] = useState<string | null>(null);

  // EXP-01 Phân hệ 1: Trợ lý Lời chúc Cá nhân hóa
  const [greetingModalOpen, setGreetingModalOpen] = useState(false);
  const [greetingModalData, setGreetingModalData] = useState<{
    eventId?: string;
    relativeId?: string;
    relativeName?: string;
    occasion?: string;
  }>({});
  const [unlinkingGift, setUnlinkingGift] = useState<string | null>(null);
  const [completedEvents, setCompletedEvents] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [timeFilter, setTimeFilter] = useState("MONTH");
  const [descending, setDescending] = useState(false);
  const [showTypes, setShowTypes] = useState(false);
  const [typeName, setTypeName] = useState("");
  const [typeError, setTypeError] = useState("");
  const [typeSaving, setTypeSaving] = useState(false);
  const [editingType, setEditingType] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [deleteType, setDeleteType] = useState<EventTypeModel | null>(null);
  const [openingCreate, setOpeningCreate] = useState(false);
  const createButtonRef = useRef<HTMLButtonElement>(null);
  const restoreCreateFocus = useRef(false);
  const [editingEvent, setEditingEvent] = useState<EventModel | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editTypeId, setEditTypeId] = useState("");
  const [editRecurrence, setEditRecurrence] = useState<RecurrenceType>("SOLAR_ANNUAL");
  const [editSolarDate, setEditSolarDate] = useState("");
  const [editSolarMonth, setEditSolarMonth] = useState(1);
  const [editSolarDay, setEditSolarDay] = useState(1);
  const [editLunarMonth, setEditLunarMonth] = useState(1);
  const [editLunarDay, setEditLunarDay] = useState(1);
  const [editLunarLeap, setEditLunarLeap] = useState(false);
  const [editLocation, setEditLocation] = useState("");
  const [editRelatives, setEditRelatives] = useState<Relative[]>([]);
  const [editSelectedRelativeIds, setEditSelectedRelativeIds] = useState<string[]>([]);
  const [editRelativeQuery, setEditRelativeQuery] = useState("");
  const [editRelativeOpen, setEditRelativeOpen] = useState(false);
  const [editRelativeActive, setEditRelativeActive] = useState(0);
  const editRelativeInputRef = useRef<HTMLInputElement>(null);
  const editMatchingRelatives = searchRelatives(editRelatives, editRelativeQuery).filter(person => !editSelectedRelativeIds.includes(person.relativeId));
  const [editSelectedSpecialIds, setEditSelectedSpecialIds] = useState<string[]>([]);
  const [editSpecialQuery, setEditSpecialQuery] = useState("");
  const [editSpecialOpen, setEditSpecialOpen] = useState(false);
  const [editSpecialActive, setEditSpecialActive] = useState(0);
  const editSpecialInputRef = useRef<HTMLInputElement>(null);
  const editMatchingSpecial = searchRelatives(editRelatives, editSpecialQuery).filter(person => !editSelectedSpecialIds.includes(person.relativeId));
  const [editSaving, setEditSaving] = useState(false);
  const [deleteEventTarget, setDeleteEventTarget] = useState<EventModel | null>(null);
  const [deletingEvent, setDeletingEvent] = useState(false);

  useEffect(() => { if (searchParams.get("manageTypes") === "1") setShowTypes(true); }, [searchParams]);

  useEffect(() => {
    if (pathname === "/events" && !openingCreate && restoreCreateFocus.current) {
      restoreCreateFocus.current = false;
      createButtonRef.current?.focus();
    }
  }, [pathname, openingCreate]);

  async function loadEventTypes() {
    try {
      const response = await fetch("/api/event-types", { cache: "no-store" });
      if (!response.ok) throw new Error("Không thể tải loại dịp.");
      const data = await response.json();
      if (!Array.isArray(data.items)) throw new Error("Dữ liệu loại dịp không hợp lệ.");
      setEventTypes(data.items);
      setTypesLoadError("");
    } catch (cause) {
      const message = errorText(cause, "Không thể tải loại dịp.");
      setTypesLoadError(message); setError(message);
    }
    finally { setTypesLoading(false); }
  }

  useEffect(() => {
    const onCreated = () => {
      if (pathname !== "/events") return;
      let title = "";
      try {
        title = sessionStorage.getItem("memoha:event-created") || "";
        sessionStorage.removeItem("memoha:event-created");
      } catch { return; }
      if (!title) return;
      setToast(`Đã tạo sự kiện '${title}' thành công.`);
      setTimeFilter("ALL");
      setTypeFilter("ALL");
      setSearch("");
      void reloadEvents();
      window.setTimeout(() => setToast(""), 3000);
    };
    onCreated();
  }, [pathname]);

  useEffect(() => {
    async function load() {
      try {
        const [eventResponse, reminderResponse] = await Promise.all([
          fetch("/api/events", { cache: "no-store" }), fetch("/api/settings/reminders", { cache: "no-store" }), loadEventTypes(),
        ]);
        if (!eventResponse.ok) throw new Error("Không thể tải danh sách sự kiện.");
        const data = await eventResponse.json();
        setEvents(data.events || []);
        if (reminderResponse.ok) {
          const reminderData = await reminderResponse.json();
          setRemindersEnabled(Boolean(reminderData.serviceRemindersEnabled));
        }
      } catch (cause) { setError(errorText(cause, "Không thể tải danh sách sự kiện.")); }
      finally { setLoading(false); }
    }
    void load();
  }, []);

  useEffect(() => {
    if (!events.length) return;
    let cancelled = false;
    Promise.all(events.map(async event => {
      const response = await fetch(`/api/reminders?eventId=${encodeURIComponent(event.eventId)}`, { cache: "no-store" });
      const data = response.ok ? await response.json() : { items: [] };
      return [event.eventId, {
        pending: data.items.filter((item: { status: string }) => item.status === "PENDING").length,
        skipped: data.items.filter((item: { status: string }) => item.status === "SKIPPED").length,
        sent: data.items.filter((item: { status: string }) => item.status === "SENT").length,
      }] as const;
    })).then(rows => { if (!cancelled) setReminderCounts(Object.fromEntries(rows)); }).catch(() => {});
    return () => { cancelled = true; };
  }, [events, remindersEnabled]);

  const filteredEvents = useMemo(() => {
    const now = new Date();
    const filtered = events.filter(event => {
      const searchValue = `${event.title} ${event.participants.map(participant => `${participant.fullName} ${participant.nickname || ""}`).join(" ")}`;
      const matchesSearch = !search || normalise(searchValue).includes(normalise(search));
      const matchesParticipant = !participantId || event.participants.some(person => person.relativeId.toLowerCase() === participantId);
      const matchesType = typeFilter === "ALL" || (event.eventTypeId ? event.eventTypeId.toLowerCase() === typeFilter.toLowerCase() : event.eventType === typeFilter);
      const next = nextOccurrence(event.date, now);
      const nextDate = next ? new Date(`${next.date}T00:00:00`) : null;
      const matchesTime = timeFilter === "ALL" || (timeFilter === "30"
        ? Boolean(nextDate && nextDate >= new Date(now.getFullYear(), now.getMonth(), now.getDate()) && nextDate <= new Date(now.getFullYear(), now.getMonth(), now.getDate() + 30))
        : occursInMonth(event.date, now));
      return matchesSearch && matchesParticipant && matchesType && matchesTime;
    });
    return filtered.toSorted((a, b) => {
      const first = nextOccurrence(a.date, now)?.date || "9999-12-31";
      const second = nextOccurrence(b.date, now)?.date || "9999-12-31";
      return first.localeCompare(second) * (descending ? -1 : 1)
        || a.eventId.localeCompare(b.eventId);
    });
  }, [events, participantId, search, timeFilter, typeFilter, descending]);

  async function completeEvent(event: EventModel) {
    const occurrence = nextOccurrence(event.date, new Date());
    if (!occurrence) return;
    setCompletingEvent(event.eventId); setError("");
    try {
      const response = await fetch(`/api/events/${event.eventId}/complete`, {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ occurrenceDate: occurrence.date }),
      });
      if (!response.ok) throw new Error("Chưa lưu được sự kiện. Bạn thử lại nhé.");
      setCompletedEvents(current => current.includes(event.eventId) ? current : [...current, event.eventId]);
    } catch (cause) { setError(errorText(cause, "Chưa lưu được sự kiện. Bạn thử lại nhé.")); }
    finally { setCompletingEvent(null); }
  }

  async function openSelectGiftModal(event: EventModel) {
    setSelectingGiftEvent(event);
    setGiftSearchQuery("");
    setSelectedDeliveryId(null);
    setGiftModalError("");
    setGiftsLoading(true);
    try {
      const response = await fetch("/api/gifts");
      const data = await response.json().catch(() => ({}));
      if (response.ok && Array.isArray(data.items)) {
        setAllGifts(data.items);
      } else {
        setAllGifts([]);
        setGiftModalError(data.message || "Không thể tải danh sách quà.");
      }
    } catch (cause) {
      setGiftModalError(errorText(cause, "Không thể tải danh sách quà. Vui lòng thử lại."));
    } finally {
      setGiftsLoading(false);
    }
  }

  async function handleConfirmSelectGift() {
    if (!selectingGiftEvent || !selectedDeliveryId) return;
    setLinkingGift(true);
    setGiftModalError("");
    try {
      const response = await fetch(`/api/gift-deliveries/${selectedDeliveryId}/events/${selectingGiftEvent.eventId}`, {
        method: "PUT",
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "Không thể gắn quà vào sự kiện.");
      }

      // Sync event data back from server
      const evRes = await fetch(`/api/events/${selectingGiftEvent.eventId}`);
      if (evRes.ok) {
        const evData = await evRes.json().catch(() => ({}));
        if (evData?.event) {
          setEvents(current => current.map(item => item.eventId === evData.event.eventId ? evData.event : item));
        }
      } else {
        const chosen = allGifts.find(g => g.giftId === selectedDeliveryId);
        if (chosen) {
          setEvents(current => current.map(item => item.eventId === selectingGiftEvent.eventId ? {
            ...item,
            gifts: [...(item.gifts || []), {
              giftId: chosen.giftId,
              relativeId: chosen.relativeId,
              relativeName: chosen.relativeName,
              giftNameSnapshot: chosen.giftNameSnapshot,
              targetOccasion: chosen.targetOccasion,
              status: chosen.status,
              givenAt: chosen.givenAt,
              eventId: selectingGiftEvent.eventId,
            }]
          } : item));
        }
      }

      setToast("Đã gắn quà vào sự kiện thành công!");
      setSelectingGiftEvent(null);
    } catch (cause) {
      setGiftModalError(errorText(cause, "Không thể gắn quà vào sự kiện. Vui lòng thử lại."));
    } finally {
      setLinkingGift(false);
    }
  }

  async function unlinkGift(event: EventModel, giftId: string) {
    setError(""); setUnlinkingGift(giftId);
    try {
      const response = await fetch(`/api/gift-deliveries/${giftId}/events/${event.eventId}`, { method: "DELETE" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || "Không thể gỡ liên kết quà. Vui lòng thử lại.");
      setEvents(current => current.map(item => item.eventId === event.eventId
        ? { ...item, gifts: item.gifts?.filter(gift => gift.giftId !== giftId) } : item));
    } catch (cause) { setError(errorText(cause, "Không thể gỡ liên kết quà. Vui lòng thử lại.")); }
    finally { setUnlinkingGift(null); }
  }

  async function createType(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setTypeSaving(true); setTypeError("");
    try {
      const response = await fetch("/api/event-types", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: typeName }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "Không thể thêm loại dịp.");
      setTypeName(""); await loadEventTypes();
    } catch (cause) { setTypeError(errorText(cause, "Không thể thêm loại dịp.")); }
    finally { setTypeSaving(false); }
  }

  async function saveType(type: EventTypeModel) {
    setTypeSaving(true); setTypeError("");
    try {
      const response = await fetch(`/api/event-types/${type.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: editingName }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "Không thể đổi tên loại dịp.");
      setEditingType(null); setEditingName(""); await Promise.all([loadEventTypes(), reloadEvents()]);
    } catch (cause) { setTypeError(errorText(cause, "Không thể đổi tên loại dịp.")); }
    finally { setTypeSaving(false); }
  }

  async function reloadEvents() {
    const response = await fetch("/api/events", { cache: "no-store" });
    if (response.ok) setEvents((await response.json()).events || []);
  }

  async function removeType() {
    if (!deleteType || deleteType.usedEventsCount > 0) return;
    setTypeSaving(true); setTypeError("");
    try {
      const response = await fetch(`/api/event-types/${deleteType.id}`, { method: "DELETE" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 409 && data.code === "EVENT_TYPE_IN_USE") {
          setDeleteType(current => current ? { ...current, usedEventsCount: Number(data.usedEventsCount) || 1 } : current);
        }
        throw new Error(data.message || "Không thể xóa loại dịp.");
      }
      setDeleteType(null); if (typeFilter === deleteType.id) setTypeFilter("ALL"); await loadEventTypes();
    } catch (cause) { setTypeError(errorText(cause, "Không thể xóa loại dịp.")); }
    finally { setTypeSaving(false); }
  }

  const eventLabel = (event: EventModel) => eventTypes.find(type => type.id.toLowerCase() === event.eventTypeId?.toLowerCase() || type.seedCode === event.eventType)?.name || event.eventType;
  const hasActiveFilter = Boolean(search || participantId || typeFilter !== "ALL" || timeFilter !== "ALL");
  const monthEmpty = timeFilter === "MONTH" && !search && !participantId && typeFilter === "ALL";
  async function openCreateDrawer() {
    if (openingCreate) return;
    restoreCreateFocus.current = true;
    setOpeningCreate(true);
    await new Promise(resolve => window.setTimeout(resolve, 180));
    router.push("/events/new", { scroll: false });
    window.setTimeout(() => setOpeningCreate(false), 350);
  }

  async function openEdit(event: EventModel) {
    setError("");
    setEditTitle(event.title);
    setEditTypeId(event.eventTypeId || eventTypes.find(type => type.seedCode === event.eventType)?.id || "");
    setEditRecurrence(event.date.recurrenceType);
    setEditLocation(event.location || "");
    setEditSelectedRelativeIds(event.participants.map(person => person.relativeId));
    setEditSelectedSpecialIds((event.specialPersons || []).map(person => person.relativeId));
    setEditRelativeQuery(""); setEditRelativeOpen(false); setEditRelativeActive(0);
    setEditRelatives([]);
    setEditSolarDate(""); setEditSolarMonth(1); setEditSolarDay(1);
    setEditLunarMonth(1); setEditLunarDay(1); setEditLunarLeap(false);
    if (event.date.recurrenceType === "ONE_TIME") setEditSolarDate(event.date.solarDate);
    else if (event.date.recurrenceType === "SOLAR_ANNUAL") { setEditSolarMonth(event.date.solarMonth); setEditSolarDay(event.date.solarDay); }
    else if (event.date.recurrenceType === "LUNAR_ANNUAL") { setEditLunarMonth(event.date.lunarMonth); setEditLunarDay(event.date.lunarDay); setEditLunarLeap(event.date.lunarIsLeapMonth); }
    setEditingEvent(event);
    try {
      const response = await fetch("/api/relatives", { cache: "no-store" });
      if (response.ok) setEditRelatives((await response.json()).items || []);
    } catch { /* Relatives are optional for editing. */ }
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingEvent) return;
    if (!editingEvent.version) { setError("Chưa đọc được phiên bản sự kiện. Đóng biểu mẫu và tải lại để kiểm tra trước khi lưu."); return; }
    setError(""); setEditSaving(true);
    try {
      const date: Record<string, unknown> = { recurrenceType: editRecurrence };
      if (editRecurrence === "ONE_TIME") date.solarDate = editSolarDate;
      else if (editRecurrence === "SOLAR_ANNUAL") { date.solarMonth = Number(editSolarMonth); date.solarDay = Number(editSolarDay); }
      else { date.lunarMonth = Number(editLunarMonth); date.lunarDay = Number(editLunarDay); date.lunarIsLeapMonth = Boolean(editLunarLeap); }
      const response = await fetch(`/api/events/${editingEvent.eventId}`, {
        method: "PATCH", headers: { "content-type": "application/json", ...(editingEvent.version ? { "If-Match": `"${editingEvent.version}"` } : {}) },
        body: JSON.stringify({ title: editTitle.trim(), eventTypeId: editTypeId || undefined, location: editLocation.trim() || null, participantRelativeIds: editSelectedRelativeIds, specialPersonRelativeIds: editSelectedSpecialIds, date }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "Không thể cập nhật sự kiện.");
      setEditingEvent(null);
      await Promise.all([reloadEvents(), loadEventTypes()]);
      setToast("Đã cập nhật sự kiện.");
      window.setTimeout(() => setToast(""), 3000);
    } catch (cause) { setError(errorText(cause, "Không thể cập nhật sự kiện.")); }
    finally { setEditSaving(false); }
  }

  async function confirmDeleteEvent() {
    if (!deleteEventTarget) return;
    setError(""); setDeletingEvent(true);
    try {
      const response = await fetch(`/api/events/${deleteEventTarget.eventId}`, { method: "DELETE" });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || "Không thể xóa sự kiện.");
      }
      setDeleteEventTarget(null);
      await reloadEvents();
      setToast("Đã xóa sự kiện.");
      window.setTimeout(() => setToast(""), 3000);
    } catch (cause) { setError(errorText(cause, "Không thể xóa sự kiện.")); }
    finally { setDeletingEvent(false); }
  }

  return (
    <section className="occasion-page events-page" aria-label="Sự kiện và Dịp quan trọng">
      <PageHeader
        icon={<Calendar className="w-5 h-5" />}
        title="Sự kiện / Dịp lễ"
        description="Những ngày sinh, kỷ niệm và cuộc hẹn không thể bỏ lỡ."
        actions={
          <>
            <button
              type="button"
              data-tour="evt-types-btn"
              onClick={() => { setShowTypes(true); setTypeError(""); }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium text-stone-700 bg-white border border-stone-200/80 hover:bg-stone-50 transition shadow-2xs"
            >
              <Tag aria-hidden="true" size={14} strokeWidth={1.5} />
              <span>Loại dịp lễ</span>
            </button>
            <button
              ref={createButtonRef}
              type="button"
              data-tour="evt-add-btn"
              onClick={() => void openCreateDrawer()}
              disabled={openingCreate}
              aria-busy={openingCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white bg-terracotta hover:bg-[#ea6a30] transition shadow-2xs"
            >
              {openingCreate ? (
                <>
                  <span className="events-spinner" aria-hidden="true" />
                  <span>Đang mở…</span>
                </>
              ) : (
                <>
                  <Plus aria-hidden="true" size={16} />
                  <span>Thêm sự kiện</span>
                </>
              )}
            </button>
          </>
        }
      />

      <section className="bg-white p-3.5 rounded-2xl border border-stone-200/80 shadow-2xs space-y-2.5 mb-6" aria-label="Tìm và lọc sự kiện">
        <label className="sr-only" htmlFor="event-search">Tìm sự kiện, người thương</label>
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            id="event-search"
            placeholder="Tìm sự kiện, người thương..."
            value={search}
            onChange={event => setSearch(event.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs md:text-sm rounded-xl border border-stone-200/80 bg-white focus:outline-none focus:ring-2 focus:ring-terracotta/20 focus:border-terracotta"
          />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="sr-only" htmlFor="event-type-filter">Lọc loại dịp lễ</label>
            <select
              id="event-type-filter"
              value={typeFilter}
              onChange={event => setTypeFilter(event.target.value)}
              className="w-full py-2 px-3 text-xs md:text-sm rounded-xl border border-stone-200/80 bg-white focus:outline-none focus:ring-2 focus:ring-terracotta/40 text-stone-700"
            >
              <option value="ALL">Tất cả loại dịp lễ</option>
              {eventTypes.map(type => <option key={type.id} value={type.id}>{type.name}</option>)}
            </select>
          </div>
          <div>
            <label className="sr-only" htmlFor="event-time-filter">Lọc thời gian</label>
            <select
              id="event-time-filter"
              value={timeFilter}
              onChange={event => setTimeFilter(event.target.value)}
              className="w-full py-2 px-3 text-xs md:text-sm rounded-xl border border-stone-200/80 bg-white focus:outline-none focus:ring-2 focus:ring-terracotta/40 text-stone-700"
            >
              <option value="ALL">Tất cả thời gian</option>
              <option value="30">Sắp tới (30 ngày)</option>
              <option value="MONTH">Trong tháng này</option>
            </select>
          </div>
        </div>
      </section>

      <div className="events-list-heading">
        <strong>{timeFilter === "MONTH" ? "Sự kiện trong tháng" : "Tất cả sự kiện"} <span>{filteredEvents.length}</span></strong>
        <button type="button" aria-label={`Sắp xếp ngày diễn ra, ${descending ? "xa nhất trước" : "gần nhất trước"}`} onClick={() => setDescending(value => !value)}>Ngày diễn ra {descending ? "↑" : "↓"}</button>
      </div>
      {error && <p role="alert" className="settings-feedback alert">{error}</p>}
      <GiftFollowupCards onChange={async () => { const response = await fetch("/api/events", { cache: "no-store" }); if (response.ok) setEvents((await response.json()).events || []); }} />
      {toast && <p role="status" className="events-toast memoha-sensitive">{toast}</p>}
      {loading ? <p role="status" className="events-loading"><span className="events-spinner" aria-hidden="true" /> Đang tải sự kiện…</p> : filteredEvents.length === 0 ? (
        <section className="events-empty" aria-labelledby="events-empty-title">
          <CalendarDays aria-hidden="true" className="events-empty-icon" />
          <h2 id="events-empty-title">{monthEmpty ? "Không có sự kiện nào trong tháng này" : events.length && hasActiveFilter ? "Không tìm thấy sự kiện nào phù hợp với bộ lọc." : "Chưa có sự kiện nào"}</h2>
          <p>{monthEmpty ? "Bạn có thể chuyển bộ lọc sang 'Tất cả thời gian' hoặc thêm sự kiện mới để không bỏ lỡ ngày đặc biệt." : events.length && hasActiveFilter ? "Thử đổi từ khóa hoặc bộ lọc để xem thêm sự kiện." : "Tạo sự kiện ngày sinh, ngày kỷ niệm âm hoặc dương để nhận nhắc nhở đúng lúc."}</p>
          {monthEmpty && <button type="button" onClick={() => setTimeFilter("ALL")}>Xem tất cả sự kiện</button>}
          <Link href="/events/new" scroll={false} className="event-create-link"><Plus size={17} aria-hidden="true" /> Thêm sự kiện</Link>
        </section>
      ) : (
        <ul className="occasion-list" key={`${timeFilter}:${typeFilter}:${search}`}>
          {filteredEvents.map((event, index) => {
            const next = nextOccurrence(event.date, new Date());
            const counts = reminderCounts[event.eventId];
            return (
              <motion.li key={event.eventId} initial={reduceMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.28, delay: reduceMotion ? 0 : index * 0.1 }}>
                <article className="event-card">
                  <div className="event-card-main">
                    <div className="event-card-heading flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <h3 className="event-title-button memoha-sensitive">{event.title}</h3>
                        <span className="occasion-kind">{eventLabel(event)}</span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0 -mt-1 -mr-1">
                        <button
                          type="button"
                          className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition"
                          onClick={() => void openEdit(event)}
                          title="Sửa sự kiện"
                          aria-label="Sửa sự kiện"
                        >
                          <Pencil size={15} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition"
                          onClick={() => setDeleteEventTarget(event)}
                          title="Xóa sự kiện"
                          aria-label="Xóa sự kiện"
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <p className="event-date-kind">
                      {event.date.recurrenceType === "ONE_TIME" && `Một lần (${event.date.solarDate})`}
                      {event.date.recurrenceType === "SOLAR_ANNUAL" && `Hằng năm dương lịch (${event.date.solarDay}/${event.date.solarMonth})`}
                      {event.date.recurrenceType === "LUNAR_ANNUAL" && `Hằng năm âm lịch (${event.date.lunarDay}/${event.date.lunarMonth}${event.date.lunarIsLeapMonth ? " nhuận" : ""})`}
                    </p>
                    {next && <p className="event-next-date"><span>Lần tới</span><strong>{new Date(`${next.date}T00:00:00`).toLocaleDateString("vi-VN")}</strong>
                      {next.fallback !== "NONE" && <small>({next.fallback === "SOLAR_FEB_29" ? "29/2 chuyển sang 28/2" : next.fallback === "LUNAR_DAY_30" ? "Tháng 29 ngày chuyển sang ngày 29" : "Năm không nhuận chuyển sang tháng thường"})</small>}
                    </p>}
                  </div>
                  {(event.specialPersons?.length ?? 0) > 0 && <div className="event-participants event-special-persons"><strong>⭐ Người đặc biệt</strong>{event.specialPersons!.map(person => <Link key={person.relativeId} href={`/relationships?id=${person.relativeId}`}><span className="memoha-sensitive">{person.fullName}{person.nickname ? ` (${person.nickname})` : ""}</span></Link>)}</div>}
                  {event.participants.length > 0 && <div className="event-participants"><strong>Người liên quan</strong>{event.participants.map(person => <Link key={person.relativeId} href={`/relationships?id=${person.relativeId}`}><span className="memoha-sensitive">{person.fullName}{person.nickname ? ` (${person.nickname})` : ""}</span></Link>)}</div>}
                  <section className="event-gifts" aria-label="Quà tặng dịp này">
                    <div className="event-gifts-heading"><strong><Gift size={15} aria-hidden="true" /> Quà tặng dịp này</strong><button type="button" onClick={() => void openSelectGiftModal(event)} className="rounded-full border border-terracotta/40 bg-soft-orange/30 hover:bg-soft-orange/60 px-2.5 py-0.5 text-xs font-semibold text-terracotta transition-colors">Chọn quà</button></div>
                    {event.gifts?.length ? event.gifts.map(gift => <div key={gift.giftId} className="event-gift-row">
                      <span><span className="memoha-sensitive">{gift.giftNameSnapshot}</span> · <span className="memoha-sensitive">{gift.relativeName}</span> · {gift.targetOccasion || "Chưa chọn dịp"} · {({ IDEA: "Ý tưởng", ORDERED: "Đã đặt", READY: "Sẵn sàng", GIVEN: "Đã trao" } as const)[gift.status]}</span>
                      <button type="button" disabled={unlinkingGift === gift.giftId} onClick={() => void unlinkGift(event, gift.giftId)}>{unlinkingGift === gift.giftId ? "Đang gỡ…" : "Gỡ gắn"}</button>
                    </div>) : <p className="event-no-gifts">Chưa có quà gắn với dịp này.</p>}
                  </section>
                  {(remindersEnabled || counts) && <p className="event-reminder-counts">
                    {!counts ? "Đang xem lịch nhắc…" : <>{counts.pending > 0 && <span>{counts.pending} mốc nhắc đang chờ</span>}{counts.sent > 0 && <span>{counts.sent} email đã gửi</span>}{counts.skipped > 0 && <span>{counts.skipped} mốc đã tạm dừng</span>}{counts.pending + counts.sent + counts.skipped === 0 && <span>Chưa có mốc nhắc</span>}</>}
                  </p>}
                  {next && <EventPlaceSummary eventId={event.eventId} occurrenceDate={next.date} refreshKey={placeRefresh} />}
                  <div className="event-card-actions">
                    {next && <button type="button" onClick={() => setPlaceTarget({ kind: "events", id: event.eventId, label: event.title, occurrenceDate: next.date })}>Gắn / gỡ địa điểm kỳ này</button>}
                    <button
                      type="button"
                      className="event-detail-action text-terracotta border-terracotta/30 hover:bg-terracotta/10 inline-flex items-center gap-1.5"
                      onClick={() => {
                        const primaryPerson = event.specialPersons?.[0] || event.participants?.[0];
                        setGreetingModalData({
                          eventId: event.eventId,
                          relativeId: primaryPerson?.relativeId,
                          relativeName: primaryPerson?.fullName,
                          occasion: event.title,
                        });
                        setGreetingModalOpen(true);
                      }}
                    >
                      <Sparkles size={14} className="text-terracotta" /> Viết lời chúc
                    </button>
                    
                    <button type="button" disabled={completingEvent !== null || !next || completedEvents.includes(event.eventId)} onClick={() => void completeEvent(event)}>
                      {completingEvent === event.eventId ? <><span className="events-spinner" aria-hidden="true" /> Đang lưu…</> : completedEvents.includes(event.eventId) ? "Đã lưu vào dòng thời gian" : "Đánh dấu đã diễn ra"}
                    </button>
                  </div>
                </article>
              </motion.li>
            );
          })}
        </ul>
      )}

      {showTypes && <div className="events-dialog-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setShowTypes(false); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="event-types-title" className="events-dialog">
          <header><div><h2 id="event-types-title" className="uppercase font-bold tracking-wide">Loại dịp lễ trong Memoha</h2><p>Phân loại những ngày đặc biệt để bạn dễ tìm và chuẩn bị chu đáo.</p></div><button type="button" aria-label="Đóng loại dịp lễ" onClick={() => setShowTypes(false)}><X size={18} /></button></header>
          <h3>Loại dịp của bạn</h3>
          {typesLoading ? <p role="status">Đang tải loại dịp…</p> : typesLoadError ? <p role="alert">{typesLoadError}</p> : eventTypes.length === 0 ? <p>Bạn chưa có loại dịp nào. Hãy thêm loại mới để tạo sự kiện.</p> : null}
          <ul className="event-type-list">{eventTypes.map(type => <li key={type.id}>
            {editingType === type.id ? <form className="event-type-edit" onSubmit={event => { event.preventDefault(); void saveType(type); }}>
              <input aria-label="Tên loại dịp mới" autoFocus maxLength={64} value={editingName} onChange={event => setEditingName(event.target.value)} onKeyDown={event => { if (event.key === "Escape") { setEditingType(null); setEditingName(""); } }} />
              <button type="submit" disabled={typeSaving}>Lưu</button><button type="button" onClick={() => { setEditingType(null); setEditingName(""); }}>Hủy</button>
            </form> : <><span>{type.name}</span><small>Đang dùng: {type.usedEventsCount} sự kiện</small><button type="button" aria-label={`Sửa ${type.name}`} onClick={() => { setEditingType(type.id); setEditingName(type.name); setTypeError(""); }}><Pencil size={15} /></button><button type="button" aria-label={`Xóa ${type.name}`} onClick={() => { setDeleteType(type); setTypeError(""); }}><Trash2 size={15} /></button></>}
          </li>)}</ul>
          <form className="event-type-create" onSubmit={createType}><label htmlFor="new-event-type" className="font-semibold" style={{ fontWeight: 600 }}>Thêm loại dịp mới</label><div><input id="new-event-type" maxLength={64} value={typeName} onChange={event => setTypeName(event.target.value)} placeholder="Ví dụ: Đầy tháng" /><button type="submit" disabled={typeSaving}><Plus size={16} /> Thêm loại</button></div></form>
          {typeError && <p role="alert" className="settings-feedback alert">{typeError}</p>}
          <footer><button type="button" onClick={() => setShowTypes(false)}>Đóng</button></footer>
        </section>
      </div>}

      {deleteType && <div className="events-dialog-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setDeleteType(null); }}>
        <section role="alertdialog" aria-modal="true" aria-labelledby="delete-event-type-title" className="events-confirm-dialog">
          <h2 id="delete-event-type-title" className="uppercase font-bold tracking-wide">{deleteType.usedEventsCount > 0 ? "Không thể xóa loại dịp đang sử dụng" : "Xóa loại dịp?"}</h2>
          <p>{deleteType.usedEventsCount > 0
            ? `Không thể xóa loại dịp '${deleteType.name}' vì đang có ${deleteType.usedEventsCount} sự kiện sử dụng. Vui lòng chuyển các sự kiện này sang loại khác trước khi xóa.`
            : `Bạn có chắc chắn muốn xóa loại dịp '${deleteType.name}'?`}</p>
          {typeError && <p role="alert" className="settings-feedback alert">{typeError}</p>}
          <div><button type="button" onClick={() => setDeleteType(null)}>{deleteType.usedEventsCount > 0 ? "Đã hiểu" : "Hủy"}</button>{deleteType.usedEventsCount === 0 && <button type="button" disabled={typeSaving} onClick={() => void removeType()}>{typeSaving ? "Đang xóa…" : "Xác nhận xóa"}</button>}</div>
        </section>
      </div>}

      {editingEvent && <div className="events-dialog-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setEditingEvent(null); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="edit-event-title" className="events-dialog events-edit-dialog">
          <header><div><h2 id="edit-event-title" className="uppercase font-bold tracking-wide">Sửa sự kiện</h2><p>Chỉnh lại thông tin ngày đặc biệt của bạn.</p></div><button type="button" aria-label="Đóng chỉnh sửa sự kiện" onClick={() => setEditingEvent(null)}><X size={18} /></button></header>
          <form onSubmit={saveEdit} className="event-edit-form">
            <label>Tên sự kiện *
              <input value={editTitle} onChange={event => setEditTitle(event.target.value)} maxLength={255} required autoFocus />
            </label>
            <label>Loại sự kiện *
              <select value={editTypeId} onChange={event => setEditTypeId(event.target.value)} required>{eventTypes.map(type => <option key={type.id} value={type.id}>{type.name}</option>)}</select>
            </label>
            <label>Kiểu lặp lại *
              <select value={editRecurrence} onChange={event => setEditRecurrence(event.target.value as RecurrenceType)}>
                <option value="SOLAR_ANNUAL">Hằng năm (Dương lịch)</option>
                <option value="LUNAR_ANNUAL">Hằng năm (Âm lịch)</option>
                <option value="ONE_TIME">Một lần duy nhất</option>
              </select>
            </label>
            {editRecurrence === "ONE_TIME" && <label>Ngày diễn ra (Dương lịch) *<input type="date" value={editSolarDate} onChange={event => setEditSolarDate(event.target.value)} required /></label>}
            {editRecurrence === "SOLAR_ANNUAL" && <div className="event-edit-date-row"><label>Tháng (Dương) *<input type="number" min={1} max={12} value={editSolarMonth} onChange={event => setEditSolarMonth(Number(event.target.value))} required /></label><label>Ngày (Dương) *<input type="number" min={1} max={31} value={editSolarDay} onChange={event => setEditSolarDay(Number(event.target.value))} required /></label></div>}
            {editRecurrence === "LUNAR_ANNUAL" && <><div className="event-edit-date-row"><label>Tháng (Âm) *<input type="number" min={1} max={12} value={editLunarMonth} onChange={event => setEditLunarMonth(Number(event.target.value))} required /></label><label>Ngày (Âm) *<input type="number" min={1} max={30} value={editLunarDay} onChange={event => setEditLunarDay(Number(event.target.value))} required /></label></div><label className="event-edit-check"><input type="checkbox" checked={editLunarLeap} onChange={event => setEditLunarLeap(event.target.checked)} /> Là tháng nhuận</label></>}
            <label>Địa điểm (không bắt buộc)
              <input disabled={Boolean(editingEvent?.place) || editRecurrence !== "ONE_TIME"} value={editLocation} onChange={event => setEditLocation(event.target.value)} maxLength={255} />
              <span className="text-xs">Để đổi bản sao địa điểm hoặc nơi của một kỳ, dùng nút Gắn / gỡ địa điểm kỳ này trên thẻ sự kiện.</span>
            </label>
            <fieldset><legend>⭐ Người đặc biệt (Nhân vật chính)</legend>
              {editSelectedSpecialIds.length > 0 && <div className="event-relative-chips" aria-label="Người đặc biệt đã chọn">{editSelectedSpecialIds.map(id => {
                const person = editRelatives.find(item => item.relativeId === id) || (editingEvent.specialPersons || []).find(item => item.relativeId === id);
                return person && <span key={id} className="event-relative-chip memoha-sensitive">{person.fullName}<button type="button" aria-label={`Bỏ chọn ${person.fullName}`} onClick={() => { setEditSelectedSpecialIds(current => current.filter(item => item !== id)); editSpecialInputRef.current?.focus(); }}>×</button></span>;
              })}</div>}
              <div className="event-relative-picker" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setEditSpecialOpen(false); }}>
                <input ref={editSpecialInputRef} role="combobox" aria-label="Tìm người đặc biệt" aria-autocomplete="list" aria-expanded={editSpecialOpen} aria-controls="edit-event-special-options" aria-activedescendant={editSpecialOpen && editMatchingSpecial[editSpecialActive] ? `edit-event-special-${editMatchingSpecial[editSpecialActive].relativeId}` : undefined} placeholder="Tìm theo tên hoặc biệt danh…" value={editSpecialQuery} onFocus={() => setEditSpecialOpen(true)} onChange={event => { setEditSpecialQuery(event.target.value); setEditSpecialActive(0); setEditSpecialOpen(true); }} onKeyDown={event => {
                  if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setEditSpecialOpen(false); }
                  if (event.key === "ArrowDown") { event.preventDefault(); setEditSpecialOpen(true); setEditSpecialActive(index => editMatchingSpecial.length ? Math.min(index + 1, editMatchingSpecial.length - 1) : 0); }
                  if (event.key === "ArrowUp") { event.preventDefault(); setEditSpecialActive(index => Math.max(index - 1, 0)); }
                  if (event.key === "Enter") { event.preventDefault(); if (editSpecialOpen && editMatchingSpecial[editSpecialActive]) { setEditSelectedSpecialIds(current => [...current, editMatchingSpecial[editSpecialActive].relativeId]); setEditSpecialQuery(""); setEditSpecialActive(0); } }
                }} />
                {editSpecialOpen && <ul id="edit-event-special-options" role="listbox" aria-multiselectable="true" className="event-relative-options">{editMatchingSpecial.length ? editMatchingSpecial.map(person => <li key={person.relativeId} id={`edit-event-special-${person.relativeId}`} role="option" aria-selected={false} className="memoha-sensitive" onMouseDown={event => event.preventDefault()} onClick={() => { setEditSelectedSpecialIds(current => [...current, person.relativeId]); setEditSpecialQuery(""); setEditSpecialActive(0); editSpecialInputRef.current?.focus(); }}>{person.fullName}{person.nickname ? ` (${person.nickname})` : ""}<small>{person.relationshipGroup}</small></li>) : <li>Không tìm thấy người phù hợp.</li>}</ul>}
              </div>
            </fieldset>
            <fieldset><legend>Người liên quan</legend>
              {editSelectedRelativeIds.length > 0 && <div className="event-relative-chips" aria-label="Người đã chọn">{editSelectedRelativeIds.map(id => {
                const person = editRelatives.find(item => item.relativeId === id) || editingEvent.participants.find(item => item.relativeId === id);
                return person && <span key={id} className="event-relative-chip memoha-sensitive">{person.fullName}<button type="button" aria-label={`Bỏ chọn ${person.fullName}`} onClick={() => { setEditSelectedRelativeIds(current => current.filter(item => item !== id)); editRelativeInputRef.current?.focus(); }}>×</button></span>;
              })}</div>}
              <div className="event-relative-picker" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setEditRelativeOpen(false); }}>
                <input ref={editRelativeInputRef} role="combobox" aria-label="Tìm người liên quan" aria-autocomplete="list" aria-expanded={editRelativeOpen} aria-controls="edit-event-relative-options" aria-activedescendant={editRelativeOpen && editMatchingRelatives[editRelativeActive] ? `edit-event-relative-${editMatchingRelatives[editRelativeActive].relativeId}` : undefined} placeholder="Tìm theo tên hoặc biệt danh…" value={editRelativeQuery} onFocus={() => setEditRelativeOpen(true)} onChange={event => { setEditRelativeQuery(event.target.value); setEditRelativeActive(0); setEditRelativeOpen(true); }} onKeyDown={event => {
                  if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setEditRelativeOpen(false); }
                  if (event.key === "ArrowDown") { event.preventDefault(); setEditRelativeOpen(true); setEditRelativeActive(index => editMatchingRelatives.length ? Math.min(index + 1, editMatchingRelatives.length - 1) : 0); }
                  if (event.key === "ArrowUp") { event.preventDefault(); setEditRelativeActive(index => Math.max(index - 1, 0)); }
                  if (event.key === "Enter") { event.preventDefault(); if (editRelativeOpen && editMatchingRelatives[editRelativeActive]) { setEditSelectedRelativeIds(current => [...current, editMatchingRelatives[editRelativeActive].relativeId]); setEditRelativeQuery(""); setEditRelativeActive(0); } }
                }} />
                {editRelativeOpen && <ul id="edit-event-relative-options" role="listbox" aria-multiselectable="true" className="event-relative-options">{editMatchingRelatives.length ? editMatchingRelatives.map(person => <li key={person.relativeId} id={`edit-event-relative-${person.relativeId}`} role="option" aria-selected={false} className="memoha-sensitive" onMouseDown={event => event.preventDefault()} onClick={() => { setEditSelectedRelativeIds(current => [...current, person.relativeId]); setEditRelativeQuery(""); setEditRelativeActive(0); editRelativeInputRef.current?.focus(); }}>{person.fullName}{person.nickname ? ` (${person.nickname})` : ""}<small>{person.relationshipGroup}</small></li>) : <li>Không tìm thấy người phù hợp.</li>}</ul>}
              </div>
            </fieldset>
            {error && <p role="alert" className="settings-feedback alert">{error}</p>}
            <div className="event-edit-actions"><button type="button" onClick={() => setEditingEvent(null)}>Hủy</button><button type="submit" disabled={editSaving}>{editSaving ? "Đang lưu…" : "Lưu thay đổi"}</button></div>
          </form>
        </section>
      </div>}

      
      {selectingGiftEvent && (
        <div className="events-dialog-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !linkingGift) setSelectingGiftEvent(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="select-gift-title" className="events-dialog flex flex-col max-h-[85vh] w-full max-w-xl">
            <header className="flex justify-between items-start pb-3 border-b border-[#ebdccd]">
              <div>
                <h2 id="select-gift-title" className="text-lg font-bold uppercase tracking-wide text-espresso">
                  Chọn quà cho sự kiện
                </h2>
                <p className="text-xs text-[#7d7167]">
                  Gắn món quà từ danh sách ý tưởng cho <strong className="text-terracotta">{selectingGiftEvent.title}</strong>
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng chọn quà"
                disabled={linkingGift}
                onClick={() => setSelectingGiftEvent(null)}
                className="rounded-full p-1.5 text-stone-500 hover:bg-[#ebdccd]/50 hover:text-stone-900 transition-colors"
              >
                <X size={18} />
              </button>
            </header>

            {/* Ô tìm kiếm quà */}
            <div className="mt-3 relative">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={giftSearchQuery}
                onChange={e => setGiftSearchQuery(e.target.value)}
                placeholder="Tìm kiếm quà theo tên hoặc người nhận…"
                className="w-full rounded-2xl border border-[#d8c7b5] bg-white pl-9 pr-4 py-2 text-sm text-espresso placeholder:text-[#a09081] focus:outline-none focus:ring-2 focus:ring-terracotta/40"
              />
            </div>

            {/* Danh sách quà */}
            <div className="flex-1 overflow-y-auto my-3 space-y-2 pr-1 max-h-[45vh]">
              {selectingGiftEvent.participants.length === 0 ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 space-y-1">
                  <p className="font-semibold">Sự kiện chưa có người thương tham gia</p>
                  <p>Mỗi món quà gắn liền với một người nhận cụ thể. Hãy bấm "Sửa" sự kiện này để chọn người thương trước khi gắn quà.</p>
                </div>
              ) : giftsLoading ? (
                <div className="py-8 text-center text-xs text-stone-500">
                  <span className="events-spinner inline-block mr-2" /> Đang tải danh sách quà…
                </div>
              ) : (() => {
                const linkedSet = new Set((selectingGiftEvent.gifts || []).map(g => g.giftId));
                const participantSet = new Set(selectingGiftEvent.participants.map(p => p.relativeId));
                const q = normalise(giftSearchQuery.trim());

                // Lọc những quà chưa gắn vào sự kiện này và thuộc về người tham gia sự kiện
                const availableForEvent = allGifts.filter(g => {
                  if (linkedSet.has(g.giftId)) return false;
                  if (!participantSet.has(g.relativeId)) return false;
                  if (q) {
                    const matchName = normalise(g.giftNameSnapshot || "").includes(q);
                    const matchRel = normalise(g.relativeName || "").includes(q);
                    const matchOccasion = normalise(g.targetOccasion || "").includes(q);
                    return matchName || matchRel || matchOccasion;
                  }
                  return true;
                });

                if (availableForEvent.length === 0) {
                  return (
                    <div className="rounded-2xl border border-dashed border-[#d8c7b5] p-6 text-center text-xs text-[#7d7167] space-y-2">
                      <p>Không tìm thấy món quà khả dụng nào cho người tham gia sự kiện này.</p>
                      <p className="text-[0.75rem] text-[#9b8b7f]">Bạn có thể bấm vào liên kết bên dưới để sang trang Quà tặng tạo món quà mới.</p>
                    </div>
                  );
                }

                return availableForEvent.map(gift => {
                  const isSelected = selectedDeliveryId === gift.giftId;
                  return (
                    <div
                      key={gift.giftId}
                      onClick={() => setSelectedDeliveryId(isSelected ? null : gift.giftId)}
                      className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                        isSelected
                          ? "border-terracotta bg-soft-orange/30 ring-1 ring-terracotta shadow-xs"
                          : "border-[#e8dbcc] bg-white hover:border-terracotta/50 hover:bg-[#fffcf7]"
                      }`}
                    >
                      <div className="space-y-1 pr-3">
                        <p className="font-semibold text-sm text-espresso line-clamp-1">{gift.giftNameSnapshot}</p>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#7d7167]">
                          <span className="font-medium text-stone-700">Dành cho: {gift.relativeName}</span>
                          <span>·</span>
                          <span>Trạng thái: {({ IDEA: "Ý tưởng", READY: "Đang chuẩn bị", ORDERED: "Đã đặt", GIVEN: "Đã trao" } as const)[gift.status] || gift.status}</span>
                          {gift.targetOccasion && (
                            <>
                              <span>·</span>
                              <span className="text-[#a54c1f]">Dịp: {gift.targetOccasion}</span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="shrink-0 text-terracotta">
                        {isSelected ? <CheckCircle2 size={20} className="fill-terracotta text-white" /> : <Circle size={20} className="text-stone-300" />}
                      </div>
                    </div>
                  );
                });
              })()}
            </div>

            {giftModalError && (
              <p role="alert" className="text-xs text-rose-700 bg-rose-50 border border-rose-200 p-2.5 rounded-xl mb-3">
                {giftModalError}
              </p>
            )}

            {/* Footer */}
            <footer className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 border-t border-[#ebdccd]">
              <Link
                href={`/gifts?eventId=${selectingGiftEvent.eventId}${selectingGiftEvent.participants.length === 1 ? `&relativeId=${selectingGiftEvent.participants[0].relativeId}` : ""}`}
                onClick={() => setSelectingGiftEvent(null)}
                className="text-xs text-stone-600 hover:text-terracotta hover:underline inline-flex items-center gap-1 font-medium"
              >
                <span>Đi đến danh sách quà</span>
                <span aria-hidden="true">→</span>
              </Link>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={linkingGift}
                  onClick={() => setSelectingGiftEvent(null)}
                  className="rounded-full px-4 py-2 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={!selectedDeliveryId || linkingGift || selectingGiftEvent.participants.length === 0}
                  onClick={() => void handleConfirmSelectGift()}
                  className="rounded-full px-5 py-2 text-xs font-semibold text-white bg-terracotta hover:bg-[#ea6a30] disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_2px_8px_rgba(250,124,72,0.3)] transition-all flex items-center gap-1.5"
                >
                  {linkingGift ? <><span className="events-spinner" /> Đang gắn quà…</> : "OK · Xác nhận chọn"}
                </button>
              </div>
            </footer>
          </section>
        </div>
      )}

      {deleteEventTarget && <div className="events-dialog-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setDeleteEventTarget(null); }}>
        <section role="alertdialog" aria-modal="true" aria-labelledby="delete-event-title" className="events-confirm-dialog">
          <h2 id="delete-event-title" className="uppercase font-bold tracking-wide">Xóa sự kiện?</h2>
          <p className="memoha-sensitive">Bạn có chắc chắn muốn xóa sự kiện &apos;{deleteEventTarget.title}&apos;? Thao tác này không thể hoàn tác.</p>
          {error && <p role="alert" className="settings-feedback alert">{error}</p>}
          <div><button type="button" onClick={() => setDeleteEventTarget(null)}>Hủy</button><button type="button" disabled={deletingEvent} onClick={() => void confirmDeleteEvent()}>{deletingEvent ? "Đang xóa…" : "Xác nhận xóa"}</button></div>
        </section>
      </div>}

      {/* EXP-01 Phân hệ 1: Trợ lý Lời chúc Cá nhân hóa */}
      <GreetingStudioModal
        isOpen={greetingModalOpen}
        onClose={() => setGreetingModalOpen(false)}
        eventId={greetingModalData.eventId}
        relativeId={greetingModalData.relativeId}
        relativeName={greetingModalData.relativeName}
        defaultOccasion={greetingModalData.occasion}
      />
      {placeTarget && <PlaceAttachDialog target={placeTarget} onClose={() => setPlaceTarget(null)} onSaved={() => { setPlaceRefresh(x => x + 1); void reloadEvents(); }} />}
    </section>
  );
}
