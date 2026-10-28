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
    <main aria-label="Tạo sự kiện mới" style={{ maxWidth: "650px", margin: "0 auto", padding: "1.5rem" }}>
      <nav style={{ marginBottom: "1.5rem" }}>
        <Link href="/events" style={{ color: "var(--sage-deep, #3A4F40)", textDecoration: "none", fontWeight: 500 }}>
          ← Danh sách sự kiện
        </Link>
      </nav>

      <h1 style={{ fontSize: "1.75rem", color: "var(--charcoal, #2C3531)", marginBottom: "1.5rem" }}>
        Thêm dịp quan trọng mới
      </h1>

      {error && <p role="alert" style={{ color: "var(--terracotta, #8A4635)", marginBottom: "1rem" }}>{error}</p>}

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
        <div>
          <label htmlFor="event-title" style={{ display: "block", marginBottom: "0.25rem", fontWeight: 500, fontSize: "0.9rem" }}>
            Tên sự kiện *
          </label>
          <input
            id="event-title"
            value={title}
            onChange={e => setTitle(e.target.value)}
            required
            placeholder="Ví dụ: Sinh nhật Mẹ, Kỷ niệm ngày cưới…"
            style={{ width: "100%", padding: "0.6rem", borderRadius: "0.375rem", border: "1px solid #ccc", boxSizing: "border-box" }}
          />
        </div>

        <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: "200px" }}>
            <label htmlFor="event-type" style={{ display: "block", marginBottom: "0.25rem", fontWeight: 500, fontSize: "0.9rem" }}>
              Loại sự kiện
            </label>
            <select
              id="event-type"
              value={eventType}
              onChange={e => setEventType(e.target.value)}
              style={{ width: "100%", padding: "0.55rem", borderRadius: "0.375rem", border: "1px solid #ccc", backgroundColor: "#fff" }}
            >
              <option value="BIRTHDAY">🎂 Sinh nhật</option>
              <option value="ANNIVERSARY">💍 Kỷ niệm</option>
              <option value="MEETING">🤝 Cuộc hẹn</option>
              <option value="HOLIDAY">🌸 Lễ Tết / Dịp truyền thống</option>
              <option value="OTHER">📝 Khác</option>
            </select>
          </div>

          <div style={{ flex: 1, minWidth: "200px" }}>
            <label htmlFor="recurrence-type" style={{ display: "block", marginBottom: "0.25rem", fontWeight: 500, fontSize: "0.9rem" }}>
              Hình thức lặp
            </label>
            <select
              id="recurrence-type"
              value={recurrenceType}
              onChange={e => setRecurrenceType(e.target.value as RecurrenceType)}
              style={{ width: "100%", padding: "0.55rem", borderRadius: "0.375rem", border: "1px solid #ccc", backgroundColor: "#fff" }}
            >
              <option value="SOLAR_ANNUAL">Hằng năm (Dương lịch)</option>
              <option value="LUNAR_ANNUAL">Hằng năm (Âm lịch Việt Nam)</option>
              <option value="ONE_TIME">Chỉ một lần</option>
            </select>
          </div>
        </div>

        {/* Date fields depending on recurrence */}
        <div style={{ backgroundColor: "#FAF8F5", padding: "1rem", borderRadius: "0.5rem", border: "1px solid #EBF2ED" }}>
          {recurrenceType === "ONE_TIME" && (
            <div>
              <label htmlFor="solar-date" style={{ display: "block", marginBottom: "0.25rem", fontWeight: 500, fontSize: "0.9rem" }}>
                Ngày diễn ra (Dương lịch) *
              </label>
              <input
                id="solar-date"
                type="date"
                value={solarDate}
                onChange={e => setSolarDate(e.target.value)}
                required
                style={{ padding: "0.5rem", borderRadius: "0.375rem", border: "1px solid #ccc" }}
              />
            </div>
          )}

          {recurrenceType === "SOLAR_ANNUAL" && (
            <div style={{ display: "flex", gap: "1rem", alignItems: "center" }}>
              <div>
                <label htmlFor="solar-day" style={{ display: "block", marginBottom: "0.25rem", fontSize: "0.85rem" }}>Ngày</label>
                <input
                  id="solar-day"
                  type="number"
                  min={1}
                  max={31}
                  value={solarDay}
                  onChange={e => setSolarDay(Number(e.target.value))}
                  style={{ width: "80px", padding: "0.5rem", borderRadius: "0.375rem", border: "1px solid #ccc" }}
                />
              </div>
              <div>
                <label htmlFor="solar-month" style={{ display: "block", marginBottom: "0.25rem", fontSize: "0.85rem" }}>Tháng</label>
                <input
                  id="solar-month"
                  type="number"
                  min={1}
                  max={12}
                  value={solarMonth}
                  onChange={e => setSolarMonth(Number(e.target.value))}
                  style={{ width: "80px", padding: "0.5rem", borderRadius: "0.375rem", border: "1px solid #ccc" }}
                />
              </div>
              <span style={{ fontSize: "0.85rem", color: "#666", alignSelf: "flex-end", marginBottom: "0.5rem" }}>
                (Ví dụ: Ngày 29 tháng 2 sẽ tự động chuyển sang 28/2 trong năm không nhuận)
              </span>
            </div>
          )}

          {recurrenceType === "LUNAR_ANNUAL" && (
            <div>
              <div style={{ display: "flex", gap: "1rem", alignItems: "center", marginBottom: "0.75rem" }}>
                <div>
                  <label htmlFor="lunar-day" style={{ display: "block", marginBottom: "0.25rem", fontSize: "0.85rem" }}>Ngày âm</label>
                  <input
                    id="lunar-day"
                    type="number"
                    min={1}
                    max={30}
                    value={lunarDay}
                    onChange={e => setLunarDay(Number(e.target.value))}
                    style={{ width: "80px", padding: "0.5rem", borderRadius: "0.375rem", border: "1px solid #ccc" }}
                  />
                </div>
                <div>
                  <label htmlFor="lunar-month" style={{ display: "block", marginBottom: "0.25rem", fontSize: "0.85rem" }}>Tháng âm</label>
                  <input
                    id="lunar-month"
                    type="number"
                    min={1}
                    max={12}
                    value={lunarMonth}
                    onChange={e => setLunarMonth(Number(e.target.value))}
                    style={{ width: "80px", padding: "0.5rem", borderRadius: "0.375rem", border: "1px solid #ccc" }}
                  />
                </div>
              </div>
              <label style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", fontSize: "0.85rem", color: "#444" }}>
                <input
                  type="checkbox"
                  checked={lunarIsLeapMonth}
                  onChange={e => setLunarIsLeapMonth(e.target.checked)}
                />
                Đây là tháng nhuận âm lịch
              </label>
            </div>
          )}
        </div>

        {/* Participants selection */}
        <div>
          <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 500, fontSize: "0.9rem" }}>
            Người thân liên quan (tùy chọn)
          </label>
          {relatives.length === 0 ? (
            <p style={{ fontSize: "0.85rem", color: "#6B726E" }}>Chưa có người thân nào trong danh bạ.</p>
          ) : (
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              {relatives.map(r => {
                const checked = selectedRelativeIds.includes(r.relativeId);
                return (
                  <button
                    key={r.relativeId}
                    type="button"
                    onClick={() => toggleRelative(r.relativeId)}
                    style={{
                      backgroundColor: checked ? "var(--sage-deep, #3A4F40)" : "#fff",
                      color: checked ? "#FAF8F5" : "var(--charcoal, #2C3531)",
                      border: "1px solid",
                      borderColor: checked ? "var(--sage-deep, #3A4F40)" : "#ccc",
                      padding: "0.4rem 0.8rem",
                      borderRadius: "1rem",
                      fontSize: "0.85rem",
                      cursor: "pointer",
                    }}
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
          <section aria-labelledby="taboo-warning" style={{ backgroundColor: "#FDF1EE", border: "1px solid #F6D8D2", borderRadius: "0.5rem", padding: "0.75rem 1rem" }}>
            <h4 id="taboo-warning" style={{ margin: "0 0 0.35rem", fontSize: "0.85rem", color: "var(--terracotta, #8A4635)" }}>
              ⚠ Lưu ý điều kiêng kỵ của người tham gia (chỉ hiển thị cho bạn):
            </h4>
            <ul style={{ margin: 0, paddingLeft: "1.25rem", fontSize: "0.85rem", color: "var(--terracotta, #8A4635)" }}>
              {selectedTaboos.map((t, idx) => (
                <li key={idx}>
                  <strong className="memoha-sensitive">{t.relativeName}:</strong> <span className="memoha-sensitive">{t.tagText}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div>
          <label htmlFor="event-location" style={{ display: "block", marginBottom: "0.25rem", fontWeight: 500, fontSize: "0.9rem" }}>
            Địa điểm / Ghi chú địa điểm (tùy chọn)
          </label>
          <input
            id="event-location"
            value={location}
            onChange={e => setLocation(e.target.value)}
            placeholder="Ví dụ: Nhà Bố Mẹ, Quán Sen Tây Hồ…"
            style={{ width: "100%", padding: "0.6rem", borderRadius: "0.375rem", border: "1px solid #ccc", boxSizing: "border-box" }}
          />
        </div>

        <button
          type="submit"
          disabled={submitting || !title.trim()}
          style={{
            backgroundColor: "var(--sage-deep, #3A4F40)",
            color: "#FAF8F5",
            padding: "0.75rem 1.5rem",
            borderRadius: "0.375rem",
            border: "none",
            fontWeight: 500,
            cursor: "pointer",
            alignSelf: "flex-start",
          }}
        >
          {submitting ? "Đang lưu…" : "Lưu dịp quan trọng"}
        </button>
      </form>
    </main>
  );
}
