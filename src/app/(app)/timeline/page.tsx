"use client";

import Link from "next/link";
import { useEffect, useState, useMemo, useCallback } from "react";
import {
  Phone,
  MessageSquare,
  Coffee,
  Calendar,
  Sparkles,
  Users,
  ChevronLeft,
  ChevronRight,
  Clock,
  Sprout,
  ArrowLeft,
} from "lucide-react";
import type { TimelineItem } from "../../../features/timeline/types.ts";
import type { Relative } from "../../../features/relationships/types.ts";

function getInteractionType(type: string) {
  const t = (type || "").toUpperCase();
  if (t === "CALL" || t.includes("GỌI") || t.includes("PHONE")) {
    return { label: "Gọi điện", Icon: Phone };
  }
  if (t === "MESSAGE" || t.includes("NHẮN") || t.includes("TIN")) {
    return { label: "Nhắn tin", Icon: MessageSquare };
  }
  if (t === "MEET" || t.includes("GẶP") || t.includes("CÀ PHÊ") || t.includes("ĂN")) {
    return { label: "Gặp mặt", Icon: Coffee };
  }
  if (t === "EVENT" || t.includes("SINH NHẬT") || t.includes("DỊP") || t.includes("KỶ NIỆM")) {
    return { label: type || "Sự kiện", Icon: Calendar };
  }
  return { label: type || "Ghi nhớ", Icon: Sparkles };
}

function formatCardDate(val: Date | string) {
  const d = typeof val === "string" ? new Date(val) : val;
  if (isNaN(d.getTime())) return String(val);
  const day = d.getDate();
  const month = d.getMonth() + 1;
  const year = d.getFullYear();
  return `${day} thg ${month}, ${year}`;
}

