"use client";

import { useState, useEffect, useRef, type FormEvent } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Gift, X, Check, ChevronDown, Image as ImageIcon } from "lucide-react";
import type { Relative } from "../../features/relationships/types.ts";
import type { RelativeTag } from "../../features/relationships/tags.ts";
import type { UserGift } from "../../features/gifts/types.ts";
import { parseGiftMeta, getRawGiftPrice } from "./gift-card.tsx";

export const PRESET_GIFT_IMAGES = [
  {
    name: "Bó cúc trắng",
    url: "https://images.unsplash.com/photo-1563241527-3004b7be0ffd?w=600&q=80&auto=format&fit=crop",
  },
  {
    name: "Tách gốm mộc",
    url: "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=600&q=80&auto=format&fit=crop",
  },
  {
    name: "Sổ tay & bút",
    url: "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&q=80&auto=format&fit=crop",
  },
  {
    name: "Túi xách da",
    url: "https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=600&q=80&auto=format&fit=crop",
  },
  {
    name: "Hộp trà thảo mộc",
    url: "https://images.unsplash.com/photo-1597481499750-3e6b22637e12?w=600&q=80&auto=format&fit=crop",
  },
];

export interface AddGiftPayload {
  giftName: string;
  relativeId: string;
  source: string;
  price: string;
  selectedEventId: string;
  targetOccasion?: string;
  productUrl: string;
  imageUrl: string;
  extraNotes: string;
}

interface GiftDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  relatives: Relative[];
  events: Array<{
    eventId: string;
    title: string;
    participants?: Array<{ relativeId: string }>;
    specialPersons?: Array<{ relativeId: string }>;
  }>;
  editingGift?: UserGift | null;
  initialRelativeId?: string;
  initialEventId?: string;
  initialItem?: {
    title?: string;
    source?: string;
    price?: string;
    url?: string;
    imageUrl?: string;
  } | null;
  onSubmit: (payload: AddGiftPayload) => Promise<boolean>;
  saving: boolean;
}

