"use client";

import { useCallback, useEffect, useState } from "react";
import {
  MapPin,
  Plus,
  Search,
  Check,
  X,
  AlertCircle,
  Eye,
  ShieldCheck,
  Sparkles,
  ExternalLink,
  ChevronRight,
  Filter,
  Trash2,
} from "lucide-react";

type CatalogPlace = {
  placeId: string;
  title: string;
  category: string;
  city: string;
  district: string | null;
  address: string | null;
  priceBand: string;
  avgPriceVnd: number | null;
  priceNote: string | null;
  vibeTags: string[];
  tabooTags: string[];
  summary: string | null;
  dishesToTry: string | null;
  imageUrl: string | null;
  mapUrl: string | null;
  bookingUrl: string | null;
  affiliateBookingUrl?: string | null;
  authorDisplayName: string;
  isFeatured: boolean;
  isActive: boolean;
  version: string;
  rowVersionHex?: string;
};

type SubmissionItem = {
  userPlaceId: string;
  userId: string;
  title: string;
  category: string;
  city: string;
  district: string | null;
  address: string | null;
  favoriteDishes: string | null;
  privateNotes: string | null;
  shareStoryTitle: string | null;
  shareReviewMarkdown: string | null;
  shareTips: string | null;
  thirdPartyConsentAttested: boolean;
  moderationStatus: string;
  moderationReason: string | null;
  submittedAt: string;
  rowVersionHex: string;
  images?: Array<{ imageId: string; imageUrl: string }>;
};

const CATEGORIES = [
  { value: "RESTAURANT", label: "Nhà hàng & Ăn uống" },
  { value: "CAFE", label: "Cà phê & Trà hoa" },
  { value: "ROOFTOP", label: "Rooftop & Bar ngắm cảnh" },
  { value: "WORKSHOP", label: "Workshop & Trải nghiệm thủ công" },
  { value: "EXPERIENCE", label: "Hoạt động & Trải nghiệm giải trí" },
];

const PRICE_BANDS = [
  { value: "UNDER_300K", label: "Dưới 300.000đ (< 300k)" },
  { value: "FROM_300K_TO_1M", label: "Vừa vặn (300k - 1tr)" },
  { value: "OVER_1M", label: "Cao cấp & Sang trọng (> 1tr)" },
  { value: "FLEXIBLE", label: "Linh hoạt / Nhiều mức giá" },
];

