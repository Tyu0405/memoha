"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { EventModel } from "../../../features/events/types.ts";
import { nextOccurrence } from "../../../features/calendar/occurrence.ts";

export default function EventsPage() {
  const [events, setEvents] = useState<EventModel[]>([]);
  const [remindersEnabled, setRemindersEnabled] = useState(false);
  const [reminderCounts, setReminderCounts] = useState<Record<string, { pending: number; skipped: number; sent: number }>>({});
  const [reminderMessage, setReminderMessage] = useState("");
  const [savingReminder, setSavingReminder] = useState(false);
  const [completingEvent, setCompletingEvent] = useState<string | null>(null);
  const [completedEvents, setCompletedEvents] = useState<string[]>([]);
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
    fetch("/api/settings/reminders").then(async res => {
      if (res.ok) setRemindersEnabled(Boolean((await res.json()).serviceRemindersEnabled));
    }).catch(() => {});
    fetchEvents();
  }, []);

  useEffect(() => {
    if (events.length === 0) return;
    Promise.all(events.map(async event => {
      const response = await fetch(`/api/reminders?eventId=${encodeURIComponent(event.eventId)}`);
      const data = response.ok ? await response.json() : { items: [] };
      return [event.eventId, {
        pending: data.items.filter((item: { status: string }) => item.status === "PENDING").length,
        skipped: data.items.filter((item: { status: string }) => item.status === "SKIPPED").length,
        sent: data.items.filter((item: { status: string }) => item.status === "SENT").length,
      }] as const;
    })).then(rows => setReminderCounts(Object.fromEntries(rows))).catch(() => {});
  }, [events, remindersEnabled, reminderMessage]);

  async function toggleReminders() {
    setSavingReminder(true);
    setReminderMessage("");
    try {
      const enabled = !remindersEnabled;
      const response = await fetch("/api/settings/reminders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ enabled }),
      });
      if (!response.ok) throw new Error("Không thể cập nhật cài đặt nhắc lịch.");
      setRemindersEnabled(enabled);
      setReminderMessage(enabled ? "Đã bật nhắc qua email" : "Đã tắt nhắc qua email");
    } catch {
      setReminderMessage("Chưa lưu được cài đặt. Bạn thử lại nhé.");
    } finally {
      setSavingReminder(false);
    }
  }

  async function completeEvent(event: EventModel) {
    const occurrence = nextOccurrence(event.date, new Date());
    if (!occurrence) return;
    setCompletingEvent(event.eventId);
    setError("");
    try {
      const response = await fetch(`/api/events/${event.eventId}/complete`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ occurrenceDate: occurrence.date }),
      });
      if (!response.ok) throw new Error("Không thể lưu sự kiện.");
      setCompletedEvents(current => [...current, event.eventId]);
    } catch {
      setError("Chưa lưu được sự kiện. Bạn thử lại nhé.");
    } finally {
      setCompletingEvent(null);
    }
  }

  return (
    <main className="occasion-page events-page" aria-label="Sự kiện và Dịp quan trọng">
      <header>
        <div>
          <h1>
            Dịp quan trọng & Sự kiện
          </h1>
          <p>Những ngày sinh, kỷ niệm và cuộc hẹn không thể bỏ lỡ.</p>
        </div>
        <div>
          <Link href="/">
            ← Trang chủ
          </Link>
          <Link
            href="/events/new"
          >
            Tạo sự kiện mới
          </Link>
        </div>
      </header>

      {error && <p role="alert">{error}</p>}

      <section className="event-reminders" aria-label="Nhắc lịch qua email">
        <div>
          <strong>{remindersEnabled ? "Nhắc qua email đang bật" : "Nhắc qua email đang tắt"}</strong>
          <p>Nhắc nhẹ trước dịp 14, 7 và 1 ngày. Bạn có thể đổi lựa chọn bất cứ lúc nào.</p>
          {reminderMessage && <span role="status">{reminderMessage}</span>}
        </div>
        <button type="button" onClick={toggleReminders} disabled={savingReminder} aria-pressed={remindersEnabled}>
          {savingReminder ? "Đang lưu…" : remindersEnabled ? "Tắt nhắc qua email" : "Bật nhắc qua email"}
        </button>
      </section>

      {loading ? (
        <p>Đang tải sự kiện…</p>
      ) : events.length === 0 ? (
        <section>
          <h2>
            Chưa có sự kiện nào
          </h2>
          <p>
            Tạo sự kiện ngày sinh, ngày kỉ niệm âm/dương để nhận nhắc nhở đúng lúc.
          </p>
          <Link
            href="/events/new"
          >
            Tạo sự kiện đầu tiên
          </Link>
        </section>
      ) : (
        <ul className="occasion-list">
          {events.map(event => {
            const next = nextOccurrence(event.date, new Date());
            return (
              <li
                key={event.eventId}
              >
                <div>
                  <div>
                    <h3 className="memoha-sensitive">
                      {event.title}
                    </h3>
                    <span className="occasion-kind">
                      {event.eventType}
                    </span>
                    <span>
                      {event.date.recurrenceType === "ONE_TIME" && `Một lần (${event.date.solarDate})`}
                      {event.date.recurrenceType === "SOLAR_ANNUAL" && `Hằng năm dương lịch (${event.date.solarDay}/${event.date.solarMonth})`}
                      {event.date.recurrenceType === "LUNAR_ANNUAL" && `Hằng năm âm lịch (${event.date.lunarDay}/${event.date.lunarMonth}${event.date.lunarIsLeapMonth ? " nhuận" : ""})`}
                    </span>
                  </div>
                  {next && (
                    <div>
                      <span>Lần tới:</span>
                      <strong>
                        {new Date(next.date).toLocaleDateString("vi-VN")}
                      </strong>
                      {next.fallback !== "NONE" && (
                        <span>
                          ({next.fallback === "SOLAR_FEB_29" && "29/2 chuyển sang 28/2"}
                          {next.fallback === "LUNAR_DAY_30" && "Tháng 29 ngày chuyển sang ngày 29"}
                          {next.fallback === "LUNAR_LEAP_MONTH" && "Năm không nhuận chuyển sang tháng thường"})
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {event.participants.length > 0 && (
                  <div>
                    <strong>Người liên quan: </strong>
                    {event.participants.map(p => (
                      <Link
                        key={p.relativeId}
                        href={`/relationships/${p.relativeId}`}
                      >
                        <span className="memoha-sensitive">{p.fullName}{p.nickname ? ` (${p.nickname})` : ""}</span>
                      </Link>
                    ))}
                  </div>
                )}
                {(remindersEnabled || reminderCounts[event.eventId]) && <p>
                  {reminderCounts[event.eventId] === undefined ? "Đang xem lịch nhắc…" : <>
                    {reminderCounts[event.eventId].pending > 0 && <span className="reminder-count">{reminderCounts[event.eventId].pending} mốc nhắc đang chờ</span>}
                    {reminderCounts[event.eventId].sent > 0 && <span className="reminder-count">{reminderCounts[event.eventId].sent} email đã gửi</span>}
                    {reminderCounts[event.eventId].skipped > 0 && <span className="reminder-count">{reminderCounts[event.eventId].skipped} mốc đã tạm dừng</span>}
                    {reminderCounts[event.eventId].pending + reminderCounts[event.eventId].sent + reminderCounts[event.eventId].skipped === 0 && <span>Chưa có mốc nhắc</span>}
                  </>}
                </p>}
                <button type="button" disabled={completingEvent !== null || !next || completedEvents.includes(event.eventId)} onClick={() => completeEvent(event)}>
                  {completingEvent === event.eventId ? "Đang lưu…" : completedEvents.includes(event.eventId) ? "Đã lưu vào dòng thời gian" : "Đánh dấu đã diễn ra"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
