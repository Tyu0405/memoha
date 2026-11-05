"use client";

import { Gift, ExternalLink, Calendar, User, Trash2, Pencil } from "lucide-react";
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
  onStatusChange: (gift: UserGift, status: GiftStatus) => void;
  onRemove: (gift: UserGift) => void;
  onEdit?: (gift: UserGift) => void;
  updating?: boolean;
}

export function GiftCard({
  gift,
  recipientName,
  onStatusChange,
  onRemove,
  onEdit,
  updating,
}: GiftCardProps) {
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

  return (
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
        {gift.directProductUrl && (
          <a
            href={gift.directProductUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex items-center gap-1 text-xs text-[#c2410c] hover:underline"
          >
            <ExternalLink className="h-3 w-3" />
            <span>Xem liên kết sản phẩm</span>
          </a>
        )}

        {/* Footer actions */}
        <div className="mt-auto pt-4 flex items-center justify-between border-t border-border/50 text-xs">
          <select
            value={gift.status === "READY" ? "READY" : gift.status === "GIVEN" ? "GIVEN" : "IDEA"}
            disabled={updating || !!gift.archivedAt}
            onChange={(e) => onStatusChange(gift, e.target.value as GiftStatus)}
            className="rounded-lg border border-border/70 bg-background px-2.5 py-1 text-xs text-foreground focus:outline-none"
          >
            <option value="IDEA">Ý tưởng</option>
            <option value="READY">Đang chuẩn bị</option>
            <option value="GIVEN">Đã trao</option>
          </select>

          <div className="flex items-center gap-2">
            {gift.isCustom && onEdit && <button type="button" onClick={() => onEdit(gift)} disabled={updating} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-muted-foreground hover:text-[#c2410c]" aria-label="Sửa ý tưởng quà"><Pencil className="h-4 w-4" /><span>Sửa</span></button>}
            <button type="button" onClick={() => onRemove(gift)} disabled={updating} className="rounded-lg p-1 text-muted-foreground hover:text-rose-600 transition-colors" title="Xóa ý tưởng quà"><Trash2 className="h-4 w-4" /></button>
          </div>
        </div>
      </div>
    </div>
  );
}


