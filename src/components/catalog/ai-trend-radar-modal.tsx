"use client";

import React, { useState, useRef } from "react";
import { motion } from "framer-motion";
import {
  Sparkles,
  Flame,
  X,
  Loader2,
  Check,
  AlertCircle,
  Copy,
  Link2,
  ArrowLeft,
  ShieldCheck,
  ExternalLink,
  SlidersHorizontal,
  CheckCircle2,
  RefreshCw,
  Search,
} from "lucide-react";
import { CATALOG_GROUPS, CatalogGroup } from "../../features/catalog/types";

const OCCASIONS = [
  "Tất cả dịp",
  "Tết Nguyên Đán",
  "Valentine 14/2",
  "Quốc tế Phụ nữ 8/3",
  "Tết Trung thu",
  "Phụ nữ Việt Nam 20/10",
  "Nhà giáo Việt Nam 20/11",
  "Giáng sinh",
  "Sinh nhật",
  "Kỷ niệm ngày cưới / yêu nhau",
  "Tân gia",
  "Tốt nghiệp",
  "Cảm ơn / Tri ân",
];

const SEASONS = [
  "Tất cả mùa",
  "Mùa Xuân",
  "Mùa Hạ",
  "Mùa Thu",
  "Mùa Đông",
];

const OCCASION_SEASON_MAP: Record<string, string> = {
  "Tết Nguyên Đán": "Mùa Xuân",
  "Valentine 14/2": "Mùa Xuân",
  "Quốc tế Phụ nữ 8/3": "Mùa Xuân",
  "Tết Trung thu": "Mùa Thu",
  "Phụ nữ Việt Nam 20/10": "Mùa Thu",
  "Nhà giáo Việt Nam 20/11": "Mùa Thu",
  "Giáng sinh": "Mùa Đông",
};

// Cụm 1: Ý Định & Nhu Cầu Tự Nhiên (Natural Intent Prompts)
const NATURAL_INTENT_CHIPS = [
  "quà tặng mẹ dễ ngủ",
  "set quà bạn gái",
  "cà phê cho sếp",
  "máy massage cổ vai gáy",
  "quà sinh nhật dưới 300k",
  "hộp quà doanh nghiệp",
  "set nến thơm tặng bạn gái",
  "quà sức khỏe cho bố",
];

// Cụm 2: Mặt Hàng Thịnh Hành (Hot Trending Items)
const HOT_KEYWORD_CHIPS = [
  "Tai nghe bluetooth",
  "Sạc dự phòng",
  "Nến thơm",
  "Trà thảo mộc",
  "Son môi",
  "Nước hoa",
  "Đồng hồ đeo tay",
];

export type PriceRangeOption = "ALL" | "UNDER_300K" | "FROM_300K_TO_1M" | "OVER_1M";

const PRICE_RANGES: { id: PriceRangeOption; label: string; badge?: string; sub: string }[] = [
  { id: "ALL", label: "Tất cả mức giá", sub: "Mọi tầm ngân sách" },
  { id: "UNDER_300K", label: "< 300k", badge: "Tiết kiệm", sub: "Quà nhỏ tinh tế" },
  { id: "FROM_300K_TO_1M", label: "300k - 1tr", badge: "Phổ biến ⭐", sub: "Tầm trung được chuộng" },
  { id: "OVER_1M", label: "Từ 1 triệu", badge: "Cao cấp 👑", sub: "Từ 1.000.000₫ trở lên" },
];

const SAMPLE_URLS = [
  "https://shopee.vn/Set-Qua-Tang-Nen-Thom-Tinh-Dau-Cao-Cap-Memoha-i.1029384.99887766",
  "https://www.lazada.vn/products/bo-am-tra-gom-su-bat-trang-cao-cap-i22334455.html",
  "https://tiki.vn/may-massage-co-vai-gay-hong-ngoai-thong-minh-p88776655.html",
];

export interface FilterSuggestionItem {
  type: "RELAX_PRICE" | "INCLUDE_NON_MALL" | "CLEAR_OCCASION" | string;
  label: string;
  countGain?: number;
}

export interface TrendQueryAnalysisView {
  coreTerms?: string[];
  expandedTerms?: string[];
  inferredGroups?: CatalogGroup[];
  inferredOccasion?: string;
  effectiveGroups?: CatalogGroup[];
  effectiveOccasion?: string;
  effectiveSeason?: string;
  hasProductIntent?: boolean;
}

export interface PreviewItem {
  originalUrl: string;
  affiliateUrl?: string;
  title: string;
  rawTitle?: string;
  description?: string;
  imageUrl?: string;
  platform?: string;
  provider?: string | null;
  merchantTier?: number | string;
  isOfficialMall?: boolean;
  ratingScore?: number | null;
  salesCount?: number | null;
  priceVnd?: number | null;
  priceRange?: PriceRangeOption | string | null;
  qualityScore?: number;
  qualityReasons?: string[];
  matchReason?: string;
  tags?: Array<string | { type: "LIKE" | "TABOO"; text: string }>;
  groups?: CatalogGroup[];
  source?: string;
  refreshed?: boolean;
  status?: string;
  draftId?: string;
  isDuplicate?: boolean;
}

interface AiTrendRadarModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  showToast: (msg: string, tone?: "success" | "error") => void;
}

function getPlatformBadgeClass(platform?: string): string {
  const p = String(platform || "OTHER").toUpperCase();
  if (p.includes("SHOPEE")) return "bg-orange-50 text-orange-700 border-orange-200";
  if (p.includes("LAZADA")) return "bg-blue-50 text-blue-700 border-blue-200";
  if (p.includes("TIKI")) return "bg-sky-50 text-sky-700 border-sky-200";
  if (p.includes("TIKTOK")) return "bg-stone-900 text-stone-100 border-stone-800";
  return "bg-stone-100 text-stone-700 border-stone-200";
}

function formatPriceRangeLabel(range?: string | null): string {
  if (range === "UNDER_300K") return "< 300k";
  if (range === "FROM_300K_TO_1M") return "300k - 1tr";
  if (range === "OVER_1M") return "Từ 1 triệu";
  return "Tất cả mức giá";
}

