"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, Check, Image as ImageIcon, LoaderCircle, MessageSquareText, Paperclip, X } from "lucide-react";

type FeedbackStatus = "NEW" | "IN_PROGRESS" | "RESOLVED";
type Feedback = { id: string; status: FeedbackStatus; category: string; title: string; userName: string; userAvatar: string | null; createdAt: string; hasAttachment: boolean; hasInternalNotes: boolean };
type Detail = Feedback & { userEmail: string; description: string; attachmentUrl: string | null; internalNotes: string | null; updatedAt: string };

const columns: { status: FeedbackStatus; label: string; tint: string }[] = [
  { status: "NEW", label: "Mới tiếp nhận", tint: "border-amber-200 bg-amber-50/50" },
  { status: "IN_PROGRESS", label: "Đang xử lý", tint: "border-orange-200 bg-orange-50/50" },
  { status: "RESOLVED", label: "Đã hoàn tất", tint: "border-orange-200 bg-orange-50/50" },
];
const categoryLabels: Record<string, string> = { SYSTEM_BUG: "Lỗi hệ thống", UIUX_ISSUE: "Giao diện UI/UX", FEATURE_REQUEST: "Tính năng mới" };

export default function AdminFeedbacksPage() {
  const [items, setItems] = useState<Feedback[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<FeedbackStatus | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [note, setNote] = useState("");
  const [lightbox, setLightbox] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/admin/feedbacks", { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Không tải được góp ý.");
      setItems(body.items);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Không kết nối được máy chủ."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (!selectedId && !lightbox) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") { if (lightbox) setLightbox(false); else { setSelectedId(null); setDetail(null); } } };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedId, lightbox]);

  const counts = useMemo(() => Object.fromEntries(columns.map(column => [column.status, items.filter(item => item.status === column.status).length])) as Record<FeedbackStatus, number>, [items]);

  async function openDetail(item: Feedback) {
    setSelectedId(item.id); setDetail(null); setNote(""); setError("");
    try {
      const response = await fetch(`/api/admin/feedbacks/${item.id}`, { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Không tải được chi tiết góp ý.");
      setDetail(body); setNote(body.internalNotes || "");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Không kết nối được máy chủ."); }
  }

  async function moveFeedback(id: string, status: FeedbackStatus) {
    const current = items.find(item => item.id === id);
    if (!current || current.status === status || savingId) return;
    const previous = items;
    setSavingId(id); setError("");
    setItems(rows => rows.map(item => item.id === id ? { ...item, status } : item));
    try {
      const response = await fetch(`/api/admin/feedbacks/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Không cập nhật được trạng thái.");
      if (detail?.id === id) setDetail(value => value ? { ...value, status: body.status } : value);
    } catch (cause) {
      setItems(previous);
      setError(cause instanceof Error ? cause.message : "Không cập nhật được trạng thái; đã khôi phục vị trí thẻ.");
    } finally { setSavingId(null); setDragging(null); setDropTarget(null); }
  }

  async function saveNote() {
    if (!detail || savingId) return;
    setSavingId(detail.id); setError("");
    try {
      const response = await fetch(`/api/admin/feedbacks/${detail.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ internalNotes: note || null }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Không lưu được ghi chú.");
      setDetail(value => value ? { ...value, internalNotes: body.internalNotes, updatedAt: body.updatedAt } : value);
      setItems(rows => rows.map(item => item.id === detail.id ? { ...item, hasInternalNotes: Boolean(note.trim()) } : item));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Không kết nối được máy chủ."); }
    finally { setSavingId(null); }
  }

  return <section className="space-y-6" aria-label="Quản lý góp ý">
    <header><h1 className="font-heading text-3xl font-semibold text-stone-900">Góp ý &amp; Báo lỗi</h1><p className="mt-2 max-w-2xl text-sm text-stone-600">Sắp xếp phản hồi theo tiến độ, mở thẻ để đọc nội dung và ghi chú nội bộ.</p></header>
    {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"><AlertCircle size={17} className="mt-0.5 shrink-0"/>{error}<button type="button" className="ml-auto underline" onClick={() => void load()}>Tải lại</button></div>}
    {loading ? <p role="status" className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-stone-600">Đang tải góp ý…</p> : <div className="grid items-start gap-4 lg:grid-cols-3">
      {columns.map(column => <section key={column.status} aria-label={`${column.label}: ${counts[column.status]}`} onDragOver={event => { event.preventDefault(); setDropTarget(column.status); }} onDragLeave={event => { if (event.currentTarget === event.target) setDropTarget(null); }} onDrop={event => { event.preventDefault(); const id = event.dataTransfer.getData("text/plain") || dragging; if (id) void moveFeedback(id, column.status); setDropTarget(null); }} className={`min-h-64 rounded-2xl border p-3 transition-colors ${column.tint} ${dropTarget === column.status ? "ring-2 ring-orange-700 ring-offset-2" : ""}`}>
        <header className="mb-3 flex items-center justify-between px-1"><h2 className="font-semibold text-stone-800">{column.label}</h2><span className="min-w-8 rounded-full bg-white px-2 py-1 text-center text-xs font-semibold tabular-nums text-stone-600">{counts[column.status]}</span></header>
        <div className="space-y-3">
          {items.filter(item => item.status === column.status).map(item => <article key={item.id} draggable onDragStart={event => { event.dataTransfer.setData("text/plain", item.id); event.dataTransfer.effectAllowed = "move"; setDragging(item.id); }} onDragEnd={() => { setDragging(null); setDropTarget(null); }} className={`cursor-grab rounded-xl border border-stone-200 bg-white p-4 shadow-sm transition-opacity active:cursor-grabbing ${dragging === item.id ? "opacity-50" : ""}`}>
            <button type="button" onClick={() => void openDetail(item)} className="w-full text-left"><div className="flex items-start justify-between gap-2"><span className="rounded-full bg-stone-100 px-2.5 py-1 text-[11px] font-medium text-stone-700">{categoryLabels[item.category] || item.category}</span><time className="shrink-0 text-[11px] text-stone-500" dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleDateString("vi-VN")}</time></div><h3 className="mt-3 line-clamp-2 font-semibold leading-snug text-stone-900">{item.title}</h3><p className="mt-2 truncate text-sm text-stone-600">{item.userName}</p><div className="mt-3 flex items-center gap-2 text-stone-500">{item.hasAttachment && <span title="Có ảnh đính kèm"><Paperclip size={14}/></span>}{item.hasInternalNotes && <span title="Có ghi chú nội bộ"><MessageSquareText size={14}/></span>}<span className="ml-auto text-xs">Mở chi tiết →</span></div></button>
          </article>)}
          {!items.some(item => item.status === column.status) && <p className="rounded-xl border border-dashed border-stone-300 bg-white/70 p-5 text-center text-sm text-stone-500">Chưa có góp ý ở cột này</p>}
        </div>
      </section>)}
    </div>}

    {selectedId && <div className="fixed inset-0 z-[70] flex justify-end bg-black/35 backdrop-blur-sm" onMouseDown={event => { if (event.target === event.currentTarget) { setSelectedId(null); setDetail(null); } }}><section role="dialog" aria-modal="true" aria-labelledby="feedback-detail-title" className="flex h-full w-full max-w-2xl flex-col overflow-y-auto bg-[#fffdf8] shadow-2xl">
      <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-stone-200 bg-[#fffdf8]/95 p-5 backdrop-blur-sm"><div><p className="text-xs font-semibold uppercase tracking-wide text-orange-800">Chi tiết góp ý</p><h2 id="feedback-detail-title" className="mt-1 font-heading text-xl font-bold uppercase tracking-wide text-stone-900">{detail?.title || "Đang tải…"}</h2></div><button type="button" aria-label="Đóng chi tiết" onClick={() => { setSelectedId(null); setDetail(null); }} className="grid size-10 place-items-center rounded-full hover:bg-stone-100"><X size={20}/></button></header>
      {detail ? <div className="space-y-6 p-5 sm:p-7"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-medium text-stone-700">{categoryLabels[detail.category] || detail.category}</span><span className="text-xs text-stone-500">{detail.userName} · {detail.userEmail}</span></div>
        <label className="block text-sm font-semibold text-stone-800">Trạng thái<select value={detail.status} disabled={savingId === detail.id} onChange={event => void moveFeedback(detail.id, event.target.value as FeedbackStatus)} className="mt-2 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 font-normal"><option value="NEW">Mới tiếp nhận</option><option value="IN_PROGRESS">Đang xử lý</option><option value="RESOLVED">Đã hoàn tất</option></select></label>
        <section><h3 className="text-sm font-semibold text-stone-800">Mô tả</h3><p className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-white p-4 text-sm leading-6 text-stone-700">{detail.description}</p></section>
        {detail.attachmentUrl && <section><h3 className="mb-2 text-sm font-semibold text-stone-800">Ảnh đính kèm</h3><button type="button" onClick={() => setLightbox(true)} className="group relative overflow-hidden rounded-xl border border-stone-200 bg-white"><img src={detail.attachmentUrl} alt="Ảnh đính kèm trong góp ý" className="max-h-72 max-w-full object-contain"/><span className="absolute inset-0 flex items-center justify-center bg-black/0 text-white opacity-0 transition group-hover:bg-black/20 group-hover:opacity-100"><ImageIcon size={24}/></span></button></section>}
        <section><div className="flex items-center justify-between"><h3 className="text-sm font-semibold text-stone-800">Ghi chú nội bộ</h3><span className="text-xs text-stone-500">Chỉ quản trị viên · {note.length}/2000</span></div><textarea rows={5} maxLength={2000} value={note} onChange={event => setNote(event.target.value)} className="mt-2 w-full resize-y rounded-xl border border-stone-300 bg-white p-3 text-sm outline-none focus:border-orange-700 focus:ring-2 focus:ring-orange-100" placeholder="Ghi chú xử lý nội bộ…"/><div className="mt-2 flex justify-end"><button type="button" disabled={savingId === detail.id} onClick={() => void saveNote()} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-orange-800 px-4 text-sm font-semibold text-white hover:bg-orange-900 disabled:opacity-50">{savingId === detail.id ? <LoaderCircle className="animate-spin" size={15}/> : <Check size={15}/>} Lưu ghi chú</button></div></section>
      </div> : <p role="status" className="p-6 text-sm text-stone-600">Đang tải nội dung góp ý…</p>}
    </section></div>}
    {lightbox && detail?.attachmentUrl && <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/90 p-4" onMouseDown={event => { if (event.target === event.currentTarget) setLightbox(false); }}><button type="button" aria-label="Đóng ảnh" onClick={() => setLightbox(false)} className="absolute right-4 top-4 grid size-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"><X/></button><img src={detail.attachmentUrl} alt="Ảnh góp ý phóng to" className="max-h-[90vh] max-w-[94vw] object-contain"/></div>}
  </section>;
}
