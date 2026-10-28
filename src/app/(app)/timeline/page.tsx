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
    return res.json();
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
    <main aria-label="Dòng thời gian" style={{ maxWidth: "800px", margin: "0 auto", padding: "1.5rem" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "2rem", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <h1 style={{ fontSize: "1.85rem", color: "var(--charcoal, #2C3531)", margin: "0 0 0.25rem" }}>
            Dòng thời gian
          </h1>
          <p style={{ margin: 0, color: "#666" }}>Những khoảnh khắc kết nối và hỏi thăm đã ghi nhớ.</p>
        </div>
        <nav style={{ display: "flex", gap: "1rem" }}>
          <Link href="/" style={{ color: "var(--sage-deep, #3A4F40)", textDecoration: "none", fontWeight: 500 }}>
            ← Trang chủ
          </Link>
          <Link href="/relationships" style={{ color: "var(--sage-deep, #3A4F40)", textDecoration: "none", fontWeight: 500 }}>
            Người thân
          </Link>
        </nav>
      </header>

      {/* Filter bar */}
      <section aria-label="Bộ lọc" style={{ marginBottom: "1.5rem", display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
        <label htmlFor="filter-relative" style={{ fontSize: "0.9rem", color: "#555" }}>
          Lọc theo người thân:
        </label>
        <select
          className="memoha-sensitive"
          id="filter-relative"
          value={selectedRelativeId}
          onChange={e => setSelectedRelativeId(e.target.value)}
          style={{ padding: "0.4rem 0.75rem", borderRadius: "0.375rem", border: "1px solid #ccc", backgroundColor: "#fff", minWidth: "180px" }}
        >
          <option value="">Tất cả người thân</option>
          {relatives.map(r => (
            <option key={r.relativeId} value={r.relativeId}>
              {r.fullName} ({r.relationshipGroup})
            </option>
          ))}
        </select>
      </section>

      {error && <p role="alert" style={{ color: "var(--terracotta, #8A4635)", marginBottom: "1rem" }}>{error}</p>}

      {/* Timeline List */}
      {loading ? (
        <p style={{ color: "#666" }}>Đang tải dòng thời gian…</p>
      ) : items.length === 0 ? (
        <section aria-labelledby="empty-timeline-heading" style={{ backgroundColor: "#FAF8F5", border: "1px solid #EBF2ED", borderRadius: "0.75rem", padding: "2.5rem 1.5rem", textAlign: "center" }}>
          <h2 id="empty-timeline-heading" style={{ fontSize: "1.15rem", color: "var(--charcoal, #2C3531)", margin: "0 0 0.5rem" }}>
            Chưa có tương tác nào được ghi nhận
          </h2>
          <p style={{ color: "#666", margin: "0 0 1.25rem" }}>
            Hãy ghi lại khoảnh khắc kết nối đầu tiên bằng Quick Note tại Trang chủ hoặc chi tiết hồ sơ người thân.
          </p>
          <Link
            href="/"
            style={{
              backgroundColor: "var(--sage-deep, #3A4F40)",
              color: "#FAF8F5",
              padding: "0.5rem 1rem",
              borderRadius: "0.375rem",
              textDecoration: "none",
              fontWeight: 500,
              display: "inline-block",
            }}
          >
            Về Trang chủ để ghi chú
          </Link>
        </section>
      ) : (
        <section aria-label="Danh sách tương tác">
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "1rem" }}>
            {items.map(item => (
              <li
                key={item.id}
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
                    {item.source === "EVENT" ? (
                      <span className="memoha-sensitive" style={{ fontWeight: 600, color: "var(--sage-deep, #3A4F40)", fontSize: "1.05rem" }}>
                        {item.relativeName}
                      </span>
                    ) : (
                      <Link
                        href={`/relationships/${item.relativeId}`}
                        className="memoha-sensitive"
                        style={{ fontWeight: 600, color: "var(--sage-deep, #3A4F40)", textDecoration: "none", fontSize: "1.05rem" }}
                      >
                        {item.relativeName}
                      </Link>
                    )}
                    <span
                      style={{
                        marginLeft: "0.5rem",
                        backgroundColor: "#EBF2ED",
                        color: "var(--sage-deep, #3A4F40)",
                        padding: "0.2rem 0.5rem",
                        borderRadius: "0.25rem",
                        fontSize: "0.8rem",
                        fontWeight: 500,
                      }}
                    >
                      {item.type}
                    </span>
                  </div>
                  <time
                    dateTime={new Date(item.occurredAtUtc).toISOString()}
                    style={{ fontSize: "0.85rem", color: "#6B726E" }}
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
                  style={{
                    margin: 0,
                    color: "var(--charcoal, #2C3531)",
                    lineHeight: 1.5,
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {item.note}
                </p>
              </li>
            ))}
          </ul>

          {nextCursor && (
            <div style={{ textAlign: "center", marginTop: "1.5rem" }}>
              <button
                onClick={handleLoadMore}
                disabled={loadingMore}
                style={{
                  backgroundColor: "var(--sage-deep, #3A4F40)",
                  color: "#FAF8F5",
                  border: "none",
                  padding: "0.6rem 1.5rem",
                  borderRadius: "0.375rem",
                  cursor: "pointer",
                  fontWeight: 500,
                }}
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
