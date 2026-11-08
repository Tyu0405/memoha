"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, LoaderCircle, X } from "lucide-react";

const categories = [
  { value: "SYSTEM_BUG", label: "Lỗi hệ thống", active: "border-rose-300 bg-rose-50 text-rose-800" },
  { value: "UIUX_ISSUE", label: "Giao diện UI/UX", active: "border-orange-300 bg-orange-50 text-orange-800" },
  { value: "FEATURE_REQUEST", label: "Tính năng mới", active: "border-amber-300 bg-amber-50 text-amber-800" },
] as const;

export function FeedbackModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [category, setCategory] = useState<(typeof categories)[number]["value"]>("SYSTEM_BUG");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape" && !loading) onClose(); };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [loading, onClose]);

  function pickFile(next: File | undefined) {
    if (!next) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(next.type)) { setError("Chỉ hỗ trợ ảnh PNG, JPG hoặc WEBP."); return; }
    if (next.size > 5 * 1024 * 1024) { setError("Dung lượng ảnh không được vượt quá 5MB."); return; }
    setError(""); setFile(next);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setLoading(true);
    const form = new FormData();
    form.set("category", category); form.set("title", title); form.set("description", description);
    if (file) form.set("file", file);
    try {
      const response = await fetch("/api/feedbacks", { method: "POST", body: form });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Chưa gửi được góp ý.");
      onSuccess();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Không kết nối được máy chủ."); }
    finally { setLoading(false); }
  }

  return <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm" onMouseDown={event => { if (event.target === event.currentTarget && !loading) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="feedback-title" className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-stone-200 bg-[#fffdf8] p-5 shadow-2xl sm:p-7">
      <header className="flex items-start justify-between gap-4">
        <div><p className="text-xs font-semibold uppercase tracking-[.18em] text-orange-800">Memoha lắng nghe</p><h2 id="feedback-title" className="mt-1 font-heading text-2xl font-bold uppercase tracking-wide text-stone-900">Góp ý &amp; Báo lỗi</h2><p className="mt-2 text-sm text-stone-600">Ý kiến của bạn giúp chúng tôi hoàn thiện Memoha mỗi ngày.</p></div>
        <button type="button" aria-label="Đóng biểu mẫu" disabled={loading} onClick={onClose} className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-stone-100 disabled:opacity-50"><X size={20}/></button>
      </header>
      <form onSubmit={submit} className="mt-6 space-y-5">
        <fieldset disabled={loading}>
          <legend className="mb-2 text-sm font-semibold text-stone-800">Phân loại</legend>
          <div role="radiogroup" aria-label="Phân loại góp ý" className="grid gap-2 sm:grid-cols-3">
            {categories.map(item => <button key={item.value} type="button" role="radio" aria-checked={category === item.value} onClick={() => setCategory(item.value)} className={`min-h-11 rounded-xl border px-3 text-sm transition-colors ${category === item.value ? `${item.active} font-semibold` : "border-stone-200 bg-white text-stone-600 hover:bg-stone-50"}`}>{item.label}</button>)}
          </div>
        </fieldset>
        <label className="block text-sm font-semibold text-stone-800">Tiêu đề
          <input required minLength={5} maxLength={120} value={title} onChange={event => setTitle(event.target.value)} disabled={loading} placeholder="Tóm tắt ngắn gọn vấn đề hoặc ý tưởng" className="mt-2 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 font-normal outline-none focus:border-orange-700 focus:ring-2 focus:ring-orange-100" />
          <span className="mt-1 block text-xs font-normal text-stone-500">5–120 ký tự</span>
        </label>
        <label className="block text-sm font-semibold text-stone-800">Mô tả
          <textarea required minLength={5} maxLength={2000} rows={5} value={description} onChange={event => setDescription(event.target.value)} disabled={loading} placeholder="Mô tả các bước xảy ra lỗi hoặc điều bạn mong muốn…" className="mt-2 w-full resize-y rounded-xl border border-stone-300 bg-white p-3 font-normal outline-none focus:border-orange-700 focus:ring-2 focus:ring-orange-100" />
          <div className="mt-1 flex items-center justify-between text-xs font-normal">
            <span className="text-stone-500">5–2.000 ký tự</span>
            <span className={description.length >= 2000 ? "text-rose-700" : description.length > 1800 ? "text-amber-700" : "text-stone-500"}>{description.length} / 2000</span>
          </div>
        </label>
        <div>
          <p className="mb-2 text-sm font-semibold text-stone-800">Ảnh minh họa <span className="font-normal text-stone-500">(tùy chọn, tối đa 5 MB)</span></p>
          <button type="button" disabled={loading} onClick={() => fileRef.current?.click()} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); pickFile(event.dataTransfer.files[0]); }} className="flex min-h-24 w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-stone-300 bg-white px-4 py-5 text-sm text-stone-600 hover:border-orange-600 hover:bg-orange-50/40 disabled:opacity-60">
            <ImagePlus size={21} aria-hidden="true"/><span>Kéo ảnh vào đây hoặc bấm để chọn PNG, JPG, WEBP</span>
          </button>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={event => pickFile(event.target.files?.[0])} />
          {file && <div className="mt-3 flex items-center gap-3 rounded-xl border border-stone-200 bg-white p-2"><img src={preview} alt="Xem trước ảnh góp ý" className="size-16 rounded-lg object-cover"/><span className="min-w-0 flex-1 truncate text-sm text-stone-700">{file.name}</span><button type="button" aria-label="Xóa ảnh đã chọn" disabled={loading} onClick={() => { setFile(null); if (fileRef.current) fileRef.current.value = ""; }} className="grid size-9 place-items-center rounded-full text-rose-700 hover:bg-rose-50"><X size={17}/></button></div>}
        </div>
        {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-stone-200 pt-4">
          <button type="button" disabled={loading} onClick={onClose} className="min-h-11 rounded-full border border-stone-300 px-5 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50">Hủy</button>
          <button type="submit" disabled={loading || title.trim().length < 5 || description.trim().length < 5} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-orange-800 px-5 text-sm font-semibold text-white hover:bg-orange-900 disabled:cursor-not-allowed disabled:opacity-50">{loading && <LoaderCircle className="animate-spin" size={16}/>} {loading ? "Đang gửi…" : "Gửi góp ý"}</button>
        </div>
      </form>
    </section>
  </div>;
}
