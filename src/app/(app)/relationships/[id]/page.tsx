"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Relative } from "../../../../features/relationships/types.ts";

export default function RelativeDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;

  const [relative, setRelative] = useState<Relative | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!id) return;
    async function load() {
      try {
        const res = await fetch(`/api/relatives/${id}`);
        if (res.ok) {
          const data = await res.json();
          setRelative(data);
        } else if (res.status === 404) {
          setError("Không tìm thấy thông tin người thân.");
        } else {
          setError("Lỗi tải thông tin.");
        }
      } catch {
        setError("Lỗi kết nối.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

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
              {relative.fullName}
              {relative.nickname && <span style={{ fontSize: "1.1rem", fontWeight: 400, color: "#666", marginLeft: "0.5rem" }}>({relative.nickname})</span>}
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
            <p style={{ margin: 0, whiteSpace: "pre-wrap", color: "var(--charcoal, #2C3531)" }}>{relative.privateNote}</p>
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

        <footer style={{ marginTop: "2rem", borderTop: "1px solid #eee", paddingTop: "0.75rem", fontSize: "0.8rem", color: "#888" }}>
          Lần tương tác gần nhất: {relative.lastContactAt ? new Date(relative.lastContactAt).toLocaleDateString("vi-VN") : "Chưa có"}
        </footer>
      </article>
    </div>
  );
}
