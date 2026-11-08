"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Sparkles,
  X,
  ArrowLeft,
  ArrowRight,
  Gift,
  Link2,
  Check,
  Copy,
  Plus,
  ExternalLink,
  AlertCircle,
} from "lucide-react";

export type QuizAgeGroup = "UNDER_18" | "AGE_18_25" | "AGE_26_35" | "AGE_36_50" | "OVER_50";
export type QuizLifestyle =
  | "TECH_MODERN"
  | "WELLNESS_ORGANIC"
  | "FASHION_BEAUTY"
  | "HOME_DECOR"
  | "BOOK_ART"
  | "MINIMAL_PRACTICAL";
export type QuizBudgetRange = "UNDER_300K" | "FROM_300K_TO_1M" | "OVER_1M" | "FLEXIBLE";
export type QuizNearestOccasion =
  | "BIRTHDAY"
  | "ANNIVERSARY"
  | "WOMEN_DAY"
  | "VALENTINE"
  | "TET_HOLIDAY"
  | "THANK_YOU";

export interface QuizRecommendationItem {
  catalogItemId: string;
  title: string;
  description?: string | null;
  imageUrl?: string | null;
  platform: string;
  provider?: string | null;
  priceEstimateVnd?: number | null;
  priceRange?: string | null;
  matchScore: number;
  matchReason?: string;
}

export interface GiftFinderQuizModalProps {
  isOpen: boolean;
  onClose: () => void;
  relativeId: string;
  relativeName: string;
  onQuizCompleted?: (result: {
    preferencesSummary: string;
    addedTags: string[];
    recommendations: QuizRecommendationItem[];
  }) => void;
}

const AGE_OPTIONS: Array<{ value: QuizAgeGroup; label: string; desc: string; icon: string }> = [
  { value: "AGE_18_25", label: "Gen Z (18 - 25 tuổi)", desc: "Trẻ trung, bắt trend, yêu trải nghiệm mới", icon: "✨" },
  { value: "AGE_26_35", label: "Người trẻ (26 - 35 tuổi)", desc: "Hiện đại, tinh tế, cân bằng công việc & cuộc sống", icon: "💼" },
  { value: "AGE_36_50", label: "Trưởng thành (36 - 50 tuổi)", desc: "Sâu sắc, coi trọng chất lượng & gia đình", icon: "🌿" },
  { value: "OVER_50", label: "Bậc trung niên & Lớn tuổi (50+)", desc: "Ưu tiên sức khỏe, sự ấm áp & truyền thống", icon: "🍵" },
  { value: "UNDER_18", label: "Nhỏ tuổi (Dưới 18)", desc: "Năng động, học tập, sáng tạo", icon: "🎈" },
];

const LIFESTYLE_OPTIONS: Array<{ value: QuizLifestyle; label: string; desc: string; icon: string }> = [
  { value: "WELLNESS_ORGANIC", label: "Sức khỏe & Thảo mộc", desc: "Thích trà hoa, nến thơm, tinh dầu, chăm sóc sức khỏe", icon: "🌸" },
  { value: "TECH_MODERN", label: "Hiện đại & Đam mê công nghệ", desc: "Phụ kiện thông minh, tai nghe, đồ điện tử tiện ích", icon: "💻" },
  { value: "FASHION_BEAUTY", label: "Thời trang & Làm đẹp", desc: "Mỹ phẩm, nước hoa, trang sức, phụ kiện thanh lịch", icon: "💄" },
  { value: "HOME_DECOR", label: "Yêu bếp & Ấm áp gia đình", desc: "Gốm sứ, đồ decor nhà cửa, dụng cụ bếp tinh tế", icon: "🏡" },
  { value: "BOOK_ART", label: "Đọc sách & Nghệ thuật", desc: "Sách hay, sổ tay, thủ công, góc làm việc cảm hứng", icon: "📚" },
  { value: "MINIMAL_PRACTICAL", label: "Tối giản & Thiết thực", desc: "Bình giữ nhiệt, ví da, vật dụng hữu ích mỗi ngày", icon: "🎯" },
];

