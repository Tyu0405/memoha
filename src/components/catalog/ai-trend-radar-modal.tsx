"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  Sparkles,
  Flame,
  Link2,
  Loader2,
  X,
  AlertCircle,
  Copy,
  ShieldCheck,
  Check,
} from "lucide-react";
import { CATALOG_GROUPS, type CatalogGroup } from "../../features/catalog/types.ts";

const OCCASIONS = [
  "Tất cả dịp",
  "Quốc tế Phụ nữ 8/3",
  "Phụ nữ Việt Nam 20/10",
  "Valentine 14/2",
  "Giáng sinh",
  "Tết Nguyên Đán",
  "Tết Trung thu",
  "Nhà giáo Việt Nam 20/11",
  "Sinh nhật",
  "Kỷ niệm ngày cưới / yêu nhau",
];

const SEASONS = ["Tất cả mùa", "Mùa Xuân", "Mùa Hạ", "Mùa Thu", "Mùa Đông"];

export type PriceRangeOption = "ALL" | "UNDER_300K" | "FROM_300K_TO_1M" | "OVER_1M";

const PRICE_RANGES: { id: PriceRangeOption; label: string; badge?: string; sub: string }[] = [
  { id: "ALL", label: "Tất cả mức giá", sub: "Mọi tầm ngân sách" },
  { id: "UNDER_300K", label: "< 300k", badge: "Tiết kiệm", sub: "Quà nhỏ ý nghĩa" },
  { id: "FROM_300K_TO_1M", label: "300k - 1tr", badge: "Phổ biến ⭐", sub: "Tầm trung được chuộng" },
  { id: "OVER_1M", label: "> 1tr", badge: "Cao cấp 👑", sub: "Sang trọng, giá trị lớn" },
];

const SAMPLE_URLS = [
  "https://shopee.vn/son-kem-li-black-rouge-air-fit-velvet-tint",
  "https://www.lazada.vn/products/hop-qua-nen-thom-hoa-kho-tinh-dau",
  "https://tiki.vn/may-rua-mat-song-am-chuyen-sau-foreo-luna",
];

interface AiTrendRadarModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  showToast: (msg: string, tone?: "success" | "error") => void;
}

