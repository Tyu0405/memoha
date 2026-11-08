"use client";

import { useEffect, useState } from "react";
import {
  Bell,
  AlertTriangle,
  Sparkles,
  Check,
  Gift,
  ShoppingBag,
  Copy,
  X,
  ExternalLink,
  Plus,
  Flame,
} from "lucide-react";

export type EscalationStage = "EARLY_14_DAYS" | "MID_7_DAYS" | "LAST_1_DAY";
export type EscalationStageCode = "STAGE_14D" | "STAGE_7D" | "STAGE_1D";

export interface EscalationCandidateGift {
  id: string;
  catalogItemId?: string;
  title: string;
  priceVnd?: number | null;
  priceRange?: string | null;
  imageUrl?: string | null;
  affiliateUrl?: string | null;
  platform: string;
  provider?: string | null;
  isOfficial?: boolean;
  campaignBadge?: {
    campaignId: string;
    title: string;
    occasionCode?: string;
    boostScore?: number;
    boostWeight?: number;
  } | null;
}

export interface EscalationBannerEvent {
  stageLogId?: string;
  eventId: string;
  title: string;
  occasion?: string;
  eventDate: string; // ISO YYYY-MM-DD
  daysLeft: number;
  daysUntil?: number;
  stageCode?: EscalationStageCode;
  stage?: EscalationStage;
  requiresAction?: boolean;
  relative: {
    id: string;
    relativeId?: string;
    name: string;
    relationshipType: string;
    avatarUrl?: string;
  };
  giftStatus: "NONE" | "IDEA" | "PREPARING" | "PURCHASED" | "DELIVERED";
  activeGiftTitle?: string | null;
  ideaGifts?: Array<{
    giftId: string;
    itemId?: string;
    title: string;
    status: string;
    source?: string;
  }>;
  candidateGifts?: EscalationCandidateGift[];
  quickGreetingSnippet?: string | null;
}

export interface GiftEscalationBannerProps {
  event?: EscalationBannerEvent;
  events?: EscalationBannerEvent[];
  autoFetch?: boolean;
  onOpenGreetingStudio?: (eventId: string, relativeId: string, occasion?: string, relativeName?: string) => void;
  onQuickSaveIdea?: (gift: EscalationCandidateGift, event: EscalationBannerEvent) => Promise<void>;
  onCommitGiftStatus?: (eventId: string, newStatus: "PURCHASED" | "PREPARING", event: EscalationBannerEvent) => Promise<void>;
  onChooseOtherGift?: (event: EscalationBannerEvent) => void;
}

const formatPrice = (vnd?: number | null) =>
  typeof vnd === "number" && vnd > 0 ? `${vnd.toLocaleString("vi-VN")}đ` : "Quà tinh tuyển";

function resolveStage(ev: EscalationBannerEvent): EscalationStage {
  if (ev.stage) return ev.stage;
  if (ev.stageCode === "STAGE_14D") return "EARLY_14_DAYS";
  if (ev.stageCode === "STAGE_7D") return "MID_7_DAYS";
  if (ev.stageCode === "STAGE_1D") return "LAST_1_DAY";
  const d = ev.daysLeft ?? ev.daysUntil ?? 14;
  if (d <= 1) return "LAST_1_DAY";
  if (d <= 7) return "MID_7_DAYS";
  return "EARLY_14_DAYS";
}

