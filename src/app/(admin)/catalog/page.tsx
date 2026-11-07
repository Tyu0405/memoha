"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Plus, Search, Gift, Check, Eye, MousePointerClick, X, Pencil, Trash2, Store } from "lucide-react";
import { CATALOG_GROUPS, type CatalogGift, type CatalogGroup, type CatalogPlatform } from "../../../features/catalog/types.ts";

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
    };
    window.addEventListener("popstate", restoreFromUrl);
    return () => window.removeEventListener("popstate", restoreFromUrl);
  }, []);

  function showToast(message: string, tone: "success" | "error" = "success") {
    setToast({ message, tone });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  }

  async function load() {
    const [response, platformResponse] = await Promise.all([fetch("/api/admin/catalog-gifts"), fetch("/api/admin/catalog-platforms")]);
    const [data, platformData] = await Promise.all([response.json(), platformResponse.json()]);
    if (response.ok) setItems(data.items);
    if (platformResponse.ok) setPlatforms(platformData.items);
    else setError(data.message || "Không thể tải danh mục.");
  }
  useEffect(() => { load().catch(() => setError("Không thể kết nối danh mục.")).finally(() => setLoading(false)); }, []);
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
    const query = params.toString();
    const nextUrl = `${window.location.pathname}${query ? `?${query}` : ""}`;
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) window.history.replaceState(null, "", nextUrl);
  }, [safePage, search, platformFilter, visibilityFilter, groupFilter]);

  async function toggle(item: CatalogGift) {
    setError("");
    const next = !item.isActive;
    if (!next && item.clickCount >= 50) {
      const confirmed = window.confirm(`Sản phẩm '${item.title}' đang có lượng click cao (${item.clickCount} lượt). Bạn có chắc chắn muốn ẩn khỏi danh mục gợi ý?`);
      if (!confirmed) return;
    }
    setItems(current => current.map(row => row.catalogItemId === item.catalogItemId ? { ...row, isActive: next } : row));
    try {
      const response = await fetch(`/api/admin/catalog-gifts/${item.catalogItemId}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ isActive: next }) });
      if (!response.ok) throw new Error();
      showToast(next ? "Đã hiện sản phẩm thành công" : "Đã ẩn sản phẩm thành công");
    } catch {
      setItems(current => current.map(row => row.catalogItemId === item.catalogItemId ? { ...row, isActive: item.isActive } : row));
      showToast("Không thể cập nhật trạng thái, vui lòng thử lại", "error");
    }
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

  return <section aria-label="Quản lý danh mục quà" className="catalog-page">
    <header className="catalog-header">
      <div>
        <p className="catalog-eyebrow">Quản trị nội dung</p>
        <h1>Danh mục quà tặng</h1>
        <p>Quản lý kho quà mẫu tiếp thị và đề xuất cho người thương.</p>
      </div>
      <div className="catalog-header-actions">
        <button type="button" className="catalog-btn-ghost inline-flex items-center justify-center gap-2 whitespace-nowrap" onClick={() => setPlatformManagerOpen(true)}><Store size={16} aria-hidden="true" /> Quản lý nền tảng</button>
        <button type="button" className="catalog-add-btn whitespace-nowrap" onClick={() => setDrawerOpen(true)}><Plus size={16} aria-hidden="true" /> Thêm quà tặng</button>
      </div>
    </header>

    <div className="catalog-stats-grid" aria-label="Thống kê nhanh">
      <span className="catalog-stat-card"><strong>{stats.total}</strong><small>Tổng sản phẩm</small></span>
      <span className="catalog-stat-card"><strong>{stats.active}</strong><small>Đang hiển thị</small></span>
      <span className="catalog-stat-card"><strong>{stats.hidden}</strong><small>Đang ẩn</small></span>
      <span className="catalog-stat-card"><strong>{stats.clicks.toLocaleString("vi-VN")}</strong><small>Lượt click</small></span>
    </div>

    {error && <p role="alert" className="gift-feedback">{error}</p>}

    <div className="catalog-toolbar-unified">
      <label className="catalog-toolbar-search">
        <Search size={16} aria-hidden="true" />
        <input type="search" aria-label="Tìm kiếm quà tặng" placeholder={"Tìm tên quà, thẻ tag, nền tảng..."} value={search} onChange={e => setSearch(e.target.value)} />
      </label>
      <select aria-label="Lọc theo nền tảng" className="catalog-toolbar-filter" value={platformFilter} onChange={e => setPlatformFilter(e.target.value)}>
        <option value="ALL">Nền tảng: Tất cả</option>
        {platforms.filter(platform => platform.isActive || platform.code === platformFilter).map(platform => <option key={platform.code} value={platform.code}>{platform.name}</option>)}
      </select>
      <select aria-label="Lọc theo nhóm phù hợp" className="catalog-toolbar-filter" value={groupFilter} onChange={e => setGroupFilter(e.target.value)}>
        <option value="ALL">Nhóm: Tất cả ({CATALOG_GROUPS.length})</option>
        {CATALOG_GROUPS.map(group => <option key={group} value={group}>{group}</option>)}
      </select>
      <select aria-label="Lọc theo trạng thái hiển thị" className="catalog-toolbar-filter" value={visibilityFilter} onChange={e => setVisibilityFilter(e.target.value as "ALL" | "VISIBLE" | "HIDDEN")}>
        <option value="ALL">Trạng thái: Tất cả</option>
        <option value="VISIBLE">Đang hiển thị</option>
        <option value="HIDDEN">Đang ẩn</option>
      </select>
      <div className="catalog-toolbar-view"><div className="catalog-view-toggle" role="group" aria-label="Chế độ xem"><button type="button" className="whitespace-nowrap" aria-pressed={viewMode === "grid"} onClick={() => setViewMode("grid")}>Lưới</button><button type="button" className="whitespace-nowrap" aria-pressed={viewMode === "list"} onClick={() => setViewMode("list")}>Danh sách</button></div></div>
    </div>

    {loading ? (
      <div className="catalog-skeleton" aria-hidden="true">
        {Array.from({ length: 5 }).map((_, index) => <div key={index} className="catalog-skeleton-row"><span /><span /><span /></div>)}
      </div>
    ) : filtered.length === 0 ? (
      <section className="catalog-empty" aria-live="polite">
        {items.length === 0
          ? <><Gift size={26} aria-hidden="true" /><p>Chưa có sản phẩm tiếp thị nào trong danh mục.</p><button type="button" className="catalog-add-btn" onClick={() => setDrawerOpen(true)}><Plus size={16} aria-hidden="true" /> Thêm sản phẩm đầu tiên</button></>
          : <><Search size={26} aria-hidden="true" /><p>Không tìm thấy sản phẩm nào phù hợp với bộ lọc.</p><button type="button" className="catalog-btn-ghost" onClick={clearFilters}>Xóa bộ lọc</button></>}
      </section>
    ) : (
      <>
        <ul className={`catalog-cards-grid ${viewMode === "list" ? "is-list" : ""}`}>
          {paged.map(item => (
            <li key={item.catalogItemId} className="catalog-card-item catalog-row">
              <span className="catalog-card-thumb-large catalog-thumb">
                {item.imageUrl && <img src={item.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" onError={event => event.currentTarget.remove()} />}
                <Gift className="catalog-thumb-fallback" size={22} aria-hidden="true" />
              </span>
              <div className="catalog-row-main">
                <strong className="catalog-row-title">{item.title}</strong>
                <a className="catalog-row-link" href={item.affiliateUrl} target="_blank" rel="noopener noreferrer">Xem liên kết tiếp thị</a>
                {item.tags.length > 0 && (
                  <div className="catalog-tags" role="group" aria-label="Gift tags">
                    {item.tags.map(tag => (
                      <span key={`${tag.type}:${tag.normalizedTag}`} className={`catalog-tag${tag.type === "TABOO" ? " is-taboo" : ""}`} aria-label={`${tag.type}: ${tag.text}`}>{tag.text}</span>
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
                <span className="catalog-metric"><MousePointerClick size={13} aria-hidden="true" /> {(Number(item.clickCount) || 0).toLocaleString("vi-VN")} click</span>
              </div>
              <button type="button" role="switch" aria-checked={item.isActive} aria-label={`Chuyển đổi trạng thái hiển thị của ${item.title}`} className="catalog-switch" data-on={item.isActive} onClick={() => toggle(item)}>
                <span className="catalog-switch-knob" aria-hidden="true" />
              </button>
              <button type="button" className="min-h-8 min-w-8 p-2" aria-label={`Sửa ${item.title}`} onClick={() => { setEditingItem(item); setDrawerOpen(true); }}><Pencil size={15} /></button>
              <button type="button" className="min-h-8 min-w-8 p-2" aria-label={`Xóa ${item.title}`} onClick={() => void remove(item)}><Trash2 size={15} /></button>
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
                return <button key={pageNumber} type="button" className={pageNumber === safePage ? "is-active" : ""} aria-current={pageNumber === safePage ? "page" : undefined} onClick={() => setPage(pageNumber)}>{pageNumber}</button>;
              })}
              <button type="button" aria-label="Trang sau" disabled={safePage >= totalPages} onClick={() => setPage(page => Math.min(totalPages, page + 1))}>→</button>
            </div>
          </nav>
        )}
      </>
    )}

    <AnimatePresence>
      {drawerOpen && (
        <GiftDrawer
          platforms={platforms}
          initialItem={editingItem}
          onClose={() => { setDrawerOpen(false); setEditingItem(null); }}
          onSaved={() => { setDrawerOpen(false); setEditingItem(null); showToast(editingItem ? "Đã cập nhật sản phẩm thành công" : "Đã thêm sản phẩm mới thành công"); void load(); }}
        />
      )}
    </AnimatePresence>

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

    {toast && <p role="status" className={`catalog-toast ${toast.tone === "error" ? "is-error" : ""}`} aria-live="polite">{toast.message}</p>}
  </section>;
}

function PlatformManager({ platforms, onClose, onChanged, showToast }: { platforms: CatalogPlatform[]; onClose: () => void; onChanged: () => void; showToast: (msg: string, tone?: "success" | "error") => void }) {
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [newCode, setNewCode] = useState("");
  const [newName, setNewName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const reduceMotion = useReducedMotion();

  async function handleToggle(platform: CatalogPlatform) {
    try {
      const response = await fetch(`/api/admin/catalog-platforms/${platform.code}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isActive: !platform.isActive }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message);
      showToast(`Đã ${platform.isActive ? "ẩn" : "hiện"} nền tảng ${platform.name}`);
      onChanged();
    } catch (e: any) {
      showToast(e.message || "Lỗi cập nhật nền tảng", "error");
    }
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const response = await fetch("/api/admin/catalog-platforms", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: newCode.trim(), name: newName.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message);
      showToast("Đã thêm nền tảng mới");
      setNewCode("");
      setNewName("");
      onChanged();
    } catch (e: any) {
      setError(e.message || "Lỗi tạo nền tảng");
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdate(code: string) {
    try {
      const response = await fetch(`/api/admin/catalog-platforms/${code}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: editName.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message);
      showToast("Đã cập nhật tên nền tảng");
      setEditingCode(null);
      onChanged();
    } catch (e: any) {
      showToast(e.message || "Lỗi cập nhật", "error");
    }
  }

  return (
    <div className="catalog-modal-root">
      <motion.div className="catalog-drawer-backdrop" initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={reduceMotion ? undefined : { opacity: 0 }} onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }} />
      <motion.div className="catalog-drawer-surface !max-w-md" role="dialog" aria-modal="true" aria-labelledby="platform-manager-title" initial={reduceMotion ? false : { opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={reduceMotion ? undefined : { opacity: 0, y: 16, scale: 0.98 }}>
        <div className="catalog-drawer-panel">
          <div className="catalog-drawer-heading">
            <div>
              <h2 id="platform-manager-title" className="uppercase font-bold tracking-wide">Quản lý nền tảng tiếp thị</h2>
              <p>Thêm hoặc bật/tắt các sàn thương mại điện tử.</p>
            </div>
            <button type="button" className="catalog-drawer-close" aria-label="Đóng" onClick={onClose}>×</button>
          </div>
          {error && <p role="alert" className="gift-feedback">{error}</p>}
          <div className="catalog-form-body space-y-4">
            <form onSubmit={handleCreate} className="p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-2">
              <strong className="text-xs font-semibold uppercase tracking-wider text-stone-500">Thêm nền tảng mới</strong>
              <div className="grid grid-cols-2 gap-2">
                <input required placeholder="MÃ (VD: TIKTOK)" value={newCode} onChange={e => setNewCode(e.target.value)} className="text-xs uppercase p-2 border rounded-lg bg-white" />
                <input required placeholder="Tên hiển thị (VD: TikTok Shop)" value={newName} onChange={e => setNewName(e.target.value)} className="text-xs p-2 border rounded-lg bg-white" />
              </div>
              <button type="submit" disabled={saving} className="catalog-btn-primary w-full text-xs py-1.5">{saving ? "Đang lưu..." : "+ Thêm nền tảng"}</button>
            </form>
            <div className="space-y-2">
              <strong className="text-xs font-semibold uppercase tracking-wider text-stone-500">Danh sách nền tảng</strong>
              <ul className="divide-y divide-stone-100 max-h-60 overflow-y-auto">
                {platforms.map(p => (
                  <li key={p.code} className="py-2 flex items-center justify-between text-xs gap-2">
                    <div className="min-w-0 flex-1">
                      {editingCode === p.code ? (
                        <div className="flex gap-1">
                          <input value={editName} onChange={e => setEditName(e.target.value)} className="p-1 border rounded text-xs flex-1" />
                          <button type="button" onClick={() => void handleUpdate(p.code)} className="px-2 bg-emerald-600 text-white rounded">Lưu</button>
                          <button type="button" onClick={() => setEditingCode(null)} className="px-2 border rounded">Hủy</button>
                        </div>
                      ) : (
                        <div>
                          <span className="font-semibold">{p.name}</span>
                          <span className="text-stone-400 ml-1.5 font-mono">({p.code})</span>
                          <span className="text-stone-400 ml-2 text-[11px]">• {p.giftCount} quà</span>
                        </div>
                      )}
                    </div>
                    {editingCode !== p.code && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button type="button" onClick={() => { setEditingCode(p.code); setEditName(p.name); }} className="text-stone-400 hover:text-stone-700"><Pencil size={12} /></button>
                        <button type="button" role="switch" aria-checked={p.isActive} className="catalog-switch !h-5 !w-9" data-on={p.isActive} onClick={() => void handleToggle(p)}>
                          <span className="catalog-switch-knob !h-3.5 !w-3.5" />
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function GiftDrawer({ platforms, initialItem, onClose, onSaved }: { platforms: CatalogPlatform[]; initialItem: CatalogGift | null; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState("");
  const [platform, setPlatform] = useState(platforms[0]?.code || "SHOPEE");
  const [provider, setProvider] = useState("");
  const [affiliateUrl, setAffiliateUrl] = useState("");
  const [originalUrl, setOriginalUrl] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [likeTags, setLikeTags] = useState<string[]>([]);
  const [tabooTags, setTabooTags] = useState<string[]>([]);
  const [selectedGroups, setSelectedGroups] = useState<CatalogGroup[]>([]);
  const [formError, setFormError] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!initialItem) {
      setTitle(""); setPlatform(platforms[0]?.code || "SHOPEE"); setProvider(""); setAffiliateUrl(""); setOriginalUrl(""); setDescription(""); setImageUrl(""); setLikeTags([]); setTabooTags([]); setSelectedGroups([]); setFormError(""); return;
    }
    setTitle(initialItem.title); setPlatform(initialItem.platform); setProvider(initialItem.provider || ""); setAffiliateUrl(initialItem.affiliateUrl); setOriginalUrl(initialItem.originalUrl || ""); setDescription(initialItem.description || ""); setImageUrl(initialItem.imageUrl || ""); setLikeTags(initialItem.tags.filter(tag => tag.type === "LIKE").map(tag => tag.text)); setTabooTags(initialItem.tags.filter(tag => tag.type === "TABOO").map(tag => tag.text)); setSelectedGroups(initialItem.groups);
  }, [initialItem, platforms]);

  useEffect(() => { titleRef.current?.focus(); }, []);

  async function uploadImage(file?: File) {
    if (!file) return;
    setUploadingImage(true); setFormError("");
    const form = new FormData();
    form.append("file", file);
    form.append("scope", "catalog");
    try {
      const response = await fetch("/api/uploads", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Không thể tải ảnh lên.");
      setImageUrl(data.url);
    } catch (error) { setFormError(error instanceof Error ? error.message : "Không thể tải ảnh lên."); }
    finally { setUploadingImage(false); if (fileInput.current) fileInput.current.value = ""; }
  }

  async function publish(event: FormEvent) {
    event.preventDefault(); setFormError("");
    if (!title.trim()) { setFormError("Vui lòng nhập tên sản phẩm."); return; }
    setPublishing(true);
    const tags = [
      ...likeTags.map(text => ({ type: "LIKE" as const, text })),
      ...tabooTags.map(text => ({ type: "TABOO" as const, text })),
    ];
    const response = await fetch(initialItem ? `/api/admin/catalog-gifts/${initialItem.catalogItemId}` : "/api/admin/catalog-gifts", { method: initialItem ? "PATCH" : "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title: title.trim(), description: description.trim() || null, imageUrl: imageUrl.trim() || null, platform: platform.trim(), provider: provider.trim() || null, affiliateUrl, originalUrl: originalUrl.trim() || null, tags, groups: selectedGroups }) });
    const data = await response.json();
    if (!response.ok) setFormError(data.message || "Chưa lưu được sản phẩm.");
    else onSaved();
    setPublishing(false);
  }

  return (
    <div className="catalog-modal-root">
      <motion.div className="catalog-drawer-backdrop" initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={reduceMotion ? undefined : { opacity: 0 }} onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }} />
      <motion.div className="catalog-drawer-surface" role="dialog" aria-modal="true" aria-labelledby="catalog-drawer-title" initial={reduceMotion ? false : { opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={reduceMotion ? undefined : { opacity: 0, y: 16, scale: 0.98 }} transition={{ duration: reduceMotion ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] }}>
        <form className="catalog-drawer-panel" onSubmit={publish}>
          <div className="catalog-drawer-heading">
            <div>
              <h2 id="catalog-drawer-title" className="uppercase font-bold tracking-wide">{initialItem ? "Chỉnh sửa sản phẩm danh mục" : "Thêm sản phẩm danh mục mới"}</h2>
              <p>Nhập liên kết tiếp thị đã tạo sẵn để phục vụ đề xuất thông minh.</p>
            </div>
            <button type="button" className="catalog-drawer-close" aria-label="Đóng" onClick={onClose}>×</button>
          </div>

          {formError && <p role="alert" className="gift-feedback">{formError}</p>}

          <div className="catalog-form-body">
            <div className="catalog-form-grid">
              <label className="catalog-field"><span>Tên sản phẩm *</span><input ref={titleRef} required maxLength={255} value={title} onChange={e => setTitle(e.target.value)} /></label>
              <label className="catalog-field"><span>Nền tảng *</span><select required value={platform} onChange={e => setPlatform(e.target.value)}>{platforms.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}</select></label>
            </div>

            <label className="catalog-field"><span>Nhà cung cấp / Shop</span><input maxLength={255} value={provider} onChange={e => setProvider(e.target.value)} placeholder="Tên nhà cung cấp hoặc shop" /></label>
            <label className="catalog-field"><span>Liên kết tiếp thị (Affiliate URL) *</span><input required type="url" value={affiliateUrl} onChange={e => setAffiliateUrl(e.target.value)} placeholder="https://… hoặc http://…" /></label>

            <div className="catalog-form-grid">
              <label className="catalog-field"><span>Ảnh sản phẩm</span><input type="text" inputMode="url" value={imageUrl} onChange={e => setImageUrl(e.target.value)} placeholder="https://… hoặc http://… hoặc tải ảnh từ thiết bị" /><input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={e => void uploadImage(e.target.files?.[0])} /><button type="button" className="catalog-btn-ghost mt-2" disabled={uploadingImage} onClick={() => fileInput.current?.click()}>{uploadingImage ? "Đang tải ảnh…" : "Tải ảnh từ thiết bị"}</button></label>
              <div className="catalog-field"><span>Xem trước hình ảnh</span>
                <div className="catalog-image-preview">
                  {imageUrl ? <img src={imageUrl} alt="Xem trước ảnh sản phẩm" referrerPolicy="no-referrer" onError={event => event.currentTarget.remove()} /> : null}
                  <Gift size={20} aria-hidden="true" />
                  </div>
              </div>
            </div>

            <fieldset className="catalog-field"><legend>Nhóm phù hợp (chọn một hoặc nhiều)</legend>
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

            <TagField label="Thẻ sở thích (gõ từ khóa và bấm Enter)" tone="like" tags={likeTags} onChange={setLikeTags} placeholder="Nhập thêm thẻ sở thích…" />
            <TagField label="Thẻ cần tránh / kiêng kỵ (gõ từ khóa và bấm Enter)" tone="taboo" tags={tabooTags} onChange={setTabooTags} placeholder="Nhập thêm thẻ kiêng kỵ…" />

            <label className="catalog-field"><span>Mô tả ngắn gọn về sản phẩm</span><textarea maxLength={1000} rows={3} value={description} onChange={e => setDescription(e.target.value)} /></label>
          </div>

          <div className="catalog-drawer-footer">
            <button type="button" className="catalog-btn-ghost" onClick={onClose} disabled={publishing}>Hủy bỏ (Esc)</button>
            <button type="submit" className="catalog-btn-primary" disabled={publishing}>{publishing ? "Đang lưu…" : "Lưu sản phẩm"}</button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

function TagField({ label, tone, tags, onChange, placeholder }: { label: string; tone: "like" | "taboo"; tags: string[]; onChange: (tags: string[]) => void; placeholder?: string }) {
  const [draft, setDraft] = useState("");

  function commit() {
    const text = draft.trim();
    if (text && !tags.includes(text)) onChange([...tags, text]);
    setDraft("");
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") { event.preventDefault(); commit(); }
    else if (event.key === "Backspace" && !draft && tags.length) onChange(tags.slice(0, -1));
  }

  return (
    <label className="catalog-field"><span>{label}</span>
      <div className="catalog-tag-field">
        {tags.map(tag => (
          <span key={tag} className={`catalog-tag-pill catalog-tag-pill-${tone}`}>{tone === "taboo" && <span aria-hidden="true">⊘ </span>}{tag}
            <button type="button" aria-label={`Bỏ thẻ ${tag}`} onClick={() => onChange(tags.filter(value => value !== tag))}>×</button>
          </span>
        ))}
        <input value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={onKeyDown} placeholder={tags.length ? "" : placeholder} aria-label={label} />
      </div>
    </label>
  );
}
