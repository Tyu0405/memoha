"use client";

import React, { useState } from "react";
import { Sparkles, Link2, Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import type { CatalogGroup } from "../../features/catalog/types.ts";

export interface MagicFillResult {
  title: string;
  platform: string;
  provider: string;
  affiliateUrl: string;
  originalUrl: string;
  imageUrl: string;
  description: string;
  groups: CatalogGroup[];
  tags: { type: "LIKE" | "TABOO"; text: string }[];
}

interface MagicFillCardProps {
  onFilled: (data: MagicFillResult) => void;
  onNotify?: (msg: string, tone?: "success" | "error") => void;
}

export function MagicFillCard({ onFilled, onNotify }: MagicFillCardProps) {
  const [urlInput, setUrlInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [stepText, setStepText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleMagicFill() {
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setError("Vui lòng dán đường link sản phẩm hoặc nhập tên món quà.");
      return;
    }
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      setStepText("1. Đang bóc tách thông tin sản phẩm...");
      
      const res = await fetch("/api/admin/catalog-ai/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urls: [trimmed] }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.message || "Không thể tự động bóc tách link này.");
      }

      const item = data.items?.[0];
      if (!item || item.status === "failed") {
        throw new Error(item?.error?.message || "Không nhận diện được thông tin sản phẩm từ liên kết này.");
      }

      setStepText("4. Hoàn tất điền thông tin!");
      const val = item.value;
      const result: MagicFillResult = {
        title: val.title || "",
        platform: val.platform || "SHOPEE",
        provider: val.provider || "",
        affiliateUrl: val.affiliateUrl || trimmed,
        originalUrl: val.originalUrl || trimmed,
        imageUrl: val.imageUrl || "",
        description: val.description || "",
        groups: (val.groups as CatalogGroup[]) || [],
        tags: val.tags || [],
      };

      onFilled(result);
      setUrlInput("");
      setSuccess("✨ Đã tự động điền đầy đủ 8 trường thông tin và tạo link tiếp thị!");
      if (onNotify) onNotify("Đã tự động điền thông tin quà tặng thành công!", "success");
    } catch (err: any) {
      setError(err.message || "Đã xảy ra lỗi trong quá trình tự động điền.");
      if (onNotify) onNotify(err.message || "Lỗi tự động điền", "error");
    } finally {
      setLoading(false);
      setStepText("");
    }
  }

  return (
    <div className="bg-gradient-to-br from-stone-50 via-emerald-50/20 to-amber-50/20 border border-emerald-200/80 rounded-2xl p-4.5 mb-6 shadow-xs">
      <div className="flex items-center gap-2 mb-1.5">
        <span className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800">
          <Sparkles size={16} className="text-[#6C896F]" />
        </span>
        <h4 className="text-sm font-bold text-stone-900 tracking-tight">
          Điền Tự Động Bằng AI & Tạo Link Tiếp Thị (1-Click Magic Fill)
        </h4>
      </div>
      <p className="text-xs text-stone-600 mb-3 leading-relaxed">
        Dán link từ Shopee, Lazada, Tiki, TikTok Shop hoặc gõ tên quà. AI sẽ tự động điền đủ 8 trường thông tin trong 1 chạm.
      </p>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-stone-400">
            <Link2 size={16} />
          </div>
          <input
            type="url"
            value={urlInput}
            onChange={(e) => {
              setUrlInput(e.target.value);
              if (error) setError(null);
            }}
            disabled={loading}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void handleMagicFill();
              }
            }}
            placeholder="Dán link sản phẩm (hỗ trợ cả link rút gọn: s.shopee.vn, vt.tiktok.com...)"
            className="w-full h-[42px] pl-9 pr-3 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#6C896F]/30 focus:border-[#6C896F] text-stone-800 shadow-xs transition-all"
          />
        </div>
        <button
          type="button"
          onClick={handleMagicFill}
          disabled={loading}
          className="h-[42px] px-5 bg-[#6C896F] hover:bg-[#5B755E] text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-2 shadow-xs transition-all active:scale-[0.98] disabled:opacity-70 shrink-0"
        >
          {loading ? (
            <>
              <Loader2 size={15} className="animate-spin" />
              <span>{stepText || "Đang xử lý..."}</span>
            </>
          ) : (
            <>
              <Sparkles size={15} />
              <span>Tự động điền</span>
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="mt-2.5 flex items-center gap-1.5 text-xs text-rose-700 bg-rose-50 border border-rose-200/80 rounded-lg p-2.5">
          <AlertCircle size={14} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && !error && (
        <div className="mt-2.5 flex items-center gap-1.5 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200/80 rounded-lg p-2.5">
          <CheckCircle2 size={14} className="shrink-0 text-emerald-600" />
          <span>{success}</span>
        </div>
      )}
    </div>
  );
}
