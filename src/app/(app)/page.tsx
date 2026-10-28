"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import type { Relative } from "../../features/relationships/types.ts";

export default function Home() {
  const [relatives, setRelatives] = useState<Relative[]>([]);
  const [warmthSuggestions, setWarmthSuggestions] = useState<Relative[]>([]);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  // Quick Note state
  const [selectedRelativeId, setSelectedRelativeId] = useState("");
  const [interactionType, setInteractionType] = useState("Cà phê");
  const [noteContent, setNoteContent] = useState("");
  const [submittingNote, setSubmittingNote] = useState(false);
  const [noteSuccess, setNoteSuccess] = useState("");
  const [noteError, setNoteError] = useState("");

  async function loadDashboard() {
    try {
      const res = await fetch("/api/dashboard");
      if (res.ok) {
        const data = await res.json();
        setRelatives(data.relatives || []);
        setWarmthSuggestions(data.warmthSuggestions || []);
        if (data.relatives?.length > 0 && !selectedRelativeId) {
          setSelectedRelativeId(data.relatives[0].relativeId);
        }
      }
    } catch {
      // not logged in or network error
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  async function handleQuickNote(e: FormEvent) {
    e.preventDefault();
    if (!selectedRelativeId || !noteContent.trim()) return;
    setSubmittingNote(true);
    setNoteSuccess("");
    setNoteError("");

    try {
      const res = await fetch("/api/interactions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          relativeId: selectedRelativeId,
          type: interactionType,
          occurredAtUtc: new Date().toISOString(),
          note: noteContent,
        }),
      });

      if (res.ok) {
        setNoteContent("");
        setNoteSuccess("Đã lưu khoảnh khắc tương tác thành công.");
        await loadDashboard();
      } else {
        const data = await res.json();
        setNoteError(data.message || "Không thể lưu ghi chú.");
      }
    } catch {
      setNoteError("Lỗi kết nối khi lưu ghi chú.");
    } finally {
      setSubmittingNote(false);
    }
  }

  const activeSuggestions = warmthSuggestions.filter(r => !dismissedIds.has(r.relativeId));

  return (
    <main aria-label="Memoha" style={{ maxWidth: "800px", margin: "0 auto", padding: "1.5rem" }}>
      <header style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", marginBottom: "2rem" }}>
        <div>
          <h1 style={{ fontSize: "1.85rem", color: "var(--charcoal, #2C3531)", margin: "0 0 0.25rem" }}>
            Khu vườn Memoha
          </h1>
          <p style={{ margin: 0, color: "#666" }}>Dành một chút nhớ, giữ một mối thân.</p>
        </div>
        <nav style={{ display: "flex", flexWrap: "wrap", gap: ".5rem .9rem", width: "100%" }}>
          <Link href="/relationships" style={{ color: "var(--sage-deep, #3A4F40)", textDecoration: "none", fontWeight: 500 }}>
            Người thân
          </Link>
          <Link href="/events" style={{ color: "var(--sage-deep, #3A4F40)", textDecoration: "none", fontWeight: 500 }}>
            Dịp quan trọng
          </Link>
          <Link href="/timeline" style={{ color: "var(--sage-deep, #3A4F40)", textDecoration: "none", fontWeight: 500 }}>
            Dòng thời gian
          </Link>
          <Link href="/gifts" style={{ color: "var(--sage-deep, #3A4F40)", textDecoration: "none", fontWeight: 500 }}>
            Góc quà tặng
          </Link>
          <Link href="/settings" style={{ color: "var(--sage-deep, #3A4F40)", textDecoration: "none", fontWeight: 500 }}>
            Cài đặt
          </Link>
        </nav>
      </header>

      {/* Warmth Suggestions */}
      {activeSuggestions.length > 0 && (
        <section aria-labelledby="warmth-heading" style={{ backgroundColor: "#FDF1EE", border: "1px solid #F6D8D2", borderRadius: "0.75rem", padding: "1.25rem", marginBottom: "2rem" }}>
          <h2 id="warmth-heading" style={{ fontSize: "1.15rem", color: "var(--terracotta, #8A4635)", margin: "0 0 0.5rem" }}>
            🌱 Lời nhắc ấm áp: Đã lâu chưa hỏi thăm
          </h2>
          <p style={{ fontSize: "0.9rem", color: "#666", margin: "0 0 1rem" }}>
            Những người bạn thân thiết đã hơn 30 ngày chưa có tương tác được ghi nhận:
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {activeSuggestions.map(r => (
              <div
                key={r.relativeId}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  backgroundColor: "#fff",
                  padding: "0.75rem 1rem",
                  borderRadius: "0.5rem",
                  border: "1px solid #F6D8D2",
                }}
              >
                <div>
                  <strong className="memoha-sensitive">{r.fullName}</strong>
                  <span style={{ fontSize: "0.85rem", color: "#6B726E", marginLeft: "0.5rem" }}>
                    ({r.lastContactAt ? `Lần cuối: ${new Date(r.lastContactAt).toLocaleDateString("vi-VN")}` : "Chưa có tương tác nào"})
                  </span>
                </div>
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <button
                    onClick={() => {
                      setSelectedRelativeId(r.relativeId);
                      setInteractionType("Gọi điện");
                    }}
                    style={{
                      backgroundColor: "var(--sage-deep, #3A4F40)",
                      color: "#FAF8F5",
                      border: "none",
                      padding: "0.35rem 0.75rem",
                      borderRadius: "0.25rem",
                      fontSize: "0.85rem",
                      cursor: "pointer",
                    }}
                  >
                    Ghi tương tác
                  </button>
                  <button
                    onClick={() => setDismissedIds(new Set([...dismissedIds, r.relativeId]))}
                    style={{
                      backgroundColor: "transparent",
                      color: "#6B726E",
                      border: "none",
                      padding: "0.35rem 0.5rem",
                      fontSize: "0.85rem",
                      cursor: "pointer",
                    }}
                    aria-label={`Để sau cho ${r.fullName}`}
                  >
                    Để sau
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Quick Note Widget (≤ 3 touches) */}
      <section aria-labelledby="quick-note-heading" style={{ backgroundColor: "#FAF8F5", border: "1px solid #EBF2ED", borderRadius: "0.75rem", padding: "1.5rem" }}>
        <h2 id="quick-note-heading" style={{ fontSize: "1.25rem", color: "var(--charcoal, #2C3531)", margin: "0 0 0.5rem" }}>
          ⚡ Ghi chú nhanh (Quick Note)
        </h2>
        <p style={{ fontSize: "0.9rem", color: "#666", margin: "0 0 1rem" }}>
          Lưu lại một cuộc trò chuyện, cuộc gặp hay cảm xúc vừa diễn ra trong 15 giây.
        </p>

        {relatives.length === 0 ? (
          <div style={{ textAlign: "center", padding: "1.5rem" }}>
            <p style={{ color: "#666" }}>Bạn chưa có hồ sơ người thân nào để ghi chú.</p>
            <Link href="/relationships" style={{ color: "var(--sage-deep, #3A4F40)", fontWeight: 500 }}>
              + Thêm người thân trước
            </Link>
          </div>
        ) : (
          <form onSubmit={handleQuickNote} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap" }}>
              <div style={{ flex: 1, minWidth: "200px" }}>
                <label htmlFor="quick-relative" style={{ display: "block", fontSize: "0.85rem", marginBottom: "0.25rem", color: "#555" }}>
                  Người thân
                </label>
                <select
                  className="memoha-sensitive"
                  id="quick-relative"
                  value={selectedRelativeId}
                  onChange={e => setSelectedRelativeId(e.target.value)}
                  style={{ width: "100%", padding: "0.5rem", borderRadius: "0.375rem", border: "1px solid #ccc", backgroundColor: "#fff" }}
                >
                  {relatives.map(r => (
                    <option key={r.relativeId} value={r.relativeId}>
                      {r.fullName} ({r.relationshipGroup})
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ flex: 1, minWidth: "150px" }}>
                <label htmlFor="quick-type" style={{ display: "block", fontSize: "0.85rem", marginBottom: "0.25rem", color: "#555" }}>
                  Hình thức tương tác
                </label>
                <select
                  id="quick-type"
                  value={interactionType}
                  onChange={e => setInteractionType(e.target.value)}
                  style={{ width: "100%", padding: "0.5rem", borderRadius: "0.375rem", border: "1px solid #ccc", backgroundColor: "#fff" }}
                >
                  <option value="Cà phê">☕ Cà phê</option>
                  <option value="Gọi điện">📞 Gọi điện</option>
                  <option value="Gặp mặt">🤝 Gặp mặt</option>
                  <option value="Nhắn tin">💬 Nhắn tin</option>
                  <option value="Ăn uống">🍲 Ăn uống</option>
                  <option value="Khác">📝 Khác</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="quick-note" style={{ display: "block", fontSize: "0.85rem", marginBottom: "0.25rem", color: "#555" }}>
                Nội dung ghi nhớ
              </label>
              <textarea
                id="quick-note"
                value={noteContent}
                onChange={e => setNoteContent(e.target.value)}
                required
                rows={3}
                placeholder="Ví dụ: Vừa gọi điện hỏi thăm tình hình công việc, bạn đang chuẩn bị chuyển nhà…"
                style={{ width: "100%", padding: "0.5rem", borderRadius: "0.375rem", border: "1px solid #ccc", boxSizing: "border-box" }}
              />
            </div>

            <button
              type="submit"
              disabled={submittingNote || !noteContent.trim()}
              style={{
                backgroundColor: "var(--sage-deep, #3A4F40)",
                color: "#FAF8F5",
                padding: "0.6rem 1.25rem",
                borderRadius: "0.375rem",
                border: "none",
                fontWeight: 500,
                cursor: "pointer",
                alignSelf: "flex-start",
              }}
            >
              {submittingNote ? "Đang lưu…" : "Lưu ghi chú tương tác"}
            </button>
          </form>
        )}

        {noteSuccess && <p role="status" style={{ color: "var(--sage-deep, #3A4F40)", marginTop: "1rem", fontWeight: 500 }}>{noteSuccess}</p>}
        {noteError && <p role="alert" style={{ color: "var(--terracotta, #8A4635)", marginTop: "1rem" }}>{noteError}</p>}
      </section>
    </main>
  );
}