const BUDGET_OPTIONS: Array<{ value: QuizBudgetRange; label: string; desc: string; icon: string }> = [
  { value: "UNDER_300K", label: "Dưới 300.000đ", desc: "Nhỏ xinh, tinh tế, nặng tình cảm", icon: "🌱" },
  { value: "FROM_300K_TO_1M", label: "300.000đ - 1.000.000đ", desc: "Phổ biến, chỉn chu cho hầu hết các dịp", icon: "🎁" },
  { value: "OVER_1M", label: "Trên 1.000.000đ", desc: "Cao cấp, sang trọng cho dịp đặc biệt", icon: "💎" },
  { value: "FLEXIBLE", label: "Linh hoạt theo độ hợp gu", desc: "Miễn là món quà thật sự chạm đúng sở thích", icon: "🌟" },
];

const OCCASION_OPTIONS: Array<{ value: QuizNearestOccasion; label: string; desc: string; icon: string }> = [
  { value: "BIRTHDAY", label: "Sinh nhật", desc: "Mừng tuổi mới rạng rỡ riêng tư", icon: "🎂" },
  { value: "ANNIVERSARY", label: "Kỷ niệm tình yêu / Ngày cưới", desc: "Hâm nóng tình cảm và kỷ niệm chung", icon: "💝" },
  { value: "WOMEN_DAY", label: "Ngày Phụ nữ (8/3, 20/10)", desc: "Tôn vinh và chiều chuộng phái đẹp", icon: "🌷" },
  { value: "VALENTINE", label: "Valentine 14/2", desc: "Ngọt ngào, lãng mạn dành cho người thương", icon: "🍫" },
  { value: "TET_HOLIDAY", label: "Lễ Tết & Sum vầy", desc: "Quà biếu trang trọng, ấm cúng đầu năm", icon: "🧧" },
  { value: "THANK_YOU", label: "Cảm ơn / Bất ngờ ngày thường", desc: "Món quà nhỏ không cần lý do", icon: "💌" },
];

