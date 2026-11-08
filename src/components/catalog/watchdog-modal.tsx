"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ShieldCheck,
  X,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  EyeOff,
  Check,
  Activity,
  ExternalLink,
  Clock,
} from "lucide-react";

export interface WatchdogScanResultItem {
  catalogItemId: string;
  title: string;
  platform?: string;
  affiliateUrl?: string | null;
  originalUrl?: string | null;
  linkHealthStatus?: "OK" | "HEALTHY" | "PRICE_DRIFT" | "OUT_OF_STOCK" | "LINK_BROKEN" | string;
  healthStatus?: string;
  apiHealthStatus?: string;
  priceDriftDetected?: boolean;
  previousPriceVnd?: number | null;
  currentPriceVnd?: number | null;
  priceRange?: string | null;
  priceChangePercent?: number | null;
  lastCheckedAt?: string;
  checkNote?: string | null;
  rateLimited?: boolean;
  verification?: "VERIFIED" | "PENDING";
  pendingReason?: "RATE_LIMITED" | "TIMEOUT" | "NO_STOCK_SIGNAL" | null;
  autoUnpublished?: boolean;
  isActive?: boolean;
}

export interface WatchdogModalProps {
  isOpen: boolean;
  onClose: () => void;
  totalActiveItems: number;
  onCompleted?: () => void;
  onHideBrokenItem?: (catalogItemId: string) => Promise<void>;
  showToast?: (message: string, tone?: "success" | "error") => void;
}

function formatShortUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const path = parsed.pathname.length > 36 ? `${parsed.pathname.slice(0, 34)}…` : parsed.pathname;
    return `${parsed.hostname}${path}`;
  } catch {
    return url.length > 52 ? `${url.slice(0, 50)}…` : url;
  }
}

