"use client";

import { useTour } from "../onboarding-tour/index.ts";

import { useState } from "react";
import { Gift, Calendar, User, Eye, Pencil, Trash2, GripVertical } from "lucide-react";
import type { UserGift, GiftStatus } from "../../features/gifts/types.ts";
import { parseGiftMeta } from "./gift-card.tsx";

interface KanbanBoardProps {
  items: UserGift[];
  getRecipientName: (id: string) => string;
  onStatusChange: (gift: UserGift, nextStatus: GiftStatus) => void;
  onConfirmGifted: (gift: UserGift) => void;
  onSnooze?: (gift: UserGift) => void;
  onRemove?: (gift: UserGift) => void;
  onEdit?: (gift: UserGift) => void;
  onViewDetails?: (gift: UserGift) => void;
  updatingId?: string;
}

export function KanbanBoard({
  items,
  getRecipientName,
  onStatusChange,
  onConfirmGifted,
  onSnooze,
  onRemove,
  onEdit,
  onViewDetails,
  updatingId,
}: KanbanBoardProps) {
  const [draggedGiftId, setDraggedGiftId] = useState<string | null>(null);
  const { active: isTourActive } = useTour();
  const [dropTargetCol, setDropTargetCol] = useState<string | null>(null);

  const ideas = items.filter((i) => i.status === "IDEA");
  const preparing = items.filter((i) => i.status === "READY");
  const given = items.filter((i) => i.status === "GIVEN");

  const columns: Array<{
    id: GiftStatus;
    title: string;
    icon: string;
    badgeClass: string;
    count: number;
    items: UserGift[];
  }> = [
    {
      id: "IDEA",
      title: "Ý tưởng",
      icon: "💡",
      badgeClass: "bg-sky-100 text-sky-800 border-sky-200",
      count: ideas.length,
      items: ideas,
    },
    {
      id: "READY",
      title: "Đang chuẩn bị",
      icon: "📦",
      badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
      count: preparing.length,
      items: preparing,
    },
    {
      id: "GIVEN",
      title: "Đã tặng",
      icon: "🎁",
      badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
      count: given.length,
      items: given,
    },
  ];

  return (
    <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-5 items-start">
      {columns.map((col) => (
        <div
          key={col.id}
          className={`flex flex-col rounded-3xl p-3.5 transition-all duration-200 min-h-[480px] ${
            dropTargetCol === col.id
              ? "bg-orange-50/70 ring-2 ring-primary/40 shadow-card"
              : "bg-stone-50/60 border border-stone-200/60"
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
              onStatusChange(gift, col.id);
            }
            setDraggedGiftId(null);
          }}
        >
          {/* Header Cột */}
          <div className="flex items-center justify-between pb-3 px-1 border-b border-stone-200/60">
            <div className="flex items-center gap-2">
              <span className="text-base">{col.icon}</span>
              <span className="font-bold text-stone-800 text-sm tracking-tight">
                {col.title}
              </span>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold border ${col.badgeClass}`}
            >
              {col.count}
            </span>
          </div>

          {/* Danh sách thẻ */}
          <div className="space-y-4 pt-3 flex-1">
            {col.items.length === 0 ? (
              isTourActive && col.id === "IDEA" ? (
                <article className="group flex flex-col rounded-2xl border-2 border-dashed border-primary/50 bg-orange-50/50 p-4 shadow-xs select-none">
                  <div className="flex items-center justify-between pb-2 border-b border-orange-200/60">
                    <span className="text-[11px] font-bold text-terracotta bg-orange-100 px-2 py-0.5 rounded-full">
                      ✨ Thẻ minh họa mẫu
                    </span>
                    <span className="text-[10px] text-stone-500">Không lưu vào DB</span>
                  </div>
                  <h4 className="mt-2 font-semibold text-sm text-stone-900">
                    Khăn lụa tơ tằm Vạn Phúc
                  </h4>
                  <p className="text-xs text-stone-500 mt-1">
                    Người nhận: Mẹ Mai · Sinh nhật
                  </p>
                  <div className="mt-3 flex items-center justify-between text-xs text-stone-500 pt-2 border-t border-orange-200/40">
                    <span className="inline-flex items-center gap-1 text-primary text-[11px] font-medium">
                      <GripVertical className="size-3.5" /> Kéo sang "Đang chuẩn bị" hoặc "Đã tặng"
                    </span>
                  </div>
                </article>
              ) : (
                <div className="rounded-2xl border-2 border-dashed border-stone-200/80 p-8 text-center text-xs text-stone-400 bg-white/40 flex flex-col items-center justify-center gap-2">
                  <GripVertical className="size-4 text-stone-300" />
                  <span>Kéo thả món quà vào đây</span>
                </div>
              )
            ) : (
              col.items.map((gift) => {
                const meta = parseGiftMeta(gift.notes);
                const isDraggable = !updatingId && !gift.archivedAt;
                const isBeingDragged = draggedGiftId === gift.giftId;

                return (
                  <article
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
                    className={`group flex flex-col rounded-2xl border border-stone-200/80 bg-white overflow-hidden shadow-xs hover:shadow-card transition-all ${
                      isDraggable ? "cursor-grab active:cursor-grabbing" : ""
                    } ${isBeingDragged ? "opacity-40 scale-[0.98]" : ""}`}
                  >
                    {/* Header Image */}
                    {gift.imageUrl ? (
                      <div className="aspect-video w-full overflow-hidden bg-stone-100 relative">
                        <img
                          src={gift.imageUrl}
                          alt={gift.giftNameSnapshot}
                          loading="lazy"
                          className="size-full object-cover group-hover:scale-105 transition-transform duration-300"
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                            e.currentTarget.parentElement?.classList.add("hidden");
                          }}
                        />
                      </div>
                    ) : (
                      <div className="aspect-video w-full bg-[#fbf6f0] flex items-center justify-center text-stone-400">
                        <Gift className="size-9 text-stone-400/80 stroke-1" />
                      </div>
                    )}

                    {/* Card Body */}
                    <div className="p-4 flex flex-col flex-1">
                      {/* Tên món quà */}
                      <h4
                        onClick={() => onViewDetails?.(gift)}
                        className="font-bold text-base text-stone-800 hover:text-primary transition-colors cursor-pointer line-clamp-2 leading-snug"
                        title="Bấm xem chi tiết sản phẩm"
                      >
                        {gift.giftNameSnapshot}
                      </h4>

                      {/* Meta: Người nhận & Dịp */}
                      <div className="mt-1.5 flex items-center gap-1.5 text-xs text-stone-500 line-clamp-1">
                        <span className="inline-flex items-center gap-1 shrink-0">
                          <User className="size-3 text-stone-400" />
                          <span>{gift.relativeName || getRecipientName(gift.relativeId)}</span>
                        </span>
                        {gift.targetOccasion && (
                          <>
                            <span className="text-stone-300">•</span>
                            <span className="inline-flex items-center gap-1 line-clamp-1">
                              <Calendar className="size-3 text-stone-400" />
                              <span>{gift.targetOccasion}</span>
                            </span>
                          </>
                        )}
                      </div>

                      {/* Giá tiền & Thương hiệu / Sàn */}
                      <div className="mt-3 flex items-center justify-between text-xs">
                        <span className="font-bold text-stone-900 text-sm">
                          {meta.price && meta.price !== "Chưa đặt ngân sách"
                            ? meta.price
                            : "Chưa đặt giá"}
                        </span>
                        <span className="text-stone-500 font-medium">
                          {meta.source || "Tiệm quà"}
                        </span>
                      </div>

                      {/* Card Action Footer */}
                      <div className="mt-3 pt-3 border-t border-stone-100 flex items-center justify-between gap-2">
                        {/* Status Select Dropdown */}
                        <select
                          value={gift.status}
                          disabled={updatingId === gift.giftId}
                          onChange={(e) =>
                            onStatusChange(gift, e.target.value as GiftStatus)
                          }
                          aria-label="Đổi trạng thái quà"
                          className="rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:border-stone-300 focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer disabled:opacity-50"
                        >
                          <option value="IDEA">Ý tưởng</option>
                          <option value="READY">Đang chuẩn bị</option>
                          <option value="GIVEN">Đã tặng</option>
                        </select>

                        {/* Action buttons */}
                        <div className="flex items-center gap-0.5">
                          {onViewDetails && (
                            <button
                              type="button"
                              onClick={() => onViewDetails(gift)}
                              title="Xem chi tiết sản phẩm"
                              className="p-1.5 text-stone-400 hover:text-primary hover:bg-stone-50 rounded-lg transition-colors cursor-pointer"
                            >
                              <Eye className="size-3.5" />
                            </button>
                          )}
                          {onEdit && (
                            <button
                              type="button"
                              onClick={() => onEdit(gift)}
                              title="Chỉnh sửa quà"
                              className="p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-50 rounded-lg transition-colors cursor-pointer"
                            >
                              <Pencil className="size-3.5" />
                            </button>
                          )}
                          {onRemove && (
                            <button
                              type="button"
                              onClick={() => onRemove(gift)}
                              title="Xóa quà"
                              className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
