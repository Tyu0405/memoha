"use client";

import { useCallback, useEffect, useState, useRef } from "react";
import { PageHeader } from "../common/page-header.tsx";
import { PlaceAttachDialog } from "./place-attach-dialog.tsx";
import type { PlaceHint } from "./place-selector.tsx";
import { creationRequest } from "./place-selector.tsx";
import {
  MapPin,
  Plus,
  Sparkles,
  Search,
  ExternalLink,
  Heart,
  Share2,
  Trash2,
  Edit3,
  Image as ImageIcon,
  Check,
  X,
  AlertCircle,
  ShieldCheck,
  Upload,
  Calendar,
  Compass,
} from "lucide-react";

type UserPlace = {
  userPlaceId: string;
  title: string;
  category: "RESTAURANT" | "CAFE" | "ROOFTOP" | "WORKSHOP" | "EXPERIENCE";
  city: string;
  district: string | null;
  address: string | null;
  mapUrl: string | null;
  favoriteDishes: string | null;
  avgPriceVnd: number | null;
  privateNotes: string | null;
  shareStatus: "PRIVATE" | "PENDING_REVIEW" | "PUBLISHED" | "APPROVED" | "REJECTED";
  moderationReason?: string | null;
  shareStoryTitle?: string | null;
  authorAlias?: string | null;
  version: string;
  rowVersionHex?: string;
  hasImage?: boolean;
};

type RecommendedPlace = {
  placeId: string;
  title: string;
  category: string;
  city: string;
  district: string | null;
  address: string | null;
  avgPriceVnd: number | null;
  priceBand: string;
  dishesToTry: string | null;
  matchReason: string;
  mapUrl: string | null;
  tabooTags?: string[];
};

type CommunityPlace = {
  userPlaceId: string;
  title: string;
  category: string;
  city: string;
  district: string | null;
  address: string | null;
  favoriteDishes: string | null;
  shareStoryTitle: string | null;
  shareReviewMarkdown: string | null;
  shareTips: string | null;
  authorDisplayName: string;
  publishedAt: string;
};

const CATEGORIES: Array<{ value: UserPlace["category"]; label: string }> = [
  { value: "RESTAURANT", label: "Nhà hàng & Ăn uống" },
  { value: "CAFE", label: "Cà phê & Trà hoa" },
  { value: "ROOFTOP", label: "Sân thượng & Bar view" },
  { value: "WORKSHOP", label: "Workshop & Sáng tạo" },
  { value: "EXPERIENCE", label: "Trải nghiệm & Đi dạo" },
];

function getCategoryLabel(category: string): string {
  const found = CATEGORIES.find((c) => c.value === category);
  return found ? found.label : (category || "Nhà hàng & Ăn uống");
}

function getSafeVersion(place: { version?: string; rowVersionHex?: string }): string {
  const currentVersion = place.version || place.rowVersionHex;
  if (!currentVersion || currentVersion === "undefined" || !/^0x[0-9a-fA-F]{16}$/i.test(currentVersion)) {
    console.error("[PlacesView] Invalid entity version:", place);
    throw new Error("Không xác định được phiên bản dữ liệu hợp lệ (If-Match). Vui lòng làm mới danh sách.");
  }
  return currentVersion;
}


export function formatPriceBand(avgPriceVnd?: number | null, priceBand?: string | null): string {
  if (avgPriceVnd && avgPriceVnd > 0) {
    return `${avgPriceVnd.toLocaleString("vi-VN")}đ`;
  }
  switch (priceBand) {
    case "UNDER_300K":
      return "Dưới 300k";
    case "FROM_300K_TO_1M":
      return "300k - 1 triệu";
    case "OVER_1M":
      return "Trên 1 triệu";
    default:
      return priceBand || "";
  }
}

const VIBE_OPTIONS = [
  { value: "", label: "Tất cả vibe" },
  { value: "lãng mạn, ấm cúng", label: "Lãng mạn & Ấm cúng" },
  { value: "thoáng đãng, thiên nhiên", label: "Thoáng đãng & Thiên nhiên" },
  { value: "acoustic, nhạc êm", label: "Nhạc Acoustic êm dịu" },
  { value: "sang trọng, tinh tế", label: "Sang trọng & Tinh tế" },
];