export function GiftFinderQuizModal({
  isOpen,
  onClose,
  relativeId,
  relativeName,
  onQuizCompleted,
}: GiftFinderQuizModalProps) {
  const reduceMotion = useReducedMotion();
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [ageGroup, setAgeGroup] = useState<QuizAgeGroup>("AGE_26_35");
  const [lifestyle, setLifestyle] = useState<QuizLifestyle>("WELLNESS_ORGANIC");
  const [budgetRange, setBudgetRange] = useState<QuizBudgetRange>("FROM_300K_TO_1M");
  const [nearestOccasion, setNearestOccasion] = useState<QuizNearestOccasion>("BIRTHDAY");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [preferencesSummary, setPreferencesSummary] = useState("");
  const [addedTags, setAddedTags] = useState<string[]>([]);
  const [recommendations, setRecommendations] = useState<QuizRecommendationItem[]>([]);

  // Saving ideas & generating wishlist link
  const [savedItemIds, setSavedItemIds] = useState<Record<string, boolean>>({});
  const [savingAll, setSavingAll] = useState(false);
  const [creatingWishlist, setCreatingWishlist] = useState(false);
  const [wishlistUrl, setWishlistUrl] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setError("");
      setWishlistUrl("");
      setCopiedLink(false);
      setSavedItemIds({});
    }
  }, [isOpen, relativeId]);

  if (!isOpen) return null;

  async function handleSubmitQuiz(finalOccasion = nearestOccasion) {
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`/api/relationships/${relativeId}/quiz`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ageGroup,
          lifestyle,
          budgetRange,
          nearestOccasion: finalOccasion,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error?.message || data.message || "Không thể chấm điểm gợi ý quà lúc này.");
      }

      const recs: QuizRecommendationItem[] = Array.isArray(data.recommendations) ? data.recommendations : [];
      setRecommendations(recs);
      setPreferencesSummary(data.preferencesSummary || "");
      setAddedTags(Array.isArray(data.addedTags) ? data.addedTags : []);
      setStep(5);
      onQuizCompleted?.({
        preferencesSummary: data.preferencesSummary || "",
        addedTags: Array.isArray(data.addedTags) ? data.addedTags : [],
        recommendations: recs,
      });
    } catch (err: any) {
      setError(err?.message || "Lỗi kết nối khi phân tích sở thích.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveSingleGift(item: QuizRecommendationItem) {
    if (savedItemIds[item.catalogItemId]) return;
    try {
      const occLabel =
        OCCASION_OPTIONS.find((o) => o.value === nearestOccasion)?.label || "Sinh nhật";
      const res = await fetch("/api/gift-items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relativeIds: [relativeId],
          catalogItemId: item.catalogItemId,
          giftName: item.title,
          directProductUrl: `/go/${item.catalogItemId}`,
          imageUrl: item.imageUrl || null,
          targetOccasion: occLabel,
          notes: JSON.stringify({
            source: item.provider || item.platform || "Catalog",
            price: item.priceEstimateVnd ? `${item.priceEstimateVnd.toLocaleString("vi-VN")}đ` : undefined,
          }),
        }),
      });
      if (res.ok) {
        setSavedItemIds((prev) => ({ ...prev, [item.catalogItemId]: true }));
      }
    } catch {
      // ignore
    }
  }

  async function handleSaveAllRecommendations() {
    if (savingAll || recommendations.length === 0) return;
    setSavingAll(true);
    try {
      for (const item of recommendations.slice(0, 6)) {
        if (!savedItemIds[item.catalogItemId]) {
          await handleSaveSingleGift(item);
        }
      }
    } finally {
      setSavingAll(false);
    }
  }

  async function handleCreateWishlistLink() {
    if (creatingWishlist || recommendations.length === 0) return;
    setCreatingWishlist(true);
    setError("");
    try {
      const occLabel =
        OCCASION_OPTIONS.find((o) => o.value === nearestOccasion)?.label || "Sinh nhật";
      const candidateItemIds = recommendations.map((r) => r.catalogItemId);
      const res = await fetch(`/api/relationships/${relativeId}/wishlist-link`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidateItemIds,
          occasionLabel: occLabel,
          expiresInDays: 30,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error?.message || data.message || "Không thể tạo Wishlist Link.");
      }

      const rawPath = data.shareUrl || `/wishlist/${data.token}`;
      const fullUrl =
        typeof window !== "undefined" && rawPath.startsWith("/")
          ? `${window.location.origin}${rawPath}`
          : rawPath;
      setWishlistUrl(fullUrl);
      try {
        await navigator.clipboard.writeText(fullUrl);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 3000);
      } catch {
        // ignore
      }
    } catch (err: any) {
      setError(err?.message || "Không thể tạo Wishlist Link.");
    } finally {
      setCreatingWishlist(false);
    }
  }

  async function handleCopyWishlistLink() {
    if (!wishlistUrl) return;
    try {
      await navigator.clipboard.writeText(wishlistUrl);
    } catch {
      // ignore
    }
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  }

  const progressPercent = step === 5 ? 100 : (step / 4) * 100;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-stone-900/40 backdrop-blur-sm">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduceMotion ? undefined : { opacity: 0, y: 16 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="gift-finder-quiz-title"
          className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-3xl bg-[#FAF9F6] border border-[#EBE7DF] shadow-2xl p-5 sm:p-7 text-[#35302C] space-y-5"
        >
          {/* Mobile Handle */}
          <div className="w-12 h-1.5 bg-stone-300 rounded-full mx-auto mb-1 sm:hidden" />

          {/* Header */}
          <div className="flex items-start justify-between gap-4 border-b border-[#EBE7DF] pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex size-8 items-center justify-center rounded-xl bg-[#FDF2EE] text-[#C86D51]">
                  <Sparkles className="size-4" />
                </span>
                <h2
                  id="gift-finder-quiz-title"
                  className="font-serif text-lg sm:text-xl font-bold uppercase tracking-wide text-[#35302C]"
                >
                  KHẢO SÁT GU SỞ THÍCH CỦA {relativeName}
                </h2>
              </div>
              <p className="mt-1 text-xs sm:text-sm text-[#7A6E63]">
                4 câu hỏi nhanh 1 phút giúp AI lọc chính xác món quà chạm đúng cảm xúc
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng khảo sát sở thích"
              className="rounded-full p-2 text-[#7A6E63] hover:bg-[#EBE7DF]/60 hover:text-[#35302C] cursor-pointer"
            >
              <X className="size-5" />
            </button>
          </div>

          {/* Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-[#7A6E63]">
              <span>{step < 5 ? `Tiến độ: Câu ${step}/4` : "Hoàn tất khảo sát 4/4"}</span>
              <span>{Math.round(progressPercent)}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#EBE7DF] overflow-hidden">
              <div
                className="h-full bg-[#6C896F] transition-all duration-300 rounded-full"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-rose-200 bg-[#FEE2E2] p-3 text-xs text-[#DC2626]"
            >
              <AlertCircle className="size-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Step 1: Age Group */}
          {step === 1 && (
            <div className="space-y-4">
              <h3 className="text-sm sm:text-base font-bold uppercase tracking-wide text-[#35302C]">
                CÂU 1: ĐỘ TUỔI / NHÓM THẾ HỆ CỦA {relativeName} LÀ GÌ?
              </h3>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {AGE_OPTIONS.map((opt) => {
                  const selected = ageGroup === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setAgeGroup(opt.value);
                        setStep(2);
                      }}
                      className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer active:scale-95 ${
                        selected
                          ? "border-[#6C896F] bg-[#EBF0EC] text-[#2F4F33] ring-2 ring-[#6C896F]/20"
                          : "border-[#EBE7DF] bg-white hover:bg-[#F5F2EB]/70"
                      }`}
                    >
                      <div className="text-sm font-bold text-[#35302C]">
                        {opt.icon} {opt.label}
                      </div>
                      <p className="mt-1 text-xs text-[#7A6E63]">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#6C896F] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  <span>Tiếp tục</span>
                  <ArrowRight className="size-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Step 2: Lifestyle */}
          {step === 2 && (
            <div className="space-y-4">
              <h3 className="text-sm sm:text-base font-bold uppercase tracking-wide text-[#35302C]">
                CÂU 2: PHONG CÁCH SỐNG & GU THƯỜNG NGÀY CỦA {relativeName}?
              </h3>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {LIFESTYLE_OPTIONS.map((opt) => {
                  const selected = lifestyle === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setLifestyle(opt.value);
                        setStep(3);
                      }}
                      className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer active:scale-95 ${
                        selected
                          ? "border-[#6C896F] bg-[#EBF0EC] text-[#2F4F33] ring-2 ring-[#6C896F]/20"
                          : "border-[#EBE7DF] bg-white hover:bg-[#F5F2EB]/70"
                      }`}
                    >
                      <div className="text-sm font-bold text-[#35302C]">
                        {opt.icon} {opt.label}
                      </div>
                      <p className="mt-1 text-xs text-[#7A6E63]">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#EBE7DF] bg-white px-3.5 py-2 text-xs font-semibold text-[#35302C] cursor-pointer"
                >
                  <ArrowLeft className="size-3.5" />
                  <span>Quay lại</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#6C896F] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  <span>Tiếp tục</span>
                  <ArrowRight className="size-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Step 3: Budget */}
          {step === 3 && (
            <div className="space-y-4">
              <h3 className="text-sm sm:text-base font-bold uppercase tracking-wide text-[#35302C]">
                CÂU 3: MỨC NGÂN SÁCH DỰ KIẾN CHO MÓN QUÀ?
              </h3>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {BUDGET_OPTIONS.map((opt) => {
                  const selected = budgetRange === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setBudgetRange(opt.value);
                        setStep(4);
                      }}
                      className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer active:scale-95 ${
                        selected
                          ? "border-[#6C896F] bg-[#EBF0EC] text-[#2F4F33] ring-2 ring-[#6C896F]/20"
                          : "border-[#EBE7DF] bg-white hover:bg-[#F5F2EB]/70"
                      }`}
                    >
                      <div className="text-sm font-bold text-[#35302C]">
                        {opt.icon} {opt.label}
                      </div>
                      <p className="mt-1 text-xs text-[#7A6E63]">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#EBE7DF] bg-white px-3.5 py-2 text-xs font-semibold text-[#35302C] cursor-pointer"
                >
                  <ArrowLeft className="size-3.5" />
                  <span>Quay lại</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#6C896F] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  <span>Tiếp tục</span>
                  <ArrowRight className="size-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Step 4: Nearest Occasion */}
          {step === 4 && (
            <div className="space-y-4">
              <h3 className="text-sm sm:text-base font-bold uppercase tracking-wide text-[#35302C]">
                CÂU 4: DỊP TẶNG QUÀ GẦN NHẤT SẮP TỚI?
              </h3>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {OCCASION_OPTIONS.map((opt) => {
                  const selected = nearestOccasion === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={submitting}
                      onClick={() => {
                        setNearestOccasion(opt.value);
                        void handleSubmitQuiz(opt.value);
                      }}
                      className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer active:scale-95 ${
                        selected
                          ? "border-[#6C896F] bg-[#EBF0EC] text-[#2F4F33] ring-2 ring-[#6C896F]/20"
                          : "border-[#EBE7DF] bg-white hover:bg-[#F5F2EB]/70"
                      }`}
                    >
                      <div className="text-sm font-bold text-[#35302C]">
                        {opt.icon} {opt.label}
                      </div>
                      <p className="mt-1 text-xs text-[#7A6E63]">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#EBE7DF] bg-white px-3.5 py-2 text-xs font-semibold text-[#35302C] cursor-pointer"
                >
                  <ArrowLeft className="size-3.5" />
                  <span>Quay lại</span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSubmitQuiz(nearestOccasion)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#6C896F] px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:opacity-95 disabled:opacity-50 cursor-pointer"
                >
                  <Sparkles className="size-4" />
                  <span>{submitting ? "Đang tìm quà hợp gu..." : "Xem gợi ý quà"}</span>
                </button>
              </div>
            </div>
          )}

          {/* Step 5: Results & Wishlist Link */}
          {step === 5 && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-emerald-200 bg-[#EBF0EC]/80 p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#2F4F33]">
                    🎉 Đã cập nhật sở thích & tìm thấy {recommendations.length} món quà hợp gu {relativeName}
                  </span>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-xs font-semibold text-[#6C896F] hover:underline cursor-pointer"
                  >
                    Làm lại Quiz
                  </button>
                </div>
                {preferencesSummary && (
                  <p className="text-xs text-[#35302C] font-medium">{preferencesSummary}</p>
                )}
                {addedTags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {addedTags.map((t) => (
                      <span
                        key={t}
                        className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#6C896F] border border-emerald-200"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Affiliate Disclosure Banner */}
              <div className="rounded-2xl border border-amber-200/80 bg-amber-50/75 px-3.5 py-2.5 text-[11px] text-[#35302C] leading-relaxed">
                ℹ️ <strong>Minh bạch tiếp thị liên kết:</strong> Liên kết tiếp thị liên kết — Memoha có thể nhận hoa hồng từ đối tác khi bạn mua qua liên kết này mà không làm tăng giá mua của bạn.{" "}
                <Link
                  href="/terms#affiliate"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[#C86D51] underline underline-offset-2 hover:opacity-85"
                >
                  Tìm hiểu thêm ↗
                </Link>
              </div>

              {/* Recommendations List */}
              {recommendations.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#EBE7DF] p-6 text-center text-xs text-[#7A6E63]">
                  Hiện chưa có sản phẩm nào khớp trong danh mục. Hãy bổ sung thêm sản phẩm ở trang Catalog.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                  {recommendations.map((item, idx) => {
                    const isSaved = Boolean(savedItemIds[item.catalogItemId]);
                    return (
                      <div
                        key={item.catalogItemId}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-[#EBE7DF] bg-white p-3 shadow-2xs"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {item.imageUrl ? (
                            <img
                              src={item.imageUrl}
                              alt={item.title}
                              className="size-14 rounded-xl object-cover shrink-0 border border-[#EBE7DF]"
                            />
                          ) : (
                            <div className="size-14 rounded-xl bg-[#FDF2EE] text-[#C86D51] flex items-center justify-center shrink-0">
                              <Gift className="size-5" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="rounded-full bg-[#EBF0EC] px-2 py-0.5 text-[10px] font-bold text-[#2F4F33]">
                                {item.matchScore}% match
                              </span>
                              <span className="text-[11px] text-[#7A6E63]">
                                {item.provider || item.platform}
                              </span>
                            </div>
                            <h4 className="mt-0.5 text-xs sm:text-sm font-bold text-[#35302C] truncate">
                              {idx + 1}. {item.title}
                            </h4>
                            <p className="text-[11px] text-[#7A6E63] truncate">
                              {item.priceEstimateVnd
                                ? `${item.priceEstimateVnd.toLocaleString("vi-VN")}đ · `
                                : ""}
                              {item.matchReason || "Phù hợp sở thích người nhận"}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={isSaved}
                            onClick={() => void handleSaveSingleGift(item)}
                            className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                              isSaved
                                ? "bg-[#EBF0EC] text-[#2F4F33]"
                                : "border border-[#EBE7DF] bg-[#FAF9F6] text-[#35302C] hover:bg-[#F5F2EB]"
                            }`}
                          >
                            {isSaved ? (
                              <>
                                <Check className="size-3.5 text-[#6C896F]" />
                                <span>Đã lưu</span>
                              </>
                            ) : (
                              <>
                                <Plus className="size-3.5" />
                                <span>Lưu ý tưởng</span>
                              </>
                            )}
                          </button>
                          <a
                            href={`/go/${item.catalogItemId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-xl border border-[#EBE7DF] px-2.5 py-1.5 text-[11px] font-medium text-[#7A6E63] hover:text-[#35302C]"
                            title="Liên kết tiếp thị (Affiliate) — Chuyển đến sàn TMĐT đối tác, không tăng giá mua của bạn"
                          >
                            <span>Liên kết tiếp thị</span>
                            <ExternalLink className="size-3.5" />
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Wishlist Share Box */}
              {wishlistUrl && (
                <div className="rounded-2xl border border-[#C86D51]/30 bg-[#FDF2EE] p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#C86D51]">
                      🔗 Đã tạo Wishlist Link (Ẩn 100% giá tiền & link mua hàng):
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={wishlistUrl}
                      aria-label="Đường dẫn Wishlist ẩn giá"
                      className="flex-1 rounded-xl border border-[#C86D51]/30 bg-white px-3 py-2 text-xs font-mono text-[#35302C]"
                    />
                    <button
                      type="button"
                      onClick={() => void handleCopyWishlistLink()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#C86D51] px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                    >
                      {copiedLink ? (
                        <>
                          <Check className="size-3.5" />
                          <span>Đã chép!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="size-3.5" />
                          <span>Sao chép Link</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-[11px] text-[#7A6E63]">
                    Gửi đường dẫn này qua Zalo/Messenger để {relativeName} tự tích chọn món quà yêu thích mà không lộ giá tiền.
                  </p>
                </div>
              )}

              {/* Bottom CTA Actions */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-2 border-t border-[#EBE7DF]">
                <button
                  type="button"
                  disabled={creatingWishlist || recommendations.length === 0}
                  onClick={() => void handleCreateWishlistLink()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#C86D51] px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:opacity-95 disabled:opacity-50 transition-all cursor-pointer active:scale-95"
                >
                  <Link2 className="size-4" />
                  <span>
                    {creatingWishlist
                      ? "Đang tạo link..."
                      : `Tạo Wishlist Link (Ẩn giá) để ${relativeName} tự chọn`}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={savingAll || recommendations.length === 0}
                  onClick={() => void handleSaveAllRecommendations()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#6C896F] px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:opacity-95 disabled:opacity-50 transition-all cursor-pointer active:scale-95"
                >
                  <Plus className="size-4" />
                  <span>{savingAll ? "Đang lưu..." : "Lưu tất cả vào Kho Ý Tưởng"}</span>
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
