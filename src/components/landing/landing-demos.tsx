"use client";

import React, { useState } from "react";
import { MapPin, Gift, Sparkles } from "lucide-react";
import styles from "./landing.module.css";

export function LandingDemos(): React.JSX.Element {
  const [activeTab, setActiveTab] = useState<"places" | "gifts">("places");

  return (
    <div className="w-full max-w-2xl mx-auto rounded-2xl border border-[#291E19]/10 bg-white p-5 sm:p-6 shadow-md">
      {/* Header with badge */}
      <div className="flex items-center justify-between border-b border-[#291E19]/10 pb-3 mb-4">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-[#291E19] uppercase tracking-wider">
            Gợi ý phù hợp
          </span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-medium text-stone-600">
          <Sparkles className="size-3 text-[#FA7C48]" />
          <span>Ví dụ minh họa</span>
        </span>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-stone-200 pb-2 mb-4" role="tablist" aria-label="Gợi ý địa điểm và quà tặng">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "places"}
          onClick={() => setActiveTab("places")}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
            activeTab === "places"
              ? "bg-[#291E19] text-white"
              : "bg-stone-100 text-stone-600 hover:bg-stone-200"
          }`}
        >
          <MapPin className="size-3.5" />
          <span>Địa điểm hẹn hò</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "gifts"}
          onClick={() => setActiveTab("gifts")}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
            activeTab === "gifts"
              ? "bg-[#291E19] text-white"
              : "bg-stone-100 text-stone-600 hover:bg-stone-200"
          }`}
        >
          <Gift className="size-3.5" />
          <span>Gợi ý quà tặng</span>
        </button>
      </div>

      {/* Tab contents */}
      <div className={styles.tabContent} role="tabpanel">
        {activeTab === "places" && (
          <div className="space-y-3">
            <div className="flex items-start justify-between p-3 rounded-xl border border-stone-100 bg-[#FDF8F4] hover:border-orange-200 transition-colors">
              <div>
                <p className="text-sm font-bold text-[#291E19]">Tiệm Trà Hoa Mộc</p>
                <p className="text-xs text-stone-600">Quán cà phê & trà hoa · Hoàn Kiếm, Hà Nội</p>
                <div className="flex gap-2 mt-2">
                  <span className="text-[10px] rounded-full bg-orange-100 px-2 py-0.5 text-[#291E19] font-medium">
                    #yên tĩnh
                  </span>
                  <span className="text-[10px] rounded-full bg-stone-100 px-2 py-0.5 text-stone-700">
                    Dưới 300.000đ
                  </span>
                </div>
              </div>
              <span className="text-xs font-semibold text-[#FA7C48]">Gợi ý hẹn hò</span>
            </div>

            <div className="flex items-start justify-between p-3 rounded-xl border border-stone-100 bg-[#FDF8F4] hover:border-orange-200 transition-colors">
              <div>
                <p className="text-sm font-bold text-[#291E19]">Bếp Xưa Bistro</p>
                <p className="text-xs text-stone-600">Nhà hàng ấm cúng · Quận 1, TP. HCM</p>
                <div className="flex gap-2 mt-2">
                  <span className="text-[10px] rounded-full bg-orange-100 px-2 py-0.5 text-[#291E19] font-medium">
                    #ấm cúng
                  </span>
                  <span className="text-[10px] rounded-full bg-stone-100 px-2 py-0.5 text-stone-700">
                    300k - 1tr
                  </span>
                </div>
              </div>
              <span className="text-xs font-semibold text-[#FA7C48]">Dịp kỷ niệm</span>
            </div>
          </div>
        )}

        {activeTab === "gifts" && (
          <div className="space-y-3">
            <div className="p-3 rounded-xl border border-stone-100 bg-[#FDF8F4]">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-bold text-[#291E19]">Hộp trà hoa cúc hữu cơ</p>
                  <p className="text-xs text-stone-600">Phù hợp: Thích thảo mộc, trà hoa ấm</p>
                </div>
                <span className="text-[11px] font-semibold text-stone-500">
                  Có liên kết tiếp thị (Affiliate)
                </span>
              </div>
              <p className="text-xs text-stone-500 mt-2 italic">
                * Memoha có thể nhận hoa hồng khi bạn mua qua liên kết.
              </p>
            </div>

            <div className="p-3 rounded-xl border border-stone-100 bg-[#FDF8F4]">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-bold text-[#291E19]">Sổ tay gáy may thủ công</p>
                  <p className="text-xs text-stone-600">Phù hợp: Thích ghi chép, vẽ ký họa</p>
                </div>
                <span className="text-[11px] font-semibold text-stone-500">
                  Có liên kết tiếp thị (Affiliate)
                </span>
              </div>
              <p className="text-xs text-stone-500 mt-2 italic">
                * Memoha có thể nhận hoa hồng khi bạn mua qua liên kết.
              </p>
            </div>
          </div>
        )}

        {/* Progressive enhancement for non-JS environments */}
        <noscript>
          <div className="mt-4 border-t border-stone-200 pt-3 space-y-3">
            <p className="text-xs font-bold text-[#291E19] uppercase">Gợi ý quà tặng (Nội dung bổ sung):</p>
            <div className="p-3 rounded-xl border border-stone-100 bg-[#FDF8F4]">
              <p className="text-sm font-bold text-[#291E19]">Hộp trà hoa cúc hữu cơ</p>
              <p className="text-xs text-stone-600">Phù hợp: Thích thảo mộc, trà hoa ấm</p>
              <p className="text-[11px] text-stone-500 mt-1">Có liên kết tiếp thị (Affiliate) · Memoha có thể nhận hoa hồng khi bạn mua qua liên kết.</p>
            </div>
          </div>
        </noscript>
      </div>
    </div>
  );
}
