"use client";

import React from "react";
import { CheckCheck, Trash2, Loader2 } from "lucide-react";

interface BulkActionBarProps {
  selectedCount: number;
  totalCount: number;
  loading: boolean;
  onApproveAll: () => void;
  onDeleteSelected: () => void;
  onClearSelection: () => void;
}

export function BulkActionBar({
  selectedCount,
  totalCount,
  loading,
  onApproveAll,
  onDeleteSelected,
  onClearSelection,
}: BulkActionBarProps) {
  if (selectedCount === 0) return null;

  return (
    <div className="fixed bottom-6 inset-x-0 z-40 flex justify-center px-4 animate-in fade-in slide-in-from-bottom-4 duration-200 pointer-events-none">
      <div className="bg-stone-900/95 backdrop-blur-md text-white rounded-2xl px-5 py-3 border border-stone-800 shadow-2xl flex flex-wrap items-center justify-between gap-4 max-w-2xl w-full pointer-events-auto">
        <div className="flex items-center gap-3">
          <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs font-medium">
            Đã chọn <strong className="font-bold text-white text-sm">{selectedCount}</strong> / {totalCount} món quà nháp
          </span>
          <button
            type="button"
            onClick={onClearSelection}
            className="text-stone-400 hover:text-stone-200 text-xs underline ml-1 cursor-pointer"
          >
            Bỏ chọn
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onDeleteSelected}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl text-xs font-medium bg-stone-800 hover:bg-rose-950 hover:text-rose-300 text-stone-300 border border-stone-700 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Trash2 size={13} />
            <span>Xóa bỏ ({selectedCount})</span>
          </button>

          <button
            type="button"
            onClick={onApproveAll}
            disabled={loading}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-[#6C896F] hover:bg-[#5B755E] text-white shadow-md transition-all flex items-center gap-1.5 active:scale-95 disabled:opacity-60 cursor-pointer"
          >
            {loading ? <Loader2 size={14} className="animate-spin" /> : <CheckCheck size={15} />}
            <span>Duyệt & Xuất bản ({selectedCount})</span>
          </button>
        </div>
      </div>
    </div>
  );
}