export default function AdminPlacesPage() {
  const [tab, setTab] = useState<"catalog" | "submissions">("catalog");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Catalog tab states
  const [catalogPlaces, setCatalogPlaces] = useState<CatalogPlace[]>([]);
  const [catalogCity, setCatalogCity] = useState("");
  const [catalogCategory, setCatalogCategory] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingPlace, setEditingPlace] = useState<CatalogPlace | null>(null);

  // Form states for Add / Edit Catalog Place
  const [formData, setFormData] = useState({
    title: "",
    category: "RESTAURANT",
    city: "Hà Nội",
    district: "",
    address: "",
    priceBand: "FROM_300K_TO_1M",
    avgPriceVnd: 250000,
    priceNote: "",
    vibeTags: "lãng mạn, ấm cúng",
    tabooTags: "",
    summary: "",
    dishesToTry: "",
    imageUrl: "",
    mapUrl: "",
    bookingUrl: "",
    isFeatured: false,
    isActive: true,
  });

  // Delete modal state
  const [deletingPlace, setDeletingPlace] = useState<CatalogPlace | null>(null);
  const [deletingLoading, setDeletingLoading] = useState(false);

  // Submissions tab states
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [selectedSubmission, setSelectedSubmission] = useState<SubmissionItem | null>(null);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (catalogCity) params.set("city", catalogCity);
      if (catalogCategory) params.set("category", catalogCategory);
      params.set("limit", "50");

      const res = await fetch(`/api/admin/places?${params.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || "Không thể tải danh sách địa điểm.");
      setCatalogPlaces(data.items || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [catalogCity, catalogCategory]);

  const loadSubmissions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/places?scope=submissions&limit=50", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || "Không thể tải danh sách bài gửi.");
      setSubmissions(data.items || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === "catalog") {
      loadCatalog();
    } else {
      loadSubmissions();
    }
  }, [tab, loadCatalog, loadSubmissions]);

  const handleSaveCatalogPlace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.category || !formData.city) {
      setError("Vui lòng điền đầy đủ Tên, Thể loại và Thành phố.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const vibes = formData.vibeTags
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const taboos = formData.tabooTags
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const payload = {
        title: formData.title,
        category: formData.category,
        city: formData.city,
        district: formData.district || null,
        address: formData.address || null,
        priceBand: formData.priceBand,
        avgPriceVnd: Number(formData.avgPriceVnd) || null,
        priceNote: formData.priceNote || null,
        vibeTags: vibes,
        tabooTags: taboos,
        summary: formData.summary || null,
        dishesToTry: formData.dishesToTry || null,
        imageUrl: formData.imageUrl || null,
        mapUrl: formData.mapUrl || null,
        bookingUrl: formData.bookingUrl || null,
        isFeatured: formData.isFeatured,
        isActive: formData.isActive,
      };

      if (editingPlace) {
        const res = await fetch("/api/admin/places", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "If-Match": `"${editingPlace.version || editingPlace.rowVersionHex}"`,
          },
          body: JSON.stringify({
            action: "UPDATE_CATALOG",
            placeId: editingPlace.placeId,
            changes: payload,
          }),
        });
        const d = await res.json();
        if (!res.ok) throw new Error(d.error?.message || "Không thể cập nhật địa điểm.");
        setNotice("Cập nhật địa điểm thành công!");
      } else {
        const res = await fetch("/api/admin/places", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const d = await res.json();
        if (!res.ok) throw new Error(d.error?.message || "Không thể thêm địa điểm.");
        setNotice("Thêm địa điểm chuẩn mới thành công!");
      }

      setShowAddModal(false);
      setEditingPlace(null);
      await loadCatalog();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePlace = async () => {
    if (!deletingPlace) return;
    setDeletingLoading(true);
    setError(null);
    try {
      const version = deletingPlace.version || deletingPlace.rowVersionHex;
      const res = await fetch(`/api/admin/places?id=${encodeURIComponent(deletingPlace.placeId)}`, {
        method: "DELETE",
        headers: {
          "If-Match": `"${version}"`,
        },
      });

      if (res.status === 204) {
        setNotice(`Đã xóa địa điểm "${deletingPlace.title}" thành công!`);
        setDeletingPlace(null);
        await loadCatalog();
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (res.status === 409 || data.error?.code === "LINKED_PLACE_CONFLICT") {
        throw new Error(
          data.error?.message ||
            "Địa điểm này liên kết với bài chia sẻ của cộng đồng, không thể xóa trực tiếp."
        );
      }
      if (res.status === 412 || data.error?.code === "CONCURRENCY_CONFLICT") {
        throw new Error(
          "Dữ liệu địa điểm đã thay đổi trước đó. Vui lòng tải lại trang."
        );
      }
      throw new Error(data.error?.message || "Không thể xóa địa điểm. Vui lòng thử lại sau.");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setDeletingLoading(false);
    }
  };

  const handleApproveSubmission = async (sub: SubmissionItem) => {
    if (!confirm(`Xác nhận duyệt bài "${sub.shareStoryTitle || sub.title}" đăng công khai lên cộng đồng?`)) return;
    setSubmittingReview(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/places", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "If-Match": `"${sub.rowVersionHex}"`,
        },
        body: JSON.stringify({
          action: "APPROVE",
          userPlaceId: sub.userPlaceId,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error?.message || "Không thể phê duyệt bài viết.");
      setNotice("Đã phê duyệt và xuất bản bài viết lên cộng đồng!");
      await loadSubmissions();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleRejectSubmission = async () => {
    if (!selectedSubmission) return;
    if (!rejectReason.trim()) {
      setError("Vui lòng nhập lý do từ chối.");
      return;
    }
    setSubmittingReview(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/places", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "If-Match": `"${selectedSubmission.rowVersionHex}"`,
        },
        body: JSON.stringify({
          action: "REJECT",
          userPlaceId: selectedSubmission.userPlaceId,
          reason: rejectReason.trim(),
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error?.message || "Không thể từ chối bài viết.");
      setNotice("Đã từ chối bài viết và gửi thông báo phản hồi cho tác giả.");
      setRejectModalOpen(false);
      setSelectedSubmission(null);
      setRejectReason("");
      await loadSubmissions();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-200 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-terracotta text-white shadow-xs">
              <MapPin className="h-4 w-4" />
            </span>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-espresso">
              Quản lý Địa điểm &amp; Duyệt bài
            </h1>
          </div>
          <p className="mt-1 text-sm text-stone-600">
            Điều phối kho địa điểm chuẩn AI và kiểm duyệt bài viết chia sẻ từ cộng đồng.
          </p>
        </div>

        {/* Tab switch */}
        <div className="flex items-center rounded-full bg-stone-100 p-1 border border-stone-200">
          <button
            type="button"
            onClick={() => {
              setTab("catalog");
              setError(null);
            }}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              tab === "catalog"
                ? "bg-white text-espresso shadow-xs"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            Kho địa điểm chuẩn ({catalogPlaces.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("submissions");
              setError(null);
            }}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              tab === "submissions"
                ? "bg-white text-espresso shadow-xs"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            Duyệt bài gửi ({submissions.length})
          </button>
        </div>
      </div>

      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
          <div className="flex items-center gap-2">
            <Check className="h-4 w-4 text-emerald-600" />
            <span>{notice}</span>
          </div>
          <button type="button" onClick={() => setNotice(null)} className="text-emerald-700 hover:text-emerald-900">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-rose-600" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={() => setError(null)} className="text-rose-700 hover:text-rose-900">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* TAB 1: CATALOG PLACES */}
      {tab === "catalog" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Lọc theo thành phố"
                value={catalogCity}
                onChange={(e) => setCatalogCity(e.target.value)}
                className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 shadow-2xs"
              >
                <option value="">Tất cả thành phố</option>
                <option value="Hà Nội">Hà Nội</option>
                <option value="TP. Hồ Chí Minh">TP. Hồ Chí Minh</option>
                <option value="Đà Nẵng">Đà Nẵng</option>
              </select>

              <select
                aria-label="Lọc theo thể loại"
                value={catalogCategory}
                onChange={(e) => setCatalogCategory(e.target.value)}
                className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 shadow-2xs"
              >
                <option value="">Tất cả thể loại</option>
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingPlace(null);
                setFormData({
                  title: "",
                  category: "RESTAURANT",
                  city: "Hà Nội",
                  district: "",
                  address: "",
                  priceBand: "FROM_300K_TO_1M",
                  avgPriceVnd: 250000,
                  priceNote: "",
                  vibeTags: "lãng mạn, ấm cúng",
                  tabooTags: "",
                  summary: "",
                  dishesToTry: "",
                  imageUrl: "",
                  mapUrl: "",
                  bookingUrl: "",
                  isFeatured: false,
                  isActive: true,
                });
                setShowAddModal(true);
              }}
              className="inline-flex items-center gap-2 rounded-full bg-terracotta px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#ea6a30] transition"
            >
              <Plus className="h-4 w-4" />
              Thêm địa điểm chuẩn
            </button>
          </div>

          {/* Catalog Places Table */}
          <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xs">
            <table className="min-w-full divide-y divide-stone-200 text-left text-xs text-stone-700">
              <thead className="bg-stone-50 font-semibold text-stone-800">
                <tr>
                  <th className="px-4 py-3">Địa điểm</th>
                  <th className="px-3 py-3">Thể loại</th>
                  <th className="px-3 py-3">Địa bàn</th>
                  <th className="px-3 py-3">Mức giá</th>
                  <th className="px-3 py-3">Món nên thử</th>
                  <th className="px-3 py-3">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {catalogPlaces.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-stone-500">
                      Không có địa điểm nào phù hợp với bộ lọc.
                    </td>
                  </tr>
                ) : (
                  catalogPlaces.map((place) => (
                    <tr key={place.placeId} className="hover:bg-stone-50/60 transition">
                      <td className="px-4 py-3 font-medium text-stone-900">
                        <div className="flex items-center gap-2">
                          <span>{place.title}</span>
                          {place.isFeatured && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                              Nổi bật
                            </span>
                          )}
                        </div>
                        {place.address && (
                          <p className="text-[11px] text-stone-500 truncate max-w-xs">{place.address}</p>
                        )}
                      </td>
                      <td className="px-3 py-3">{CATEGORIES.find((c) => c.value === place.category)?.label || place.category}</td>
                      <td className="px-3 py-3">
                        {place.district ? `${place.district}, ` : ""}
                        {place.city}
                      </td>
                      <td className="px-3 py-3">
                        {place.avgPriceVnd ? `${place.avgPriceVnd.toLocaleString("vi-VN")}đ` : (PRICE_BANDS.find((p) => p.value === place.priceBand)?.label || place.priceBand)}
                      </td>
                      <td className="px-3 py-3 text-stone-600 max-w-xs truncate">{place.dishesToTry || "—"}</td>
                      <td className="px-3 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            place.isActive
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-stone-100 text-stone-500"
                          }`}
                        >
                          {place.isActive ? "Hoạt động" : "Tạm ẩn"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPlace(place);
                              setFormData({
                                title: place.title,
                                category: place.category,
                                city: place.city,
                                district: place.district || "",
                                address: place.address || "",
                                priceBand: place.priceBand,
                                avgPriceVnd: place.avgPriceVnd || 0,
                                priceNote: place.priceNote || "",
                                vibeTags: place.vibeTags?.join(", ") || "",
                                tabooTags: place.tabooTags?.join(", ") || "",
                                summary: place.summary || "",
                                dishesToTry: place.dishesToTry || "",
                                imageUrl: place.imageUrl || "",
                                mapUrl: place.mapUrl || "",
                                bookingUrl: place.bookingUrl || place.affiliateBookingUrl || "",
                                isFeatured: place.isFeatured,
                                isActive: place.isActive,
                              });
                              setShowAddModal(true);
                            }}
                            className="rounded-lg px-2.5 py-1 text-xs font-semibold text-terracotta hover:bg-orange-50 transition"
                          >
                            Chỉnh sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingPlace(place)}
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: SUBMISSIONS QUEUE */}
      {tab === "submissions" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
            <h2 className="font-heading text-sm font-bold text-stone-900">
              Hàng đợi kiểm duyệt bài viết cộng đồng
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">
              Các bài viết do người dùng đóng góp kèm cam kết tôn trọng quyền riêng tư.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {submissions.length === 0 ? (
              <div className="col-span-full py-12 text-center text-sm text-stone-500 rounded-2xl border border-dashed border-stone-200 bg-white">
                Không có bài viết nào đang chờ duyệt.
              </div>
            ) : (
              submissions.map((sub) => (
                <div
                  key={sub.userPlaceId}
                  className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          sub.moderationStatus === "PENDING_REVIEW"
                            ? "bg-amber-100 text-amber-800"
                            : sub.moderationStatus === "APPROVED"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {sub.moderationStatus === "PENDING_REVIEW"
                          ? "⏳ Chờ duyệt"
                          : sub.moderationStatus === "APPROVED"
                          ? "✅ Đã duyệt"
                          : "❌ Từ chối"}
                      </span>
                      <span className="text-[11px] text-stone-400">
                        {new Date(sub.submittedAt).toLocaleDateString("vi-VN")}
                      </span>
                    </div>

                    <h3 className="font-heading text-base font-bold text-stone-900 leading-snug">
                      {sub.shareStoryTitle || sub.title}
                    </h3>

                    <div className="flex items-center gap-2 text-xs text-stone-600">
                      <MapPin className="h-3.5 w-3.5 text-terracotta shrink-0" />
                      <span className="font-medium text-stone-800">{sub.title}</span>
                      <span className="text-stone-300">·</span>
                      <span className="truncate">{sub.address || sub.city}</span>
                    </div>

                    {sub.shareReviewMarkdown && (
                      <p className="text-xs text-stone-700 bg-stone-50 p-3 rounded-xl line-clamp-3 leading-relaxed">
                        {sub.shareReviewMarkdown}
                      </p>
                    )}

                    {sub.shareTips && (
                      <p className="text-[11px] text-amber-800 bg-amber-50/60 px-3 py-1.5 rounded-lg">
                        💡 <strong>Lời khuyên:</strong> {sub.shareTips}
                      </p>
                    )}

                    {sub.favoriteDishes && (
                      <p className="text-[11px] text-stone-600">
                        🍽️ <strong>Món ngon:</strong> {sub.favoriteDishes}
                      </p>
                    )}

                    <div className="flex items-center gap-2 pt-1 text-[11px] text-emerald-800">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Đã xác nhận cam kết quyền riêng tư (Nghị định 13/2023)</span>
                    </div>
                  </div>

                  {sub.moderationStatus === "PENDING_REVIEW" && (
                    <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
                      <button
                        type="button"
                        disabled={submittingReview}
                        onClick={() => {
                          setSelectedSubmission(sub);
                          setRejectReason("");
                          setRejectModalOpen(true);
                        }}
                        className="rounded-full border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition disabled:opacity-50"
                      >
                        Từ chối
                      </button>
                      <button
                        type="button"
                        disabled={submittingReview}
                        onClick={() => handleApproveSubmission(sub)}
                        className="rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 transition disabled:opacity-50"
                      >
                        Phê duyệt &amp; Xuất bản
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT CATALOG PLACE */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-stone-200 bg-white p-6 sm:p-8 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-100 pb-4">
              <div>
                <h3 className="font-heading text-lg font-bold text-stone-900">
                  {editingPlace ? "Chỉnh sửa địa điểm chuẩn" : "Thêm địa điểm chuẩn mới"}
                </h3>
                <p className="text-xs text-stone-500">
                  Dữ liệu dùng cho thuật toán AI gợi ý và cộng đồng Memoha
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

            <form onSubmit={handleSaveCatalogPlace} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700">Tên địa điểm *</label>
                  <input
                    type="text"
                    required
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="Ví dụ: Tiệm Trà & Bánh Mùa Thu"
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs focus:ring-2 focus:ring-terracotta/20 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700">Thể loại *</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs bg-white focus:ring-2 focus:ring-terracotta/20 outline-none"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700">Thành phố *</label>
                  <input
                    type="text"
                    required
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700">Quận / Huyện</label>
                  <input
                    type="text"
                    value={formData.district}
                    onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                    placeholder="Quận 1, Hoàn Kiếm..."
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700">Mức ngân sách</label>
                  <select
                    value={formData.priceBand}
                    onChange={(e) => setFormData({ ...formData, priceBand: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs bg-white"
                  >
                    {PRICE_BANDS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700">Địa chỉ chi tiết</label>
                <input
                  type="text"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="Số nhà, tên đường, phường..."
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700">Giá trung bình (VND/người)</label>
                  <input
                    type="number"
                    value={formData.avgPriceVnd}
                    onChange={(e) => setFormData({ ...formData, avgPriceVnd: Number(e.target.value) })}
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700">Món ngon khuyên thử</label>
                  <input
                    type="text"
                    value={formData.dishesToTry}
                    onChange={(e) => setFormData({ ...formData, dishesToTry: e.target.value })}
                    placeholder="Trà sen vàng, bánh croissant kem dâu..."
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700">Thẻ Vibe (phẩy ngăn cách)</label>
                  <input
                    type="text"
                    value={formData.vibeTags}
                    onChange={(e) => setFormData({ ...formData, vibeTags: e.target.value })}
                    placeholder="lãng mạn, ấm cúng, acoustic..."
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700">Thẻ Kiêng Kỵ (TABOO tags)</label>
                  <input
                    type="text"
                    value={formData.tabooTags}
                    onChange={(e) => setFormData({ ...formData, tabooTags: e.target.value })}
                    placeholder="do_ngot, hai_san, ca_phe..."
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700">Link Google Maps</label>
                  <input
                    type="url"
                    value={formData.mapUrl}
                    onChange={(e) => setFormData({ ...formData, mapUrl: e.target.value })}
                    placeholder="https://maps.google.com/..."
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700">Link đặt chỗ (Booking / Affiliate)</label>
                  <input
                    type="url"
                    value={formData.bookingUrl}
                    onChange={(e) => setFormData({ ...formData, bookingUrl: e.target.value })}
                    placeholder="https://booking.example.com/..."
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700">Mô tả / Cảm nhận ngắn</label>
                <textarea
                  rows={2}
                  value={formData.summary}
                  onChange={(e) => setFormData({ ...formData, summary: e.target.value })}
                  placeholder="Không gian vintage nhẹ nhàng, phù hợp hẹn hò kỷ niệm..."
                  className="mt-1 w-full rounded-xl border border-stone-200 p-3 text-xs"
                />
              </div>

              <div className="flex items-center gap-6 pt-2">
                <label className="flex items-center gap-2 text-xs font-medium text-stone-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.isFeatured}
                    onChange={(e) => setFormData({ ...formData, isFeatured: e.target.checked })}
                    className="rounded border-stone-300 text-terracotta focus:ring-terracotta"
                  />
                  <span>Huy hiệu Nổi bật (Featured)</span>
                </label>

                <label className="flex items-center gap-2 text-xs font-medium text-stone-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.isActive}
                    onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                    className="rounded border-stone-300 text-terracotta focus:ring-terracotta"
                  />
                  <span>Kích hoạt hiển thị</span>
                </label>
              </div>

              <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-full border border-stone-200 px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-full bg-terracotta px-6 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#ea6a30] transition disabled:opacity-50"
                >
                  {loading ? "Đang lưu..." : editingPlace ? "Lưu thay đổi" : "Thêm mới"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: REJECT SUBMISSION */}
      {rejectModalOpen && selectedSubmission && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl">
            <h3 className="font-heading text-base font-bold text-stone-900">
              Từ chối bài viết: &quot;{selectedSubmission.shareStoryTitle || selectedSubmission.title}&quot;
            </h3>
            <p className="mt-1 text-xs text-stone-500">
              Nhập lý do cụ thể để gửi phản hồi thông báo đến người dùng.
            </p>

            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Ví dụ: Hình ảnh mờ hoặc thông tin quán chưa chính xác..."
              className="mt-3 w-full rounded-xl border border-stone-200 p-3 text-xs focus:ring-2 focus:ring-rose-200 outline-none"
            />

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRejectModalOpen(false);
                  setSelectedSubmission(null);
                }}
                className="rounded-full border border-stone-200 px-4 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-50"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={submittingReview}
                onClick={handleRejectSubmission}
                className="rounded-full bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 transition disabled:opacity-50"
              >
                {submittingReview ? "Đang xử lý..." : "Xác nhận từ chối"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CONFIRM DELETE CATALOG PLACE */}
      {deletingPlace && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-place-dialog-title"
        >
          <div className="relative w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center gap-3 text-rose-600">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-rose-100 text-rose-600">
                <AlertCircle className="h-5 w-5" />
              </span>
              <div>
                <h3 id="delete-place-dialog-title" className="font-heading text-base font-bold text-stone-900">
                  Xác nhận xóa địa điểm
                </h3>
                <p className="text-xs text-stone-500">Hành động này không thể hoàn tác</p>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-stone-100 bg-stone-50 p-3 text-xs text-stone-700">
              Bạn có chắc chắn muốn xóa địa điểm <strong className="text-stone-900">&quot;{deletingPlace.title}&quot;</strong> khỏi kho địa điểm chuẩn?
            </div>

            <p className="mt-3 text-xs text-stone-500">
              Địa điểm sẽ bị xóa vĩnh viễn khỏi kho chuẩn và không còn xuất hiện trong các gợi ý hẹn hò hay lịch trình.
            </p>

            <div className="mt-6 flex justify-end gap-2 border-t border-stone-100 pt-4">
              <button
                type="button"
                disabled={deletingLoading}
                onClick={() => {
                  if (!deletingLoading) setDeletingPlace(null);
                }}
                className="rounded-full border border-stone-200 px-4 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-50 transition disabled:opacity-50"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={deletingLoading}
                onClick={handleDeletePlace}
                className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-rose-700 transition disabled:opacity-50"
              >
                {deletingLoading ? "Đang xóa..." : "Xác nhận xóa"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
