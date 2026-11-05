"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Plus,
  Gift,
  LayoutGrid,
  Kanban,
  Sparkles,
  Search,
  User,
  CalendarDays,
  ExternalLink,
  Bookmark,
  Truck,
  Check,
  X,
} from "lucide-react";
import confetti from "canvas-confetti";
import type { UserGift, GiftStatus } from "../../../features/gifts/types.ts";
import type { Relative } from "../../../features/relationships/types.ts";
import type { EventDate } from "../../../features/calendar/types.ts";
import { toVnDateString, nextOccurrence } from "../../../features/calendar/occurrence.ts";
import { GiftDrawer, type AddGiftPayload } from "../../../components/gifts/gift-drawer.tsx";
import { GiftCard } from "../../../components/gifts/gift-card.tsx";
import { KanbanBoard } from "../../../components/gifts/kanban-board.tsx";

const formatVND = (price: number) => price.toLocaleString("vi-VN") + " ₫";

// Gợi ý sản phẩm mẫu theo đúng thiết kế Lovable
const BANNER_SUGGESTIONS = [
  {
    name: "Ví da nam thủ công",
    store: "Lazada",
    price: 550000,
    image: "/assets/gift-wallet-CYJ3I-Yb.jpg",
    fast: true,
  },
  {
    name: "Hộp trà thảo mộc an giấc",
    store: "Shopee Mall",
    price: 210000,
    image: "/assets/gift-tea-TKcmtwNM.jpg",
    fast: false,
  },
  {
    name: "Viên dầu cá Omega-3",
    store: "Tiki",
    price: 420000,
    image: "/assets/gift-omega-R7-X8uac.jpg",
    fast: true,
  },
];

const RECIPIENT_SUGGESTIONS = [
  {
    name: "Ví da nam thủ công",
    store: "Lazada",
    price: 550000,
    image: "/assets/gift-wallet-CYJ3I-Yb.jpg",
    fast: true,
    url: "https://lazada.vn",
  },
  {
    name: "Hộp trà thảo mộc an giấc",
    store: "Shopee Mall",
    price: 210000,
    image: "/assets/gift-tea-TKcmtwNM.jpg",
    fast: false,
    url: "https://shopee.vn",
  },
  {
    name: "Viên dầu cá Omega-3 cho người lớn tuổi",
    store: "Tiki",
    price: 420000,
    image: "/assets/gift-omega-R7-X8uac.jpg",
    fast: true,
    url: "https://tiki.vn",
  },
];

function GiftsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const eventId = searchParams.get("eventId") || "";
  const queryRelativeId = searchParams.get("relativeId") || "";

  // Data states
  const [items, setItems] = useState<UserGift[]>([]);
  const [relatives, setRelatives] = useState<Relative[]>([]);
  const [events, setEvents] = useState<
    Array<{ eventId: string; title: string; date: EventDate; eventType?: string; participants?: Array<{ relativeId: string }> }>
  >([]);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [loading, setLoading] = useState(true);

  // View & Filter states
  const [viewMode, setViewMode] = useState<"grid" | "kanban">("grid");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "IDEA" | "READY" | "GIVEN">("ALL");
  const [search, setSearch] = useState("");
  const [selectedRecipientId, setSelectedRecipientId] = useState(queryRelativeId);
  const [page, setPage] = useState(1);

  // Drawer & Modals
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [prefilledDrawerItem, setPrefilledDrawerItem] = useState<{
    title?: string;
    source?: string;
    price?: string;
    url?: string;
    imageUrl?: string;
  } | null>(null);
  const [drawerTargetRelativeId, setDrawerTargetRelativeId] = useState(queryRelativeId);
  const [saving, setSaving] = useState(false);
  const [updatingGiftId, setUpdatingGiftId] = useState("");

  // Confirmation modal for GIVEN status
  const [giftedItem, setGiftedItem] = useState<UserGift | null>(null);
  const [givenAt, setGivenAt] = useState(toVnDateString(new Date()));
  const [reaction, setReaction] = useState<"LOVED" | "NEUTRAL" | "UNUSED" | "">("");
  const [reactionNote, setReactionNote] = useState("");

  // Feedback notifications
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const ideasTopRef = useRef<HTMLDivElement>(null);

  async function loadData() {
    setLoading(true);
    try {
      const [giftRes, relRes, evRes] = await Promise.all([
        fetch(
          `/api/gifts?${new URLSearchParams({
            ...(eventId ? { eventId } : {}),
            ...(includeArchived ? { includeArchived: "true" } : {}),
          })}`
        ),
        fetch("/api/relatives"),
        fetch("/api/events"),
      ]);

      if (giftRes.ok) {
        const data = await giftRes.json();
        setItems(data.items || []);
      }
      if (relRes.ok) {
        const data = await relRes.json();
        const rels: Relative[] = data.items || [];
        setRelatives(rels);
        if (!selectedRecipientId && rels.length > 0) {
          // Ưu tiên chọn người có tên Ba hoặc người đầu tiên
          const ba = rels.find(
            (r) =>
              r.fullName.toLowerCase().includes("ba") ||
              (r.nickname && r.nickname.toLowerCase().includes("ba"))
          );
          setSelectedRecipientId(ba ? ba.relativeId : rels[0].relativeId);
        }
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
      colors: ["#ea580c", "#c2410c", "#f3efea", "#8f8276", "#fef9ee"],
    });
  }

  // Thêm ý tưởng quà mới qua Drawer
  async function handleAddGift(payload: AddGiftPayload): Promise<boolean> {
    setError("");
    setSaving(true);
    try {
      const selectedEvent = events.find((e) => e.eventId === payload.selectedEventId);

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

  // Đổi trạng thái quà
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

  // Xác nhận đã trao quà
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

  // Xóa / lưu trữ quà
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
    const response = await fetch(`/api/gift-items/${gift.itemId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ giftName: name, directProductUrl: url || null, notes }),
    });
    if (!response.ok) {
      const data = await response.json();
      setError(data.message || "Không thể cập nhật quà.");
      return;
    }
    await loadData();
  }

  async function handleSnooze(gift: UserGift) {
    setNotice("Đã hoãn nhắc nhở thêm 48 giờ.");
    setTimeout(() => setNotice(""), 3000);
  }

  async function saveDiscoveryItem(item: { name: string; store?: string; price?: number; image?: string; url?: string }) {
    const relativeId = selectedRecipientId || relatives[0]?.relativeId;
    if (!relativeId) {
      setError("Vui lòng thêm người thân trước khi lưu ý tưởng quà.");
      return;
    }
    const notesObj = {
      source: item.store || "Tiệm quà",
      price: item.price ? formatVND(item.price) : undefined,
    };
    try {
      const response = await fetch("/api/gift-items", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          relativeIds: [relativeId],
          giftName: item.name,
          directProductUrl: item.url || null,
          imageUrl: item.image || null,
          notes: JSON.stringify(notesObj),
          suggested: true,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.message || "Không thể lưu ý tưởng.");
        return;
      }
      setNotice(`Đã lưu "${item.name}" vào danh sách ý tưởng quà!`);
      setTimeout(() => setNotice(""), 3500);
      await loadData();
    } catch {
      setError("Lỗi kết nối khi lưu quà.");
    }
  }

  const getRecipientName = (id: string) => {
    return relatives.find((r) => r.relativeId === id)?.fullName || "Người thân";
  };

  // Tính toán sự kiện sắp tới cho Section 1 Banner
  const upcomingEventData = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let nearest = {
      daysUntil: 7,
      occasionLabel: "Sinh nhật",
      dateStr: "12/11",
      eventTitle: "Sinh nhật Ba",
      hasChosenGift: false,
      eventId: "",
    };

    if (events.length > 0) {
      // Tìm sự kiện có lần xảy ra kế tiếp gần nhất
      let minDiff = Infinity;
      for (const ev of events) {
        const next = nextOccurrence(ev.date, new Date(today.getTime() - 86400000));
        if (next) {
          const occDate = new Date(`${next.date}T00:00:00`);
          const diffDays = Math.ceil((occDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
          if (diffDays >= 0 && diffDays < minDiff) {
            minDiff = diffDays;
            const hasGift = items.some(
              (g) => g.eventId === ev.eventId || (g.targetOccasion && g.targetOccasion.toLowerCase() === ev.title.toLowerCase())
            );
            const dateParts = next.date.split("-");
            nearest = {
              daysUntil: diffDays === 0 ? 0 : diffDays,
              occasionLabel: ev.eventType || "Dịp lễ",
              dateStr: `${dateParts[2]}/${dateParts[1]}`,
              eventTitle: ev.title,
              hasChosenGift: hasGift,
              eventId: ev.eventId,
            };
          }
        }
      }
    }
    return nearest;
  }, [events, items]);

  // Lọc danh sách quà cho Section 2
  const filteredGifts = useMemo(() => {
    return items.filter((item) => {
      // Lọc theo status
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;

      // Lọc theo search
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
  }, [items, statusFilter, search, relatives]);

  // Thống kê số lượng
  const countAll = items.length;
  const countIdea = items.filter((i) => i.status === "IDEA").length;
  const countReady = items.filter((i) => i.status === "READY").length;
  const countGiven = items.filter((i) => i.status === "GIVEN").length;

  // Phân trang
  const pageSize = 12;
  const totalPages = Math.ceil(filteredGifts.length / pageSize) || 1;
  const paginatedGifts = filteredGifts.slice((page - 1) * pageSize, page * pageSize);

  const selectedRecipientName = useMemo(() => {
    return relatives.find((r) => r.relativeId === selectedRecipientId)?.fullName || "Người thân";
  }, [relatives, selectedRecipientId]);

  return (
    <div className="mx-auto max-w-[1200px] px-3 sm:px-6 py-8">
      {/* Thông báo toast */}
      {notice && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-2 rounded-2xl border border-[#d2b89d] bg-[#fbf6f0] px-5 py-3 text-sm font-semibold text-espresso shadow-lg animate-in fade-in slide-in-from-top-4">
          <Check className="size-4 text-terracotta" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3 text-sm font-semibold text-rose-800 shadow-lg animate-in fade-in slide-in-from-top-4">
          <X className="size-4 text-rose-600" />
          <span>{error}</span>
          <button type="button" onClick={() => setError("")} className="ml-2 text-rose-500 hover:text-rose-800">
            ×
          </button>
        </div>
      )}

      {/* HEADER */}
      <div>
        <p className="text-sm font-medium uppercase tracking-wider text-primary">
          Những điều nhỏ, tình thương lớn
        </p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <h1 className="font-display text-4xl font-semibold text-foreground">
            Quà tặng
          </h1>
          <button
            type="button"
            onClick={() => {
              setPrefilledDrawerItem(null);
              setDrawerTargetRelativeId(selectedRecipientId || "");
              setIsDrawerOpen(true);
            }}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-[15px] font-semibold text-primary-foreground shadow-card transition hover:opacity-90 cursor-pointer"
          >
            <Plus className="size-5" />
            <span>Thêm ý tưởng</span>
          </button>
        </div>
      </div>

      {/* SECTION 1: BANNER DỊP SẮP TỚI + 3 GỢI Ý NHANH */}
      <section className="mt-8 grid gap-6 rounded-3xl bg-gradient-warm p-6 shadow-card md:grid-cols-[auto_1fr] md:p-8">
        {/* Cột trái */}
        <div className="flex items-center gap-5">
          <div className="grid size-28 shrink-0 place-items-center rounded-2xl bg-card text-center shadow-card">
            <div>
              <div className="font-display text-5xl font-semibold leading-none text-primary">
                {upcomingEventData.daysUntil}
              </div>
              <div className="mt-1 text-sm font-medium text-muted-foreground">
                ngày nữa
              </div>
            </div>
          </div>

          <div>
            <div className="text-sm font-medium text-accent-foreground">
              {upcomingEventData.occasionLabel} · {upcomingEventData.dateStr}
            </div>
            <h2 className="mt-1 font-display text-2xl font-semibold text-foreground">
              {upcomingEventData.eventTitle}
            </h2>
            <p className="mt-1 text-[15px] text-muted-foreground">
              {upcomingEventData.hasChosenGift
                ? "Đã chuẩn bị quà cho dịp này."
                : "Bạn chưa chốt món quà nào."}
            </p>
            <button
              type="button"
              onClick={() => {
                const el = document.getElementById("gift-suggestions");
                if (el) el.scrollIntoView({ behavior: "smooth" });
              }}
              className="mt-3 inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 transition cursor-pointer"
            >
              <Gift className="size-4" />
              <span>Chọn quà ngay</span>
            </button>
          </div>
        </div>

        {/* Cột phải: 3 gợi ý nhanh */}
        <div className="grid gap-3 sm:grid-cols-3">
          {BANNER_SUGGESTIONS.map((item) => (
            <div
              key={item.name}
              onClick={() => void saveDiscoveryItem(item)}
              title="Bấm để lưu vào danh sách ý tưởng"
              className="flex gap-3 rounded-2xl bg-card p-3 shadow-card hover:shadow-lift transition cursor-pointer group"
            >
              <img
                src={item.image}
                alt={item.name}
                loading="lazy"
                width={944}
                height={704}
                className="size-16 shrink-0 rounded-xl object-cover"
              />
              <div className="min-w-0 flex flex-col justify-center">
                <div className="text-[15px] font-semibold leading-snug line-clamp-2 text-foreground group-hover:text-primary transition-colors">
                  {item.name}
                </div>
                <div className="mt-0.5 text-sm text-muted-foreground">
                  {item.store}
                </div>
                <div className="text-sm font-semibold text-primary">
                  {formatVND(item.price)}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 2: DANH SÁCH Ý TƯỞNG */}
      <section className="mt-12" ref={ideasTopRef}>
        {/* Header danh sách */}
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-3">
            <h2 className="font-display text-2xl font-semibold text-foreground">
              Danh sách ý tưởng
            </h2>
            <span className="text-[15px] text-muted-foreground">
              {filteredGifts.length} món
            </span>
          </div>

          {/* Toggle view mode */}
          <div className="flex items-center gap-1 rounded-xl border border-border bg-card p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors cursor-pointer ${
                viewMode === "grid"
                  ? "bg-foreground text-background font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <LayoutGrid className="size-3.5" />
              <span>Danh sách</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("kanban")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors cursor-pointer ${
                viewMode === "kanban"
                  ? "bg-foreground text-background font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Kanban className="size-3.5" />
              <span>Bảng kéo thả Kanban</span>
            </button>
          </div>
        </div>

        {/* Search + Filter Pills */}
        <div className="mt-5 flex flex-col gap-3 md:flex-row md:items-center">
          <label className="flex h-12 flex-1 items-center gap-3 rounded-xl border border-input bg-card px-4 focus-within:border-ring">
            <Search className="size-5 text-muted-foreground shrink-0" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm tên quà, người nhận, nơi bán…"
              className="w-full bg-transparent text-[15px] outline-none placeholder:text-muted-foreground"
            />
          </label>

          {/* Filter Pills */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setStatusFilter("ALL");
                setPage(1);
              }}
              className={`h-11 rounded-full px-4 text-sm font-medium transition cursor-pointer ${
                statusFilter === "ALL"
                  ? "bg-foreground text-background"
                  : "border border-border bg-card hover:bg-muted text-foreground"
              }`}
            >
              Tất cả <span className="opacity-60">{countAll}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setStatusFilter("IDEA");
                setPage(1);
              }}
              className={`h-11 rounded-full px-4 text-sm font-medium transition cursor-pointer ${
                statusFilter === "IDEA"
                  ? "bg-foreground text-background"
                  : "border border-border bg-card hover:bg-muted text-foreground"
              }`}
            >
              Ý tưởng <span className="opacity-60">{countIdea}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setStatusFilter("READY");
                setPage(1);
              }}
              className={`h-11 rounded-full px-4 text-sm font-medium transition cursor-pointer ${
                statusFilter === "READY"
                  ? "bg-foreground text-background"
                  : "border border-border bg-card hover:bg-muted text-foreground"
              }`}
            >
              Đang chuẩn bị <span className="opacity-60">{countReady}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setStatusFilter("GIVEN");
                setPage(1);
              }}
              className={`h-11 rounded-full px-4 text-sm font-medium transition cursor-pointer ${
                statusFilter === "GIVEN"
                  ? "bg-foreground text-background"
                  : "border border-border bg-card hover:bg-muted text-foreground"
              }`}
            >
              Đã tặng <span className="opacity-60">{countGiven}</span>
            </button>
          </div>
        </div>

        {/* Main Content Area */}
        {loading ? (
          <div className="py-20 text-center text-sm text-muted-foreground">
            Đang tải danh sách quà tặng…
          </div>
        ) : viewMode === "kanban" ? (
          <div className="mt-6">
            <KanbanBoard
              items={filteredGifts}
              getRecipientName={getRecipientName}
              onStatusChange={changeStatus}
              onConfirmGifted={(gift) => {
                setGiftedItem(gift);
                setGivenAt(toVnDateString(new Date()));
              }}
              onSnooze={handleSnooze}
              updatingId={updatingGiftId}
            />
          </div>
        ) : (
          <div>
            {filteredGifts.length === 0 ? (
              <div className="mt-6 col-span-full rounded-2xl border border-dashed border-border p-10 text-center text-[15px] text-muted-foreground">
                Chưa có ý tưởng nào khớp với bộ lọc.
              </div>
            ) : (
              <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                {paginatedGifts.map((gift) => (
                  <GiftCard
                    key={gift.giftId}
                    gift={gift}
                    recipientName={getRecipientName(gift.relativeId)}
                    onRemove={removeItem}
                    onEdit={editItem}
                    updating={updatingGiftId === gift.giftId}
                  />
                ))}
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-6">
                {Array.from({ length: totalPages }).map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      setPage(i + 1);
                      ideasTopRef.current?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className={`h-9 w-9 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      page === i + 1
                        ? "bg-primary text-primary-foreground shadow-card"
                        : "border border-border bg-card text-foreground hover:bg-muted"
                    }`}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* SECTION 3: GỢI Ý CHO NGƯỜI NHẬN */}
      <section id="gift-suggestions" className="mt-14 pb-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="size-5 text-primary" />
              <h2 className="font-display text-2xl font-semibold text-foreground">
                Gợi ý cho {selectedRecipientName}
              </h2>
            </div>
            <p className="mt-1 text-[15px] text-muted-foreground">
              Dựa trên sở thích và dịp sắp tới.
            </p>
          </div>

          {/* Bộ chọn người nhận nếu có nhiều người */}
          {relatives.length > 1 && (
            <div className="flex items-center gap-2">
              <label htmlFor="recipient-select" className="text-xs text-muted-foreground">
                Xem gợi ý cho:
              </label>
              <select
                id="recipient-select"
                value={selectedRecipientId}
                onChange={(e) => setSelectedRecipientId(e.target.value)}
                className="rounded-xl border border-input bg-card px-3 py-2 text-xs font-semibold text-foreground focus:outline-none"
              >
                {relatives.map((r) => (
                  <option key={r.relativeId} value={r.relativeId}>
                    {r.fullName} {r.nickname ? `(${r.nickname})` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Lưới 3 cột gợi ý */}
        <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {RECIPIENT_SUGGESTIONS.map((item) => {
            const isSaved = items.some((g) => g.giftNameSnapshot === item.name);
            return (
              <article
                key={item.name}
                className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-card"
              >
                {/* Khung ảnh */}
                <div className="relative aspect-[16/10] bg-gradient-warm overflow-hidden">
                  <img
                    src={item.image}
                    alt={item.name}
                    loading="lazy"
                    width={944}
                    height={704}
                    className="size-full object-cover"
                  />
                  <span className="absolute right-3 top-3 rounded-full bg-card/90 px-2.5 py-1 text-xs font-medium text-muted-foreground shadow-xs">
                    Được tài trợ
                  </span>
                </div>

                {/* Thân thẻ */}
                <div className="flex flex-1 flex-col p-4">
                  <h3 className="text-base font-semibold text-foreground">
                    {item.name}
                  </h3>

                  <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                    <span>{item.store}</span>
                    {item.fast && (
                      <span className="inline-flex items-center gap-1 text-success font-medium">
                        <Truck className="size-4" />
                        <span>Giao hoả tốc</span>
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-lg font-semibold text-foreground">
                      {formatVND(item.price)}
                    </span>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-primary transition-colors"
                    >
                      <span>Xem nơi bán</span>
                      <ExternalLink className="size-3.5" />
                    </a>
                  </div>

                  <button
                    type="button"
                    onClick={() => void saveDiscoveryItem(item)}
                    disabled={isSaved}
                    className="mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary text-[15px] font-semibold text-primary-foreground transition hover:opacity-90 disabled:bg-secondary disabled:text-secondary-foreground cursor-pointer disabled:cursor-default"
                  >
                    <Bookmark className="size-4" />
                    <span>{isSaved ? "Đã lưu vào ý tưởng" : "Lưu vào ý tưởng"}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Slide-over Drawer Thêm ý tưởng mới */}
      <GiftDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        relatives={relatives}
        events={events}
        initialRelativeId={drawerTargetRelativeId || selectedRecipientId}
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
              <Gift className="h-5 w-5 text-primary" />
              <h3 className="font-display text-lg font-semibold text-foreground">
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
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs text-foreground focus:outline-none"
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
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs text-foreground focus:outline-none"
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
                placeholder="Ví dụ: Người nhận rất vui và khen quà đẹp..."
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs text-foreground focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setGiftedItem(null)}
                className="rounded-xl px-4 py-2 text-xs font-medium text-foreground hover:bg-muted"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={updatingGiftId === giftedItem.giftId}
                className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                {updatingGiftId === giftedItem.giftId ? "Đang lưu..." : "Xác nhận đã tặng"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default function GiftsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-muted-foreground">
          Đang tải trang quà tặng…
        </div>
      }
    >
      <GiftsContent />
    </Suspense>
  );
}
