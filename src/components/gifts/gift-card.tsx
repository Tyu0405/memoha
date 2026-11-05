"use client";

import { useState } from "react";
import { Gift, ExternalLink, Calendar, User, Trash2, Pencil, Eye, X, Tag, Heart, Smile, HelpCircle } from "lucide-react";
import type { UserGift, GiftStatus } from "../../features/gifts/types.ts";

export interface ParsedMeta {
  source: string;
  price: string;
  notes: string;
}

export function parseGiftMeta(rawNotes?: string | null): ParsedMeta {
  if (!rawNotes) {
    return { source: "Tiệm quà", price: "Chưa đặt ngân sách", notes: "" };
  }
  try {
    if (rawNotes.startsWith("{") && rawNotes.endsWith("}")) {
      const parsed = JSON.parse(rawNotes);
      return {
        source: parsed.source || "Tiệm quà",
        price: parsed.price || "Chưa đặt ngân sách",
        notes: parsed.notes || "",
      };
    }
  } catch {
    // not JSON
  }
  return {
    source: "Tiệm quà",
    price: "Chưa đặt ngân sách",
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
      ? "Đã trao"
      : "Ý tưởng";

  const statusBadgeClass =
    gift.status === "READY"
      ? "bg-[#f5e9de] text-[#973911]"
      : gift.status === "GIVEN"
      ? "bg-[#f9f4f0] text-[#60564e]"
      : "bg-[#f6efe9] text-[#695e56]";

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
      <div className="flex flex-col rounded-2xl border border-border/70 bg-white overflow-hidden shadow-xs hover:shadow-soft transition-all">
        {/* Top Image / Placeholder */}
        <div className={`${gift.imageUrl ? "h-48 md:h-56" : "h-16"} w-full bg-[#f7f0ea] flex items-center justify-center relative overflow-hidden`}>
          {gift.imageUrl ? (
            <>
              <Gift aria-hidden="true" className="absolute h-8 w-8 text-[#83766b]/80" />
              <img
                src={gift.imageUrl}
                alt={gift.giftNameSnapshot}
                className="relative h-full w-full object-cover"
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                  e.currentTarget.parentElement?.classList.remove("h-48", "md:h-56");
                  e.currentTarget.parentElement?.classList.add("h-16");
                }}
              />
            </>
          ) : (
            <Gift className="h-12 w-12 text-[#83766b]/80 stroke-[1.5]" />
          )}
        </div>

        {/* Body */}
        <div className="p-5 flex flex-col flex-1">
          {/* Recipient + Status Pill */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs text-foreground/80 font-medium">
              <User className="h-3.5 w-3.5 text-muted-foreground" />
              <span>{gift.relativeName || recipientName}</span>
            </div>
            <span className={`text-[0.7rem] px-2.5 py-0.5 rounded-full font-medium ${statusBadgeClass}`}>
              {statusLabel}
            </span>
          </div>

          {/* Gift Title */}
          <h3 className="text-lg font-semibold text-foreground mt-2 line-clamp-2">
            {gift.giftNameSnapshot}
          </h3>

          {/* Event / Occasion */}
          {gift.targetOccasion && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-2">
              <Calendar className="h-3.5 w-3.5 text-[#c2410c]" />
              <span>{gift.targetOccasion}</span>
            </div>
          )}

          {/* Direct link if any */}
          {productLink && (
            <a
              href={productLink}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-1 text-xs text-[#c2410c] hover:underline"
            >
              <ExternalLink className="h-3 w-3" />
              <span>Xem liên kết sản phẩm</span>
            </a>
          )}

          {/* Footer actions: "Xem chi tiết" thay thế dropdown trạng thái */}
          <div className="mt-auto pt-4 flex items-center justify-between border-t border-border/50 text-xs">
            <button
              type="button"
              onClick={handleOpenDetail}
              className="rounded-full border border-terracotta/40 bg-soft-orange/30 hover:bg-soft-orange/60 px-3 py-1.5 text-xs font-semibold text-terracotta transition-colors flex items-center gap-1.5"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Xem chi tiết</span>
            </button>

            <div className="flex items-center gap-2">
              {gift.isCustom && onEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(gift)}
                  disabled={updating}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-muted-foreground hover:text-[#c2410c] transition-colors"
                  aria-label="Sửa ý tưởng quà"
                >
                  <Pencil className="h-4 w-4" />
                  <span>Sửa</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onRemove(gift)}
                disabled={updating}
                className="rounded-lg p-1 text-muted-foreground hover:text-rose-600 transition-colors"
                title="Xóa ý tưởng quà"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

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
                <div className="w-full max-h-64 rounded-2xl overflow-hidden bg-[#f7f0ea] flex items-center justify-center border border-border/50">
                  <img
                    src={gift.imageUrl}
                    alt={gift.giftNameSnapshot}
                    className="w-full h-full object-cover max-h-64"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                  />
                </div>
              ) : (
                <div className="w-full h-32 rounded-2xl bg-[#f7f0ea] flex items-center justify-center text-[#83766b]/80 border border-border/50">
                  <Gift className="h-12 w-12 stroke-[1.5]" />
                </div>
              )}

              {/* Title */}
              <div>
                <h2 id="gift-detail-title" className="text-xl font-bold text-espresso leading-snug">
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
                    <Calendar className="h-3.5 w-3.5 text-[#c2410c]" />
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
                {gift.isCustom && onEdit && (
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
