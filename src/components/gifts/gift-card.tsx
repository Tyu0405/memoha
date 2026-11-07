"use client";

import { useState } from "react";
import {
  Gift,
  ExternalLink,
  CalendarDays,
  User,
  Trash2,
  Pencil,
  Eye,
  X,
  Tag,
  Heart,
  Smile,
  HelpCircle,
} from "lucide-react";
import type { UserGift, GiftStatus } from "../../features/gifts/types.ts";

export interface ParsedMeta {
  source: string;
  price: string;
  rawPrice: string;
  notes: string;
}

export function formatGiftPrice(rawPrice?: string | null): string {
  if (!rawPrice || !rawPrice.trim()) return "Chưa đặt ngân sách";
  const trimmed = rawPrice.trim();
  if (trimmed === "Chưa đặt ngân sách" || trimmed === "Chưa đặt giá") return "Chưa đặt ngân sách";

  const stripped = trimmed.replace(/\s+/g, "").replace(/[.,]/g, "").replace(/(?:vnd|vnđ|đ|₫)$/i, "");
  if (/^\d+$/.test(stripped)) {
    const num = Number(stripped);
    if (!isNaN(num) && num > 0) {
      return num.toLocaleString("vi-VN") + " VND";
    }
  }
  return trimmed.endsWith("VND") || trimmed.endsWith("đ") || trimmed.endsWith("₫") ? trimmed : `${trimmed} VND`;
}

export function getRawGiftPrice(rawPrice?: string | null): string {
  if (!rawPrice || !rawPrice.trim()) return "";
  const trimmed = rawPrice.trim();
  if (trimmed === "Chưa đặt ngân sách" || trimmed === "Chưa đặt giá") return "";
  const stripped = trimmed.replace(/\s+/g, "").replace(/[.,]/g, "").replace(/(?:vnd|vnđ|đ|₫)$/i, "");
  if (/^\d+$/.test(stripped)) {
    return Number(stripped).toLocaleString("vi-VN");
  }
  return trimmed;
}

export function parseGiftMeta(rawNotes?: string | null): ParsedMeta {
  if (!rawNotes) {
    return { source: "Tiệm quà", price: "Chưa đặt ngân sách", rawPrice: "", notes: "" };
  }
  try {
    if (rawNotes.startsWith("{") && rawNotes.endsWith("}")) {
      const parsed = JSON.parse(rawNotes);
      const rawPrice = parsed.price ? String(parsed.price).trim() : "";
      let source = parsed.source ? String(parsed.source).trim() : "Tiệm quà";
      if (source.includes(" · ")) {
        const parts = source.split(" · ");
        source = parts[1]?.trim() || parts[0]?.trim() || source;
      }
      return {
        source,
        price: formatGiftPrice(rawPrice),
        rawPrice: getRawGiftPrice(rawPrice),
        notes: parsed.notes || "",
      };
    }
  } catch {
    // not JSON
  }
  return {
    source: "Tiệm quà",
    price: formatGiftPrice(rawNotes),
    rawPrice: getRawGiftPrice(rawNotes),
    notes: rawNotes,
  };
}

interface GiftCardProps {
  gift: UserGift;
  recipientName: string;
  onStatusChange?: (gift: UserGift, status: GiftStatus) => void;
  onRemove: (gift: UserGift) => void;
  onEdit?: (gift: UserGift) => void;
  onViewDetail?: (gift: UserGift) => void;
  updating?: boolean;
}

