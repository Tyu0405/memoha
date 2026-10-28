"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import type { Relative, RelationshipGroup } from "../../../features/relationships/types.ts";
import { VALID_RELATIONSHIP_GROUPS } from "../../../features/relationships/types.ts";

export default function RelationshipsPage() {
  const [relatives, setRelatives] = useState<Relative[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedGroup, setSelectedGroup] = useState<string>("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function loadRelatives() {
    setLoading(true);
    try {
      const url = selectedGroup ? `/api/relatives?group=${encodeURIComponent(selectedGroup)}` : "/api/relatives";
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setRelatives(data.items || []);
      } else {
        setError("Không thể tải danh sách người thân.");
      }
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRelatives();
  }, [selectedGroup]);

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    const form = e.currentTarget;
    const formData = new FormData(form);

    const body = {
      fullName: String(formData.get("fullName") || ""),
      nickname: String(formData.get("nickname") || "") || null,
      relationshipGroup: formData.get("relationshipGroup") as RelationshipGroup,
      privateNote: String(formData.get("privateNote") || "") || null,
    };

    try {
      const res = await fetch("/api/relatives", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.message || "Không thể tạo hồ sơ.");
        return;
      }

      form.reset();
      setShowAddForm(false);
      await loadRelatives();
    } catch {
      setError("Lỗi kết nối khi thêm người thân.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="garden-home relationship-page" aria-label="Những mối thân thương">
      <header className="garden-section-heading relationship-header">
        <div>
          <h1>Những mối thân thương</h1>
          <p>Chăm sóc từng mối quan hệ như một góc vườn nhỏ.</p>
        </div>
        <button className="garden-primary" aria-expanded={showAddForm} aria-controls="relative-create"
          onClick={() => setShowAddForm(!showAddForm)}
        >
          {showAddForm ? "Đóng lại" : "+ Thêm người thân"}
        </button>
      </header>

      {error && <p role="alert" className="garden-error">{error}</p>}

      {showAddForm && (
        <section id="relative-create" className="garden-note relationship-form">
          <h2>Tạo hồ sơ người thân</h2>
          <form onSubmit={handleCreate} aria-busy={submitting}>
            <label>
              Tên gọi chính *
              <input name="fullName" required maxLength={255} />
            </label>
            <label>
              Biệt danh thân mật
              <input name="nickname" maxLength={255} />
            </label>
            <label>
              Nhóm quan hệ *
              <select name="relationshipGroup" required defaultValue="Bạn bè">
                {VALID_RELATIONSHIP_GROUPS.map(g => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </label>
            <label>
              Ghi chú riêng tư
              <textarea name="privateNote" rows={2} />
            </label>
            <button className="garden-primary"
              type="submit"
              disabled={submitting}
            >
              {submitting ? "Đang lưu…" : "Lưu vào vườn quan hệ"}
            </button>
          </form>
        </section>
      )}

      <p className="garden-muted">Chỉ ghi lại thông tin cần thiết để quan tâm nhau; tránh lưu dữ liệu nhạy cảm không cần thiết.</p>

      {/* Filter by Group */}
      <nav aria-label="Bộ lọc nhóm" className="relationship-filters">
        <button
          aria-pressed={selectedGroup === ""}
          onClick={() => setSelectedGroup("")}
        >
          Tất cả
        </button>
        {VALID_RELATIONSHIP_GROUPS.map(g => (
          <button
            key={g}
            aria-pressed={selectedGroup === g}
            onClick={() => setSelectedGroup(g)}
          >
            {g}
          </button>
        ))}
      </nav>

      {/* List */}
      {loading ? (
        <p role="status">Đang tải danh sách…</p>
      ) : relatives.length === 0 ? (
        <div>
          <p>Góc vườn này chưa có người thân nào.</p>
          <button className="garden-secondary"
            onClick={() => setShowAddForm(true)}
          >
            Thêm người thân đầu tiên
          </button>
        </div>
      ) : (
        <ul className="garden-list relationship-list">
          {relatives.map(r => (
            <li className="garden-reminder"
              key={r.relativeId}
            >
              <div>
                <Link
                  href={`/relationships/${r.relativeId}`}
                >
                  <span className="memoha-sensitive">{r.fullName}</span>
                  {r.nickname && <span className="memoha-sensitive relationship-nickname">({r.nickname})</span>}
                </Link>
                <div>
                  <span className="relationship-group">
                    {r.relationshipGroup}
                  </span>
                </div>
              </div>
              <Link
                href={`/relationships/${r.relativeId}`}
              >
                Chi tiết →
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
