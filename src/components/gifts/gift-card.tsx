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
import type { UserGift } from "../../features/gifts/types.ts";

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
  onRemove: (gift: UserGift) => void;
  onEdit?: (gift: UserGift) => void;
  onViewDetail?: (gift: UserGift) => void;
  updating?: boolean;
}

export function GiftCard({
  gift,
  recipientName,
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
      <article className="group flex gap-3.5 p-3.5 rounded-2xl bg-white border border-stone-200/80 shadow-xs hover:shadow-md transition items-center">
        {/* Bên trái: Ảnh món quà kích thước cố định w-20 h-20 rounded-xl */}
        <div className="w-20 h-20 shrink-0 rounded-xl bg-stone-100 overflow-hidden relative flex items-center justify-center border border-stone-200/60">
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
          <div className={`gift-fallback-icon grid size-full place-items-center text-stone-400 ${gift.imageUrl ? "hidden" : ""}`}>
            <Gift className="size-8 opacity-60" strokeWidth={1.5} />
          </div>
        </div>

        {/* Bên phải: flex-1 min-w-0 */}
        <div className="flex-1 min-w-0 self-stretch flex flex-col justify-between">
          {/* Hàng 1 (Meta): Badge tên người nhận */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-orange-50 text-[#E86C3A] text-[11px] font-medium truncate max-w-full">
              {gift.relativeName || recipientName}
            </span>
            {gift.targetOccasion && (
              <span className="inline-flex items-center gap-1 text-[11px] text-stone-500 truncate">
                <span>·</span>
                <CalendarDays className="size-3 text-stone-400 shrink-0" />
                <span>{gift.targetOccasion}</span>
              </span>
            )}
          </div>

          {/* Hàng 2 (Title): Tên món quà */}
          <h3
            onClick={handleOpenDetail}
            className="text-sm font-semibold text-stone-900 line-clamp-2 mt-1 cursor-pointer hover:text-[#E86C3A] transition-colors leading-snug"
          >
            {gift.giftNameSnapshot}
          </h3>

          {/* Hàng 3 (Ngân sách & Nơi bán & Actions) */}
          <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-stone-100">
            {/* Bên trái: Giá tiền hoặc Chưa đặt ngân sách + Link nơi bán */}
            <div className="flex items-center gap-1.5 text-xs min-w-0 truncate">
              {meta.price && meta.price !== "Chưa đặt ngân sách" ? (
                <span className="font-semibold text-stone-700 shrink-0">
                  {meta.price}
                </span>
              ) : (
                <span className="italic text-stone-400 shrink-0">
                  Chưa đặt ngân sách
                </span>
              )}

              {productLink ? (
                <a
                  href={productLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-stone-500 hover:text-[#E86C3A] truncate inline-flex items-center gap-0.5"
                >
                  <span>• {meta.source || "Nơi bán"}</span>
                  <ExternalLink className="size-3 shrink-0" />
                </a>
              ) : meta.source ? (
                <span className="text-stone-400 truncate">• {meta.source}</span>
              ) : null}
            </div>

            {/* Bên phải: Cụm 3 icon hành động (Xem, Sửa, Xóa) w-7 h-7 */}
            <div className="flex shrink-0 gap-1 items-center">
              <button
                type="button"
                aria-label="Xem chi tiết"
                title="Xem chi tiết sản phẩm"
                onClick={handleOpenDetail}
                className="w-7 h-7 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Eye className="size-3.5" />
              </button>

              {onEdit && (
                <button
                  type="button"
                  aria-label="Sửa"
                  title="Sửa ý tưởng quà"
                  onClick={() => onEdit(gift)}
                  disabled={updating}
                  className="w-7 h-7 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Pencil className="size-3.5" />
                </button>
              )}

              <button
                type="button"
                aria-label="Xoá"
                title="Xoá ý tưởng quà"
                onClick={() => onRemove(gift)}
                disabled={updating}
                className="w-7 h-7 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Trash2 className="size-3.5" />
              </button>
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