export function GiftCard({
  gift,
  recipientName,
  onStatusChange,
  onRemove,
  onEdit,
  onViewDetail,
  updating,
}: GiftCardProps) {
  const [showDetail, setShowDetail] = useState(false);
  const meta = parseGiftMeta(gift.notes);

  // Status mapping
  const statusLabel =
    gift.status === "READY"
      ? "Đang chuẩn bị"
      : gift.status === "GIVEN"
      ? "Đã tặng"
      : "Ý tưởng";

  const statusBadgeClass =
    gift.status === "READY"
      ? "bg-accent text-accent-foreground"
      : gift.status === "GIVEN"
      ? "bg-success-soft text-success"
      : "bg-info-soft text-info";

  const handleOpenDetail = () => {
    if (onViewDetail) {
      onViewDetail(gift);
    } else {
      setShowDetail(true);
    }
  };

  const productLink = gift.directProductUrl || (gift.catalogItemId ? `/go/${gift.catalogItemId}` : null);

  return (
    <>
      <article className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-card transition hover:-translate-y-0.5 hover:shadow-lift">
        {/* Khung ảnh trên */}
        <div className="relative aspect-[4/3] bg-gradient-warm overflow-hidden">
          {gift.imageUrl ? (
            <img
              src={gift.imageUrl}
              alt={gift.giftNameSnapshot}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="size-full object-cover"
              onError={(e) => {
                e.currentTarget.style.display = "none";
                const fallback = e.currentTarget.parentElement?.querySelector(".gift-fallback-icon");
                if (fallback) fallback.classList.remove("hidden");
              }}
            />
          ) : null}
          <div className={`gift-fallback-icon grid size-full place-items-center text-accent-foreground ${gift.imageUrl ? "hidden" : ""}`}>
            <Gift className="size-12 opacity-60" strokeWidth={1.5} />
          </div>

          {/* Badge trạng thái góc trên trái */}
          <span
            className={`absolute left-3 top-3 rounded-full px-3 py-1 text-sm font-semibold shadow-card ${statusBadgeClass}`}
          >
            {statusLabel}
          </span>
        </div>

        {/* Thân thẻ */}
        <div className="flex flex-1 flex-col p-4">
          {/* Người nhận & dịp */}
          <div className="flex items-center gap-2 text-sm text-muted-foreground flex-wrap">
            <span className="font-semibold text-foreground">
              {gift.relativeName || recipientName}
            </span>
            {gift.targetOccasion && (
              <>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="size-4 text-primary" />
                  <span>{gift.targetOccasion}</span>
                </span>
              </>
            )}
          </div>

          {/* Tên món quà */}
          <h3
            onClick={handleOpenDetail}
            className="mt-2 text-base font-semibold leading-snug cursor-pointer hover:text-primary transition-colors line-clamp-2"
          >
            {gift.giftNameSnapshot}
          </h3>

          {/* Chân thẻ */}
          <div className="mt-auto pt-4">
            <div className="text-lg font-semibold text-primary">
              {meta.price}
            </div>

            <div className="mt-1 flex items-center justify-between">
              {productLink ? (
                <a
                  href={productLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary transition-colors"
                >
                  <span>{meta.source}</span>
                  <ExternalLink className="size-3.5" />
                </a>
              ) : (
                <span className="text-sm text-muted-foreground">
                  {meta.source}
                </span>
              )}

              {/* Action buttons + Status dropdown */}
              <div className="flex gap-1.5 items-center">
                {onStatusChange && (
                  <select
                    value={gift.status}
                    disabled={updating}
                    onChange={(e) => onStatusChange(gift, e.target.value as GiftStatus)}
                    aria-label="Đổi trạng thái quà"
                    className="rounded-xl border border-input/80 bg-background px-2 py-1 text-xs font-semibold text-foreground hover:border-border focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer disabled:opacity-50"
                  >
                    <option value="IDEA">Ý tưởng</option>
                    <option value="READY">Đang chuẩn bị</option>
                    <option value="GIVEN">Đã tặng</option>
                  </select>
                )}

                <button
                  type="button"
                  aria-label="Xem chi tiết"
                  title="Xem chi tiết sản phẩm"
                  onClick={handleOpenDetail}
                  className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                >
                  <Eye className="size-4" />
                </button>

                {onEdit && (
                  <button
                    type="button"
                    aria-label="Sửa"
                    title="Sửa ý tưởng quà"
                    onClick={() => onEdit(gift)}
                    disabled={updating}
                    className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                  >
                    <Pencil className="size-4" />
                  </button>
                )}

                <button
                  type="button"
                  aria-label="Xoá"
                  title="Xoá ý tưởng quà"
                  onClick={() => onRemove(gift)}
                  disabled={updating}
                  className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-destructive transition-colors"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </article>

      {/* Modal Xem chi tiết sản phẩm */}
      {showDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/50 backdrop-blur-xs p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowDetail(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="gift-detail-title"
            className="bg-cream border border-[#e5d8cb] rounded-3xl max-w-lg w-full p-6 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150"
          >
            {/* Header */}
            <div className="flex items-start justify-between pb-3 border-b border-[#ebdccd]">
              <div className="flex items-center gap-2">
                <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${statusBadgeClass}`}>
                  {statusLabel}
                </span>
                <span className="text-xs text-muted-foreground">Chi tiết món quà</span>
              </div>
              <button
                type="button"
                aria-label="Đóng chi tiết"
                onClick={() => setShowDetail(false)}
                className="rounded-full p-1.5 text-stone-500 hover:bg-[#ebdccd]/50 hover:text-stone-900 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="overflow-y-auto flex-1 my-4 space-y-4 pr-1">
              {/* Product Image */}
              {gift.imageUrl ? (
                <div className="h-72 sm:h-80 max-h-[340px] w-full rounded-2xl overflow-hidden bg-[#F8F3EC] flex items-center justify-center p-2">
                  <img
                    src={gift.imageUrl}
                    alt={gift.giftNameSnapshot}
                    className="max-h-full max-w-full object-contain"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                  />
                </div>
              ) : (
                <div className="h-48 w-full rounded-2xl bg-[#F8F3EC] flex items-center justify-center text-[#83766b]/80 border border-border/50">
                  <Gift className="h-12 w-12 stroke-[1.5]" />
                </div>
              )}

              {/* Title */}
              <div>
                <h2 id="gift-detail-title" className="text-xl font-bold uppercase tracking-wide text-espresso leading-snug">
                  {gift.giftNameSnapshot}
                </h2>
              </div>

              {/* Key Attributes Grid */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-2xl border border-border/60 bg-white p-3 space-y-1">
                  <p className="text-muted-foreground flex items-center gap-1 font-medium">
                    <User className="h-3.5 w-3.5" />
                    <span>Người nhận</span>
                  </p>
                  <p className="font-semibold text-foreground text-sm">
                    {gift.relativeName || recipientName}
                  </p>
                </div>

                <div className="rounded-2xl border border-border/60 bg-white p-3 space-y-1">
                  <p className="text-muted-foreground flex items-center gap-1 font-medium">
                    <CalendarDays className="h-3.5 w-3.5 text-[#c2410c]" />
                    <span>Dịp tặng</span>
                  </p>
                  <p className="font-semibold text-foreground text-sm">
                    {gift.targetOccasion || "Chưa chọn dịp"}
                  </p>
                </div>

                <div className="rounded-2xl border border-border/60 bg-white p-3 space-y-1">
                  <p className="text-muted-foreground flex items-center gap-1 font-medium">
                    <Tag className="h-3.5 w-3.5 text-terracotta" />
                    <span>Nơi mua / Nguồn</span>
                  </p>
                  <p className="font-semibold text-foreground text-sm">
                    {meta.source || "Tiệm quà"}
                  </p>
                </div>

                <div className="rounded-2xl border border-border/60 bg-white p-3 space-y-1">
                  <p className="text-muted-foreground flex items-center gap-1 font-medium">
                    <span>Ngân sách / Giá</span>
                  </p>
                  <p className="font-semibold text-foreground text-sm">
                    {meta.price || "Chưa đặt ngân sách"}
                  </p>
                </div>
              </div>

              {/* Notes */}
              {meta.notes && (
                <div className="rounded-2xl border border-border/60 bg-white p-3.5 text-xs space-y-1">
                  <p className="text-muted-foreground font-medium">Ghi chú chi tiết</p>
                  <p className="text-foreground leading-relaxed whitespace-pre-wrap">{meta.notes}</p>
                </div>
              )}

              {/* Given Details (if status is GIVEN) */}
              {gift.status === "GIVEN" && (
                <div className="rounded-2xl border border-[#ebdccd] bg-soft-orange/20 p-3.5 text-xs space-y-2">
                  <p className="font-semibold text-espresso flex items-center gap-1.5">
                    <Gift className="h-3.5 w-3.5 text-terracotta" />
                    <span>Thông tin khi trao quà</span>
                  </p>
                  {gift.givenAt && (
                    <p className="text-muted-foreground">
                      Ngày tặng: <strong className="text-foreground">{new Date(gift.givenAt).toLocaleDateString("vi-VN")}</strong>
                    </p>
                  )}
                  {gift.reaction && (
                    <p className="text-muted-foreground flex items-center gap-1">
                      Phản ứng:{" "}
                      {gift.reaction === "LOVED" ? (
                        <span className="font-semibold text-rose-600 inline-flex items-center gap-1">
                          <Heart className="h-3 w-3 fill-rose-600" /> Rất thích
                        </span>
                      ) : gift.reaction === "NEUTRAL" ? (
                        <span className="font-semibold text-amber-600 inline-flex items-center gap-1">
                          <Smile className="h-3 w-3" /> Bình thường
                        </span>
                      ) : (
                        <span className="font-semibold text-stone-600 inline-flex items-center gap-1">
                          <HelpCircle className="h-3 w-3" /> Chưa dùng
                        </span>
                      )}
                    </p>
                  )}
                  {gift.reactionNote && (
                    <div className="pt-1 text-[0.75rem] text-muted-foreground italic">
                      "{gift.reactionNote}"
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer Buttons */}
            <div className="pt-3 border-t border-[#ebdccd] flex items-center justify-between gap-3">
              {productLink ? (
                <a
                  href={productLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full border border-border/70 bg-white hover:bg-muted/40 px-4 py-2 text-xs font-medium text-foreground flex items-center gap-1.5 transition-colors"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-[#c2410c]" />
                  <span>Mở link gốc</span>
                </a>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                {onEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowDetail(false);
                      onEdit(gift);
                    }}
                    className="rounded-full px-4 py-2 text-xs font-semibold text-terracotta bg-soft-orange/40 hover:bg-soft-orange transition-colors"
                  >
                    Sửa
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowDetail(false)}
                  className="rounded-full px-4 py-2 text-xs font-medium text-white bg-terracotta hover:bg-[#ea6a30] transition-colors"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