function clientAnalyzeQuery(
  rawKeyword: string,
  occasion: string,
  selectedGroups: CatalogGroup[]
): TrendQueryAnalysisView {
  const kw = rawKeyword.trim().toLowerCase();
  const coreTerms: string[] = [];
  const expandedTerms: string[] = [];
  const inferredGroups: CatalogGroup[] = [...selectedGroups];
  let inferredOccasion = occasion !== "Tất cả dịp" ? occasion : undefined;

  if (kw) {
    if (kw.includes("dễ ngủ") || kw.includes("de ngu") || kw.includes("ngủ ngon") || kw.includes("thư giãn")) {
      expandedTerms.push("trà thảo mộc", "nến thơm", "tinh dầu", "gối ngủ");
    }
    if (kw.includes("đau lưng") || kw.includes("mỏi vai") || kw.includes("massage") || kw.includes("sức khỏe")) {
      expandedTerms.push("máy massage", "gối công thái học");
    }
    if (kw.includes("cà phê") || kw.includes("ca phe") || kw.includes("coffee")) {
      coreTerms.push("cà phê");
      expandedTerms.push("phin cà phê", "bình giữ nhiệt");
    }
    if (kw.includes("công nghệ") || kw.includes("tai nghe") || kw.includes("sạc")) {
      expandedTerms.push("tai nghe", "loa bluetooth", "sạc dự phòng");
    }
    if (kw.includes("nến thơm")) coreTerms.push("nến thơm");
    if (kw.includes("trà")) coreTerms.push("trà thảo mộc");
    if (kw.includes("son") || kw.includes("làm đẹp") || kw.includes("skincare")) {
      expandedTerms.push("son môi", "serum", "kem dưỡng");
    }
    if (kw.includes("mẹ") || kw.includes("bố") || kw.includes("cha mẹ")) {
      if (!inferredGroups.includes("Gia đình")) inferredGroups.push("Gia đình");
      if (!inferredGroups.includes("Người lớn tuổi")) inferredGroups.push("Người lớn tuổi");
    }
    if (kw.includes("bạn gái") || kw.includes("bạn trai") || kw.includes("người yêu") || kw.includes("vợ") || kw.includes("chồng")) {
      if (!inferredGroups.includes("Người thương")) inferredGroups.push("Người thương");
    }
    if (kw.includes("sếp") || kw.includes("doanh nghiệp") || kw.includes("đối tác")) {
      if (!inferredGroups.includes("Sếp / Cấp trên")) inferredGroups.push("Sếp / Cấp trên");
    }
    if (!inferredOccasion) {
      if (kw.includes("sinh nhật")) inferredOccasion = "Sinh nhật";
      else if (kw.includes("valentine") || kw.includes("14/2")) inferredOccasion = "Valentine 14/2";
      else if (kw.includes("8/3")) inferredOccasion = "Quốc tế Phụ nữ 8/3";
      else if (kw.includes("20/10")) inferredOccasion = "Phụ nữ Việt Nam 20/10";
      else if (kw.includes("20/11")) inferredOccasion = "Nhà giáo Việt Nam 20/11";
      else if (kw.includes("trung thu")) inferredOccasion = "Tết Trung thu";
      else if (kw.includes("giáng sinh") || kw.includes("noel")) inferredOccasion = "Giáng sinh";
      else if (kw.includes("tết")) inferredOccasion = "Tết Nguyên Đán";
    }
    if (coreTerms.length === 0 && expandedTerms.length === 0) {
      coreTerms.push(rawKeyword.trim());
    }
  }

  return {
    coreTerms,
    expandedTerms,
    inferredGroups,
    inferredOccasion,
    effectiveGroups: selectedGroups.length > 0 ? selectedGroups : inferredGroups,
    effectiveOccasion: occasion !== "Tất cả dịp" ? occasion : inferredOccasion,
    hasProductIntent: Boolean(kw),
  };
}

