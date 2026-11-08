"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  CalendarHeart,
  X,
  Plus,
  Pencil,
  Trash2,
  Flame,
  Clock,
  Check,
  Gift,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import { CATALOG_GROUPS, type CatalogGift } from "../../features/catalog/types.ts";

export interface SeasonalCampaign {
  id: string;
  campaignId?: string;
  title: string;
  occasionCode: string;
  targetDate?: string | null;
  eventMonth: number;
  eventDay: number;
  targetMonth?: number;
  targetDay?: number;
  leadDays?: number;
  autoBoostWithinDays: number;
  boostScore?: number;
  boostWeight: number;
  giftIds: string[];
  targetGroups: string[];
  isActive: boolean;
  daysUntil?: number;
  lifecycleStatus?: "ACTIVE_BOOSTING" | "SCHEDULED" | "EXPIRED" | "PAUSED" | string;
  effectiveBoost?: number;
  createdAt: string;
}

export interface SeasonalCampaignModalProps {
  isOpen: boolean;
  onClose: () => void;
  campaigns?: SeasonalCampaign[];
  catalogItems?: CatalogGift[];
  onSaveCampaign?: (campaign: Partial<SeasonalCampaign>) => Promise<void>;
  onDeleteCampaign?: (id: string) => Promise<void>;
  onToggleActive?: (id: string, active: boolean) => Promise<void>;
  onChanged?: () => void;
  showToast?: (message: string, tone?: "success" | "error") => void;
}

const OCCASION_PRESETS = [
  { code: "WOMEN_OCT_20", label: "Phụ nữ Việt Nam 20/10", month: 10, day: 20 },
  { code: "TEACHERS_NOV_20", label: "Nhà giáo Việt Nam 20/11", month: 11, day: 20 },
  { code: "CHRISTMAS", label: "Giáng Sinh 24/12", month: 12, day: 24 },
  { code: "TET", label: "Tết Nguyên Đán", month: 1, day: 29 },
  { code: "VALENTINE", label: "Valentine 14/2", month: 2, day: 14 },
  { code: "WOMEN_MAR_8", label: "Quốc tế Phụ nữ 8/3", month: 3, day: 8 },
  { code: "MID_AUTUMN", label: "Tết Trung Thu", month: 9, day: 15 },
  { code: "BIRTHDAY", label: "Mùa Sinh Nhật", month: 11, day: 15 },
];

