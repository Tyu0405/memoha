"use client";

import { useEffect, useState } from "react";
import {
  BarChart3,
  Eye,
  MousePointerClick,
  Bookmark,
  AlertTriangle,
  EyeOff,
  RefreshCw,
  Gift,
  Check,
  TrendingUp,
} from "lucide-react";

export interface AffiliateUnderperformingItem {
  id?: string;
  catalogItemId: string;
  title: string;
  imageUrl?: string | null;
  platform: string;
  priceVnd?: number | null;
  impressions?: number;
  impressionCount?: number;
  clicks?: number;
  clickCount?: number;
  saves?: number;
  saveCount?: number;
  isVisible?: boolean;
  isLowPerformer?: boolean;
}

export interface AffiliateAnalyticsData {
  timeframe: "7D" | "30D" | "90D" | "ALL" | string;
  minImpressions?: number;
  kpis: {
    totalImpressions: number;
    totalClicks: number;
    ctrPercent: number;
    totalSaves: number;
    saveRatePercent: number;
    estimatedCommissionVnd?: number;
    lowPerformerCount?: number;
  };
  platformBreakdown: Array<{
    platform: string;
    clickSharePercent: number;
    clickCount: number;
    impressionCount?: number;
    saveCount?: number;
  }>;
  occasionBreakdown?: Array<{
    occasion: string;
    clickCount: number;
    saveCount: number;
    impressionCount: number;
  }>;
  priceTierBreakdown: Array<{
    tier: "UNDER_300K" | "FROM_300K_TO_1M" | "OVER_1M" | string;
    label: string;
    percentage: number;
    clickCount?: number;
  }>;
  underperformingGifts?: AffiliateUnderperformingItem[];
  lowConversionItems?: AffiliateUnderperformingItem[];
}

export interface AffiliateAnalyticsPanelProps {
  data?: AffiliateAnalyticsData | null;
  isLoading?: boolean;
  onHideGift?: (giftId: string) => Promise<void>;
  onBulkHideUnderperforming?: (giftIds: string[]) => Promise<void>;
  onRefreshAnalytics?: () => void;
  showToast?: (message: string, tone?: "success" | "error") => void;
}

