"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import {
  Sparkles,
  Gift,
  MapPin,
  Check,
  ChevronRight,
  ChevronLeft,
  Calendar,
  AlertTriangle,
  ExternalLink,
  Copy,
  CheckCircle2,
  Lock,
  Compass,
  ArrowRight,
  ShieldCheck,
  Heart,
  Share2,
} from "lucide-react";
import {
  QuizAgeGroup,
  QuizLifestyle,
  QuizBudgetRange,
  QuizNearestOccasion,
  QuizRecommendationItem,
} from "../../features/relationships/gift-quiz-types.ts";
import { RecommendedPlaceItem } from "../../features/places/types.ts";

const TABOO_OPTIONS = [
  { id: "do_ngot", label: "🚫 Không ăn/ngửi được đồ ngọt / Béo ngậy" },
  { id: "hai_san", label: "🚫 Dị ứng hải sản / Đồ tanh" },
  { id: "long_thu", label: "🚫 Dị ứng lông thú / Thú bông" },
  { id: "nuoc_hoa_nong", label: "🚫 Không dùng nước hoa nồng gắt" },
  { id: "son_canh_sen", label: "🚫 Không thích son màu hồng cánh sen" },
  { id: "ca_phe", label: "🚫 Không uống cà phê / Mất ngủ" },
  { id: "trang_suc_xi_ma", label: "🚫 Không đeo đồ trang sức xi mạ (dễ ngứa da)" },
];

