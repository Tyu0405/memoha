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
    <main aria-label="Những mối thân thương" style={{ maxWidth: "800px", margin: "0 auto", padding: "1.5rem" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
        <div>
          <h1 style={{ fontSize: "1.75rem", color: "var(--charcoal, #2C3531)", margin: 0 }}>Những mối thân thương</h1>
          <p style={{ color: "#666", margin: "0.25rem 0 0" }}>Chăm sóc từng mối quan hệ như một góc vườn nhỏ.</p>
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          style={{
            backgroundColor: "var(--sage-deep, #3A4F40)",
            color: "#FAF8F5",
            padding: "0.6rem 1.2rem",
            borderRadius: "0.5rem",
            border: "none",
            cursor: "pointer",
            fontWeight: 500,
          }}
        >
          {showAddForm ? "Đóng lại" : "+ Thêm người thân"}
        </button>
      </header>

      {error && <p role="alert" style={{ color: "var(--terracotta, #8A4635)", marginBottom: "1rem" }}>{error}</p>}

      {showAddForm && (
        <section style={{ backgroundColor: "#FAF8F5", border: "1px solid #EBF2ED", borderRadius: "0.75rem", padding: "1.25rem", marginBottom: "1.5rem" }}>
          <h2 style={{ fontSize: "1.2rem", marginTop: 0 }}>Tạo hồ sơ người thân</h2>
          <form onSubmit={handleCreate} style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            <label>
              Tên gọi chính <span style={{ color: "red" }}>*</span>
              <input name="fullName" required maxLength={255} style={{ width: "100%", padding: "0.5rem", borderRadius: "0.375rem", border: "1px solid #ccc" }} />
            </label>
            <label>
              Biệt danh thân mật
              <input name="nickname" maxLength={255} style={{ width: "100%", padding: "0.5rem", borderRadius: "0.375rem", border: "1px solid #ccc" }} />
            </label>
            <label>
              Nhóm quan hệ <span style={{ color: "red" }}>*</span>
              <select name="relationshipGroup" required defaultValue="Bạn bè" style={{ width: "100%", padding: "0.5rem", borderRadius: "0.375rem", border: "1px solid #ccc" }}>
                {VALID_RELATIONSHIP_GROUPS.map(g => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </label>
            <label>
              Ghi chú riêng tư
              <textarea name="privateNote" rows={2} style={{ width: "100%", padding: "0.5rem", borderRadius: "0.375rem", border: "1px solid #ccc" }} />
            </label>
            <button
              type="submit"
              disabled={submitting}
              style={{
                backgroundColor: "var(--sage-deep, #3A4F40)",
                color: "#FAF8F5",
                padding: "0.6rem",
                borderRadius: "0.375rem",
                border: "none",
                cursor: "pointer",
              }}
            >
              {submitting ? "Đang lưu…" : "Lưu vào vườn quan hệ"}
            </button>
          </form>
        </section>
      )}

      {/* Filter by Group */}
      <nav aria-label="Bộ lọc nhóm" style={{ display: "flex", gap: "0.5rem", marginBottom: "1.25rem", flexWrap: "wrap" }}>
        <button
          onClick={() => setSelectedGroup("")}
          style={{
            padding: "0.4rem 0.8rem",
            borderRadius: "1rem",
            border: "1px solid #3A4F40",
            backgroundColor: selectedGroup === "" ? "#3A4F40" : "transparent",
            color: selectedGroup === "" ? "#FAF8F5" : "#3A4F40",
            cursor: "pointer",
          }}
        >
          Tất cả
        </button>
        {VALID_RELATIONSHIP_GROUPS.map(g => (
          <button
            key={g}
            onClick={() => setSelectedGroup(g)}
            style={{
              padding: "0.4rem 0.8rem",
              borderRadius: "1rem",
              border: "1px solid #3A4F40",
              backgroundColor: selectedGroup === g ? "#3A4F40" : "transparent",
              color: selectedGroup === g ? "#FAF8F5" : "#3A4F40",
              cursor: "pointer",
            }}
          >
            {g}
          </button>
        ))}
      </nav>

      {/* List */}
      {loading ? (
        <p>Đang tải danh sách…</p>
      ) : relatives.length === 0 ? (
        <div style={{ textAlign: "center", padding: "2.5rem 1rem", backgroundColor: "#FAF8F5", borderRadius: "0.75rem", border: "1px dashed #ccc" }}>
          <p style={{ color: "#666" }}>Góc vườn này chưa có người thân nào.</p>
          <button
            onClick={() => setShowAddForm(true)}
            style={{
              color: "var(--sage-deep, #3A4F40)",
              background: "none",
              border: "none",
              textDecoration: "underline",
              cursor: "pointer",
            }}
          >
            Thêm người thân đầu tiên
          </button>
        </div>
      ) : (
        <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "0.75rem" }}>
          {relatives.map(r => (
            <li
              key={r.relativeId}
              style={{
                backgroundColor: "#fff",
                border: "1px solid #EBF2ED",
                borderRadius: "0.5rem",
                padding: "1rem",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <Link
                  href={`/relationships/${r.relativeId}`}
                  style={{ fontSize: "1.1rem", fontWeight: 600, color: "var(--charcoal, #2C3531)", textDecoration: "none" }}
                >
                  <span className="memoha-sensitive">{r.fullName}</span>
                  {r.nickname && <span className="memoha-sensitive" style={{ fontWeight: 400, color: "#666", marginLeft: "0.5rem" }}>({r.nickname})</span>}
                </Link>
                <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.25rem" }}>
                  <span style={{ fontSize: "0.8rem", backgroundColor: "#EBF2ED", color: "#3A4F40", padding: "0.15rem 0.5rem", borderRadius: "0.25rem" }}>
                    {r.relationshipGroup}
                  </span>
                </div>
              </div>
              <Link
                href={`/relationships/${r.relativeId}`}
                style={{ color: "var(--sage-deep, #3A4F40)", textDecoration: "none", fontSize: "0.9rem" }}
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