export function AiTrendRadarModal({
  isOpen,
  onClose,
  onSuccess,
  showToast,
}: AiTrendRadarModalProps) {
  const [activeTab, setActiveTab] = useState<"trend" | "bulk">("trend");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Tab 1 state: Trend radar
  const [occasion, setOccasion] = useState(OCCASIONS[0]);
  const [season, setSeason] = useState(SEASONS[0]);
  const [selectedGroups, setSelectedGroups] = useState<CatalogGroup[]>([]);
  const [count, setCount] = useState<number>(10);

  // NHA-77 / NHA-80: Bộ lọc nâng cao (Mall & Price Range)
  const [onlyOfficial, setOnlyOfficial] = useState<boolean>(true);
  const [priceRange, setPriceRange] = useState<PriceRangeOption>("ALL");

  // Tab 2 state: Bulk URL import
  const [bulkText, setBulkText] = useState("");

  if (!isOpen) return null;

  const extractedUrls = bulkText
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => /^https?:\/\//i.test(line));

  async function handleScanTrends(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const payload: any = {
        count,
        occasion: occasion === "Tất cả dịp" ? undefined : occasion,
        season: season === "Tất cả mùa" ? undefined : season,
        group: selectedGroups.length === 1 ? selectedGroups[0] : undefined,
        groups: selectedGroups.length > 1 ? selectedGroups : undefined,
        onlyOfficial,
        priceRange: priceRange === "ALL" ? undefined : priceRange,
      };

      const res = await fetch("/api/admin/catalog-ai/trending", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error?.message || data.message || "Quét xu hướng quà tặng thất bại.");
      }

      const created = data.createdCount ?? data.items?.length ?? 0;
      if (created === 0) {
        throw new Error("Không tìm thấy sản phẩm nào phù hợp với bộ lọc hiện tại. Thử nới lỏng mức giá hoặc chọn thêm nhóm đối tượng.");
      }

      showToast(`Đã quét và tạo ${created} bản nháp quà tặng vào hàng đợi thành công!`, "success");
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "Không thể quét quà trending.");
      showToast(err.message || "Lỗi quét xu hướng", "error");
    } finally {
      setLoading(false);
    }
  }

  async function handleBulkImport(e: React.FormEvent) {
    e.preventDefault();
    if (extractedUrls.length === 0) {
      setError("Vui lòng dán ít nhất 1 đường link sản phẩm hợp lệ.");
      return;
    }
    if (extractedUrls.length > 20) {
      setError("Hệ thống chỉ hỗ trợ tối đa 20 link mỗi lần nhập.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/catalog-ai/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urls: extractedUrls, saveAsDrafts: true }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error?.message || data.message || "Trích xuất link hàng loạt thất bại.");
      }

      const items = data.items || [];
      const succeeded = items.filter((i: any) => i.status === "extracted").length;
      const failed = items.filter((i: any) => i.status === "failed").length;

      if (succeeded > 0) {
        showToast(`Đã trích xuất & đưa ${succeeded} món vào hàng đợi nháp!${failed > 0 ? ` (${failed} link lỗi)` : ""}`, "success");
        onSuccess();
        onClose();
      } else {
        throw new Error("Tất cả các link đều không nhận diện được sản phẩm.");
      }
    } catch (err: any) {
      setError(err.message || "Lỗi trích xuất hàng loạt.");
      showToast(err.message || "Lỗi trích xuất", "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 12 }}
        transition={{ duration: 0.2 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-stone-200 relative overflow-hidden max-h-[92vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-stone-200/80 shrink-0">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="p-1.5 rounded-lg bg-amber-100 text-amber-800">
                <Sparkles size={18} className="text-amber-600" />
              </span>
              <h2 className="text-lg font-bold uppercase tracking-wide text-stone-900">
                QUÉT QUÀ TRENDING AI & NHẬP HÀNG LOẠT
              </h2>
            </div>
            <p className="text-xs text-stone-600">
              Tự động hóa kho quà mẫu cho các dịp lễ lớn và theo mùa trong năm
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="size-8 rounded-full bg-stone-100 text-stone-500 hover:text-stone-800 hover:bg-stone-200 grid place-items-center transition-colors cursor-pointer"
            title="Đóng"
          >
            <X size={16} />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex p-1 bg-stone-100 rounded-2xl border border-stone-200/80 my-4 shrink-0">
          <button
            type="button"
            onClick={() => { setActiveTab("trend"); setError(null); }}
            className={`flex-1 py-2 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === "trend"
                ? "bg-white text-stone-900 shadow-xs"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            <Flame size={14} className={activeTab === "trend" ? "text-amber-600" : ""} />
            <span>AI Quét Xu Hướng (Trend Radar)</span>
          </button>
          <button
            type="button"
            onClick={() => { setActiveTab("bulk"); setError(null); }}
            className={`flex-1 py-2 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === "bulk"
                ? "bg-white text-stone-900 shadow-xs"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            <Link2 size={14} className={activeTab === "bulk" ? "text-emerald-700" : ""} />
            <span>Dán Nhiều URL (Bulk URL)</span>
          </button>
        </div>

        {error && (
          <div role="alert" className="p-3 mb-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2 shrink-0">
            <AlertCircle size={15} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Tab 1: AI Quét Xu Hướng */}
        {activeTab === "trend" ? (
          <form id="trend-radar-form" onSubmit={handleScanTrends} className="flex-1 overflow-y-auto space-y-4 pr-1 text-xs text-stone-700">
            {/* 1. Dịp lễ */}
            <div>
              <label className="font-semibold text-stone-800 block mb-1.5">
                1. Chọn Dịp Lễ Kỷ Niệm (Occasion)
              </label>
              <select
                value={occasion}
                onChange={(e) => setOccasion(e.target.value)}
                className="w-full h-10 px-3 text-xs bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30"
              >
                {OCCASIONS.map((o) => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
            </div>

            {/* 2. Mùa trong năm */}
            <div>
              <label className="font-semibold text-stone-800 block mb-1.5">
                2. Chọn Mùa Trong Năm (Season)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {SEASONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSeason(s)}
                    className={`py-2 px-3 text-xs rounded-xl border text-center transition-all cursor-pointer ${
                      season === s
                        ? "border-amber-500 bg-amber-50 font-bold text-amber-900 shadow-2xs"
                        : "border-stone-200 bg-white hover:bg-stone-50 text-stone-700"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Nhóm người nhận */}
            <div>
              <label className="font-semibold text-stone-800 block mb-1.5">
                3. Nhóm Người Nhận Trọng Tâm (tùy chọn)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {CATALOG_GROUPS.map((g) => {
                  const sel = selectedGroups.includes(g);
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() =>
                        setSelectedGroups((curr) =>
                          sel ? curr.filter((x) => x !== g) : [...curr, g]
                        )
                      }
                      className={`px-2.5 py-1 text-[11px] rounded-lg border transition-all cursor-pointer ${
                        sel
                          ? "border-[#6C896F] bg-emerald-50 text-emerald-900 font-semibold"
                          : "border-stone-200 bg-white hover:bg-stone-50 text-stone-600"
                      }`}
                    >
                      {sel && "✓ "}
                      {g}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Số lượng quà */}
            <div>
              <label className="font-semibold text-stone-800 block mb-1.5">
                4. Số Lượng Quà Cần Quét Vào Hàng Đợi Nháp:
              </label>
              <div className="flex gap-2">
                {[5, 10, 15, 20].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setCount(num)}
                    className={`flex-1 py-2 text-xs font-semibold rounded-xl border transition-all cursor-pointer ${
                      count === num
                        ? "border-amber-500 bg-amber-500 text-white shadow-xs"
                        : "border-stone-200 bg-white hover:bg-stone-50 text-stone-700"
                    }`}
                  >
                    {num} món {num === 10 ? "⭐" : ""}
                  </button>
                ))}
              </div>
            </div>

            {/* 5. NHA-77 / NHA-80: BỘ LỌC NÂNG CAO (CHÍNH HÃNG & KHOẢNG GIÁ) */}
            <div className="pt-2 border-t border-stone-200/80 space-y-3">
              <label className="font-semibold text-stone-800 block text-xs">
                5. Tiêu Chuẩn Chất Lượng & Phân Khúc Giá (Nâng Cao):
              </label>

              {/* 5.1 Toggle Mall / Official */}
              <div className={`flex items-start justify-between p-3.5 rounded-2xl border transition-all duration-200 ${
                onlyOfficial
                  ? "bg-gradient-to-r from-emerald-50/70 via-stone-50 to-amber-50/50 border-emerald-200/80"
                  : "bg-amber-50/60 border-amber-200"
              }`}>
                <div className="flex items-start gap-2.5 pr-2">
                  <div className={`p-1.5 rounded-xl shrink-0 mt-0.5 ${
                    onlyOfficial ? "bg-emerald-100/90 text-emerald-800" : "bg-amber-100 text-amber-800"
                  }`}>
                    <ShieldCheck size={18} className={onlyOfficial ? "text-[#6C896F]" : "text-amber-700"} />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold text-stone-900">
                        Chỉ quét Gian hàng Chính hãng (Mall / Official)
                      </span>
                      <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-[#EE4D2D] text-white">Mall</span>
                      <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-[#0F1568] text-white">LazMall</span>
                    </div>
                    <p className="text-[11px] text-stone-600 mt-0.5 leading-relaxed">
                      {onlyOfficial
                        ? "🛡️ Tự động lọc sản phẩm từ Shopee Mall, LazMall, Tiki Trading với Đánh giá ≥ 4.7★ và Lượt bán ≥ 100."
                        : "⚠️ Khi tắt bộ lọc Mall, các sản phẩm quét về có thể đến từ shop cá nhân và cần kiểm tra kỹ uy tín trước khi duyệt."}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={onlyOfficial}
                  onClick={() => setOnlyOfficial(!onlyOfficial)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[#6C896F]/30 ${
                    onlyOfficial ? "bg-[#6C896F]" : "bg-stone-300"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block size-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                      onlyOfficial ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              {/* 5.2 Pill Buttons Khoảng Giá */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-stone-600 block">
                  Chọn phân khúc khoảng giá mong muốn:
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {PRICE_RANGES.map((pr) => {
                    const isSelected = priceRange === pr.id;
                    return (
                      <button
                        key={pr.id}
                        type="button"
                        onClick={() => setPriceRange(pr.id)}
                        className={`p-2.5 rounded-xl border text-left transition-all duration-150 cursor-pointer flex flex-col justify-between ${
                          isSelected
                            ? "border-[#6C896F] bg-emerald-50/70 shadow-xs ring-2 ring-[#6C896F]/20"
                            : "border-stone-200 bg-white hover:bg-stone-50/80 hover:border-stone-300"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span className={`text-xs font-bold font-mono ${isSelected ? "text-emerald-950" : "text-stone-800"}`}>
                            {pr.label}
                          </span>
                          {pr.badge && (
                            <span className={`text-[9px] px-1.5 py-0.2 rounded-md font-medium ${
                              isSelected ? "bg-[#6C896F] text-white" : "bg-stone-100 text-stone-600"
                            }`}>
                              {pr.badge}
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-stone-500 leading-tight block">
                          {pr.sub}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </form>
        ) : (
          /* Tab 2: Dán Nhiều URL */
          <form id="bulk-import-form" onSubmit={handleBulkImport} className="flex-1 overflow-y-auto space-y-4 pr-1 text-xs text-stone-700">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="font-semibold text-stone-800">
                  Dán Danh Sách Đường Link (Mỗi dòng 1 link sản phẩm):
                </label>
                <button
                  type="button"
                  onClick={() => setBulkText(SAMPLE_URLS.join("\n"))}
                  className="text-[11px] text-amber-700 hover:text-amber-800 font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy size={12} />
                  <span>Dán link mẫu</span>
                </button>
              </div>

              <textarea
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder="https://shopee.vn/...&#10;https://www.lazada.vn/...&#10;https://tiki.vn/...&#10;https://vt.tiktok.com/..."
                rows={7}
                className="w-full p-3 text-xs font-mono bg-stone-50/50 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/30 text-stone-800"
              />

              <div className="mt-1 flex items-center justify-between text-[11px] text-stone-500">
                <span>
                  Số link hợp lệ phát hiện: <strong className="text-stone-800 font-semibold">{extractedUrls.length}</strong> / 20 tối đa
                </span>
                <span>Hỗ trợ Shopee, Lazada, Tiki, TikTok Shop</span>
              </div>
            </div>

            <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 text-[11px] text-stone-600 space-y-1">
              <p className="font-semibold text-stone-800">💡 Lưu ý khi nhập hàng loạt:</p>
              <p>• AI sẽ tự động bóc tách tên, ảnh, shop và tự động tạo deep link hoa hồng AccessTrade.</p>
              <p>• Các món quà sau khi trích xuất sẽ được đưa vào <strong>Hàng đợi Duyệt nháp</strong> để Admin kiểm tra trước khi xuất bản.</p>
            </div>
          </form>
        )}

        {/* Footer Actions */}
        <div className="pt-4 border-t border-stone-200/80 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 text-xs font-medium rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-700 cursor-pointer"
          >
            Hủy bỏ (Esc)
          </button>
          {activeTab === "trend" ? (
            <button
              type="submit"
              form="trend-radar-form"
              disabled={loading}
              className="px-5 py-2 text-xs font-bold rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white flex items-center gap-2 shadow-xs transition-all active:scale-95 disabled:opacity-60 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Đang quét xu hướng AI...</span>
                </>
              ) : (
                <>
                  <Flame size={14} />
                  <span>Bắt đầu Quét AI ({count} món)</span>
                </>
              )}
            </button>
          ) : (
            <button
              type="submit"
              form="bulk-import-form"
              disabled={loading || extractedUrls.length === 0}
              className="px-5 py-2 text-xs font-bold rounded-xl bg-[#6C896F] hover:bg-[#5B755E] text-white flex items-center gap-2 shadow-xs transition-all active:scale-95 disabled:opacity-60 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Đang trích xuất link ({extractedUrls.length})...</span>
                </>
              ) : (
                <>
                  <Link2 size={14} />
                  <span>Trích xuất ({extractedUrls.length} link)</span>
                </>
              )}
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
