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

  return <main aria-label="Cài đặt riêng tư" className="settings-page">
    <header className="settings-header">
      <Link href="/">Về khu vườn</Link>
      <div>
        <p className="settings-eyebrow">Bạn chọn điều gì phù hợp với mình</p>
        <h1>Quyền riêng tư & thông báo</h1>
        <p>Mỗi lựa chọn độc lập, mặc định tắt và có thể đổi bất cứ lúc nào.</p>
      </div>
    </header>

    <section aria-label="Lựa chọn riêng tư" className="settings-choices-section">
      {loading ? <p role="status" className="settings-loading">Đang tải lựa chọn…</p> : (
        <div className="settings-choices-list">
          {choices.map(choice => (
            <label key={choice.key} className="settings-choice-card">
              <input
                type="checkbox"
                checked={Boolean(settings?.[choice.field])}
                disabled={!settings || saving !== ""}
                onChange={event => toggle(choice.key, event.target.checked)}
                aria-label={choice.title}
              />
              <div>
                <strong>{choice.title}</strong>
                <p>{choice.description}</p>
              </div>
            </label>
          ))}
        </div>
      )}
      {error && <p role="alert" className="settings-feedback alert">{error}</p>}
      {message && <p role="status" className="settings-feedback status">{message}</p>}
    </section>

    <section aria-labelledby="export-heading" className="settings-export-section">
      <h2 id="export-heading">Tải dữ liệu của bạn</h2>
      <p>Bản JSON gồm hồ sơ công khai và dữ liệu trong Memoha; CSV tải từng bảng riêng.</p>
      <div className="settings-export-actions">
        <a href="/api/account/export?format=json" className="settings-btn-primary">Tải JSON</a>
        <div className="settings-csv-group">
          <label htmlFor="export-table">Bảng CSV</label>
          <select
            id="export-table"
            value={exportTable}
            onChange={event => setExportTable(event.target.value as (typeof exportTables)[number])}
          >
            {exportTables.map(table => <option key={table} value={table}>{table}</option>)}
          </select>
          <a href={`/api/account/export?format=csv&table=${exportTable}`} className="settings-btn-link">Tải CSV ↗</a>
        </div>
      </div>
    </section>

    <section aria-labelledby="delete-heading" className="settings-delete-section">
      <h2 id="delete-heading">Xóa tài khoản</h2>
      <p className="settings-delete-warning">
        Yêu cầu sẽ chặn quyền truy cập ngay. Nếu quá trình xóa chưa hoàn tất, bạn có thể đăng nhập lại để thử tiếp. Bản sao lưu được xử lý theo thời hạn lưu giữ sẽ công bố; chúng không bị xóa tức thì.
      </p>
      {deletionStatus === "PENDING" && <p role="status" className="settings-feedback status">Quyền truy cập đã bị chặn; dữ liệu đang chờ xóa. Hãy thử lại sau.</p>}
      {deletionStatus === "DELETED" ? (
        <p role="status" className="settings-feedback status">Tài khoản và dữ liệu đang hoạt động đã được xóa.</p>
      ) : (
        <button
          type="button"
          onClick={deleteMyAccount}
          disabled={deleting}
          className="settings-delete-btn"
        >
          {deleting ? "Đang xử lý…" : deletionStatus === "PENDING" ? "Thử xóa lại" : "Yêu cầu xóa tài khoản"}
        </button>
      )}
    </section>
  </main>;
}