export function PublicQuizWizard() {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [targetAge, setTargetAge] = useState<QuizAgeGroup>("AGE_18_25");
  const [styleVibe, setStyleVibe] = useState<QuizLifestyle>("FASHION_BEAUTY");
  const [budgetTier, setBudgetTier] = useState<QuizBudgetRange>("FROM_300K_TO_1M");
  const [occasionContext, setOccasionContext] = useState<QuizNearestOccasion>("BIRTHDAY");
  const [city, setCity] = useState("Hà Nội");

  // Optional recipient details
  const [recipientName, setRecipientName] = useState("");
  const [dateType, setDateType] = useState<"BIRTHDAY" | "ANNIVERSARY">("BIRTHDAY");
  const [calendarMode, setCalendarMode] = useState<"SOLAR" | "LUNAR">("SOLAR");
  const [dateMonth, setDateMonth] = useState<number>(new Date().getMonth() + 1);
  const [dateDay, setDateDay] = useState<number>(new Date().getDate());

  // Taboos
  const [selectedTaboos, setSelectedTaboos] = useState<string[]>([]);
  const [noTaboos, setNoTaboos] = useState(false);

  // Consent for public processing
  const [processingConsent, setProcessingConsent] = useState(true);

  // Results
  const [resultGifts, setResultGifts] = useState<QuizRecommendationItem[]>([]);
  const [resultPlaces, setResultPlaces] = useState<RecommendedPlaceItem[]>([]);
  const [encodedDraft, setEncodedDraft] = useState("");
  const [browserHandoff, setBrowserHandoff] = useState<any>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [copiedLink, setCopiedLink] = useState(false);

  // Dual Explicit CTA Consents (Default UNCHECKED per Law)
  const [consentReminders, setConsentReminders] = useState(false);
  const [consentAffiliate, setConsentAffiliate] = useState(false);
  const [claimLoading, setClaimLoading] = useState(false);
  const [claimSuccess, setClaimSuccess] = useState<string | null>(null);

  // Check URL draft token on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const draftFromUrl = params.get("d");
    if (draftFromUrl) {
      setEncodedDraft(draftFromUrl);
    }
  }, []);

  // Handle Taboo Toggle
  const toggleTaboo = (tabooId: string) => {
    setNoTaboos(false);
    setSelectedTaboos((prev) =>
      prev.includes(tabooId) ? prev.filter((id) => id !== tabooId) : [...prev, tabooId]
    );
  };

  const handleSelectNoTaboos = () => {
    setNoTaboos(true);
    setSelectedTaboos([]);
  };

  // Submit Quiz
  const handleSubmitQuiz = async () => {
    if (!processingConsent) {
      setError("Vui lòng xác nhận đồng ý xử lý tạm thời để nhận gợi ý cứu nguy.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const payload: any = {
        ageGroup: targetAge,
        lifestyle: styleVibe,
        budgetRange: budgetTier,
        nearestOccasion: occasionContext,
        tabooTags: noTaboos ? [] : selectedTaboos,
        city: city || undefined,
        processingConsentAccepted: true,
        isAtLeast16: true,
        policyVersion: "2026-11-v1",
      };

      if (recipientName.trim()) {
        payload.recipient = {
          displayName: recipientName.trim(),
          thirdPartyDataAttested: true,
          birthday:
            dateType === "BIRTHDAY"
              ? { calendar: calendarMode, month: dateMonth, day: dateDay }
              : undefined,
        };
        if (dateType === "ANNIVERSARY") {
          payload.anniversary = {
            calendar: calendarMode,
            month: dateMonth,
            day: dateDay,
          };
        }
      }

      const res = await fetch("/api/public/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Không thể tải gợi ý quà tặng.");
      }

      setResultGifts(data.gifts || []);
      setResultPlaces(data.places || []);
      setEncodedDraft(data.encodedDraft || "");
      setBrowserHandoff(data.browserHandoff || null);
      setWarnings(data.warnings || []);
      setStep(6); // Step 6 = Result view

      // Save draft to localStorage
      try {
        localStorage.setItem(
          "memoha_cuubo_draft",
          JSON.stringify({
            draft: data.encodedDraft,
            recipientName: recipientName.trim(),
            savedAt: Date.now(),
          })
        );
      } catch {}
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  // Handle Dual CTA Continuation
  const handleClaim = async (mode: "REMINDERS_AND_AFFILIATE" | "REMINDERS_ONLY") => {
    if (!consentReminders && mode === "REMINDERS_ONLY") {
      setError("Vui lòng tích chọn đồng ý nhận email nhắc lịch để Memoha có thể gửi thông báo.");
      return;
    }
    if ((!consentReminders || !consentAffiliate) && mode === "REMINDERS_AND_AFFILIATE") {
      setError("Vui lòng tích chọn cả 2 mục để kích hoạt trọn gói nhắc lịch và nhận gợi ý quà.");
      return;
    }

    setClaimLoading(true);
    setError(null);

    try {
      const claimPayload = {
        draft: encodedDraft,
        ctaMode: mode,
        consents: {
          serviceReminders: true,
          affiliateEmail: mode === "REMINDERS_AND_AFFILIATE",
          affiliatePersonalization: mode === "REMINDERS_AND_AFFILIATE",
          policyVersion: "2026-11-v1",
          isAtLeast16: true,
          termsAccepted: true,
          privacyAccepted: true,
        },
      };

      const res = await fetch("/api/public/quiz/claim", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: window.location.origin,
        },
        body: JSON.stringify(claimPayload),
      });

      const data = await res.json();

      if (res.status === 401) {
        // Guest user -> store state and redirect to register/login
        const returnUrl = `/cuu-bo?d=${encodeURIComponent(encodedDraft)}&claim=1`;
        window.location.assign(`/register?returnTo=${encodeURIComponent(returnUrl)}`);
        return;
      }

      if (!res.ok) {
        throw new Error(data.error?.message || "Không thể lưu hồ sơ nhắc lịch.");
      }

      setClaimSuccess("Đã lưu hồ sơ thành công! Memoha sẽ đồng hành nhắc lịch chu đáo cho bạn.");
      setTimeout(() => {
        window.location.assign(data.nextPath || "/relationships");
      }, 1500);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setClaimLoading(false);
    }
  };

  const copyShareLink = () => {
    if (typeof window === "undefined") return;
    const shareUrl = `${window.location.origin}/cuu-bo?d=${encodeURIComponent(encodedDraft)}`;
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 3000);
    });
  };

  return (
    <div className="min-h-screen bg-cream text-espresso py-8 px-4 sm:px-6">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Brand header */}
        <div className="text-center space-y-2">
          <Link href="/" className="inline-flex items-center gap-2">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-terracotta text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </span>
            <span className="font-heading text-2xl font-bold tracking-tight text-espresso">
              Memoha Cứu Bồ
            </span>
          </Link>
          <p className="text-xs sm:text-sm text-stone-600">
            Trắc nghiệm 5 chạm · 10 giây có ngay Top 3 Quà Cứu Nguy &amp; Điểm Hẹn Chuẩn Gu
          </p>
        </div>

        {error && (
          <div className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs sm:text-sm text-rose-900 shadow-2xs">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
            <button type="button" onClick={() => setError(null)} className="text-rose-700">
              ✕
            </button>
          </div>
        )}

        {/* PROGRESS INDICATOR (Steps 1 to 5) */}
        {step <= 5 && (
          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between text-xs font-semibold text-stone-500 mb-2">
              <span>Chạm {step}/5</span>
              <span>
                {step === 1 && "Độ tuổi"}
                {step === 2 && "Phong cách"}
                {step === 3 && "Ngân sách"}
                {step === 4 && "Dịp tặng"}
                {step === 5 && "Kiêng kỵ"}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-stone-100 overflow-hidden">
              <div
                className="h-full bg-terracotta transition-all duration-300 rounded-full"
                style={{ width: `${(step / 5) * 100}%` }}
              />
            </div>
          </div>
        )}

        {/* =====================================================================
            STEP 1: AGE GROUP
        ===================================================================== */}
        {step === 1 && (
          <div className="rounded-3xl border border-stone-200 bg-white p-6 sm:p-8 shadow-xs space-y-6 animate-in fade-in">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-terracotta">Bước 1/5</span>
              <h2 className="font-heading text-xl sm:text-2xl font-bold text-stone-900">
                🌸 Người ấy đang ở độ tuổi nào?
              </h2>
              <p className="text-xs text-stone-500">
                Memoha gợi ý quà theo đúng lứa tuổi và tâm lý của nàng.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { value: "AGE_18_25", label: "🎒 18 – 22 tuổi", desc: "Sinh viên, trẻ trung, yêu đời, thích sự dễ thương & bắt trend" },
                { value: "AGE_26_35", label: "💼 23 – 26 tuổi", desc: "Mới đi làm, năng động, thích quà thiết thực & tinh tế" },
                { value: "AGE_36_50", label: "👠 27 – 32 tuổi", desc: "Thanh lịch, tự chủ, chú trọng chất lượng & trải nghiệm" },
                { value: "OVER_50", label: "👑 Trên 32 tuổi", desc: "Trưởng thành, sâu sắc, đề cao sự chu đáo & sức khỏe" },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setTargetAge(opt.value as QuizAgeGroup);
                    setTimeout(() => setStep(2), 180);
                  }}
                  className={`flex flex-col text-left p-4 rounded-2xl border transition-all duration-200 ${
                    targetAge === opt.value
                      ? "border-terracotta bg-orange-50/50 shadow-xs ring-2 ring-terracotta/20"
                      : "border-stone-200 hover:border-stone-300 hover:bg-stone-50"
                  }`}
                >
                  <span className="font-heading text-sm font-bold text-stone-900">{opt.label}</span>
                  <span className="mt-1 text-xs text-stone-500 leading-relaxed">{opt.desc}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* =====================================================================
            STEP 2: STYLE VIBE
        ===================================================================== */}
        {step === 2 && (
          <div className="rounded-3xl border border-stone-200 bg-white p-6 sm:p-8 shadow-xs space-y-6 animate-in fade-in">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-terracotta">Bước 2/5</span>
              <h2 className="font-heading text-xl sm:text-2xl font-bold text-stone-900">
                ✨ Phong cách &amp; Gu thường ngày của cô ấy?
              </h2>
              <p className="text-xs text-stone-500">
                Chọn phong cách gần gũi nhất với sở thích thường ngày của nàng.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { value: "FASHION_BEAUTY", label: "🌿 Nàng thơ / Dịu dàng", desc: "Váy hoa, mùi thơm ngọt nhẹ, trà hoa, sen đá" },
                { value: "MINIMAL_PRACTICAL", label: "💼 Hiện đại / Công sở", desc: "Tối giản, thanh lịch, cốc giữ nhiệt, sổ tay da" },
                { value: "BOOK_ART", label: "🎨 Cá tính / Nghệ thuật", desc: "Độc lạ, đồ thủ công (handmade), máy ảnh film, nến thơm" },
                { value: "ACTIVE_SPORT", label: "🏋️ Năng động / Healthy", desc: "Thể thao, du lịch, đồ uống healthy, chăm da tự nhiên" },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setStyleVibe(opt.value as QuizLifestyle);
                    setTimeout(() => setStep(3), 180);
                  }}
                  className={`flex flex-col text-left p-4 rounded-2xl border transition-all duration-200 ${
                    styleVibe === opt.value
                      ? "border-terracotta bg-orange-50/50 shadow-xs ring-2 ring-terracotta/20"
                      : "border-stone-200 hover:border-stone-300 hover:bg-stone-50"
                  }`}
                >
                  <span className="font-heading text-sm font-bold text-stone-900">{opt.label}</span>
                  <span className="mt-1 text-xs text-stone-500 leading-relaxed">{opt.desc}</span>
                </button>
              ))}
            </div>

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-stone-500 hover:text-stone-900"
              >
                <ChevronLeft className="h-4 w-4" /> Quay lại
              </button>
            </div>
          </div>
        )}

        {/* =====================================================================
            STEP 3: BUDGET TIER
        ===================================================================== */}
        {step === 3 && (
          <div className="rounded-3xl border border-stone-200 bg-white p-6 sm:p-8 shadow-xs space-y-6 animate-in fade-in">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-terracotta">Bước 3/5</span>
              <h2 className="font-heading text-xl sm:text-2xl font-bold text-stone-900">
                💰 Mức ngân sách bạn cảm thấy thoải mái nhất?
              </h2>
              <p className="text-xs text-stone-500">
                Mọi món quà ở từng tầm giá đều có giá trị tinh thần trọn vẹn.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { value: "UNDER_300K", label: "🌱 Hạt dẻ (< 300.000đ)", desc: "Món quà nhỏ xinh, ý nghĩa tinh thần lớn" },
                { value: "FROM_300K_TO_1M", label: "🌷 Vừa vặn (300k – 800k)", desc: "Mức phổ biến nhất, nhiều lựa chọn chất lượng" },
                { value: "OVER_1M", label: "🎁 Chu đáo (800k – 2.000.000đ)", desc: "Mỹ phẩm chính hãng, phụ kiện thời trang cao cấp" },
                { value: "FLEXIBLE", label: "💎 Sang trọng (> 2.000.000đ)", desc: "Nước hoa hàng hiệu, trang sức bạc/vàng, set quà đặc biệt" },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setBudgetTier(opt.value as QuizBudgetRange);
                    setTimeout(() => setStep(4), 180);
                  }}
                  className={`flex flex-col text-left p-4 rounded-2xl border transition-all duration-200 ${
                    budgetTier === opt.value
                      ? "border-terracotta bg-orange-50/50 shadow-xs ring-2 ring-terracotta/20"
                      : "border-stone-200 hover:border-stone-300 hover:bg-stone-50"
                  }`}
                >
                  <span className="font-heading text-sm font-bold text-stone-900">{opt.label}</span>
                  <span className="mt-1 text-xs text-stone-500 leading-relaxed">{opt.desc}</span>
                </button>
              ))}
            </div>

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-stone-500 hover:text-stone-900"
              >
                <ChevronLeft className="h-4 w-4" /> Quay lại
              </button>
            </div>
          </div>
        )}

        {/* =====================================================================
            STEP 4: OCCASION & OPTIONAL PROFILE
        ===================================================================== */}
        {step === 4 && (
          <div className="rounded-3xl border border-stone-200 bg-white p-6 sm:p-8 shadow-xs space-y-6 animate-in fade-in">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-terracotta">Bước 4/5</span>
              <h2 className="font-heading text-xl sm:text-2xl font-bold text-stone-900">
                🎈 Dịp gì mà bạn đang cần chuẩn bị vậy?
              </h2>
              <p className="text-xs text-stone-500">
                Memoha gợi ý món quà phù hợp nhất với ý nghĩa của ngày này.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {[
                { value: "BIRTHDAY", label: "🎂 Sinh nhật cô ấy" },
                { value: "ANNIVERSARY", label: "💖 Kỷ niệm ngày yêu/cưới" },
                { value: "WOMEN_DAY", label: "💐 Ngày lễ (8/3, 20/10...)" },
                { value: "SURPRISE", label: "🌿 Ngày bình thường làm nàng vui" },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setOccasionContext(opt.value as QuizNearestOccasion)}
                  className={`p-3 rounded-2xl border text-xs font-semibold transition ${
                    occasionContext === opt.value
                      ? "border-terracotta bg-orange-50 text-terracotta ring-1 ring-terracotta"
                      : "border-stone-200 hover:border-stone-300 bg-white text-stone-800"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Optional Progressive Enrichment */}
            <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50/50 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-700">
                  🌱 Thông tin cá nhân hóa (Không bắt buộc)
                </span>
                <span className="text-[10px] text-stone-400">Tự động điền khi lưu nhắc lịch</span>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                  Tên thân mật của cô ấy
                </label>
                <input
                  type="text"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Ví dụ: Bé Heo, Em Thư, Mèo Mun..."
                  className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-terracotta/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                    Ngày đặc biệt (Sinh nhật / Kỷ niệm)
                  </label>
                  <div className="flex items-center gap-2">
                    <select
                      value={dateDay}
                      onChange={(e) => setDateDay(Number(e.target.value))}
                      className="rounded-xl border border-stone-200 bg-white px-2 py-1.5 text-xs"
                    >
                      {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                        <option key={d} value={d}>
                          Ngày {d}
                        </option>
                      ))}
                    </select>
                    <select
                      value={dateMonth}
                      onChange={(e) => setDateMonth(Number(e.target.value))}
                      className="rounded-xl border border-stone-200 bg-white px-2 py-1.5 text-xs"
                    >
                      {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                        <option key={m} value={m}>
                          Tháng {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                    Hệ lịch &amp; Thành phố
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCalendarMode(calendarMode === "SOLAR" ? "LUNAR" : "SOLAR")}
                      className="rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700"
                    >
                      {calendarMode === "SOLAR" ? "☀️ Dương lịch" : "🌙 Âm lịch"}
                    </button>
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="rounded-xl border border-stone-200 bg-white px-2 py-1.5 text-xs"
                    >
                      <option value="Hà Nội">Hà Nội</option>
                      <option value="TP. Hồ Chí Minh">TP. Hồ Chí Minh</option>
                      <option value="Đà Nẵng">Đà Nẵng</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-stone-500 hover:text-stone-900"
              >
                <ChevronLeft className="h-4 w-4" /> Quay lại
              </button>

              <button
                type="button"
                onClick={() => setStep(5)}
                className="inline-flex items-center gap-1.5 rounded-full bg-terracotta px-6 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-[#ea6a30] transition"
              >
                Tiếp tục chọn kiêng kỵ
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* =====================================================================
            STEP 5: TABOO CHIPS & CONSENT
        ===================================================================== */}
        {step === 5 && (
          <div className="rounded-3xl border border-stone-200 bg-white p-6 sm:p-8 shadow-xs space-y-6 animate-in fade-in">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-terracotta">Bước 5/5</span>
              <h2 className="font-heading text-xl sm:text-2xl font-bold text-stone-900">
                ⚠️ Có điều gì cô ấy đặc biệt KHÔNG THÍCH hoặc BỊ DỊ ỨNG không?
              </h2>
              <p className="text-xs text-stone-600 leading-relaxed">
                Memoha sẽ tự động <strong>LOẠI BỎ 100%</strong> các gợi ý dính phải những món này, giúp bạn an tâm tuyệt đối không lo tặng nhầm.
              </p>
            </div>

            {/* Special rescue chip */}
            <div>
              <button
                type="button"
                onClick={handleSelectNoTaboos}
                className={`w-full p-3.5 rounded-2xl border text-xs font-bold transition flex items-center justify-center gap-2 ${
                  noTaboos
                    ? "border-emerald-600 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-500/20"
                    : "border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100"
                }`}
              >
                <Sparkles className="h-4 w-4 text-emerald-600" />
                ✨ Cô ấy dễ tính, không kiêng kỵ gì cả
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                Hoặc chọn một/nhiều điều nàng kiêng kỵ:
              </p>
              <div className="flex flex-wrap gap-2">
                {TABOO_OPTIONS.map((t) => {
                  const isChecked = selectedTaboos.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleTaboo(t.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-medium border transition ${
                        isChecked
                          ? "border-rose-400 bg-rose-50 text-rose-900 font-semibold shadow-2xs"
                          : "border-stone-200 bg-white text-stone-700 hover:border-stone-300"
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Notice / Processing Consent */}
            <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-3.5 text-xs text-stone-700">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  required
                  checked={processingConsent}
                  onChange={(e) => setProcessingConsent(e.target.checked)}
                  className="mt-0.5 rounded border-stone-300 text-terracotta focus:ring-terracotta"
                />
                <span className="leading-relaxed">
                  Tôi đồng ý để Memoha xử lý tạm thời các câu trả lời trên để xuất ra kết quả gợi ý cứu nguy (không lưu tài khoản cho tới khi bạn chủ động đăng ký).
                </span>
              </label>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(4)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-stone-500 hover:text-stone-900"
              >
                <ChevronLeft className="h-4 w-4" /> Quay lại
              </button>

              <button
                type="button"
                disabled={loading || !processingConsent}
                onClick={handleSubmitQuiz}
                className="inline-flex items-center gap-2 rounded-full bg-terracotta px-6 py-3 text-xs sm:text-sm font-bold text-white shadow-md hover:bg-[#ea6a30] transition disabled:opacity-50"
              >
                {loading ? (
                  "Đang mở hộp quà..."
                ) : (
                  <>
                    <Gift className="h-4 w-4" />
                    🎁 Mở Hộp Quà &amp; Địa Điểm Cứu Nguy Cho Bạn ✨
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* =====================================================================
            STEP 6: RESULTS SCREEN (Top 3 Gifts + Top 3 Places + Dual CTA)
        ===================================================================== */}
        {step === 6 && (
          <div className="space-y-8 animate-in fade-in">
            {/* Header Result */}
            <div className="rounded-3xl border border-amber-200 bg-amber-50/60 p-6 sm:p-8 text-center space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
                <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                Kết quả cứu bồ 10 giây đã sẵn sàng!
              </span>
              <h2 className="font-heading text-2xl sm:text-3xl font-bold text-stone-900">
                Gợi ý riêng cho {recipientName ? `cô ấy (${recipientName})` : "người thương của bạn"}
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 max-w-lg mx-auto">
                Memoha đã kết hợp phong cách của nàng và loại trừ 100% điều kiêng kỵ bạn đã chọn.
              </p>
            </div>

            {warnings.length > 0 && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                ⚠️ {warnings.join(" ")}
              </div>
            )}

            {/* PART 1: TOP 3 GIFTS */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-lg font-bold text-stone-900 flex items-center gap-2">
                  <Gift className="h-5 w-5 text-terracotta" />
                  Top 3 Món Quà Cứu Nguy
                </h3>
                <span className="text-xs text-stone-400">Chọn lọc chuẩn gu</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {resultGifts.map((gift, idx) => (
                  <div
                    key={gift.catalogItemId || idx}
                    className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs hover:shadow-xs transition"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-1">
                        <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-terracotta">
                          Top #{idx + 1}
                        </span>
                        <span className="text-[10px] text-stone-400">Có liên kết tiếp thị</span>
                      </div>

                      <h4 className="font-heading text-sm font-bold text-stone-900 leading-snug">
                        {gift.title}
                      </h4>

                      {gift.priceEstimateVnd && (
                        <p className="text-xs font-semibold text-emerald-800">
                          {gift.priceEstimateVnd.toLocaleString("vi-VN")}đ
                        </p>
                      )}

                      {gift.matchReason && (
                        <p className="rounded-xl bg-stone-50 p-2 text-[11px] text-stone-700 leading-relaxed border border-stone-100">
                          💡 {gift.matchReason}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-stone-100">
                      <a
                        href={gift.outboundUrl || `/go/gift/${gift.catalogItemId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-stone-900 py-2 text-xs font-semibold text-white hover:bg-stone-800 transition"
                      >
                        Xem món quà này
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* PART 2: TOP 3 PLACES */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-lg font-bold text-stone-900 flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-emerald-700" />
                  Top 3 Điểm Hẹn Hò &amp; Ăn Tối Vibe Ấm Áp
                </h3>
                <span className="text-xs text-stone-400">Đã trừ kiêng kỵ</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {resultPlaces.map((place, idx) => (
                  <div
                    key={place.placeId || idx}
                    className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs hover:shadow-xs transition"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          Quán #{idx + 1}
                        </span>
                        <span className="text-[11px] text-stone-500">{place.category}</span>
                      </div>

                      <h4 className="font-heading text-sm font-bold text-stone-900">{place.title}</h4>
                      <p className="text-xs text-stone-500 truncate">
                        {place.address || `${place.district ? place.district + ", " : ""}${place.city}`}
                      </p>

                      {place.matchReason && (
                        <p className="rounded-xl bg-stone-50 p-2 text-[11px] text-emerald-900 leading-relaxed border border-stone-100">
                          ✨ {place.matchReason}
                        </p>
                      )}

                      {place.dishesToTry && (
                        <p className="text-[11px] text-stone-600">
                          🍽️ <strong>Nên thử:</strong> {place.dishesToTry}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-stone-100 space-y-1.5">
                      {place.mapUrl && (
                        <a
                          href={place.mapUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex w-full items-center justify-center gap-1 rounded-full border border-stone-200 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                        >
                          <MapPin className="h-3 w-3 text-terracotta" />
                          Xem bản đồ / Menu
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* PART 3: DUAL EXPLICIT CTA & LAZY REGISTRATION (LEGAL COMPLIANT) */}
            <div className="rounded-3xl border border-stone-300 bg-white p-6 sm:p-8 shadow-md space-y-5">
              <div className="space-y-1">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                  🌿 Lưu giữ kỷ niệm &amp; Không bao giờ bị động
                </span>
                <h3 className="font-heading text-xl font-bold text-stone-900">
                  Đừng để mất những gợi ý tuyệt vời này!
                </h3>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                  Memoha có thể tự động ghi nhớ ngày đặc biệt của{" "}
                  <strong>{recipientName || "cô ấy"}</strong> và nhắc bạn trước 14 ngày &amp; 7 ngày để chuẩn bị chu đáo nhất.
                </p>
              </div>

              {claimSuccess ? (
                <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-5 text-center space-y-2">
                  <CheckCircle2 className="h-8 w-8 text-emerald-600 mx-auto" />
                  <p className="text-sm font-bold text-emerald-900">{claimSuccess}</p>
                  <p className="text-xs text-emerald-700">Đang chuyển bạn vào khu vườn Memoha...</p>
                </div>
              ) : (
                <div className="space-y-4 pt-2">
                  {/* Two Explicit Checkboxes (ZERO pre-checked) */}
                  <div className="space-y-2.5 rounded-2xl border border-stone-200 bg-stone-50/60 p-4">
                    <label className="flex items-start gap-2.5 text-xs text-stone-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={consentReminders}
                        onChange={(e) => setConsentReminders(e.target.checked)}
                        className="mt-0.5 rounded border-stone-300 text-terracotta focus:ring-terracotta"
                      />
                      <span className="leading-relaxed">
                        <strong>(Bắt buộc khi lưu nhắc lịch)</strong> Tôi đồng ý nhận email nhắc lịch trước ngày sinh nhật / kỷ niệm của người thương.
                      </span>
                    </label>

                    <label className="flex items-start gap-2.5 text-xs text-stone-800 cursor-pointer pt-1 border-t border-stone-200/60">
                      <input
                        type="checkbox"
                        checked={consentAffiliate}
                        onChange={(e) => setConsentAffiliate(e.target.checked)}
                        className="mt-0.5 rounded border-stone-300 text-terracotta focus:ring-terracotta"
                      />
                      <span className="leading-relaxed">
                        Tôi đồng ý nhận email gợi ý quà tặng cá nhân hóa &amp; thông tin ưu đãi (bạn có thể tắt trong Cài đặt bất cứ lúc nào).
                      </span>
                    </label>
                  </div>

                  {/* Dual Buttons */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <button
                      type="button"
                      disabled={claimLoading}
                      onClick={() => handleClaim("REMINDERS_AND_AFFILIATE")}
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-terracotta px-5 py-3 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-[#ea6a30] transition disabled:opacity-50"
                    >
                      <Sparkles className="h-4 w-4" />
                      Lưu nhắc lịch &amp; Nhận gợi ý quà cá nhân hóa
                    </button>

                    <button
                      type="button"
                      disabled={claimLoading}
                      onClick={() => handleClaim("REMINDERS_ONLY")}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full border border-stone-300 bg-white px-4 py-3 text-xs font-semibold text-stone-700 hover:bg-stone-50 transition disabled:opacity-50"
                    >
                      Chỉ lưu nhắc lịch kỷ niệm (Không nhận email quà)
                    </button>
                  </div>

                  {/* Share/Save recovery link */}
                  <div className="flex items-center justify-between pt-3 border-t border-stone-100 text-xs">
                    <span className="text-stone-500">Hoặc lưu liên kết này để mở lại sau:</span>
                    <button
                      type="button"
                      onClick={copyShareLink}
                      className="inline-flex items-center gap-1 font-semibold text-terracotta hover:underline"
                    >
                      {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedLink ? "Đã sao chép!" : "Sao chép liên kết"}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* PART 4: SMART BREAKOUT GUIDE OVERLAY (If in-app webview) */}
            {browserHandoff?.inApp && (
              <div className="rounded-2xl border border-sky-200 bg-sky-50/80 p-5 space-y-3">
                <div className="flex items-center gap-2 text-sky-950 font-bold text-sm">
                  <Compass className="h-4 w-4 text-sky-700" />
                  <span>{browserHandoff.guideTitle || "Mở bằng trình duyệt Safari/Chrome"}</span>
                </div>
                <p className="text-xs text-sky-900 leading-relaxed">
                  Để trải nghiệm mượt mà nhất và không bị mất kết quả khi tắt app, hãy bấm dấu <strong>(···)</strong> hoặc biểu tượng chia sẻ ở góc trên/dưới và chọn <strong>&quot;Mở trong trình duyệt&quot;</strong>.
                </p>
                <button
                  type="button"
                  onClick={copyShareLink}
                  className="inline-flex items-center gap-1.5 rounded-full bg-sky-700 px-4 py-1.5 text-xs font-semibold text-white shadow-2xs hover:bg-sky-800 transition"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Sao chép liên kết mở ngoài
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
