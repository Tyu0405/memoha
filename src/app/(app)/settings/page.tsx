"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { PrivacySettings, PrivacyChoice } from "../../../features/privacy/settings.ts";
import { exportTables } from "../../../features/account/export-types.ts";

const choices: { key: PrivacyChoice; field: keyof PrivacySettings; title: string; description: string }[] = [
  { key: "service_reminders", field: "serviceRemindersEnabled", title: "Nhắc lịch qua email", description: "Gửi email về những dịp quan trọng bạn đã lưu." },
  { key: "affiliate_personalization", field: "affiliatePersonalizationEnabled", title: "Cá nhân hóa gợi ý quà", description: "Dùng sở thích LIKE đã lưu để xếp gợi ý quà phù hợp hơn. Thẻ cần tránh luôn được áp dụng." },
  { key: "affiliate_email", field: "affiliateEmailEnabled", title: "Email về gợi ý quà", description: "Cho phép gửi gợi ý quà qua email khi Memoha hỗ trợ tính năng này." },
];

export default function PrivacySettingsPage() {
  const [settings, setSettings] = useState<PrivacySettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<PrivacyChoice | "">("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [exportTable, setExportTable] = useState<(typeof exportTables)[number]>("relatives");
  const [deletionStatus, setDeletionStatus] = useState<"DELETED" | "PENDING" | "">("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetch("/api/settings/privacy", { cache: "no-store" }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Không tải được cài đặt.");
      setSettings(data);
    }).catch(err => setError(err.message || "Không tải được cài đặt.")).finally(() => setLoading(false));
  }, []);

  async function toggle(choice: PrivacyChoice, enabled: boolean) {
    setSaving(choice); setError(""); setMessage("");
    try {
      const response = await fetch("/api/settings/privacy", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ choice, enabled }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Chưa lưu được lựa chọn.");
      setSettings(data); setMessage(enabled ? "Đã bật lựa chọn." : "Đã rút lựa chọn.");
    } catch (err) { setError(err instanceof Error ? err.message : "Chưa lưu được lựa chọn."); }
    finally { setSaving(""); }
  }

  async function deleteMyAccount() {
    if (!window.confirm("Xóa tài khoản và dữ liệu đang hoạt động? Thao tác này không thể hoàn tác.")) return;
    setDeleting(true); setError(""); setDeletionStatus("");
    try {
      const response = await fetch("/api/account/delete", { method: "POST" });
      const data = await response.json();
      if (!response.ok && response.status !== 202) throw new Error(data.message || "Chưa xử lý được yêu cầu xóa.");
      setDeletionStatus(data.status);
    } catch (err) { setError(err instanceof Error ? err.message : "Chưa xử lý được yêu cầu xóa."); }
    finally { setDeleting(false); }
  }

  return <main aria-label="Cài đặt riêng tư" style={{ maxWidth: 760, margin: "0 auto", padding: "clamp(1rem,4vw,2.5rem)", color: "#2d312e" }}>
    <header style={{ marginBottom: "1.5rem" }}><Link href="/" style={{ color: "#58735e" }}>← Khu vườn</Link><p style={{ margin: "1rem 0 0", color: "#58735e" }}>Bạn chọn điều gì phù hợp với mình</p><h1 style={{ margin: ".2rem 0", fontSize: "clamp(1.6rem,4vw,2.1rem)" }}>Quyền riêng tư & thông báo</h1><p style={{ color: "#5F6863" }}>Mỗi lựa chọn độc lập, mặc định tắt và có thể đổi bất cứ lúc nào.</p></header>
    {loading ? <p role="status">Đang tải lựa chọn…</p> : choices.map(choice => <label key={choice.key} style={{ display: "flex", alignItems: "flex-start", gap: ".9rem", marginBottom: ".8rem", padding: "1rem", borderRadius: 18, background: "white", boxShadow: "0 10px 30px -5px rgba(45,49,46,.05)" }}><input type="checkbox" checked={Boolean(settings?.[choice.field])} disabled={!settings || saving !== ""} onChange={event => toggle(choice.key, event.target.checked)} aria-label={choice.title} style={{ width: 20, height: 20, accentColor: "#58735e", marginTop: 2 }} /><span><strong>{choice.title}</strong><span style={{ display: "block", marginTop: ".25rem", color: "#5F6863", lineHeight: 1.5 }}>{choice.description}</span></span></label>)}
    {error && <p role="alert" style={{ color: "#a55252" }}>{error}</p>}{message && <p role="status" style={{ color: "#58735e" }}>{message}</p>}
    <section aria-labelledby="export-heading" style={{ marginTop: "1.5rem", padding: "1.1rem", borderRadius: 18, background: "#e8efe9" }}>
      <h2 id="export-heading" style={{ margin: 0 }}>Tải dữ liệu của bạn</h2>
      <p style={{ color: "#5F6863" }}>Bản JSON gồm hồ sơ công khai và dữ liệu trong Memoha; CSV tải từng bảng riêng.</p>
      <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: ".65rem" }}>
        <a href="/api/account/export?format=json" style={{ borderRadius: 999, padding: ".6rem .9rem", background: "#58735e", color: "white", textDecoration: "none" }}>Tải JSON</a>
        <label htmlFor="export-table">Bảng CSV</label>
        <select id="export-table" value={exportTable} onChange={event => setExportTable(event.target.value as (typeof exportTables)[number])} style={{ padding: ".55rem", borderRadius: 10, border: "1px solid #cad8cd", background: "#fdfbf7", color: "#2d312e", font: "inherit" }}>
          {exportTables.map(table => <option key={table} value={table}>{table}</option>)}
        </select>
        <a href={`/api/account/export?format=csv&table=${exportTable}`} style={{ color: "#405b46" }}>Tải CSV ↗</a>
      </div>
    </section>
    <section aria-labelledby="delete-heading" style={{ marginTop: "1rem", padding: "1.1rem", borderRadius: 18, background: "#fff4f0", border: "1px solid #f2d8d0" }}>
      <h2 id="delete-heading" style={{ margin: 0 }}>Xóa tài khoản</h2>
      <p style={{ color: "#5F6863", lineHeight: 1.5 }}>Yêu cầu sẽ chặn quyền truy cập ngay. Nếu quá trình xóa chưa hoàn tất, bạn có thể đăng nhập lại để thử tiếp. Bản sao lưu được xử lý theo thời hạn lưu giữ sẽ công bố; chúng không bị xóa tức thì.</p>
      {deletionStatus === "PENDING" && <p role="status">Quyền truy cập đã bị chặn; dữ liệu đang chờ xóa. Hãy thử lại sau.</p>}
      {deletionStatus === "DELETED" ? <p role="status">Tài khoản và dữ liệu đang hoạt động đã được xóa.</p> : <button type="button" onClick={deleteMyAccount} disabled={deleting} style={{ border: 0, borderRadius: 999, padding: ".65rem 1rem", background: "#a55252", color: "white", font: "inherit", cursor: deleting ? "wait" : "pointer" }}>{deleting ? "Đang xử lý…" : deletionStatus === "PENDING" ? "Thử xóa lại" : "Yêu cầu xóa tài khoản"}</button>}
    </section>
  </main>;
}
