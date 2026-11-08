"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, Users, UserPlus, LockKeyhole, X, ShieldCheck, MoreVertical } from "lucide-react";

type Account = { id: string; name: string; email: string; emailVerified: boolean; image: string | null; appRole: "USER" | "CATALOG_ADMIN"; accountStatus: string; createdAt: string; lastActivityAt: string | null; initials: string };
type Detail = { account: Account; session: { lastLoginAt: string; ipAddress: string | null; userAgent: string | null } | null; metrics: { totalRelatives: number; totalEvents: number } };
type PageData = { items: Account[]; currentAdminId: string; pagination: { page: number; limit: number; totalItems: number; totalPages: number; hasPreviousPage: boolean; hasNextPage: boolean } };
const statusLabel: Record<string, string> = { ACTIVE: "Hoạt động", DISABLED: "Đã khóa", DELETION_PENDING: "Chờ xóa", PENDING_EMAIL: "Chưa kích hoạt", PENDING_CONSENT: "Chưa kích hoạt" };

export default function AdminAccountsPage() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [search, setSearch] = useState(params.get("search") || "");
  const [status, setStatus] = useState(params.get("status") || "ALL");
  const [role, setRole] = useState(params.get("role") || "ALL");
  const [page, setPage] = useState(Math.max(1, Number(params.get("page")) || 1));
  const [stats, setStats] = useState({ totalUsers: 0, activeUsers: 0, newUsersThisWeek: 0, lockedUsers: 0, pendingDeletion: 0, activeAdmins: 0 });
  const [data, setData] = useState<PageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Account | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [confirm, setConfirm] = useState<{ account: Account; action: "DISABLED" | "ACTIVE" | "DELETE" } | null>(null);
  const [reason, setReason] = useState("");
  const [emailConfirmation, setEmailConfirmation] = useState("");
  const [notice, setNotice] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSearch(params.get("search") || "");
    setStatus(params.get("status") || "ALL");
    setRole(params.get("role") || "ALL");
    setPage(Math.max(1, Number(params.get("page")) || 1));
  }, [params]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); searchRef.current?.focus(); }
      if (event.key === "Escape" && selected) { setSelected(null); setDetail(null); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selected]);

  const query = useMemo(() => new URLSearchParams({ page: String(page), limit: "10", search, status, role }), [page, search, status, role]);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [list, summary] = await Promise.all([fetch(`/api/admin/users?${query}`, { cache: "no-store" }), fetch("/api/admin/users/stats", { cache: "no-store" })]);
      const listJson = await list.json();
      if (!list.ok) throw new Error(listJson.message || "Không tải được tài khoản.");
      setData(listJson); if (summary.ok) setStats(await summary.json());
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Không kết nối được máy chủ."); }
    finally { setLoading(false); }
  }, [query]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 300);
    return () => window.clearTimeout(timer);
  }, [load]);
  useEffect(() => {
    const next = new URLSearchParams();
    if (page > 1) next.set("page", String(page));
    if (search) next.set("search", search);
    if (status !== "ALL") next.set("status", status);
    if (role !== "ALL") next.set("role", role);
    const value = next.toString();
    router.replace(value ? `${pathname}?${value}` : pathname, { scroll: false });
  }, [page, search, status, role, pathname, router]);

  async function openDetail(account: Account) {
    setSelected(account); setDetail(null);
    const response = await fetch(`/api/admin/users/${account.id}`, { cache: "no-store" });
    const body = await response.json();
    if (response.ok) setDetail(body); else setError(body.message || "Không tải được hồ sơ.");
  }

  async function performAction() {
    if (!confirm) return;
    const { account, action } = confirm;
    const response = action === "DELETE"
      ? await fetch(`/api/admin/users/${account.id}`, { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ emailConfirmation, reason }) })
      : await fetch(`/api/admin/users/${account.id}/status`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: action, reason }) });
    const body = await response.json();
    if (!response.ok) { setError(body.message || "Không thể hoàn tất thao tác."); return; }
    setNotice(action === "DELETE" ? body.status === "PENDING" ? "Đã tiếp nhận yêu cầu xóa; tài khoản đang chờ xử lý." : "Đã xóa tài khoản." : action === "ACTIVE" ? "Đã mở khóa tài khoản." : "Đã khóa tài khoản.");
    setConfirm(null); setSelected(null); setReason(""); setEmailConfirmation(""); await load();
  }

  function resetFilters() { setSearch(""); setStatus("ALL"); setRole("ALL"); setPage(1); }

  return <section className="space-y-6" aria-label="Quản lý người dùng">
    <header><h1 className="font-heading text-3xl font-semibold text-stone-900">Quản lý người dùng</h1><p className="mt-2 max-w-2xl text-sm text-stone-600">Theo dõi tài khoản, hoạt động gần nhất và quyền truy cập Memoha.</p></header>
    {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}<button className="ml-3 underline" onClick={() => void load()}>Thử lại</button></div>}
    {notice && <p role="status" className="rounded-xl bg-orange-50 p-3 text-sm text-orange-800">{notice}<button className="ml-3 underline" onClick={() => setNotice("")}>Đóng</button></p>}
    <section aria-label="Thống kê tài khoản" className="grid gap-3 md:grid-cols-3">
      {[{ icon: Users, label: "Tổng tài khoản", value: stats.totalUsers }, { icon: UserPlus, label: "Đang hoạt động", value: stats.activeUsers }, { icon: LockKeyhole, label: "Đang khóa", value: stats.lockedUsers }, { icon: X, label: "Chờ xóa", value: stats.pendingDeletion }].map(card => <article key={card.label} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"><div className="flex items-center gap-2 text-sm text-stone-600"><card.icon size={17} aria-hidden="true" />{card.label}</div><p className="mt-2 text-3xl font-bold tabular-nums text-stone-900">{card.value.toLocaleString("vi-VN")}</p></article>)}
    </section>
    <section className="space-y-4" aria-label="Danh sách tài khoản">
      <div className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-3 md:flex-row">
        <label className="flex min-h-11 flex-1 items-center gap-2 rounded-xl border border-stone-300 px-3"><Search size={17} aria-hidden="true" /><span className="sr-only">Tìm theo tên hoặc email</span><input ref={searchRef} maxLength={100} className="min-w-0 flex-1 bg-transparent outline-none" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Tìm theo tên hoặc email… (⌘K)" />{search && <button type="button" aria-label="Xóa tìm kiếm" onClick={() => { setSearch(""); setPage(1); }}><X size={16} /></button>}</label>
        <label className="sr-only" htmlFor="account-status">Trạng thái</label><select id="account-status" className="min-h-11 rounded-xl border border-stone-300 px-3" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}><option value="ALL">Tất cả trạng thái</option><option value="ACTIVE">Đang hoạt động</option><option value="DISABLED">Đã khóa</option><option value="DELETION_PENDING">Đang chờ xóa</option><option value="PENDING_ONBOARDING">Chưa kích hoạt</option></select>
        <label className="sr-only" htmlFor="account-role">Vai trò</label><select id="account-role" className="min-h-11 rounded-xl border border-stone-300 px-3" value={role} onChange={e => { setRole(e.target.value); setPage(1); }}><option value="ALL">Tất cả vai trò</option><option value="USER">Thành viên</option><option value="CATALOG_ADMIN">Quản trị viên</option></select>
      </div>
      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
        {loading ? <div role="status" className="space-y-3 p-6">Đang tải tài khoản…</div> : !data?.items.length ? <div className="space-y-3 p-10 text-center"><Users className="mx-auto text-stone-400"/><h2 className="font-semibold">Không tìm thấy tài khoản nào phù hợp</h2><p className="text-sm text-stone-600">Thử từ khóa khác hoặc xóa bộ lọc.</p><button className="rounded-full bg-orange-800 px-4 py-2 text-white" onClick={resetFilters}>Xóa bộ lọc</button></div> : <div className="overflow-x-auto"><table className="w-full min-w-[1080px] text-left text-sm"><thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-600"><tr>{["Người dùng", "Email", "Ngày tham gia", "Hoạt động gần nhất", "Vai trò", "Trạng thái", "Thao tác"].map(label => <th key={label} scope="col" className="px-4 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-stone-100">{data.items.map(account => <tr key={account.id} className="hover:bg-stone-50/70"><td className="px-4 py-3"><button className="flex items-center gap-3 text-left" onClick={() => void openDetail(account)}><span className="grid size-10 place-items-center overflow-hidden rounded-full bg-orange-100 font-semibold text-orange-900">{account.image ? <img src={account.image} alt="" referrerPolicy="no-referrer" className="size-full object-cover" onError={e => e.currentTarget.remove()}/> : account.initials}</span><span className="font-medium text-stone-900">{account.name}{account.id === data.currentAdminId && <small className="ml-2 text-stone-500">(Bạn)</small>}</span></button></td><td className="px-4 py-3"><span className="block break-all font-mono text-xs">{account.email}</span><span className="mt-1 inline-flex items-center gap-1 text-xs text-stone-500">{account.emailVerified && <ShieldCheck size={13} className="text-orange-700"/>}{account.emailVerified ? "Đã xác minh" : "Chưa xác minh"}</span></td><td className="px-4 py-3">{new Date(account.createdAt).toLocaleDateString("vi-VN")}</td><td className="px-4 py-3 text-xs text-stone-600">{account.lastActivityAt ? new Date(account.lastActivityAt).toLocaleString("vi-VN") : "Chưa có phiên hoạt động"}</td><td className="px-4 py-3">{account.appRole === "USER" ? "Thành viên" : "Quản trị viên"}</td><td className="px-4 py-3">{statusLabel[account.accountStatus] || account.accountStatus}</td><td className="px-4 py-3">
  <details className="relative">
    <summary className="grid size-9 cursor-pointer list-none place-items-center rounded-lg text-stone-600 hover:bg-stone-100" aria-label="Tác vụ tài khoản"><MoreVertical size={17} aria-hidden="true" /></summary>
    <div className="absolute right-0 z-20 mt-1 min-w-48 rounded-xl border border-stone-200 bg-white p-1.5 shadow-lg">
      <button className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-stone-50" onClick={event => { event.currentTarget.closest("details")?.removeAttribute("open"); void openDetail(account); }}>Xem chi tiết</button>
      {account.id !== data.currentAdminId && account.accountStatus === "ACTIVE" && <button className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50" disabled={account.appRole === "CATALOG_ADMIN" && stats.activeAdmins <= 1} title={account.appRole === "CATALOG_ADMIN" && stats.activeAdmins <= 1 ? "Phải còn ít nhất một quản trị viên hoạt động." : undefined} onClick={event => { event.currentTarget.closest("details")?.removeAttribute("open"); setConfirm({ account, action: "DISABLED" }); }}>Khóa tài khoản</button>}
      {account.id !== data.currentAdminId && account.accountStatus === "DISABLED" && <button className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-stone-50" onClick={event => { event.currentTarget.closest("details")?.removeAttribute("open"); setConfirm({ account, action: "ACTIVE" }); }}>Mở khóa tài khoản</button>}
      {account.id !== data.currentAdminId && <button className="w-full rounded-lg px-3 py-2 text-left text-sm text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50" disabled={account.appRole === "CATALOG_ADMIN" && account.accountStatus === "ACTIVE" && stats.activeAdmins <= 1} title={account.appRole === "CATALOG_ADMIN" && account.accountStatus === "ACTIVE" && stats.activeAdmins <= 1 ? "Không thể xóa quản trị viên cuối cùng." : undefined} onClick={event => { event.currentTarget.closest("details")?.removeAttribute("open"); setConfirm({ account, action: "DELETE" }); }}>Xóa tài khoản</button>}
    </div>
  </details>
</td></tr>)}</tbody></table></div>}
      </div>
      {data && data.pagination.totalPages > 1 && <nav aria-label="Phân trang tài khoản" className="flex flex-wrap items-center justify-between gap-3"><span className="text-sm text-stone-600">Hiển thị {(page - 1) * 10 + 1}–{Math.min(page * 10, data.pagination.totalItems)} trên {data.pagination.totalItems} người dùng</span><div className="flex gap-1"><button className="min-h-11 rounded-lg border px-3 disabled:opacity-50" disabled={!data.pagination.hasPreviousPage} onClick={() => setPage(page - 1)}>← Trước</button>{Array.from({ length: data.pagination.totalPages }, (_, i) => i + 1).map(n => <button key={n} aria-current={n === page ? "page" : undefined} className={`min-h-11 min-w-11 rounded-lg border px-3 ${n === page ? "bg-orange-800 text-white" : ""}`} onClick={() => setPage(n)}>{n}</button>)}<button className="min-h-11 rounded-lg border px-3 disabled:opacity-50" disabled={!data.pagination.hasNextPage} onClick={() => setPage(page + 1)}>Sau →</button></div></nav>}
    </section>

    {selected && <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm" onMouseDown={e => { if (e.target === e.currentTarget) { setSelected(null); setDetail(null); } }}><aside role="dialog" aria-modal="true" aria-labelledby="account-detail-title" className="ml-auto flex h-full w-full max-w-xl flex-col bg-white p-5 shadow-xl"><header className="flex items-start justify-between"><div><h2 id="account-detail-title" className="text-xl font-bold uppercase tracking-wide">Hồ sơ tài khoản</h2><p className="mt-1 text-sm text-stone-600">Chỉ xem thông tin tài khoản</p></div><button aria-label="Đóng chi tiết" onClick={() => { setSelected(null); setDetail(null); }}><X/></button></header>{detail ? <div className="mt-6 space-y-5 overflow-y-auto"><dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">{[["Tên", detail.account.name], ["Email", detail.account.email], ["Vai trò", detail.account.appRole], ["Trạng thái", statusLabel[detail.account.accountStatus]], ["Ngày tạo", new Date(detail.account.createdAt).toLocaleString("vi-VN")], ["Đăng nhập gần nhất", detail.session ? new Date(detail.session.lastLoginAt).toLocaleString("vi-VN") : "Chưa có phiên hoạt động"], ["IP", detail.session?.ipAddress || "—"], ["Thiết bị", detail.session?.userAgent || "—"], ["Người thân", String(detail.metrics.totalRelatives)], ["Sự kiện", String(detail.metrics.totalEvents)]].map(([label, value]) => <div key={label} className="rounded-xl bg-stone-50 p-3"><dt className="text-xs text-stone-500">{label}</dt><dd className="mt-1 break-words text-sm">{value}</dd></div>)}</dl></div> : <p role="status" className="mt-8">Đang tải hồ sơ…</p>}</aside></div>}
    {confirm && <div className="fixed inset-0 z-[60] grid place-items-center bg-black/40 p-4 backdrop-blur-md"><section role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-5 shadow-xl"><h2 id="confirm-title" className="text-lg font-bold uppercase tracking-wide">{confirm.action === "DELETE" ? "Xóa tài khoản" : confirm.action === "ACTIVE" ? "Mở khóa tài khoản" : "Khóa tài khoản"}</h2><p className="text-sm text-stone-700">{confirm.account.name} · {confirm.account.email}{confirm.action === "DELETE" ? ". Yêu cầu xóa sẽ thu hồi phiên và bắt đầu quy trình dọn dữ liệu." : confirm.action === "DISABLED" ? ". Tất cả phiên đăng nhập sẽ bị thu hồi." : ". Tài khoản sẽ có thể đăng nhập trở lại."}</p>{confirm.action === "DELETE" && <label className="block text-sm font-semibold">Nhập lại email để xác nhận<input className="mt-1 min-h-11 w-full rounded-lg border px-3" value={emailConfirmation} onChange={e => setEmailConfirmation(e.target.value)} /></label>}<label className="block text-sm font-semibold">Lý do (tùy chọn)<textarea className="mt-1 w-full rounded-lg border p-3" maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label><div className="flex justify-end gap-2"><button className="rounded-lg border px-4 py-2" onClick={() => setConfirm(null)}>Hủy</button><button className="rounded-lg bg-rose-700 px-4 py-2 text-white disabled:opacity-50" disabled={confirm.action === "DELETE" && emailConfirmation.trim().toLowerCase() !== confirm.account.email.toLowerCase()} onClick={() => void performAction()}>Xác nhận</button></div></section></div>}
  </section>;
}
