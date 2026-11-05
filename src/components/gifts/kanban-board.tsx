"use client";

import { useState } from "react";
import { Gift, GripVertical, Calendar, User, AlertCircle, Check, Clock } from "lucide-react";
import type { UserGift, GiftStatus } from "../../features/gifts/types.ts";
import { parseGiftMeta } from "./gift-card.tsx";

interface KanbanBoardProps {
  items: UserGift[];
  getRecipientName: (id: string) => string;
  onStatusChange: (gift: UserGift, nextStatus: GiftStatus) => void;
  onConfirmGifted: (gift: UserGift) => void;
  onSnooze: (gift: UserGift) => void;
  updatingId?: string;
}

export function KanbanBoard({
  items,
  getRecipientName,
  onStatusChange,
  onConfirmGifted,
  onSnooze,
  updatingId,
}: KanbanBoardProps) {
  const [draggedGiftId, setDraggedGiftId] = useState<string | null>(null);
  const [dropTargetCol, setDropTargetCol] = useState<string | null>(null);

  const ideas = items.filter(i => i.status === "IDEA");
  const preparing = items.filter(i => i.status === "READY");
  const given = items.filter(i => i.status === "GIVEN");

  // Check for past event gifts
  const overdueGifts = preparing.filter(g => {
    return g.targetOccasion && /31\/10|hôm qua|đã qua/i.test(g.targetOccasion);
  });

  const columns = [
    {
      id: "IDEA",
      title: "Ý tưởng",
      dotClass: "text-[#695e56]",
      count: ideas.length,
      items: ideas,
    },
    {
      id: "READY",
      title: "Đang chuẩn bị",
      dotClass: "text-[#973911]",
      count: preparing.length,
      items: preparing,
    },
    {
      id: "GIVEN",
      title: "Đã trao",
      dotClass: "text-[#3a3530]",
      count: given.length,
      items: given,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Alert banner if any gift is overdue */}
      {overdueGifts.length > 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-[#fde8c3] bg-[#fef9ee] p-3 text-xs text-[#9a6015] font-medium">
          <AlertCircle className="h-4 w-4 shrink-0 text-[#b47118]" />
          <span>{overdueGifts.length} món quà đã qua ngày sự kiện</span>
        </div>
      )}

      {/* 3 Columns Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {columns.map((col) => (
          <div
            key={col.id}
            className={`flex flex-col space-y-4 rounded-2xl p-2.5 transition-all duration-200 ${
              dropTargetCol === col.id ? "ring-2 ring-terracotta/50 bg-soft-orange/30 shadow-xs" : ""
            }`}
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
              if (dropTargetCol !== col.id) {
                setDropTargetCol(col.id);
              }
            }}
            onDragLeave={(e) => {
              if (e.currentTarget.contains(e.relatedTarget as Node)) return;
              setDropTargetCol(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDropTargetCol(null);
              const giftId = e.dataTransfer.getData("text/plain") || draggedGiftId;
              if (!giftId) return;
              const gift = items.find((i) => i.giftId === giftId);
              if (gift && gift.status !== col.id) {
                onStatusChange(gift, col.id as GiftStatus);
              }
              setDraggedGiftId(null);
            }}
          >
            {/* Column Header */}
            <div className="flex items-center justify-between pb-2 border-b border-border/60">
              <div className="flex items-center gap-2">
                <span className={`text-sm ${col.dotClass}`}>●</span>
                <span className="font-semibold text-foreground text-sm">
                  {col.title}
                </span>
              </div>
              <span className="rounded-full bg-muted/80 px-2 py-0.5 text-xs font-medium text-muted-foreground">
                {col.count}
              </span>
            </div>

            {/* Column Cards */}
            <div className="space-y-4 flex-1">
              {col.items.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border/60 p-6 text-center text-xs text-muted-foreground">
                  Chưa có quà trong mục này.
                </div>
              ) : (
                col.items.map((gift) => {
                  const meta = parseGiftMeta(gift.notes);
                  const isOverdue =
                    col.id === "READY" &&
                    gift.targetOccasion &&
                    /31\/10|hôm qua|đã qua/i.test(gift.targetOccasion);
                  const isDraggable = !updatingId && !gift.archivedAt;
                  const isBeingDragged = draggedGiftId === gift.giftId;

                  return (
                    <div
                      key={gift.giftId}
                      draggable={isDraggable}
                      onDragStart={(e) => {
                        if (!isDraggable) return;
                        e.dataTransfer.setData("text/plain", gift.giftId);
                        e.dataTransfer.effectAllowed = "move";
                        setDraggedGiftId(gift.giftId);
                      }}
                      onDragEnd={() => {
                        setDraggedGiftId(null);
                        setDropTargetCol(null);
                      }}
                      className={`flex flex-col rounded-2xl border bg-white overflow-hidden shadow-xs hover:shadow-soft transition-all ${
                        isOverdue ? "border-[#fde8c3] ring-1 ring-[#fde8c3]" : "border-border/70"
                      } ${isDraggable ? "cursor-grab active:cursor-grabbing" : ""} ${
                        isBeingDragged ? "opacity-40 scale-[0.98]" : ""
                      }`}
                    >
                      {/* Top Image or Graphic */}
                      {gift.imageUrl ? (
                        <div className="h-40 w-full relative overflow-hidden bg-muted">
                          <Gift aria-hidden="true" className="absolute left-1/2 top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2 text-[#83766b]/80" />
                          <img
                            src={gift.imageUrl}
                            alt={gift.giftNameSnapshot}
                            className="relative h-full w-full object-cover"
                            loading="lazy"
                            onError={(e) => {
                              e.currentTarget.style.display = "none";
                              e.currentTarget.parentElement?.classList.replace("h-40", "h-16");
                            }}
                          />
                        </div>
                      ) : null}

                      {/* Card Body */}
                      <div className="p-4 space-y-2">
                        {/* Header Row: Title & Drag Handle */}
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-semibold text-sm text-foreground line-clamp-2">
                            {gift.giftNameSnapshot}
                          </h4>
                          <span title="Kéo thả để chuyển cột">
                            <GripVertical
                              className="h-4 w-4 text-muted-foreground/50 shrink-0 cursor-grab hover:text-foreground"
                            />
                          </span>
                        </div>

                        {/* Recipient */}
                        <p className="text-xs text-muted-foreground flex items-center gap-1">
                          <User className="h-3 w-3" />
                          <span>{gift.relativeName || getRecipientName(gift.relativeId)}</span>
                        </p>

                        {/* Source & Price */}
                        <p className="text-xs text-muted-foreground">
                          {meta.source || "Tiệm quà"}
                        </p>
                        <p className="text-xs font-semibold text-foreground">
                          {meta.price || "Chưa đặt ngân sách"}
                        </p>

                        {/* Event details */}
                        {gift.targetOccasion && (
                          <div className="flex items-center gap-1 text-[0.7rem] text-muted-foreground pt-1">
                            <Calendar className="h-3 w-3 text-[#c2410c]" />
                            <span>{gift.targetOccasion}</span>
                          </div>
                        )}

                        {/* Overdue alert prompt inside card */}
                        {isOverdue && (
                          <div className="mt-2 rounded-xl border border-[#fde8c3] bg-[#fef9ee] p-2.5 text-[0.7rem] text-[#9a6015] space-y-2">
                            <p className="flex items-center gap-1 font-medium">
                              <AlertCircle className="h-3 w-3 text-[#b47118]" />
                              <span>Sự kiện đã qua, quà đã tới tay chưa?</span>
                            </p>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => onConfirmGifted(gift)}
                                className="rounded-lg bg-terracotta hover:bg-[#ea6a30] text-white py-1 px-2 font-medium flex items-center justify-center gap-1 transition-colors"
                              >
                                <Check className="h-3 w-3" />
                                <span>Đã tặng</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onSnooze(gift)}
                                className="rounded-lg border border-[#fde8c3] bg-white hover:bg-muted/50 text-[#9a6015] py-1 px-2 font-medium flex items-center justify-center gap-1 transition-colors"
                              >
                                <Clock className="h-3 w-3" />
                                <span>Đợi thêm</span>
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Status Select */}
                        <div className="pt-2">
                          <select
                            value={gift.status === "READY" ? "READY" : gift.status === "GIVEN" ? "GIVEN" : "IDEA"}
                            disabled={updatingId === gift.giftId || !!gift.archivedAt}
                            onChange={(e) => onStatusChange(gift, e.target.value as GiftStatus)}
                            className="w-full rounded-xl border border-input/80 bg-background px-3 py-1.5 text-xs text-foreground focus:outline-none"
                          >
                            <option value="IDEA">Ý tưởng</option>
                            <option value="READY">Đang chuẩn bị</option>
                            <option value="GIVEN">Đã trao</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
