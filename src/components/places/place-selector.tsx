"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { PlaceSelection } from "../../features/places/activity-types.ts";
import { VALID_PLACE_CATEGORIES } from "../../features/places/types.ts";

export type PlaceChoice = { selection: PlaceSelection; name: string; address: string | null; city: string | null };
export type PlaceHint = { source: "CATALOG" | "USER"; placeId: string };
export type PlaceRow = { placeId?: string; userPlaceId?: string; title: string; address: string | null; city: string; version: string };
export const placeInputClass = "w-full min-w-0 rounded-xl border border-border bg-background px-3 py-2 text-sm";
export const placeButtonClass = "min-h-11 rounded-xl border border-border px-3 py-2 text-sm disabled:opacity-50";

export function choiceFromRow(row: PlaceRow, source: "CATALOG" | "USER"): PlaceChoice {
  const placeId = source === "CATALOG" ? row.placeId : row.userPlaceId;
  if (!placeId || !row.version) throw new Error("Địa điểm thiếu phiên bản. Vui lòng tải lại.");
  return { selection: { source, placeId, version: row.version }, name: row.title, address: row.address, city: row.city };
}

export async function readPlaceResponse(response: Response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error?.message || data.message || "Không thể tải địa điểm.");
  return data;
}

function newCreationKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 15) | 64; bytes[8] = (bytes[8]! & 63) | 128;
  const hex = [...bytes].map(byte => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// Keep the same key and serialized body after an uncertain POST; edits start a new operation.
export function creationRequest(ref: { current: { body: string; key: string } | null }, payload: unknown) {
  const body = JSON.stringify(payload);
  if (ref.current?.body !== body) ref.current = { body, key: newCreationKey() };
  return { body, headers: { "Content-Type": "application/json", "Idempotency-Key": ref.current!.key } };
}

export function PlaceSelector({ onChoose, disabled = false }: { onChoose: (choice: PlaceChoice) => void; disabled?: boolean }) {
  const id = useId();
  const [scope, setScope] = useState<"mine" | "catalog">("mine");
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState<string | null>(null);
  const [rows, setRows] = useState<PlaceRow[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [category, setCategory] = useState<string>("CAFE");
  const [saving, setSaving] = useState(false);
  const createRequest = useRef<{ body: string; key: string } | null>(null);
  const createLock = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(""); setRows([]); setNextCursor(null);
    const timer = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({ scope, q: query.trim(), limit: "20" });
        if (cursor) params.set("cursor", cursor);
        const data = await readPlaceResponse(await fetch(`/api/places?${params}`, { cache: "no-store", signal: controller.signal }));
        if (!controller.signal.aborted) { setRows(data.items); setNextCursor(data.nextCursor || null); }
      } catch (cause) { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Không thể tải danh sách."); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }, 200);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [scope, query, cursor, reload]);

  async function savePrivatePlace() {
    if (createLock.current) return;
    if (!title.trim() || !city.trim()) { setError("Nhập tên và thành phố của địa điểm."); return; }
    createLock.current = true; setSaving(true); setError("");
    try {
      const request = creationRequest(createRequest, { title: title.trim(), category, city: city.trim(), address: address.trim() || null });
      const data = await readPlaceResponse(await fetch("/api/places", { method: "POST", ...request }));
      onChoose(choiceFromRow(data.item, "USER")); setCreating(false); createRequest.current = null;
      setScope("mine"); setCursor(null); setReload(x => x + 1);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Chưa rõ kết quả lưu. Thử lại với cùng nội dung để tránh tạo trùng."); }
    finally { setSaving(false); createLock.current = false; }
  }

  return <div className="space-y-3" onKeyDown={e => { if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault(); }}>
    <div className="flex flex-wrap gap-2">
      <label className="min-w-0 flex-1 text-xs" htmlFor={`${id}-scope`}>Nguồn địa điểm
        <select id={`${id}-scope`} className={placeInputClass} value={scope} disabled={disabled || saving} onChange={e => { setScope(e.target.value as "mine" | "catalog"); setCursor(null); }}>
          <option value="mine">Sổ tay riêng</option><option value="catalog">Kho địa điểm</option>
        </select>
      </label>
      <label className="min-w-0 flex-1 text-xs" htmlFor={`${id}-query`}>Tìm tên, thành phố, địa chỉ
        <input id={`${id}-query`} className={placeInputClass} maxLength={100} value={query} disabled={disabled || saving} onChange={e => { setQuery(e.target.value); setCursor(null); }} />
      </label>
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {loading ? <p role="status">Đang tải địa điểm…</p> : <>
      {rows.length === 0 && <p className="text-sm text-muted-foreground">Chưa có địa điểm phù hợp. Đổi từ khóa, nguồn hoặc thêm nơi vào sổ tay.</p>}
      <ul className="max-h-56 space-y-2 overflow-y-auto">
        {rows.map(row => <li key={row.placeId || row.userPlaceId}>
          <button type="button" disabled={disabled || saving} className={`${placeButtonClass} w-full text-left [overflow-wrap:anywhere]`} onClick={() => { try { onChoose(choiceFromRow(row, scope === "mine" ? "USER" : "CATALOG")); } catch (cause) { setError((cause as Error).message); } }}>
            <span className="block font-medium">{row.title}</span><span className="block text-xs text-muted-foreground">{[row.address, row.city].filter(Boolean).join(", ")}</span>
          </button>
        </li>)}
      </ul>
    </>}
    <div className="flex flex-wrap gap-2">
      {cursor && <button type="button" className={placeButtonClass} disabled={disabled || loading} onClick={() => setCursor(null)}>Về trang đầu</button>}
      {nextCursor && <button type="button" className={placeButtonClass} disabled={disabled || loading} onClick={() => setCursor(nextCursor)}>Trang tiếp</button>}
      <button type="button" className={placeButtonClass} disabled={disabled || saving} onClick={() => setReload(x => x + 1)}>Tải lại danh sách</button>
      <button type="button" className={placeButtonClass} disabled={disabled || saving} onClick={() => setCreating(x => !x)}>Thêm vào sổ tay riêng</button>
    </div>
    {creating && <fieldset disabled={disabled || saving} className="space-y-2 rounded-xl border p-3">
      <legend className="text-sm font-medium">Địa điểm mới</legend>
      <label className="block text-xs">Tên địa điểm<input className={placeInputClass} maxLength={255} value={title} onChange={e => setTitle(e.target.value)} /></label>
      <label className="block text-xs">Loại địa điểm<select className={placeInputClass} value={category} onChange={e => setCategory(e.target.value)}>{VALID_PLACE_CATEGORIES.map(c => <option key={c} value={c}>{({ RESTAURANT: "Nhà hàng", CAFE: "Cà phê", ROOFTOP: "Sân thượng", WORKSHOP: "Workshop", EXPERIENCE: "Trải nghiệm" })[c]}</option>)}</select></label>
      <label className="block text-xs">Thành phố<input className={placeInputClass} maxLength={120} value={city} onChange={e => setCity(e.target.value)} /></label>
      <label className="block text-xs">Địa chỉ (tùy chọn)<input className={placeInputClass} maxLength={500} value={address} onChange={e => setAddress(e.target.value)} /></label>
      <p className="text-xs text-muted-foreground">Chỉ lưu riêng tư, không đăng cộng đồng. Nơi đã lưu vẫn trong sổ tay nếu bạn hủy hoạt động.</p>
      <button type="button" className={placeButtonClass} onClick={() => void savePrivatePlace()}>{saving ? "Đang lưu…" : "Lưu địa điểm riêng"}</button>
    </fieldset>}
  </div>;
}
