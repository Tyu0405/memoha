"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Sparkles,
  X,
  Copy,
  Check,
  BookOpen,
  Pencil,
  RefreshCw,
  Plus,
  Heart,
  User,
  Calendar,
  AlertCircle,
} from "lucide-react";

export interface GreetingContextChip {
  id: string;
  type: "PRONOUN" | "CLOSENESS" | "INTERACTION" | "HOBBY" | "CUSTOM";
  label: string;
  value: string;
  sourceInteractionId?: string;
  active: boolean;
}

export type GreetingTone = "WARM" | "FORMAL" | "HUMOROUS";

export interface GreetingSuggestion {
  id: string;
  tone: GreetingTone;
  styleLabel?: string;
  content: string;
  matchScore: number;
  highlightReason: string;
  savedToInteractions?: boolean;
}

export interface GreetingRelativeOption {
  relativeId: string;
  fullName: string;
  nickname?: string | null;
  relationshipGroup?: string;
}

export interface GreetingStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  relativeId?: string;
  relativeName?: string;
  relatives?: GreetingRelativeOption[];
  eventId?: string;
  defaultOccasion?: string;
  onSaveToInteractions?: (greeting: GreetingSuggestion) => Promise<void>;
}

const OCCASION_PRESETS = [
  "Sinh nhật",
  "Ngày Phụ nữ Việt Nam 20/10",
  "Quốc tế Phụ nữ 8/3",
  "Valentine 14/2",
  "Kỷ niệm tình yêu / Ngày cưới",
  "Tết Nguyên Đán",
  "Ngày Nhà giáo Việt Nam 20/11",
  "Giáng sinh",
  "Lời chúc ngày thường",
];

const TONE_OPTIONS: Array<{ value: GreetingTone; label: string; desc: string }> = [
  { value: "WARM", label: "Ấm áp & Chân thành", desc: "Giàu cảm xúc, gợi nhắc kỷ niệm" },
  { value: "FORMAL", label: "Trang trọng & Tinh tế", desc: "Lịch sự, kính trọng, chuẩn mực" },
  { value: "HUMOROUS", label: "Hài hước & Đáng yêu", desc: "Dí dỏm, trẻ trung, gần gũi" },
];

