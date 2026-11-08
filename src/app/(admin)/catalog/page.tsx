"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Plus,
  Search,
  Gift,
  Check,
  Eye,
  MousePointerClick,
  X,
  Pencil,
  Trash2,
  Store,
  Sparkles,
  PlugZap,
  ShieldCheck,
  Flame,
  BarChart3,
  CalendarHeart,
  Activity,
} from "lucide-react";
import { CATALOG_GROUPS, type CatalogGift, type CatalogGroup, type CatalogPlatform } from "../../../features/catalog/types.ts";
import { AccessTradeConfigModal, type AccessTradeSettings } from "../../../components/catalog/accesstrade-config-modal.tsx";
import { AiTrendRadarModal } from "../../../components/catalog/ai-trend-radar-modal.tsx";
import { StagingQueueTab, type DraftItem } from "../../../components/catalog/staging-queue-tab.tsx";
import { MagicFillCard, type MagicFillResult } from "../../../components/catalog/magic-fill-card.tsx";
import { AffiliateAnalyticsPanel } from "../../../components/catalog/affiliate-analytics-panel.tsx";
import { SeasonalCampaignModal } from "../../../components/catalog/seasonal-campaign-modal.tsx";
import { WatchdogModal } from "../../../components/catalog/watchdog-modal.tsx";

type CatalogGiftExtended = CatalogGift & {
  linkHealthStatus?: "OK" | "HEALTHY" | "PRICE_DRIFT" | "OUT_OF_STOCK" | "LINK_BROKEN" | string;
  healthStatus?: string;
  priceEstimateVnd?: number | null;
  previousPriceVnd?: number | null;
  impressionCount?: number;
  saveCount?: number;
};

const PAGE_SIZE = 10;

function platformClass(platform: string): string {
  const key = platform.trim().toUpperCase();
  if (key === "SHOPEE") return "catalog-platform catalog-platform-shopee";
  if (key === "TIKI") return "catalog-platform catalog-platform-tiki";
  if (key === "LAZADA") return "catalog-platform catalog-platform-lazada";
  return "catalog-platform catalog-platform-other";
}

