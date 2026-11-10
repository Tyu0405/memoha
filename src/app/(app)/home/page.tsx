"use client";

import Link from "next/link";
import { useEffect, useState, useRef, type FormEvent } from "react";
import {
  Feather,
  X,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Gift,
  ArrowRight,
} from "lucide-react";
import { nextOccurrence } from "../../../features/calendar/occurrence.ts";
import type { OccurrenceResult } from "../../../features/calendar/types.ts";
import type { EventModel } from "../../../features/events/types.ts";
import type { Relative } from "../../../features/relationships/types.ts";
import type { UserGift, GiftStatus } from "../../../features/gifts/types.ts";
import {
  getInitials,
  getGreeting,
  formatVietnameseDate,
  computeDaysLeft,
  getGiftBadgeForEvent,
} from "../../../features/dashboard/home-helpers.ts";


interface ProcessedEvent {
  event: EventModel;
  occurrence: OccurrenceResult;
  daysLeft: number;
}

export default function Home() {
  const [mounted, setMounted] = useState(false);
  const [clientNow, setClientNow] = useState<Date | null>(null);
  const [displayName, setDisplayName] = useState<string | null>(null);

  // Relatives and warmth
  const [relatives, setRelatives] = useState<Relative[]>([]);
  const [warmthSuggestions, setWarmthSuggestions] = useState<Relative[]>([]);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState("");

  // Events
  const [events, setEvents] = useState<EventModel[]>([]);
  const [upcomingEvents, setUpcomingEvents] = useState<ProcessedEvent[]>([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState("");

  // Gifts
  const [gifts, setGifts] = useState<(UserGift & { eventId?: string | null })[]>([]);
  const [giftsLoading, setGiftsLoading] = useState(true);

  // Timeline count
  const [timelineCount, setTimelineCount] = useState<number | null>(null);
  const [timelineCountLoading, setTimelineCountLoading] = useState(true);

  // Calendar
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => new Date());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  // Quick note modal
  const [quickNoteOpen, setQuickNoteOpen] = useState(false);
  const [selectedRelativeId, setSelectedRelativeId] = useState("");
  const [availableTypes, setAvailableTypes] = useState<Array<{ typeId: string; name: string; icon: string }>>([]);
  const [interactionType, setInteractionType] = useState("Gọi điện");
  const [noteContent, setNoteContent] = useState("");
  const [submittingNote, setSubmittingNote] = useState(false);
  const [noteError, setNoteError] = useState("");
  const [noteSuccess, setNoteSuccess] = useState("");
  const [globalToast, setGlobalToast] = useState("");

  const noteInputRef = useRef<HTMLTextAreaElement>(null);

  // Load Dashboard (relatives, warmthSuggestions, displayName)
  async function loadDashboard() {
    setDashboardLoading(true);
    setDashboardError("");
    try {
      const res = await fetch("/api/dashboard");
      if (!res.ok) throw new Error("Dashboard unavailable");
      const data = await res.json();
      setRelatives(data.relatives || []);
      setWarmthSuggestions(data.warmthSuggestions || []);
      setDisplayName(data.displayName || null);
      setSelectedRelativeId(curr => curr || data.relatives?.[0]?.relativeId || "");
    } catch {
      setDashboardError("Chưa tải được người thân. Bạn có thể thử lại.");
    } finally {
      setDashboardLoading(false);
    }
  }

  // Load Events
  async function loadEvents() {
    setEventsLoading(true);
    setEventsError("");
    try {
      const res = await fetch("/api/events");
      if (!res.ok) throw new Error("Events unavailable");
      const data = await res.json();
      const allEvents: EventModel[] = data.events || [];
      setEvents(allEvents);

      const currentDate = new Date();
      const mapped: ProcessedEvent[] = allEvents
        .filter(event => event.isActive)
        .flatMap(event => {
          const occ = nextOccurrence(event.date, currentDate);
          if (!occ) return [];
          const daysLeft = computeDaysLeft(occ.date, currentDate);
          return [{ event, occurrence: occ, daysLeft }];
        })
        .sort((a, b) => a.occurrence.date.localeCompare(b.occurrence.date))
        .slice(0, 6);

      setUpcomingEvents(mapped);
    } catch {
      setEventsError("Chưa tải được sự kiện. Không thể tải danh sách sự kiện. Vui lòng thử lại.");
    } finally {
      setEventsLoading(false);
    }
  }

  // Load Gifts
  async function loadGifts() {
    setGiftsLoading(true);
    try {
      const res = await fetch("/api/gifts");
      if (res.ok) {
        const data = await res.json();
        setGifts(data.items || []);
      }
    } catch {
      // Ignored
    } finally {
      setGiftsLoading(false);
    }
  }

  // Load Timeline Count
  async function loadTimelineCount() {
    setTimelineCountLoading(true);
    try {
      const res = await fetch("/api/timeline/count");
      if (res.ok) {
        const data = await res.json();
        setTimelineCount(typeof data.count === "number" ? data.count : 0);
      }
    } catch {
      // Ignored
    } finally {
      setTimelineCountLoading(false);
    }
  }

  useEffect(() => {
    setMounted(true);
    setClientNow(new Date());
    loadDashboard();
    loadEvents();
    loadGifts();
    loadTimelineCount();
  }, []);

  // Load dynamic interaction types
  useEffect(() => {
    fetch("/api/interaction-types")
      .then((res) => res.json())
      .then((data) => {
        if (data.items && data.items.length > 0) {
          setAvailableTypes(data.items);
          setInteractionType(data.items[0].name);
        }
      })
      .catch(() => {});
  }, []);

  // Quick note modal ESC listener
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && quickNoteOpen) {
        setQuickNoteOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [quickNoteOpen]);

  // Handle focus when modal opens
  useEffect(() => {
    if (quickNoteOpen) {
      setTimeout(() => {
        noteInputRef.current?.focus();
      }, 50);
    }
  }, [quickNoteOpen]);

  // Handle Quick Note Submission
  async function handleQuickNoteSubmit(e: FormEvent) {
    e.preventDefault();
    setNoteError("");
    setNoteSuccess("");

    if (!selectedRelativeId) {
      setNoteError("Vui lòng chọn người thân.");
      return;
    }
    if (!noteContent.trim()) {
      setNoteError("Vui lòng nhập nội dung ghi chú.");
      return;
    }

    setSubmittingNote(true);
    try {
      const res = await fetch("/api/interactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relativeIds: [selectedRelativeId],
          type: interactionType,
          interactionTypeId: availableTypes.find((t) => t.name === interactionType)?.typeId || undefined,
          note: noteContent.trim(),
          occurredAtUtc: new Date().toISOString(),
        }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.message || "Không thể lưu ghi chú");
      }

      setQuickNoteOpen(false);
      setGlobalToast("Đã lưu kỷ niệm vào dòng thời gian ✨");
      setTimeout(() => setGlobalToast(""), 3500);
      setNoteContent("");
      setNoteSuccess("");
      setNoteError("");

      // Refresh timeline count & dashboard
      void loadTimelineCount();
      void loadDashboard();
    } catch (err: any) {
      setNoteError(err.message || "Lỗi lưu ghi chú");
    } finally {
      setSubmittingNote(false);
    }
  }

  // Month navigation
  function prevMonth() {
    setCalendarMonth(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  }
  function nextMonth() {
    setCalendarMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  }

  const now = clientNow || new Date();
  const { timeGreeting, name } = getGreeting(now, displayName);
  const todayFormatted = formatVietnameseDate(now);
  const nowVnStr = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(now);

  // Month calendar data
  const calYear = calendarMonth.getFullYear();
  const calMonth = calendarMonth.getMonth();
  const firstDayCol = (new Date(calYear, calMonth, 1).getDay() + 6) % 7; // Mon=0, Sun=6
  const totalDaysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

  // Filter events by selected date
  const displayedEvents = selectedDate
    ? upcomingEvents.filter(e => e.occurrence.date === selectedDate)
    : upcomingEvents;

  // Selected date formatted for AC-03.5
  let selectedDateFormatted = "";
  if (selectedDate) {
    const [y, m, d] = selectedDate.split("-");
    selectedDateFormatted = `${d.padStart(2, "0")}/${m.padStart(2, "0")}/${y}`;
  }

  // Count gifts given
  const givenGiftsCount = gifts.filter(g => g.status === "GIVEN").length;

  // Nudge computation
  const earliestEvent = upcomingEvents[0];
  const hasEventIn14Days = earliestEvent && earliestEvent.daysLeft <= 14;
  const earliestGiftBadge = earliestEvent ? getGiftBadgeForEvent(earliestEvent.event.eventId, gifts) : null;

  return (
    <div className="bg-cream text-foreground font-sans max-w-7xl mx-auto">
      <div className="dashboard-layout grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* CỘT CHÍNH TRÁI (8/12 Desktop): Lời chào + Dịp sắp tới + Thống kê */}
        <div className="lg:col-span-8 flex flex-col space-y-6 lg:space-y-8">
          {/* KHỐI 1: LỜI CHÀO VÀ NGÀY THÁNG (Mobile order-1, Desktop col 1-8 row 1) */}
        <header data-tour="home-overview" className="space-y-1">
          <p suppressHydrationWarning className="text-xs uppercase tracking-[0.2em] font-semibold text-terracotta mb-3">
            {todayFormatted}
          </p>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-heading font-bold text-espresso tracking-tight">
            {timeGreeting},{" "}
            {name ? (
              <span className="sensitive-content memoha-sensitive text-terracotta">{name}</span>
            ) : (
              "bạn"
            )}{" "}
            🌿
          </h1>
          <p className="text-sm text-stone-500 mt-2 font-sans">
            Một góc yên bình để gom góp điều nhỏ cho người bạn thương.
          </p>
        </header>

          {/* KHỐI 3: DANH SÁCH THẺ SỰ KIỆN SẮP TỚI (Mobile order-3, Desktop col 1-8 row 2) */}
        <section
          data-tour="home-upcoming-calendar"
          aria-label="Những dịp sắp tới"
          className=""
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl sm:text-2xl font-heading font-semibold text-foreground">
              Những dịp sắp tới
            </h2>
            <Link
              href="/events"
              className="text-xs sm:text-sm font-medium text-primary hover:underline flex items-center gap-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded-full px-2 py-1"
            >
              Xem tất cả sự kiện →
            </Link>
          </div>

          {eventsLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map(i => (
                <div key={i} className="animate-pulse rounded-3xl bg-card p-5 border border-border/40 h-28" />
              ))}
            </div>
          ) : eventsError ? (
            <div role="alert" className="rounded-3xl bg-card p-6 border border-terracotta/30 text-center">
              <p className="text-sm text-terracotta font-medium mb-3">{eventsError}</p>
              <button
                type="button"
                onClick={loadEvents}
                className="rounded-full bg-primary text-primary-foreground px-5 py-2 text-xs font-medium hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                Thử lại
              </button>
            </div>
          ) : upcomingEvents.length === 0 ? (
            <div className="rounded-3xl bg-card p-8 border border-border/60 text-center">
              <p className="text-sm text-muted-foreground mb-4">
                Chưa có sự kiện nào sắp tới trong khu vườn của bạn.
              </p>
              <Link
                href="/events/new"
                aria-label="Tạo sự kiện đầu tiên"
                className="inline-flex items-center gap-2 rounded-full bg-primary text-primary-foreground px-5 py-2.5 text-xs font-medium hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                + Thêm sự kiện đầu tiên
              </Link>
            </div>
          ) : selectedDate && displayedEvents.length === 0 ? (
            <div className="rounded-3xl bg-card p-8 border border-border/60 text-center">
              <p className="text-sm text-muted-foreground">
                Không có sự kiện nào trong ngày {selectedDateFormatted}.
              </p>
              <button
                type="button"
                onClick={() => setSelectedDate(null)}
                className="mt-3 text-xs text-primary underline hover:opacity-80"
              >
                Xem lại tất cả sự kiện sắp tới
              </button>
            </div>
          ) : (
            <ul className="space-y-4">
              {displayedEvents.map(({ event, occurrence, daysLeft }) => {
                const badge = getGiftBadgeForEvent(event.eventId, gifts);
                const participants = event.participants || [];
                const participantCount = participants.length;

                let avatarInitials = "";
                let subtitle = "";
                let scheduleHref = "/events/new";
                let giftHref = `/gifts?eventId=${event.eventId}`;

                if (participantCount === 1) {
                  const singleP = participants[0];
                  avatarInitials = getInitials(singleP.fullName);
                  subtitle = singleP.fullName;
                  scheduleHref = `/events/new?participantId=${singleP.relativeId}`;
                  giftHref = `/gifts?eventId=${event.eventId}&relativeId=${singleP.relativeId}`;
                } else if (participantCount > 1) {
                  const firstP = participants[0];
                  avatarInitials = getInitials(firstP.fullName);
                  subtitle = `${firstP.fullName} và ${participantCount - 1} người khác`;
                  scheduleHref = "/events/new";
                  giftHref = `/gifts?eventId=${event.eventId}`;
                } else {
                  subtitle = event.eventType;
                  scheduleHref = "/events/new";
                  giftHref = `/gifts?eventId=${event.eventId}`;
                }

                return (
                  <li
                    key={event.eventId}
                    className="rounded-3xl bg-soft-orange p-5 border-0 transition-all"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start gap-4">
                        {participantCount > 0 ? (
                          <div className="relative">
                            <div className="w-12 h-12 rounded-full bg-white text-terracotta font-heading font-bold flex items-center justify-center sensitive-content memoha-sensitive">
                              {avatarInitials}
                            </div>
                            {participantCount > 1 && (
                              <span className="absolute -bottom-1 -right-1 rounded-full bg-primary text-primary-foreground text-[10px] px-1.5 py-0.2 font-semibold">
                                +{participantCount - 1}
                              </span>
                            )}
                          </div>
                        ) : (
                          <div className="w-12 h-12 rounded-2xl bg-muted text-muted-foreground flex items-center justify-center">
                            <Calendar className="w-6 h-6" />
                          </div>
                        )}

                        <div>
                          <p className="text-xs text-muted-foreground font-sans">
                            <span className="sensitive-content memoha-sensitive">{subtitle}</span>
                          </p>
                          <h3 className="text-base font-heading font-semibold text-foreground sensitive-content memoha-sensitive">
                            {event.title}
                          </h3>
                          <div className="flex flex-wrap items-center gap-2 mt-2">
                            <time
                              dateTime={occurrence.date}
                              className="text-xs text-muted-foreground font-sans"
                            >
                              {occurrence.date.split("-").reverse().join("/")}
                            </time>
                            <span className="text-[11px] font-semibold px-3 py-1 rounded-full bg-[#f38158] text-white">
                              {daysLeft === 0 ? "hôm nay" : `còn ${daysLeft} ngày`}
                            </span>
                            <span
                              className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <Link
                          href={scheduleHref}
                          className="rounded-full bg-white px-4 py-2 text-xs font-medium text-stone-700 shadow-sm hover:bg-orange-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary transition-all"
                        >
                          Lên lịch hẹn
                        </Link>
                        <Link
                          href={giftHref}
                          className="rounded-full bg-terracotta px-4 py-2 text-xs font-medium text-white shadow-[0_4px_14px_rgba(250,124,72,0.35)] hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary transition-all"
                        >
                          Chọn quà
                        </Link>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

          {/* KHỐI 4: KHỐI 3 THẺ THỐNG KÊ (Mobile order-4, Desktop col 1-8 row 3) */}
        <section
          aria-label="Thống kê tổng quan"
          className=""
        >
          <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
            <Link
              href="/relationships"
              className="rounded-2xl bg-[#E86C3A] text-white p-3 sm:p-5 shadow-[0_8px_20px_-4px_rgba(232,108,58,0.25)] transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary flex flex-col justify-between"
            >
              <p className="text-2xl sm:text-3xl lg:text-4xl font-heading font-bold text-white leading-none">
                {dashboardLoading ? (
                  <span className="inline-block w-8 sm:w-12 h-6 sm:h-8 rounded bg-white/30 animate-pulse" />
                ) : (
                  relatives.length
                )}
              </p>
              <p className="text-[11px] sm:text-xs text-white/90 font-sans mt-1.5 sm:mt-2 truncate">Người thương</p>
            </Link>

            <Link
              href="/timeline"
              className="rounded-2xl bg-white p-3 sm:p-5 border border-stone-200/80 shadow-[0_8px_20px_-4px_rgba(41,30,25,0.04)] transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary flex flex-col justify-between"
            >
              <p className="text-2xl sm:text-3xl lg:text-4xl font-heading font-bold text-stone-900 leading-none">
                {timelineCountLoading ? (
                  <span className="inline-block w-8 sm:w-12 h-6 sm:h-8 rounded bg-muted animate-pulse" />
                ) : (
                  timelineCount ?? 0
                )}
              </p>
              <p className="text-[11px] sm:text-xs text-stone-500 font-sans mt-1.5 sm:mt-2 truncate">Kỷ ức đã lưu</p>
            </Link>

            <Link
              href="/gifts"
              className="rounded-2xl bg-white p-3 sm:p-5 border border-stone-200/80 shadow-[0_8px_20px_-4px_rgba(41,30,25,0.04)] transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary flex flex-col justify-between"
            >
              <p className="text-2xl sm:text-3xl lg:text-4xl font-heading font-bold text-stone-900 leading-none">
                {giftsLoading ? (
                  <span className="inline-block w-8 sm:w-12 h-6 sm:h-8 rounded bg-muted animate-pulse" />
                ) : (
                  givenGiftsCount
                )}
              </p>
              <p className="text-[11px] sm:text-xs text-stone-500 font-sans mt-1.5 sm:mt-2 truncate">Món quà đã trao</p>
            </Link>
          </div>
        </section>
        </div>

        {/* CỘT PHỤ PHẢI (4/12 Desktop): Lịch tháng + Quick Note + Nhắc ấm áp + Gợi ý */}
        <div className="lg:col-span-4 flex flex-col space-y-6">
          {/* KHỐI 6: WIDGET LỊCH THÁNG (Mobile order-6, Desktop col 9-12 row 1) */}
        <section
          aria-label="Lịch tháng"
          className="rounded-2xl bg-white p-5 border border-orange-900/5 shadow-[0_8px_30px_-4px_rgba(250,124,72,0.08)]"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-heading font-semibold text-foreground text-base">
              Tháng {calMonth + 1}, {calYear}
            </h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={prevMonth}
                aria-label="Tháng trước"
                className="p-1.5 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={nextMonth}
                aria-label="Tháng sau"
                className="p-1.5 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Hàng tiêu đề thứ: T2, T3, T4, T5, T6, T7, CN */}
          <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-muted-foreground mb-2">
            {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map(d => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          {/* Lưới các ngày */}
          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {Array.from({ length: firstDayCol }).map((_, i) => (
              <div key={`empty-${i}`} className="py-2" />
            ))}

            {Array.from({ length: totalDaysInMonth }).map((_, i) => {
              const dayNum = i + 1;
              const dateStr = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
              const hasEventsOnDay = upcomingEvents.some(e => e.occurrence.date === dateStr);
              const isToday = nowVnStr === dateStr;
              const isSelected = selectedDate === dateStr;

              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => {
                    if (selectedDate === dateStr) {
                      setSelectedDate(null);
                    } else {
                      setSelectedDate(dateStr);
                    }
                  }}
                  className={`relative mx-auto flex h-9 w-9 items-center justify-center rounded-full transition-all font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                    isSelected
                      ? "bg-terracotta text-white font-semibold shadow-sm ring-2 ring-orange-200"
                      : isToday
                      ? "bg-terracotta text-white font-semibold shadow-sm"
                      : "hover:bg-muted/80 text-foreground"
                  }`}
                >
                  <span>{dayNum}</span>
                  {hasEventsOnDay && !isSelected && (
                    <span className={`absolute bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full ${isToday ? "bg-white" : "bg-terracotta"}`} />
                  )}
                </button>
              );
            })}
          </div>
        </section>

          {/* KHỐI GHI CHÚ NHANH (Quick Note) */}
        <section
          aria-label="Ghi chú nhanh (Quick Note)"
          aria-labelledby="quick-note-heading"
          className="rounded-2xl bg-white border border-orange-900/5 p-5 shadow-[0_8px_30px_-4px_rgba(250,124,72,0.08)] space-y-3"
        >
          <div className="flex items-center justify-between">
            <h2 id="quick-note-heading" className="font-heading font-bold uppercase tracking-wide text-sm text-foreground">
              Ghi chú nhanh<span className="sr-only"> (Quick Note)</span>
            </h2>
            <span className="text-[11px] text-muted-foreground">Giữ lại khi còn nhớ</span>
          </div>

          {dashboardLoading ? (
            <p role="status" className="text-xs text-muted-foreground">Đang tải người thân…</p>
          ) : dashboardError && relatives.length === 0 ? (
            <div className="space-y-1.5">
              <p role="alert" className="text-xs text-destructive">{dashboardError || "Chưa tải được người thân"}</p>
              <button
                type="button"
                className="rounded-full bg-primary-soft text-primary px-3 py-1 text-xs font-medium"
                onClick={() => { setDashboardLoading(true); void loadDashboard(); }}
              >
                Thử lại
              </button>
            </div>
          ) : relatives.length === 0 ? (
            <div className="garden-empty py-4 text-center space-y-2">
              <p className="text-xs text-muted-foreground">Bạn chưa có hồ sơ người thân nào để ghi chú.</p>
              <Link href="/relationships" className="text-xs font-semibold text-primary underline">
                Thêm mối quan hệ
              </Link>
            </div>
          ) : (
            <form onSubmit={handleQuickNoteSubmit} aria-busy={submittingNote} className="space-y-3">
            <div className="space-y-2">
              <div>
                <label htmlFor="quick-relative" className="text-xs font-semibold text-foreground block mb-1">
                  Người thân
                </label>
                <select
                  id="quick-relative"
                  value={selectedRelativeId}
                  disabled={submittingNote}
                  onChange={e => setSelectedRelativeId(e.target.value)}
                  className="w-full rounded-2xl border border-input bg-background p-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 sensitive-content memoha-sensitive"
                >
                  {relatives.length === 0 ? (
                    <option value="">Chưa có người thân</option>
                  ) : (
                    relatives.map(r => (
                      <option key={r.relativeId} value={r.relativeId}>
                        {r.fullName} ({r.relationshipGroup})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label htmlFor="quick-type" className="text-xs font-semibold text-foreground block mb-1">
                  Hình thức tương tác
                </label>
                <select
                  id="quick-type"
                  value={interactionType}
                  disabled={submittingNote}
                  onChange={e => setInteractionType(e.target.value)}
                  className="w-full rounded-2xl border border-input bg-background p-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                >
                  {(availableTypes.length > 0 ? availableTypes.map((t) => t.name) : ["Gọi điện", "Gặp mặt", "Nhắn tin", "Ăn uống", "Khác"]).map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="quick-note" className="text-xs font-medium text-muted-foreground block mb-1">
                  Nội dung ghi nhớ
                </label>
                <textarea
                  id="quick-note"
                  value={noteContent}
                  onChange={e => {
                    setNoteContent(e.target.value);
                    setNoteSuccess("");
                    setNoteError("");
                  }}
                  required
                  rows={3}
                  disabled={submittingNote}
                  aria-describedby={noteError ? "quick-note-error" : undefined}
                  placeholder="Ví dụ: Vừa nhắn tin rủ đi xem phim cuối tuần..."
                  className="w-full rounded-2xl border border-input bg-background p-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 sensitive-content memoha-sensitive"
                />
              </div>
            </div>

            <div className="pt-1">
              <span className="sr-only">Chỉ lưu khi bạn sẵn sàng.</span>
              <button
                type="submit"
                disabled={submittingNote || !selectedRelativeId || !noteContent.trim()}
                className="w-full rounded-full bg-terracotta px-4 py-2.5 text-sm font-medium text-white shadow-[0_4px_14px_rgba(250,124,72,0.3)] hover:opacity-90 transition-all disabled:opacity-50"
              >
                {submittingNote ? "Đang lưu…" : "Lưu ghi chú tương tác"}
              </button>
            </div>

            {noteSuccess && (
              <p role="status" className="text-xs text-orange-600 bg-orange-50 dark:bg-orange-950/40 p-2 rounded-xl font-medium">
                {noteSuccess}
              </p>
            )}
            {noteError && (
              <p id="quick-note-error" role="alert" className="text-xs text-destructive bg-destructive/10 p-2 rounded-xl">
                {noteError}
              </p>
            )}
          </form>
          )}
        </section>

          {/* KHỐI 2: KHUNG NHẮC NHẸ (Mobile order-2, Desktop col 9-12 row 2) */}
        <section
          aria-label="Lời nhắc ấm áp"
          className="rounded-2xl bg-soft-orange p-5"
        >
          <div className="flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-terracotta shrink-0 mt-0.5" />
            <div className="text-sm font-sans leading-relaxed">
              {hasEventIn14Days && earliestEvent && earliestGiftBadge ? (
                earliestGiftBadge.status === "ORDERED" || earliestGiftBadge.status === "READY" || earliestGiftBadge.status === "GIVEN" ? (
                  <p>
                    <span className="font-semibold text-terracotta">Nhắc nhẹ:</span>{" "}
                    <span className="sensitive-content memoha-sensitive font-medium">{earliestEvent.event.title}</span> còn{" "}
                    {earliestEvent.daysLeft === 0 ? "hôm nay" : `${earliestEvent.daysLeft} ngày nữa`} — bạn đã đặt quà rồi, đừng quên gửi lời chúc nhé.
                  </p>
                ) : (
                  <p>
                    <span className="font-semibold text-terracotta">Nhắc nhẹ:</span>{" "}
                    <span className="sensitive-content memoha-sensitive font-medium">{earliestEvent.event.title}</span> còn{" "}
                    {earliestEvent.daysLeft === 0 ? "hôm nay" : `${earliestEvent.daysLeft} ngày nữa`} — sự kiện chưa được{" "}
                    <Link
                      href={`/gifts?eventId=${earliestEvent.event.eventId}`}
                      className="underline font-medium text-primary hover:text-primary-foreground"
                    >
                      liên kết quà tặng
                    </Link>
                    .
                  </p>
                )
              ) : (
                <p className="text-muted-foreground">
                  Khu vườn của bạn đang yên bình. Hãy dành chút thời gian thăm hỏi những người bạn thương.
                </p>
              )}
            </div>
          </div>
        </section>

          {/* KHỐI 5: GỢI Ý KẾT NỐI (Mobile order-5, Desktop col 9-12 row 3) */}
        <section
          aria-label="Gợi ý kết nối"
          className="rounded-2xl bg-white p-5 border border-orange-900/5 shadow-[0_8px_30px_-4px_rgba(250,124,72,0.08)]"
        >
          <h2 className="text-lg font-heading font-semibold text-foreground mb-4">
            Gợi ý kết nối
          </h2>

          {dashboardLoading ? (
            <div className="space-y-3">
              {[1, 2].map(i => (
                <div key={i} className="animate-pulse h-16 rounded-2xl bg-muted/60" />
              ))}
            </div>
          ) : warmthSuggestions.length === 0 ? (
            <p className="text-xs text-muted-foreground leading-relaxed italic">
              Tuyệt vời! Bạn đang duy trì kết nối rất tốt với những người bạn thương.
            </p>
          ) : (
            <ul className="space-y-3">
              {[...warmthSuggestions].sort((a, b) => {
                const timeA = a.lastContactAt ? new Date(a.lastContactAt).getTime() : 0;
                const timeB = b.lastContactAt ? new Date(b.lastContactAt).getTime() : 0;
                return timeA - timeB;
              }).slice(0, 3).map(relative => {
                const initials = getInitials(relative.fullName);
                const lastDate = relative.lastContactAt ? new Date(relative.lastContactAt) : null;
                const daysDiff = lastDate ? Math.floor((now.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24)) : 999;
                const actionHint = daysDiff > 60 ? "Gọi điện hỏi thăm" : "Hẹn cà phê trò chuyện";

                return (
                  <li
                    key={relative.relativeId}
                    className="flex items-center justify-between p-3 rounded-2xl bg-white/60 dark:bg-card/40 border border-border/40 gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-2xl bg-primary-soft text-primary font-heading font-semibold flex items-center justify-center shrink-0 sensitive-content memoha-sensitive">
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-foreground truncate">
                          <span className="sensitive-content memoha-sensitive">{relative.fullName}</span>{" "}
                          <span className="text-muted-foreground font-normal">· {daysDiff > 900 ? "chưa liên lạc" : `${daysDiff} ngày`}</span>
                        </p>
                        <p className="text-[11px] text-muted-foreground truncate">{actionHint}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRelativeId(relative.relativeId);
                        setInteractionType("Gửi tin nhắn");
                        setQuickNoteOpen(true);
                      }}
                      className="rounded-full bg-primary/10 hover:bg-primary text-primary hover:text-primary-foreground px-3 py-1.5 text-xs font-medium transition-all shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      Ghi nhanh
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        </div>
      </div>

      {/* FAB NÚT NỔI: Ghi nhanh trong 15 giây (AC-07) */}
      <button
        type="button"
        onClick={() => {
          if (!selectedRelativeId && relatives.length > 0) {
            setSelectedRelativeId(relatives[0].relativeId);
          }
          setQuickNoteOpen(true);
        }}
        className="fixed bottom-20 md:bottom-8 right-4 md:right-8 z-40 flex items-center gap-2 rounded-full bg-[#E86C3A] text-white px-4 py-2.5 sm:px-5 sm:py-3 shadow-lg hover:bg-[#D55B2A] focus-visible:outline focus-visible:outline-2 focus-visible:ring-2 focus-visible:ring-primary transition-all"
        aria-label="Ghi nhanh trong 15 giây"
      >
        <Feather className="w-4 h-4 sm:w-5 sm:h-5" />
        <span className="font-semibold text-xs sm:text-sm">Ghi nhanh</span>
      </button>

      {/* GLOBAL TOAST (AC-07.2) */}
      {globalToast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-full bg-foreground text-background px-5 py-2.5 text-xs font-medium shadow-lift flex items-center gap-2"
        >
          <span>{globalToast}</span>
        </div>
      )}

      {/* MODAL GHI NHANH TRONG 15 GIÂY (AC-07) */}
      {quickNoteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/20 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="quick-note-modal-title"
            className="w-full max-w-lg rounded-3xl bg-cream dark:bg-card p-6 border border-border shadow-lift relative"
          >
            <div className="flex items-center justify-between pb-3 border-b border-border/40">
              <h2 id="quick-note-modal-title" className="font-heading font-bold uppercase tracking-wide text-lg text-foreground">
                Ghi nhanh trong 15 giây
              </h2>
              <button
                type="button"
                onClick={() => setQuickNoteOpen(false)}
                aria-label="Đóng"
                className="rounded-full p-1.5 text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleQuickNoteSubmit} className="mt-4 space-y-4">
              {noteError && (
                <div role="alert" className="text-xs text-terracotta bg-terracotta-soft p-2.5 rounded-xl">
                  {noteError}
                </div>
              )}
              {noteSuccess && (
                <div role="status" className="text-xs text-primary bg-primary-soft p-2.5 rounded-xl font-medium">
                  {noteSuccess}
                </div>
              )}

              <div>
                <label className="text-xs font-semibold text-foreground block mb-1">
                  Người thân *
                </label>
                <select
                  value={selectedRelativeId}
                  onChange={e => setSelectedRelativeId(e.target.value)}
                  className={`w-full rounded-2xl border ${!selectedRelativeId && noteError ? "border-terracotta" : "border-input"} bg-card p-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 sensitive-content memoha-sensitive`}
                >
                  <option value="">Chọn một người thân...</option>
                  {relatives.map(r => (
                    <option key={r.relativeId} value={r.relativeId}>
                      {r.fullName} ({r.relationshipGroup})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground block mb-1.5">
                  Hình thức tương tác
                </label>
                <div className="flex flex-wrap gap-2">
                  {["Cà phê", "Gọi điện", "Gặp mặt", "Gửi tin nhắn", "Ăn uống", "Khác"].map(type => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setInteractionType(type)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                        interactionType === type
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "bg-muted text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="quick-note" className="text-xs font-medium text-muted-foreground block mb-1">
                  Nội dung ghi chú *
                </label>
                <textarea
                  id="quick-note"
                  ref={noteInputRef}
                  value={noteContent}
                  onChange={e => setNoteContent(e.target.value)}
                  placeholder="Ví dụ: Vừa gọi điện hỏi thăm tình hình, bạn sắp chuyển nhà..."
                  rows={3}
                  className={`w-full rounded-2xl border ${!noteContent.trim() && noteError ? "border-terracotta" : "border-input"} bg-card p-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40`}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setQuickNoteOpen(false)}
                  className="rounded-full px-4 py-2 text-xs text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submittingNote}
                  className="rounded-full bg-primary px-5 py-2.5 text-xs font-medium text-primary-foreground hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary transition-all disabled:opacity-50"
                >
                  {submittingNote ? "Đang lưu..." : "Lưu lại"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
