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

  if (loading) return <div role="status">Đang tải thông tin…</div>;
  if (error || !relative) {
    return (
      <div>
        <p>{error || "Không tìm thấy người thân."}</p>
        <Link href="/relationships">← Quay lại danh sách</Link>
      </div>
    );
  }

  const likeTags = tags.filter(t => t.tagType === "LIKE");
  const tabooTags = tags.filter(t => t.tagType === "TABOO");

  return (
    <main className="garden-home relationship-page relationship-profile">
      <nav>
        <Link href="/relationships">
          ← Danh sách người thân
        </Link>
      </nav>

      <article className="relationship-article">
        <header className="garden-section-heading relationship-header">
          <div>
            <h1>
              <span className="memoha-sensitive">{relative.fullName}</span>
              {relative.nickname && <span className="memoha-sensitive relationship-nickname">({relative.nickname})</span>}
            </h1>
            <span className="relationship-group">
              {relative.relationshipGroup}
            </span>
          </div>
          <button className="garden-secondary relationship-delete"
            onClick={handleDelete}
            disabled={deleting}
          >
            {deleting ? "Đang xóa…" : "Xóa hồ sơ"}
          </button>
        </header>

        {relative.privateNote && (
          <section>
            <h2>Ghi chú riêng tư</h2>
            <p className="memoha-sensitive relationship-private-note">{relative.privateNote}</p>
          </section>
        )}

        {relative.birthdayCalendar && (
          <section>
            <h2>Ngày sinh</h2>
            <p>
              {relative.birthdayCalendar === "SOLAR"
                ? `Ngày ${relative.solarDay} tháng ${relative.solarMonth} (Dương lịch)`
                : `Ngày ${relative.lunarDay} tháng ${relative.lunarMonth}${relative.lunarIsLeapMonth ? " (nhuận)" : ""} (Âm lịch)`}
            </p>
          </section>
        )}

        {/* Tags Section */}
        <section>
          <h2>
            Sở thích & Điều kiêng kỵ
          </h2>

          <section className="relationship-tags relationship-taboo" aria-labelledby="taboo-heading">
            <h3 id="taboo-heading">
              Điều kiêng kỵ (TABOO)
            </h3>
            {tabooTags.length === 0 ? (
              <p>Chưa có điều kiêng kỵ nào.</p>
            ) : (
              <div>
                {tabooTags.map(t => (
                  <span className="memoha-sensitive relationship-tag"
                    key={t.tagId}
                  >
                    {t.tagText}
                    <button
                      onClick={() => handleRemoveTag(t.tagId)}
                      aria-label={`Xóa thẻ ${t.tagText}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </section>

          <section className="relationship-tags relationship-likes" aria-labelledby="like-heading">
            <h3 id="like-heading">
              Sở thích (LIKE)
            </h3>
            {likeTags.length === 0 ? (
              <p>Chưa có sở thích nào được ghi.</p>
            ) : (
              <div>
                {likeTags.map(t => (
                  <span className="memoha-sensitive relationship-tag"
                    key={t.tagId}
                  >
                    {t.tagText}
                    <button
                      onClick={() => handleRemoveTag(t.tagId)}
                      aria-label={`Xóa thẻ ${t.tagText}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* Add Tag Form */}
          <form onSubmit={handleAddTag} className="relationship-form relationship-tag-form" aria-busy={tagSubmitting}>
            <label>Loại thẻ<select
              value={tagType}
              onChange={e => setTagType(e.target.value as TagType)}
            >
              <option value="LIKE">Sở thích</option>
              <option value="TABOO">Kiêng kỵ</option>
            </select></label>
            <label>Nội dung thẻ<input
              value={tagText}
              onChange={e => setTagText(e.target.value)}
              placeholder="Ví dụ: Trà sen, Dị ứng hải sản…"
              maxLength={128}
            /></label>
            <button className="garden-primary"
              type="submit"
              disabled={tagSubmitting || !tagText.trim()}
            >
              {tagSubmitting ? "Lưu…" : "+ Thêm thẻ"}
            </button>
          </form>
        </section>

        <p className="garden-muted">Chỉ ghi lại thông tin cần thiết để quan tâm nhau; tránh lưu dữ liệu nhạy cảm không cần thiết.</p>
        <footer className="relationship-actions">
          <span>Lần tương tác gần nhất: {relative.lastContactAt ? new Date(relative.lastContactAt).toLocaleDateString("vi-VN") : "Chưa có"}</span>
          <Link href="/timeline">
            Xem Dòng thời gian tương tác →
          </Link>
          <Link href={`/gift-ideas?relativeId=${relative.relativeId}`}>
            Xem ý tưởng quà →
          </Link>
        </footer>
      </article>
    </main>
  );
}
