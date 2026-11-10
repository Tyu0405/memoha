"use client";

import { useEffect, useId, useRef, useState, useMemo } from "react";
import type { PlaceSelection } from "../../features/places/activity-types.ts";
import { VALID_PLACE_CATEGORIES } from "../../features/places/types.ts";

export type PlaceChoice = { selection: PlaceSelection; name: string; address: string | null; city: string | null };
export type PlaceHint = { source: "CATALOG" | "USER"; placeId: string };
export type PlaceRow = { placeId?: string; userPlaceId?: string; title: string; address: string | null; city: string; version: string; category?: string };
export const placeInputClass = "w-full min-w-0 rounded-xl border border-border bg-background px-3 py-2 text-sm";
export const placeButtonClass = "min-h-11 rounded-xl border border-border px-3 py-2 text-sm disabled:opacity-50";

export function choiceFromRow(row: PlaceRow, source: "CATALOG" | "USER" = "USER"): PlaceChoice {
  const placeId = source === "CATALOG" ? row.placeId : (row.userPlaceId || row.placeId);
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

export function PlaceSelector({
  onChoose,
  disabled = false,
  selectedChoice,
  onClear,
}: {
  onChoose: (choice: PlaceChoice) => void;
  disabled?: boolean;
  selectedChoice?: PlaceChoice | null;
  onClear?: () => void;
}) {
  const id = useId();
  const [searchTerm, setSearchTerm] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [rows, setRows] = useState<PlaceRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  // Modal thêm địa điểm sổ tay phụ
  const [showAddModal, setShowAddModal] = useState(false);
  const [title, setTitle] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [category, setCategory] = useState<string>("CAFE");
  const [saving, setSaving] = useState(false);
  const [addError, setAddError] = useState("");
  const createRequest = useRef<{ body: string; key: string } | null>(null);
  const createLock = useRef(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Đóng dropdown khi click ra ngoài
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Chỉ tải danh sách từ Sổ tay riêng (scope=mine)
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    void (async () => {
      try {
        // Tải từ sổ tay riêng (scope=mine)
        const params = new URLSearchParams({ scope: "mine", limit: "100" });
        const res = await fetch(`/api/places?${params}`, { cache: "no-store", signal: controller.signal });
        const data = await readPlaceResponse(res);
        if (!controller.signal.aborted) {
          setRows(data.items || []);
        }
      } catch (cause) {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : "Không thể tải danh sách địa điểm.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [reload]);

  // Lọc client-side tức thì theo tên, địa chỉ, thành phố
  const filteredRows = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter(r => {
      const matchTitle = r.title?.toLowerCase().includes(term);
      const matchAddress = r.address?.toLowerCase().includes(term);
      const matchCity = r.city?.toLowerCase().includes(term);
      return matchTitle || matchAddress || matchCity;
    });
  }, [rows, searchTerm]);

  async function savePrivatePlace() {
    if (createLock.current) return;
    if (!title.trim() || !city.trim()) {
      setAddError("Nhập tên và thành phố của địa điểm.");
      return;
    }
    createLock.current = true;
    setSaving(true);
    setAddError("");
    try {
      const request = creationRequest(createRequest, {
        title: title.trim(),
        category,
        city: city.trim(),
        address: address.trim() || null,
      });
      const data = await readPlaceResponse(await fetch("/api/places", { method: "POST", ...request }));
      const newChoice = choiceFromRow(data.item, "USER");
      onChoose(newChoice);
      setShowAddModal(false);
      setTitle("");
      setCity("");
      setAddress("");
      createRequest.current = null;
      setReload(x => x + 1);
    } catch (cause) {
      setAddError(cause instanceof Error ? cause.message : "Chưa rõ kết quả lưu. Thử lại với cùng nội dung để tránh tạo trùng.");
    } finally {
      setSaving(false);
      createLock.current = false;
    }
  }

  return (
    <div ref={containerRef} className="space-y-2">
      {/* Searchable Combobox container */}
      <div className="relative">
        <div className="relative flex items-center">
          <input
            ref={inputRef}
            id={`${id}-combobox`}
            role="combobox"
            aria-expanded={isOpen}
            aria-haspopup="listbox"
            aria-controls={`${id}-listbox`}
            type="text"
            className={`${placeInputClass} pr-10`}
            placeholder="Tìm kiếm địa điểm trong sổ tay (tên, địa chỉ, thành phố)…"
            value={searchTerm}
            disabled={disabled}
            onFocus={() => setIsOpen(true)}
            onChange={e => {
              setSearchTerm(e.target.value);
              setIsOpen(true);
            }}
            onKeyDown={e => {
              if (e.key === "Escape") {
                setIsOpen(false);
              }
            }}
          />
          <button
            type="button"
            tabIndex={-1}
            disabled={disabled}
            aria-label={isOpen ? "Đóng danh sách" : "Mở danh sách"}
            className="absolute right-2.5 flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
            onClick={() => {
              if (!disabled) {
                setIsOpen(prev => !prev);
                inputRef.current?.focus();
              }
            }}
          >
            <svg
              className={`h-4 w-4 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
            </svg>
          </button>
        </div>

        {/* Dropdown menu */}
        {isOpen && (
          <div
            id={`${id}-listbox`}
            role="listbox"
            className="absolute z-50 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg"
          >
            {loading ? (
              <div className="p-3 text-center text-sm text-muted-foreground">Đang tải sổ tay địa điểm…</div>
            ) : error ? (
              <div className="p-3 text-center text-sm text-destructive">{error}</div>
            ) : filteredRows.length === 0 ? (
              <div className="p-3 text-center text-sm text-muted-foreground">
                {rows.length === 0
                  ? "Sổ tay chưa có địa điểm nào. Bấm 'Thêm vào sổ tay riêng' để tạo mới."
                  : "Không tìm thấy địa điểm phù hợp."}
              </div>
            ) : (
              <ul className="space-y-0.5">
                {filteredRows.map(row => (
                  <li key={row.userPlaceId || row.placeId} role="option" aria-selected={false}>
                    <button
                      type="button"
                      className="w-full rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-muted focus:bg-muted focus:outline-none"
                      onClick={() => {
                        try {
                          onChoose(choiceFromRow(row, "USER"));
                          setIsOpen(false);
                          setSearchTerm("");
                        } catch (err: any) {
                          setError(err.message);
                        }
                      }}
                    >
                      <div className="font-medium text-foreground">{row.title}</div>
                      <div className="text-xs text-muted-foreground">
                        {[row.address, row.city].filter(Boolean).join(", ")}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Nút inline nhỏ gọn: Thêm vào sổ tay riêng */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <button
          type="button"
          disabled={disabled}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-secondary/50 px-2.5 py-1.5 text-xs font-medium text-secondary-foreground hover:bg-secondary transition-colors"
          onClick={() => {
            setShowAddModal(true);
            setAddError("");
          }}
        >
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
          </svg>
          Thêm vào sổ tay riêng
        </button>
      </div>

      {/* Modal/Drawer tạo địa điểm sổ tay phụ (không mất dữ liệu form chính) */}
      {showAddModal && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${id}-add-modal-title`}
            className="w-full max-w-md space-y-4 rounded-2xl bg-background p-5 shadow-2xl border border-border"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <h3 id={`${id}-add-modal-title`} className="text-base font-semibold">
                Thêm địa điểm vào sổ tay riêng
              </h3>
              <button
                type="button"
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
                onClick={() => setShowAddModal(false)}
                disabled={saving}
              >
                ✕
              </button>
            </div>

            <fieldset disabled={saving} className="space-y-3">
              <label className="block text-xs font-medium">
                Tên địa điểm *
                <input
                  className={placeInputClass}
                  maxLength={255}
                  value={title}
                  placeholder="Ví dụ: Quán Cà phê Tháng Năm"
                  onChange={e => setTitle(e.target.value)}
                />
              </label>
              <label className="block text-xs font-medium">
                Loại địa điểm
                <select className={placeInputClass} value={category} onChange={e => setCategory(e.target.value)}>
                  {VALID_PLACE_CATEGORIES.map(c => (
                    <option key={c} value={c}>
                      {({ RESTAURANT: "Nhà hàng", CAFE: "Cà phê", ROOFTOP: "Sân thượng", WORKSHOP: "Workshop", EXPERIENCE: "Trải nghiệm" })[c]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium">
                Thành phố *
                <input
                  className={placeInputClass}
                  maxLength={120}
                  value={city}
                  placeholder="Ví dụ: Hà Nội"
                  onChange={e => setCity(e.target.value)}
                />
              </label>
              <label className="block text-xs font-medium">
                Địa chỉ (tùy chọn)
                <input
                  className={placeInputClass}
                  maxLength={500}
                  value={address}
                  placeholder="Ví dụ: 123 Đường Láng"
                  onChange={e => setAddress(e.target.value)}
                />
              </label>
              <p className="text-xs text-muted-foreground">
                Địa điểm lưu vào sổ tay riêng tư của bạn, sẵn sàng chọn ngay cho hoạt động này.
              </p>
            </fieldset>

            {addError && <p role="alert" className="text-xs text-destructive">{addError}</p>}

            <div className="flex justify-end gap-2 border-t pt-3">
              <button
                type="button"
                className={placeButtonClass}
                disabled={saving}
                onClick={() => setShowAddModal(false)}
              >
                Hủy
              </button>
              <button
                type="button"
                className={`${placeButtonClass} bg-primary text-primary-foreground`}
                disabled={saving || !title.trim() || !city.trim()}
                onClick={() => void savePrivatePlace()}
              >
                {saving ? "Đang lưu…" : "Lưu vào sổ tay"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
