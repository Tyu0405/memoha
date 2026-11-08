"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { exportTables } from "../../../features/account/export-types.ts";
import type { PrivacyChoice, PrivacySettings } from "../../../features/privacy/settings.ts";

type Profile = { name: string; email: string; emailVerified: boolean; appRole: string; createdAt: string };
type Sender = { configured: boolean; senderEmail: string | null; senderName: string | null; hasAppPassword: boolean; status: "ACTIVE" | "PAUSED"; configRevision: string | null; updatedAt: string | null; lastTestedAt: string | null; lastTestSucceeded: boolean | null };
const privacyChoices: { key: Exclude<PrivacyChoice, "service_reminders">; field: keyof PrivacySettings; title: string; description: string }[] = [
  { key: "affiliate_personalization", field: "affiliatePersonalizationEnabled", title: "Cá nhân hóa gợi ý quà", description: "Dùng sở thích đã lưu để xếp gợi ý phù hợp hơn. Thẻ cần tránh luôn được áp dụng." },
  { key: "affiliate_email", field: "affiliateEmailEnabled", title: "Email gợi ý quà", description: "Cho phép gửi gợi ý quà qua email khi tính năng này được hỗ trợ." },
];

export default function SettingsClient({ actorRole, initialProfile }: { actorRole: "USER" | "CATALOG_ADMIN"; initialProfile: Profile }) {
  const [profile, setProfile] = useState(initialProfile);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(initialProfile.name);
  const [profileSaving, setProfileSaving] = useState(false);
  const [settings, setSettings] = useState<PrivacySettings | null>(null);
  const [offsets, setOffsets] = useState<number[]>([14, 7, 1]);
  const [offsetDraft, setOffsetDraft] = useState("");
  const [offsetError, setOffsetError] = useState("");
  const [offsetSaving, setOffsetSaving] = useState(false);
  const [mailStatus, setMailStatus] = useState<"ACTIVE" | "PAUSED" | "">("");
  const [sender, setSender] = useState<Sender | null>(null);
  const [senderEmail, setSenderEmail] = useState("");
  const [senderName, setSenderName] = useState("");
  const [appPassword, setAppPassword] = useState("");
  const [senderSaving, setSenderSaving] = useState(false);
  const [testSending, setTestSending] = useState(false);
  const [senderMessage, setSenderMessage] = useState("");
  const [senderError, setSenderError] = useState("");
  const [privacySaving, setPrivacySaving] = useState<PrivacyChoice | "">("");
  const [exportTable, setExportTable] = useState<(typeof exportTables)[number]>("relatives");
  const [deletionStatus, setDeletionStatus] = useState<"DELETED" | "PENDING" | "">("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let live = true;
    async function load() {
      try {
        const [privacyResponse, reminderResponse, statusResponse] = await Promise.all([
          fetch("/api/settings/privacy", { cache: "no-store" }),
          fetch("/api/settings/reminders", { cache: "no-store" }),
          fetch("/api/settings/email-sender/status", { cache: "no-store" }),
        ]);
        const [privacy, reminder, status] = await Promise.all([privacyResponse.json(), reminderResponse.json(), statusResponse.json()]);
        if (!live) return;
        if (!privacyResponse.ok) throw new Error(privacy.message || "Không tải được cài đặt riêng tư.");
        setSettings(privacy);
        if (reminderResponse.ok && Array.isArray(reminder.offsetDays)) setOffsets(reminder.offsetDays);
        if (statusResponse.ok) setMailStatus(status.status);
        if (actorRole === "CATALOG_ADMIN") {
          const response = await fetch("/api/settings/email-sender", { cache: "no-store" });
          const data = await response.json();
          if (!live) return;
          if (!response.ok) throw new Error(data.message || "Không tải được cấu hình Gmail.");
          setSender(data);
          setSenderEmail(data.senderEmail || "");
          setSenderName(data.senderName || "Memoha");
        }
      } catch (cause) { if (live) setError(cause instanceof Error ? cause.message : "Không tải được cài đặt."); }
    }
    void load();
    return () => { live = false; };
  }, [actorRole]);

  const roleLabel = actorRole === "CATALOG_ADMIN" ? "Quản trị viên" : "Thành viên";
  const showDataManagementSection = false;
  const createdLabel = useMemo(() => new Date(profile.createdAt).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" }), [profile.createdAt]);

  async function saveProfile(event: FormEvent) {
    event.preventDefault(); setProfileSaving(true); setError(""); setMessage("");
    try {
      const trimmedName = nameDraft.trim();
      if (!trimmedName) throw new Error("Tên hiển thị không được để trống.");
      if (Array.from(trimmedName).length > 255) throw new Error("Tên hiển thị không được vượt quá 255 ký tự.");
      const response = await fetch("/api/account/profile", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: nameDraft }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Không thể cập nhật tên hiển thị.");
      setProfile(data); setNameDraft(data.name); setEditingName(false); setMessage("Đã cập nhật thông tin tài khoản.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể cập nhật tên hiển thị."); }
    finally { setProfileSaving(false); }
  }

  async function setReminderConsent(enabled: boolean) {
    setPrivacySaving("service_reminders"); setError(""); setMessage("");
    try {
      const response = await fetch("/api/settings/privacy", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ choice: "service_reminders", enabled }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.message || "Chưa lưu được lựa chọn.");
      setSettings(data); setMessage(enabled ? "Đã bật nhắc lịch." : "Đã tắt nhắc lịch.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Chưa lưu được lựa chọn."); }
    finally { setPrivacySaving(""); }
  }

  function addOffset() {
    const value = Number(offsetDraft);
    if (!/^[1-9]\d*$/.test(offsetDraft) || !Number.isInteger(value) || value < 1 || value > 90) { setOffsetError("Số ngày nhắc trước phải là số nguyên từ 1 đến 90 ngày."); return; }
    if (offsets.includes(value)) { setOffsetError("Mốc ngày này đã có trong danh sách."); return; }
    if (offsets.length >= 5) { setOffsetError("Bạn có thể chọn tối đa 5 mốc nhắc."); return; }
    setOffsets(current => [...current, value].sort((a, b) => b - a)); setOffsetDraft(""); setOffsetError("");
  }

  async function saveOffsets() {
    setOffsetSaving(true); setOffsetError("");
    try {
      const response = await fetch("/api/settings/reminders", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ offsetDays: offsets }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.message || "Không lưu được mốc nhắc.");
      setOffsets(data.offsetDays); setMessage("Đã cập nhật các mốc nhắc lịch trước.");
    } catch (cause) { setOffsetError(cause instanceof Error ? cause.message : "Không lưu được mốc nhắc."); }
    finally { setOffsetSaving(false); }
  }

  async function togglePrivacy(choice: Exclude<PrivacyChoice, "service_reminders">, enabled: boolean) {
    setPrivacySaving(choice); setError(""); setMessage("");
    try {
      const response = await fetch("/api/settings/privacy", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ choice, enabled }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.message || "Chưa lưu được lựa chọn.");
      setSettings(data); setMessage(enabled ? "Đã bật lựa chọn." : "Đã rút lựa chọn.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Chưa lưu được lựa chọn."); }
    finally { setPrivacySaving(""); }
  }

  async function saveSender(event: FormEvent) {
    event.preventDefault(); setSenderSaving(true); setSenderError(""); setSenderMessage("");
    try {
      const response = await fetch("/api/settings/email-sender", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ senderEmail, senderName, appPassword: appPassword || undefined, ...(sender?.configRevision ? { configRevision: sender.configRevision } : {}) }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.message || "Không thể lưu cấu hình Gmail.");
      setSender(data); setAppPassword(""); setSenderMessage("Đã lưu cấu hình Gmail an toàn."); setMailStatus(data.status);
    } catch (cause) { setSenderError(cause instanceof Error ? cause.message : "Không thể lưu cấu hình Gmail."); }
    finally { setSenderSaving(false); }
  }

  async function testSender() {
    setTestSending(true); setSenderError(""); setSenderMessage("");
    try {
      const response = await fetch("/api/settings/email-sender/test", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
      const data = await response.json(); if (!response.ok) throw new Error(data.message || "Không gửi được email thử.");
      setSender(current => current ? { ...current, lastTestedAt: data.lastTestedAt, lastTestSucceeded: true } : current);
      setMailStatus("ACTIVE"); setSenderMessage("Đã gửi email kiểm tra tới địa chỉ Admin đã xác minh.");
    } catch (cause) { setSenderError(cause instanceof Error ? cause.message : "Không gửi được email thử."); }
    finally { setTestSending(false); }
  }

  async function deleteMyAccount() {
    if (!window.confirm("Xóa tài khoản và dữ liệu đang hoạt động? Thao tác này không thể hoàn tác.")) return;
    setDeleting(true); setError(""); setDeletionStatus("");
    try {
      const response = await fetch("/api/account/delete", { method: "POST" }); const data = await response.json();
      if (!response.ok && response.status !== 202) throw new Error(data.message || "Chưa xử lý được yêu cầu xóa.");
      setDeletionStatus(data.status);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Chưa xử lý được yêu cầu xóa."); }
    finally { setDeleting(false); }
  }

  return <section aria-label="Cài đặt" className="settings-page settings-redesign">
    <header className="settings-header"><div><p className="settings-eyebrow">Không gian của bạn</p><h1>Cài đặt</h1><p>Quản lý tài khoản, lịch nhắc, quyền riêng tư và dữ liệu.</p></div></header>
    {error && <p role="alert" className="settings-feedback alert">{error}</p>}
    {message && <p role="status" className="settings-feedback status">{message}</p>}

    <section className="settings-section" aria-labelledby="settings-account-title">
      <div className="settings-section-heading"><span>01</span><div><h2 id="settings-account-title" className="uppercase font-bold tracking-wide">Thông tin tài khoản</h2><p>Chỉnh sửa tên hiển thị; thông tin đăng nhập vẫn được bảo vệ.</p></div></div>
      <form className="settings-profile-form" onSubmit={saveProfile}>
        <label>Tên hiển thị {editingName ? <input autoFocus maxLength={255} value={nameDraft} onChange={event => setNameDraft(event.target.value)} aria-describedby="profile-name-help" /> : <span>{profile.name}</span>}</label>
        {editingName && <small id="profile-name-help">Từ 1 đến 255 ký tự.</small>}
        <label>Email đăng nhập <span>{profile.email} {profile.emailVerified && <em>Đã xác minh</em>}</span></label>
        <label>Vai trò tài khoản <span>{roleLabel}</span></label>
        <label>Ngày tham gia <span>{createdLabel}</span></label>
        {editingName ? <div className="settings-inline-actions"><button type="submit" disabled={profileSaving}>{profileSaving ? "Đang lưu…" : "Lưu thay đổi"}</button><button type="button" onClick={() => { setEditingName(false); setNameDraft(profile.name); }}>Hủy</button></div> : <button type="button" onClick={() => { setNameDraft(profile.name); setEditingName(true); }}>Chỉnh sửa tên</button>}
      </form>
    </section>

    <section className="settings-section" aria-labelledby="settings-reminders-title">
      <div className="settings-section-heading"><span>02</span><div><h2 id="settings-reminders-title" className="uppercase font-bold tracking-wide">Nhắc lịch & Gmail</h2><p>Chọn mốc nhắc và xem tình trạng dịch vụ gửi.</p></div></div>
      {actorRole === "USER" ? <>
        <label className="settings-toggle-row"><span><strong>Nhắc lịch qua email</strong><small>Bạn có thể bật hoặc tắt bất cứ lúc nào.</small></span><input type="checkbox" checked={Boolean(settings?.serviceRemindersEnabled)} disabled={!settings || privacySaving !== ""} onChange={event => void setReminderConsent(event.target.checked)} /></label>
        <div className="settings-mail-status"><span aria-hidden="true" className={mailStatus === "ACTIVE" ? "status-dot active" : "status-dot"} /> Dịch vụ gửi thông báo Gmail: <strong>{mailStatus === "ACTIVE" ? "Đang hoạt động" : "Tính năng gửi email tạm hoãn"}</strong></div>
        <div className="settings-offset-editor"><div><h3 className="uppercase font-bold tracking-wide">Mốc nhắc trước</h3><p>Chọn tối đa 5 mốc từ 1 đến 90 ngày. Mặc định: 14, 7 và 1 ngày.</p></div>
          <div className="settings-offset-chips">{offsets.map(offset => <button key={offset} type="button" aria-label={`Xóa mốc ${offset} ngày`} onClick={() => setOffsets(current => current.filter(item => item !== offset))}>{offset} ngày <span aria-hidden="true">×</span></button>)}{!offsets.length && <span>Không có mốc nhắc tùy chỉnh.</span>}</div>
          <div className="settings-offset-add"><label htmlFor="reminder-offset">Thêm mốc ngày</label><input id="reminder-offset" type="number" min={1} max={90} step={1} value={offsetDraft} onChange={event => setOffsetDraft(event.target.value)} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); addOffset(); } }} /><button type="button" onClick={addOffset} disabled={offsets.length >= 5}>Thêm</button><button type="button" onClick={() => void saveOffsets()} disabled={offsetSaving}>{offsetSaving ? "Đang lưu…" : "Lưu mốc nhắc"}</button></div>
          {offsetError && <p role="alert" className="settings-feedback alert">{offsetError}</p>}
        </div>
      </> : <form className="settings-sender-form" onSubmit={saveSender}>
        <h3 className="uppercase font-bold tracking-wide">Cấu hình Gmail Hệ thống (Admin)</h3>
        <div className="settings-mail-status"><span aria-hidden="true" className={sender?.status === "ACTIVE" ? "status-dot active" : "status-dot"} /> Gmail hệ thống: <strong>{sender?.status === "ACTIVE" ? "Đang hoạt động" : sender?.configured ? "Đã tạm dừng" : "Chưa cấu hình"}</strong></div>
        <label>Địa chỉ email gửi<input type="email" required maxLength={255} value={senderEmail} onChange={event => setSenderEmail(event.target.value)} /></label>
        <label>Tên người gửi<input required maxLength={128} value={senderName} onChange={event => setSenderName(event.target.value)} /></label>
        <label>Mật khẩu ứng dụng Gmail<input type="password" autoComplete="new-password" value={appPassword} onChange={event => setAppPassword(event.target.value)} placeholder={sender?.hasAppPassword ? "Đã lưu an toàn · để trống để giữ nguyên" : "Nhập mật khẩu ứng dụng"} /></label>
        <p className="settings-secret-note">Mật khẩu được mã hóa ở máy chủ và không hiển thị lại. Chỉ nhập lại khi cần thay đổi.</p>
        <div className="settings-inline-actions"><button type="submit" disabled={senderSaving}>{senderSaving ? "Đang lưu…" : "Lưu cấu hình Gmail"}</button><button type="button" onClick={() => void testSender()} disabled={!sender?.configured || sender?.status !== "ACTIVE" || testSending}>{testSending ? "Đang gửi thử…" : "Gửi email thử nghiệm"}</button></div>
        {senderError && <p role="alert" className="settings-feedback alert">{senderError}</p>}{senderMessage && <p role="status" className="settings-feedback status">{senderMessage}</p>}
      </form>}
    </section>

    <section className="settings-section" aria-labelledby="settings-privacy-title">
      <div className="settings-section-heading"><span>03</span><div><h2 id="settings-privacy-title" className="uppercase font-bold tracking-wide">Quyền riêng tư & cá nhân hóa</h2><p>Mỗi lựa chọn độc lập, có thể thay đổi bất cứ lúc nào.</p></div></div>
      <div className="settings-choices-list">{privacyChoices.map(choice => <label key={choice.key} className="settings-choice-card"><input type="checkbox" checked={Boolean(settings?.[choice.field])} disabled={!settings || privacySaving !== ""} onChange={event => void togglePrivacy(choice.key, event.target.checked)} aria-label={choice.title} /><span><strong>{choice.title}</strong><small>{choice.description}</small></span></label>)}</div>
    </section>

    {showDataManagementSection && (
      <section className="settings-section" aria-labelledby="settings-data-title">
        <div className="settings-section-heading"><span>04</span><div><h2 id="settings-data-title" className="uppercase font-bold tracking-wide">Quản trị dữ liệu</h2><p>Tải bản sao dữ liệu hoặc gửi yêu cầu xóa tài khoản.</p></div></div>
        <div className="settings-export-section"><h3 className="uppercase font-bold tracking-wide">Tải dữ liệu của bạn</h3><p>Bản JSON gồm hồ sơ và dữ liệu trong Memoha; CSV tải từng bảng riêng.</p><div className="settings-export-actions"><a href="/api/account/export?format=json" className="settings-btn-primary">Tải JSON</a><div className="settings-csv-group"><label htmlFor="export-table">Bảng CSV</label><select id="export-table" value={exportTable} onChange={event => setExportTable(event.target.value as (typeof exportTables)[number])}>{exportTables.map(table => <option key={table} value={table}>{table}</option>)}</select><a href={`/api/account/export?format=csv&table=${exportTable}`} className="settings-btn-link">Tải CSV ↗</a></div></div></div>
        <div className="settings-delete-section"><h3 className="uppercase font-bold tracking-wide">Xóa tài khoản</h3><p className="settings-delete-warning">Yêu cầu sẽ chặn quyền truy cập ngay. Nếu quá trình xóa chưa hoàn tất, bạn có thể đăng nhập lại để thử tiếp. Bản sao lưu được xử lý theo thời hạn lưu giữ đã công bố.</p>
          {deletionStatus === "PENDING" && <p role="status" className="settings-feedback status">Quyền truy cập đã bị chặn; dữ liệu đang chờ xóa. Hãy thử lại sau.</p>}
          {deletionStatus === "DELETED" ? <p role="status" className="settings-feedback status">Tài khoản và dữ liệu đang hoạt động đã được xóa.</p> : <button type="button" onClick={deleteMyAccount} disabled={deleting} className="settings-delete-btn">{deleting ? "Đang xử lý…" : deletionStatus === "PENDING" ? "Thử xóa lại" : "Yêu cầu xóa tài khoản"}</button>}
        </div>
      </section>
    )}
  </section>;
}
