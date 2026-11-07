"use client";

import React, { useState } from "react";
import {
  Check,
  CheckCheck,
  Trash2,
  Pencil,
  ExternalLink,
  Gift,
  Sparkles,
  Flame,
  Link2,
  Loader2,
  AlertCircle,
  ShieldCheck,
} from "lucide-react";
import { CATALOG_GROUPS, type CatalogGroup } from "../../features/catalog/types.ts";
import { BulkActionBar } from "./bulk-action-bar.tsx";

export interface DraftItem {
  draftId: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  platform: string;
  provider: string | null;
  affiliateUrl: string;
  originalUrl: string | null;
  tags: Array<{ type: "LIKE" | "TABOO"; text: string }>;
  groups: CatalogGroup[];
  occasionTag: string | null;
  seasonTag: string | null;
  sourceType: "MAGIC_URL" | "BULK_URL" | "AI_TREND";
  status: "DRAFT" | "APPROVED" | "REJECTED";
  approvedCatalogItemId: string | null;
  createdAt: string;
  updatedAt: string;
  merchantTier?: number;
  ratingScore?: number;
  salesCount?: number;
  priceVnd?: number;
  priceRange?: string;
  qualityScore?: number;
  qualityReasons?: string[];
  rawTitle?: string;
  titleReviewRequired?: boolean;
}

interface StagingQueueTabProps {
  drafts: DraftItem[];
  loading: boolean;
  onApproveOne: (draft: DraftItem) => Promise<void>;
  onDeleteOne: (draft: DraftItem) => Promise<void>;
  onEditDraft: (draft: DraftItem) => void;
  onApproveSelected: (draftIds: string[]) => Promise<void>;
  onDeleteSelected: (draftIds: string[]) => Promise<void>;
  onRefresh: () => void;
}

