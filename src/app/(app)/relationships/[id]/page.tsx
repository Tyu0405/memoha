"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import type { Relative } from "../../../../features/relationships/types.ts";
import type { RelativeTag, TagType } from "../../../../features/relationships/tags.ts";

export default function RelativeDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;

  const [relative, setRelative] = useState<Relative | null>(null);
  const [tags, setTags] = useState<RelativeTag[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);

  // Tag creation state
  const [tagType, setTagType] = useState<TagType>("LIKE");
  const [tagText, setTagText] = useState("");
  const [tagSubmitting, setTagSubmitting] = useState(false);

  async function loadData() {
    if (!id) return;
    try {
      const [relRes, tagRes] = await Promise.all([
        fetch(`/api/relatives/${id}`),
        fetch(`/api/relatives/${id}/tags`),
      ]);

      if (relRes.ok) {
        const relData = await relRes.json();
        setRelative(relData);
      } else if (relRes.status === 404) {
        setError("Không tìm thấy thông tin người thân.");
      }

      if (tagRes.ok) {
        const tagData = await tagRes.json();
        setTags(tagData.items || []);
      }
    } catch {
      setError("Lỗi kết nối.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [id]);

  async function handleAddTag(e: FormEvent) {
    e.preventDefault();
    if (!tagText.trim()) return;
    setTagSubmitting(true);
    try {
      const res = await fetch(`/api/relatives/${id}/tags`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type: tagType, text: tagText }),
      });
      if (res.ok) {
        setTagText("");
        const created = await res.json();
        setTags(prev => [...prev, created]);
      } else {
        const data = await res.json();
        alert(data.message || "Không thể thêm thẻ.");
      }
    } catch {
      alert("Lỗi kết nối khi thêm thẻ.");
    } finally {
      setTagSubmitting(false);
    }
  }

  async function handleRemoveTag(tagId: string) {
    try {
      const res = await fetch(`/api/relatives/${id}/tags/${tagId}`, { method: "DELETE" });
      if (res.ok) {
        setTags(prev => prev.filter(t => t.tagId !== tagId));
      }
    } catch {
      alert("Lỗi kết nối khi xóa thẻ.");
    }
  }

  async function handleDelete() {
    if (!confirm("Bạn có chắc chắn muốn xóa hồ sơ này khỏi danh sách?")) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/relatives/${id}`, { method: "DELETE" });
      if (res.ok) {
        router.push("/relationships");
      } else {
        alert("Không thể xóa hồ sơ.");
      }
    } catch {
      alert("Lỗi kết nối khi xóa.");
    } finally {
      setDeleting(false);
    }
  }

  if (loading) return <div style={{ padding: "2rem" }}>Đang tải thông tin…</div>;
  if (error || !relative) {
    return (
      <div style={{ padding: "2rem", color: "var(--terracotta, #8A4635)" }}>
        <p>{error || "Không tìm thấy người thân."}</p>
        <Link href="/relationships" style={{ color: "var(--sage-deep, #3A4F40)" }}>← Quay lại danh sách</Link>
      </div>
    );
  }

  const likeTags = tags.filter(t => t.tagType === "LIKE");
  const tabooTags = tags.filter(t => t.tagType === "TABOO");

  return (
    <div style={{ maxWidth: "700px", margin: "0 auto", padding: "1.5rem" }}>
      <nav style={{ marginBottom: "1rem" }}>
        <Link href="/relationships" style={{ color: "var(--sage-deep, #3A4F40)", textDecoration: "none" }}>
          ← Danh sách người thân
        </Link>
      </nav>

      <article style={{ backgroundColor: "#fff", border: "1px solid #EBF2ED", borderRadius: "0.75rem", padding: "1.5rem" }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1.25rem" }}>
          <div>
            <h1 style={{ margin: "0 0 0.25rem", fontSize: "1.75rem", color: "var(--charcoal, #2C3531)" }}>
              <span className="memoha-sensitive">{relative.fullName}</span>
              {relative.nickname && <span className="memoha-sensitive" style={{ fontSize: "1.1rem", fontWeight: 400, color: "#666", marginLeft: "0.5rem" }}>({relative.nickname})</span>}
            </h1>
            <span style={{ fontSize: "0.85rem", backgroundColor: "#EBF2ED", color: "#3A4F40", padding: "0.2rem 0.6rem", borderRadius: "0.25rem" }}>
              {relative.relationshipGroup}
            </span>
          </div>
          <button
            onClick={handleDelete}
            disabled={deleting}
            style={{
              backgroundColor: "transparent",
              color: "var(--terracotta, #8A4635)",
              border: "1px solid var(--terracotta, #8A4635)",
              padding: "0.4rem 0.8rem",
              borderRadius: "0.375rem",
              cursor: "pointer",
              fontSize: "0.85rem",
            }}
          >
            {deleting ? "Đang xóa…" : "Xóa hồ sơ"}
          </button>
        </header>

        {relative.privateNote && (
          <section style={{ marginBottom: "1.25rem" }}>
            <h3 style={{ fontSize: "0.95rem", color: "#666", margin: "0 0 0.25rem" }}>Ghi chú riêng tư</h3>
            <p className="memoha-sensitive" style={{ margin: 0, whiteSpace: "pre-wrap", color: "var(--charcoal, #2C3531)" }}>{relative.privateNote}</p>
          </section>
        )}

        {relative.birthdayCalendar && (
          <section style={{ marginBottom: "1.25rem" }}>
            <h3 style={{ fontSize: "0.95rem", color: "#666", margin: "0 0 0.25rem" }}>Ngày sinh</h3>
            <p style={{ margin: 0, color: "var(--charcoal, #2C3531)" }}>
              {relative.birthdayCalendar === "SOLAR"
                ? `Ngày ${relative.solarDay} tháng ${relative.solarMonth} (Dương lịch)`
                : `Ngày ${relative.lunarDay} tháng ${relative.lunarMonth}${relative.lunarIsLeapMonth ? " (nhuận)" : ""} (Âm lịch)`}
            </p>
          </section>
        )}

        {/* Tags Section */}
        <section style={{ borderTop: "1px solid #eee", paddingTop: "1.25rem", marginTop: "1.25rem" }}>
          <h2 style={{ fontSize: "1.15rem", margin: "0 0 0.75rem", color: "var(--charcoal, #2C3531)" }}>
            Sở thích & Điều kiêng kỵ
          </h2>

          <div style={{ marginBottom: "1rem" }}>
            <h4 style={{ fontSize: "0.85rem", textTransform: "uppercase", color: "#3A4F40", margin: "0 0 0.4rem" }}>
              Sở thích (LIKE)
            </h4>
            {likeTags.length === 0 ? (
              <p style={{ fontSize: "0.85rem", color: "#6B726E", fontStyle: "italic", margin: "0 0 0.5rem" }}>Chưa có sở thích nào được ghi.</p>
            ) : (
              <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", marginBottom: "0.5rem" }}>
                {likeTags.map(t => (
                  <span className="memoha-sensitive"
                    key={t.tagId}
                    style={{
                      backgroundColor: "#EBF2ED",
                      color: "#3A4F40",
                      padding: "0.2rem 0.6rem",
                      borderRadius: "1rem",
                      fontSize: "0.85rem",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.3rem",
                    }}
                  >
                    {t.tagText}
                    <button
                      onClick={() => handleRemoveTag(t.tagId)}
                      style={{ background: "none", border: "none", cursor: "pointer", color: "#666", padding: 0 }}
                      aria-label={`Xóa thẻ ${t.tagText}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div style={{ marginBottom: "1rem" }}>
            <h4 style={{ fontSize: "0.85rem", textTransform: "uppercase", color: "var(--terracotta, #8A4635)", margin: "0 0 0.4rem" }}>
              Điều kiêng kỵ (TABOO)
            </h4>
            {tabooTags.length === 0 ? (
              <p style={{ fontSize: "0.85rem", color: "#6B726E", fontStyle: "italic", margin: "0 0 0.5rem" }}>Chưa có điều kiêng kỵ nào.</p>
            ) : (
              <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", marginBottom: "0.5rem" }}>
                {tabooTags.map(t => (
                  <span className="memoha-sensitive"
                    key={t.tagId}
                    style={{
                      backgroundColor: "#FDF1EE",
                      color: "var(--terracotta, #8A4635)",
                      border: "1px solid #F6D8D2",
                      padding: "0.2rem 0.6rem",
                      borderRadius: "1rem",
                      fontSize: "0.85rem",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.3rem",
                    }}
                  >
                    ⚠ {t.tagText}
                    <button
                      onClick={() => handleRemoveTag(t.tagId)}
                      style={{ background: "none", border: "none", cursor: "pointer", color: "#8A4635", padding: 0 }}
                      aria-label={`Xóa thẻ ${t.tagText}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Add Tag Form */}
          <form onSubmit={handleAddTag} style={{ display: "flex", gap: "0.5rem", marginTop: "1rem", flexWrap: "wrap" }}>
            <select
              value={tagType}
              onChange={e => setTagType(e.target.value as TagType)}
              style={{ padding: "0.4rem 0.6rem", borderRadius: "0.375rem", border: "1px solid #ccc" }}
            >
              <option value="LIKE">Sở thích</option>
              <option value="TABOO">Kiêng kỵ</option>
            </select>
            <input
              value={tagText}
              onChange={e => setTagText(e.target.value)}
              placeholder="Ví dụ: Trà sen, Dị ứng hải sản…"
              maxLength={128}
              style={{ flex: 1, minWidth: "180px", padding: "0.4rem 0.6rem", borderRadius: "0.375rem", border: "1px solid #ccc" }}
            />
            <button
              type="submit"
              disabled={tagSubmitting || !tagText.trim()}
              style={{
                backgroundColor: "var(--sage-deep, #3A4F40)",
                color: "#FAF8F5",
                padding: "0.4rem 0.8rem",
                borderRadius: "0.375rem",
                border: "none",
                cursor: "pointer",
              }}
            >
              {tagSubmitting ? "Lưu…" : "+ Thêm thẻ"}
            </button>
          </form>
        </section>

        <footer style={{ marginTop: "2rem", borderTop: "1px solid #eee", paddingTop: "0.75rem", fontSize: "0.85rem", color: "#666", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
          <span>Lần tương tác gần nhất: {relative.lastContactAt ? new Date(relative.lastContactAt).toLocaleDateString("vi-VN") : "Chưa có"}</span>
          <Link href="/timeline" style={{ color: "var(--sage-deep, #3A4F40)", textDecoration: "none", fontWeight: 500 }}>
            Xem Dòng thời gian tương tác →
          </Link>
          <Link href={`/gift-ideas?relativeId=${relative.relativeId}`} style={{ color: "var(--sage-deep, #3A4F40)", textDecoration: "none", fontWeight: 500 }}>
            Xem ý tưởng quà →
          </Link>
        </footer>
      </article>
    </div>
  );
}