export function GreetingStudioModal({
  isOpen,
  onClose,
  relativeId: initialRelativeId,
  relativeName: initialRelativeName,
  relatives: providedRelatives,
  eventId,
  defaultOccasion,
  onSaveToInteractions,
}: GreetingStudioModalProps) {
  const reduceMotion = useReducedMotion();
  const [relativesList, setRelativesList] = useState<GreetingRelativeOption[]>(providedRelatives || []);
  const [selectedRelativeId, setSelectedRelativeId] = useState(initialRelativeId || "");
  const [occasion, setOccasion] = useState(defaultOccasion || "Sinh nhật");
  const [tone, setTone] = useState<GreetingTone>("WARM");
  const [chips, setChips] = useState<GreetingContextChip[]>([]);
  const [customContext, setCustomContext] = useState("");
  const [showCustomInput, setShowCustomInput] = useState(false);

  const [variants, setVariants] = useState<GreetingSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  // Per-variant states
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDrafts, setEditDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (providedRelatives && providedRelatives.length > 0) {
      setRelativesList(providedRelatives);
    } else if (isOpen && relativesList.length === 0) {
      fetch("/api/relatives")
        .then((r) => (r.ok ? r.json() : { items: [] }))
        .then((d) => {
          if (Array.isArray(d.items)) {
            setRelativesList(d.items);
            if (!selectedRelativeId && !initialRelativeId && d.items.length > 0) {
              setSelectedRelativeId(d.items[0].relativeId);
            }
          }
        })
        .catch(() => {});
    }
  }, [isOpen, providedRelatives]);

  useEffect(() => {
    if (isOpen) {
      const targetRelId = initialRelativeId || selectedRelativeId || relativesList[0]?.relativeId || "";
      setSelectedRelativeId(targetRelId);
      if (defaultOccasion) setOccasion(defaultOccasion);
      setError("");
      setSavedIds({});
      setEditingId(null);
      if (targetRelId) {
        void generateGreetings(targetRelId, defaultOccasion || occasion, tone, []);
      }
    }
  }, [isOpen, initialRelativeId, defaultOccasion]);

  function showSuccessToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  }

  async function generateGreetings(
    relId = selectedRelativeId,
    occ = occasion,
    targetTone = tone,
    currentChips = chips
  ) {
    if (!relId) {
      setError("Vui lòng chọn người nhận lời chúc.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const disabledChipTypes = currentChips
        .filter((c) => !c.active && c.type !== "CUSTOM")
        .map((c) => c.type as "PRONOUN" | "CLOSENESS" | "INTERACTION" | "HOBBY");

      const res = await fetch("/api/greetings/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relativeId: relId,
          occasion: occ.trim() || "Sinh nhật",
          eventId: eventId || undefined,
          tone: targetTone,
          customContext: customContext.trim() || undefined,
          disabledChipTypes: disabledChipTypes.length > 0 ? disabledChipTypes : undefined,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error?.message || data.message || "Không thể tạo lời chúc lúc này. Vui lòng thử lại sau vài giây.");
      }

      if (Array.isArray(data.contextChips)) {
        const prevActiveMap = new Map(currentChips.map((c) => [c.type, c.active]));
        setChips(
          data.contextChips.map((chip: GreetingContextChip) => ({
            ...chip,
            active: prevActiveMap.has(chip.type) ? Boolean(prevActiveMap.get(chip.type)) : chip.active !== false,
          }))
        );
      }

      const rawVariants: GreetingSuggestion[] = Array.isArray(data.variants) ? data.variants : [];
      setVariants(rawVariants);
      const nextDrafts: Record<string, string> = {};
      for (const v of rawVariants) {
        nextDrafts[v.id] = v.content;
      }
      setEditDrafts(nextDrafts);
      setEditingId(null);
    } catch (err: any) {
      setError(err?.message || "Không thể tạo lời chúc lúc này. Vui lòng thử lại sau vài giây.");
    } finally {
      setLoading(false);
    }
  }

  function handleToggleChip(chipId: string) {
    const next = chips.map((c) => (c.id === chipId ? { ...c, active: !c.active } : c));
    setChips(next);
  }

  function handleToneSelect(nextTone: GreetingTone) {
    setTone(nextTone);
    if (selectedRelativeId) {
      void generateGreetings(selectedRelativeId, occasion, nextTone, chips);
    }
  }

  async function handleCopy(variant: GreetingSuggestion) {
    const textToCopy = (editDrafts[variant.id] ?? variant.content).trim();
    try {
      await navigator.clipboard.writeText(textToCopy);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = textToCopy;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopiedId(variant.id);
    setTimeout(() => {
      setCopiedId((prev) => (prev === variant.id ? null : prev));
    }, 2500);
  }

  async function handleSaveInteraction(variant: GreetingSuggestion) {
    if (!selectedRelativeId || savingId || savedIds[variant.id]) return;
    const contentToSave = (editDrafts[variant.id] ?? variant.content).trim();
    setSavingId(variant.id);
    setError("");
    try {
      try {
        await navigator.clipboard.writeText(contentToSave);
      } catch {
        // ignore clipboard error
      }

      const res = await fetch("/api/greetings/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relativeId: selectedRelativeId,
          occasion: occasion.trim() || "Sinh nhật",
          eventId: eventId || undefined,
          tone,
          saveAsInteraction: true,
          selectedContentToSave: contentToSave,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error?.message || data.message || "Không thể lưu vào nhật ký tương tác.");
      }

      setSavedIds((prev) => ({ ...prev, [variant.id]: true }));
      if (onSaveToInteractions) {
        await onSaveToInteractions({ ...variant, content: contentToSave, savedToInteractions: true });
      }
      showSuccessToast("Đã sao chép và lưu vào lịch sử tương tác");
    } catch (err: any) {
      setError(err?.message || "Không thể lưu vào nhật ký tương tác.");
    } finally {
      setSavingId(null);
    }
  }

  if (!isOpen) return null;

  const activeRelativeName =
    relativesList.find((r) => r.relativeId === selectedRelativeId)?.fullName ||
    initialRelativeName ||
    "Người thương";

  const hasMemoryContext = chips.some(
    (c) => (c.type === "INTERACTION" || c.type === "HOBBY") && c.value && c.value.trim().length > 0
  );

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-stone-900/40 backdrop-blur-sm">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduceMotion ? undefined : { opacity: 0, y: 16 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="greeting-studio-title"
          className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-3xl bg-[#FAF9F6] border border-[#EBE7DF] shadow-2xl p-5 sm:p-7 text-[#35302C] space-y-5"
        >
          {/* Mobile sheet handle */}
          <div className="w-12 h-1.5 bg-stone-300 rounded-full mx-auto mb-1 sm:hidden" />

          {/* Header */}
          <div className="flex items-start justify-between gap-4 border-b border-[#EBE7DF] pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex size-8 items-center justify-center rounded-xl bg-[#EBF0EC] text-[#6C896F]">
                  <Sparkles className="size-4" />
                </span>
                <h2
                  id="greeting-studio-title"
                  className="font-serif text-lg sm:text-xl font-bold uppercase tracking-wide text-[#35302C]"
                >
                  TRỢ LÝ LỜI CHÚC CÁ NHÂN HÓA
                </h2>
              </div>
              <p className="mt-1 text-xs sm:text-sm text-[#7A6E63]">
                Soạn thiệp chúc ấm áp, đúng ngữ cảnh xưng hô & kỷ niệm dành riêng cho {activeRelativeName}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng Trợ lý Lời chúc"
              className="rounded-full p-2 text-[#7A6E63] hover:bg-[#EBE7DF]/60 hover:text-[#35302C] transition-colors cursor-pointer"
            >
              <X className="size-5" />
            </button>
          </div>

          {/* 1. Người nhận & Dịp kỷ niệm */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="greeting-relative-select"
                className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#7A6E63] mb-1.5"
              >
                <User className="size-3.5 text-[#6C896F]" />
                <span>1. Người nhận</span>
              </label>
              {relativesList.length > 0 ? (
                <select
                  id="greeting-relative-select"
                  value={selectedRelativeId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedRelativeId(nextId);
                    void generateGreetings(nextId, occasion, tone, []);
                  }}
                  className="w-full rounded-xl border border-[#EBE7DF] bg-white px-3.5 py-2.5 text-sm font-medium text-[#35302C] focus:outline-none focus:ring-2 focus:ring-[#6C896F]/30"
                >
                  {relativesList.map((r) => (
                    <option key={r.relativeId} value={r.relativeId}>
                      {r.fullName}
                      {r.nickname ? ` (${r.nickname})` : ""}
                      {r.relationshipGroup ? ` · ${r.relationshipGroup}` : ""}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="rounded-xl border border-[#EBE7DF] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#35302C]">
                  {activeRelativeName}
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="greeting-occasion-input"
                className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#7A6E63] mb-1.5"
              >
                <Calendar className="size-3.5 text-[#C86D51]" />
                <span>Dịp kỷ niệm</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="greeting-occasion-input"
                  list="greeting-occasion-presets"
                  value={occasion}
                  onChange={(e) => setOccasion(e.target.value)}
                  placeholder="Nhập hoặc chọn dịp lễ..."
                  className="w-full rounded-xl border border-[#EBE7DF] bg-white px-3.5 py-2.5 text-sm font-medium text-[#35302C] focus:outline-none focus:ring-2 focus:ring-[#6C896F]/30"
                />
                <datalist id="greeting-occasion-presets">
                  {OCCASION_PRESETS.map((preset) => (
                    <option key={preset} value={preset} />
                  ))}
                </datalist>
              </div>
            </div>
          </div>

          {/* 2. Context Chips */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#7A6E63]">
                2. Thông tin cá nhân hóa đã tích hợp
              </span>
              <button
                type="button"
                onClick={() => setShowCustomInput((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#6C896F] hover:underline cursor-pointer"
              >
                <Plus className="size-3.5" />
                <span>{showCustomInput ? "Ẩn chi tiết riêng" : "Thêm chi tiết riêng..."}</span>
              </button>
            </div>

            {chips.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {chips.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => handleToggleChip(chip.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium border transition-all cursor-pointer active:scale-95 ${
                      chip.active
                        ? "bg-[#EBF0EC] text-[#2F4F33] border-[#6C896F]/30 shadow-2xs"
                        : "bg-white text-[#7A6E63] border-[#EBE7DF] opacity-60 line-through"
                    }`}
                  >
                    <span>{chip.active ? "✓" : "○"}</span>
                    <span className="font-semibold">{chip.label}:</span>
                    <span className="truncate max-w-[220px]">{chip.value}</span>
                  </button>
                ))}
              </div>
            ) : !loading ? (
              <p className="rounded-xl bg-[#F5F2EB] px-3.5 py-2 text-xs text-[#7A6E63]">
                Chưa có dữ liệu kỷ niệm gần đây — Hệ thống sẽ gợi ý lời chúc ấm áp chuẩn mực cho dịp{" "}
                <strong className="text-[#35302C]">{occasion || "kỷ niệm"}</strong>.
              </p>
            ) : null}

            {!loading && chips.length > 0 && !hasMemoryContext && (
              <p className="text-[11px] text-[#7A6E63] italic">
                Chưa có dữ liệu kỷ niệm gần đây — Hệ thống tự động suy luận đại từ xưng hô phù hợp cho dịp {occasion}.
              </p>
            )}

            {showCustomInput && (
              <div className="pt-1">
                <input
                  type="text"
                  maxLength={200}
                  value={customContext}
                  onChange={(e) => setCustomContext(e.target.value)}
                  placeholder="Ví dụ: Hôm nay em vừa nhận bằng tốt nghiệp / Mới chuyển nhà mới..."
                  aria-label="Chi tiết bối cảnh bổ sung"
                  className="w-full rounded-xl border border-[#EBE7DF] bg-white px-3.5 py-2 text-xs text-[#35302C] placeholder:text-[#7A6E63]/70 focus:outline-none focus:ring-2 focus:ring-[#6C896F]/30"
                />
              </div>
            )}
          </div>

          {/* 3. Chọn văn phong (Tone) + Nút tạo lời chúc */}
          <div className="space-y-3">
            <span className="block text-xs font-bold uppercase tracking-wider text-[#7A6E63]">
              3. Chọn văn phong (Tone)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {TONE_OPTIONS.map((opt) => {
                const isSelected = tone === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleToneSelect(opt.value)}
                    className={`rounded-xl border p-3 text-left transition-all cursor-pointer active:scale-95 ${
                      isSelected
                        ? "border-[#6C896F] bg-[#EBF0EC]/80 text-[#2F4F33] ring-2 ring-[#6C896F]/20"
                        : "border-[#EBE7DF] bg-white text-[#35302C] hover:bg-[#F5F2EB]/60"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold">{opt.label}</span>
                      <span
                        className={`size-3.5 rounded-full border flex items-center justify-center ${
                          isSelected ? "border-[#6C896F] bg-[#6C896F]" : "border-stone-300"
                        }`}
                      >
                        {isSelected && <span className="size-1.5 rounded-full bg-white" />}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#7A6E63]">{opt.desc}</p>
                  </button>
                );
              })}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={loading || !selectedRelativeId}
                onClick={() => void generateGreetings(selectedRelativeId, occasion, tone, chips)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#6C896F] px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:opacity-95 disabled:opacity-50 transition-all cursor-pointer active:scale-95"
              >
                <Sparkles className="size-4" />
                <span>{loading ? "Đang sinh 3 phương án gợi ý..." : "Tạo lời chúc"}</span>
              </button>
            </div>
          </div>

          {/* Error Banner */}
          {error && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-[#FEE2E2] px-4 py-3 text-xs text-[#DC2626]"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => void generateGreetings(selectedRelativeId, occasion, tone, chips)}
                className="shrink-0 rounded-lg bg-white px-2.5 py-1 font-semibold text-[#DC2626] border border-rose-200 hover:bg-rose-50 cursor-pointer"
              >
                Thử lại
              </button>
            </div>
          )}

          {/* Toast */}
          {toast && (
            <div
              role="status"
              className="rounded-xl border border-emerald-200 bg-[#EBF0EC] px-4 py-2.5 text-xs font-semibold text-[#2F4F33] flex items-center gap-2"
            >
              <Check className="size-4 text-[#6C896F]" />
              <span>{toast}</span>
            </div>
          )}

          {/* Loading Skeleton */}
          {loading ? (
            <div className="space-y-3 pt-1" aria-busy="true">
              <p className="text-xs text-[#7A6E63] italic flex items-center gap-2">
                <RefreshCw className="size-3.5 animate-spin text-[#6C896F]" />
                <span>AI đang kết nối kỷ niệm và tìm câu chữ phù hợp nhất...</span>
              </p>
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-[#EBE7DF] bg-[#F2EFE9] p-4 space-y-2.5 animate-pulse"
                >
                  <div className="flex justify-between">
                    <div className="h-3.5 w-36 rounded bg-stone-300/70" />
                    <div className="h-3.5 w-20 rounded bg-stone-300/70" />
                  </div>
                  <div className="h-4 w-full rounded bg-stone-300/60" />
                  <div className="h-4 w-5/6 rounded bg-stone-300/60" />
                </div>
              ))}
            </div>
          ) : (
            /* Variants List */
            <div className="space-y-3.5 pt-1">
              {variants.map((variant, index) => {
                const isCopied = copiedId === variant.id;
                const isSaved = Boolean(savedIds[variant.id]);
                const isSaving = savingId === variant.id;
                const isEditing = editingId === variant.id;
                const currentText = editDrafts[variant.id] ?? variant.content;

                return (
                  <motion.div
                    key={variant.id}
                    initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, delay: index * 0.04 }}
                    className="rounded-2xl border border-[#EBE7DF] bg-white p-4 sm:p-5 shadow-2xs space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF2EE] px-2.5 py-0.5 text-[11px] font-bold text-[#C86D51]">
                          <Heart className="size-3" />
                          Gợi ý {index + 1} · {variant.styleLabel || "Chân thành"}
                        </span>
                        {variant.highlightReason && (
                          <span className="text-[11px] text-[#7A6E63] hidden sm:inline">
                            ({variant.highlightReason})
                          </span>
                        )}
                      </div>
                      <span className="rounded-full bg-[#EBF0EC] px-2.5 py-0.5 text-[11px] font-bold text-[#2F4F33]">
                        Điểm chạm: {variant.matchScore || 95}%
                      </span>
                    </div>

                    {isEditing ? (
                      <textarea
                        rows={3}
                        value={currentText}
                        onChange={(e) =>
                          setEditDrafts((prev) => ({ ...prev, [variant.id]: e.target.value }))
                        }
                        aria-label={`Chỉnh sửa lời chúc gợi ý ${index + 1}`}
                        className="w-full rounded-xl border border-[#6C896F] bg-[#FAF9F6] p-3 text-sm text-[#35302C] leading-relaxed focus:outline-none"
                      />
                    ) : (
                      <p className="text-sm sm:text-[15px] text-[#35302C] leading-relaxed font-serif italic">
                        &ldquo;{currentText}&rdquo;
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EBE7DF]/70">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleCopy(variant)}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer active:scale-95 ${
                            isCopied
                              ? "border-emerald-300 bg-[#EBF0EC] text-[#2F4F33]"
                              : "border-[#EBE7DF] bg-[#FAF9F6] text-[#35302C] hover:bg-[#F5F2EB]"
                          }`}
                        >
                          {isCopied ? (
                            <>
                              <Check className="size-3.5 text-[#6C896F]" />
                              <span>Đã chép!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="size-3.5 text-[#7A6E63]" />
                              <span>Sao chép lời chúc</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          disabled={isSaving || isSaved}
                          onClick={() => void handleSaveInteraction(variant)}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer active:scale-95 ${
                            isSaved
                              ? "bg-[#EBF0EC] text-[#2F4F33] border border-emerald-200 cursor-default"
                              : "bg-[#6C896F] text-white hover:opacity-90 disabled:opacity-50"
                          }`}
                        >
                          {isSaved ? (
                            <>
                              <Check className="size-3.5" />
                              <span>✓ Đã ghi nhật ký</span>
                            </>
                          ) : (
                            <>
                              <BookOpen className="size-3.5" />
                              <span>{isSaving ? "Đang lưu..." : "Lưu vào Nhật ký tương tác"}</span>
                            </>
                          )}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setEditingId(isEditing ? null : variant.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-transparent px-2.5 py-1.5 text-xs font-medium text-[#7A6E63] hover:text-[#35302C] hover:bg-[#F5F2EB] cursor-pointer"
                      >
                        <Pencil className="size-3.5" />
                        <span>{isEditing ? "Xong" : "Tùy chỉnh"}</span>
                      </button>
                    </div>
                  </motion.div>
                );
              })}

              {variants.length > 0 && (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void generateGreetings(selectedRelativeId, occasion, tone, chips)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#EBE7DF] bg-white px-4 py-2 text-xs font-semibold text-[#35302C] hover:bg-[#F5F2EB] transition-all cursor-pointer active:scale-95"
                  >
                    <RefreshCw className="size-3.5 text-[#6C896F]" />
                    <span>Tạo biến thể khác</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