export function StagingQueueTab({
  drafts,
  loading,
  onApproveOne,
  onDeleteOne,
  onEditDraft,
  onApproveSelected,
  onDeleteSelected,
  onRefresh,
}: StagingQueueTabProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkLoading, setBulkLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filteredDrafts = drafts.filter((d) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      d.title.toLowerCase().includes(q) ||
      (d.provider && d.provider.toLowerCase().includes(q)) ||
      d.platform.toLowerCase().includes(q) ||
      (d.occasionTag && d.occasionTag.toLowerCase().includes(q)) ||
      (d.seasonTag && d.seasonTag.toLowerCase().includes(q))
    );
  });

  const allSelected =
    filteredDrafts.length > 0 && filteredDrafts.every((d) => selectedIds.has(d.draftId));

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredDrafts.map((d) => d.draftId)));
    }
  }

  function toggleSelectOne(id: string) {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  }

  async function handleApproveSingle(draft: DraftItem) {
    setApprovingId(draft.draftId);
    try {
      await onApproveOne(draft);
      const next = new Set(selectedIds);
      next.delete(draft.draftId);
      setSelectedIds(next);
    } finally {
      setApprovingId(null);
    }
  }

  async function handleDeleteSingle(draft: DraftItem) {
    if (!window.confirm(`Xóa bản nháp “${draft.title}”?`)) return;
    setDeletingId(draft.draftId);
    try {
      await onDeleteOne(draft);
      const next = new Set(selectedIds);
      next.delete(draft.draftId);
      setSelectedIds(next);
    } finally {
      setDeletingId(null);
    }
  }

  async function handleBulkApprove() {
    if (selectedIds.size === 0) return;
    if (
      !window.confirm(
        `Bạn có chắc chắn muốn duyệt và xuất bản ${selectedIds.size} món quà này vào Danh mục chính thức?`
      )
    )
      return;
    setBulkLoading(true);
    try {
      await onApproveSelected(Array.from(selectedIds));
      setSelectedIds(new Set());
    } finally {
      setBulkLoading(false);
    }
  }

  async function handleBulkDelete() {
    if (selectedIds.size === 0) return;
    if (!window.confirm(`Xóa bỏ ${selectedIds.size} món quà nháp đã chọn?`)) return;
    setBulkLoading(true);
    try {
      await onDeleteSelected(Array.from(selectedIds));
      setSelectedIds(new Set());
    } finally {
      setBulkLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-3 text-stone-500 text-sm">
        <Loader2 size={28} className="animate-spin text-[#6C896F]" />
        <span>Đang tải hàng đợi duyệt nháp...</span>
      </div>
    );
  }

  if (drafts.length === 0) {
    return (
      <div className="py-16 px-4 bg-white rounded-3xl border border-stone-200/80 text-center flex flex-col items-center justify-center">
        <div className="size-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mb-3">
          <Sparkles size={28} />
        </div>
        <h3 className="text-base font-bold text-stone-900 mb-1">
          Hàng đợi duyệt nháp đang trống
        </h3>
        <p className="text-xs text-stone-600 max-w-md mb-4 leading-relaxed">
          Tất cả các bản nháp đã được duyệt hoặc chưa có đợt quét nào. Bấm{" "}
          <strong>Quét Quà Trending AI & Nhập Hàng Loạt</strong> để tạo các ý tưởng quà tặng mới cho
          mùa lễ.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-20">
      {/* Controls Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-white rounded-2xl border border-stone-200/80">
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-stone-800">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={toggleSelectAll}
              className="size-4 rounded-md border-stone-300 text-[#6C896F] focus:ring-[#6C896F]"
            />
            <span>Chọn tất cả ({filteredDrafts.length})</span>
          </label>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="search"
            placeholder="Tìm theo tên quà, dịp, shop..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-8 px-3 text-xs bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#6C896F]/30"
          />
        </div>
      </div>

      {/* Draft Cards List */}
      <div className="grid grid-cols-1 gap-3.5">
        {filteredDrafts.map((draft) => {
          const isSelected = selectedIds.has(draft.draftId);
          const isApproving = approvingId === draft.draftId;
          const isDeleting = deletingId === draft.draftId;

          const isOfficial =
            draft.merchantTier === 1 ||
            draft.provider?.toLowerCase().includes("mall") ||
            draft.provider?.toLowerCase().includes("official") ||
            draft.platform?.toLowerCase().includes("mall");

          return (
            <div
              key={draft.draftId}
              className={`p-4 rounded-2xl bg-white border transition-all flex flex-col sm:flex-row items-start gap-4 ${
                isSelected
                  ? "border-emerald-500 ring-2 ring-emerald-500/10 shadow-xs"
                  : "border-stone-200/90 hover:border-stone-300 shadow-2xs"
              }`}
            >
              {/* Checkbox */}
              <div className="pt-1 shrink-0">
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => toggleSelectOne(draft.draftId)}
                  className="size-4 rounded-md border-stone-300 text-[#6C896F] focus:ring-[#6C896F] cursor-pointer"
                />
              </div>

              {/* Thumbnail */}
              <div className="relative size-24 sm:size-28 rounded-xl overflow-hidden bg-stone-100 border border-stone-200 shrink-0 flex items-center justify-center">
                {draft.imageUrl ? (
                  <img
                    src={draft.imageUrl}
                    alt={draft.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="size-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                ) : (
                  <Gift size={28} className="text-stone-400" />
                )}
                {/* S3 indicator */}
                {draft.imageUrl &&
                  (draft.imageUrl.includes("s3.") ||
                    draft.imageUrl.includes("/api/uploads/catalog/")) && (
                    <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded-md bg-stone-900/80 backdrop-blur-xs text-[9px] font-semibold text-emerald-300">
                      S3 ✓
                    </span>
                  )}
              </div>

              {/* Main Info */}
              <div className="flex-1 min-w-0 space-y-2 text-xs">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 mb-1">
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wider uppercase bg-stone-100 text-stone-700 border border-stone-200">
                      {draft.platform}
                    </span>

                    {/* Official Mall Badge */}
                    {isOfficial && (
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold text-white inline-flex items-center gap-0.5 ${
                          draft.platform.toUpperCase() === "SHOPEE"
                            ? "bg-[#EE4D2D]"
                            : draft.platform.toUpperCase() === "LAZADA"
                            ? "bg-[#0F1568]"
                            : "bg-emerald-700"
                        }`}
                      >
                        <ShieldCheck size={10} />
                        <span>{draft.platform.toUpperCase() === "LAZADA" ? "LazMall" : "Mall"}</span>
                      </span>
                    )}

                    {draft.provider && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-amber-50 text-amber-900 border border-amber-200/80">
                        Shop: {draft.provider}
                      </span>
                    )}

                    {/* Rating & Sales Social Proof */}
                    {typeof draft.ratingScore === "number" && draft.ratingScore > 0 && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50 text-amber-900 border border-amber-200/80 inline-flex items-center gap-0.5">
                        ⭐ {draft.ratingScore.toFixed(1)}
                      </span>
                    )}

                    {typeof draft.salesCount === "number" && draft.salesCount > 0 && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-stone-100 text-stone-700 border border-stone-200">
                        Đã bán{" "}
                        {draft.salesCount >= 1000
                          ? `${(draft.salesCount / 1000).toFixed(1)}k+`
                          : draft.salesCount}
                      </span>
                    )}

                    {typeof draft.priceVnd === "number" && draft.priceVnd > 0 && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold font-mono text-emerald-800 bg-emerald-50 border border-emerald-200">
                        {new Intl.NumberFormat("vi-VN", {
                          style: "currency",
                          currency: "VND",
                        }).format(draft.priceVnd)}
                      </span>
                    )}

                    {draft.titleReviewRequired && (
                      <span className="px-1.5 py-0.5 rounded-md text-[9px] font-medium bg-amber-100 text-amber-800 border border-amber-300">
                        Cần soát tên
                      </span>
                    )}

                    {draft.occasionTag && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-rose-50 text-rose-800 border border-rose-200">
                        🌸 {draft.occasionTag}
                      </span>
                    )}

                    {draft.seasonTag && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-blue-50 text-blue-800 border border-blue-200">
                        ☀️ {draft.seasonTag}
                      </span>
                    )}

                    {draft.sourceType && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] text-stone-500">
                        {draft.sourceType === "AI_TREND"
                          ? "🔥 Xu hướng AI"
                          : draft.sourceType === "MAGIC_URL"
                          ? "✨ 1-Click"
                          : "🔗 Nhập link"}
                      </span>
                    )}
                  </div>

                  <h4 className="text-sm font-bold text-stone-900 leading-snug line-clamp-2">
                    {draft.title}
                  </h4>
                </div>

                {draft.description && (
                  <p className="text-stone-600 line-clamp-2 leading-relaxed text-[11px] bg-stone-50/80 p-2 rounded-xl border border-stone-200/60">
                    {draft.description}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-stone-500">
                  {draft.affiliateUrl && (
                    <a
                      href={draft.affiliateUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#6C896F] hover:underline inline-flex items-center gap-1 font-medium"
                    >
                      <span>Link Tiếp thị (AccessTrade)</span>
                      <ExternalLink size={11} />
                    </a>
                  )}
                  {draft.originalUrl && draft.originalUrl !== draft.affiliateUrl && (
                    <a
                      href={draft.originalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-stone-500 hover:text-stone-800 hover:underline inline-flex items-center gap-1"
                    >
                      <span>Link gốc sản phẩm</span>
                      <ExternalLink size={11} />
                    </a>
                  )}
                </div>

                {/* Groups & Smart Tags */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {draft.groups.map((group) => (
                    <span
                      key={group}
                      className="px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 text-[10px] font-medium"
                    >
                      {group}
                    </span>
                  ))}
                  {draft.tags.map((tag, idx) => (
                    <span
                      key={idx}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-medium transition-all ${
                        tag.type === "TABOO"
                          ? "bg-rose-50 text-rose-800 border border-rose-200 shadow-2xs"
                          : "bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-2xs"
                      }`}
                    >
                      {tag.type === "TABOO" ? `!${tag.text}` : `#${tag.text}`}
                    </span>
                  ))}
                </div>
              </div>

              {/* Actions */}
              <div className="flex sm:flex-col items-center justify-end gap-1.5 shrink-0 self-stretch sm:self-center border-t sm:border-t-0 sm:border-l border-stone-200 pt-2 sm:pt-0 sm:pl-3">
                <button
                  type="button"
                  onClick={() => handleApproveSingle(draft)}
                  disabled={isApproving || isDeleting}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#6C896F] hover:bg-[#5B755E] text-white shadow-2xs transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  title="Duyệt và xuất bản ngay vào danh mục chính thức"
                >
                  {isApproving ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <CheckCheck size={14} />
                  )}
                  <span>Duyệt 1-chạm</span>
                </button>

                <button
                  type="button"
                  onClick={() => onEditDraft(draft)}
                  disabled={isApproving || isDeleting}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium bg-stone-100 hover:bg-stone-200 text-stone-700 transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  title="Chỉnh sửa chi tiết bản nháp"
                >
                  <Pencil size={13} />
                  <span>Sửa nhanh</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDeleteSingle(draft)}
                  disabled={isApproving || isDeleting}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  title="Xóa bỏ bản nháp này"
                >
                  {isDeleting ? (
                    <Loader2 size={13} className="animate-spin text-rose-600" />
                  ) : (
                    <Trash2 size={13} />
                  )}
                  <span>Xóa</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Floating Action Bar */}
      <BulkActionBar
        selectedCount={selectedIds.size}
        totalCount={filteredDrafts.length}
        loading={bulkLoading}
        onApproveAll={handleBulkApprove}
        onDeleteSelected={handleBulkDelete}
        onClearSelection={() => setSelectedIds(new Set())}
      />
    </div>
  );
}