export function GiftEscalationBanner({
  event: singleEvent,
  events: providedEvents,
  autoFetch = false,
  onOpenGreetingStudio,
  onQuickSaveIdea,
  onCommitGiftStatus,
  onChooseOtherGift,
}: GiftEscalationBannerProps) {
  const [fetchedItems, setFetchedItems] = useState<EscalationBannerEvent[]>([]);
  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>({});
  const [savingGiftIds, setSavingGiftIds] = useState<Record<string, boolean>>({});
  const [savedGiftIds, setSavedGiftIds] = useState<Record<string, boolean>>({});
  const [committingIds, setCommittingIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!autoFetch && (singleEvent || (providedEvents && providedEvents.length > 0))) return;
    let active = true;
    fetch("/api/reminders/escalation?maxDays=14")
      .then((res) => (res.ok ? res.json() : { items: [] }))
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data.items)) {
          setFetchedItems(data.items);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [autoFetch, singleEvent, providedEvents]);

  const rawList: EscalationBannerEvent[] = singleEvent
    ? [singleEvent]
    : providedEvents && providedEvents.length > 0
    ? providedEvents
    : fetchedItems;

  const visibleList = rawList.filter((ev) => {
    const key = ev.stageLogId || `${ev.eventId}-${ev.relative?.id || ""}`;
    if (dismissedIds[key]) return false;
    const stage = resolveStage(ev);
    // BR-2.2 / AC-2.3: Skip 7-day urgent warning if gift is already PURCHASED or DELIVERED (unless requiresAction explicitly true)
    if (
      stage === "MID_7_DAYS" &&
      ev.requiresAction === false &&
      (ev.giftStatus === "PURCHASED" || ev.giftStatus === "DELIVERED" || ev.giftStatus === "PREPARING")
    ) {
      return false;
    }
    return true;
  });

  if (visibleList.length === 0) return null;

  async function handleSaveCandidate(gift: EscalationCandidateGift, ev: EscalationBannerEvent) {
    const gId = gift.catalogItemId || gift.id;
    if (savingGiftIds[gId] || savedGiftIds[gId]) return;
    setSavingGiftIds((prev) => ({ ...prev, [gId]: true }));
    try {
      if (onQuickSaveIdea) {
        await onQuickSaveIdea(gift, ev);
      } else {
        const relId = ev.relative?.relativeId || ev.relative?.id;
        if (relId) {
          await fetch("/api/gift-items", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              relativeIds: [relId],
              eventIds: ev.eventId ? [ev.eventId] : [],
              catalogItemId: gId,
              giftName: gift.title,
              directProductUrl: gift.affiliateUrl || `/go/${gId}`,
              imageUrl: gift.imageUrl || null,
              targetOccasion: ev.occasion || ev.title,
              notes: JSON.stringify({
                source: gift.provider || gift.platform || "Catalog",
                price: gift.priceVnd ? `${gift.priceVnd.toLocaleString("vi-VN")}đ` : undefined,
              }),
            }),
          });
        }
      }
      setSavedGiftIds((prev) => ({ ...prev, [gId]: true }));
    } finally {
      setSavingGiftIds((prev) => ({ ...prev, [gId]: false }));
    }
  }

  async function handleCommitStatus(ev: EscalationBannerEvent, status: "PURCHASED" | "PREPARING") {
    const key = ev.eventId || ev.stageLogId || "default";
    if (committingIds[key]) return;
    setCommittingIds((prev) => ({ ...prev, [key]: true }));
    try {
      if (onCommitGiftStatus) {
        await onCommitGiftStatus(ev.eventId, status, ev);
      }
      setFetchedItems((prev) =>
        prev.map((item) =>
          item.eventId === ev.eventId
            ? { ...item, giftStatus: status, requiresAction: false }
            : item
        )
      );
    } finally {
      setCommittingIds((prev) => ({ ...prev, [key]: false }));
    }
  }

  async function handleCopyQuickSnippet(ev: EscalationBannerEvent) {
    const text =
      ev.quickGreetingSnippet ||
      `Chúc mừng ${ev.occasion || ev.title} ${ev.relative?.name || ""}! Chúc bạn luôn tràn ngập niềm vui, sức khỏe và hạnh phúc!`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }
    const key = ev.eventId || ev.stageLogId || "copy";
    setCopiedId(key);
    setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 2500);
  }

  return (
    <div className="space-y-4 my-4" role="region" aria-label="Chuỗi nhắc chuẩn bị quà 14-7-1 ngày">
      {visibleList.map((ev) => {
        const key = ev.stageLogId || `${ev.eventId}-${ev.relative?.id || ""}`;
        const stage = resolveStage(ev);
        const daysLeft = ev.daysLeft ?? ev.daysUntil ?? (stage === "EARLY_14_DAYS" ? 14 : stage === "MID_7_DAYS" ? 7 : 1);
        const relId = ev.relative?.relativeId || ev.relative?.id || "";
        const relName = ev.relative?.name || "Người thương";
        const dateParts = (ev.eventDate || "").slice(0, 10).split("-");
        const shortDate = dateParts.length === 3 ? `${dateParts[2]}/${dateParts[1]}` : ev.eventDate;

        const is7DayAlert =
          stage === "MID_7_DAYS" && (ev.giftStatus === "NONE" || ev.giftStatus === "IDEA");

        return (
          <div
            key={key}
            className={`rounded-2xl border p-4 sm:p-5 transition-all shadow-2xs ${
              is7DayAlert
                ? "border-amber-300 bg-[#FEF3C7]/45 text-[#35302C]"
                : "border-[#EBE7DF] bg-[#F5F2EB] text-[#35302C]"
            }`}
          >
            {/* Header Row */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {stage === "MID_7_DAYS" ? (
                  <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#D97706] animate-bounce">
                    <AlertTriangle className="size-4" />
                  </span>
                ) : stage === "LAST_1_DAY" ? (
                  <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#FDF2EE] text-[#C86D51]">
                    <Sparkles className="size-4" />
                  </span>
                ) : (
                  <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#EBF0EC] text-[#6C896F]">
                    <Bell className="size-4" />
                  </span>
                )}

                <div>
                  <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wide text-[#35302C]">
                    {stage === "EARLY_14_DAYS" &&
                      `🔔 CHUẨN BỊ QUÀ: ${ev.title} (CÒN ${daysLeft} NGÀY${shortDate ? ` - ${shortDate}` : ""})`}
                    {stage === "MID_7_DAYS" &&
                      `⚠️ CẢNH BÁO TIẾN ĐỘ: ${ev.title} (CHỈ CÒN ${daysLeft} NGÀY${shortDate ? ` - ${shortDate}` : ""})`}
                    {stage === "LAST_1_DAY" &&
                      `🎉 SỰ KIỆN SẮP DIỄN RA: ${ev.title} (${daysLeft === 0 ? "HÔM NAY" : `CÒN ${daysLeft} NGÀY`}${
                        shortDate ? ` - ${shortDate}` : ""
                      })`}
                  </h3>
                  <p className="text-xs text-[#7A6E63]">
                    Người nhận: <strong className="text-[#35302C]">{relName}</strong>{" "}
                    {ev.relative?.relationshipType ? `(${ev.relative.relationshipType})` : ""}
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="Đóng nhắc nhở"
                onClick={() => setDismissedIds((prev) => ({ ...prev, [key]: true }))}
                className="rounded-full p-1.5 text-[#7A6E63] hover:bg-black/5 hover:text-[#35302C] cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* 3-Stage Escalation Track */}
            <div className="my-4 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-0 bg-white/80 rounded-xl p-3 border border-[#EBE7DF]">
              {/* Node 1: 14 days */}
              <div className="flex items-center gap-2">
                <span
                  className={`size-6 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                    stage === "EARLY_14_DAYS"
                      ? "bg-[#35302C] text-white ring-4 ring-[#6C896F]/20"
                      : "bg-[#6C896F] text-white"
                  }`}
                >
                  {stage === "EARLY_14_DAYS" ? "14" : <Check className="size-3.5" />}
                </span>
                <span
                  className={`text-xs ${
                    stage === "EARLY_14_DAYS" ? "font-bold text-[#35302C]" : "font-medium text-[#6C896F]"
                  }`}
                >
                  14 ngày: Gợi ý quà sớm
                </span>
              </div>

              <div
                className={`hidden sm:block flex-1 h-0.5 mx-3 ${
                  stage === "MID_7_DAYS" || stage === "LAST_1_DAY" ? "bg-[#6C896F]" : "bg-[#E2DBD0]"
                }`}
              />

              {/* Node 2: 7 days */}
              <div className="flex items-center gap-2">
                <span
                  className={`size-6 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                    stage === "MID_7_DAYS"
                      ? "bg-[#D97706] text-white ring-4 ring-[#D97706]/25"
                      : stage === "LAST_1_DAY"
                      ? "bg-[#6C896F] text-white"
                      : "border border-[#D1C9BF] bg-white text-[#7A6E63]"
                  }`}
                >
                  {stage === "LAST_1_DAY" ? <Check className="size-3.5" /> : "7"}
                </span>
                <span
                  className={`text-xs ${
                    stage === "MID_7_DAYS"
                      ? "font-bold text-[#D97706]"
                      : stage === "LAST_1_DAY"
                      ? "font-medium text-[#6C896F]"
                      : "text-[#7A6E63]"
                  }`}
                >
                  7 ngày: {stage === "MID_7_DAYS" ? "CẦN CHỐT QUÀ" : "Chốt chuẩn bị"}
                </span>
              </div>

              <div
                className={`hidden sm:block flex-1 h-0.5 mx-3 ${
                  stage === "LAST_1_DAY" ? "bg-[#6C896F]" : "bg-[#E2DBD0]"
                }`}
              />

              {/* Node 3: 1 day */}
              <div className="flex items-center gap-2">
                <span
                  className={`size-6 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                    stage === "LAST_1_DAY"
                      ? "bg-[#C86D51] text-white ring-4 ring-[#C86D51]/25"
                      : "border border-[#D1C9BF] bg-white text-[#7A6E63]"
                  }`}
                >
                  1
                </span>
                <span
                  className={`text-xs ${
                    stage === "LAST_1_DAY" ? "font-bold text-[#C86D51]" : "text-[#7A6E63]"
                  }`}
                >
                  1 ngày: Trao lời chúc
                </span>
              </div>
            </div>

            {/* Stage Body */}
            {stage === "EARLY_14_DAYS" && (
              <div className="space-y-3">
                <p className="text-xs sm:text-sm text-[#35302C]">
                  💡 Thời điểm vàng để đặt hàng trực tuyến kịp đóng gói và vận chuyển thong thả cho{" "}
                  <strong>{relName}</strong>:
                </p>

                {ev.candidateGifts && ev.candidateGifts.length > 0 ? (
                  <div className="grid gap-3 sm:grid-cols-3">
                    {ev.candidateGifts.slice(0, 3).map((gift) => {
                      const gId = gift.catalogItemId || gift.id;
                      const isSaved = Boolean(savedGiftIds[gId]);
                      const isSaving = Boolean(savingGiftIds[gId]);

                      return (
                        <div
                          key={gId}
                          className="flex flex-col justify-between rounded-xl border border-[#EBE7DF] bg-white p-3 shadow-2xs"
                        >
                          <div>
                            <div className="flex items-start gap-2.5">
                              {gift.imageUrl ? (
                                <img
                                  src={gift.imageUrl}
                                  alt={gift.title}
                                  loading="lazy"
                                  className="size-14 rounded-lg object-cover shrink-0 border border-[#EBE7DF]"
                                />
                              ) : (
                                <div className="size-14 rounded-lg bg-[#FDF2EE] text-[#C86D51] flex items-center justify-center shrink-0">
                                  <Gift className="size-5" />
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                {gift.campaignBadge && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF2EE] px-2 py-0.5 text-[10px] font-bold text-[#C86D51] mb-1">
                                    <Flame className="size-2.5" />
                                    {gift.campaignBadge.title}
                                  </span>
                                )}
                                <h4 className="text-xs font-bold text-[#35302C] line-clamp-2">
                                  {gift.title}
                                </h4>
                                <p className="mt-0.5 text-[11px] text-[#7A6E63]">
                                  <span className="font-semibold text-[#C86D51]">
                                    {formatPrice(gift.priceVnd)}
                                  </span>{" "}
                                  · {gift.provider || gift.platform}
                                </p>
                              </div>
                            </div>
                          </div>

                          <div className="mt-2.5 pt-2 border-t border-[#EBE7DF]/70 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              disabled={isSaved || isSaving}
                              onClick={() => void handleSaveCandidate(gift, ev)}
                              className={`flex-1 inline-flex items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer active:scale-95 ${
                                isSaved
                                  ? "bg-[#EBF0EC] text-[#2F4F33] cursor-default"
                                  : "bg-[#6C896F] text-white hover:opacity-90"
                              }`}
                            >
                              {isSaved ? (
                                <>
                                  <Check className="size-3.5" />
                                  <span>Đã lưu</span>
                                </>
                              ) : (
                                <>
                                  <Plus className="size-3.5" />
                                  <span>{isSaving ? "Đang lưu..." : "Lưu vào Ý tưởng"}</span>
                                </>
                              )}
                            </button>
                            <a
                              href={gift.affiliateUrl || `/go/${gId}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Xem trên sàn"
                              className="rounded-lg border border-[#EBE7DF] p-1.5 text-[#7A6E63] hover:text-[#35302C] hover:bg-[#FAF9F6]"
                            >
                              <ExternalLink className="size-3.5" />
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-[#7A6E63] italic">
                    Hãy chọn sớm món quà phù hợp từ kho gợi ý để kịp chuẩn bị chu đáo.
                  </p>
                )}
              </div>
            )}

            {stage === "MID_7_DAYS" && (
              <div className="space-y-3">
                <p className="text-xs sm:text-sm font-medium text-[#35302C]">
                  {ev.giftStatus === "NONE"
                    ? `❗ Sự kiện của ${relName} chỉ còn ${daysLeft} ngày nữa nhưng chưa có món quà nào được chọn!`
                    : `❗ Món quà cho ${relName} vẫn đang ở trạng thái "Ý TƯỞNG" — Hãy chốt đơn ngay để quà về kịp ngày:`}
                </p>

                {ev.ideaGifts && ev.ideaGifts.length > 0 ? (
                  <ul className="space-y-1.5 rounded-xl bg-white/90 p-3 border border-amber-200/80 text-xs">
                    {ev.ideaGifts.map((ig) => (
                      <li key={ig.giftId} className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#35302C]">• {ig.title}</span>
                        <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-bold text-[#D97706]">
                          Ý tưởng chờ chốt
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : ev.activeGiftTitle ? (
                  <div className="rounded-xl bg-white/90 p-3 border border-amber-200/80 text-xs flex items-center justify-between">
                    <span className="font-semibold text-[#35302C]">• {ev.activeGiftTitle}</span>
                    <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-bold text-[#D97706]">
                      Đang cân nhắc
                    </span>
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={Boolean(committingIds[ev.eventId || key])}
                    onClick={() => void handleCommitStatus(ev, "PURCHASED")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#6C896F] px-3.5 py-2 text-xs font-bold text-white shadow-2xs hover:opacity-95 transition-all cursor-pointer active:scale-95"
                  >
                    <ShoppingBag className="size-3.5" />
                    <span>Đã mua / Đã đặt hàng xong</span>
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(committingIds[ev.eventId || key])}
                    onClick={() => void handleCommitStatus(ev, "PREPARING")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#D97706] px-3.5 py-2 text-xs font-bold text-white shadow-2xs hover:opacity-95 transition-all cursor-pointer active:scale-95"
                  >
                    <Gift className="size-3.5" />
                    <span>Chốt chuẩn bị ngay</span>
                  </button>

                  {onChooseOtherGift && (
                    <button
                      type="button"
                      onClick={() => onChooseOtherGift(ev)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#EBE7DF] bg-white px-3.5 py-2 text-xs font-semibold text-[#35302C] hover:bg-[#FAF9F6] cursor-pointer"
                    >
                      <span>Đổi / Chọn quà khác</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {stage === "LAST_1_DAY" && (
              <div className="space-y-3">
                {ev.activeGiftTitle && (
                  <p className="text-xs font-semibold text-[#2F4F33] bg-[#EBF0EC] inline-block px-3 py-1 rounded-full">
                    🎁 Quà chuẩn bị: &ldquo;{ev.activeGiftTitle}&rdquo;
                  </p>
                )}

                <div className="rounded-xl border border-[#EBE7DF] bg-white p-3.5 space-y-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#7A6E63]">
                    💌 Gợi ý lời chúc trao tay cho {relName}:
                  </span>
                  <p className="text-xs sm:text-sm font-serif italic text-[#35302C] leading-relaxed">
                    &ldquo;
                    {ev.quickGreetingSnippet ||
                      `Nhân dịp ${ev.occasion || ev.title}, chúc ${relName} luôn dồi dào sức khỏe, rạng rỡ niềm vui và ngập tràn hạnh phúc!`}
                    &rdquo;
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenGreetingStudio?.(ev.eventId, relId, ev.occasion || ev.title, relName)
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#6C896F] px-4 py-2 text-xs font-bold text-white shadow-2xs hover:opacity-95 transition-all cursor-pointer active:scale-95"
                  >
                    <Sparkles className="size-3.5" />
                    <span>Mở Trợ lý Lời chúc (3 gợi ý)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCopyQuickSnippet(ev)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#EBE7DF] bg-white px-3.5 py-2 text-xs font-semibold text-[#35302C] hover:bg-[#FAF9F6] cursor-pointer active:scale-95"
                  >
                    {copiedId === (ev.eventId || ev.stageLogId || "copy") ? (
                      <>
                        <Check className="size-3.5 text-[#6C896F]" />
                        <span>Đã chép lời chúc!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="size-3.5 text-[#7A6E63]" />
                        <span>Sao chép nhanh</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
