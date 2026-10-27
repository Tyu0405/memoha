"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { EventModel } from "../../../features/events/types.ts";
import { nextOccurrence } from "../../../features/calendar/occurrence.ts";

export default function EventsPage() {
  const [events, setEvents] = useState<EventModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function fetchEvents() {
      try {
        const res = await fetch("/api/events");
        if (res.ok) {
          const data = await res.json();
          setEvents(data.events || []);
        } else {
          setError("Không thể tải danh sách sự kiện.");
        }
      } catch {
        setError("Lỗi kết nối.");
      } finally {
        setLoading(false);
      }
    }
    fetchEvents();
  }, []);

  return (
    <main aria-label="Sự kiện và Dịp quan trọng" style={{ maxWidth: "800px", margin: "0 auto", padding: "1.5rem" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "2rem", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <h1 style={{ fontSize: "1.85rem", color: "var(--charcoal, #2C3531)", margin: "0 0 0.25rem" }}>
            Dịp quan trọng & Sự kiện
          </h1>
          <p style={{ margin: 0, color: "#666" }}>Những ngày sinh, kỷ niệm và cuộc hẹn không thể bỏ lỡ.</p>
        </div>
        <div style={{ display: "flex", gap: "1rem", alignItems: "center" }}>
          <Link href="/" style={{ color: "var(--sage-deep, #3A4F40)", textDecoration: "none", fontWeight: 500 }}>
            ← Trang chủ
          </Link>
          <Link
            href="/events/new"
            style={{
              backgroundColor: "var(--sage-deep, #3A4F40)",
              color: "#FAF8F5",
              padding: "0.5rem 1rem",
              borderRadius: "0.375rem",
              textDecoration: "none",
              fontWeight: 500,
            }}
          >
            + Tạo sự kiện mới
          </Link>
        </div>
      </header>

      {error && <p role="alert" style={{ color: "var(--terracotta, #8A4635)" }}>{error}</p>}

      {loading ? (
        <p style={{ color: "#666" }}>Đang tải sự kiện…</p>
      ) : events.length === 0 ? (
        <section style={{ backgroundColor: "#FAF8F5", border: "1px solid #EBF2ED", borderRadius: "0.75rem", padding: "2.5rem 1.5rem", textAlign: "center" }}>
          <h2 style={{ fontSize: "1.2rem", color: "var(--charcoal, #2C3531)", margin: "0 0 0.5rem" }}>
            Chưa có sự kiện nào
          </h2>
          <p style={{ color: "#666", margin: "0 0 1.25rem" }}>
            Tạo sự kiện ngày sinh, ngày kỉ niệm âm/dương để nhận nhắc nhở đúng lúc.
          </p>
          <Link
            href="/events/new"
            style={{
              backgroundColor: "var(--sage-deep, #3A4F40)",
              color: "#FAF8F5",
              padding: "0.5rem 1.25rem",
              borderRadius: "0.375rem",
              textDecoration: "none",
              fontWeight: 500,
              display: "inline-block",
            }}
          >
            Tạo sự kiện đầu tiên
          </Link>
        </section>
      ) : (
        <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "1rem" }}>
          {events.map(event => {
            const next = nextOccurrence(event.date, new Date());
            return (
              <li
                key={event.eventId}
                style={{
                  backgroundColor: "#fff",
                  border: "1px solid #EBF2ED",
                  borderRadius: "0.5rem",
                  padding: "1.25rem",
                  boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.5rem", flexWrap: "wrap", gap: "0.5rem" }}>
                  <div>
                    <h3 style={{ margin: "0 0 0.25rem", fontSize: "1.15rem", color: "var(--charcoal, #2C3531)" }}>
                      {event.title}
                    </h3>
                    <span
                      style={{
                        backgroundColor: "#EBF2ED",
                        color: "var(--sage-deep, #3A4F40)",
                        padding: "0.15rem 0.5rem",
                        borderRadius: "0.25rem",
                        fontSize: "0.8rem",
                        fontWeight: 500,
                      }}
                    >
                      {event.eventType}
                    </span>
                    <span style={{ fontSize: "0.85rem", color: "#666", marginLeft: "0.75rem" }}>
                      {event.date.recurrenceType === "ONE_TIME" && `Một lần (${event.date.solarDate})`}
                      {event.date.recurrenceType === "SOLAR_ANNUAL" && `Hằng năm dương lịch (${event.date.solarDay}/${event.date.solarMonth})`}
                      {event.date.recurrenceType === "LUNAR_ANNUAL" && `Hằng năm âm lịch (${event.date.lunarDay}/${event.date.lunarMonth}${event.date.lunarIsLeapMonth ? " nhuận" : ""})`}
                    </span>
                  </div>
                  {next && (
                    <div style={{ textAlign: "right" }}>
                      <span style={{ fontSize: "0.85rem", color: "#888", display: "block" }}>Lần tới:</span>
                      <strong style={{ color: "var(--sage-deep, #3A4F40)", fontSize: "1.05rem" }}>
                        {new Date(next.date).toLocaleDateString("vi-VN")}
                      </strong>
                      {next.fallback !== "NONE" && (
                        <span style={{ display: "block", fontSize: "0.75rem", color: "var(--terracotta, #8A4635)" }}>
                          ({next.fallback === "SOLAR_FEB_29" && "29/2 chuyển sang 28/2"}
                          {next.fallback === "LUNAR_DAY_30" && "Tháng 29 ngày chuyển sang ngày 29"}
                          {next.fallback === "LUNAR_LEAP_MONTH" && "Năm không nhuận chuyển sang tháng thường"})
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {event.participants.length > 0 && (
                  <div style={{ marginTop: "0.75rem", fontSize: "0.85rem", color: "#555" }}>
                    <strong>Người liên quan: </strong>
                    {event.participants.map(p => (
                      <Link
                        key={p.relativeId}
                        href={`/relationships/${p.relativeId}`}
                        style={{ color: "var(--sage-deep, #3A4F40)", textDecoration: "none", marginRight: "0.5rem", fontWeight: 500 }}
                      >
                        {p.fullName}{p.nickname ? ` (${p.nickname})` : ""}
                      </Link>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
