"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import type { Relative } from "../../../../features/relationships/types.ts";
import type { RelativeTag } from "../../../../features/relationships/tags.ts";
import type { RecurrenceType } from "../../../../features/calendar/types.ts";

export default function NewEventPage() {
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [eventType, setEventType] = useState("BIRTHDAY");
  const [recurrenceType, setRecurrenceType] = useState<RecurrenceType>("SOLAR_ANNUAL");

  // Date inputs
  const [solarDate, setSolarDate] = useState("");
  const [solarMonth, setSolarMonth] = useState(1);
  const [solarDay, setSolarDay] = useState(1);
  const [lunarMonth, setLunarMonth] = useState(1);
  const [lunarDay, setLunarDay] = useState(1);
  const [lunarIsLeapMonth, setLunarIsLeapMonth] = useState(false);
  const [location, setLocation] = useState("");

  // Relatives and Taboo tags
  const [relatives, setRelatives] = useState<Relative[]>([]);
  const [selectedRelativeIds, setSelectedRelativeIds] = useState<string[]>([]);
  const [relativeTagsMap, setRelativeTagsMap] = useState<Record<string, RelativeTag[]>>({});

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadRelatives() {
      try {
        const res = await fetch("/api/relatives");
        if (res.ok) {
          const data = await res.json();
          setRelatives(data.items || []);
        }
      } catch {
        // Silently handled
      }
    }
    loadRelatives();
  }, []);

  // When a relative is toggled, if we haven't loaded their tags, load them
  async function toggleRelative(relativeId: string) {
    const isSelected = selectedRelativeIds.includes(relativeId);
    const nextSelected = isSelected
      ? selectedRelativeIds.filter(id => id !== relativeId)
      : [...selectedRelativeIds, relativeId];

    setSelectedRelativeIds(nextSelected);

    if (!isSelected && !relativeTagsMap[relativeId]) {
      try {
        const res = await fetch(`/api/relatives/${relativeId}/tags`);
        if (res.ok) {
          const data = await res.json();
          setRelativeTagsMap(prev => ({ ...prev, [relativeId]: data.items || [] }));
        }
      } catch {
        // Silently handled
      }
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Vui lòng nhập tên sự kiện.");
      return;
    }

    setSubmitting(true);
    setError("");

    let datePayload: any;
    if (recurrenceType === "ONE_TIME") {
      if (!solarDate) {
        setError("Vui lòng chọn ngày diễn ra.");
        setSubmitting(false);
        return;
      }
      datePayload = { recurrenceType: "ONE_TIME", solarDate };
    } else if (recurrenceType === "SOLAR_ANNUAL") {
      datePayload = { recurrenceType: "SOLAR_ANNUAL", solarMonth: Number(solarMonth), solarDay: Number(solarDay) };
    } else {
      datePayload = {
        recurrenceType: "LUNAR_ANNUAL",
        lunarMonth: Number(lunarMonth),
        lunarDay: Number(lunarDay),
        lunarIsLeapMonth,
      };
    }

    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title,
          eventType,
          date: datePayload,
          location: location.trim() || null,
          participantRelativeIds: selectedRelativeIds,
        }),
      });

      if (res.ok) {
        router.push("/events");
      } else {
        const data = await res.json();
        setError(data.message || "Không thể tạo sự kiện.");
      }
    } catch {
      setError("Lỗi kết nối khi tạo sự kiện.");
    } finally {
      setSubmitting(false);
    }
  }

  // Collect all TABOO tags for selected participants
  const selectedTaboos = selectedRelativeIds.flatMap(id => {
    const r = relatives.find(rel => rel.relativeId === id);
    const tags = relativeTagsMap[id] || [];
    const taboos = tags.filter(t => t.tagType === "TABOO");
    return taboos.map(t => ({ relativeName: r?.fullName || "", tagText: t.tagText }));
  });

  return (
    <main className="occasion-page event-form-page" aria-label="Tạo sự kiện mới">
      <nav>
        <Link href="/events">
          ← Danh sách sự kiện
        </Link>
      </nav>

      <h1>
        Thêm dịp quan trọng mới
      </h1>

      {error && <p role="alert">{error}</p>}

      <form className="occasion-form" onSubmit={handleSubmit}>
        <div>
          <label htmlFor="event-title">
            Tên sự kiện *
          </label>
          <input
            id="event-title"
            value={title}
            onChange={e => setTitle(e.target.value)}
            required
            placeholder="Ví dụ: Sinh nhật Mẹ, Kỷ niệm ngày cưới…"
          />
        </div>

        <div>
          <div>
            <label htmlFor="event-type"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" role="img" aria-label="Dịp quan trọng"><rect x="4" y="5" width="16" height="16" rx="2" stroke="currentColor" strokeWidth="1.5"/><path d="M8 3v4m8-4v4M4 11h16m-11 5h6" stroke="currentColor" strokeWidth="1.5"/></svg>
              Loại sự kiện
            </label>
            <select
              id="event-type"
              value={eventType}
              onChange={e => setEventType(e.target.value)}
            >
              <option value="BIRTHDAY">Sinh nhật</option>
              <option value="ANNIVERSARY">Kỷ niệm</option>
              <option value="MEETING">Cuộc hẹn</option>
              <option value="HOLIDAY">Lễ Tết / Dịp truyền thống</option>
              <option value="OTHER">Khác</option>
            </select>
          </div>

          <div>
            <label htmlFor="recurrence-type">
              Hình thức lặp
            </label>
            <select
              id="recurrence-type"
              value={recurrenceType}
              onChange={e => setRecurrenceType(e.target.value as RecurrenceType)}
            >
              <option value="SOLAR_ANNUAL">Hằng năm (Dương lịch)</option>
              <option value="LUNAR_ANNUAL">Hằng năm (Âm lịch Việt Nam)</option>
              <option value="ONE_TIME">Chỉ một lần</option>
            </select>
          </div>
        </div>

        {/* Date fields depending on recurrence */}
        <div>
          {recurrenceType === "ONE_TIME" && (
            <div>
              <label htmlFor="solar-date">
                Ngày diễn ra (Dương lịch) *
              </label>
              <input
                id="solar-date"
                type="date"
                value={solarDate}
                onChange={e => setSolarDate(e.target.value)}
                required
              />
            </div>
          )}

          {recurrenceType === "SOLAR_ANNUAL" && (
            <div>
              <div>
                <label htmlFor="solar-day">Ngày</label>
                <input
                  id="solar-day"
                  type="number"
                  min={1}
                  max={31}
                  value={solarDay}
                  onChange={e => setSolarDay(Number(e.target.value))}
                />
              </div>
              <div>
                <label htmlFor="solar-month">Tháng</label>
                <input
                  id="solar-month"
                  type="number"
                  min={1}
                  max={12}
                  value={solarMonth}
                  onChange={e => setSolarMonth(Number(e.target.value))}
                />
              </div>
              <p className="recurrence-help">
                (Ví dụ: Ngày 29 tháng 2 sẽ tự động chuyển sang 28/2 trong năm không nhuận)
              </p>
            </div>
          )}

          {recurrenceType === "LUNAR_ANNUAL" && (
            <div>
              <div>
                <div>
                  <label htmlFor="lunar-day">Ngày âm</label>
                  <input
                    id="lunar-day"
                    type="number"
                    min={1}
                    max={30}
                    value={lunarDay}
                    onChange={e => setLunarDay(Number(e.target.value))}
                  />
                </div>
                <div>
                  <label htmlFor="lunar-month">Tháng âm</label>
                  <input
                    id="lunar-month"
                    type="number"
                    min={1}
                    max={12}
                    value={lunarMonth}
                    onChange={e => setLunarMonth(Number(e.target.value))}
                  />
                </div>
              </div>
              <label>
                <input
                  type="checkbox"
                  checked={lunarIsLeapMonth}
                  onChange={e => setLunarIsLeapMonth(e.target.checked)}
                />
                Đây là tháng nhuận âm lịch
              </label>
              <p className="recurrence-help">Tháng chỉ có 29 ngày: ngày 30 chuyển sang ngày 29.</p>
              <p className="recurrence-help">Năm không có tháng nhuận tương ứng: dùng tháng thường cùng số.</p>
            </div>
          )}
        </div>

        {/* Participants selection */}
        <div>
          <label>
            Người thân liên quan (tùy chọn)
          </label>
          {relatives.length === 0 ? (
            <p>Chưa có người thân nào trong danh bạ.</p>
          ) : (
            <div>
              {relatives.map(r => {
                const checked = selectedRelativeIds.includes(r.relativeId);
                return (
                  <button
                    key={r.relativeId}
                    type="button"
                    aria-pressed={checked}
                    onClick={() => toggleRelative(r.relativeId)}
                  >
                    <span className="memoha-sensitive">{r.fullName}</span> ({r.relationshipGroup})
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Taboo notice for selected participants */}
        {selectedTaboos.length > 0 && (
          <section className="relationship-tags relationship-taboo" aria-labelledby="taboo-warning">
            <h2 id="taboo-warning">
              Lưu ý điều kiêng kỵ của người tham gia (chỉ hiển thị cho bạn):
            </h2>
            <ul>
              {selectedTaboos.map((t, idx) => (
                <li key={idx}>
                  <strong className="memoha-sensitive">{t.relativeName}:</strong> <span className="memoha-sensitive">{t.tagText}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div>
          <label htmlFor="event-location">
            Địa điểm / Ghi chú địa điểm (tùy chọn)
          </label>
          <input
            id="event-location"
            value={location}
            onChange={e => setLocation(e.target.value)}
            placeholder="Ví dụ: Nhà Bố Mẹ, Quán Sen Tây Hồ…"
          />
        </div>

        <button
          type="submit"
          disabled={submitting || !title.trim()}
        >
          {submitting ? "Đang lưu…" : "Lưu dịp quan trọng"}
        </button>
      </form>
    </main>
  );
}