export function AffiliateAnalyticsPanel({
  data: externalData,
  isLoading: externalLoading,
  onHideGift,
  onBulkHideUnderperforming,
  onRefreshAnalytics,
  showToast,
}: AffiliateAnalyticsPanelProps) {
  const [internalData, setInternalData] = useState<AffiliateAnalyticsData | null>(null);
  const [internalLoading, setInternalLoading] = useState(false);
  const [timeframe, setTimeframe] = useState<"7D" | "30D" | "90D" | "ALL">("30D");
  const [hidingIds, setHidingIds] = useState<Record<string, boolean>>({});
  const [hiddenIds, setHiddenIds] = useState<Record<string, boolean>>({});
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [bulkHiding, setBulkHiding] = useState(false);

  async function fetchAnalytics(tf = timeframe) {
    setInternalLoading(true);
    try {
      const res = await fetch(`/api/admin/catalog/analytics?timeframe=${tf}&minImpressions=10`);
      if (res.ok) {
        const json = await res.json();
        setInternalData(json);
      }
    } catch {
      // silent fallback
    } finally {
      setInternalLoading(false);
    }
  }

  useEffect(() => {
    if (!externalData) {
      void fetchAnalytics(timeframe);
    }
  }, [timeframe, externalData]);

  const activeData = externalData || internalData;
  const loading = externalLoading ?? internalLoading;

  const rawLowItems =
    activeData?.lowConversionItems || activeData?.underperformingGifts || [];
  const visibleLowItems = rawLowItems.filter((item) => {
    const id = item.catalogItemId || item.id || "";
    return !hiddenIds[id] && item.isVisible !== false;
  });

  async function handleHideSingle(item: AffiliateUnderperformingItem) {
    const id = item.catalogItemId || item.id || "";
    if (!id || hidingIds[id]) return;
    setHidingIds((prev) => ({ ...prev, [id]: true }));
    // Optimistic hide
    setHiddenIds((prev) => ({ ...prev, [id]: true }));
    try {
      if (onHideGift) {
        await onHideGift(id);
      } else {
        const res = await fetch("/api/admin/catalog/analytics", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "HIDE_LOW_PERFORMERS",
            catalogItemIds: [id],
          }),
        });
        if (!res.ok) {
          // Fallback to standard PATCH endpoint
          await fetch(`/api/admin/catalog-gifts/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ isActive: false }),
          });
        }
      }
      showToast?.(`Đã ẩn “${item.title}” khỏi danh mục gợi ý.`, "success");
      onRefreshAnalytics?.();
    } catch {
      setHiddenIds((prev) => ({ ...prev, [id]: false }));
      showToast?.("Không thể ẩn sản phẩm lúc này.", "error");
    } finally {
      setHidingIds((prev) => ({ ...prev, [id]: false }));
    }
  }

  async function handleBulkHideAll() {
    const ids = visibleLowItems
      .map((i) => i.catalogItemId || i.id || "")
      .filter(Boolean);
    if (ids.length === 0 || bulkHiding) return;
    setBulkHiding(true);
    try {
      if (onBulkHideUnderperforming) {
        await onBulkHideUnderperforming(ids);
      } else {
        await fetch("/api/admin/catalog/analytics", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "HIDE_LOW_PERFORMERS",
            catalogItemIds: ids,
          }),
        });
      }
      const nextHidden: Record<string, boolean> = { ...hiddenIds };
      for (const id of ids) nextHidden[id] = true;
      setHiddenIds(nextHidden);
      setBulkConfirmOpen(false);
      showToast?.(`Đã ẩn toàn bộ ${ids.length} sản phẩm 0 chuyển đổi!`, "success");
      onRefreshAnalytics?.();
    } catch {
      showToast?.("Không thể ẩn hàng loạt sản phẩm.", "error");
    } finally {
      setBulkHiding(false);
    }
  }

  const kpis = activeData?.kpis || {
    totalImpressions: 0,
    totalClicks: 0,
    ctrPercent: 0,
    totalSaves: 0,
    saveRatePercent: 0,
    estimatedCommissionVnd: 0,
    lowPerformerCount: visibleLowItems.length,
  };

  return (
    <section
      aria-label="Hiệu quả tiếp thị Affiliate và Tỷ lệ chuyển đổi"
      className="rounded-3xl border border-[#EBE7DF] bg-[#FAF9F6] p-5 sm:p-7 text-[#35302C] space-y-6 shadow-2xs"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EBE7DF] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex size-8 items-center justify-center rounded-xl bg-[#EBF0EC] text-[#6C896F]">
              <BarChart3 className="size-4" />
            </span>
            <h2 className="font-serif text-lg sm:text-xl font-bold uppercase tracking-wide text-[#35302C]">
              HIỆU QUẢ TIẾP THỊ AFFILIATE & TỶ LỆ CHUYỂN ĐỔI
            </h2>
          </div>
          <p className="mt-1 text-xs sm:text-sm text-[#7A6E63]">
            Theo dõi lượt hiển thị (Impressions), tỷ lệ nhấp mua (CTR), tỷ lệ lưu ý tưởng (Save Rate) và lọc sản phẩm kém hiệu quả
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-[#EBE7DF] bg-white p-1">
            {(["7D", "30D", "90D", "ALL"] as const).map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => setTimeframe(tf)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-all cursor-pointer ${
                  timeframe === tf
                    ? "bg-[#6C896F] text-white"
                    : "text-[#7A6E63] hover:text-[#35302C]"
                }`}
              >
                {tf === "ALL" ? "Tất cả" : tf}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              void fetchAnalytics(timeframe);
              onRefreshAnalytics?.();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#EBE7DF] bg-white px-3 py-2 text-xs font-semibold text-[#35302C] hover:bg-[#F5F2EB] cursor-pointer"
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin text-[#6C896F]" : ""}`} />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#EBE7DF] bg-white p-4 space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#7A6E63]">
            <span>Tổng lượt hiển thị</span>
            <Eye className="size-4 text-[#6C896F]" />
          </div>
          <div className="text-2xl font-bold text-[#35302C]">
            {(kpis.totalImpressions || 0).toLocaleString("vi-VN")} <span className="text-xs font-normal text-[#7A6E63]">lượt</span>
          </div>
          <p className="text-[11px] text-[#6C896F] font-medium">
            Ghi nhận tự động khi xuất hiện ở gợi ý quà
          </p>
        </div>

        <div className="rounded-2xl border border-[#EBE7DF] bg-white p-4 space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#7A6E63]">
            <span>Lượt click ra sàn (CTR)</span>
            <MousePointerClick className="size-4 text-[#C86D51]" />
          </div>
          <div className="text-2xl font-bold text-[#35302C]">
            {(kpis.totalClicks || 0).toLocaleString("vi-VN")}{" "}
            <span className="text-sm font-bold text-[#C86D51]">
              ({Number(kpis.ctrPercent || 0).toFixed(2)}%)
            </span>
          </div>
          <p className="text-[11px] text-[#7A6E63]">
            Chuyển hướng thực tế qua cổng /go/[id]
          </p>
        </div>

        <div className="rounded-2xl border border-[#EBE7DF] bg-white p-4 space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#7A6E63]">
            <span>Lượt lưu ý tưởng (Save Rate)</span>
            <Bookmark className="size-4 text-[#6C896F]" />
          </div>
          <div className="text-2xl font-bold text-[#35302C]">
            {(kpis.totalSaves || 0).toLocaleString("vi-VN")}{" "}
            <span className="text-sm font-bold text-[#6C896F]">
              ({Number(kpis.saveRatePercent || 0).toFixed(2)}%)
            </span>
          </div>
          <p className="text-[11px] text-[#7A6E63]">
            Lưu vào Danh sách ý tưởng & chọn qua Wishlist
          </p>
        </div>

        <div className="rounded-2xl border border-[#EBE7DF] bg-white p-4 space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#7A6E63]">
            <span>Cảnh báo Kém hiệu quả</span>
            <AlertTriangle className="size-4 text-[#D97706]" />
          </div>
          <div className="text-2xl font-bold text-[#D97706]">
            {visibleLowItems.length} <span className="text-xs font-normal text-[#7A6E63]">sản phẩm</span>
          </div>
          <p className="text-[11px] text-[#7A6E63]">
            {kpis.estimatedCommissionVnd
              ? `Hoa hồng ước tính: ~${kpis.estimatedCommissionVnd.toLocaleString("vi-VN")}đ`
              : "Hiển thị ≥ 10 lần nhưng 0 click & 0 lưu"}
          </p>
        </div>
      </div>

      {/* Breakdown Bars: Platform, Price Tier, Occasion */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Platform Breakdown */}
        <div className="rounded-2xl border border-[#EBE7DF] bg-white p-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#35302C] flex items-center gap-1.5">
            <TrendingUp className="size-3.5 text-[#6C896F]" />
            <span>Phân bổ theo Sàn TMĐT</span>
          </h3>
          {activeData?.platformBreakdown && activeData.platformBreakdown.length > 0 ? (
            <div className="space-y-2.5">
              {activeData.platformBreakdown.map((p) => (
                <div key={p.platform} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#35302C]">{p.platform}</span>
                    <span className="text-[#7A6E63]">
                      {p.clickCount} clicks ({Number(p.clickSharePercent || 0).toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#F5F2EB] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#6C896F]"
                      style={{ width: `${Math.min(100, Math.max(4, p.clickSharePercent || 0))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#7A6E63] italic">Chưa có dữ liệu phân bổ sàn.</p>
          )}
        </div>

        {/* Price Tier Breakdown */}
        <div className="rounded-2xl border border-[#EBE7DF] bg-white p-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#35302C]">
            Phân bổ theo Phân khúc giá
          </h3>
          {activeData?.priceTierBreakdown && activeData.priceTierBreakdown.length > 0 ? (
            <div className="space-y-2.5">
              {activeData.priceTierBreakdown.map((tier) => (
                <div key={tier.tier} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#35302C]">{tier.label}</span>
                    <span className="text-[#7A6E63]">
                      {Number(tier.percentage || 0).toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#F5F2EB] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#C86D51]"
                      style={{ width: `${Math.min(100, Math.max(4, tier.percentage || 0))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#7A6E63] italic">Chưa có dữ liệu phân khúc giá.</p>
          )}
        </div>

        {/* Occasion Breakdown */}
        <div className="rounded-2xl border border-[#EBE7DF] bg-white p-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#35302C]">
            Chuyển đổi theo Dịp lễ
          </h3>
          {activeData?.occasionBreakdown && activeData.occasionBreakdown.length > 0 ? (
            <div className="space-y-2">
              {activeData.occasionBreakdown.slice(0, 5).map((occ) => (
                <div
                  key={occ.occasion}
                  className="flex items-center justify-between rounded-xl bg-[#FAF9F6] px-3 py-2 text-xs border border-[#EBE7DF]"
                >
                  <span className="font-semibold text-[#35302C]">{occ.occasion}</span>
                  <span className="text-[#7A6E63]">
                    {occ.clickCount} click · {occ.saveCount} lưu
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#7A6E63] italic">
              Tự động tổng hợp khi người dùng xem quà theo dịp kỷ niệm.
            </p>
          )}
        </div>
      </div>

      {/* Low-Performer Warning Table */}
      <div className="rounded-2xl border border-amber-200 bg-[#FEF3C7]/35 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wide text-[#D97706] flex items-center gap-2">
              <AlertTriangle className="size-4" />
              <span>
                CẢNH BÁO: SẢN PHẨM HIỂN THỊ NHIỀU NHƯNG 0 LƯỢT CLICK / LƯU ({visibleLowItems.length} MÓN)
              </span>
            </h3>
            <p className="mt-0.5 text-xs text-[#7A6E63]">
              Các sản phẩm có ≥ {activeData?.minImpressions || 10} lượt hiển thị nhưng 0 lượt click và 0 lượt lưu ý tưởng.
            </p>
          </div>

          {visibleLowItems.length > 0 && (
            <div className="relative">
              {!bulkConfirmOpen ? (
                <button
                  type="button"
                  onClick={() => setBulkConfirmOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#DC2626] px-3.5 py-2 text-xs font-bold text-white shadow-2xs hover:opacity-95 cursor-pointer active:scale-95"
                >
                  <EyeOff className="size-3.5" />
                  <span>Ẩn tất cả sản phẩm 0 chuyển đổi ({visibleLowItems.length})</span>
                </button>
              ) : (
                <div className="flex items-center gap-2 rounded-xl border border-rose-300 bg-white p-2 shadow-md">
                  <span className="text-xs font-semibold text-[#35302C] px-1">
                    Xác nhận ẩn {visibleLowItems.length} món?
                  </span>
                  <button
                    type="button"
                    disabled={bulkHiding}
                    onClick={() => void handleBulkHideAll()}
                    className="rounded-lg bg-[#DC2626] px-2.5 py-1 text-xs font-bold text-white cursor-pointer"
                  >
                    {bulkHiding ? "Đang ẩn..." : "Đồng ý"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBulkConfirmOpen(false)}
                    className="rounded-lg border border-[#EBE7DF] px-2.5 py-1 text-xs font-medium text-[#7A6E63] cursor-pointer"
                  >
                    Hủy
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {visibleLowItems.length === 0 ? (
          <div className="rounded-xl border border-emerald-200 bg-[#EBF0EC] p-4 text-xs font-semibold text-[#2F4F33] flex items-center gap-2">
            <Check className="size-4 text-[#6C896F]" />
            <span>Tuyệt vời! Hiện không có sản phẩm nào bị cảnh báo 0 chuyển đổi.</span>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#EBE7DF] bg-white">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#EBE7DF] bg-[#FAF9F6] text-[#7A6E63] uppercase">
                  <th className="py-2.5 px-3 font-bold">Sản phẩm</th>
                  <th className="py-2.5 px-3 font-bold">Sàn TMĐT</th>
                  <th className="py-2.5 px-3 font-bold text-right">Hiển thị</th>
                  <th className="py-2.5 px-3 font-bold text-right">Clicks</th>
                  <th className="py-2.5 px-3 font-bold text-right">Saves</th>
                  <th className="py-2.5 px-3 font-bold text-right">Hành động khắc phục</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBE7DF]">
                {visibleLowItems.map((item) => {
                  const id = item.catalogItemId || item.id || "";
                  const impressions = item.impressionCount ?? item.impressions ?? 0;
                  const clicks = item.clickCount ?? item.clicks ?? 0;
                  const saves = item.saveCount ?? item.saves ?? 0;
                  return (
                    <tr key={id} className="hover:bg-[#FAF9F6]">
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2.5">
                          {item.imageUrl ? (
                            <img
                              src={item.imageUrl}
                              alt=""
                              className="size-10 rounded-lg object-cover border border-[#EBE7DF] shrink-0"
                            />
                          ) : (
                            <div className="size-10 rounded-lg bg-[#FDF2EE] text-[#C86D51] flex items-center justify-center shrink-0">
                              <Gift className="size-4" />
                            </div>
                          )}
                          <div>
                            <div className="font-bold text-[#35302C]">{item.title}</div>
                            <span className="inline-block mt-0.5 rounded-full bg-[#FEE2E2] px-2 py-0.5 text-[10px] font-bold text-[#DC2626]">
                              Kém hiệu quả (0 Click / 0 Lưu)
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-[#7A6E63]">{item.platform}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-[#35302C]">
                        {impressions}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[#DC2626]">{clicks}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-[#DC2626]">{saves}</td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          disabled={Boolean(hidingIds[id])}
                          onClick={() => void handleHideSingle(item)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-[#FEE2E2] px-2.5 py-1.5 text-xs font-bold text-[#DC2626] hover:bg-rose-200/70 transition-all cursor-pointer active:scale-95"
                        >
                          <EyeOff className="size-3.5" />
                          <span>{hidingIds[id] ? "Đang ẩn..." : "Ẩn khỏi catalog"}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
