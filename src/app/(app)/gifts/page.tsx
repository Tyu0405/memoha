"use client";

import Link from "next/link";
import { useEffect, useRef, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Gift, LayoutGrid, Kanban, Sparkles, Search, User } from "lucide-react";
import confetti from "canvas-confetti";
import type { UserGift, GiftStatus } from "../../../features/gifts/types.ts";
import type { Relative } from "../../../features/relationships/types.ts";
import type { EventDate } from "../../../features/calendar/types.ts";
import { toVnDateString } from "../../../features/calendar/occurrence.ts";
import { UrgentCalloutBanner, type UrgentBannerItem } from "../../../components/gifts/urgent-callout-banner.tsx";
import { CatalogDiscovery, type DiscoveryItem } from "../../../components/gifts/catalog-discovery.tsx";
import { GiftDrawer, type AddGiftPayload } from "../../../components/gifts/gift-drawer.tsx";
import { GiftCard } from "../../../components/gifts/gift-card.tsx";
import { KanbanBoard } from "../../../components/gifts/kanban-board.tsx";
import { GiftFollowupCards } from "../../../components/gifts/followup-cards.tsx";

function GiftsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialTab = searchParams.get("tab") === "status" ? "status" : "ideas";
  const eventId = searchParams.get("eventId") || "";
  const queryRelativeId = searchParams.get("relativeId") || "";

  const [tab, setTab] = useState<"ideas" | "status">(initialTab);
  const [items, setItems] = useState<UserGift[]>([]);
  const [relatives, setRelatives] = useState<Relative[]>([]);
  const [events, setEvents] = useState<Array<{ eventId: string; title: string; date: EventDate; participants?: Array<{ relativeId: string }> }>>([]);
  const [includeArchived, setIncludeArchived] = useState(false);

  // Search & Filter
  const [search, setSearch] = useState("");
  const [filterRelativeId, setFilterRelativeId] = useState(queryRelativeId);
  const [page, setPage] = useState(1);

  // Drawer & Modals
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [prefilledDrawerItem, setPrefilledDrawerItem] = useState<{ title?: string; source?: string; price?: string; url?: string; imageUrl?: string } | null>(null);
  const [drawerTargetRelativeId, setDrawerTargetRelativeId] = useState(queryRelativeId);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [updatingGiftId, setUpdatingGiftId] = useState("");

  // Confirm Gifted Modal
  const [giftedItem, setGiftedItem] = useState<UserGift | null>(null);
  const [givenAt, setGivenAt] = useState(toVnDateString(new Date()));
  const [reaction, setReaction] = useState<"LOVED" | "NEUTRAL" | "UNUSED" | "">("");
  const [reactionNote, setReactionNote] = useState("");

  // Feedback notifications
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const ideasTop = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (searchParams.get("tab") === "status") {
      setTab("status");
    } else if (searchParams.get("tab") === "ideas") {
      setTab("ideas");
    }
  }, [searchParams]);

  async function loadData() {
    setLoading(true);
    try {
      const [giftRes, relRes, evRes] = await Promise.all([
        fetch(`/api/gifts?${new URLSearchParams({ ...(eventId ? { eventId } : {}), ...(includeArchived ? { includeArchived: "true" } : {}) })}`),
        fetch("/api/relatives"),
        fetch("/api/events"),
      ]);

      if (giftRes.ok) {
        const data = await giftRes.json();
        setItems(data.items || []);
      }
      if (relRes.ok) {
        const data = await relRes.json();
        setRelatives(data.items || []);
      }
      if (evRes.ok) {
        const data = await evRes.json();
        setEvents(data.events || []);
      }
    } catch {
      setError("Không thể tải dữ liệu quà tặng.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, [eventId, includeArchived]);

  function triggerConfetti() {
    confetti({
      particleCount: 70,
      spread: 60,
      origin: { y: 0.75 },
      colors: ["#695e56", "#b47118", "#f3efea", "#8f8276", "#fef9ee"],
    });
  }

  // Handle Add Gift Idea via Drawer
  async function handleAddGift(payload: AddGiftPayload): Promise<boolean> {
    setError("");
    setSaving(true);
    try {
      const selectedEvent = events.find(e => e.eventId === payload.selectedEventId);

      // Store structured metadata in notes
      const notesObj = {
        source: payload.source || undefined,
        price: payload.price || undefined,
        notes: payload.extraNotes || undefined,
      };
      const formattedNotes = JSON.stringify(notesObj);

      const response = await fetch("/api/gift-items", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          relativeIds: [payload.relativeId],
          giftName: payload.giftName,
          directProductUrl: payload.productUrl || null,
          imageUrl: payload.imageUrl || null,
          notes: formattedNotes,
          targetOccasion: selectedEvent?.title || null,
          eventIds: payload.selectedEventId ? [payload.selectedEventId] : [],
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data.message || "Chưa lưu được ý tưởng quà.");
        return false;
      }

      setNotice("Đã thêm ý tưởng quà mới thành công!");
      setTimeout(() => setNotice(""), 3500);
      await loadData();
      return true;
    } catch {
      setError("Lỗi kết nối khi lưu quà.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  // Handle Status Transition
  async function changeStatus(gift: UserGift, nextStatus: GiftStatus) {
    if (nextStatus === "GIVEN") {
      setGiftedItem(gift);
      setGivenAt(toVnDateString(new Date()));
      setReaction("");
      setReactionNote("");
      return;
    }

    setUpdatingGiftId(gift.giftId);
    setError("");
    try {
      const response = await fetch(`/api/gifts/${gift.giftId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Không thể đổi trạng thái.");
      setNotice(`Đã chuyển sang ${nextStatus === "READY" ? "Đang chuẩn bị" : "Ý tưởng"}.`);
      setTimeout(() => setNotice(""), 3000);
      await loadData();
    } catch (err: any) {
      setError(err?.message || "Lỗi khi cập nhật trạng thái.");
    } finally {
      setUpdatingGiftId("");
    }
  }

  // Handle Confirm Gifted
  async function confirmGifted(e: React.FormEvent) {
    e.preventDefault();
    if (!giftedItem) return;
    setUpdatingGiftId(giftedItem.giftId);
    setError("");
    try {
      const response = await fetch(`/api/gifts/${giftedItem.giftId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          status: "GIVEN",
          givenAt,
          reaction,
          reactionNote,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Không thể cập nhật.");
      triggerConfetti();
      setGiftedItem(null);
      setNotice("Đã ghi nhận khoảnh khắc trao quà!");
      setTimeout(() => setNotice(""), 3500);
      await loadData();
    } catch (err: any) {
      setError(err?.message || "Lỗi khi ghi nhận trao quà.");
    } finally {
      setUpdatingGiftId("");
    }
  }

  // Handle Remove / Archive
  async function removeItem(gift: UserGift) {
    if (!gift.itemId || !window.confirm(gift.status === "GIVEN" ? "Ẩn quà khỏi danh sách và lưu lịch sử?" : "Xóa ý tưởng quà này?")) return;
    setError("");
    try {
      const response = await fetch(`/api/gift-items/${gift.itemId}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Chưa thể xóa quà.");
      setNotice(data.status === "ARCHIVED" ? "Đã lưu trữ quà." : "Đã xóa ý tưởng quà.");
      setTimeout(() => setNotice(""), 3000);
      await loadData();
    } catch (cause: any) {
      setError(cause?.message || "Không thể xóa quà.");
    }
  }

  async function editItem(gift: UserGift) {
    if (!gift.itemId || !gift.isCustom) return;
    const name = window.prompt("Tên món quà", gift.giftNameSnapshot);
    if (name === null) return;
    const url = window.prompt("Liên kết sản phẩm (để trống nếu không có)", gift.directProductUrl || "");
    if (url === null) return;
    const notes = window.prompt("Ghi chú", gift.notes || "");
    if (notes === null) return;
    const response = await fetch(`/api/gift-items/${gift.itemId}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ giftName: name, directProductUrl: url || null, notes }) });
    if (!response.ok) { const data = await response.json(); setError(data.message || "Không thể cập nhật quà."); return; }
    await loadData();
  }

  async function saveDiscoveryItem(item: DiscoveryItem) {
    const relativeId = filterRelativeId || drawerTargetRelativeId || relatives[0]?.relativeId;
    if (!relativeId) { setError("Thêm người nhận trước khi lưu ý tưởng quà."); return; }
    const response = await fetch("/api/gift-items", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ relativeIds: [relativeId], giftName: item.title, directProductUrl: item.url || null, imageUrl: item.imageUrl || null, suggested: true }) });
    const data = await response.json();
    if (!response.ok) { setError(data.message || "Không thể lưu ý tưởng."); return; }
    setNotice("Đã lưu vào danh sách quà.");
    await loadData();
  }

  // Handle Snooze Overdue Gift
  async function handleSnooze(gift: UserGift) {
    setNotice("Đã hoãn nhắc nhở thêm 48 giờ.");
    setTimeout(() => setNotice(""), 3000);
  }

  // Open Drawer with prefilled item
  function openDrawerWithItem(item: { title: string; platform?: string; price?: string; url?: string; imageUrl?: string | null }) {
    setPrefilledDrawerItem({
      title: item.title,
      source: item.platform || "Sàn thương mại",
      price: item.price,
      url: item.url,
      imageUrl: item.imageUrl || undefined,
    });
    setIsDrawerOpen(true);
  }

  const getRecipientName = (id: string) => {
    return relatives.find(r => r.relativeId === id)?.fullName || "Người thân";
  };

  // Filter Ideas
  const filteredIdeas = items.filter(item => {
    if (filterRelativeId && item.relativeId.toLowerCase() !== filterRelativeId.toLowerCase()) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchName = item.giftNameSnapshot.toLowerCase().includes(q);
      const matchRecipient = (item.relativeName || getRecipientName(item.relativeId)).toLowerCase().includes(q);
      const matchOccasion = (item.targetOccasion || "").toLowerCase().includes(q);
      const matchNotes = (item.notes || "").toLowerCase().includes(q);
      if (!matchName && !matchRecipient && !matchOccasion && !matchNotes) return false;
    }
    return true;
  });

  const totalCount = items.length;
  const givenCount = items.filter(i => i.status === "GIVEN").length;

  // Pagination for Ideas (10 items/page)
  const pageSize = 10;
  const totalPages = Math.ceil(filteredIdeas.length / pageSize) || 1;
  const paginatedIdeas = filteredIdeas.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-20">
      {/* 1. Header & Tabs */}
      <div className="space-y-4">
        {/* Uppercase Small Label */}
        <p className="text-[0.7rem] uppercase tracking-wider text-muted-foreground font-medium flex items-center gap-1.5">
          <span>♡</span>
          <span>NHỮNG ĐIỀU NHỎ, TÌNH THƯƠNG LỚN</span>
        </p>

        {/* Main Title */}
        <div className="flex items-center gap-3">
          <h1 className="text-3xl font-serif font-bold text-foreground">
            Quà tặng
          </h1>
          <Gift className="h-7 w-7 text-[#c2410c] stroke-[1.5]" />
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-6 border-b border-border/60 text-sm">
          <button
            type="button"
            onClick={() => {
              setTab("ideas");
              router.replace("/gifts?tab=ideas");
            }}
            className={`flex items-center gap-2 pb-3 font-medium transition-colors ${
              tab === "ideas"
                ? "border-b-2 border-terracotta text-[#c2410c] font-semibold"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <LayoutGrid className="h-4 w-4" />
            <span>Danh sách ý tưởng</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTab("status");
              router.replace("/gifts?tab=status");
            }}
            className={`flex items-center gap-2 pb-3 font-medium transition-colors ${
              tab === "status"
                ? "border-b-2 border-terracotta text-[#c2410c] font-semibold"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Kanban className="h-4 w-4" />
            <span>Trạng thái quà</span>
          </button>
        </div>
      </div>

      {/* 2. Urgent Callout Banner */}
      <UrgentCalloutBanner
        title="Còn 7 ngày nữa là Sinh nhật Ba, bạn chưa chuẩn bị quà!"
        targetRelativeName="Ba"
        onSaveIdea={(bannerItem) => {
          const baRelative = relatives.find(r => r.fullName.toLowerCase().includes("ba") || (r.nickname && r.nickname.toLowerCase().includes("ba")));
          const relId = baRelative?.relativeId || filterRelativeId || relatives[0]?.relativeId;
          void saveDiscoveryItem({
            id: bannerItem.title,
            title: bannerItem.title,
            platform: bannerItem.platform,
            price: bannerItem.price,
            tag: "Gợi ý",
            url: bannerItem.url,
            imageUrl: bannerItem.imageUrl,
          });
        }}
      />

      {/* Notifications / Errors */}
      {error && (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
          {error}
        </div>
      )}

      {/* Followup Cards for Events */}
      <GiftFollowupCards eventId={eventId || undefined} onChange={loadData} />

      {/* TAB 1: DANH SÁCH Ý TƯỞNG */}
      {tab === "ideas" && (
        <div ref={ideasTop} className="space-y-6">
          {/* Section 1 Header */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-2xl font-serif font-semibold text-foreground">
                Danh sách ý tưởng
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Gom góp những món quà dành cho người thương.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setPrefilledDrawerItem(null);
                setIsDrawerOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-terracotta hover:bg-[#ea6a30] text-white px-5 py-2.5 text-xs font-medium shadow-xs transition-colors self-start sm:self-auto"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm ý tưởng mới</span>
            </button>
          </div>

          {/* Search & Filter Bar */}
          <div className="flex flex-col gap-3 sm:flex-row">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Tìm tên quà, người nhận, nguồn..."
                className="w-full rounded-2xl border border-input/80 bg-card py-2.5 pl-10 pr-4 text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-terracotta/30"
              />
            </div>

            {/* Relative Filter */}
            <div className="relative sm:w-64">
              <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <select
                value={filterRelativeId}
                onChange={(e) => {
                  setFilterRelativeId(e.target.value);
                  setPage(1);
                }}
                className="w-full appearance-none rounded-2xl border border-input/80 bg-card py-2.5 pl-10 pr-8 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-terracotta/30"
              >
                <option value="">Tất cả người liên quan</option>
                {relatives.map((rel) => (
                  <option key={rel.relativeId} value={rel.relativeId}>
                    {rel.fullName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Counter */}
          <p className="text-xs text-muted-foreground">
            {filteredIdeas.length} ý tưởng
          </p>

          {/* Grid 2 Cột */}
          {loading ? (
            <div className="p-12 text-center text-xs text-muted-foreground">
              Đang tải danh sách ý tưởng...
            </div>
          ) : paginatedIdeas.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border/70 p-12 text-center space-y-3">
              <Gift className="mx-auto h-10 w-10 text-muted-foreground/40" />
              <p className="text-xs text-muted-foreground">
                Chưa có ý tưởng quà tặng nào phù hợp với tìm kiếm.
              </p>
              <button
                type="button"
                onClick={() => {
                  setPrefilledDrawerItem(null);
                  setIsDrawerOpen(true);
                }}
                className="text-xs font-medium text-[#c2410c] underline hover:opacity-80"
              >
                + Thêm ý tưởng mới ngay
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {paginatedIdeas.map((gift) => (
                <GiftCard
                  key={gift.giftId}
                  gift={gift}
                  recipientName={getRecipientName(gift.relativeId)}
                  onStatusChange={changeStatus}
                  onRemove={removeItem}
                  onEdit={editItem}
                  updating={updatingGiftId === gift.giftId}
                />
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-4">
              {Array.from({ length: totalPages }).map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    setPage(i + 1);
                    ideasTop.current?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className={`h-8 w-8 rounded-full text-xs font-medium transition-colors ${
                    page === i + 1
                      ? "bg-terracotta text-white"
                      : "bg-muted/70 text-foreground hover:bg-muted"
                  }`}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          )}

          {/* Section 2: Khám phá thêm quà (Chuyển xuống dưới cùng) */}
          <CatalogDiscovery
            onSaveIdea={(item) => void saveDiscoveryItem(item)}
          />
        </div>
      )}

      {/* TAB 2: TRẠNG THÁI QUÀ (KANBAN) */}
      {tab === "status" && (
        <div className="space-y-6">
          {/* Subheader */}
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-2xl font-serif font-semibold text-foreground">
                Trạng thái quà
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Từ một ý tưởng nhỏ đến khoảnh khắc trao đi.
              </p>
            </div>

            <span className="text-xs text-muted-foreground self-start sm:self-auto font-medium">
              {givenCount} / {totalCount} món quà đã trao
            </span>
          </div>

          {/* Kanban Board */}
          <KanbanBoard
            items={items}
            getRecipientName={getRecipientName}
            onStatusChange={changeStatus}
            onConfirmGifted={(gift) => {
              setGiftedItem(gift);
              setGivenAt(toVnDateString(new Date()));
              setReaction("");
              setReactionNote("");
            }}
            onSnooze={handleSnooze}
            updatingId={updatingGiftId}
          />

          {/* Section 2: Khám phá thêm quà (ở dưới) */}
          <CatalogDiscovery
            onSaveIdea={(item) => void saveDiscoveryItem(item)}
          />
        </div>
      )}

      {/* Slide-over Drawer "Thêm ý tưởng mới" */}
      <GiftDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        relatives={relatives}
        events={events}
        initialRelativeId={drawerTargetRelativeId || filterRelativeId}
        initialEventId={eventId}
        initialItem={prefilledDrawerItem}
        onSubmit={handleAddGift}
        saving={saving}
      />

      {/* Modal xác nhận Đã Trao Quà */}
      {giftedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <form
            role="dialog"
            aria-modal="true"
            aria-label="Xác nhận đã tặng quà"
            onSubmit={confirmGifted}
            className="w-full max-w-md space-y-4 rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center gap-2">
              <Gift className="h-5 w-5 text-[#c2410c]" />
              <h3 className="font-serif text-lg font-semibold text-foreground">
                Ghi nhận đã tặng quà
              </h3>
            </div>

            <p className="text-xs text-muted-foreground">
              {giftedItem.giftNameSnapshot} cho{" "}
              <span className="font-semibold text-foreground">
                {giftedItem.relativeName || getRecipientName(giftedItem.relativeId)}
              </span>
            </p>

            <div>
              <label className="block text-xs font-medium text-foreground mb-1">
                Ngày tặng
              </label>
              <input
                type="date"
                required
                value={givenAt}
                onChange={(e) => setGivenAt(e.target.value)}
                className="w-full rounded-xl border border-input/80 bg-background px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-foreground mb-1">
                Phản ứng của người nhận
              </label>
              <select
                required
                value={reaction}
                onChange={(e) => setReaction(e.target.value as any)}
                className="w-full rounded-xl border border-input/80 bg-background px-3 py-2 text-xs"
              >
                <option value="">Chọn phản ứng...</option>
                <option value="LOVED">❤️ Rất thích</option>
                <option value="NEUTRAL">😊 Bình thường</option>
                <option value="UNUSED">📦 Chưa dùng</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-foreground mb-1">
                Ghi chú phản hồi (tùy chọn)
              </label>
              <textarea
                value={reactionNote}
                onChange={(e) => setReactionNote(e.target.value)}
                rows={2}
                maxLength={1000}
                placeholder="Cảm xúc hoặc kỷ niệm khi trao quà..."
                className="w-full rounded-xl border border-input/80 bg-background px-3 py-2 text-xs"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setGiftedItem(null)}
                className="rounded-full px-4 py-2 text-xs text-muted-foreground hover:text-foreground"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={!!updatingGiftId}
                className="rounded-full bg-terracotta hover:bg-[#ea6a30] text-white px-5 py-2 text-xs font-medium shadow-xs disabled:opacity-50 transition-colors"
              >
                {updatingGiftId ? "Đang lưu..." : "Xác nhận đã tặng"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Floating Notice Toast */}
      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full bg-[#3a3530] text-white px-5 py-2.5 text-xs font-medium shadow-lg"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#f7dfa5]" />
            <span>{notice}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function GiftsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-xs text-muted-foreground">
          Đang tải khu vườn quà tặng...
        </div>
      }
    >
      <GiftsContent />
    </Suspense>
  );
}