export default function CatalogAdminPage() {
  const [items, setItems] = useState<CatalogGift[]>([]);
  const [platforms, setPlatforms] = useState<CatalogPlatform[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const urlReady = useRef(false);
  const skipFilterReset = useRef(true);

  // Tab & Automation States
  const [activeTab, setActiveTab] = useState<"published" | "drafts" | "analytics">("published");
  const [accessTradeSettings, setAccessTradeSettings] = useState<AccessTradeSettings | null>(null);
  const [accessTradeModalOpen, setAccessTradeModalOpen] = useState(false);
  const [aiTrendModalOpen, setAiTrendModalOpen] = useState(false);
  const [watchdogModalOpen, setWatchdogModalOpen] = useState(false);
  const [campaignModalOpen, setCampaignModalOpen] = useState(false);
  const [drafts, setDrafts] = useState<DraftItem[]>([]);
  const [draftsLoading, setDraftsLoading] = useState(false);
  const [editingDraft, setEditingDraft] = useState<DraftItem | null>(null);

  // Filter States (for Published tab)
  const [search, setSearch] = useState("");
  const [platformFilter, setPlatformFilter] = useState("ALL");
  const [visibilityFilter, setVisibilityFilter] = useState<"ALL" | "VISIBLE" | "HIDDEN">("ALL");
  const [groupFilter, setGroupFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CatalogGift | null>(null);
  const [platformManagerOpen, setPlatformManagerOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setSearch(params.get("search") ?? "");
    setPlatformFilter(params.get("platform") ?? "ALL");
    const visibility = params.get("visibility");
    setVisibilityFilter(visibility === "VISIBLE" || visibility === "HIDDEN" ? visibility : "ALL");
    setGroupFilter(params.get("group") ?? "ALL");
    const requestedPage = Number(params.get("page"));
    setPage(Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1);
    const tabParam = params.get("tab");
    if (tabParam === "drafts" || tabParam === "analytics") setActiveTab(tabParam);
    urlReady.current = true;
    const restoreFromUrl = () => {
      const current = new URLSearchParams(window.location.search);
      setSearch(current.get("search") ?? "");
      setPlatformFilter(current.get("platform") ?? "ALL");
      const nextVisibility = current.get("visibility");
      setVisibilityFilter(nextVisibility === "VISIBLE" || nextVisibility === "HIDDEN" ? nextVisibility : "ALL");
      setGroupFilter(current.get("group") ?? "ALL");
      const nextPage = Number(current.get("page"));
      setPage(Number.isInteger(nextPage) && nextPage > 0 ? nextPage : 1);
      const nextTab = current.get("tab");
      if (nextTab === "drafts" || nextTab === "published" || nextTab === "analytics") setActiveTab(nextTab as "published" | "drafts" | "analytics");
    };
    window.addEventListener("popstate", restoreFromUrl);
    return () => window.removeEventListener("popstate", restoreFromUrl);
  }, []);

  function showToast(message: string, tone: "success" | "error" = "success") {
    setToast({ message, tone });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }

  async function load() {
    const [response, platformResponse] = await Promise.all([
      fetch("/api/admin/catalog-gifts"),
      fetch("/api/admin/catalog-platforms"),
    ]);
    const [data, platformData] = await Promise.all([response.json(), platformResponse.json()]);
    if (response.ok) setItems(data.items);
    if (platformResponse.ok) setPlatforms(platformData.items);
    else setError(data.message || "Không thể tải danh mục.");
  }

  async function loadAccessTradeSettings() {
    try {
      const res = await fetch("/api/admin/accesstrade/settings");
      if (res.ok) {
        const data = await res.json();
        setAccessTradeSettings(data);
      }
    } catch {
      // silent
    }
  }

  async function loadDrafts() {
    setDraftsLoading(true);
    try {
      const res = await fetch("/api/admin/catalog-drafts?status=DRAFT&limit=50");
      if (res.ok) {
        const data = await res.json();
        setDrafts(data.items || []);
      }
    } catch {
      // silent
    } finally {
      setDraftsLoading(false);
    }
  }

  useEffect(() => {
    Promise.all([load(), loadAccessTradeSettings(), loadDrafts()])
      .catch(() => setError("Không thể kết nối danh mục."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const stats = useMemo(() => ({
    total: items.length,
    active: items.filter(item => item.isActive).length,
    hidden: items.filter(item => !item.isActive).length,
    clicks: items.reduce((sum, item) => sum + (Number(item.clickCount) || 0), 0),
  }), [items]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return items.filter(item => {
      const matchesSearch = !query
        || item.title.toLowerCase().includes(query)
        || item.platform.toLowerCase().includes(query)
        || item.tags.some(tag => tag.text.toLowerCase().includes(query))
        || item.groups.some(group => group.toLowerCase().includes(query));
      const matchesPlatform = platformFilter === "ALL" || item.platform === platformFilter;
      const matchesVisibility = visibilityFilter === "ALL" || (visibilityFilter === "VISIBLE" ? item.isActive : !item.isActive);
      const matchesGroup = groupFilter === "ALL" || item.groups.includes(groupFilter as CatalogGroup);
      return matchesSearch && matchesPlatform && matchesVisibility && matchesGroup;
    });
  }, [items, search, platformFilter, visibilityFilter, groupFilter]);

  useEffect(() => {
    if (skipFilterReset.current) { skipFilterReset.current = false; return; }
    setPage(1);
  }, [search, platformFilter, visibilityFilter, groupFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const rangeStart = filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(safePage * PAGE_SIZE, filtered.length);

  useEffect(() => {
    if (!urlReady.current) return;
    const params = new URLSearchParams();
    if (safePage > 1) params.set("page", String(safePage));
    if (search) params.set("search", search);
    if (platformFilter !== "ALL") params.set("platform", platformFilter);
    if (visibilityFilter !== "ALL") params.set("visibility", visibilityFilter);
    if (groupFilter !== "ALL") params.set("group", groupFilter);
    if (activeTab === "drafts" || activeTab === "analytics") params.set("tab", activeTab);
    const query = params.toString();
    const nextUrl = `${window.location.pathname}${query ? `?${query}` : ""}`;
    window.history.replaceState({}, "", nextUrl);
  }, [safePage, search, platformFilter, visibilityFilter, groupFilter, activeTab]);

  async function toggle(item: CatalogGift) {
    const nextState = !item.isActive;
    const response = await fetch(`/api/admin/catalog-gifts/${item.catalogItemId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ isActive: nextState }),
    });
    const data = await response.json();
    if (!response.ok) {
      showToast(data.message || "Không thể cập nhật trạng thái.", "error");
      return;
    }
    setItems(current => current.map(row => row.catalogItemId === item.catalogItemId ? { ...row, isActive: nextState } : row));
    showToast(nextState ? "Đã bật hiển thị sản phẩm." : "Đã ẩn sản phẩm.");
  }

  async function remove(item: CatalogGift) {
    if (!window.confirm(`Xóa món quà “${item.title}” khỏi danh mục?`)) return;
    const response = await fetch(`/api/admin/catalog-gifts/${item.catalogItemId}`, { method: "DELETE" });
    const data = await response.json();
    if (response.status === 409) { showToast(data.message, "error"); return; }
    if (!response.ok) { showToast(data.message || "Không thể xóa sản phẩm.", "error"); return; }
    setItems(current => current.filter(row => row.catalogItemId !== item.catalogItemId));
    showToast("Đã xóa sản phẩm.");
  }

  function clearFilters() {
    setSearch("");
    setPlatformFilter("ALL");
    setVisibilityFilter("ALL");
    setGroupFilter("ALL");
  }

  // Staging Queue Handlers
  async function handleApproveOneDraft(draft: DraftItem) {
    const res = await fetch("/api/admin/catalog-drafts/approve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ draftIds: [draft.draftId] }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok && res.status !== 207) {
      showToast(data.message || "Không thể duyệt bản nháp.", "error");
      return;
    }
    showToast(`Đã duyệt & xuất bản “${draft.title}” thành công!`, "success");
    await Promise.all([load(), loadDrafts()]);
  }

  async function handleDeleteOneDraft(draft: DraftItem) {
    const res = await fetch(`/api/admin/catalog-drafts/${draft.draftId}`, { method: "DELETE" });
    if (!res.ok) {
      showToast("Không thể xóa bản nháp.", "error");
      return;
    }
    setDrafts(curr => curr.filter(d => d.draftId !== draft.draftId));
    showToast("Đã xóa bản nháp.", "success");
  }

  async function handleApproveSelectedDrafts(draftIds: string[]) {
    const res = await fetch("/api/admin/catalog-drafts/approve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ draftIds }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok && res.status !== 207) {
      showToast(data.message || "Lỗi duyệt hàng loạt.", "error");
      return;
    }
    showToast(`Đã duyệt & xuất bản thành công ${draftIds.length} món quà!`, "success");
    await Promise.all([load(), loadDrafts()]);
  }

  async function handleDeleteSelectedDrafts(draftIds: string[]) {
    await Promise.all(draftIds.map(id => fetch(`/api/admin/catalog-drafts/${id}`, { method: "DELETE" })));
    setDrafts(curr => curr.filter(d => !draftIds.includes(d.draftId)));
    showToast(`Đã xóa bỏ ${draftIds.length} món quà nháp.`, "success");
  }

  function handleEditDraft(draft: DraftItem) {
    setEditingDraft(draft);
    setDrawerOpen(true);
  }

  return (
    <section aria-label="Quản lý danh mục quà" className="catalog-page">
      <header className="catalog-header">
        <div>
          <p className="catalog-eyebrow">Quản trị nội dung</p>
          <h1>Danh mục quà tặng</h1>
          <p>Quản lý kho quà mẫu tiếp thị và đề xuất cho người thương.</p>
        </div>
        <div className="catalog-header-actions flex flex-wrap items-center gap-2">
          {/* NHA-66: Nút Cấu hình AccessTrade */}
          <button
            type="button"
            onClick={() => setAccessTradeModalOpen(true)}
            className={`h-[42px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shadow-2xs ${
              accessTradeSettings?.configured && accessTradeSettings?.isActive
                ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                : "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
            }`}
            title="Mở bảng cấu hình kết nối AccessTrade API"
          >
            {accessTradeSettings?.configured && accessTradeSettings?.isActive ? (
              <>
                <ShieldCheck size={16} className="text-emerald-600" />
                <span>AccessTrade: Đã kết nối</span>
                <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
              </>
            ) : (
              <>
                <PlugZap size={16} className="text-amber-600" />
                <span>Kết nối AccessTrade</span>
                <span className="size-2 rounded-full bg-amber-400" />
              </>
            )}
          </button>

          {/* NHA-68: Nút Quét Quà Trending AI & Nhập Hàng Loạt */}
          <button
            type="button"
            onClick={() => setAiTrendModalOpen(true)}
            className="h-[42px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-xs transition-all cursor-pointer active:scale-95 whitespace-nowrap"
          >
            <Sparkles size={16} />
            <span>Quét Quà Trending AI & Nhập Hàng Loạt</span>
          </button>

          {/* EXP-01 Phân hệ 5: Nút Kiểm tra sức khỏe liên kết & Giá (Watchdog) */}
          <button
            type="button"
            onClick={() => setWatchdogModalOpen(true)}
            className="h-[42px] px-3.5 rounded-xl border border-[#EBE7DF] bg-white hover:bg-[#FAF9F6] text-[#35302C] text-xs font-semibold inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shadow-2xs"
          >
            <Activity size={16} className="text-[#6C896F]" />
            <span>Kiểm tra sức khỏe liên kết</span>
          </button>

          {/* EXP-01 Phân hệ 6: Nút Quản lý Chiến dịch Mùa Lễ */}
          <button
            type="button"
            onClick={() => setCampaignModalOpen(true)}
            className="h-[42px] px-3.5 rounded-xl border border-[#C86D51]/30 bg-[#FDF2EE] hover:bg-[#C86D51]/15 text-[#C86D51] text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shadow-2xs"
          >
            <CalendarHeart size={16} />
            <span>Quản lý Chiến dịch Mùa Lễ</span>
          </button>

          <button
            type="button"
            className="catalog-btn-ghost inline-flex items-center justify-center gap-2 whitespace-nowrap h-[42px]"
            onClick={() => setPlatformManagerOpen(true)}
          >
            <Store size={16} aria-hidden="true" />
            <span>Quản lý nền tảng</span>
          </button>

          <button
            type="button"
            className="catalog-add-btn whitespace-nowrap h-[42px]"
            onClick={() => {
              setEditingItem(null);
              setEditingDraft(null);
              setDrawerOpen(true);
            }}
          >
            <Plus size={16} aria-hidden="true" />
            <span>Thêm quà tặng</span>
          </button>
        </div>
      </header>

      {/* Quick Stats Grid */}
      <div className="catalog-stats-grid" aria-label="Thống kê nhanh">
        <span className="catalog-stat-card"><strong>{stats.total}</strong><small>Tổng sản phẩm</small></span>
        <span className="catalog-stat-card"><strong>{stats.active}</strong><small>Đang hiển thị</small></span>
        <span className="catalog-stat-card"><strong>{stats.hidden}</strong><small>Đang ẩn</small></span>
        <span className="catalog-stat-card"><strong>{stats.clicks.toLocaleString("vi-VN")}</strong><small>Lượt click</small></span>
      </div>

      {error && <p role="alert" className="gift-feedback">{error}</p>}

      {/* NHA-69: Segmented Tab Bar (Danh mục chính thức vs Hàng đợi duyệt nháp) */}
      <div className="inline-flex p-1 bg-stone-100/90 rounded-2xl border border-stone-200/80 mb-5">
        <button
          type="button"
          onClick={() => setActiveTab("published")}
          className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
            activeTab === "published"
              ? "bg-white text-stone-900 shadow-xs"
              : "text-stone-600 hover:text-stone-900"
          }`}
        >
          <span>Danh Mục Chính Thức</span>
          <span className="px-2 py-0.5 rounded-full text-[11px] bg-stone-100 text-stone-700 font-mono">
            {items.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab("drafts");
            void loadDrafts();
          }}
          className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
            activeTab === "drafts"
              ? "bg-white text-stone-900 shadow-xs"
              : "text-stone-600 hover:text-stone-900"
          }`}
        >
          <span>Hàng Đợi Duyệt Nháp</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-mono ${
              drafts.length > 0
                ? "bg-amber-500 text-white animate-pulse"
                : "bg-stone-200 text-stone-600"
            }`}
          >
            {drafts.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("analytics")}
          className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
            activeTab === "analytics"
              ? "bg-white text-stone-900 shadow-xs"
              : "text-stone-600 hover:text-stone-900"
          }`}
        >
          <BarChart3 size={14} className="text-[#6C896F]" />
          <span>Hiệu quả Tiếp thị & Chuyển đổi</span>
        </button>
      </div>

      {/* TAB 1: DANH MỤC CHÍNH THỨC */}
      {activeTab === "published" ? (
        <>
          <div className="catalog-toolbar-unified">
            <label className="catalog-toolbar-search">
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                aria-label="Tìm kiếm quà tặng"
                placeholder="Tìm tên quà, thẻ tag, nền tảng..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </label>
            <select
              aria-label="Lọc theo nền tảng"
              className="catalog-toolbar-filter"
              value={platformFilter}
              onChange={e => setPlatformFilter(e.target.value)}
            >
              <option value="ALL">Nền tảng: Tất cả</option>
              {platforms.filter(platform => platform.isActive || platform.code === platformFilter).map(platform => (
                <option key={platform.code} value={platform.code}>{platform.name}</option>
              ))}
            </select>
            <select
              aria-label="Lọc theo nhóm phù hợp"
              className="catalog-toolbar-filter"
              value={groupFilter}
              onChange={e => setGroupFilter(e.target.value)}
            >
              <option value="ALL">Nhóm: Tất cả ({CATALOG_GROUPS.length})</option>
              {CATALOG_GROUPS.map(group => (
                <option key={group} value={group}>{group}</option>
              ))}
            </select>
            <select
              aria-label="Lọc theo trạng thái hiển thị"
              className="catalog-toolbar-filter"
              value={visibilityFilter}
              onChange={e => setVisibilityFilter(e.target.value as "ALL" | "VISIBLE" | "HIDDEN")}
            >
              <option value="ALL">Trạng thái: Tất cả</option>
              <option value="VISIBLE">Đang hiển thị</option>
              <option value="HIDDEN">Đang ẩn</option>
            </select>
            <div className="catalog-toolbar-view">
              <div className="catalog-view-toggle" role="group" aria-label="Chế độ xem">
                <button type="button" className="whitespace-nowrap" aria-pressed={viewMode === "grid"} onClick={() => setViewMode("grid")}>Lưới</button>
                <button type="button" className="whitespace-nowrap" aria-pressed={viewMode === "list"} onClick={() => setViewMode("list")}>Danh sách</button>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="catalog-skeleton" aria-hidden="true">
              {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="catalog-skeleton-row"><span /><span /><span /></div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <section className="catalog-empty" aria-live="polite">
              {items.length === 0
                ? (
                  <>
                    <Gift size={26} aria-hidden="true" />
                    <p>Chưa có sản phẩm tiếp thị nào trong danh mục.</p>
                    <button type="button" className="catalog-add-btn" onClick={() => { setEditingItem(null); setEditingDraft(null); setDrawerOpen(true); }}>
                      <Plus size={16} aria-hidden="true" /> Thêm sản phẩm đầu tiên
                    </button>
                  </>
                )
                : (
                  <>
                    <Search size={26} aria-hidden="true" />
                    <p>Không tìm thấy sản phẩm nào phù hợp với bộ lọc.</p>
                    <button type="button" className="catalog-btn-ghost" onClick={clearFilters}>Xóa bộ lọc</button>
                  </>
                )}
            </section>
          ) : (
            <>
              <ul className={`catalog-cards-grid ${viewMode === "list" ? "is-list" : ""}`}>
                {paged.map(item => (
                  <li key={item.catalogItemId} className="catalog-card-item catalog-row">
                    <span className="catalog-card-thumb-large catalog-thumb">
                      {item.imageUrl && (
                        <img src={item.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" onError={event => event.currentTarget.remove()} />
                      )}
                      <Gift className="catalog-thumb-fallback" size={22} aria-hidden="true" />
                    </span>
                    <div className="catalog-row-main">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="catalog-row-title">{item.title}</strong>
                        {(() => {
                          const ext = item as CatalogGiftExtended;
                          const hs = ext.linkHealthStatus || ext.healthStatus || "OK";
                          if (hs === "LINK_BROKEN" || hs === "OUT_OF_STOCK") {
                            return (
                              <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 text-rose-700 border border-rose-300 px-2 py-0.5 text-[10px] font-bold animate-pulse">
                                {hs === "OUT_OF_STOCK" ? "Hết hàng" : "Link lỗi"}
                              </span>
                            );
                          }
                          if (hs === "PRICE_DRIFT") {
                            return (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 text-amber-800 border border-amber-300 px-2 py-0.5 text-[10px] font-bold">
                                Đổi giá:{" "}
                                {ext.previousPriceVnd ? (
                                  <span className="line-through opacity-75">
                                    {Number(ext.previousPriceVnd).toLocaleString("vi-VN")}đ
                                  </span>
                                ) : null}
                                {ext.priceEstimateVnd ? (
                                  <span>→ {Number(ext.priceEstimateVnd).toLocaleString("vi-VN")}đ</span>
                                ) : null}
                              </span>
                            );
                          }
                          return (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold">
                              Hoạt động tốt
                            </span>
                          );
                        })()}
                      </div>
                      <a className="catalog-row-link" href={item.affiliateUrl} target="_blank" rel="noopener noreferrer">Xem liên kết tiếp thị</a>
                      {item.tags.length > 0 && (
                        <div className="catalog-tags" role="group" aria-label="Gift tags">
                          {item.tags.map(tag => (
                            <span
                              key={`${tag.type}:${tag.normalizedTag}`}
                              className={`catalog-tag${tag.type === "TABOO" ? " is-taboo" : ""}`}
                              aria-label={`${tag.type}: ${tag.text}`}
                            >
                              {tag.text}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <span className={platformClass(item.platform)}>{item.platform}</span>
                    {item.provider && <span className="catalog-group-mini">{item.provider}</span>}
                    <div className="catalog-row-groups flex flex-wrap gap-1">
                      {item.groups.map(group => <span key={group} className="catalog-group-mini whitespace-nowrap">{group}</span>)}
                    </div>
                    <div className="catalog-row-metrics">
                      <span className="catalog-metric">
                        <MousePointerClick size={13} aria-hidden="true" /> {(Number(item.clickCount) || 0).toLocaleString("vi-VN")} click
                      </span>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={item.isActive}
                      aria-label={`Chuyển đổi trạng thái hiển thị của ${item.title}`}
                      className="catalog-switch"
                      data-on={item.isActive}
                      onClick={() => toggle(item)}
                    >
                      <span className="catalog-switch-knob" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="min-h-8 min-w-8 p-2"
                      aria-label={`Sửa ${item.title}`}
                      onClick={() => {
                        setEditingDraft(null);
                        setEditingItem(item);
                        setDrawerOpen(true);
                      }}
                    >
                      <Pencil size={15} />
                    </button>
                    <button type="button" className="min-h-8 min-w-8 p-2" aria-label={`Xóa ${item.title}`} onClick={() => void remove(item)}>
                      <Trash2 size={15} />
                    </button>
                  </li>
                ))}
              </ul>
              {totalPages > 1 && (
                <nav className="catalog-pagination" aria-label="Điều hướng phân trang danh mục quà tặng admin">
                  <span className="catalog-pagination-info">Hiển thị {rangeStart}-{rangeEnd} trên tổng số {filtered.length}</span>
                  <div className="catalog-pagination-controls">
                    <button type="button" aria-label="Trang trước" disabled={safePage <= 1} onClick={() => setPage(page => Math.max(1, page - 1))}>←</button>
                    {Array.from({ length: totalPages }).map((_, index) => {
                      const pageNumber = index + 1;
                      return (
                        <button
                          key={pageNumber}
                          type="button"
                          className={pageNumber === safePage ? "is-active" : ""}
                          aria-current={pageNumber === safePage ? "page" : undefined}
                          onClick={() => setPage(pageNumber)}
                        >
                          {pageNumber}
                        </button>
                      );
                    })}
                    <button type="button" aria-label="Trang sau" disabled={safePage >= totalPages} onClick={() => setPage(page => Math.min(totalPages, page + 1))}>→</button>
                  </div>
                </nav>
              )}
            </>
          )}
        </>
      ) : activeTab === "drafts" ? (
        /* TAB 2: HÀNG ĐỢI DUYỆT NHÁP (NHA-69) */
        <StagingQueueTab
          drafts={drafts}
          loading={draftsLoading}
          onApproveOne={handleApproveOneDraft}
          onDeleteOne={handleDeleteOneDraft}
          onEditDraft={handleEditDraft}
          onApproveSelected={handleApproveSelectedDrafts}
          onDeleteSelected={handleDeleteSelectedDrafts}
          onRefresh={loadDrafts}
        />
      ) : (
        /* TAB 3: BẢNG ĐIỀU KHIỂN HIỆU QUẢ AFFILIATE & CHUYỂN ĐỔI (EXP-01 PHÂN HỆ 4) */
        <AffiliateAnalyticsPanel
          onRefreshAnalytics={() => {
            void load();
          }}
          showToast={showToast}
        />
      )}

      {/* DRAWER THÊM / SỬA QUÀ TẶNG (TÍCH HỢP MAGIC FILL NHA-67) */}
      <AnimatePresence>
        {drawerOpen && (
          <GiftDrawer
            platforms={platforms}
            initialItem={editingItem}
            initialDraft={editingDraft}
            onClose={() => {
              setDrawerOpen(false);
              setEditingItem(null);
              setEditingDraft(null);
            }}
            onSaved={() => {
              setDrawerOpen(false);
              setEditingItem(null);
              setEditingDraft(null);
              showToast(
                editingDraft
                  ? "Đã lưu thay đổi bản nháp!"
                  : editingItem
                  ? "Đã cập nhật sản phẩm thành công"
                  : "Đã thêm sản phẩm mới thành công"
              );
              void load();
              void loadDrafts();
            }}
            showToast={showToast}
          />
        )}
      </AnimatePresence>

      {/* NHA-66: Modal Cấu hình AccessTrade API */}
      <AccessTradeConfigModal
        isOpen={accessTradeModalOpen}
        onClose={() => setAccessTradeModalOpen(false)}
        onSaved={() => {
          void loadAccessTradeSettings();
          void load();
        }}
        showToast={showToast}
      />

      {/* NHA-68: Modal Quét Quà Trending AI & Nhập Hàng Loạt */}
      <AiTrendRadarModal
        isOpen={aiTrendModalOpen}
        onClose={() => setAiTrendModalOpen(false)}
        onSuccess={() => {
          setActiveTab("drafts");
          void loadDrafts();
        }}
        showToast={showToast}
      />

      {/* EXP-01 Phân hệ 5: Modal Kiểm tra Sức khỏe Liên kết & Biến động Giá (Watchdog) */}
      <WatchdogModal
        isOpen={watchdogModalOpen}
        onClose={() => setWatchdogModalOpen(false)}
        totalActiveItems={stats.active}
        onCompleted={() => {
          void load();
        }}
        showToast={showToast}
      />

      {/* EXP-01 Phân hệ 6: Modal Quản lý Chiến dịch Mùa Lễ Tự động */}
      <SeasonalCampaignModal
        isOpen={campaignModalOpen}
        onClose={() => setCampaignModalOpen(false)}
        catalogItems={items}
        onChanged={() => {
          void load();
        }}
        showToast={showToast}
      />

      <AnimatePresence>
        {platformManagerOpen && (
          <PlatformManager
            platforms={platforms}
            onClose={() => setPlatformManagerOpen(false)}
            onChanged={() => { void load(); }}
            showToast={showToast}
          />
        )}
      </AnimatePresence>

      {toast && (
        <p role="status" className={`catalog-toast ${toast.tone === "error" ? "is-error" : ""}`} aria-live="polite">
          {toast.message}
        </p>
      )}
    </section>
  );
}

function PlatformManager({
  platforms,
  onClose,
  onChanged,
  showToast,
}: {
  platforms: CatalogPlatform[];
  onClose: () => void;
  onChanged: () => void;
  showToast: (msg: string, tone?: "success" | "error") => void;
}) {
  const reduceMotion = useReducedMotion();
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [newCode, setNewCode] = useState("");
  const [newName, setNewName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleToggle(platform: CatalogPlatform) {
    const nextState = !platform.isActive;
    const response = await fetch(`/api/admin/catalog-platforms/${platform.code}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ isActive: nextState }),
    });
    const data = await response.json();
    if (!response.ok) {
      showToast(data.message || "Không thể cập nhật nền tảng.", "error");
      return;
    }
    showToast(nextState ? `Đã kích hoạt nền tảng ${platform.name}.` : `Đã tắt nền tảng ${platform.name}.`);
    onChanged();
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!newCode.trim() || !newName.trim()) return;
    setSaving(true);
    setError("");
    const response = await fetch("/api/admin/catalog-platforms", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code: newCode.trim().toUpperCase(), name: newName.trim() }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.message || "Không thể tạo nền tảng.");
    } else {
      setNewCode("");
      setNewName("");
      showToast(`Đã thêm nền tảng ${data.item.name}.`);
      onChanged();
    }
    setSaving(false);
  }

  async function handleUpdate(code: string) {
    if (!editingName.trim()) return;
    setSaving(true);
    setError("");
    const response = await fetch(`/api/admin/catalog-platforms/${code}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: editingName.trim() }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.message || "Không thể đổi tên nền tảng.");
    } else {
      setEditingCode(null);
      setEditingName("");
      showToast(`Đã cập nhật tên nền tảng.`);
      onChanged();
    }
    setSaving(false);
  }

  return (
    <div className="catalog-modal-root">
      <motion.div
        className="catalog-drawer-backdrop"
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={reduceMotion ? undefined : { opacity: 0 }}
        onClick={onClose}
      />
      <motion.div
        className="catalog-drawer-surface max-w-lg"
        role="dialog"
        aria-modal="true"
        aria-labelledby="platform-manager-title"
        initial={reduceMotion ? false : { opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={reduceMotion ? undefined : { opacity: 0, scale: 0.96 }}
      >
        <div className="catalog-drawer-panel p-6">
          <div className="catalog-drawer-heading">
            <div>
              <h2 id="platform-manager-title" className="text-lg font-bold uppercase tracking-wide">Quản lý nền tảng</h2>
              <p className="text-xs text-muted-foreground mt-0.5">Bật/tắt hoặc thêm mới các sàn thương mại điện tử.</p>
            </div>
            <button type="button" className="catalog-drawer-close" aria-label="Đóng" onClick={onClose}>×</button>
          </div>

          {error && <p role="alert" className="gift-feedback mt-2">{error}</p>}

          <div className="mt-4 space-y-3">
            <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">Danh sách nền tảng</h3>
            <ul className="divide-y divide-border/60 rounded-xl border border-border/80 overflow-hidden bg-card text-xs">
              {platforms.map(p => (
                <li key={p.code} className="flex items-center justify-between p-3 gap-2">
                  <div className="min-w-0 flex-1">
                    {editingCode === p.code ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editingName}
                          onChange={e => setEditingName(e.target.value)}
                          className="h-7 px-2 border rounded text-xs w-full bg-background"
                          placeholder="Tên nền tảng"
                        />
                        <button type="button" onClick={() => void handleUpdate(p.code)} disabled={saving} className="px-2 py-1 bg-primary text-primary-foreground rounded text-[11px] font-semibold">Lưu</button>
                        <button type="button" onClick={() => setEditingCode(null)} className="px-2 py-1 border rounded text-[11px]">Hủy</button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-foreground">{p.name}</span>
                        <code className="text-[10px] bg-muted px-1.5 py-0.5 rounded text-muted-foreground">{p.code}</code>
                        <span className="text-[11px] text-muted-foreground">({p.giftCount} món)</span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {editingCode !== p.code && (
                      <button type="button" onClick={() => { setEditingCode(p.code); setEditingName(p.name); }} className="p-1 hover:text-primary transition-colors text-muted-foreground" title="Đổi tên"><Pencil size={13} /></button>
                    )}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={p.isActive}
                      className="catalog-switch scale-90"
                      data-on={p.isActive}
                      onClick={() => void handleToggle(p)}
                    >
                      <span className="catalog-switch-knob" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <form onSubmit={handleCreate} className="mt-4 pt-3 border-t border-border/60">
              <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider mb-2">Thêm nền tảng mới</h3>
              <div className="grid grid-cols-2 gap-2 mb-2">
                <input
                  type="text"
                  required
                  placeholder="Mã (VD: TIKTOK)"
                  value={newCode}
                  onChange={e => setNewCode(e.target.value)}
                  className="h-8 px-2.5 border rounded-xl text-xs bg-background uppercase"
                  maxLength={32}
                />
                <input
                  type="text"
                  required
                  placeholder="Tên hiển thị (VD: TikTok Shop)"
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  className="h-8 px-2.5 border rounded-xl text-xs bg-background"
                  maxLength={64}
                />
              </div>
              <button
                type="submit"
                disabled={saving || !newCode.trim() || !newName.trim()}
                className="w-full py-2 bg-primary hover:opacity-90 text-primary-foreground rounded-xl text-xs font-bold transition-all disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                <Plus size={14} />
                <span>Thêm nền tảng</span>
              </button>
            </form>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function GiftDrawer({
  platforms,
  initialItem,
  initialDraft,
  onClose,
  onSaved,
  showToast,
}: {
  platforms: CatalogPlatform[];
  initialItem: CatalogGift | null;
  initialDraft?: DraftItem | null;
  onClose: () => void;
  onSaved: () => void;
  showToast: (msg: string, tone?: "success" | "error") => void;
}) {
  const reduceMotion = useReducedMotion();
  const titleRef = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const activePlatforms = platforms.filter(p => p.isActive);
  const defaultPlatform = activePlatforms[0]?.code ?? platforms[0]?.code ?? "SHOPEE";

  const [title, setTitle] = useState("");
  const [platform, setPlatform] = useState(defaultPlatform);
  const [provider, setProvider] = useState("");
  const [affiliateUrl, setAffiliateUrl] = useState("");
  const [originalUrl, setOriginalUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [description, setDescription] = useState("");
  const [selectedGroups, setSelectedGroups] = useState<CatalogGroup[]>([]);
  const [likeTags, setLikeTags] = useState<string[]>([]);
  const [tabooTags, setTabooTags] = useState<string[]>([]);
  const [formError, setFormError] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  useEffect(() => {
    if (initialDraft) {
      setTitle(initialDraft.title || "");
      setPlatform(initialDraft.platform || defaultPlatform);
      setProvider(initialDraft.provider || "");
      setAffiliateUrl(initialDraft.affiliateUrl || "");
      setOriginalUrl(initialDraft.originalUrl || "");
      setImageUrl(initialDraft.imageUrl || "");
      setDescription(initialDraft.description || "");
      setSelectedGroups(initialDraft.groups || []);
      setLikeTags(initialDraft.tags.filter(t => t.type === "LIKE").map(t => t.text));
      setTabooTags(initialDraft.tags.filter(t => t.type === "TABOO").map(t => t.text));
    } else if (initialItem) {
      setTitle(initialItem.title);
      setPlatform(initialItem.platform);
      setProvider(initialItem.provider || "");
      setAffiliateUrl(initialItem.affiliateUrl);
      setOriginalUrl(initialItem.originalUrl || "");
      setImageUrl(initialItem.imageUrl || "");
      setDescription(initialItem.description || "");
      setSelectedGroups(initialItem.groups);
      setLikeTags(initialItem.tags.filter(t => t.type === "LIKE").map(t => t.text));
      setTabooTags(initialItem.tags.filter(t => t.type === "TABOO").map(t => t.text));
    } else {
      setTitle("");
      setPlatform(defaultPlatform);
      setProvider("");
      setAffiliateUrl("");
      setOriginalUrl("");
      setImageUrl("");
      setDescription("");
      setSelectedGroups([]);
      setLikeTags([]);
      setTabooTags([]);
    }
  }, [initialItem, initialDraft, defaultPlatform]);

  useEffect(() => { titleRef.current?.focus(); }, []);

  async function uploadImage(file?: File) {
    if (!file) return;
    setUploadingImage(true);
    setFormError("");
    const form = new FormData();
    form.append("file", file);
    form.append("scope", "catalog");
    try {
      const response = await fetch("/api/uploads", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Không thể tải ảnh lên.");
      setImageUrl(data.url);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Không thể tải ảnh lên.");
    } finally {
      setUploadingImage(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  function handleMagicFillDone(data: MagicFillResult) {
    setTitle(data.title);
    if (data.platform) setPlatform(data.platform);
    if (data.provider) setProvider(data.provider);
    if (data.affiliateUrl) setAffiliateUrl(data.affiliateUrl);
    if (data.originalUrl) setOriginalUrl(data.originalUrl);
    if (data.imageUrl) setImageUrl(data.imageUrl);
    if (data.description) setDescription(data.description);
    if (data.groups && data.groups.length > 0) setSelectedGroups(data.groups);
    if (data.tags && data.tags.length > 0) {
      setLikeTags(data.tags.filter(t => t.type === "LIKE").map(t => t.text));
      setTabooTags(data.tags.filter(t => t.type === "TABOO").map(t => t.text));
    }
  }

  async function publish(event: FormEvent) {
    event.preventDefault();
    setFormError("");
    if (!title.trim()) { setFormError("Vui lòng nhập tên sản phẩm."); return; }
    setPublishing(true);
    const tags = [
      ...likeTags.map(text => ({ type: "LIKE" as const, text })),
      ...tabooTags.map(text => ({ type: "TABOO" as const, text })),
    ];

    try {
      let response: Response;
      if (initialDraft) {
        response = await fetch(`/api/admin/catalog-drafts/${initialDraft.draftId}`, {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            title: title.trim(),
            description: description.trim() || null,
            imageUrl: imageUrl.trim() || null,
            platform: platform.trim(),
            provider: provider.trim() || null,
            affiliateUrl,
            originalUrl: originalUrl.trim() || null,
            tags,
            groups: selectedGroups,
            updatedAt: initialDraft.updatedAt,
          }),
        });
      } else if (initialItem) {
        response = await fetch(`/api/admin/catalog-gifts/${initialItem.catalogItemId}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            title: title.trim(),
            description: description.trim() || null,
            imageUrl: imageUrl.trim() || null,
            platform: platform.trim(),
            provider: provider.trim() || null,
            affiliateUrl,
            originalUrl: originalUrl.trim() || null,
            tags,
            groups: selectedGroups,
          }),
        });
      } else {
        response = await fetch("/api/admin/catalog-gifts", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            title: title.trim(),
            description: description.trim() || null,
            imageUrl: imageUrl.trim() || null,
            platform: platform.trim(),
            provider: provider.trim() || null,
            affiliateUrl,
            originalUrl: originalUrl.trim() || null,
            tags,
            groups: selectedGroups,
          }),
        });
      }

      const data = await response.json();
      if (!response.ok) {
        setFormError(data.message || "Chưa lưu được sản phẩm.");
      } else {
        onSaved();
      }
    } catch {
      setFormError("Lỗi kết nối khi lưu sản phẩm.");
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div className="catalog-modal-root">
      <motion.div
        className="catalog-drawer-backdrop"
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={reduceMotion ? undefined : { opacity: 0 }}
        onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}
      />
      <motion.div
        className="catalog-drawer-surface"
        role="dialog"
        aria-modal="true"
        aria-labelledby="catalog-drawer-title"
        initial={reduceMotion ? false : { opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reduceMotion ? undefined : { opacity: 0, y: 16, scale: 0.98 }}
        transition={{ duration: reduceMotion ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] }}
      >
        <form className="catalog-drawer-panel" onSubmit={publish}>
          <div className="catalog-drawer-heading">
            <div>
              <h2 id="catalog-drawer-title" className="uppercase font-bold tracking-wide">
                {initialDraft
                  ? "Chỉnh sửa bản nháp quà tặng"
                  : initialItem
                  ? "Chỉnh sửa sản phẩm danh mục"
                  : "Thêm sản phẩm danh mục mới"}
              </h2>
              <p>Nhập liên kết tiếp thị đã tạo sẵn để phục vụ đề xuất thông minh.</p>
            </div>
            <button type="button" className="catalog-drawer-close" aria-label="Đóng" onClick={onClose}>×</button>
          </div>

          {formError && <p role="alert" className="gift-feedback">{formError}</p>}

          <div className="catalog-form-body">
            {/* NHA-67: Cụm Điền Tự Động Bằng AI & Tạo link AccessTrade (Magic Fill Card) */}
            <MagicFillCard onFilled={handleMagicFillDone} onNotify={showToast} />

            <div className="catalog-form-grid">
              <label className="catalog-field">
                <span>Tên sản phẩm *</span>
                <input ref={titleRef} required maxLength={255} value={title} onChange={e => setTitle(e.target.value)} />
              </label>
              <label className="catalog-field">
                <span>Nền tảng *</span>
                <select required value={platform} onChange={e => setPlatform(e.target.value)}>
                  {platforms.map(item => (
                    <option key={item.code} value={item.code}>{item.name}</option>
                  ))}
                </select>
              </label>
            </div>

            <label className="catalog-field">
              <span>Nhà cung cấp / Shop</span>
              <input maxLength={255} value={provider} onChange={e => setProvider(e.target.value)} placeholder="Tên nhà cung cấp hoặc shop" />
            </label>

            <label className="catalog-field">
              <span>Liên kết tiếp thị (Affiliate URL) *</span>
              <input required type="url" value={affiliateUrl} onChange={e => setAffiliateUrl(e.target.value)} placeholder="https://… hoặc http://…" />
            </label>

            <label className="catalog-field">
              <span>Liên kết gốc sản phẩm (Original URL)</span>
              <input type="url" value={originalUrl} onChange={e => setOriginalUrl(e.target.value)} placeholder="https://shopee.vn/... hoặc https://tiki.vn/..." />
            </label>

            <div className="catalog-form-grid">
              <label className="catalog-field">
                <span>Ảnh sản phẩm</span>
                <input type="text" inputMode="url" value={imageUrl} onChange={e => setImageUrl(e.target.value)} placeholder="https://… hoặc tải ảnh từ thiết bị" />
                <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={e => void uploadImage(e.target.files?.[0])} />
                <button type="button" className="catalog-btn-ghost mt-2" disabled={uploadingImage} onClick={() => fileInput.current?.click()}>
                  {uploadingImage ? "Đang tải ảnh…" : "Tải ảnh từ thiết bị"}
                </button>
              </label>
              <div className="catalog-field">
                <span>Xem trước hình ảnh</span>
                <div className="catalog-image-preview">
                  {imageUrl ? <img src={imageUrl} alt="Xem trước ảnh sản phẩm" referrerPolicy="no-referrer" onError={event => event.currentTarget.remove()} /> : null}
                  <Gift size={20} aria-hidden="true" />
                </div>
              </div>
            </div>

            <fieldset className="catalog-field">
              <legend>Nhóm phù hợp (chọn một hoặc nhiều)</legend>
              <div className="catalog-group-chips flex flex-wrap gap-2" role="group" aria-label="Nhóm phù hợp">
                {CATALOG_GROUPS.map(group => {
                  const selected = selectedGroups.includes(group);
                  return (
                    <button
                      key={group}
                      type="button"
                      aria-pressed={selected}
                      className="catalog-group-chip whitespace-nowrap"
                      onClick={() =>
                        setSelectedGroups(current =>
                          selected ? current.filter(value => value !== group) : [...current, group]
                        )
                      }
                    >
                      {selected ? <Check size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}
                      <span>{group}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <TagField
              label="Thẻ sở thích (gõ từ khóa và bấm Enter)"
              tone="like"
              tags={likeTags}
              onChange={setLikeTags}
              placeholder="Nhập thêm thẻ sở thích…"
              suggestedTags={SUGGESTED_LIKE_TAGS}
            />
            <TagField
              label="Thẻ cần tránh / kiêng kỵ (gõ từ khóa và bấm Enter)"
              tone="taboo"
              tags={tabooTags}
              onChange={setTabooTags}
              placeholder="Nhập thêm thẻ kiêng kỵ…"
              suggestedTags={SUGGESTED_TABOO_TAGS}
            />

            <label className="catalog-field">
              <span>Mô tả ngắn gọn về sản phẩm</span>
              <textarea maxLength={1000} rows={3} value={description} onChange={e => setDescription(e.target.value)} />
            </label>
          </div>

          <div className="catalog-drawer-footer">
            <button type="button" className="catalog-btn-ghost" onClick={onClose} disabled={publishing}>Hủy bỏ (Esc)</button>
            <button type="submit" className="catalog-btn-primary" disabled={publishing}>
              {publishing ? "Đang lưu…" : initialDraft ? "Lưu bản nháp" : "Lưu sản phẩm"}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

const SUGGESTED_LIKE_TAGS = [
  "quà_tinh_tế",
  "ấm_cúng",
  "sức_khỏe",
  "thủ_công",
  "trà_đạo",
  "thư_giãn",
  "công_nghệ",
  "lãng_mạn",
];

const SUGGESTED_TABOO_TAGS = [
  "dễ_vỡ",
  "vận_chuyển_cẩn_thận",
  "dị_ứng_mùi",
  "hàng_nhái",
  "mùi_nồng",
  "hết_hạn",
];

function TagField({
  label,
  tone,
  tags,
  onChange,
  placeholder,
  suggestedTags,
}: {
  label: string;
  tone: "like" | "taboo";
  tags: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
  suggestedTags?: string[];
}) {
  const [input, setInput] = useState("");

  function commit() {
    const raw = input.trim();
    if (!raw || tags.includes(raw)) { setInput(""); return; }
    onChange([...tags, raw]);
    setInput("");
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") { event.preventDefault(); commit(); }
    else if (event.key === "Backspace" && !input && tags.length > 0) onChange(tags.slice(0, -1));
  }

  return (
    <div className="catalog-field">
      <span>{label}</span>
      <div className="catalog-tags-field flex flex-wrap gap-1.5 p-2 border rounded-xl bg-background">
        {tags.map(tag => (
          <span key={tag} className={`catalog-tag${tone === "taboo" ? " is-taboo" : ""}`}>
            {tag}
            <button type="button" aria-label={`Xóa thẻ ${tag}`} onClick={() => onChange(tags.filter(item => item !== tag))}>×</button>
          </span>
        ))}
        <input
          type="text"
          value={input}
          placeholder={tags.length === 0 ? placeholder : undefined}
          onChange={event => setInput(event.target.value)}
          onKeyDown={onKeyDown}
          onBlur={commit}
          className="border-none bg-transparent outline-none text-xs flex-1 min-w-[120px]"
        />
      </div>
      {suggestedTags && suggestedTags.length > 0 && (
        <div className="mt-1.5 p-2 rounded-xl bg-stone-50/70 border border-stone-200/60">
          <div className="flex items-center gap-1.5 mb-1 text-[11px] font-semibold text-stone-600">
            {tone === "like" ? (
              <>
                <Sparkles size={12} className="text-[#6C896F]" />
                <span>Gợi ý thẻ sở thích thịnh hành:</span>
              </>
            ) : (
              <>
                <ShieldCheck size={12} className="text-rose-600" />
                <span>Gợi ý thẻ kiêng kỵ cần lưu ý:</span>
              </>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {suggestedTags.map(tag => {
              const isAdded = tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  disabled={isAdded}
                  onClick={() => onChange([...tags, tag])}
                  className={`h-6 px-2 rounded-lg text-[11px] font-medium transition-all inline-flex items-center gap-1 cursor-pointer ${
                    isAdded
                      ? "bg-stone-100 text-stone-400 border border-stone-200/50 cursor-default opacity-60"
                      : tone === "like"
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200/80 hover:bg-emerald-100 active:scale-95"
                      : "bg-rose-50 text-rose-800 border border-rose-200/80 hover:bg-rose-100 active:scale-95"
                  }`}
                >
                  {isAdded ? (
                    <>
                      <Check size={11} className="text-stone-400" />
                      <span>{tag}</span>
                    </>
                  ) : (
                    <>
                      <Plus size={11} className={tone === "like" ? "text-emerald-700" : "text-rose-700"} />
                      <span>{tag}</span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