export default function TimelinePage() {
  const [items, setItems] = useState<TimelineItem[]>([]);
  const [relatives, setRelatives] = useState<Relative[]>([]);
  const [selectedRelativeId, setSelectedRelativeId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [currentMonth, setCurrentMonth] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  // Load relatives for filter dropdown
  useEffect(() => {
    async function loadRelatives() {
      try {
        const res = await fetch("/api/relatives");
        if (res.ok) {
          const data = await res.json();
          setRelatives(data.items || []);
        }
      } catch {
        // Handled silently
      }
    }
    void loadRelatives();
  }, []);

  const loadTimeline = useCallback(async (relativeId?: string) => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();
      if (relativeId) params.set("relativeId", relativeId);
      params.set("limit", "50");

      const res = await fetch(`/api/timeline?${params.toString()}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Không thể tải dòng thời gian kỷ niệm.");
      }
      const data = await res.json();
      const validItems = (data.items || []).filter(
        (item: TimelineItem) =>
          item.source === "EVENT" ||
          (item.source === "INTERACTION" &&
            new Date(item.occurredAtUtc).getTime() <= Date.now())
      );

      setItems(validItems);


    } catch (err: any) {
      setError(err?.message || "Lỗi kết nối");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTimeline(selectedRelativeId || undefined);
  }, [selectedRelativeId, loadTimeline]);

  const handlePrevMonth = () => {
    setCurrentMonth(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  // Filter items client-side by currentMonth
  const monthItems = useMemo(() => {
    return items.filter(item => {
      const d = new Date(item.occurredAtUtc);
      if (isNaN(d.getTime())) return false;
      return (
        d.getFullYear() === currentMonth.getFullYear() &&
        d.getMonth() === currentMonth.getMonth()
      );
    });
  }, [items, currentMonth]);

  const nowTime = Date.now();

  return (
    <div className="memory-page">
      <div className="memory-content">
        {/* 1. STICKY HEADER */}
        <header className="memory-header">
          <Link
            className="memory-mobile-back text-sm text-primary inline-flex items-center gap-1 md:hidden"
            href="/home"
          >
            <ArrowLeft className="w-4 h-4" /> Memoha
          </Link>

          <div className="memory-heading-row">
            <div>
              <p className="memory-eyebrow">Ký ức</p>
              <h1 className="memory-title">
                <span className="sr-only">Dòng thời gian · </span>Sợi chỉ nối những ngày thương
              </h1>
              <p className="memory-subtitle">
                Phía trên là điều sắp đến, phía dưới là điều đã qua.
              </p>
            </div>

            {/* Controls: Month Switcher & Person Filter */}
            <div className="memory-filters">
              <div className="memory-month" role="group" aria-label="Lọc theo tháng">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  className="memo-button memo-button-ghost memo-button-icon h-7 w-7 md:h-8 md:w-8 rounded-full flex items-center justify-center text-foreground hover:bg-background/80 transition-colors"
                  aria-label="Tháng trước"
                  title="Tháng trước"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="memory-month-label" aria-live="polite">
                  Tháng {currentMonth.getMonth() + 1}, {currentMonth.getFullYear()}
                </span>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  className="memo-button memo-button-ghost memo-button-icon h-7 w-7 md:h-8 md:w-8 rounded-full flex items-center justify-center text-foreground hover:bg-background/80 transition-colors"
                  aria-label="Tháng sau"
                  title="Tháng sau"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <select
                className="memory-person-filter"
                aria-label="Lọc theo người thân"
                value={selectedRelativeId}
                onChange={e => setSelectedRelativeId(e.target.value)}
              >
                <option value="">Tất cả người thân</option>
                {relatives.map(r => (
                  <option key={r.relativeId} value={r.relativeId}>
                    {r.fullName}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </header>

        {/* Error message */}
        {error && (
          <div
            role="alert"
            className="my-6 rounded-2xl bg-terracotta-soft/70 border border-terracotta/30 p-4 text-xs text-terracotta flex items-center justify-between max-w-xl mx-auto"
          >
            <span>Không thể tải dòng thời gian kỷ niệm. Vui lòng kiểm tra kết nối.</span>
            <button
              type="button"
              onClick={() => loadTimeline(selectedRelativeId)}
              className="underline font-semibold hover:text-destructive ml-4"
            >
              Thử lại
            </button>
          </div>
        )}

        {/* 2. TIMELINE STATES */}
        {loading ? (
          <div className="memory-timeline space-y-8 py-8" aria-label="Đang tải dòng thời gian">
            {[1, 2, 3].map(n => (
              <div key={n} className="memory-row">
                <svg
                  className="memory-thread"
                  viewBox="0 0 84 235"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path d="M42 0 Q34 24 42 49 T42 117.5 T42 186 T42 235" />
                </svg>
                <span className="memory-node bg-secondary/60 animate-pulse" aria-hidden="true" />
                <div
                  className={`memory-card bg-card/60 animate-pulse border-border/40 ${
                    n % 2 === 0 ? "md:col-start-3" : "md:col-start-1"
                  }`}
                >
                  <div className="h-3 w-20 bg-muted rounded-full mb-3" />
                  <div className="h-5 w-32 bg-muted rounded mb-3" />
                  <div className="h-3.5 w-48 bg-muted/60 rounded mb-2" />
                  <div className="h-3.5 w-36 bg-muted/60 rounded mb-4" />
                  <div className="h-5 w-24 bg-muted/80 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          /* Scenario: No memories in account */
          <section
            aria-labelledby="empty-timeline-heading"
            className="rounded-3xl bg-card p-12 text-center border border-border/50 max-w-lg mx-auto my-12 shadow-soft"
          >
            <Sprout className="h-10 w-10 text-primary/70 mx-auto mb-3" />
            <h2 id="empty-timeline-heading" className="text-sm font-semibold text-foreground">
              Chưa có tương tác nào được ghi nhận
            </h2>
            <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
              Chưa có khoảnh khắc nào được lưu lại. Hãy ghi lại một chút nhớ từ Trang chủ!
            </p>
            <Link
              href="/home"
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors shadow-sm"
            >
              Về Dashboard
            </Link>
          </section>
        ) : monthItems.length === 0 ? (
          /* Scenario: No memories in selected month */
          <section
            aria-label="Không có ký ức trong tháng"
            className="rounded-3xl bg-card p-12 text-center border border-border/50 max-w-lg mx-auto my-12 shadow-soft"
          >
            <Clock className="h-10 w-10 text-primary/70 mx-auto mb-3" />
            <h2 className="text-sm font-semibold text-foreground">
              Chưa có khoảnh khắc nào trong Tháng {currentMonth.getMonth() + 1}, {currentMonth.getFullYear()}.
            </h2>
            <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
              Hãy ghi lại một cuộc gọi, tin nhắn hay lần gặp mặt để lưu giữ từng sợi nhớ yêu thương.
            </p>
            {items.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const firstDate = new Date(items[0].occurredAtUtc);
                  if (!isNaN(firstDate.getTime())) {
                    setCurrentMonth(new Date(firstDate.getFullYear(), firstDate.getMonth(), 1));
                  }
                }}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-primary/10 border border-primary/20 px-4 py-2 text-xs font-medium text-primary hover:bg-primary/20 transition-colors"
              >
                Xem tháng có ký ức gần nhất ({formatCardDate(items[0].occurredAtUtc)})
              </button>
            )}
          </section>
        ) : (
          /* 3. ZIGZAG TIMELINE STREAM */
          <section
            aria-label="Danh sách tương tác"
            className="memory-timeline"
          >
            {monthItems.map((item, index) => {
              const itemTime = new Date(item.occurredAtUtc).getTime();
              const isUpcoming = itemTime > nowTime;
              const { label: displayType, Icon: TypeIcon } = getInteractionType(item.type);
              const rel = relatives.find(r => r.relativeId === item.relativeId);
              const relativeName = item.relativeName || rel?.fullName || "người thương";
              const relativeId = item.relativeId || rel?.relativeId || "";

              return (
                <div key={item.id || (item as any).interactionId || (item as any).eventId || `timeline-item-${index}`} className="memory-row" data-reveal="visible">
                  {/* Organic S-Curve Bézier Segment */}
                  <svg
                    className="memory-thread"
                    viewBox="0 0 84 235"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path d="M42 0 Q34 24 42 49 T42 117.5 T42 186 T42 235" />
                  </svg>

                  {/* Circular Node with Type Icon */}
                  <span className="memory-node" aria-hidden="true">
                    <TypeIcon className="w-3.5 h-3.5 text-secondary-foreground" />
                  </span>

                  {/* Memory Card */}
                  <article className="memory-card">
                    {/* Meta header: Status + Time */}
                    <div className="memory-meta">
                      <span
                        className={`memory-status ${
                          isUpcoming ? "memory-status-upcoming" : ""
                        }`}
                      >
                        {isUpcoming ? "Sắp tới" : "Đã qua"}
                      </span>
                      <time dateTime={new Date(item.occurredAtUtc).toISOString()}>
                        {formatCardDate(item.occurredAtUtc)}
                      </time>
                    </div>

                    {/* Card Title */}
                    <h2 className="memory-card-title">
                      <TypeIcon className="w-[17px] h-[17px]" />
                      <span>{displayType}</span>
                    </h2>

                    {/* Note content */}
                    {item.note && (
                      <p className="memory-description sensitive-content memoha-sensitive">
                        {item.note}
                      </p>
                    )}

                    {/* Relative Badge */}
                    <span className="memory-badge">
                      <Users className="w-3 h-3" />
                      <span>cùng </span>
                      {relativeId ? (
                        <Link
                          href={`/relationships?id=${relativeId}`}
                          className="sensitive-content memoha-sensitive font-medium hover:underline"
                        >
                          {relativeName}
                        </Link>
                      ) : (
                        <span className="sensitive-content memoha-sensitive font-medium">
                          {relativeName}
                        </span>
                      )}
                    </span>
                  </article>
                </div>
              );
            })}
          </section>
        )}
      </div>
    </div>
  );
}