export function AiTrendRadarModal({
  isOpen,
  onClose,
  onSuccess,
  showToast,
}: AiTrendRadarModalProps) {
  const [activeTab, setActiveTab] = useState<"trend" | "bulk">("trend");
  const [step, setStep] = useState<"filter" | "preview">("filter");
  const [loading, setLoading] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestSeqRef = useRef(0);

  // Tab 1 state: Filter params
  const [keyword, setKeyword] = useState("");
  const [occasion, setOccasion] = useState(OCCASIONS[0]);
  const [season, setSeason] = useState(SEASONS[0]);
  const [selectedGroups, setSelectedGroups] = useState<CatalogGroup[]>([]);
  const [count, setCount] = useState<number>(10);
  const [onlyOfficial, setOnlyOfficial] = useState<boolean>(true);
  const [priceRange, setPriceRange] = useState<PriceRangeOption>("ALL");
  const [seasonNotice, setSeasonNotice] = useState<string | null>(null);

  // Tab 1 Preview results
  const [previewItems, setPreviewItems] = useState<PreviewItem[]>([]);
  const [selectedUrls, setSelectedUrls] = useState<string[]>([]);
  const [rejectedCounts, setRejectedCounts] = useState<Record<string, number>>({});
  const [filterSuggestions, setFilterSuggestions] = useState<FilterSuggestionItem[]>([]);
  const [queryAnalysis, setQueryAnalysis] = useState<TrendQueryAnalysisView | null>(null);
  const [commitErrors, setCommitErrors] = useState<Array<{ originalUrl: string; code?: string; message: string }>>([]);

  // Tab 2 state: Bulk URL import
  const [bulkText, setBulkText] = useState("");

  if (!isOpen) return null;

  const lockedSeason = OCCASION_SEASON_MAP[occasion];

  function invalidatePreviewState() {
    setPreviewItems([]);
    setSelectedUrls([]);
    setRejectedCounts({});
    setFilterSuggestions([]);
    setCommitErrors([]);
  }

  function handleOccasionChange(next: string) {
    const prevMapped = OCCASION_SEASON_MAP[occasion];
    setOccasion(next);
    setSeasonNotice(null);
    invalidatePreviewState();
    const mapped = OCCASION_SEASON_MAP[next];
    if (mapped) {
      setSeason(mapped);
    } else if (prevMapped && season === prevMapped) {
      setSeason(SEASONS[0]);
    }
  }

  function handleSeasonChange(next: string) {
    setSeason(next);
    invalidatePreviewState();
    const mapped = OCCASION_SEASON_MAP[occasion];
    if (mapped && mapped !== next) {
      setSeasonNotice(`Đã chuyển Dịp lễ về "Tất cả dịp" để lọc theo ${next}.`);
      setOccasion(OCCASIONS[0]);
    } else {
      setSeasonNotice(null);
    }
  }

  function handleChipClick(chipText: string) {
    invalidatePreviewState();
    if (keyword.trim().toLowerCase() === chipText.toLowerCase()) {
      setKeyword("");
    } else {
      setKeyword(chipText.slice(0, 120));
    }
  }

  const extractedUrls = bulkText
    .split(/[\n,\s]+/)
    .map((line) => line.trim())
    .filter((line) => /^https?:\/\//i.test(line));

  function buildPayload(
    mode: "preview" | "commit",
    overrides?: {
      priceRange?: PriceRangeOption;
      onlyOfficial?: boolean;
      occasion?: string;
      season?: string;
      keyword?: string;
      selectedUrls?: string[];
    }
  ) {
    const effKeyword = (overrides?.keyword !== undefined ? overrides.keyword : keyword).trim();
    const effOccasion = overrides?.occasion !== undefined ? overrides.occasion : occasion;
    const effLockedSeason = OCCASION_SEASON_MAP[effOccasion];
    const effSeason =
      overrides?.season !== undefined
        ? overrides.season
        : effLockedSeason || season;
    const effOnlyOfficial =
      overrides?.onlyOfficial !== undefined ? overrides.onlyOfficial : onlyOfficial;
    const effPriceRange = overrides?.priceRange !== undefined ? overrides.priceRange : priceRange;
    const urls = overrides?.selectedUrls;
    const selectedCandidates =
      urls && urls.length > 0
        ? previewItems.filter((item) => urls.includes(item.originalUrl))
        : undefined;

    return {
      mode,
      previewOnly: mode === "preview",
      count,
      keyword: effKeyword || undefined,
      occasion: effOccasion === "Tất cả dịp" ? undefined : effOccasion,
      season: effSeason === "Tất cả mùa" ? undefined : effSeason,
      group: selectedGroups.length === 1 ? selectedGroups[0] : undefined,
      groups: selectedGroups.length > 0 ? selectedGroups : undefined,
      onlyOfficial: effOnlyOfficial,
      onlyMall: effOnlyOfficial,
      priceRange: effPriceRange === "ALL" ? undefined : effPriceRange,
      ...(urls && urls.length > 0 ? { selectedUrls: urls, selectedCandidates } : {}),
    };
  }

  function isItemSelectable(item: PreviewItem): boolean {
    if (item.isDuplicate) return false;
    if (item.status && item.status !== "DRAFT" && item.status !== "NEW") return false;
    return Boolean(item.originalUrl);
  }

  // Bước 1 -> Bước 2: Xem trước kết quả AI
  async function handleFetchPreview(overrides?: {
    priceRange?: PriceRangeOption;
    onlyOfficial?: boolean;
    occasion?: string;
    season?: string;
    keyword?: string;
  }) {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setError(null);
    setCommitErrors([]);
    try {
      const payload = buildPayload("preview", overrides);
      const res = await fetch("/api/admin/catalog-ai/trending", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (seq !== requestSeqRef.current) return;

      if (!res.ok) {
        throw new Error(data.error?.message || data.message || "Không thể lấy trước kết quả quét AI.");
      }

      const items: PreviewItem[] = Array.isArray(data.items) ? data.items : [];
      setPreviewItems(items);
      // Chọn sẵn các món hợp lệ chưa bị trùng cứng
      const selectableUrls = items.filter(isItemSelectable).map((i) => i.originalUrl);
      setSelectedUrls(selectableUrls);
      setRejectedCounts(data.rejectedCounts || {});
      setFilterSuggestions(Array.isArray(data.filterSuggestions) ? data.filterSuggestions : []);
      setQueryAnalysis(
        data.queryAnalysis ||
          clientAnalyzeQuery(
            overrides?.keyword !== undefined ? overrides.keyword : keyword,
            overrides?.occasion !== undefined ? overrides.occasion : occasion,
            selectedGroups
          )
      );
      setStep("preview");
    } catch (err: any) {
      if (seq !== requestSeqRef.current) return;
      setError(err.message || "Lỗi khi quét xem trước.");
      showToast(err.message || "Lỗi quét xem trước", "error");
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }

  // Luồng 1-Chạm: Quét & Tạo nháp ngay
  async function handleDirectScan(e: React.FormEvent) {
    e.preventDefault();
    if (loading || committing) return;
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setError(null);
    try {
      const payload = buildPayload("commit");
      const res = await fetch("/api/admin/catalog-ai/trending", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (seq !== requestSeqRef.current) return;

      if (!res.ok) {
        throw new Error(data.error?.message || data.message || "Quét xu hướng quà tặng thất bại.");
      }

      const created = data.createdCount ?? 0;
      const refreshed = data.refreshedCount ?? 0;
      if (created + refreshed === 0) {
        // Nếu 0 kết quả khi quét trực tiếp, chuyển sang màn hình Preview để Admin thấy thống kê và nút Nới lỏng 1-chạm
        setPreviewItems([]);
        setSelectedUrls([]);
        setRejectedCounts(data.rejectedCounts || {});
        setFilterSuggestions(Array.isArray(data.filterSuggestions) ? data.filterSuggestions : []);
        setQueryAnalysis(data.queryAnalysis || clientAnalyzeQuery(keyword, occasion, selectedGroups));
        setStep("preview");
        return;
      }

      showToast(
        created > 0
          ? `Đã quét và tạo ${created} bản nháp quà tặng vào hàng đợi thành công!${
              refreshed > 0 ? ` (${refreshed} gợi ý đã có sẵn trong hàng đợi)` : ""
            }`
          : `Các gợi ý phù hợp đã có sẵn trong hàng đợi nháp (${refreshed} bản nháp).`,
        "success"
      );
      onSuccess();
      onClose();
    } catch (err: any) {
      if (seq !== requestSeqRef.current) return;
      setError(err.message || "Không thể quét quà trending.");
      showToast(err.message || "Lỗi quét xu hướng", "error");
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }

  // Bước 2: Đưa các món đã chọn vào Hàng đợi duyệt
  async function handleCommitSelected() {
    if (selectedUrls.length === 0 || committing || loading) {
      if (selectedUrls.length === 0) {
        showToast("Vui lòng chọn ít nhất 1 sản phẩm để đưa vào hàng đợi.", "error");
      }
      return;
    }
    setCommitting(true);
    setError(null);
    setCommitErrors([]);
    try {
      const payload = buildPayload("commit", { selectedUrls });
      const res = await fetch("/api/admin/catalog-ai/trending", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error?.message || data.message || "Lưu bản nháp thất bại.");
      }

      const itemErrors: Array<{ originalUrl: string; code?: string; message: string }> = Array.isArray(
        data.errors
      )
        ? data.errors
        : [];
      const created = data.createdCount ?? 0;
      const refreshed = data.refreshedCount ?? 0;
      const totalSaved = created + refreshed;

      if (itemErrors.length > 0 && totalSaved === 0) {
        setCommitErrors(itemErrors);
        throw new Error(
          itemErrors[0]?.message || "Không thể lưu các sản phẩm đã chọn. Vui lòng kiểm tra lại."
        );
      }

      if (itemErrors.length > 0) {
        setCommitErrors(itemErrors);
        const failedUrlSet = new Set(itemErrors.map((e) => e.originalUrl));
        setSelectedUrls((prev) => prev.filter((u) => failedUrlSet.has(u)));
        onSuccess();
        showToast(
          `Đã lưu ${totalSaved} món vào hàng đợi (${itemErrors.length} món lỗi được giữ lại để thử lại).`,
          "error"
        );
        return;
      }

      const finalCount = totalSaved > 0 ? totalSaved : selectedUrls.length;
      showToast(
        `Đã đưa ${finalCount} sản phẩm được chọn vào Hàng đợi duyệt nháp!`,
        "success"
      );
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "Không thể lưu sản phẩm.");
      showToast(err.message || "Lỗi lưu bản nháp", "error");
    } finally {
      setCommitting(false);
    }
  }

  // Nới lỏng bộ lọc 1-chạm và tự động quét lại Preview
  function handleRelaxPrice() {
    setPriceRange("ALL");
    void handleFetchPreview({ priceRange: "ALL" });
  }

  function handleRelaxMall() {
    setOnlyOfficial(false);
    void handleFetchPreview({ onlyOfficial: false });
  }

  function handleClearOccasion() {
    const cleanedKeyword = keyword
      .replace(/\b(dịp\s+)?(sinh\s+nhật|valentine|14\/2|8\/3|20\/10|20\/11|trung\s+thu|giáng\s+sinh|noel|tết(\s+nguyên\s+đán)?)\b/gi, "")
      .replace(/\s{2,}/g, " ")
      .trim();
    setOccasion(OCCASIONS[0]);
    if (lockedSeason) {
      setSeason(SEASONS[0]);
    }
    if (cleanedKeyword !== keyword) {
      setKeyword(cleanedKeyword);
    }
    void handleFetchPreview({
      occasion: OCCASIONS[0],
      season: lockedSeason ? SEASONS[0] : season,
      keyword: cleanedKeyword,
    });
  }

  function handleRelaxAll() {
    setPriceRange("ALL");
    setOnlyOfficial(false);
    void handleFetchPreview({ priceRange: "ALL", onlyOfficial: false });
  }

  function handleApplySuggestion(s: FilterSuggestionItem) {
    if (s.type === "RELAX_PRICE") {
      handleRelaxPrice();
    } else if (s.type === "INCLUDE_NON_MALL") {
      handleRelaxMall();
    } else if (s.type === "CLEAR_OCCASION") {
      handleClearOccasion();
    } else {
      handleRelaxAll();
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
        showToast(
          `Đã trích xuất & đưa ${succeeded} món vào hàng đợi nháp!${failed > 0 ? ` (${failed} link lỗi)` : ""}`,
          "success"
        );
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

  const selectableItems = previewItems.filter(isItemSelectable);
  const outsidePriceCount =
    (rejectedCounts.OUTSIDE_PRICE_RANGE || 0) + (rejectedCounts.UNKNOWN_PRICE || 0);
  const unverifiedMerchantCount =
    (rejectedCounts.UNVERIFIED_MERCHANT || 0) + (rejectedCounts.NON_MALL || 0);
  const filteredOutCount = rejectedCounts.FILTERED_OUT || 0;
  const duplicateCount = rejectedCounts.DUPLICATE || 0;

  const shouldShowSuggestionBanner =
    previewItems.length < count ||
    outsidePriceCount > 0 ||
    unverifiedMerchantCount > 0 ||
    filterSuggestions.length > 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-trend-radar-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={() => {
        if (!loading && !committing) onClose();
      }}
    >
      <motion.div
        layout
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.2 }}
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${
          activeTab === "trend" && step === "preview" ? "max-w-3xl" : "max-w-2xl"
        } bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-stone-200 relative overflow-hidden max-h-[92vh] flex flex-col transition-all duration-200`}
      >
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-stone-200/80 shrink-0">
          <div className="flex items-center gap-3">
            {activeTab === "trend" && step === "preview" ? (
              <button
                type="button"
                onClick={() => {
                  setStep("filter");
                  setError(null);
                }}
                className="p-2 -ml-1 text-stone-600 hover:text-stone-900 bg-stone-100 hover:bg-stone-200 rounded-xl transition-colors cursor-pointer"
                title="Quay lại bộ lọc"
              >
                <ArrowLeft size={18} />
              </button>
            ) : (
              <span className="p-2 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-sm">
                <Sparkles size={18} />
              </span>
            )}
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2
                  id="ai-trend-radar-modal-title"
                  className="text-base sm:text-lg font-bold uppercase tracking-wide text-stone-900"
                >
                  {activeTab === "trend" && step === "preview"
                    ? "XEM TRƯỚC & CHỌN LỌC QUÀ AI"
                    : "QUÉT QUÀ TRENDING AI & NHẬP HÀNG LOẠT"}
                </h2>
                {activeTab === "trend" && step === "preview" ? (
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold font-mono">
                    {previewItems.length} sản phẩm
                  </span>
                ) : (
                  <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-bold">
                    CAT-04 v2.0
                  </span>
                )}
              </div>
              <p className="text-xs text-stone-600 mt-0.5">
                {activeTab === "trend" && step === "preview"
                  ? "Kiểm tra lý do gợi ý AI, giá thực tế và tích chọn những món quà ưng ý nhất để đưa vào hàng đợi duyệt."
                  : "Tìm kiếm ngữ nghĩa thông minh theo câu tự nhiên & tự động đồng bộ hoa hồng AccessTrade"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading || committing}
            className="size-8 rounded-full bg-stone-100 text-stone-500 hover:text-stone-800 hover:bg-stone-200 grid place-items-center transition-colors cursor-pointer"
            title="Đóng"
          >
            <X size={16} />
          </button>
        </div>

        {/* Tab Switcher (Ẩn khi đang ở màn hình Preview step 2 để tập trung duyệt) */}
        {step === "filter" && (
          <div className="flex p-1 bg-stone-100 rounded-2xl border border-stone-200/80 my-4 shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveTab("trend");
                setError(null);
              }}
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
              onClick={() => {
                setActiveTab("bulk");
                setError(null);
              }}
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
        )}

        {/* Error Alert */}
        {error && (
          <div
            role="alert"
            aria-live="assertive"
            className="mt-3 mb-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2 shrink-0"
          >
            <AlertCircle size={15} className="shrink-0" />
            <span className="flex-1">{error}</span>
          </div>
        )}

        {/* Content Body */}
        {activeTab === "trend" && step === "preview" ? (
          /* ========================================================
             BƯỚC 2: MÀN HÌNH PREVIEW & SELECTIVE IMPORT
             ======================================================== */
          <div className="flex-1 overflow-y-auto pt-4 space-y-3.5 pr-1 text-xs text-stone-700">
            {/* 1. Chips Ngữ Cảnh AI Đã Hiểu (queryAnalysis) */}
            {queryAnalysis &&
              ((queryAnalysis.coreTerms && queryAnalysis.coreTerms.length > 0) ||
                (queryAnalysis.expandedTerms && queryAnalysis.expandedTerms.length > 0) ||
                (queryAnalysis.effectiveGroups && queryAnalysis.effectiveGroups.length > 0) ||
                queryAnalysis.effectiveOccasion) && (
                <div className="p-3 rounded-2xl bg-purple-50/60 border border-purple-200/80 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-purple-900">
                    <Sparkles size={13} className="text-purple-600 shrink-0" />
                    <span>Ngữ cảnh AI đã phân tích từ yêu cầu của bạn:</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    {queryAnalysis.coreTerms?.map((term) => (
                      <span
                        key={`core-${term}`}
                        className="px-2 py-0.5 rounded-lg bg-white text-purple-900 border border-purple-200 font-semibold"
                      >
                        🎯 Trọng tâm: {term}
                      </span>
                    ))}
                    {queryAnalysis.expandedTerms?.slice(0, 6).map((term) => (
                      <span
                        key={`exp-${term}`}
                        className="px-2 py-0.5 rounded-lg bg-purple-100/70 text-purple-800 border border-purple-200/60 font-medium"
                      >
                        + Mở rộng: {term}
                      </span>
                    ))}
                    {queryAnalysis.effectiveGroups?.map((grp) => (
                      <span
                        key={`grp-${grp}`}
                        className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold"
                      >
                        👤 Đối tượng: {grp}
                      </span>
                    ))}
                    {queryAnalysis.effectiveOccasion && (
                      <span className="px-2 py-0.5 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 font-semibold">
                        🎉 Dịp: {queryAnalysis.effectiveOccasion}
                      </span>
                    )}
                  </div>
                </div>
              )}

            {/* 2. Thanh Công Cụ Chọn Tất Cả / Bỏ Chọn */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-stone-50/90 rounded-2xl border border-stone-200/80">
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={
                      selectableItems.length > 0 &&
                      selectedUrls.length === selectableItems.length
                    }
                    disabled={selectableItems.length === 0}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedUrls(selectableItems.map((i) => i.originalUrl));
                      } else {
                        setSelectedUrls([]);
                      }
                    }}
                    className="size-4 rounded text-[#6C896F] focus:ring-[#6C896F]/30 cursor-pointer"
                  />
                  <span className="font-bold text-stone-800">
                    Chọn tất cả ({selectedUrls.length}/{selectableItems.length} món có thể lưu)
                  </span>
                </label>

                {selectedUrls.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedUrls([])}
                    className="text-[11px] font-semibold text-stone-500 hover:text-stone-800 underline cursor-pointer"
                  >
                    Bỏ chọn hết
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStep("filter")}
                  className="px-3 py-1.5 text-[11px] font-semibold text-stone-700 hover:text-stone-900 bg-white border border-stone-200 rounded-xl hover:bg-stone-100 transition-colors cursor-pointer inline-flex items-center gap-1"
                >
                  <ArrowLeft size={12} />
                  <span>Quay lại bộ lọc</span>
                </button>
              </div>
            </div>

            {/* 3. Filter Suggestion Banner (Thống kê bộ lọc & Nới lỏng 1-chạm) */}
            {shouldShowSuggestionBanner && (
              <div className="p-3.5 bg-amber-50/90 border border-amber-200/90 rounded-2xl space-y-2.5">
                <div className="flex items-start gap-2">
                  <SlidersHorizontal size={15} className="text-amber-700 shrink-0 mt-0.5" />
                  <div className="flex-1 text-[11px] text-amber-950 leading-relaxed space-y-1">
                    <p>
                      Đã tìm thấy <strong>{previewItems.length}</strong> / <strong>{count}</strong> sản phẩm mong muốn.
                      {(outsidePriceCount > 0 || unverifiedMerchantCount > 0 || filteredOutCount > 0 || duplicateCount > 0) && (
                        <>
                          {" "}Thống kê loại trừ:{" "}
                          {outsidePriceCount > 0 && (
                            <span>
                              <strong>{outsidePriceCount}</strong> món ngoài khoảng giá{" "}
                              <strong>({formatPriceRangeLabel(priceRange)})</strong>
                              {unverifiedMerchantCount > 0 || filteredOutCount > 0 ? ", " : ". "}
                            </span>
                          )}
                          {unverifiedMerchantCount > 0 && (
                            <span>
                              <strong>{unverifiedMerchantCount}</strong> món từ Shop thường (chưa có Mall)
                              {filteredOutCount > 0 ? ", " : ". "}
                            </span>
                          )}
                          {filteredOutCount > 0 && (
                            <span>
                              <strong>{filteredOutCount}</strong> món khác dịp/nhóm đối tượng.{" "}
                            </span>
                          )}
                          {duplicateCount > 0 && (
                            <span>
                              (<strong>{duplicateCount}</strong> món đã có trong kho).
                            </span>
                          )}
                        </>
                      )}
                    </p>
                  </div>
                </div>

                {/* Các nút Nới rộng bộ lọc 1-chạm */}
                <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-amber-200/60">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                    Nới rộng bộ lọc 1-chạm:
                  </span>

                  {filterSuggestions.length > 0 ? (
                    filterSuggestions.map((s, idx) => (
                      <button
                        key={`${s.type}-${idx}`}
                        type="button"
                        disabled={loading}
                        onClick={() => handleApplySuggestion(s)}
                        className="px-2.5 py-1 text-[11px] font-bold bg-white hover:bg-amber-100/70 text-amber-900 border border-amber-300 rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1 shadow-2xs"
                      >
                        <RefreshCw size={11} className={loading ? "animate-spin" : ""} />
                        <span>
                          {s.label}
                          {s.countGain ? ` (+${s.countGain} món)` : ""}
                        </span>
                      </button>
                    ))
                  ) : (
                    <>
                      {priceRange !== "ALL" && (
                        <button
                          type="button"
                          disabled={loading}
                          onClick={handleRelaxPrice}
                          className="px-2.5 py-1 text-[11px] font-bold bg-white hover:bg-amber-100/70 text-amber-900 border border-amber-300 rounded-lg transition-colors cursor-pointer"
                        >
                          🔄 Nới rộng sang &apos;Tất cả mức giá&apos;
                        </button>
                      )}
                      {onlyOfficial && (
                        <button
                          type="button"
                          disabled={loading}
                          onClick={handleRelaxMall}
                          className="px-2.5 py-1 text-[11px] font-bold bg-white hover:bg-amber-100/70 text-amber-900 border border-amber-300 rounded-lg transition-colors cursor-pointer"
                        >
                          🔓 Bao gồm cả Shop uy tín (Tắt chỉ Mall)
                        </button>
                      )}
                      {occasion !== "Tất cả dịp" && (
                        <button
                          type="button"
                          disabled={loading}
                          onClick={handleClearOccasion}
                          className="px-2.5 py-1 text-[11px] font-bold bg-white hover:bg-amber-100/70 text-amber-900 border border-amber-300 rounded-lg transition-colors cursor-pointer"
                        >
                          🎉 Mở rộng sang &apos;Tất cả dịp&apos;
                        </button>
                      )}
                      {priceRange !== "ALL" && onlyOfficial && (
                        <button
                          type="button"
                          disabled={loading}
                          onClick={handleRelaxAll}
                          className="px-2.5 py-1 text-[11px] font-bold bg-amber-600 hover:bg-amber-700 text-white rounded-lg transition-colors cursor-pointer"
                        >
                          ⚡ Nới lỏng toàn bộ & Quét lại
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Lỗi từng món khi commit (nếu có) */}
            {commitErrors.length > 0 && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 space-y-1 text-[11px]">
                <div className="font-bold">Một số sản phẩm chưa lưu được:</div>
                {commitErrors.map((err, i) => (
                  <div key={i} className="truncate">
                    • {err.message} ({err.originalUrl})
                  </div>
                ))}
              </div>
            )}

            {/* 4. Danh Sách Thẻ Sản Phẩm Xem Trước (PreviewProductCard) */}
            {previewItems.length === 0 ? (
              <div className="py-12 text-center space-y-3 bg-stone-50/50 rounded-2xl border border-dashed border-stone-200">
                <div className="size-12 rounded-full bg-stone-100 text-stone-400 mx-auto flex items-center justify-center">
                  <SlidersHorizontal size={22} />
                </div>
                <div className="space-y-1 px-4">
                  <p className="text-sm font-bold text-stone-800">
                    Không tìm thấy sản phẩm nào khớp toàn bộ tiêu chí hiện tại
                  </p>
                  <p className="text-xs text-stone-500 max-w-md mx-auto">
                    Hãy bấm các nút <strong>Nới rộng bộ lọc 1-chạm</strong> phía trên hoặc quay lại chỉnh câu tìm kiếm tự nhiên để khám phá thêm quà tặng.
                  </p>
                </div>
                <div className="flex justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep("filter")}
                    className="px-4 py-2 text-xs font-bold rounded-xl bg-stone-800 hover:bg-stone-900 text-white transition-colors cursor-pointer"
                  >
                    ← Quay lại chỉnh bộ lọc
                  </button>
                </div>
              </div>
            ) : (
              <div className="max-h-[48vh] overflow-y-auto space-y-2.5 pr-1">
                {previewItems.map((item) => {
                  const selectable = isItemSelectable(item);
                  const isSelected = selectable && selectedUrls.includes(item.originalUrl);
                  const isMall =
                    Boolean(item.isOfficialMall) ||
                    item.merchantTier === 1 ||
                    item.merchantTier === "OFFICIAL_MALL";
                  const isExistingDraft = Boolean(item.refreshed) || item.status === "DRAFT";
                  const isClosedDuplicate =
                    Boolean(item.isDuplicate) ||
                    (Boolean(item.status) && item.status !== "DRAFT" && item.status !== "NEW");

                  return (
                    <div
                      key={item.originalUrl}
                      role="checkbox"
                      aria-checked={isSelected}
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if ((e.key === " " || e.key === "Enter") && selectable) {
                          e.preventDefault();
                          setSelectedUrls((prev) =>
                            prev.includes(item.originalUrl)
                              ? prev.filter((u) => u !== item.originalUrl)
                              : [...prev, item.originalUrl]
                          );
                        }
                      }}
                      onClick={() => {
                        if (!selectable) return;
                        setSelectedUrls((prev) =>
                          prev.includes(item.originalUrl)
                            ? prev.filter((u) => u !== item.originalUrl)
                            : [...prev, item.originalUrl]
                        );
                      }}
                      className={`p-3.5 rounded-2xl border transition-all duration-150 flex items-start gap-3.5 relative ${
                        !selectable
                          ? "border-stone-200 bg-stone-50/70 opacity-75 cursor-not-allowed"
                          : isSelected
                            ? "border-[#6C896F] bg-emerald-50/35 shadow-xs ring-1 ring-[#6C896F]/30 cursor-pointer"
                            : "border-stone-200 hover:border-stone-300 bg-white cursor-pointer"
                      }`}
                    >
                      {/* Checkbox Tròn */}
                      <div className="pt-1 shrink-0">
                        <div
                          className={`size-5 rounded-full border flex items-center justify-center transition-colors ${
                            !selectable
                              ? "border-stone-300 bg-stone-200 text-stone-400"
                              : isSelected
                                ? "bg-[#6C896F] border-[#6C896F] text-white"
                                : "border-stone-300 bg-white"
                          }`}
                        >
                          {isSelected && <Check size={12} strokeWidth={3} />}
                        </div>
                      </div>

                      {/* Ảnh Sản Phẩm */}
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="size-20 rounded-xl object-cover border border-stone-200/80 shrink-0 bg-stone-100"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src =
                              "https://images.unsplash.com/photo-1549465220-1a8b9238cd48?w=300&auto=format&fit=crop&q=80";
                          }}
                        />
                      ) : (
                        <div className="size-20 rounded-xl border border-stone-200 bg-stone-100 flex items-center justify-center text-stone-400 shrink-0">
                          <Sparkles size={20} />
                        </div>
                      )}

                      {/* Thông Tin Sản Phẩm */}
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-xs sm:text-sm font-bold text-stone-900 line-clamp-2 leading-snug">
                            {item.title}
                          </h4>

                          {/* Điểm AI Quality Score */}
                          <div className="flex items-center gap-1.5 shrink-0">
                            {isClosedDuplicate && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-200 text-stone-700">
                                Đã có trong kho
                              </span>
                            )}
                            {isExistingDraft && !isClosedDuplicate && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                                Đã có nháp
                              </span>
                            )}
                            {item.qualityScore != null && (
                              <span className="text-[11px] font-bold font-mono px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-50 to-emerald-50 text-amber-900 border border-amber-200">
                                {item.qualityScore}/100 ⭐
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Badges Sàn, Shop, Mall, Giá thực tế VNĐ */}
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span
                            className={`px-1.5 py-0.5 rounded font-bold uppercase text-[10px] border ${getPlatformBadgeClass(
                              item.platform
                            )}`}
                          >
                            {item.platform || "TMĐT"}
                          </span>

                          {isMall && (
                            <span className="px-1.5 py-0.5 rounded font-bold flex items-center gap-0.5 bg-rose-50 text-rose-700 border border-rose-200 text-[10px]">
                              <ShieldCheck size={11} /> Mall / Chính hãng
                            </span>
                          )}

                          {item.provider && (
                            <span className="text-stone-600 font-medium truncate max-w-[160px]">
                              {item.provider}
                            </span>
                          )}

                          {item.ratingScore != null && item.ratingScore > 0 && (
                            <span className="text-amber-600 font-bold">
                              ★ {Number(item.ratingScore).toFixed(1)}
                            </span>
                          )}

                          {item.salesCount != null && item.salesCount > 0 && (
                            <span className="text-stone-500">
                              • {item.salesCount >= 1000
                                ? `${(item.salesCount / 1000).toFixed(1)}k`
                                : item.salesCount}{" "}
                              đã bán
                            </span>
                          )}

                          <span className="text-stone-300">|</span>

                          {/* Giá tiền thực tế VNĐ */}
                          {item.priceVnd != null && item.priceVnd > 0 ? (
                            <span className="font-mono font-bold text-stone-900 text-xs sm:text-sm">
                              {new Intl.NumberFormat("vi-VN", {
                                style: "currency",
                                currency: "VND",
                              }).format(item.priceVnd)}
                            </span>
                          ) : (
                            <span className="text-stone-500 italic">Giá cập nhật khi duyệt</span>
                          )}

                          {item.priceRange && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-100 text-stone-600 font-medium">
                              {formatPriceRangeLabel(item.priceRange)}
                            </span>
                          )}
                        </div>

                        {/* Hộp Lý do gợi ý (matchReason) */}
                        <div className="flex items-center gap-1.5 text-[11px] text-emerald-900 bg-emerald-50/85 px-2.5 py-1.5 rounded-xl border border-emerald-200/70">
                          <Sparkles size={12} className="text-emerald-600 shrink-0" />
                          <span className="font-medium line-clamp-2">
                            <strong>Lý do gợi ý:</strong>{" "}
                            {item.matchReason ||
                              "Phù hợp với tiêu chí bộ lọc, đối tượng nhận và ngữ cảnh dịp tặng quà."}
                          </span>
                        </div>
                      </div>

                      {/* Link gốc ngoài sàn */}
                      <a
                        href={item.originalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="p-1.5 text-stone-400 hover:text-stone-800 hover:bg-stone-100 rounded-lg shrink-0"
                        title="Xem link sản phẩm gốc trên sàn"
                      >
                        <ExternalLink size={14} />
                      </a>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : activeTab === "trend" ? (
          /* ========================================================
             BƯỚC 1: CẤU HÌNH BỘ LỌC & CÂU TÌM KIẾM TỰ NHIÊN
             ======================================================== */
          <form
            id="trend-radar-form"
            onSubmit={handleDirectScan}
            className="flex-1 overflow-y-auto space-y-4 pr-1 text-xs text-stone-700"
          >
            {/* 1. Ô nhập câu tìm kiếm tự nhiên (tối đa 120 ký tự) + Smart Prompt Chips */}
            <div className="p-3.5 rounded-2xl border border-stone-200/90 bg-stone-50/50 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label
                  htmlFor="trend-keyword"
                  className="font-semibold text-stone-800 flex items-center gap-1.5"
                >
                  <Sparkles size={14} className="text-amber-500" />
                  <span>1. Tìm kiếm thông minh & Ý định tặng quà (AI Semantic Search)</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 font-semibold">
                    Hỗ trợ câu tự nhiên
                  </span>
                  <span className="text-[11px] text-stone-400 font-mono">
                    {keyword.length}/120
                  </span>
                </div>
              </div>

              <div className="relative">
                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none"
                />
                <input
                  id="trend-keyword"
                  type="text"
                  maxLength={120}
                  value={keyword}
                  onChange={(e) => {
                    setKeyword(e.target.value.slice(0, 120));
                    invalidatePreviewState();
                  }}
                  placeholder='VD: "quà tặng mẹ dễ ngủ", "set quà bạn gái", "cà phê cho sếp", "máy massage cổ vai gáy"...'
                  className="w-full h-10 pl-9 pr-9 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#6C896F]/30 text-stone-800 placeholder:text-stone-400 font-medium"
                />
                {keyword && (
                  <button
                    type="button"
                    aria-label="Xóa từ khóa"
                    onClick={() => {
                      setKeyword("");
                      invalidatePreviewState();
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 size-6 rounded-full hover:bg-stone-100 text-stone-400 hover:text-stone-700 grid place-items-center cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              <p className="text-[11px] text-stone-500">
                💡 AI tự động nhận diện mặt hàng, đối tượng nhận và ngữ cảnh trong câu tự nhiên để chọn quà tối ưu nhất.
              </p>

              {/* Cụm 1: Smart Prompt Chips theo ý định tự nhiên */}
              <div className="space-y-1.5 pt-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500 block">
                  Gợi ý nhanh theo ý định & nhu cầu tự nhiên:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {NATURAL_INTENT_CHIPS.map((chip) => {
                    const active = keyword.trim().toLowerCase() === chip.toLowerCase();
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => handleChipClick(chip)}
                        className={`px-2.5 py-1 text-[11px] rounded-full border transition-all cursor-pointer ${
                          active
                            ? "border-[#6C896F] bg-emerald-50/90 font-semibold text-emerald-950 shadow-2xs"
                            : "border-stone-200 bg-white hover:bg-stone-50 text-stone-700"
                        }`}
                      >
                        ✨ {chip}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Cụm 2: Mặt hàng thịnh hành */}
              <div className="space-y-1.5 pt-0.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500 block">
                  Mặt hàng thịnh hành:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {HOT_KEYWORD_CHIPS.map((chip) => {
                    const active = keyword.trim().toLowerCase() === chip.toLowerCase();
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => handleChipClick(chip)}
                        className={`px-2.5 py-1 text-[11px] rounded-full border transition-all cursor-pointer ${
                          active
                            ? "border-[#6C896F] bg-emerald-50/90 font-semibold text-emerald-950 shadow-2xs"
                            : "border-stone-200 bg-white hover:bg-stone-50 text-stone-700"
                        }`}
                      >
                        {chip}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 2. Dịp lễ HOẶC Mùa trong năm */}
            <div className="p-3.5 rounded-2xl border border-stone-200/90 bg-stone-50/40 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label htmlFor="trend-occasion" className="font-semibold text-stone-800 block">
                  2. Chọn Dịp Lễ HOẶC Mùa Trong Năm (chỉ cần chọn 1 trong 2)
                </label>
                {lockedSeason && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-100 text-amber-900 border border-amber-200">
                    ✨ Đã tự động suy diễn mùa theo dịp lễ ({lockedSeason} • Theo dịp {occasion})
                  </span>
                )}
              </div>

              <div>
                <span className="text-[11px] font-medium text-stone-600 block mb-1">
                  Chọn Dịp Lễ Kỷ Niệm (Occasion):
                </span>
                <select
                  id="trend-occasion"
                  value={occasion}
                  onChange={(e) => handleOccasionChange(e.target.value)}
                  className="w-full h-10 px-3 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                >
                  {OCCASIONS.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-medium text-stone-600">
                    Hoặc Chọn Mùa Trong Năm (Season):
                  </span>
                  {lockedSeason && (
                    <span className="text-[11px] text-amber-800 font-medium">
                      ✨ Đã tự động chọn {lockedSeason} theo dịp {occasion} (Chỉ cần chọn Dịp lễ hoặc Mùa)
                    </span>
                  )}
                </div>
                {seasonNotice && !lockedSeason && (
                  <p className="mb-2 text-[11px] text-stone-600 bg-white border border-stone-200 rounded-lg px-2.5 py-1">
                    {seasonNotice}
                  </p>
                )}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {SEASONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => handleSeasonChange(s)}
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
                      onClick={() => {
                        invalidatePreviewState();
                        setSelectedGroups((curr) =>
                          sel ? curr.filter((x) => x !== g) : [...curr, g]
                        );
                      }}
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
                4. Số Lượng Quà Cần Quét:
              </label>
              <div className="flex gap-2">
                {[5, 10, 15, 20].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      invalidatePreviewState();
                      setCount(num);
                    }}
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

            {/* 5. BỘ LỌC NÂNG CAO (CHÍNH HÃNG & KHOẢNG GIÁ) */}
            <div className="pt-2 border-t border-stone-200/80 space-y-3">
              <label className="font-semibold text-stone-800 block text-xs">
                5. Tiêu Chuẩn Chất Lượng & Phân Khúc Giá (Nâng Cao):
              </label>

              {/* 5.1 Toggle Mall / Official */}
              <div
                className={`flex items-start justify-between p-3.5 rounded-2xl border transition-all duration-200 ${
                  onlyOfficial
                    ? "bg-gradient-to-r from-emerald-50/70 via-stone-50 to-amber-50/50 border-emerald-200/80"
                    : "bg-amber-50/60 border-amber-200"
                }`}
              >
                <div className="flex items-start gap-2.5 pr-2">
                  <div
                    className={`p-1.5 rounded-xl shrink-0 mt-0.5 ${
                      onlyOfficial
                        ? "bg-emerald-100/90 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    <ShieldCheck
                      size={18}
                      className={onlyOfficial ? "text-[#6C896F]" : "text-amber-700"}
                    />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold text-stone-900">
                        Chỉ quét Gian hàng Chính hãng (Mall / Official)
                      </span>
                      <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-[#EE4D2D] text-white">
                        Mall
                      </span>
                      <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-[#0F1568] text-white">
                        LazMall
                      </span>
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
                  onClick={() => {
                    invalidatePreviewState();
                    setOnlyOfficial(!onlyOfficial);
                  }}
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
                        onClick={() => {
                          invalidatePreviewState();
                          setPriceRange(pr.id);
                        }}
                        className={`p-2.5 rounded-xl border text-left transition-all duration-150 cursor-pointer flex flex-col justify-between ${
                          isSelected
                            ? "border-[#6C896F] bg-emerald-50/70 shadow-xs ring-2 ring-[#6C896F]/20"
                            : "border-stone-200 bg-white hover:bg-stone-50/80 hover:border-stone-300"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span
                            className={`text-xs font-bold font-mono ${
                              isSelected ? "text-emerald-950" : "text-stone-800"
                            }`}
                          >
                            {pr.label}
                          </span>
                          {pr.badge && (
                            <span
                              className={`text-[9px] px-1.5 py-0.2 rounded-md font-medium ${
                                isSelected
                                  ? "bg-[#6C896F] text-white"
                                  : "bg-stone-100 text-stone-600"
                              }`}
                            >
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
          <form
            id="bulk-import-form"
            onSubmit={handleBulkImport}
            className="flex-1 overflow-y-auto space-y-4 pr-1 text-xs text-stone-700"
          >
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
                  Số link hợp lệ phát hiện:{" "}
                  <strong className="text-stone-800 font-semibold">{extractedUrls.length}</strong> /
                  20 tối đa
                </span>
                <span>Hỗ trợ Shopee, Lazada, Tiki, TikTok Shop</span>
              </div>
            </div>

            <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 text-[11px] text-stone-600 space-y-1">
              <p className="font-semibold text-stone-800">💡 Lưu ý khi nhập hàng loạt:</p>
              <p>
                • AI sẽ tự động bóc tách tên, ảnh, shop và tự động tạo deep link hoa hồng AccessTrade.
              </p>
              <p>
                • Các món quà sau khi trích xuất sẽ được đưa vào{" "}
                <strong>Hàng đợi Duyệt nháp</strong> để Admin kiểm tra trước khi xuất bản.
              </p>
            </div>
          </form>
        )}

        {/* Footer Actions */}
        <div className="pt-4 border-t border-stone-200/80 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div>
            {activeTab === "trend" && step === "preview" && (
              <span className="text-xs text-stone-600">
                Đã chọn:{" "}
                <strong className="text-stone-900 font-bold">{selectedUrls.length}</strong> /{" "}
                {selectableItems.length} món có thể lưu
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={loading || committing}
              className="px-4 py-2 text-xs font-medium rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-700 cursor-pointer"
            >
              Hủy bỏ (Esc)
            </button>

            {activeTab === "trend" && step === "preview" ? (
              <button
                type="button"
                onClick={() => void handleCommitSelected()}
                disabled={committing || selectedUrls.length === 0}
                className="px-5 py-2 text-xs font-bold rounded-xl bg-[#6C896F] hover:bg-[#5B755E] text-white flex items-center gap-2 shadow-xs transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
              >
                {committing ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Đang lưu {selectedUrls.length} món...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={14} />
                    <span>Đưa vào Hàng đợi duyệt ({selectedUrls.length} món)</span>
                  </>
                )}
              </button>
            ) : activeTab === "trend" ? (
              <>
                {/* Nút phụ: Quét & Tạo nháp ngay */}
                <button
                  type="submit"
                  form="trend-radar-form"
                  disabled={loading}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-amber-300 bg-amber-50/70 hover:bg-amber-100/80 text-amber-900 flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Flame size={13} className="text-amber-600" />
                  )}
                  <span>Quét & Tạo nháp ngay</span>
                </button>

                {/* Nút chính: Xem trước kết quả AI */}
                <button
                  type="button"
                  onClick={() => void handleFetchPreview()}
                  disabled={loading}
                  className="px-5 py-2 text-xs font-bold rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white flex items-center gap-2 shadow-xs transition-all active:scale-95 disabled:opacity-60 cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Đang phân tích & tìm quà...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={14} />
                      <span>Xem trước kết quả AI ({count} món)</span>
                    </>
                  )}
                </button>
              </>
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
        </div>
      </motion.div>
    </div>
  );
}