export function PlacesView() {
  // 1. Recommendations State
  const [relatives, setRelatives] = useState<Array<{ relativeId: string; displayName: string }>>([]);
  const [selectedRelativeId, setSelectedRelativeId] = useState("");
  const [selectedCity, setSelectedCity] = useState("Hà Nội");
  const [selectedVibe, setSelectedVibe] = useState("");
  const [attachHint, setAttachHint] = useState<PlaceHint | null>(null);
  const placeSaveLock = useRef(false);
  const [placeSaving, setPlaceSaving] = useState(false);
  const placeCreateRequest = useRef<{ body: string; key: string } | null>(null);
  const [recommendations, setRecommendations] = useState<RecommendedPlace[]>([]);
  const [recWarnings, setRecWarnings] = useState<string[]>([]);
  const [loadingRecs, setLoadingRecs] = useState(false);

  // 2. Private List State
  const [myPlaces, setMyPlaces] = useState<UserPlace[]>([]);
  const [loadingMyPlaces, setLoadingMyPlaces] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingPlace, setEditingPlace] = useState<UserPlace | null>(null);

  // Private Place Form
  const [placeForm, setPlaceForm] = useState<{
    title: string;
    category: UserPlace["category"];
    city: string;
    district: string;
    address: string;
    mapUrl: string;
    favoriteDishes: string;
    avgPriceVnd: number | null;
    privateNotes: string;
  }>({
    title: "",
    category: "RESTAURANT",
    city: "Hà Nội",
    district: "",
    address: "",
    mapUrl: "",
    favoriteDishes: "",
    avgPriceVnd: 250000,
    privateNotes: "",
  });
  const [placeImageFile, setPlaceImageFile] = useState<File | null>(null);

  // 3. Community Stories State
  const [communityStories, setCommunityStories] = useState<CommunityPlace[]>([]);
  const [loadingCommunity, setLoadingCommunity] = useState(true);
  const [showShareModal, setShowShareModal] = useState(false);
  const [sharingPlace, setSharingPlace] = useState<UserPlace | null>(null);
  const [shareStoryTitle, setShareStoryTitle] = useState("");
  const [shareReviewMarkdown, setShareReviewMarkdown] = useState("");
  const [shareTips, setShareTips] = useState("");
  const [shareAuthorAlias, setShareAuthorAlias] = useState("");
  const [thirdPartyConsent, setThirdPartyConsent] = useState(false);
  const [savingPlaceId, setSavingPlaceId] = useState<string | null>(null);
  const [submittingShare, setSubmittingShare] = useState(false);

  // Feedback notifications
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Load relatives
  useEffect(() => {
    fetch("/api/relatives", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        const items = Array.isArray(data.items) ? data.items : [];
        setRelatives(items);
        if (items.length > 0) setSelectedRelativeId(items[0].relativeId);
      })
      .catch(() => {});
  }, []);

  // Fetch AI Recommendations
  const fetchRecommendations = useCallback(async () => {
    setLoadingRecs(true);
    setRecWarnings([]);
    try {
      const res = await fetch("/api/places/recommendations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relativeId: selectedRelativeId || undefined,
          city: selectedCity || undefined,
          vibe: selectedVibe || undefined,
          limit: 3,
        }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.items)) {
        setRecommendations(data.items);
        if (Array.isArray(data.warnings)) setRecWarnings(data.warnings);
      }
    } catch {
      // ignore
    } finally {
      setLoadingRecs(false);
    }
  }, [selectedRelativeId, selectedCity, selectedVibe]);

  useEffect(() => {
    fetchRecommendations();
  }, [fetchRecommendations]);

  // Fetch My Private Places
  const fetchMyPlaces = useCallback(async () => {
    setLoadingMyPlaces(true);
    try {
      const res = await fetch("/api/places?scope=mine&limit=50", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.items)) {
        setMyPlaces(data.items);
      }
    } catch {
      // ignore
    } finally {
      setLoadingMyPlaces(false);
    }
  }, []);

  useEffect(() => {
    fetchMyPlaces();
  }, [fetchMyPlaces]);

  // Fetch Community Feed
  const fetchCommunity = useCallback(async () => {
    setLoadingCommunity(true);
    try {
      const res = await fetch("/api/places/community", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.items)) {
        setCommunityStories(data.items);
      }
    } catch {
      // ignore
    } finally {
      setLoadingCommunity(false);
    }
  }, []);

  useEffect(() => {
    fetchCommunity();
  }, [fetchCommunity]);

  // Handle Save Recommendation to Private List
  const handleSaveToPrivate = async (item: RecommendedPlace) => {
    try {
      setSavingPlaceId(item.placeId);
      setError(null);
      const res = await fetch("/api/places", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ catalogPlaceId: item.placeId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || "Không thể lưu địa điểm vào sổ tay riêng.");
      setNotice(`Đã thêm "${item.title}" vào sổ tay địa điểm riêng tư của bạn!`);
      await fetchMyPlaces();
    } catch (err: any) {
      setError(err.message || "Lỗi khi lưu địa điểm vào sổ tay riêng.");
    } finally {
      setSavingPlaceId(null);
    }
  };

  // Handle Save Private Place
  const handleSavePlace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (placeSaveLock.current) return;
    if (!placeForm.title || !placeForm.category || !placeForm.city) {
      setError("Vui lòng điền tên địa điểm, phân loại và thành phố.");
      return;
    }
    placeSaveLock.current = true; setPlaceSaving(true);
    setError(null);
    try {
      let savedPlaceId = "";
      let rowVersion = "";

      const priceValue = placeForm.avgPriceVnd !== null && !isNaN(Number(placeForm.avgPriceVnd))
        ? Number(placeForm.avgPriceVnd)
        : null;

      if (editingPlace) {
        const matchVersion = getSafeVersion(editingPlace);
        const res = await fetch(`/api/places/${editingPlace.userPlaceId}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "If-Match": `"${matchVersion}"`,
          },
          body: JSON.stringify({
            title: placeForm.title,
            category: placeForm.category,
            city: placeForm.city,
            district: placeForm.district || null,
            address: placeForm.address || null,
            mapUrl: placeForm.mapUrl || null,
            favoriteDishes: placeForm.favoriteDishes || null,
            avgPriceVnd: priceValue,
            privateNotes: placeForm.privateNotes || null,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error?.message || "Không thể cập nhật địa điểm.");
        savedPlaceId = data.item.userPlaceId;
        rowVersion = data.item.version || data.item.rowVersionHex || "";
        setNotice("Cập nhật địa điểm thành công!");
      } else {
        const res = await fetch("/api/places", {
          method: "POST",
          ...creationRequest(placeCreateRequest, {
            title: placeForm.title,
            category: placeForm.category,
            city: placeForm.city,
            district: placeForm.district || null,
            address: placeForm.address || null,
            mapUrl: placeForm.mapUrl || null,
            favoriteDishes: placeForm.favoriteDishes || null,
            avgPriceVnd: priceValue,
            privateNotes: placeForm.privateNotes || null,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error?.message || "Không thể tạo địa điểm.");
        savedPlaceId = data.item.userPlaceId;
        rowVersion = data.item.version || data.item.rowVersionHex || "";
        setNotice("Đã thêm địa điểm mới vào sổ tay riêng tư!");
      }

      // If image selected, upload it
      if (placeImageFile && savedPlaceId && rowVersion) {
        const form = new FormData();
        form.append("file", placeImageFile);
        await fetch(`/api/places/${savedPlaceId}/image`, {
          method: "POST",
          headers: { "If-Match": `"${rowVersion}"` },
          body: form,
        });
      }

      placeCreateRequest.current = null;
      setShowAddModal(false);
      setEditingPlace(null);
      setPlaceImageFile(null);
      await fetchMyPlaces();
    } catch (e: any) {
      setError(e.message);
    } finally { placeSaveLock.current = false; setPlaceSaving(false); }
  };

  // Handle Delete Private Place
  const handleDeletePlace = async (place: UserPlace) => {
    if (!confirm(`Bạn có chắc muốn xóa địa điểm "${place.title}" khỏi sổ tay?`)) return;
    setError(null);
    try {
      const matchVersion = getSafeVersion(place);
      const res = await fetch(`/api/places/${place.userPlaceId}`, {
        method: "DELETE",
        headers: { "If-Match": `"${matchVersion}"` },
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error?.message || "Không thể xóa địa điểm.");
      }
      setNotice(`Đã xóa "${place.title}" khỏi sổ tay.`);
      await fetchMyPlaces();
    } catch (e: any) {
      setError(e.message);
    }
  };

  // Handle Share to Community
  const handleSubmitShare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sharingPlace) return;
    if (!thirdPartyConsent) {
      setError("Vui lòng xác nhận cam kết không chứa thông tin riêng tư nhạy cảm của người khác.");
      return;
    }
    setSubmittingShare(true);
    setError(null);
    try {
      const matchVersion = getSafeVersion(sharingPlace);
      const parts: string[] = [];
      if (shareStoryTitle.trim()) parts.push(`### ${shareStoryTitle.trim()}`);
      if (shareReviewMarkdown.trim()) parts.push(shareReviewMarkdown.trim());
      if (shareTips.trim()) parts.push(`> 💡 **Mẹo cho các bạn nam:** ${shareTips.trim()}`);
      const composedStory = parts.join("\n\n");

      const res = await fetch(`/api/places/${sharingPlace.userPlaceId}/share`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "If-Match": `"${matchVersion}"`,
        },
        body: JSON.stringify({
          storyTitle: shareStoryTitle.trim(),
          reviewMarkdown: shareReviewMarkdown.trim() || undefined,
          tips: shareTips.trim() || undefined,
          publicStoryMarkdown: composedStory || undefined,
          authorAlias: shareAuthorAlias.trim() || undefined,
          thirdPartyConsentAttested: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || "Không thể chia sẻ bài viết.");
      setNotice("Bài viết đã được gửi! Đang chờ Admin duyệt trước khi đăng công khai.");
      setShowShareModal(false);
      setSharingPlace(null);
      setShareStoryTitle("");
      setShareReviewMarkdown("");
      setShareTips("");
      setShareAuthorAlias("");
      setThirdPartyConsent(false);
      await fetchMyPlaces();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSubmittingShare(false);
    }
  };

  return (
    <div className="space-y-10 pb-16">
      {/* Page Header */}
      <PageHeader
        icon={<MapPin className="w-5 h-5" />}
        title="Sổ tay địa điểm"
        description="Khám phá nơi gặp gỡ cho bạn bè, gia đình, người thương và lưu những địa điểm bạn yêu thích."
      />

      {notice && (
        <div className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs sm:text-sm text-emerald-900 shadow-2xs">
          <div className="flex items-center gap-2">
            <Check className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>{notice}</span>
          </div>
          <button type="button" onClick={() => setNotice(null)} className="text-emerald-700 hover:text-emerald-900">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs sm:text-sm text-rose-900 shadow-2xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={() => setError(null)} className="text-rose-700 hover:text-rose-900">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* =========================================================================
          SECTION 1: AI RECOMMENDATIONS (data-tour="places-ai-recommendations")
      ========================================================================= */}
      <section
        data-tour="places-ai-recommendations"
        className="rounded-3xl border border-stone-200/90 bg-white p-5 sm:p-7 shadow-xs space-y-5"
        aria-labelledby="places-ai-heading"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-amber-500" />
              <h2 id="places-ai-heading" className="font-heading text-lg sm:text-xl font-bold text-espresso">
                Gợi ý địa điểm cho những lần gặp gỡ
              </h2>
            </div>
            <p className="mt-1 text-xs sm:text-sm text-stone-600">
              Tham khảo địa điểm theo sở thích và những điều cần lưu ý của người bạn chọn.
            </p>
          </div>

          {/* Quick Filter Bar: 2 columns grid */}
          <div className="grid grid-cols-2 gap-2.5 w-full sm:w-auto">
            {relatives.length > 0 && (
              <select
                aria-label="Chọn người thương để lọc gợi ý"
                value={selectedRelativeId}
                onChange={(e) => setSelectedRelativeId(e.target.value)}
                className="w-full rounded-xl border border-stone-200/80 bg-cream/60 px-3 py-1.5 text-xs font-medium text-stone-800 shadow-2xs outline-none"
              >
                <option value="">Tất cả người thương</option>
                {relatives.map((r) => (
                  <option key={r.relativeId} value={r.relativeId}>
                    👤 {r.displayName}
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label="Lọc theo thành phố"
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              className="w-full rounded-xl border border-stone-200/80 bg-cream/60 px-3 py-1.5 text-xs font-medium text-stone-800 shadow-2xs outline-none"
            >
              <option value="">Tất cả thành phố</option>
              <option value="Hà Nội">Hà Nội</option>
              <option value="TP. Hồ Chí Minh">TP. Hồ Chí Minh</option>
              <option value="Đà Nẵng">Đà Nẵng</option>
            </select>

            <div className="col-span-2">
              <select
                aria-label="Lọc theo vibe không gian"
                value={selectedVibe}
                onChange={(e) => setSelectedVibe(e.target.value)}
                className="w-full rounded-xl border border-stone-200/80 bg-cream/60 px-3 py-1.5 text-xs font-medium text-stone-800 shadow-2xs outline-none"
              >
                {VIBE_OPTIONS.map((v) => (
                  <option key={v.value} value={v.value}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {recWarnings.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            ⚠️ <strong>Lưu ý an toàn:</strong> {recWarnings.join(" ")}
          </div>
        )}

        {/* 3 Recommendation Cards */}
        {loadingRecs ? (
          <div className="py-12 text-center text-sm text-stone-400 animate-pulse">
            Đang tìm kiếm 3 địa điểm lãng mạn chuẩn gu nhất...
          </div>
        ) : recommendations.length === 0 ? (
          <div className="py-10 text-center text-sm text-stone-500 bg-stone-50 rounded-2xl border border-dashed border-stone-200">
            Không tìm thấy địa điểm nào phù hợp với bộ lọc hiện tại. Hãy thử chọn thành phố hoặc vibe khác nhé!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {recommendations.map((item, idx) => (
              <div
                key={item.placeId}
                className="group relative flex flex-col justify-between rounded-2xl border border-stone-200 bg-stone-50/40 p-4 transition-all duration-200 hover:border-terracotta/40 hover:bg-orange-50/20 hover:shadow-sm"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-[10px] font-bold text-terracotta">
                      Gợi ý #{idx + 1}
                    </span>
                    {(item.avgPriceVnd || item.priceBand) && (
                      <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200/60 px-2 py-0.5 rounded-full">
                        {formatPriceBand(item.avgPriceVnd, item.priceBand)}
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="font-heading text-base font-bold text-stone-900 group-hover:text-terracotta transition-colors">
                      {item.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-stone-500 truncate">
                      {item.address || `${item.district ? item.district + ", " : ""}${item.city}`}
                    </p>
                  </div>

                  {item.matchReason && (
                    <p className="rounded-xl bg-white p-2.5 text-xs text-emerald-900 leading-relaxed border border-stone-100 shadow-2xs">
                      ✨ {item.matchReason}
                    </p>
                  )}

                  {item.dishesToTry && (
                    <p className="text-xs text-stone-600">
                      🍽️ <strong>Món nên thử:</strong> {item.dishesToTry}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex flex-col gap-2 pt-3 border-t border-stone-200/70">
                  {item.mapUrl && (
                    <a
                      href={item.mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 rounded-full border border-stone-200 bg-white py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 transition"
                    >
                      <MapPin className="h-3.5 w-3.5 text-terracotta" />
                      Xem bản đồ &amp; Menu
                      <ExternalLink className="h-3 w-3 text-stone-400" />
                    </a>
                  )}

                  <button
                    type="button"
                    disabled={savingPlaceId === item.placeId}
                    onClick={() => handleSaveToPrivate(item)}
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-terracotta px-3 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#c85a32] transition disabled:opacity-50"
                  >
                    {savingPlaceId === item.placeId ? (
                      <>
                        <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        Đang lưu...
                      </>
                    ) : (
                      <>
                        <Plus className="h-3.5 w-3.5" /> Thêm vào sổ tay riêng
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* =========================================================================
          SECTION 2: MY PRIVATE LIST (data-tour="places-my-private-list")
      ========================================================================= */}
      <section
        data-tour="places-my-private-list"
        className="rounded-3xl border border-stone-200/90 bg-white p-5 sm:p-7 shadow-xs space-y-5"
        aria-labelledby="places-private-heading"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Heart className="h-5 w-5 text-terracotta" />
              <h2 id="places-private-heading" className="font-heading text-lg sm:text-xl font-bold text-espresso">
                Sổ tay địa điểm riêng tư của bạn
              </h2>
            </div>
            <p className="mt-1 text-xs sm:text-sm text-stone-600">
              Lưu giữ các quán &quot;tủ&quot;, góc ngồi quen thuộc và món bạn yêu thích — chỉ hiển thị trong tài khoản của bạn.
            </p>
          </div>

          <button
            type="button"
            data-tour="places-add-btn"
            onClick={() => {
              setEditingPlace(null);
              setPlaceForm({
                title: "",
                category: "RESTAURANT",
                city: "Hà Nội",
                district: "",
                address: "",
                mapUrl: "",
                favoriteDishes: "",
                avgPriceVnd: 250000,
                privateNotes: "",
              });
              setPlaceImageFile(null);
              setShowAddModal(true);
            }}
            className="inline-flex items-center gap-2 rounded-full bg-espresso px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-stone-800 transition shrink-0"
          >
            <Plus className="h-4 w-4" />
            + Thêm địa điểm
          </button>
        </div>

        {/* Private places grid / empty state */}
        {loadingMyPlaces ? (
          <div className="py-12 text-center text-sm text-stone-400 animate-pulse">
            Đang tải sổ tay địa điểm...
          </div>
        ) : myPlaces.length === 0 ? (
          /* Empty State Sample Card Cue */
          <div className="space-y-4">
            <p className="text-xs text-stone-500 italic">
              Bạn chưa lưu địa điểm nào. Dưới đây là thẻ mẫu minh họa để bạn dễ hình dung:
            </p>
            <div className="relative rounded-2xl border-2 border-dashed border-stone-300 bg-stone-50/70 p-5 opacity-80 max-w-md">
              <span className="absolute top-3 right-3 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                Ví dụ minh họa · Thẻ mẫu
              </span>
              <h3 className="font-heading text-base font-bold text-stone-700">
                Tiệm Cà Phê Gác Mái
              </h3>
              <p className="text-xs text-stone-500">Cafe ngắm hoàng hôn · Tây Hồ, Hà Nội</p>
              <p className="mt-2 text-xs text-stone-600 bg-white p-2.5 rounded-xl border border-stone-200">
                💡 <em>Ghi chú mẫu:</em> Chỗ ngồi cạnh cửa sổ thoáng, nàng thích món trà ổi hồng tại đây.
              </p>
              <div className="mt-3 text-[11px] text-terracotta font-medium">
                👉 Bấm &quot;+ Thêm địa điểm&quot; bên trên để lưu quán đầu tiên của bạn!
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {myPlaces.map((place) => (
              <div
                key={place.userPlaceId}
                className="group flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs hover:border-terracotta/40 hover:shadow-xs transition"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-700">
                      {getCategoryLabel(place.category)}
                    </span>
                    {place.shareStatus !== "PRIVATE" && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          place.shareStatus === "PENDING_REVIEW"
                            ? "bg-amber-100 text-amber-800"
                            : place.shareStatus === "APPROVED"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {place.shareStatus === "PENDING_REVIEW"
                          ? "Chờ duyệt chia sẻ"
                          : place.shareStatus === "APPROVED"
                          ? "Đã lên cộng đồng"
                          : "Bị từ chối"}
                      </span>
                    )}
                  </div>

                  <h3 className="font-heading text-base font-bold text-stone-900">{place.title}</h3>
                  <p className="text-xs text-stone-500 truncate">
                    {place.address || `${place.district ? place.district + ", " : ""}${place.city}`}
                  </p>

                  {place.favoriteDishes && (
                    <p className="text-xs text-stone-700">
                      🍽️ <strong>Món ruột:</strong> {place.favoriteDishes}
                    </p>
                  )}

                  {place.avgPriceVnd && place.avgPriceVnd > 0 ? (
                    <p className="text-xs text-stone-600">
                      💰 <strong>Chi phí ước tính:</strong> {place.avgPriceVnd.toLocaleString("vi-VN")}đ
                    </p>
                  ) : (
                    <p className="text-xs text-stone-600">
                      💰 <strong>Chi phí:</strong> Linh hoạt
                    </p>
                  )}

                  {place.privateNotes && (
                    <p className="rounded-xl bg-stone-50 p-2.5 text-xs text-stone-700 leading-relaxed">
                      📝 {place.privateNotes}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-stone-100">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPlace(place);
                        setPlaceForm({
                          title: place.title,
                          category: (CATEGORIES.some((c) => c.value === place.category)
                            ? place.category
                            : "RESTAURANT") as UserPlace["category"],
                          city: place.city,
                          district: place.district || "",
                          address: place.address || "",
                          mapUrl: place.mapUrl || "",
                          favoriteDishes: place.favoriteDishes || "",
                          avgPriceVnd: place.avgPriceVnd ?? 250000,
                          privateNotes: place.privateNotes || "",
                        });
                        setPlaceImageFile(null);
                        setShowAddModal(true);
                      }}
                      className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-800 transition"
                      title="Chỉnh sửa"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePlace(place)}
                      className="rounded-lg p-1.5 text-stone-400 hover:bg-rose-50 hover:text-rose-600 transition"
                      title="Xóa"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <button type="button" className="min-h-11 rounded-xl border px-3 text-xs" onClick={() => setAttachHint({ source: "USER", placeId: place.userPlaceId })}>Gắn vào hoạt động</button>
                  {place.shareStatus === "PRIVATE" && (
                    <button
                      type="button"
                      onClick={() => {
                        setSharingPlace(place);
                        setShareStoryTitle(`Trải nghiệm tại ${place.title}`);
                        setShareReviewMarkdown(place.privateNotes || "");
                        setShareTips("");
                        setShareAuthorAlias(place.authorAlias || "");
                        setThirdPartyConsent(false);
                        setShowShareModal(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-3 py-1 text-xs font-semibold text-stone-700 hover:bg-terracotta hover:text-white transition"
                    >
                      <Share2 className="h-3 w-3" />
                      Chia sẻ
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* =========================================================================
          SECTION 3: COMMUNITY STORIES (data-tour="places-community-stories")
      ========================================================================= */}
      <section
        data-tour="places-community-stories"
        className="rounded-3xl border border-stone-200/90 bg-white p-5 sm:p-7 shadow-xs space-y-5"
        aria-labelledby="places-community-heading"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Compass className="h-5 w-5 text-emerald-700" />
              <h2 id="places-community-heading" className="font-heading text-lg sm:text-xl font-bold text-espresso">
                Cẩm nang &amp; Bài viết chia sẻ từ cộng đồng
              </h2>
            </div>
            <p className="mt-1 text-xs sm:text-sm text-stone-600">
              Tham khảo trải nghiệm địa điểm được chia sẻ trong cộng đồng Memoha.
            </p>
          </div>

          <button
            type="button"
            data-tour="places-community-write-btn"
            onClick={() => {
              if (myPlaces.length === 0) {
                alert("Bạn vui lòng thêm ít nhất một địa điểm vào sổ tay trước khi chia sẻ bài review nhé!");
                return;
              }
              const first = myPlaces[0];
              setSharingPlace(first);
              setShareStoryTitle(`Kỷ niệm buổi tối đáng nhớ tại ${first.title}`);
              setShareReviewMarkdown(first.privateNotes || "");
              setShareTips("");
              setShareAuthorAlias(first.authorAlias || "");
              setThirdPartyConsent(false);
              setShowShareModal(true);
            }}
            className="inline-flex items-center gap-2 rounded-full border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-800 shadow-2xs hover:bg-stone-50 transition shrink-0"
          >
            ✍️ Chia sẻ địa điểm &amp; viết bài review
          </button>
        </div>

        {/* Community Feed */}
        {loadingCommunity ? (
          <div className="py-12 text-center text-sm text-stone-400 animate-pulse">
            Đang tải trải nghiệm địa điểm từ cộng đồng...
          </div>
        ) : communityStories.length === 0 ? (
          <div className="py-12 text-center text-sm text-stone-500 bg-stone-50 rounded-2xl border border-dashed border-stone-200">
            Chưa có bài viết nào được đăng tải. Hãy là người đầu tiên chia sẻ góc quán kỷ niệm của bạn!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {communityStories.map((story) => (
              <div
                key={story.userPlaceId}
                className="rounded-2xl border border-stone-200 bg-cream/30 p-5 space-y-3 shadow-2xs hover:border-terracotta/40 transition"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-emerald-800">
                    ✍️ {story.authorDisplayName || "Thành viên Memoha"}
                  </span>
                  <span className="text-[11px] text-stone-400">
                    {new Date(story.publishedAt).toLocaleDateString("vi-VN")}
                  </span>
                </div>

                <h3 className="font-heading text-base font-bold text-stone-900 leading-snug">
                  {story.shareStoryTitle || story.title}
                </h3>

                <div className="flex items-center gap-1.5 text-xs text-stone-600">
                  <MapPin className="h-3.5 w-3.5 text-terracotta shrink-0" />
                  <span className="font-medium text-stone-800">{story.title}</span>
                  <span className="text-stone-300">·</span>
                  <span className="truncate">{story.address || story.city}</span>
                </div>

                {story.shareReviewMarkdown && (
                  <p className="text-xs text-stone-700 bg-white p-3 rounded-xl border border-stone-100 leading-relaxed">
                    {story.shareReviewMarkdown}
                  </p>
                )}

                {story.shareTips && (
                  <p className="text-[11px] text-amber-900 bg-amber-50/70 p-2.5 rounded-lg">
                    💡 <strong>Mẹo cho các bạn nam:</strong> {story.shareTips}
                  </p>
                )}

                {story.favoriteDishes && (
                  <p className="text-xs text-stone-600">
                    🍽️ <strong>Món khuyên thử:</strong> {story.favoriteDishes}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* =========================================================================
          MODAL: ADD / EDIT PRIVATE PLACE (AddPlaceModal)
      ========================================================================= */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl border border-stone-200 bg-white p-6 sm:p-8 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-100 pb-4">
              <div>
                <h3 className="font-heading text-lg font-bold text-stone-900">
                  {editingPlace ? "Chỉnh sửa địa điểm riêng" : "Thêm địa điểm vào sổ tay"}
                </h3>
                <p className="text-xs text-stone-500">
                  Thông tin hoàn toàn riêng tư, chỉ bạn xem được trong tài khoản
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-full p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSavePlace} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700">Tên địa điểm *</label>
                <input
                  type="text"
                  required
                  value={placeForm.title}
                  onChange={(e) => setPlaceForm({ ...placeForm, title: e.target.value })}
                  placeholder="Ví dụ: Tiệm Cà Phê Gác Mái"
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs focus:ring-2 focus:ring-terracotta/20 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700">Phân loại *</label>
                  <select
                    value={placeForm.category}
                    onChange={(e) => setPlaceForm({ ...placeForm, category: e.target.value as UserPlace["category"] })}
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs bg-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700">Thành phố *</label>
                  <input
                    type="text"
                    required
                    value={placeForm.city}
                    onChange={(e) => setPlaceForm({ ...placeForm, city: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700">Quận / Huyện</label>
                  <input
                    type="text"
                    value={placeForm.district}
                    onChange={(e) => setPlaceForm({ ...placeForm, district: e.target.value })}
                    placeholder="Quận 1, Tây Hồ..."
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700">Chi phí 2 người (ước tính VND)</label>
                  <input
                    type="number"
                    min={0}
                    max={1000000000}
                    step={10000}
                    value={placeForm.avgPriceVnd ?? ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPlaceForm({ ...placeForm, avgPriceVnd: val === "" ? null : Number(val) });
                    }}
                    placeholder="Ví dụ: 250000"
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700">Địa chỉ cụ thể</label>
                <input
                  type="text"
                  value={placeForm.address}
                  onChange={(e) => setPlaceForm({ ...placeForm, address: e.target.value })}
                  placeholder="Số nhà, đường phố..."
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700">Món cô ấy thích gọi nhất ở đây</label>
                <input
                  type="text"
                  value={placeForm.favoriteDishes}
                  onChange={(e) => setPlaceForm({ ...placeForm, favoriteDishes: e.target.value })}
                  placeholder="Trà đào cam sả ít đường, bánh tiramisu..."
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700">Link Google Maps (tùy chọn)</label>
                <input
                  type="url"
                  value={placeForm.mapUrl}
                  onChange={(e) => setPlaceForm({ ...placeForm, mapUrl: e.target.value })}
                  placeholder="https://maps.google.com/..."
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700">Ghi chú riêng tư</label>
                <textarea
                  rows={2}
                  value={placeForm.privateNotes}
                  onChange={(e) => setPlaceForm({ ...placeForm, privateNotes: e.target.value })}
                  placeholder="Bàn số 4 view hồ đẹp nhất, nhớ đặt chỗ trước 1 ngày..."
                  className="mt-1 w-full rounded-xl border border-stone-200 p-2.5 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700">Ảnh kỷ niệm không gian (tùy chọn)</label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setPlaceImageFile(e.target.files?.[0] || null)}
                  className="mt-1 w-full text-xs text-stone-500 file:mr-3 file:rounded-full file:border-0 file:bg-stone-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-stone-700 hover:file:bg-stone-200"
                />
                <p className="mt-1 text-[10px] text-stone-400">
                  🔒 Ảnh tải lên sẽ được tự động xóa sạch tọa độ GPS &amp; thông tin EXIF trước khi lưu.
                </p>
              </div>

              <div className="mt-6 flex justify-end gap-2 pt-4 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-full border border-stone-200 px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={placeSaving}
                  className="rounded-full bg-terracotta px-6 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#ea6a30] transition"
                >
                  {editingPlace ? "Lưu thay đổi" : "Lưu vào sổ tay"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: SHARE PLACE TO COMMUNITY (SharePlaceModal)
      ========================================================================= */}
      {showShareModal && sharingPlace && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl border border-stone-200 bg-white p-6 sm:p-8 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-100 pb-4">
              <div>
                <h3 className="font-heading text-lg font-bold text-stone-900">
                  Chia sẻ bài review &amp; trải nghiệm địa điểm
                </h3>
                <p className="text-xs text-stone-500">
                  Địa điểm: <strong>{sharingPlace.title}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="rounded-full p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitShare} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700">Tiêu đề câu chuyện *</label>
                <input
                  type="text"
                  required
                  value={shareStoryTitle}
                  onChange={(e) => setShareStoryTitle(e.target.value)}
                  placeholder="Buổi tối kỷ niệm 1 năm nhẹ nhàng tại quán trà ngắm mưa..."
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs focus:ring-2 focus:ring-terracotta/20 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700">Cảm nhận &amp; Trải nghiệm</label>
                <textarea
                  rows={4}
                  value={shareReviewMarkdown}
                  onChange={(e) => setShareReviewMarkdown(e.target.value)}
                  placeholder="Không gian quán rất ấm cúng, nhạc Trịnh êm dịu, nhân viên tinh tế..."
                  className="mt-1 w-full rounded-xl border border-stone-200 p-2.5 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700">Lời khuyên cho các bạn nam</label>
                <input
                  type="text"
                  value={shareTips}
                  onChange={(e) => setShareTips(e.target.value)}
                  placeholder="Nên đặt bàn trước 1 ngày, đi vào lúc 18h để ngắm hoàng hôn..."
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700">Bút danh / Tên hiển thị tác giả</label>
                <input
                  type="text"
                  value={shareAuthorAlias}
                  onChange={(e) => setShareAuthorAlias(e.target.value)}
                  placeholder="Ví dụ: Hoàng Đ., Thành viên Memoha, Bạn giấu tên..."
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs focus:ring-2 focus:ring-terracotta/20 outline-none"
                />
              </div>

              {/* Mandatory Privacy Consent Checkbox */}
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900">
                  <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" />
                  <span>Cam kết bảo vệ quyền riêng tư (Nghị định 13/2023)</span>
                </div>
                <label className="flex items-start gap-2.5 text-xs text-emerald-950 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    required
                    checked={thirdPartyConsent}
                    onChange={(e) => setThirdPartyConsent(e.target.checked)}
                    className="mt-0.5 rounded border-emerald-400 text-emerald-700 focus:ring-emerald-500"
                  />
                  <span>
                    Tôi cam kết bài viết không chứa thông tin cá nhân nhạy cảm, hình ảnh riêng tư chưa có sự đồng ý của người khác. Toàn bộ thông tin riêng tư cá nhân sẽ không được đưa vào bài đăng công khai.
                  </span>
                </label>
              </div>

              <div className="mt-6 flex justify-end gap-2 pt-4 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setShowShareModal(false)}
                  className="rounded-full border border-stone-200 px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submittingShare || !thirdPartyConsent}
                  className="rounded-full bg-emerald-700 px-6 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-800 transition disabled:opacity-50"
                >
                  {submittingShare ? "Đang gửi..." : "Gửi bài chờ duyệt"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {attachHint && <PlaceAttachDialog hint={attachHint} onClose={() => setAttachHint(null)} />}
    </div>
  );
}