export function WatchdogModal({
  isOpen,
  onClose,
  totalActiveItems,
  onCompleted,
  onHideBrokenItem,
  showToast,
}: WatchdogModalProps) {
  const reduceMotion = useReducedMotion();
  const [scanning, setScanning] = useState(false);
  const [autoHideBroken, setAutoHideBroken] = useState(false);
  const [lastRunAutoHide, setLastRunAutoHide] = useState(false);
  const [checkedCount, setCheckedCount] = useState(0);
  const [attemptedCount, setAttemptedCount] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [summary, setSummary] = useState<{
    healthyCount: number;
    priceDriftCount: number;
    outOfStockCount: number;
    linkBrokenCount: number;
    rateLimitedCount: number;
  } | null>(null);
  const [results, setResults] = useState<WatchdogScanResultItem[]>([]);
  const [hiddenIds, setHiddenIds] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");

  if (!isOpen) return null;

  async function handleRunWatchdog(autoHide = autoHideBroken) {
    setScanning(true);
    setError("");
    try {
      const res = await fetch("/api/admin/catalog/watchdog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          limit: 50,
          autoHideBroken: autoHide,
          autoUnpublishBroken: autoHide,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error?.message || data.message || "Không thể kiểm tra sức khỏe liên kết.");
      }

      const rawItems: WatchdogScanResultItem[] = Array.isArray(data.results)
        ? data.results
        : Array.isArray(data.items)
          ? data.items
          : [];

      let healthyCount = Number(data.summary?.healthyCount ?? data.healthyCount ?? 0);
      const priceDriftCount = Number(data.summary?.priceDriftCount ?? data.priceDriftCount ?? 0);
      const outOfStockCount = Number(data.summary?.outOfStockCount ?? data.outOfStockCount ?? 0);
      const linkBrokenCount = Number(data.summary?.linkBrokenCount ?? data.linkBrokenCount ?? 0);
      const rateLimitedCount = Number(data.summary?.rateLimitedCount ?? data.rateLimitedCount ?? 0);

      const totalAttempted = Number(data.attemptedCount ?? rawItems.length ?? 0);
      // Invariant PO: checkedCount bằng đúng tổng 4 box verified (healthy + drift + oos + broken)
      const verifiedChecked = Number(data.checkedCount ?? (healthyCount + priceDriftCount + outOfStockCount + linkBrokenCount));
      const pending = Number(data.pendingCount ?? (totalAttempted - verifiedChecked));

      setLastRunAutoHide(Boolean(autoHide));
      setAttemptedCount(totalAttempted);
      setCheckedCount(verifiedChecked);
      setPendingCount(pending);
      setSummary({
        healthyCount,
        priceDriftCount,
        outOfStockCount,
        linkBrokenCount,
        rateLimitedCount,
      });
      setResults(rawItems);
      onCompleted?.();
      showToast?.("Đã hoàn tất kiểm tra sức khỏe liên kết & đối soát giá!", "success");
    } catch (err: any) {
      setError(err?.message || "Lỗi kết nối khi chạy Watchdog.");
    } finally {
      setScanning(false);
    }
  }

  async function handleHideSingle(item: WatchdogScanResultItem) {
    const id = item.catalogItemId;
    if (!id || hiddenIds[id]) return;
    setHiddenIds((prev) => ({ ...prev, [id]: true }));
    try {
      if (onHideBrokenItem) {
        await onHideBrokenItem(id);
      } else {
        await fetch(`/api/admin/catalog-gifts/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isActive: false }),
        });
      }
      onCompleted?.();
      showToast?.(`Đã ẩn sản phẩm lỗi “${item.title}”.`, "success");
    } catch {
      setHiddenIds((prev) => ({ ...prev, [id]: false }));
    }
  }

  const actionableItems = results.filter((r) => {
    const st = String(r.apiHealthStatus || r.linkHealthStatus || r.healthStatus || "OK").toUpperCase();
    const isDrift = Boolean(r.priceDriftDetected) || st === "PRICE_DRIFT";
    const isBrokenOrOos = st === "LINK_BROKEN" || st === "OUT_OF_STOCK";
    const isRateLimited = Boolean(r.rateLimited) || String(r.checkNote || "").includes("RATE_LIMITED");
    return (isDrift || isBrokenOrOos || isRateLimited || (st !== "OK" && st !== "HEALTHY")) && !hiddenIds[r.catalogItemId];
  });

  // Hiển thị số lượng sản phẩm Hợp lệ & Ổn định chính xác từ kết quả đối soát
  const displayedHealthyCount = summary ? summary.healthyCount : 0;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-stone-900/40 backdrop-blur-sm">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduceMotion ? undefined : { opacity: 0, y: 16 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="watchdog-modal-title"
          className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-3xl bg-[#FAF9F6] border border-[#EBE7DF] shadow-2xl p-5 sm:p-7 text-[#35302C] space-y-5"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-4 border-b border-[#EBE7DF] pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex size-8 items-center justify-center rounded-xl bg-[#EBF0EC] text-[#6C896F]">
                  <ShieldCheck className="size-4" />
                </span>
                <h2
                  id="watchdog-modal-title"
                  className="font-serif text-lg sm:text-xl font-bold uppercase tracking-wide text-[#35302C]"
                >
                  TRÌNH KIỂM SOÁT LIÊN KẾT & BIẾN ĐỘNG GIÁ (WATCHDOG)
                </h2>
              </div>
              <p className="mt-1 text-xs sm:text-sm text-[#7A6E63]">
                Tự động kiểm tra tính khả dụng, tình trạng còn hàng và biến động giá trên Shopee / Lazada / Tiki
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng trình kiểm soát Watchdog"
              className="rounded-full p-2 text-[#7A6E63] hover:bg-[#EBE7DF]/60 hover:text-[#35302C] cursor-pointer"
            >
              <X className="size-5" />
            </button>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EBE7DF] bg-white p-4">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#35302C] cursor-pointer">
              <input
                type="checkbox"
                checked={autoHideBroken}
                onChange={(e) => setAutoHideBroken(e.target.checked)}
                className="rounded border-stone-300 text-[#6C896F]"
              />
              <span>Tự động ẩn khỏi danh mục nếu phát hiện Link hỏng (404) hoặc Hết hàng</span>
            </label>

            <button
              type="button"
              disabled={scanning}
              onClick={() => void handleRunWatchdog(autoHideBroken)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#6C896F] px-4 py-2.5 text-xs font-bold text-white shadow-2xs hover:opacity-95 disabled:opacity-50 cursor-pointer active:scale-95"
            >
              <RefreshCw className={`size-4 ${scanning ? "animate-spin" : ""}`} />
              <span>{scanning ? "Đang quét liên kết & đối soát giá..." : "Bắt đầu quét ngay"}</span>
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-[#FEE2E2] p-3 text-xs font-semibold text-[#DC2626]"
            >
              {error}
            </div>
          )}

          {/* Progress & Summary */}
          {(scanning || summary) && (
            <div className="rounded-2xl border border-[#EBE7DF] bg-white p-4 space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-[#35302C]">
                  <span className="flex items-center gap-1.5">
                    <Activity className="size-3.5 text-[#6C896F]" />
                    {scanning
                      ? `Đang kiểm tra ${totalActiveItems} sản phẩm đang hiển thị...`
                      : `Đã xác minh ${checkedCount}/${attemptedCount || checkedCount}${
                          pendingCount > 0 ? `, ${pendingCount} chờ` : ""
                        }`}
                  </span>
                  <span>{scanning ? "78%" : "100%"}</span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#F5F2EB] overflow-hidden">
                  <div
                    className={`h-full bg-[#6C896F] transition-all duration-500 ${
                      scanning ? "w-3/4 animate-pulse" : "w-full"
                    }`}
                  />
                </div>
              </div>

              {summary && (
                <div
                  className={`grid grid-cols-2 ${
                    summary.rateLimitedCount > 0 ? "sm:grid-cols-5" : "sm:grid-cols-4"
                  } gap-2.5 text-xs`}
                >
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-emerald-800">
                    <div className="font-bold text-base">{displayedHealthyCount}</div>
                    <div>🟢 Hợp lệ & Ổn định</div>
                  </div>
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 text-amber-800">
                    <div className="font-bold text-base">{summary.priceDriftCount}</div>
                    <div>🟡 Biến động giá</div>
                  </div>
                  <div className="rounded-xl bg-orange-50 border border-orange-200 p-2.5 text-orange-800">
                    <div className="font-bold text-base">{summary.outOfStockCount}</div>
                    <div>🟠 Hết hàng</div>
                  </div>
                  <div className="rounded-xl bg-rose-50 border border-rose-200 p-2.5 text-rose-800">
                    <div className="font-bold text-base">{summary.linkBrokenCount}</div>
                    <div>🔴 Link hỏng (404)</div>
                  </div>
                  {summary.rateLimitedCount > 0 && (
                    <div className="rounded-xl bg-stone-100 border border-stone-300 p-2.5 text-stone-800">
                      <div className="font-bold text-base">{summary.rateLimitedCount}</div>
                      <div>⏳ Tạm chặn / Chờ xác minh</div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Actionable Results */}
          {summary && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#7A6E63]">
                Danh sách biến động giá / cảnh báo ({actionableItems.length})
              </h3>

              {actionableItems.length === 0 ? (
                (summary?.rateLimitedCount ?? 0) > 0 ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs font-semibold text-amber-900 flex items-center gap-2">
                    <AlertTriangle className="size-4 text-amber-600" />
                    <span>Không có liên kết lỗi/biến động giá, nhưng có {summary?.rateLimitedCount} liên kết chưa thể xác minh do giới hạn mạng/máy chủ sàn.</span>
                  </div>
                ) : checkedCount > 0 ? (
                  <div className="rounded-xl border border-emerald-200 bg-[#EBF0EC] p-4 text-xs font-semibold text-[#2F4F33] flex items-center gap-2">
                    <CheckCircle2 className="size-4 text-[#6C896F]" />
                    <span>Tất cả liên kết đã kiểm tra đều hoạt động tốt và ổn định giá!</span>
                  </div>
                ) : null
              ) : (
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {actionableItems.map((item) => {
                    const status = String(
                      item.apiHealthStatus || item.linkHealthStatus || item.healthStatus || "OK"
                    ).toUpperCase();
                    const isLinkBroken = status === "LINK_BROKEN";
                    const isOutOfStock = status === "OUT_OF_STOCK";
                    const isPriceDrift = Boolean(item.priceDriftDetected) || status === "PRICE_DRIFT";
                    const isRateLimited =
                      Boolean(item.rateLimited) || String(item.checkNote || "").includes("RATE_LIMITED");

                    const pctValue =
                      item.priceChangePercent != null
                        ? item.priceChangePercent
                        : item.previousPriceVnd &&
                            item.currentPriceVnd &&
                            item.previousPriceVnd > 0
                          ? Math.round(
                              ((item.currentPriceVnd - item.previousPriceVnd) /
                                item.previousPriceVnd) *
                                100 *
                                10
                            ) / 10
                          : null;
                    const pctSign = pctValue != null && pctValue > 0 ? "+" : "";
                    const productUrl = (item.originalUrl || item.affiliateUrl || "").trim();
                    const wasAutoHidden =
                      (isLinkBroken || isOutOfStock) &&
                      (Boolean(item.autoUnpublished) || lastRunAutoHide || item.isActive === false);

                    return (
                      <div
                        key={item.catalogItemId}
                        className="rounded-xl border border-[#EBE7DF] bg-white p-3.5 flex flex-wrap items-start justify-between gap-3"
                      >
                        <div className="space-y-1.5 flex-1 min-w-0">
                          {/* Tên sản phẩm + Badge trạng thái rõ ràng */}
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-xs sm:text-sm text-[#35302C]">
                              {item.title}
                            </span>

                            {isLinkBroken && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 border border-rose-300 px-2.5 py-0.5 text-[11px] font-bold text-rose-800">
                                <XCircle className="size-3" />
                                <span>Link hỏng (404)</span>
                              </span>
                            )}

                            {isOutOfStock && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 border border-orange-300 px-2.5 py-0.5 text-[11px] font-bold text-orange-800">
                                <AlertTriangle className="size-3" />
                                <span>Hết hàng</span>
                              </span>
                            )}

                            {isPriceDrift && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                                <AlertTriangle className="size-3" />
                                <span>
                                  Biến động giá{" "}
                                  {pctValue != null ? `(${pctSign}${pctValue}%)` : ""}
                                </span>
                              </span>
                            )}

                            {isRateLimited && !isLinkBroken && !isOutOfStock && !isPriceDrift && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 border border-stone-300 px-2.5 py-0.5 text-[11px] font-bold text-stone-700">
                                <Clock className="size-3" />
                                <span>Tạm chặn kết nối</span>
                              </span>
                            )}

                            {wasAutoHidden && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 border border-stone-200 px-2 py-0.5 text-[10px] font-semibold text-stone-600">
                                <EyeOff className="size-2.5" />
                                <span>Đã tự động ẩn khỏi danh mục</span>
                              </span>
                            )}
                          </div>

                          {/* Đường dẫn URL sản phẩm rút gọn mở tab mới */}
                          {productUrl && (
                            <div>
                              <a
                                href={productUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-mono text-[#6C896F] hover:text-[#4F6852] hover:underline break-all"
                                title={productUrl}
                              >
                                <span>{formatShortUrl(productUrl)}</span>
                                <ExternalLink className="size-3 shrink-0" />
                              </a>
                            </div>
                          )}

                          {/* Chi tiết nguyên nhân / biến động giá */}
                          {isPriceDrift ? (
                            <div className="flex items-center gap-2 text-xs text-amber-800 font-medium">
                              <AlertTriangle className="size-3.5 text-[#D97706] shrink-0" />
                              <span>
                                🟡 BIẾN ĐỘNG GIÁ:{" "}
                                {item.previousPriceVnd && (
                                  <span className="line-through opacity-75 mr-1">
                                    {item.previousPriceVnd.toLocaleString("vi-VN")}đ
                                  </span>
                                )}
                                ➔{" "}
                                <strong>
                                  {(item.currentPriceVnd || 0).toLocaleString("vi-VN")}đ
                                </strong>
                                {pctValue != null && (
                                  <span className="ml-1.5 text-[11px] font-bold">
                                    ({pctSign}{pctValue}%)
                                  </span>
                                )}
                              </span>
                            </div>
                          ) : isLinkBroken || isOutOfStock ? (
                            <div className="flex items-center gap-1.5 text-xs text-[#DC2626] font-semibold">
                              <XCircle className="size-3.5 shrink-0" />
                              <span>
                                🔴 {isOutOfStock ? "HẾT HÀNG (Out of stock)" : "LINK HỎNG (404)"}:{" "}
                                {item.checkNote ||
                                  (isOutOfStock
                                    ? "Sản phẩm đã hết hàng hoặc ngừng kinh doanh trên sàn"
                                    : "HTTP 404 (Liên kết không khả dụng hoặc đã gỡ)")}
                                {wasAutoHidden ? " — Đã tự động ẩn khỏi danh mục" : ""}
                              </span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 text-xs text-stone-600 font-medium">
                              <Clock className="size-3.5 shrink-0" />
                              <span>
                                ⏳ Sàn TMĐT tạm giới hạn truy cập (Rate-limited) — Giữ nguyên trạng thái hiển thị, chờ lần quét kế tiếp.
                              </span>
                            </div>
                          )}
                        </div>

                        {(isLinkBroken || isOutOfStock) && !wasAutoHidden && (
                          <button
                            type="button"
                            onClick={() => void handleHideSingle(item)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#FEE2E2] border border-rose-200 px-3 py-1.5 text-xs font-bold text-[#DC2626] hover:bg-rose-200/70 cursor-pointer shrink-0"
                          >
                            <EyeOff className="size-3.5" />
                            <span>Ẩn ngay khỏi danh mục</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end pt-2 border-t border-[#EBE7DF]">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#35302C] px-5 py-2 text-xs font-bold text-white cursor-pointer"
            >
              <Check className="size-3.5" />
              <span>Hoàn tất</span>
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