export function GiftDrawer({
  isOpen,
  onClose,
  relatives,
  events,
  editingGift = null,
  initialRelativeId = "",
  initialEventId = "",
  initialItem = null,
  onSubmit,
  saving,
}: GiftDrawerProps) {
  const [giftName, setGiftName] = useState("");
  const [relativeId, setRelativeId] = useState(initialRelativeId);
  const [source, setSource] = useState("");
  const [price, setPrice] = useState("");
  const [selectedEventId, setSelectedEventId] = useState(initialEventId);
  const [targetOccasion, setTargetOccasion] = useState("");
  const [productUrl, setProductUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [extraNotes, setExtraNotes] = useState("");
  const [showImagePicker, setShowImagePicker] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageError, setImageError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ giftName?: string; relativeId?: string; productUrl?: string }>({});
  const [recipientTags, setRecipientTags] = useState<RelativeTag[]>([]);
  const [duplicateWarnings, setDuplicateWarnings] = useState<Array<{ nameMatches: Array<{ giftName: string; occasion: string | null; year: number | null }> }>>([]);

  // Initialize form state when opened or editingGift/initialItem changes
  useEffect(() => {
    if (isOpen) {
      if (editingGift) {
        const meta = parseGiftMeta(editingGift.notes);
        setGiftName(editingGift.giftNameSnapshot || "");
        setRelativeId(editingGift.relativeId || "");
        setSource(meta.source && meta.source !== "Tiệm quà" ? meta.source : "");
        setPrice(meta.rawPrice || "");
        setSelectedEventId(editingGift.eventId || "");
        setTargetOccasion(editingGift.targetOccasion || "");
        setProductUrl(editingGift.directProductUrl || "");
        setImageUrl(editingGift.imageUrl || "");
        setExtraNotes(meta.notes || "");
      } else if (initialItem) {
        setGiftName(initialItem.title || "");
        setSource(initialItem.source || "");
        setPrice(getRawGiftPrice(initialItem.price));
        setProductUrl(initialItem.url || "");
        setImageUrl(initialItem.imageUrl || "");
        setTargetOccasion("");
        setExtraNotes("");
        if (initialRelativeId) setRelativeId(initialRelativeId);
        else if (!relativeId && relatives.length > 0) setRelativeId(relatives[0].relativeId);
        if (initialEventId) {
          setSelectedEventId(initialEventId);
          const ev = events.find(e => e.eventId === initialEventId);
          if (ev) setTargetOccasion(ev.title);
        }
      } else {
        setGiftName("");
        setSource("");
        setPrice("");
        setProductUrl("");
        setImageUrl("");
        setTargetOccasion("");
        setExtraNotes("");
        if (initialRelativeId) setRelativeId(initialRelativeId);
        else if (!relativeId && relatives.length > 0) setRelativeId(relatives[0].relativeId);
        if (initialEventId) {
          setSelectedEventId(initialEventId);
          const ev = events.find(e => e.eventId === initialEventId);
          if (ev) setTargetOccasion(ev.title);
        }
      }
      setFieldErrors({});
      setShowImagePicker(false);
    }
  }, [isOpen, editingGift, initialItem, initialRelativeId, initialEventId, relatives, events]);

  // Load recipient tags when relative changes
  useEffect(() => {
    if (!isOpen || !relativeId) {
      setRecipientTags([]);
      return;
    }
    let cancelled = false;
    fetch(`/api/relatives/${encodeURIComponent(relativeId)}/tags`)
      .then(res => (res.ok ? res.json() : { items: [] }))
      .then(data => {
        if (!cancelled) setRecipientTags(data.items || []);
      })
      .catch(() => {
        if (!cancelled) setRecipientTags([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, relativeId]);

  // Duplicate gift warning check
  useEffect(() => {
    if (!isOpen || !relativeId || giftName.trim().length < 2) {
      setDuplicateWarnings([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/gift-duplicates?${new URLSearchParams({ relativeId, name: giftName.trim() })}`);
        if (res.ok) {
          const data = await res.json();
          if (data.nameMatches?.length > 0 || data.categoryCount >= 2) {
            setDuplicateWarnings([data]);
          } else {
            setDuplicateWarnings([]);
          }
        }
      } catch {
        // silent
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [isOpen, relativeId, giftName]);

  const activeRelative = relatives.find(r => r.relativeId === relativeId);
  const filteredEvents = events.filter((ev) => {
    if (!relativeId) return true;
    const relLower = relativeId.toLowerCase();
    const allParticipants = [...(ev.participants || []), ...(ev.specialPersons || [])];
    if (allParticipants.length === 0) return true;
    return allParticipants.some((p) => p.relativeId.toLowerCase() === relLower);
  });

  const preferenceSummary =
    recipientTags.length > 0
      ? recipientTags
          .map(t => (t.tagText === "Khác" ? "Sở thích khác" : `${t.tagType === "LIKE" ? "Thích" : "Tránh"} ${t.tagText}`))
          .join(", ")
      : "";

  const handleSubmitForm = async (e: FormEvent) => {
    e.preventDefault();
    if (uploadingImage) return;
    const errors: { giftName?: string; relativeId?: string; productUrl?: string } = {};

    if (!relativeId) {
      errors.relativeId = "Vui lòng chọn người nhận quà.";
    }

    const trimmedName = giftName.trim();
    if (!editingGift && !trimmedName && !productUrl.trim()) {
      errors.giftName = "Tên món quà không được để trống (hoặc cần cung cấp link sản phẩm).";
    }

    if (productUrl.trim()) {
      const trimmedUrl = productUrl.trim();
      try {
        if (!/^\/go\/[0-9a-f-]{36}$/i.test(trimmedUrl)) {
          const parsed = new URL(trimmedUrl);
          if (!["http:", "https:"].includes(parsed.protocol)) {
            errors.productUrl = "Đường dẫn sản phẩm phải bắt đầu bằng http:// hoặc https://.";
          }
        }
      } catch {
        errors.productUrl = "Đường dẫn sản phẩm không hợp lệ.";
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});

    const success = await onSubmit({
      giftName: trimmedName,
      relativeId,
      source: source.trim(),
      price: price.trim(),
      selectedEventId,
      targetOccasion: targetOccasion.trim(),
      productUrl: productUrl.trim(),
      imageUrl: imageUrl.trim(),
      extraNotes: extraNotes.trim(),
    });

    if (success) {
      onClose();
    }
  };

  async function uploadImage(file?: File) {
    if (!file) return;
    setImageError("");
    setUploadingImage(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch("/api/uploads", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Không thể tải ảnh lên.");
      setImageUrl(data.url);
    } catch (error) { setImageError(error instanceof Error ? error.message : "Không thể tải ảnh lên."); }
    finally { setUploadingImage(false); if (fileInput.current) fileInput.current.value = ""; }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
          />

          <div className="fixed inset-0 flex items-center justify-center p-4 sm:p-6">
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
              transition={{ type: "spring", damping: 28, stiffness: 300 }}
              className="w-full max-w-md bg-white shadow-2xl flex flex-col rounded-3xl max-h-[90vh] relative z-10 overflow-hidden"
            >
              {/* Header */}
              <div className="p-6 pb-4 border-b border-border/60 flex items-start justify-between shrink-0">
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-2xl bg-[#f7f0ea] flex items-center justify-center text-[#c2410c] shrink-0">
                    <Gift className="h-5 w-5 stroke-[1.75]" />
                  </div>
                  <div>
                    <h2 className="text-xl font-serif font-bold uppercase tracking-wide text-foreground">
                      {editingGift ? "Chỉnh sửa ý tưởng quà" : "Thêm ý tưởng mới"}
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {editingGift
                        ? "Cập nhật thông tin chi tiết món quà đã lưu."
                        : "Một món quà, một chút quan tâm."}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted/70 border border-border/60 transition-colors"
                  title="Đóng"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Scrollable Form Body */}
              <form
                id="gift-drawer-form"
                onSubmit={handleSubmitForm}
                className="flex-1 overflow-y-auto p-6 space-y-4"
              >
                {/* 1. Tên quà * */}
                {!editingGift && (
                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1.5">
                      Tên quà <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={giftName}
                      onChange={(e) => setGiftName(e.target.value)}
                      placeholder="Ví dụ: Một bó cúc trắng"
                      maxLength={255}
                      className="w-full rounded-2xl border border-input/80 bg-background px-4 py-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-terracotta/30 transition-all placeholder:text-muted-foreground/60"
                    />
                    {fieldErrors.giftName && (
                      <p className="mt-1 text-xs text-rose-600">{fieldErrors.giftName}</p>
                    )}
                  </div>
                )}

                {/* 2. Người nhận */}
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Người nhận
                  </label>
                  <div className="relative">
                    <select
                      value={relativeId}
                      onChange={(e) => setRelativeId(e.target.value)}
                      className="w-full appearance-none rounded-2xl border border-input/80 bg-background px-4 py-3 pr-10 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-terracotta/30 transition-all"
                    >
                      <option value="">Chọn người nhận...</option>
                      {relatives.map((rel) => (
                        <option key={rel.relativeId} value={rel.relativeId}>
                          {rel.fullName}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  </div>
                  {fieldErrors.relativeId && (
                    <p className="mt-1 text-xs text-rose-600">{fieldErrors.relativeId}</p>
                  )}
                </div>

                {/* 3. Nguồn */}
                {!editingGift && (
                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1.5">
                      Nguồn
                    </label>
                    <input
                      type="text"
                      value={source}
                      onChange={(e) => setSource(e.target.value)}
                      placeholder="Cửa hàng, thương hiệu hoặc tự làm"
                      maxLength={255}
                      className="w-full rounded-2xl border border-input/80 bg-background px-4 py-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-terracotta/30 transition-all placeholder:text-muted-foreground/60"
                    />
                  </div>
                )}

                {/* 4. Giá tiền (VND) */}
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Giá tiền (VND)
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={price}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, "");
                        setPrice(digits ? Number(digits).toLocaleString("vi-VN") : "");
                      }}
                      placeholder="150.000"
                      maxLength={30}
                      className="w-full rounded-2xl border border-input/80 bg-background px-4 py-3 pr-14 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-terracotta/30 transition-all placeholder:text-muted-foreground/60"
                    />
                    <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
                      VND
                    </span>
                  </div>
                </div>

                {/* 5. Sự kiện liên quan */}
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Sự kiện liên quan
                  </label>
                  <div className="relative">
                    <select
                      value={selectedEventId}
                      onChange={(e) => {
                        const evId = e.target.value;
                        setSelectedEventId(evId);
                        const matched = events.find((ev) => ev.eventId === evId);
                        if (matched && (!targetOccasion || events.some((ev) => ev.title === targetOccasion))) {
                          setTargetOccasion(matched.title);
                        }
                      }}
                      className="w-full appearance-none rounded-2xl border border-input/80 bg-background px-4 py-3 pr-10 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-terracotta/30 transition-all"
                    >
                      <option value="">Không gắn sự kiện</option>
                      {filteredEvents.map((ev) => (
                        <option key={ev.eventId} value={ev.eventId}>
                          {ev.title}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  </div>
                </div>

                {/* 5b. Dịp tặng */}
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Dịp tặng
                  </label>
                  <input
                    type="text"
                    value={targetOccasion}
                    onChange={(e) => setTargetOccasion(e.target.value)}
                    placeholder="Ví dụ: Sinh nhật, Kỷ niệm, Giáng sinh..."
                    maxLength={255}
                    className="w-full rounded-2xl border border-input/80 bg-background px-4 py-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-terracotta/30 transition-all placeholder:text-muted-foreground/60"
                  />
                </div>

                {/* Duplicate warning banner */}
                {!editingGift && duplicateWarnings.length > 0 && (
                  <div role="status" className="rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 space-y-1">
                    <strong className="block font-semibold">⚠️ Lưu ý: Quà có thể bị trùng lặp</strong>
                    {duplicateWarnings.map((w, idx) => (
                      <div key={idx}>
                        {w.nameMatches.map((m, mIdx) => (
                          <p key={mIdx}>
                            Đã từng tặng món &quot;{m.giftName}&quot;{m.occasion ? ` dịp ${m.occasion}` : ""}{m.year ? ` năm ${m.year}` : ""}.
                          </p>
                        ))}
                      </div>
                    ))}
                  </div>
                )}

                {/* 6. Khối sở thích & sponsor mini cards */}
                {!editingGift && activeRelative && preferenceSummary && (
                  <div className="rounded-2xl border border-border/70 bg-[#fefcfb] p-4 space-y-3">
                    <div>
                      <p className="text-xs font-semibold text-foreground">
                        Sở thích của {activeRelative.fullName}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {preferenceSummary}
                      </p>
                    </div>

                  </div>
                )}

                {/* 7. Khối hình ảnh */}
                {!editingGift && (
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Hình ảnh
                  </label>
                  <div
                    onClick={() => setShowImagePicker(true)}
                    className="rounded-2xl border-2 border-dashed border-border/80 p-5 flex flex-col items-center justify-center gap-1.5 cursor-pointer hover:bg-muted/30 transition-colors text-center"
                  >
                    {imageUrl ? (
                      <div className="relative w-full h-32 rounded-xl overflow-hidden bg-muted">
                        <img
                          src={imageUrl}
                          alt="Xem trước quà"
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                          onError={() => setImageUrl("")}
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setImageUrl("");
                          }}
                          className="absolute top-2 right-2 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
                          title="Xóa ảnh"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="h-9 w-9 rounded-full bg-[#f7f0ea] flex items-center justify-center text-[#c2410c]">
                          <ImageIcon className="h-4 w-4" />
                        </div>
                        <span className="text-xs font-medium text-foreground">
                          Chọn hình ảnh
                        </span>
                        <span className="text-[0.7rem] text-muted-foreground">
                          Nhập link ảnh HTTPS hoặc chọn ảnh mẫu bên dưới
                        </span>
                      </>
                    )}
                  </div>

                  {/* Image input and presets */}
                  {showImagePicker && (
                    <div className="mt-2 space-y-2 rounded-xl border border-border/60 bg-muted/20 p-3">
                      <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => void uploadImage(e.target.files?.[0])} />
                      <button type="button" disabled={uploadingImage} onClick={() => fileInput.current?.click()} className="rounded-xl border border-border bg-white px-3 py-2 text-xs font-medium hover:border-terracotta disabled:opacity-50">
                        {uploadingImage ? "Đang tải ảnh..." : "Tải ảnh từ máy"}
                      </button>
                      {imageError && <p role="alert" className="text-xs text-rose-600">{imageError}</p>}
                      <input
                        type="text"
                        inputMode="url"
                        value={imageUrl}
                        onChange={(e) => setImageUrl(e.target.value)}
                        placeholder="Dán link ảnh https://..."
                        className="w-full rounded-xl border border-input/80 bg-background px-3 py-2 text-xs"
                      />
                      <div>
                        <span className="text-[0.7rem] text-muted-foreground block mb-1.5">
                          Ảnh mẫu gợi ý:
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {PRESET_GIFT_IMAGES.map((preset, i) => (
                            <button
                              key={i}
                              type="button"
                              onClick={() => setImageUrl(preset.url)}
                              className="flex items-center gap-1.5 rounded-lg border border-border bg-white px-2 py-1 text-[0.7rem] hover:border-terracotta hover:text-[#c2410c] transition-all"
                            >
                              <img
                                src={preset.url}
                                alt=""
                                className="h-4 w-4 rounded-xs object-cover"
                              />
                              <span>{preset.name}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
                )}

                {/* 8. Link sản phẩm (tùy chọn) */}
                {!editingGift && (
                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1.5">
                      Link sản phẩm (tùy chọn)
                    </label>
                    <input
                      type="url"
                      value={productUrl}
                      onChange={(e) => setProductUrl(e.target.value)}
                      placeholder="https://shopee.vn/... hoặc https://tiki.vn/..."
                      maxLength={2048}
                      className="w-full rounded-2xl border border-input/80 bg-background px-4 py-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-terracotta/30 transition-all placeholder:text-muted-foreground/60"
                    />
                    {fieldErrors.productUrl && (
                      <p className="mt-1 text-xs text-rose-600">{fieldErrors.productUrl}</p>
                    )}
                  </div>
                )}

                {/* 9. Ghi chú thêm (tùy chọn) */}
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Ghi chú thêm (tùy chọn)
                  </label>
                  <textarea
                    value={extraNotes}
                    onChange={(e) => setExtraNotes(e.target.value)}
                    placeholder="Ghi chú thêm về size, màu sắc, lời chúc..."
                    rows={2}
                    maxLength={1000}
                    className="w-full rounded-2xl border border-input/80 bg-background px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-terracotta/30 transition-all placeholder:text-muted-foreground/60"
                  />
                </div>
              </form>

              {/* Sticky Footer */}
              <div className="p-4 border-t border-border/60 bg-white flex items-center justify-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full border border-border/80 px-5 py-2.5 text-sm font-medium text-foreground hover:bg-muted/50 transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  form="gift-drawer-form"
                  disabled={saving}
                  className="rounded-full bg-terracotta hover:bg-[#ea6a30] text-white px-6 py-2.5 text-sm font-medium flex items-center gap-1.5 transition-colors shadow-xs disabled:opacity-50"
                >
                  <Check className="h-4 w-4" />
                  <span>{saving ? "Đang lưu..." : editingGift ? "Lưu thay đổi" : "Lưu ý tưởng"}</span>
                </button>
              </div>
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}
