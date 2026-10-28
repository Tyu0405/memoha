"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { TimelineItem } from "../../../features/timeline/types.ts";
import type { Relative } from "../../../features/relationships/types.ts";

export default function TimelinePage() {
  const [items, setItems] = useState<TimelineItem[]>([]);
  const [relatives, setRelatives] = useState<Relative[]>([]);
  const [selectedRelativeId, setSelectedRelativeId] = useState<string>("");
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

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
    loadRelatives();
  }, []);

  // Load timeline items
  async function fetchTimeline(relativeId?: string, cursor?: string | null) {
    const params = new URLSearchParams();
    if (relativeId) params.set("relativeId", relativeId);
    if (cursor) params.set("cursor", cursor);
    params.set("limit", "15");

    const res = await fetch(`/api/timeline?${params.toString()}`);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.message || `Lỗi ${res.status}: Không thể tải dòng thời gian.`);
    }
    const data = await res.json();
    return { ...data, items: (data.items || []).filter((item: TimelineItem) =>
      item.source === "EVENT" || (item.source === "INTERACTION" && new Date(item.occurredAtUtc).getTime() <= Date.now())
    ) };
  }

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");

    fetchTimeline(selectedRelativeId || undefined)
      .then(data => {
        if (!cancelled) {
          setItems(data.items || []);
          setNextCursor(data.nextCursor || null);
        }
      })
      .catch(err => {
        if (!cancelled) setError(err.message || "Lỗi kết nối");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedRelativeId]);

  async function handleLoadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const data = await fetchTimeline(selectedRelativeId || undefined, nextCursor);
      setItems(prev => [...prev, ...(data.items || [])]);
      setNextCursor(data.nextCursor || null);
    } catch (err: any) {
      setError(err.message || "Không thể tải thêm.");
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <main className="occasion-page timeline-page" aria-label="Dòng thời gian">
      <header>
        <div>
          <h1>
            Dòng thời gian
          </h1>
          <p>Những khoảnh khắc kết nối và hỏi thăm đã ghi nhớ.</p>
        </div>
        <nav>
          <Link href="/">
            ← Trang chủ
          </Link>
          <Link href="/relationships">
            Người thân
          </Link>
        </nav>
      </header>

      {/* Filter bar */}
      <section aria-label="Bộ lọc">
        <label htmlFor="filter-relative">
          Lọc theo người thân:
        </label>
        <select
          className="memoha-sensitive"
          id="filter-relative"
          value={selectedRelativeId}
          onChange={e => setSelectedRelativeId(e.target.value)}
        >
          <option value="">Tất cả người thân</option>
          {relatives.map(r => (
            <option key={r.relativeId} value={r.relativeId}>
              {r.fullName} ({r.relationshipGroup})
            </option>
          ))}
        </select>
      </section>

      {error && <p role="alert">{error}</p>}

      {/* Timeline List */}
      {loading ? (
        <p>Đang tải dòng thời gian…</p>
      ) : items.length === 0 && !nextCursor ? (
        <section aria-labelledby="empty-timeline-heading">
          <h2 id="empty-timeline-heading">
            Chưa có tương tác nào được ghi nhận
          </h2>
          <p>
            Hãy ghi lại khoảnh khắc kết nối đầu tiên bằng Quick Note tại Trang chủ hoặc chi tiết hồ sơ người thân.
          </p>
          <Link
            href="/"
          >
            Về Trang chủ để ghi chú
          </Link>
        </section>
      ) : (
        <section aria-label="Danh sách tương tác">
          <ul className="memory-string">
            {items.map(item => (
              <li
                key={item.id}
              >
                <div>
                  <div>
                    {item.source === "EVENT" ? (
                      <span className="memoha-sensitive">
                        {item.relativeName}
                      </span>
                    ) : (
                      <Link
                        href={`/relationships/${item.relativeId}`}
                        className="memoha-sensitive"
                      >
                        {item.relativeName}
                      </Link>
                    )}
                    <span className="memory-kind">
                      {item.type}
                    </span>
                  </div>
                  <time
                    dateTime={new Date(item.occurredAtUtc).toISOString()}
                  >
                    {new Date(item.occurredAtUtc).toLocaleString("vi-VN", {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </time>
                </div>
                <p
                  className="memoha-sensitive"
                >
                  {item.note}
                </p>
              </li>
            ))}
          </ul>

          {nextCursor && (
            <div>
              <button
                onClick={handleLoadMore}
                disabled={loadingMore}
              >
                {loadingMore ? "Đang tải thêm…" : "Tải thêm tương tác"}
              </button>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