export function SeasonalCampaignModal({
  isOpen,
  onClose,
  campaigns: externalCampaigns,
  catalogItems = [],
  onSaveCampaign,
  onDeleteCampaign,
  onToggleActive,
  onChanged,
  showToast,
}: SeasonalCampaignModalProps) {
  const reduceMotion = useReducedMotion();
  const [internalCampaigns, setInternalCampaigns] = useState<SeasonalCampaign[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Form states
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [occasionCode, setOccasionCode] = useState("WOMEN_OCT_20");
  const [targetDate, setTargetDate] = useState("");
  const [eventMonth, setEventMonth] = useState(10);
  const [eventDay, setEventDay] = useState(20);
  const [boostWeight, setBoostWeight] = useState<number>(1.5);
  const [boostScore, setBoostScore] = useState<number>(50);
  const [autoBoostWithinDays, setAutoBoostWithinDays] = useState(30);
  const [selectedGroups, setSelectedGroups] = useState<string[]>(["Gia đình", "Người thương"]);
  const [selectedGiftIds, setSelectedGiftIds] = useState<string[]>([]);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  async function loadCampaigns() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/catalog/campaigns");
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data.campaigns)
          ? data.campaigns
          : Array.isArray(data.items)
          ? data.items
          : [];
        setInternalCampaigns(list);
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (isOpen && !externalCampaigns) {
      void loadCampaigns();
    }
  }, [isOpen, externalCampaigns]);

  if (!isOpen) return null;

  const campaigns = externalCampaigns || internalCampaigns;

  function openNewForm() {
    setEditingId(null);
    setTitle("");
    setOccasionCode("WOMEN_OCT_20");
    setTargetDate("");
    setEventMonth(10);
    setEventDay(20);
    setBoostWeight(1.5);
    setBoostScore(50);
    setAutoBoostWithinDays(30);
    setSelectedGroups(["Gia đình", "Người thương"]);
    setSelectedGiftIds(catalogItems.slice(0, 3).map((g) => g.catalogItemId));
    setIsActive(true);
    setError("");
    setFormOpen(true);
  }

  function openEditForm(c: SeasonalCampaign) {
    setEditingId(c.campaignId || c.id);
    setTitle(c.title);
    setOccasionCode(c.occasionCode || "TET");
    setTargetDate(c.targetDate ? String(c.targetDate).slice(0, 10) : "");
    setEventMonth(c.targetMonth ?? c.eventMonth ?? 11);
    setEventDay(c.targetDay ?? c.eventDay ?? 20);
    setBoostWeight(Number(c.boostWeight || 1.5));
    setBoostScore(Number(c.boostScore || 50));
    setAutoBoostWithinDays(Number(c.leadDays ?? c.autoBoostWithinDays ?? 30));
    setSelectedGroups(Array.isArray(c.targetGroups) ? c.targetGroups : []);
    setSelectedGiftIds(Array.isArray(c.giftIds) ? c.giftIds : []);
    setIsActive(c.isActive !== false);
    setError("");
    setFormOpen(true);
  }

  function handlePresetChange(code: string) {
    setOccasionCode(code);
    const preset = OCCASION_PRESETS.find((p) => p.code === code);
    if (preset) {
      setEventMonth(preset.month);
      setEventDay(preset.day);
      if (!title.trim()) {
        setTitle(`Bộ Sưu Tập ${preset.label}`);
      }
    }
  }

  function toggleGroup(group: string) {
    setSelectedGroups((prev) =>
      prev.includes(group) ? prev.filter((g) => g !== group) : [...prev, group]
    );
  }

  function toggleGift(id: string) {
    setSelectedGiftIds((prev) =>
      prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id]
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Vui lòng nhập tên chiến dịch mùa lễ.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = {
        id: editingId || undefined,
        campaignId: editingId || undefined,
        title: title.trim(),
        occasionCode,
        targetDate: targetDate || null,
        targetMonth: Number(eventMonth),
        targetDay: Number(eventDay),
        eventMonth: Number(eventMonth),
        eventDay: Number(eventDay),
        leadDays: Number(autoBoostWithinDays || 30),
        autoBoostWithinDays: Number(autoBoostWithinDays || 30),
        boostScore: Number(boostScore || 50),
        boostWeight: Number(boostWeight || 1.5),
        giftIds: selectedGiftIds,
        targetGroups: selectedGroups,
        isActive,
      };

      if (onSaveCampaign) {
        await onSaveCampaign(payload);
      } else {
        const url = editingId
          ? `/api/admin/catalog/campaigns/${editingId}`
          : "/api/admin/catalog/campaigns";
        const method = editingId ? "PATCH" : "POST";
        const res = await fetch(url, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error?.message || data.message || "Không thể lưu chiến dịch.");
        }
      }

      setFormOpen(false);
      showToast?.(
        editingId ? "Đã cập nhật chiến dịch mùa lễ!" : "Đã tạo chiến dịch mùa lễ mới!",
        "success"
      );
      await loadCampaigns();
      onChanged?.();
    } catch (err: any) {
      setError(err?.message || "Không thể lưu chiến dịch.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(c: SeasonalCampaign) {
    const id = c.campaignId || c.id;
    const nextActive = !c.isActive;
    try {
      if (onToggleActive) {
        await onToggleActive(id, nextActive);
      } else {
        await fetch(`/api/admin/catalog/campaigns/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, isActive: nextActive }),
        });
      }
      await loadCampaigns();
      onChanged?.();
      showToast?.(nextActive ? "Đã kích hoạt chiến dịch." : "Đã tạm dừng chiến dịch.", "success");
    } catch {
      showToast?.("Không thể đổi trạng thái chiến dịch.", "error");
    }
  }

  async function handleDelete(c: SeasonalCampaign) {
    const id = c.campaignId || c.id;
    if (!window.confirm(`Xóa chiến dịch “${c.title}”?`)) return;
    try {
      if (onDeleteCampaign) {
        await onDeleteCampaign(id);
      } else {
        await fetch(`/api/admin/catalog/campaigns/${id}`, {
          method: "DELETE",
        });
      }
      await loadCampaigns();
      onChanged?.();
      showToast?.("Đã xóa chiến dịch mùa lễ.", "success");
    } catch {
      showToast?.("Không thể xóa chiến dịch.", "error");
    }
  }

  function renderLifecycleBadge(c: SeasonalCampaign) {
    const status = c.lifecycleStatus || (c.isActive ? "ACTIVE_BOOSTING" : "PAUSED");
    if (status === "ACTIVE_BOOSTING") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
          <Flame className="size-3 text-orange-500" />
          <span>Đang đẩy Top 3 (ACTIVE_BOOSTING)</span>
        </span>
      );
    }
    if (status === "SCHEDULED") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
          <Clock className="size-3" />
          <span>Đã lên lịch (SCHEDULED)</span>
        </span>
      );
    }
    if (status === "EXPIRED") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 border border-stone-200 px-2.5 py-0.5 text-[11px] font-semibold text-stone-600">
          <span>Đã kết thúc (EXPIRED)</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 border border-stone-200 px-2.5 py-0.5 text-[11px] font-semibold text-stone-600">
        <span>Đang tạm dừng</span>
      </span>
    );
  }

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-stone-900/40 backdrop-blur-sm">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduceMotion ? undefined : { opacity: 0, y: 16 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="seasonal-campaigns-title"
          className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-3xl bg-[#FAF9F6] border border-[#EBE7DF] shadow-2xl p-5 sm:p-7 text-[#35302C] space-y-5"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-4 border-b border-[#EBE7DF] pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex size-8 items-center justify-center rounded-xl bg-[#FDF2EE] text-[#C86D51]">
                  <CalendarHeart className="size-4" />
                </span>
                <h2
                  id="seasonal-campaigns-title"
                  className="font-serif text-lg sm:text-xl font-bold uppercase tracking-wide text-[#35302C]"
                >
                  QUẢN LÝ CHIẾN DỊCH MÙA LỄ TỰ ĐỘNG (SEASONAL CAMPAIGNS)
                </h2>
              </div>
              <p className="mt-1 text-xs sm:text-sm text-[#7A6E63]">
                Tự động đẩy trọng số bộ sưu tập quà tặng vào Top 3 gợi ý trên /gifts khi sự kiện còn ≤ 30 ngày
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng quản lý chiến dịch mùa lễ"
              className="rounded-full p-2 text-[#7A6E63] hover:bg-[#EBE7DF]/60 hover:text-[#35302C] cursor-pointer"
            >
              <X className="size-5" />
            </button>
          </div>

          {!formOpen && (
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#7A6E63]">
                Danh sách chiến dịch ({campaigns.length})
              </span>
              <button
                type="button"
                onClick={openNewForm}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#6C896F] px-4 py-2 text-xs font-bold text-white shadow-2xs hover:opacity-95 cursor-pointer active:scale-95"
              >
                <Plus className="size-4" />
                <span>+ Tạo Chiến Dịch Mùa Lễ Mới</span>
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-rose-200 bg-[#FEE2E2] p-3 text-xs text-[#DC2626]"
            >
              <AlertCircle className="size-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Campaign Form */}
          {formOpen && (
            <form
              onSubmit={handleSubmit}
              className="rounded-2xl border border-[#EBE7DF] bg-white p-4 sm:p-5 space-y-4 shadow-2xs"
            >
              <div className="flex items-center justify-between border-b border-[#EBE7DF] pb-2.5">
                <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wide text-[#35302C]">
                  {editingId ? "Chỉnh sửa Chiến dịch Mùa lễ" : "Thiết lập Chiến dịch Mùa lễ mới"}
                </h3>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="text-xs text-[#7A6E63] hover:text-[#35302C] cursor-pointer"
                >
                  Đóng form
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-[#35302C] mb-1">
                    1. Tên chiến dịch *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={255}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="VD: Giỏ Quà Tết Đoàn Viên: Sum Vầy Ấm Áp"
                    className="w-full rounded-xl border border-[#EBE7DF] bg-[#FAF9F6] px-3 py-2 text-xs sm:text-sm text-[#35302C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#35302C] mb-1">
                    2. Dịp kỷ niệm
                  </label>
                  <select
                    value={occasionCode}
                    onChange={(e) => handlePresetChange(e.target.value)}
                    className="w-full rounded-xl border border-[#EBE7DF] bg-[#FAF9F6] px-3 py-2 text-xs sm:text-sm text-[#35302C]"
                  >
                    {OCCASION_PRESETS.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-bold text-[#35302C] mb-1">
                    Ngày diễn ra (1-31)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={eventDay}
                    onChange={(e) => setEventDay(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#EBE7DF] bg-[#FAF9F6] px-3 py-2 text-xs text-[#35302C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#35302C] mb-1">
                    Tháng (1-12)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={eventMonth}
                    onChange={(e) => setEventMonth(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#EBE7DF] bg-[#FAF9F6] px-3 py-2 text-xs text-[#35302C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#35302C] mb-1">
                    Hoặc Ngày cụ thể (Tùy chọn)
                  </label>
                  <input
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="w-full rounded-xl border border-[#EBE7DF] bg-[#FAF9F6] px-3 py-2 text-xs text-[#35302C]"
                  />
                </div>
              </div>

              {/* Target Groups */}
              <div>
                <span className="block text-xs font-bold text-[#35302C] mb-1.5">
                  3. Đối tượng ưu tiên
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {CATALOG_GROUPS.map((g) => {
                    const checked = selectedGroups.includes(g);
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => toggleGroup(g)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold border transition-all cursor-pointer ${
                          checked
                            ? "border-[#6C896F] bg-[#EBF0EC] text-[#2F4F33]"
                            : "border-[#EBE7DF] bg-[#FAF9F6] text-[#7A6E63]"
                        }`}
                      >
                        {checked ? `✓ ${g}` : g}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Boost Weight & Lead Days */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <span className="block text-xs font-bold text-[#35302C] mb-1.5">
                    4. Trọng số đẩy gợi ý (Boost Weight)
                  </span>
                  <div className="flex gap-2">
                    {[
                      { w: 1.5, s: 50, label: "x1.5 (Ưu tiên cao +50đ)" },
                      { w: 2.0, s: 80, label: "x2.0 (Độc quyền dẫn đầu +80đ)" },
                    ].map((opt) => (
                      <button
                        key={opt.w}
                        type="button"
                        onClick={() => {
                          setBoostWeight(opt.w);
                          setBoostScore(opt.s);
                        }}
                        className={`flex-1 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer ${
                          boostWeight === opt.w
                            ? "border-[#6C896F] bg-[#EBF0EC] text-[#2F4F33]"
                            : "border-[#EBE7DF] bg-[#FAF9F6] text-[#7A6E63]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#35302C] mb-1.5">
                    5. Tự động kích hoạt trước lễ (ngày)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={90}
                      value={autoBoostWithinDays}
                      onChange={(e) => setAutoBoostWithinDays(Number(e.target.value))}
                      className="w-24 rounded-xl border border-[#EBE7DF] bg-[#FAF9F6] px-3 py-2 text-xs font-bold text-[#35302C]"
                    />
                    <span className="text-xs text-[#7A6E63]">
                      Tự động bật ACTIVE_BOOSTING khi còn ≤ {autoBoostWithinDays} ngày
                    </span>
                  </div>
                </div>
              </div>

              {/* Select Catalog Gifts */}
              <div>
                <span className="block text-xs font-bold text-[#35302C] mb-1.5">
                  6. Chọn sản phẩm trong bộ sưu tập ({selectedGiftIds.length} món đã chọn)
                </span>
                {catalogItems.length === 0 ? (
                  <p className="text-xs text-[#7A6E63] italic">
                    Chưa có sản phẩm trong danh mục.
                  </p>
                ) : (
                  <div className="max-h-40 overflow-y-auto rounded-xl border border-[#EBE7DF] bg-[#FAF9F6] p-2 grid gap-1.5 sm:grid-cols-2">
                    {catalogItems.map((item) => {
                      const selected = selectedGiftIds.includes(item.catalogItemId);
                      return (
                        <button
                          key={item.catalogItemId}
                          type="button"
                          onClick={() => toggleGift(item.catalogItemId)}
                          className={`flex items-center gap-2 rounded-lg p-2 text-left text-xs border transition-all cursor-pointer ${
                            selected
                              ? "border-[#6C896F] bg-[#EBF0EC] text-[#2F4F33] font-semibold"
                              : "border-transparent bg-white text-[#35302C] hover:border-[#EBE7DF]"
                          }`}
                        >
                          <span className="size-4 rounded border border-[#6C896F] flex items-center justify-center shrink-0">
                            {selected && <Check className="size-3 text-[#6C896F]" />}
                          </span>
                          <span className="truncate">{item.title}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#EBE7DF]">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-xl border border-[#EBE7DF] bg-white px-4 py-2 text-xs font-semibold text-[#35302C] cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#6C896F] px-5 py-2 text-xs font-bold text-white shadow-2xs hover:opacity-95 disabled:opacity-50 cursor-pointer"
                >
                  {saving ? "Đang lưu..." : "Lưu Chiến Dịch"}
                </button>
              </div>
            </form>
          )}

          {/* Campaigns List */}
          {loading ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="h-28 rounded-2xl border border-[#EBE7DF] bg-[#F2EFE9] animate-pulse"
                />
              ))}
            </div>
          ) : campaigns.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#EBE7DF] bg-white p-8 text-center space-y-2">
              <Sparkles className="size-7 text-[#C86D51] mx-auto" />
              <p className="text-sm font-semibold text-[#35302C]">
                Chưa có chiến dịch mùa lễ nào được thiết lập.
              </p>
              <p className="text-xs text-[#7A6E63]">
                Hãy tạo bộ sưu tập mùa lễ (20/10, 8/3, Valentine, Tết...) để hệ thống tự động đẩy Top 3 trước 30 ngày.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {campaigns.map((c) => {
                const id = c.campaignId || c.id;
                const month = c.targetMonth ?? c.eventMonth;
                const day = c.targetDay ?? c.eventDay;
                const lead = c.leadDays ?? c.autoBoostWithinDays ?? 30;
                return (
                  <div
                    key={id}
                    className="rounded-2xl border border-[#EBE7DF] bg-white p-4 sm:p-5 shadow-2xs space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-serif text-base font-bold text-[#35302C]">
                            {c.title}
                          </h3>
                          {renderLifecycleBadge(c)}
                        </div>
                        <p className="mt-1 text-xs text-[#7A6E63]">
                          Dịp lễ:{" "}
                          <strong className="text-[#35302C]">
                            {c.targetDate
                              ? String(c.targetDate).slice(0, 10)
                              : `Ngày ${day}/${month} hàng năm`}
                          </strong>{" "}
                          {typeof c.daysUntil === "number" && (
                            <span>
                              ({c.daysUntil >= 0 ? `Còn ${c.daysUntil} ngày` : `Đã qua ${Math.abs(c.daysUntil)} ngày`})
                            </span>
                          )}{" "}
                          · Quy tắc: Tự động Boost x{c.boostWeight || 1.5} khi cách lễ ≤ {lead} ngày
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleToggle(c)}
                        className={`rounded-full px-3 py-1 text-xs font-bold border transition-all cursor-pointer ${
                          c.isActive
                            ? "border-emerald-300 bg-[#EBF0EC] text-[#2F4F33]"
                            : "border-stone-200 bg-stone-100 text-stone-600"
                        }`}
                      >
                        {c.isActive ? "● Đang bật" : "○ Tạm dừng"}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EBE7DF]/70 text-xs">
                      <div className="flex items-center gap-2 text-[#7A6E63]">
                        <Gift className="size-3.5 text-[#C86D51]" />
                        <span>
                          Đã gắn <strong>{(c.giftIds || []).length}</strong> món quà · Nhóm:{" "}
                          {(c.targetGroups || []).join(", ") || "Tất cả"}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditForm(c)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#EBE7DF] bg-[#FAF9F6] px-2.5 py-1 text-xs font-semibold text-[#35302C] hover:bg-[#F5F2EB] cursor-pointer"
                        >
                          <Pencil className="size-3" />
                          <span>Sửa chiến dịch</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(c)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-[#FEE2E2] px-2.5 py-1 text-xs font-semibold text-[#DC2626] hover:bg-rose-200/70 cursor-pointer"
                        >
                          <Trash2 className="size-3" />
                          <span>Xóa</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
