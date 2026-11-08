"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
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
  Truck,
  Check,
  X,
  Eye,
  Pencil,
  Trash2,
  Tag,
  Heart,
  Smile,
  HelpCircle,
  ChevronDown,
  Flame,
} from "lucide-react";
import { GiftEscalationBanner } from "../reminders/gift-escalation-banner.tsx";
import { GreetingStudioModal } from "../greetings/greeting-studio-modal.tsx";
import confetti from "canvas-confetti";
import type { UserGift, GiftStatus } from "../../features/gifts/types.ts";
import type { Relative } from "../../features/relationships/types.ts";
import type { EventDate } from "../../features/calendar/types.ts";
import { toVnDateString, nextOccurrence } from "../../features/calendar/occurrence.ts";
import { GiftDrawer, type AddGiftPayload } from "./gift-drawer.tsx";
import { GiftCard, parseGiftMeta } from "./gift-card.tsx";
import { KanbanBoard } from "./kanban-board.tsx";

const formatVND = (price: number) => price.toLocaleString("vi-VN") + " ₫";

export interface CatalogItem {
  catalogItemId: string;
  title: string;
  description?: string | null;
  imageUrl?: string | null;
  platform: string;
  provider?: string | null;
  affiliateUrl?: string | null;
  reason?: string;
  categorySnapshot?: string | null;
  campaignBadge?: string | null;
  campaignTitle?: string | null;
}

interface GiftsViewProps {
  initialTab?: "ideas" | "board";
}

export function GiftsView({ initialTab = "ideas" }: GiftsViewProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const eventId = searchParams.get("eventId") || "";
  const queryRelativeId = searchParams.get("relativeId") || "";
  const tabParam = searchParams.get("tab");

  // Determine active tab
  const [activeTab, setActiveTab] = useState<"ideas" | "board">(() => {
    if (initialTab === "board" || tabParam === "board" || tabParam === "status") {
      return "board";
    }
    return "ideas";
  });

  // Data states
  const [items, setItems] = useState<UserGift[]>([]);
  const [relatives, setRelatives] = useState<Relative[]>([]);
  const [events, setEvents] = useState<
    Array<{
      eventId: string;
      title: string;
      date: EventDate;
      eventType?: string;
      participants?: Array<{ relativeId: string }>;
      specialPersons?: Array<{ relativeId: string }>;
    }>
  >([]);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [loading, setLoading] = useState(true);

  // Tab 1 View & Filter states
  const [viewMode, setViewMode] = useState<"grid" | "kanban">("grid");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "IDEA" | "READY" | "GIVEN">("ALL");
  const [search, setSearch] = useState("");
  const [selectedRecipientId, setSelectedRecipientId] = useState(queryRelativeId);
  const [page, setPage] = useState(1);
  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>([]);
  const [recipientRecommendations, setRecipientRecommendations] = useState<CatalogItem[]>([]);
  const [recsLoading, setRecsLoading] = useState(false);

  // Drawer & Modals
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingGift, setEditingGift] = useState<UserGift | null>(null);

  // Modal chọn quà phù hợp (NHA-45)
  const [isChooseGiftModalOpen, setIsChooseGiftModalOpen] = useState(false);
  const [modalRecipientId, setModalRecipientId] = useState("");
  const [modalEventId, setModalEventId] = useState("");
  const [modalRecs, setModalRecs] = useState<CatalogItem[]>([]);
  const [modalRecsLoading, setModalRecsLoading] = useState(false);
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

  // Product Detail Modal
  const [viewingGift, setViewingGift] = useState<UserGift | null>(null);

  // Confirmation modal for GIVEN status
  const [giftedItem, setGiftedItem] = useState<UserGift | null>(null);

  // EXP-01 Phân hệ 1: Trợ lý Lời chúc Cá nhân hóa
  const [greetingModalOpen, setGreetingModalOpen] = useState(false);
  const [greetingModalData, setGreetingModalData] = useState<{
    eventId?: string;
    relativeId?: string;
    relativeName?: string;
    occasion?: string;
  }>({});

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
      const [giftRes, relRes, evRes, catRes] = await Promise.all([
        fetch(
          `/api/gifts?${new URLSearchParams({
            ...(includeArchived ? { includeArchived: "true" } : {}),
          })}`
        ),
        fetch("/api/relatives"),
        fetch("/api/events"),
        fetch("/api/catalog-gifts?limit=20"),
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
          setSelectedRecipientId(rels[0].relativeId);
        }
      }
      if (evRes.ok) {
        const data = await evRes.json();
        setEvents(data.events || []);
      }
      if (catRes.ok) {
        const catData = await catRes.json();
        setCatalogItems(catData.items || []);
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

  useEffect(() => {
    let active = true;
    async function fetchRecs() {
      if (!selectedRecipientId) {
        setRecipientRecommendations(catalogItems);
        return;
      }
      setRecsLoading(true);
      try {
        const res = await fetch(`/api/gift-recommendations?relativeId=${encodeURIComponent(selectedRecipientId)}`);
        if (!active) return;
        if (res.ok) {
          const data = await res.json();
          const recs: CatalogItem[] = data.items || [];
          const matchedIds = new Set(recs.map((r) => r.catalogItemId));
          const fillers = catalogItems.filter((c) => !matchedIds.has(c.catalogItemId));
          setRecipientRecommendations([...recs, ...fillers]);
        } else {
          setRecipientRecommendations(catalogItems);
        }
      } catch {
        if (active) setRecipientRecommendations(catalogItems);
      } finally {
        if (active) setRecsLoading(false);
      }
    }
    void fetchRecs();
    return () => {
      active = false;
    };
  }, [selectedRecipientId, catalogItems]);

  useEffect(() => {
    if (!isChooseGiftModalOpen || !modalRecipientId) {
      setModalRecs(catalogItems);
      return;
    }
    let active = true;
    async function loadModalRecs() {
      setModalRecsLoading(true);
      try {
        const res = await fetch(`/api/gift-recommendations?relativeId=${encodeURIComponent(modalRecipientId)}`);
        if (!active) return;
        if (res.ok) {
          const data = await res.json();
          const recs: CatalogItem[] = data.items || [];
          const matchedIds = new Set(recs.map((r) => r.catalogItemId));
          const fillers = catalogItems.filter((c) => !matchedIds.has(c.catalogItemId));
          setModalRecs([...recs, ...fillers]);
        } else {
          setModalRecs(catalogItems);
        }
      } catch {
        if (active) setModalRecs(catalogItems);
      } finally {
        if (active) setModalRecsLoading(false);
      }
    }
    void loadModalRecs();
    return () => {
      active = false;
    };
  }, [isChooseGiftModalOpen, modalRecipientId, catalogItems]);

  const modalFilteredEvents = useMemo(() => {
    if (!modalRecipientId) return events;
    const relLower = modalRecipientId.toLowerCase();
    return events.filter((ev) => {
      const allParticipants = [...(ev.participants || []), ...(ev.specialPersons || [])];
      if (allParticipants.length === 0) return true;
      return allParticipants.some((p) => p.relativeId.toLowerCase() === relLower);
    });
  }, [events, modalRecipientId]);

  const modalRecipientName = useMemo(() => {
    return relatives.find((r) => r.relativeId === modalRecipientId)?.fullName || "Người thương";
  }, [relatives, modalRecipientId]);

  function triggerConfetti() {
    confetti({
      particleCount: 70,
      spread: 60,
      origin: { y: 0.75 },
      colors: ["#ea580c", "#c2410c", "#f3efea", "#8f8276", "#fef9ee"],
    });
  }

  function handleTabSwitch(targetTab: "ideas" | "board") {
    setActiveTab(targetTab);
    if (targetTab === "ideas") {
      router.replace("/gifts", { scroll: false });
    } else {
      router.replace("/gifts/board", { scroll: false });
    }
  }

  // Cập nhật ý tưởng quà đã lưu qua Drawer
  async function handleUpdateGift(payload: AddGiftPayload): Promise<boolean> {
    if (!editingGift?.itemId) return false;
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

      const patchItemResponse = await fetch(`/api/gift-items/${editingGift.itemId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          giftName: payload.giftName,
          directProductUrl: payload.productUrl || null,
          imageUrl: payload.imageUrl || null,
          notes: formattedNotes,
          targetOccasion: payload.targetOccasion || selectedEvent?.title || null,
          relativeId: payload.relativeId || null,
          eventIds: payload.selectedEventId ? [payload.selectedEventId] : [],
        }),
      });

      if (!patchItemResponse.ok) {
        const data = await patchItemResponse.json().catch(() => ({}));
        setError(data.message || "Chưa cập nhật được quà.");
        return false;
      }

      // Synchronize event linkage via PATCH /api/gifts/${editingGift.giftId} if event changed
      const currentEventId = editingGift.eventId || "";
      const nextEventId = payload.selectedEventId || "";
      if (currentEventId !== nextEventId && editingGift.giftId) {
        await fetch(`/api/gifts/${editingGift.giftId}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            eventId: nextEventId || null,
          }),
        });
      }

      setNotice("Đã cập nhật ý tưởng quà thành công!");
      setTimeout(() => setNotice(""), 3500);
      setEditingGift(null);
      await loadData();
      return true;
    } catch {
      setError("Lỗi kết nối khi cập nhật quà.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleGiftSubmit(payload: AddGiftPayload): Promise<boolean> {
    if (editingGift) {
      return handleUpdateGift(payload);
    }
    return handleAddGift(payload);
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
          targetOccasion: payload.targetOccasion || selectedEvent?.title || null,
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
      setNotice(
        `Đã chuyển sang ${nextStatus === "READY" ? "Đang chuẩn bị" : "Ý tưởng"}.`
      );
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
    if (
      !gift.itemId ||
      !window.confirm(
        gift.status === "GIVEN"
          ? "Ẩn quà khỏi danh sách và lưu lịch sử?"
          : "Xóa ý tưởng quà này?"
      )
    )
      return;
    setError("");
    try {
      const response = await fetch(`/api/gift-items/${gift.itemId}`, {
        method: "DELETE",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Chưa thể xóa quà.");
      setNotice(data.status === "ARCHIVED" ? "Đã lưu trữ quà." : "Đã xóa ý tưởng quà.");
      setTimeout(() => setNotice(""), 3000);
      await loadData();
    } catch (cause: any) {
      setError(cause?.message || "Không thể xóa quà.");
    }
  }

  function editItem(gift: UserGift) {
    setEditingGift(gift);
    setIsDrawerOpen(true);
  }

  async function handleSnooze(gift: UserGift) {
    setNotice("Đã hoãn nhắc nhở thêm 48 giờ.");
    setTimeout(() => setNotice(""), 3000);
  }

  async function saveDiscoveryItem(item: CatalogItem, options?: { relativeId?: string; eventId?: string }) {
    const targetRelativeId = options?.relativeId || selectedRecipientId || relatives[0]?.relativeId;
    if (!targetRelativeId) {
      setError("Vui lòng thêm người thân trước khi lưu ý tưởng quà.");
      return;
    }
    const targetEventId = options?.eventId !== undefined ? options.eventId : (eventId || undefined);
    const matchedEvent = targetEventId ? events.find((ev) => ev.eventId.toLowerCase() === targetEventId.toLowerCase()) : undefined;
    const targetOccasion = matchedEvent?.title || null;

    // Kiểm tra món quà đã có trong danh sách ý tưởng chưa
    const existingGift = items.find(
      (g) =>
        (item.catalogItemId && g.catalogItemId === item.catalogItemId) ||
        g.giftNameSnapshot.trim().toLowerCase() === item.title.trim().toLowerCase()
    );

    if (existingGift) {
      // Nếu đã có nhưng chưa gắn eventId mục tiêu, đồng bộ liên kết event
      if (targetEventId && existingGift.eventId !== targetEventId) {
        try {
          if (existingGift.giftId) {
            await fetch(`/api/gifts/${existingGift.giftId}`, {
              method: "PATCH",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ eventId: targetEventId }),
            });
          }
          if (existingGift.itemId) {
            await fetch(`/api/gift-items/${existingGift.itemId}`, {
              method: "PATCH",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({
                targetOccasion,
                eventIds: [targetEventId],
              }),
            });
          }
          setNotice(`Đã gắn “${item.title}” vào dịp ${matchedEvent?.title || "này"}.`);
          setTimeout(() => setNotice(""), 3500);
          await loadData();
          return;
        } catch (err: any) {
          setError(err?.message || "Không thể cập nhật liên kết quà.");
          setTimeout(() => setError(""), 3500);
          return;
        }
      } else {
        setNotice(`Món quà “${item.title}” đã có trong danh sách ý tưởng.`);
        setTimeout(() => setNotice(""), 3000);
        return;
      }
    }

    const giftName = item.title;
    const directProductUrl = item.catalogItemId ? `/go/${item.catalogItemId}` : (item.affiliateUrl || null);
    const imageUrl = item.imageUrl || null;
    const source = item.provider?.trim() || item.platform?.trim() || "Tiệm quà";
    const notes = JSON.stringify({ source });

    try {
      const response = await fetch("/api/gift-items", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          relativeIds: [targetRelativeId],
          eventIds: targetEventId ? [targetEventId] : [],
          catalogItemId: item.catalogItemId || null,
          giftName,
          directProductUrl,
          imageUrl,
          targetOccasion,
          notes,
        }),
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.message || "Không thể lưu ý tưởng quà.");
      }
      setNotice(`Đã thêm “${giftName}” vào danh sách ý tưởng${targetOccasion ? ` cho dịp ${targetOccasion}` : ""}.`);
      setTimeout(() => setNotice(""), 3500);
      await loadData();
    } catch (err: any) {
      setError(err?.message || "Lỗi khi lưu ý tưởng.");
      setTimeout(() => setError(""), 3500);
    }
  }

  const getRecipientName = (id: string) => {
    return relatives.find((r) => r.relativeId === id)?.fullName || "Người thân";
  };

  // Tính toán sự kiện sắp tới CHỈ từ dữ liệu thật của tài khoản (không dùng dữ liệu giả mặc định)
  const upcomingEventData = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const validRelativeIds = new Set(relatives.map((r) => r.relativeId));

    let nearest: {
      daysUntil: number;
      occasionLabel: string;
      dateStr: string;
      eventTitle: string;
      hasChosenGift: boolean;
      eventId: string;
      relativeId: string;
    } | null = null;
    let minDiff = Infinity;

    // a) Duyệt events đang active của tài khoản
    for (const ev of events) {
      const linkedPersons = [...(ev.specialPersons || []), ...(ev.participants || [])];
      let matchedRelativeId = "";
      if (linkedPersons.length > 0) {
        const existingRel = linkedPersons.find((p) => validRelativeIds.has(p.relativeId));
        if (!existingRel) {
          // Bỏ qua sự kiện mồ côi của người thân đã xóa
          continue;
        }
        matchedRelativeId = existingRel.relativeId;
      }

      const next = nextOccurrence(ev.date, new Date(today.getTime() - 86400000));
      if (next) {
        const occDate = new Date(`${next.date}T00:00:00`);
        const diffDays = Math.ceil(
          (occDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
        );
        if (diffDays >= 0 && diffDays < minDiff) {
          minDiff = diffDays;
          const hasGift = items.some(
            (g) =>
              g.eventId === ev.eventId ||
              (matchedRelativeId && g.relativeId === matchedRelativeId && g.status !== "GIVEN") ||
              (g.targetOccasion &&
                g.targetOccasion.toLowerCase() === ev.title.toLowerCase())
          );
          const dateParts = next.date.split("-");
          nearest = {
            daysUntil: diffDays === 0 ? 0 : diffDays,
            occasionLabel: ev.eventType || "Dịp lễ",
            dateStr: `${dateParts[2]}/${dateParts[1]}`,
            eventTitle: ev.title,
            hasChosenGift: hasGift,
            eventId: ev.eventId,
            relativeId: matchedRelativeId,
          };
        }
      }
    }

    // b) Duyệt thêm danh sách relatives thật có lưu ngày sinh
    for (const rel of relatives) {
      let bdayEventDate: EventDate | null = null;
      if (rel.birthdayCalendar === "SOLAR" && rel.solarMonth && rel.solarDay) {
        bdayEventDate = {
          recurrenceType: "SOLAR_ANNUAL",
          solarMonth: rel.solarMonth,
          solarDay: rel.solarDay,
        };
      } else if (rel.birthdayCalendar === "LUNAR" && rel.lunarMonth && rel.lunarDay) {
        bdayEventDate = {
          recurrenceType: "LUNAR_ANNUAL",
          lunarMonth: rel.lunarMonth,
          lunarDay: rel.lunarDay,
          lunarIsLeapMonth: Boolean(rel.lunarIsLeapMonth),
        };
      } else if (rel.solarMonth && rel.solarDay) {
        bdayEventDate = {
          recurrenceType: "SOLAR_ANNUAL",
          solarMonth: rel.solarMonth,
          solarDay: rel.solarDay,
        };
      } else if (rel.lunarMonth && rel.lunarDay) {
        bdayEventDate = {
          recurrenceType: "LUNAR_ANNUAL",
          lunarMonth: rel.lunarMonth,
          lunarDay: rel.lunarDay,
          lunarIsLeapMonth: Boolean(rel.lunarIsLeapMonth),
        };
      }

      if (!bdayEventDate) continue;
      const next = nextOccurrence(bdayEventDate, new Date(today.getTime() - 86400000));
      if (next) {
        const occDate = new Date(`${next.date}T00:00:00`);
        const diffDays = Math.ceil(
          (occDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
        );
        if (diffDays >= 0 && diffDays < minDiff) {
          minDiff = diffDays;
          const bdayTitle = `Sinh nhật ${rel.fullName}`;
          const hasGift = items.some(
            (g) =>
              g.relativeId === rel.relativeId ||
              (g.targetOccasion &&
                g.targetOccasion.toLowerCase() === bdayTitle.toLowerCase())
          );
          const dateParts = next.date.split("-");
          nearest = {
            daysUntil: diffDays === 0 ? 0 : diffDays,
            occasionLabel: "Sinh nhật",
            dateStr: `${dateParts[2]}/${dateParts[1]}`,
            eventTitle: bdayTitle,
            hasChosenGift: hasGift,
            eventId: "",
            relativeId: rel.relativeId,
          };
        }
      }
    }

    return nearest;
  }, [events, relatives, items]);

  const bannerRecipientId = useMemo(() => {
    if (upcomingEventData?.relativeId) {
      return upcomingEventData.relativeId;
    }
    return relatives[0]?.relativeId || "";
  }, [upcomingEventData, relatives]);

  const bannerRecipientName = useMemo(() => {
    if (!bannerRecipientId) return "";
    return relatives.find((r) => r.relativeId === bannerRecipientId)?.fullName || "";
  }, [bannerRecipientId, relatives]);

  const [bannerRecs, setBannerRecs] = useState<CatalogItem[]>([]);
  useEffect(() => {
    let active = true;
    async function fetchBannerRecs() {
      if (!bannerRecipientId) {
        setBannerRecs(catalogItems);
        return;
      }
      if (bannerRecipientId === selectedRecipientId && recipientRecommendations.length > 0) {
        setBannerRecs(recipientRecommendations);
        return;
      }
      try {
        const res = await fetch(`/api/gift-recommendations?relativeId=${encodeURIComponent(bannerRecipientId)}`);
        if (!active) return;
        if (res.ok) {
          const data = await res.json();
          const recs: CatalogItem[] = data.items || [];
          const matchedIds = new Set(recs.map((r) => r.catalogItemId));
          const fillers = catalogItems.filter((c) => !matchedIds.has(c.catalogItemId));
          setBannerRecs([...recs, ...fillers]);
        } else {
          setBannerRecs(catalogItems);
        }
      } catch {
        if (active) setBannerRecs(catalogItems);
      }
    }
    void fetchBannerRecs();
    return () => {
      active = false;
    };
  }, [bannerRecipientId, selectedRecipientId, recipientRecommendations, catalogItems]);

  const bannerTop3Gifts = useMemo(() => {
    if (bannerRecs.length > 0) {
      return bannerRecs.slice(0, 3);
    }
    if (recipientRecommendations.length > 0) {
      return recipientRecommendations.slice(0, 3);
    }
    return catalogItems.slice(0, 3);
  }, [bannerRecs, recipientRecommendations, catalogItems]);

  // EXP-01 Phân hệ 4 & 6: Ghi nhận Impressions tự động cho Top 3 món quà phù hợp
  const reportedImpressionRef = useRef<string>("");
  useEffect(() => {
    if (!bannerTop3Gifts || bannerTop3Gifts.length === 0) return;
    const ids = bannerTop3Gifts
      .map((g) => g.catalogItemId)
      .filter(Boolean);
    const key = [...ids].sort().join(",");
    if (!key || reportedImpressionRef.current === key) return;
    reportedImpressionRef.current = key;

    void fetch("/api/catalog/impressions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ catalogItemIds: ids }),
    }).catch(() => {});
  }, [bannerTop3Gifts]);

  function handleOpenChooseGiftModal() {
    let defaultRelId = bannerRecipientId || selectedRecipientId;
    if (!defaultRelId && relatives.length > 0) {
      defaultRelId = relatives[0].relativeId;
    }
    setModalRecipientId(defaultRelId);
    setModalEventId(upcomingEventData?.eventId || "");
    setIsChooseGiftModalOpen(true);
  }

  // Lọc danh sách quà cho Tab 1
  const filteredGifts = useMemo(() => {
    return items.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchName = item.giftNameSnapshot.toLowerCase().includes(q);
        const matchRecipient = (
          item.relativeName || getRecipientName(item.relativeId)
        )
          .toLowerCase()
          .includes(q);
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

  // Phân trang Tab 1
  const pageSize = 12;
  const totalPages = Math.ceil(filteredGifts.length / pageSize) || 1;
  const paginatedGifts = filteredGifts.slice((page - 1) * pageSize, page * pageSize);

  const selectedRecipientName = useMemo(() => {
    return (
      relatives.find((r) => r.relativeId === selectedRecipientId)?.fullName || ""
    );
  }, [relatives, selectedRecipientId]);

  return (
    <div className="mx-auto max-w-[1200px] px-3 sm:px-6 py-8">
      {/* Toast thông báo */}
      {notice && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-2 rounded-2xl border border-[#d2b89d] bg-[#fbf6f0] px-5 py-3 text-sm font-semibold text-espresso shadow-lg animate-in fade-in slide-in-from-top-4">
          <Check className="size-4 text-primary" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3 text-sm font-semibold text-rose-800 shadow-lg animate-in fade-in slide-in-from-top-4">
          <X className="size-4 text-rose-600" />
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            className="ml-2 text-rose-500 hover:text-rose-800"
          >
            ×
          </button>
        </div>
      )}

      {/* 1. THANH TIÊU ĐỀ & NÚT THÊM Ý TƯỞNG */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-primary/85">
          Những điều nhỏ, tình thương lớn
        </p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <h1 className="font-display text-4xl font-semibold text-foreground">
            Quà tặng
          </h1>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setGreetingModalData({
                  relativeId: selectedRecipientId || undefined,
                  relativeName: selectedRecipientName || undefined,
                });
                setGreetingModalOpen(true);
              }}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-terracotta/40 bg-soft-orange/30 hover:bg-soft-orange/60 px-4 text-sm font-semibold text-terracotta transition shadow-2xs cursor-pointer"
            >
              <Sparkles className="size-4 text-terracotta" />
              <span>Viết lời chúc AI</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPrefilledDrawerItem(null);
                setDrawerTargetRelativeId(selectedRecipientId || "");
                setIsDrawerOpen(true);
              }}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-[15px] font-semibold text-primary-foreground shadow-card transition hover:opacity-90 cursor-pointer"
            >
              <Plus className="size-5" />
              <span>Thêm ý tưởng</span>
            </button>
          </div>
        </div>

        {/* THANH CHUYỂN TAB CHÍNH */}
        <div className="mt-4 flex gap-6 border-b border-border">
          <button
            type="button"
            onClick={() => handleTabSwitch("ideas")}
            className={`pb-3 -mb-px flex items-center gap-2 text-sm transition-colors cursor-pointer ${
              activeTab === "ideas"
                ? "border-b-2 border-primary text-primary font-semibold"
                : "text-muted-foreground hover:text-foreground font-medium"
            }`}
          >
            <span>💡</span>
            <span>Danh sách ý tưởng</span>
          </button>
          <button
            type="button"
            onClick={() => handleTabSwitch("board")}
            className={`pb-3 -mb-px flex items-center gap-2 text-sm transition-colors cursor-pointer ${
              activeTab === "board"
                ? "border-b-2 border-primary text-primary font-semibold"
                : "text-muted-foreground hover:text-foreground font-medium"
            }`}
          >
            <span>🗂️</span>
            <span>Trạng thái quà</span>
          </button>
        </div>
      </div>

      {/* ---------------- TAB 1: DANH SÁCH Ý TƯỞNG ---------------- */}
      {activeTab === "ideas" && (
        <div className="animate-in fade-in duration-200">
          {/* SECTION 1: BANNER DỊP SẮP TỚI + 3 GỢI Ý NHANH */}
          <section data-tour="gift-system-recommendations" className="mt-8 grid gap-6 rounded-3xl bg-gradient-warm p-6 shadow-card md:grid-cols-[auto_1fr] md:p-8">
            {upcomingEventData ? (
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
                    onClick={handleOpenChooseGiftModal}
                    className="mt-3 inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 transition cursor-pointer"
                  >
                    <Gift className="size-4" />
                    <span>Chọn quà ngay</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-5 max-w-md">
                <div className="grid size-24 shrink-0 place-items-center rounded-2xl bg-card text-primary shadow-card">
                  <CalendarDays className="size-10 stroke-[1.6]" />
                </div>
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-primary">
                    Nhắc lịch chuẩn bị quà
                  </div>
                  <h2 className="mt-1 font-display text-xl sm:text-2xl font-semibold text-foreground">
                    Chưa có dịp kỷ niệm sắp tới
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-muted-foreground leading-relaxed">
                    Thêm ngày sinh người thân hoặc sự kiện mới để Memoha nhắc chuẩn bị quà đúng lúc.
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Link
                      href="/events"
                      className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-xs sm:text-sm font-semibold text-primary-foreground hover:opacity-90 transition"
                    >
                      <CalendarDays className="size-4" />
                      <span>Thêm sự kiện / dịp lễ</span>
                    </Link>
                    {relatives.length > 0 && (
                      <button
                        type="button"
                        onClick={handleOpenChooseGiftModal}
                        className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 text-xs sm:text-sm font-semibold text-foreground hover:bg-muted transition cursor-pointer"
                      >
                        <Gift className="size-4 text-primary" />
                        <span>Chọn quà ngay</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Top 3 món quà phù hợp */}
            <div className="flex flex-col justify-center">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
                  <Sparkles className="size-3.5" />
                  <span>
                    {upcomingEventData?.relativeId && bannerRecipientName
                      ? `Top 3 món quà phù hợp cho ${bannerRecipientName}`
                      : bannerRecipientName
                        ? `Top 3 gợi ý cho ${bannerRecipientName}`
                        : "Top 3 quà tặng tinh tuyển"}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200/80 px-2.5 py-0.5 text-[11px] font-medium text-amber-900">
                  <span>Liên kết tiếp thị liên kết · Không tăng giá mua</span>
                  <Link href="/terms#affiliate" target="_blank" rel="noopener noreferrer" className="underline font-semibold hover:text-primary">
                    Chi tiết ↗
                  </Link>
                </span>
              </div>
              {bannerTop3Gifts.length === 0 ? (
                <div className="flex items-center justify-center rounded-2xl border border-dashed border-stone-200 bg-white/50 p-6 text-center text-xs text-muted-foreground">
                  Chưa có sản phẩm gợi ý nào trong danh mục.
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-3">
                  {bannerTop3Gifts.map((item) => {
                    const isSaved = items.some((g) => (item.catalogItemId && g.catalogItemId === item.catalogItemId) || g.giftNameSnapshot === item.title);
                    return (
                      <div
                        key={item.catalogItemId}
                        className="flex flex-col justify-between rounded-2xl bg-card p-3 shadow-card hover:shadow-lift transition group"
                      >
                        <a
                          href={`/go/${item.catalogItemId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex gap-3 cursor-pointer"
                          title="Xem nơi bán sản phẩm"
                        >
                          {item.imageUrl ? (
                            <img
                              src={item.imageUrl}
                              alt={item.title}
                              loading="lazy"
                              className="size-16 shrink-0 rounded-xl object-cover"
                            />
                          ) : (
                            <div className="size-16 shrink-0 rounded-xl bg-orange-50 text-terracotta flex items-center justify-center">
                              <Gift className="size-6 stroke-[1.5]" />
                            </div>
                          )}
                          <div className="min-w-0 flex flex-col justify-center">
                            {(item.campaignBadge || item.campaignTitle) && (
                              <div className="mb-1">
                                <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 text-[10px] font-bold">
                                  <Flame size={10} className="text-rose-600" />
                                  {item.campaignBadge || item.campaignTitle}
                                </span>
                              </div>
                            )}
                            <div className="text-[14px] font-semibold leading-snug line-clamp-2 text-foreground group-hover:text-primary transition-colors">
                              {item.title}
                            </div>
                            <div className="mt-0.5 text-xs text-muted-foreground truncate">
                              {item.provider?.trim() || item.platform?.trim() || ""}
                            </div>
                          </div>
                        </a>
                        <div className="mt-2.5 pt-2 border-t border-border/40 flex items-center justify-between">
                          <a
                            href={`/go/${item.catalogItemId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Chuyển đến sàn TMĐT đối tác — không tăng giá mua của bạn"
                            className="text-[11px] font-medium text-muted-foreground hover:text-primary inline-flex items-center gap-1"
                          >
                            <span>Xem nơi bán · Liên kết tiếp thị</span>
                            <ExternalLink className="size-3" />
                          </a>
                          <button
                            type="button"
                            disabled={isSaved}
                            onClick={(e) => {
                              e.stopPropagation();
                              void saveDiscoveryItem(item, {
                                relativeId: bannerRecipientId,
                                eventId: upcomingEventData?.eventId || undefined,
                              });
                            }}
                            className={`text-xs font-semibold inline-flex items-center gap-1 px-2.5 py-1 rounded-lg transition cursor-pointer ${
                              isSaved
                                ? "bg-muted text-muted-foreground cursor-not-allowed"
                                : "text-primary hover:bg-primary/10"
                            }`}
                          >
                            {isSaved ? (
                              <>
                                <Check className="size-3" />
                                <span>Đã lưu</span>
                              </>
                            ) : (
                              <>
                                <Plus className="size-3" />
                                <span>Lưu ý tưởng</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* SECTION 2: DANH SÁCH Ý TƯỞNG */}
          <section data-tour="gift-add-and-list" className="mt-12" ref={ideasTopRef}>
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

            {/* Hiển thị Grid hoặc Kanban */}
            {viewMode === "kanban" ? (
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
                  onRemove={removeItem}
                  onEdit={editItem}
                  onViewDetails={(gift) => setViewingGift(gift)}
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
                        onViewDetail={(g) => setViewingGift(g)}
                        updating={updatingGiftId === gift.giftId}
                      />
                    ))}
                  </div>
                )}

                {/* Phân trang */}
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
            <div className="mb-4 rounded-2xl border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-xs text-stone-700 leading-relaxed">
              ℹ️ <strong className="text-stone-900">Minh bạch tiếp thị liên kết:</strong> Liên kết tiếp thị liên kết — Memoha có thể nhận hoa hồng từ đối tác khi bạn mua qua liên kết này mà không làm tăng giá mua của bạn.{" "}
              <Link href="/terms#affiliate" target="_blank" rel="noopener noreferrer" className="font-semibold text-stone-900 underline underline-offset-2 hover:text-primary">
                Tìm hiểu thêm tại Điều khoản dịch vụ ↗
              </Link>{" "}
              ·{" "}
              <Link href="/privacy" target="_blank" rel="noopener noreferrer" className="font-semibold text-stone-900 underline underline-offset-2 hover:text-primary">
                Chính sách bảo vệ dữ liệu ↗
              </Link>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="size-5 text-primary" />
                  <h2 className="font-display text-2xl font-semibold text-foreground">
                    Gợi ý cho {selectedRecipientName || "người thương"}
                  </h2>
                </div>
                <p className="mt-1 text-[15px] text-muted-foreground">
                  Dựa trên sở thích và dịp sắp tới.
                </p>
              </div>

              {relatives.length > 1 && (
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="recipient-select"
                    className="text-xs text-muted-foreground"
                  >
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

{recipientRecommendations.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-stone-200 bg-card p-8 text-center text-sm text-muted-foreground">
                {recsLoading ? "Đang tải gợi ý từ danh mục…" : "Chưa có sản phẩm gợi ý nào trong danh mục."}
              </div>
            ) : (
              <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {recipientRecommendations.map((item) => {
                  const isSaved = items.some((g) => (item.catalogItemId && g.catalogItemId === item.catalogItemId) || g.giftNameSnapshot === item.title);
                  return (
                    <article
                      key={item.catalogItemId}
                      className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-card"
                    >
                      <a
                        href={`/go/${item.catalogItemId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="relative aspect-[16/10] bg-gradient-warm overflow-hidden flex items-center justify-center group/thumb"
                        title="Xem nơi bán sản phẩm"
                      >
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            loading="lazy"
                            className="size-full object-cover group-hover/thumb:scale-105 transition duration-300"
                          />
                        ) : (
                          <div className="size-full flex flex-col items-center justify-center bg-orange-50/50 text-terracotta">
                            <Gift className="size-12 stroke-[1.5]" />
                          </div>
                        )}
                        <span className="absolute right-3 top-3 rounded-full bg-card/90 px-2.5 py-1 text-xs font-medium text-muted-foreground shadow-xs">
                          {item.platform}
                        </span>
                      </a>

                      <div className="flex flex-1 flex-col p-4">
                        <h3 className="text-base font-semibold text-foreground line-clamp-2">
                          <a
                            href={`/go/${item.catalogItemId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:text-primary transition-colors"
                          >
                            {item.title}
                          </a>
                        </h3>

                        <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                          {(item.provider?.trim() || item.platform?.trim()) && (
                            <span>{item.provider?.trim() || item.platform?.trim()}</span>
                          )}
                          {item.reason && (
                            <span className="text-primary font-medium">· {item.reason}</span>
                          )}
                        </div>

                        {item.description && (
                          <p className="mt-2 text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                            {item.description}
                          </p>
                        )}

                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/40 pt-2">
                          <span
                            className="text-[11px] text-muted-foreground"
                            title="Chuyển đến sàn TMĐT đối tác — không tăng giá mua của bạn"
                          >
                            Liên kết tiếp thị (Affiliate)
                          </span>
                          <a
                            href={`/go/${item.catalogItemId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Chuyển đến sàn TMĐT đối tác — không tăng giá mua của bạn"
                            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                          >
                            <span>Xem nơi bán</span>
                            <ExternalLink className="size-3.5" />
                          </a>
                        </div>

                        <button
                          type="button"
                          onClick={() => void saveDiscoveryItem(item)}
                          disabled={isSaved}
                          className={`mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
                            isSaved
                              ? "border border-border bg-muted text-muted-foreground cursor-not-allowed"
                              : "bg-primary text-primary-foreground hover:opacity-90 shadow-card"
                          }`}
                        >
                          {isSaved ? (
                            <>
                              <Check className="size-4" />
                              <span>Đã lưu vào ý tưởng</span>
                            </>
                          ) : (
                            <>
                              <Plus className="size-4" />
                              <span>Lưu vào ý tưởng</span>
                            </>
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ---------------- TAB 2: TRẠNG THÁI QUÀ (KANBAN BOARD VIEW) ---------------- */}
      {activeTab === "board" && (
        <div data-tour="gift-status-board" className="animate-in fade-in duration-200">
          {/* 1. ALERT BOX: CẢNH BÁO THÔNG MINH */}
          <div className="mt-6 bg-[#fbf6f0] rounded-2xl p-4 border border-[#f5d9c2] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="size-11 rounded-xl bg-orange-100 flex items-center justify-center text-primary shrink-0">
                <CalendarDays className="size-5" />
              </div>
              {upcomingEventData ? (
                <div>
                  <h3 className="font-bold text-sm text-stone-800">
                    {upcomingEventData.eventTitle} · {upcomingEventData.dateStr}
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Còn {upcomingEventData.daysUntil} ngày nữa đến ngày đặc biệt của{" "}
                    {bannerRecipientName || selectedRecipientName || "người thân"}.
                  </p>
                </div>
              ) : (
                <div>
                  <h3 className="font-bold text-sm text-stone-800">
                    Chưa có dịp kỷ niệm sắp tới
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Thêm ngày sinh người thân hoặc sự kiện mới để theo dõi tiến độ chuẩn bị quà.
                  </p>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setPrefilledDrawerItem(null);
                setDrawerTargetRelativeId(selectedRecipientId || bannerRecipientId || "");
                setIsDrawerOpen(true);
              }}
              className="rounded-full border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-800 hover:border-primary hover:text-primary transition-colors cursor-pointer"
            >
              Chọn quà cho {selectedRecipientName || bannerRecipientName || "người thân"} &rarr;
            </button>
          </div>

          {/* 2. KHỐI TIÊU ĐỀ & ĐO LƯỜNG TIẾN ĐỘ */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display font-bold text-2xl text-stone-800">
                Trạng thái quà
              </h2>
              <p className="text-xs text-stone-400 mt-1">
                Từ một ý tưởng nhỏ đến niềm vui được trao.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-700">
              <span>🎁</span>
              <span>
                {countGiven} / {countAll} món quà đã tặng
              </span>
            </div>
          </div>

          {/* 3. LƯỚI THẺ QUÀ TẶNG 3 CỘT (KANBAN BOARD) */}
          <div data-tour="gift-kanban-dragdrop">
          <KanbanBoard
            items={items}
            getRecipientName={getRecipientName}
            onStatusChange={changeStatus}
            onConfirmGifted={(gift) => {
              setGiftedItem(gift);
              setGivenAt(toVnDateString(new Date()));
            }}
            onSnooze={handleSnooze}
            onRemove={removeItem}
            onEdit={editItem}
            onViewDetails={(gift) => setViewingGift(gift)}
            updatingId={updatingGiftId}
          />
          </div>

          {/* 4. KHỐI GỢI Ý AFFILIATE CHO NGƯỜI NHẬN */}
          <section className="mt-14 pb-10">
            <div className="mb-4 rounded-2xl border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-xs text-stone-700 leading-relaxed">
              ℹ️ <strong className="text-stone-900">Minh bạch tiếp thị liên kết:</strong> Liên kết tiếp thị liên kết — Memoha có thể nhận hoa hồng từ đối tác khi bạn mua qua liên kết này mà không làm tăng giá mua của bạn.{" "}
              <Link href="/terms#affiliate" target="_blank" rel="noopener noreferrer" className="font-semibold text-stone-900 underline underline-offset-2 hover:text-primary">
                Tìm hiểu thêm ↗
              </Link>
            </div>
            <div className="flex items-center gap-2">
              <Sparkles className="size-5 text-primary" />
              <h2 className="font-display text-2xl font-semibold text-foreground">
                Gợi ý cho {selectedRecipientName || "người thương"}
              </h2>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Dựa trên sở thích và dịp sắp tới.
            </p>

{recipientRecommendations.length === 0 ? (
              <div className="mt-5 rounded-2xl border border-dashed border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
                {recsLoading ? "Đang tải gợi ý từ danh mục…" : "Chưa có sản phẩm gợi ý nào trong danh mục."}
              </div>
            ) : (
              <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-5">
                {recipientRecommendations.map((item) => {
                  const isSaved = items.some((g) => (item.catalogItemId && g.catalogItemId === item.catalogItemId) || g.giftNameSnapshot === item.title);
                  return (
                    <article
                      key={item.catalogItemId}
                      className="flex flex-col overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-xs hover:shadow-card transition-all"
                    >
                      <a
                        href={`/go/${item.catalogItemId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="relative aspect-video w-full bg-stone-100 overflow-hidden flex items-center justify-center group/thumb"
                        title="Xem nơi bán sản phẩm"
                      >
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            loading="lazy"
                            className="size-full object-cover group-hover/thumb:scale-105 transition duration-300"
                          />
                        ) : (
                          <div className="size-full flex flex-col items-center justify-center bg-orange-50/50 text-terracotta">
                            <Gift className="size-10 stroke-[1.5]" />
                          </div>
                        )}
                        <span className="absolute right-3 top-3 rounded-full bg-white/90 backdrop-blur-xs px-2.5 py-1 text-[11px] font-semibold text-stone-600 shadow-xs">
                          {item.platform}
                        </span>
                      </a>

                      <div className="p-4 flex flex-col flex-1">
                        <h4 className="font-bold text-base text-stone-800 line-clamp-1">
                          <a
                            href={`/go/${item.catalogItemId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:text-primary transition-colors"
                          >
                            {item.title}
                          </a>
                        </h4>

                        <div className="mt-1 flex items-center gap-2 text-xs text-stone-500">
                          {(item.provider?.trim() || item.platform?.trim()) && (
                            <span>{item.provider?.trim() || item.platform?.trim()}</span>
                          )}
                          {item.reason && (
                            <span className="text-primary font-medium">· {item.reason}</span>
                          )}
                        </div>

                        {item.description && (
                          <p className="mt-1.5 text-xs text-stone-500 line-clamp-2 leading-relaxed">
                            {item.description}
                          </p>
                        )}

                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-stone-100 pt-2">
                          <span
                            className="text-[11px] text-stone-500"
                            title="Chuyển đến sàn TMĐT đối tác — không tăng giá mua của bạn"
                          >
                            Liên kết tiếp thị (Affiliate)
                          </span>
                          <a
                            href={`/go/${item.catalogItemId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Chuyển đến sàn TMĐT đối tác — không tăng giá mua của bạn"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                          >
                            <span>Xem nơi bán</span>
                            <ExternalLink className="size-3" />
                          </a>
                        </div>

                        <button
                          type="button"
                          onClick={() => void saveDiscoveryItem(item)}
                          disabled={isSaved}
                          className={`mt-3 w-full rounded-xl py-2.5 text-xs font-semibold transition cursor-pointer ${
                            isSaved
                              ? "border border-stone-200 bg-stone-100 text-stone-400 cursor-not-allowed"
                              : "bg-primary text-primary-foreground hover:opacity-90 shadow-xs"
                          }`}
                        >
                          {isSaved ? "✓ Đã lưu vào ý tưởng" : "+ Lưu vào ý tưởng"}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* MODAL XEM CHI TIẾT SẢN PHẨM */}
      {viewingGift && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setViewingGift(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl border border-stone-200 animate-in zoom-in-95 duration-200 relative overflow-hidden"
          >
            {/* Nút đóng */}
            <button
              type="button"
              onClick={() => setViewingGift(null)}
              className="absolute right-4 top-4 z-10 size-8 rounded-full bg-stone-100/90 text-stone-500 hover:text-stone-800 hover:bg-stone-200 grid place-items-center transition-colors cursor-pointer"
            >
              <X className="size-4" />
            </button>

            {/* Ảnh sản phẩm */}
            {viewingGift.imageUrl ? (
              <div className="h-72 sm:h-80 max-h-[340px] w-full rounded-2xl overflow-hidden bg-[#F8F3EC] flex items-center justify-center p-2 mb-4">
                <img
                  src={viewingGift.imageUrl}
                  alt={viewingGift.giftNameSnapshot}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            ) : (
              <div className="h-48 w-full rounded-2xl bg-[#F8F3EC] flex items-center justify-center mb-4 text-stone-400">
                <Gift className="size-16 stroke-1 text-primary/70" />
              </div>
            )}

            {/* Thông tin chi tiết */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-orange-100 text-primary text-xs font-semibold px-2.5 py-0.5">
                  {viewingGift.status === "IDEA"
                    ? "💡 Ý tưởng"
                    : viewingGift.status === "READY"
                    ? "📦 Đang chuẩn bị"
                    : "🎁 Đã tặng"}
                </span>
                <span className="text-xs text-stone-500 flex items-center gap-1">
                  <User className="size-3" />
                  {viewingGift.relativeName || getRecipientName(viewingGift.relativeId)}
                </span>
                {viewingGift.targetOccasion && (
                  <span className="text-xs text-stone-500 flex items-center gap-1">
                    <CalendarDays className="size-3" />
                    {viewingGift.targetOccasion}
                  </span>
                )}
              </div>

              <h3 className="font-display text-xl font-bold uppercase tracking-wide text-stone-900">
                {viewingGift.giftNameSnapshot}
              </h3>

              {(() => {
                const meta = parseGiftMeta(viewingGift.notes);
                return (
                  <div className="rounded-2xl bg-stone-50 p-3.5 space-y-2 border border-stone-200/60">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-stone-500">Giá tham khảo:</span>
                      <span className="font-bold text-stone-900">
                        {meta.price && meta.price !== "Chưa đặt ngân sách"
                          ? meta.price
                          : "Chưa đặt ngân sách"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-stone-500">Nơi bán / Sàn:</span>
                      <span className="font-semibold text-stone-700">
                        {meta.source || "Tiệm quà"}
                      </span>
                    </div>
                    {meta.notes && (
                      <div className="pt-2 border-t border-stone-200/60 text-xs text-stone-600">
                        <span className="font-medium text-stone-700">Ghi chú:</span>{" "}
                        {meta.notes}
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const giftToEdit = viewingGift;
                    setViewingGift(null);
                    editItem(giftToEdit);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-stone-200 bg-white text-stone-700 font-semibold py-2.5 text-sm hover:bg-stone-50 transition"
                >
                  <Pencil className="size-4" />
                  <span>Chỉnh sửa</span>
                </button>
                {(() => {
                  const viewingProductUrl = viewingGift.directProductUrl || (viewingGift.catalogItemId ? `/go/${viewingGift.catalogItemId}` : null);
                  if (!viewingProductUrl) return null;
                  return (
                    <a
                      href={viewingProductUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-primary text-primary-foreground font-semibold py-2.5 text-sm hover:opacity-90 transition shadow-card"
                    >
                      <span>Xem nơi bán</span>
                      <ExternalLink className="size-4" />
                    </a>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DRAWER THÊM Ý TƯỞNG QUÀ */}
      <GiftDrawer
        isOpen={isDrawerOpen}
        onClose={() => {
          setIsDrawerOpen(false);
          setPrefilledDrawerItem(null);
          setEditingGift(null);
        }}
        relatives={relatives}
        events={events}
        editingGift={editingGift}
        onSubmit={handleGiftSubmit}
        initialItem={prefilledDrawerItem}
        initialRelativeId={drawerTargetRelativeId}
        initialEventId={eventId || undefined}
        saving={saving}
      />

      {/* MODAL CHỌN QUÀ PHÙ HỢP (NHA-45) */}
      {isChooseGiftModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setIsChooseGiftModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-3xl bg-white p-6 shadow-2xl border border-stone-200 animate-in zoom-in-95 duration-200 relative overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-start justify-between pb-4 border-b border-border/60 shrink-0">
              <div>
                <h2 className="text-lg sm:text-xl font-bold uppercase tracking-wide text-foreground">
                  CHỌN QUÀ PHÙ HỢP CHO {modalRecipientName.toUpperCase()}
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Dựa trên sở thích và sự kiện quan trọng sắp tới.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsChooseGiftModalOpen(false)}
                className="size-8 rounded-full bg-stone-100 text-stone-500 hover:text-stone-800 hover:bg-stone-200 grid place-items-center transition-colors cursor-pointer"
                title="Đóng"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Quick selectors: Người nhận & Dịp lễ */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4 border-b border-border/40 shrink-0 bg-stone-50/50 -mx-6 px-6">
              <div>
                <label className="block text-xs font-bold text-foreground mb-1">
                  Người nhận <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <select
                    value={modalRecipientId}
                    onChange={(e) => setModalRecipientId(e.target.value)}
                    className="w-full appearance-none rounded-xl border border-input bg-white px-3.5 py-2.5 pr-8 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all cursor-pointer"
                  >
                    {relatives.map((rel) => (
                      <option key={rel.relativeId} value={rel.relativeId}>
                        {rel.fullName} {rel.nickname ? `(${rel.nickname})` : ""}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1">
                  Sự kiện / Dịp lễ gắn kèm
                </label>
                <div className="relative">
                  <select
                    value={modalEventId}
                    onChange={(e) => setModalEventId(e.target.value)}
                    className="w-full appearance-none rounded-xl border border-input bg-white px-3.5 py-2.5 pr-8 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all cursor-pointer"
                  >
                    <option value="">Không gắn sự kiện</option>
                    {modalFilteredEvents.map((ev) => (
                      <option key={ev.eventId} value={ev.eventId}>
                        {ev.title}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                </div>
              </div>
            </div>

            <div className="mt-3 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-[11px] text-stone-700 leading-snug">
              ℹ️ <strong>Liên kết tiếp thị liên kết</strong> — Memoha có thể nhận hoa hồng từ đối tác khi bạn mua qua liên kết này mà không làm tăng giá mua của bạn.{" "}
              <Link href="/terms#affiliate" target="_blank" rel="noopener noreferrer" className="underline font-semibold">
                Tìm hiểu thêm ↗
              </Link>
            </div>

            {/* Danh sách quà phù hợp */}
            <div className="flex-1 overflow-y-auto py-4 space-y-3 pr-1">
              {modalRecsLoading ? (
                <div className="py-12 text-center text-xs text-muted-foreground">
                  Đang tải danh sách quà phù hợp…
                </div>
              ) : modalRecs.length === 0 ? (
                <div className="py-12 text-center text-xs text-muted-foreground border border-dashed rounded-2xl">
                  Chưa có sản phẩm gợi ý nào trong danh mục.
                </div>
              ) : (
                modalRecs.map((item) => {
                  const existingForThis = items.find(
                    (g) =>
                      (item.catalogItemId && g.catalogItemId === item.catalogItemId) ||
                      g.giftNameSnapshot.trim().toLowerCase() === item.title.trim().toLowerCase()
                  );
                  const isLinkedToCurrentEvent = Boolean(
                    existingForThis &&
                    modalEventId &&
                    existingForThis.eventId === modalEventId
                  );

                  return (
                    <div
                      key={item.catalogItemId}
                      className="p-3.5 rounded-2xl border border-border/80 bg-white hover:border-primary/50 transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            className="size-16 rounded-xl object-cover shrink-0 bg-stone-100"
                          />
                        ) : (
                          <div className="size-16 shrink-0 rounded-xl bg-orange-50 text-terracotta flex items-center justify-center">
                            <Gift className="size-6 stroke-[1.5]" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <h4 className="font-semibold text-sm text-foreground line-clamp-1">
                            {item.title}
                          </h4>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {item.provider?.trim() || item.platform?.trim() || ""}
                          </p>
                          {item.reason && (
                            <p className="text-[11px] text-[#c2410c] mt-0.5 font-medium line-clamp-1">
                              💡 {item.reason}
                            </p>
                          )}
                          <a
                            href={`/go/${item.catalogItemId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Chuyển đến sàn TMĐT đối tác — không tăng giá mua của bạn"
                            className="text-[11px] font-medium text-stone-500 hover:text-primary inline-flex items-center gap-1 mt-1"
                          >
                            <span>Xem nơi bán · Liên kết tiếp thị (Affiliate)</span>
                            <ExternalLink className="size-3" />
                          </a>
                        </div>
                      </div>

                      <div className="shrink-0 self-end sm:self-center">
                        <button
                          type="button"
                          disabled={isLinkedToCurrentEvent}
                          onClick={() => {
                            void saveDiscoveryItem(item, {
                              relativeId: modalRecipientId,
                              eventId: modalEventId || undefined,
                            });
                          }}
                          className={`text-xs font-semibold inline-flex items-center gap-1.5 px-4 py-2 rounded-xl transition cursor-pointer ${
                            isLinkedToCurrentEvent
                              ? "bg-stone-100 text-stone-500 cursor-not-allowed"
                              : existingForThis
                              ? "bg-amber-100 text-amber-900 hover:bg-amber-200"
                              : "bg-primary text-primary-foreground hover:opacity-90 shadow-xs"
                          }`}
                        >
                          {isLinkedToCurrentEvent ? (
                            <>
                              <Check className="size-3.5" />
                              <span>✓ Đã chọn vào dịp này</span>
                            </>
                          ) : existingForThis ? (
                            <>
                              <Plus className="size-3.5" />
                              <span>Gắn vào dịp này</span>
                            </>
                          ) : (
                            <>
                              <Plus className="size-3.5" />
                              <span>+ Chọn món quà này</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-border/60 flex items-center justify-end shrink-0">
              <button
                type="button"
                onClick={() => setIsChooseGiftModalOpen(false)}
                className="rounded-full border border-border/80 px-5 py-2 text-xs font-semibold text-foreground hover:bg-stone-100 transition-colors"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL XÁC NHẬN ĐÃ TRAO QUÀ */}
      {giftedItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200"
        >
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-stone-200 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xl">🎁</span>
                <h3 className="font-display text-lg font-bold uppercase tracking-wide text-stone-900">
                  Ghi nhận trao quà
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setGiftedItem(null)}
                className="size-8 rounded-full bg-stone-100 text-stone-500 hover:text-stone-800 grid place-items-center transition-colors cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            <p className="mt-2 text-sm text-stone-600">
              Món quà: <strong className="text-stone-900">{giftedItem.giftNameSnapshot}</strong>
            </p>

            <form onSubmit={confirmGifted} className="mt-4 space-y-4">
              <div>
                <label className="text-xs font-semibold text-stone-700 block mb-1">
                  Ngày trao quà
                </label>
                <input
                  type="date"
                  value={givenAt}
                  onChange={(e) => setGivenAt(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-stone-700 block mb-1">
                  Cảm xúc của người nhận
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setReaction("LOVED")}
                    className={`flex flex-col items-center gap-1 rounded-xl p-2.5 border text-xs font-semibold transition cursor-pointer ${
                      reaction === "LOVED"
                        ? "border-primary bg-orange-50 text-primary"
                        : "border-stone-200 hover:bg-stone-50 text-stone-700"
                    }`}
                  >
                    <Heart className="size-4 text-rose-500" />
                    <span>Rất thích</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setReaction("NEUTRAL")}
                    className={`flex flex-col items-center gap-1 rounded-xl p-2.5 border text-xs font-semibold transition cursor-pointer ${
                      reaction === "NEUTRAL"
                        ? "border-primary bg-orange-50 text-primary"
                        : "border-stone-200 hover:bg-stone-50 text-stone-700"
                    }`}
                  >
                    <Smile className="size-4 text-amber-500" />
                    <span>Bình thường</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setReaction("UNUSED")}
                    className={`flex flex-col items-center gap-1 rounded-xl p-2.5 border text-xs font-semibold transition cursor-pointer ${
                      reaction === "UNUSED"
                        ? "border-primary bg-orange-50 text-primary"
                        : "border-stone-200 hover:bg-stone-50 text-stone-700"
                    }`}
                  >
                    <HelpCircle className="size-4 text-stone-400" />
                    <span>Ít dùng</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-stone-700 block mb-1">
                  Ghi chú thêm khoảnh khắc
                </label>
                <textarea
                  value={reactionNote}
                  onChange={(e) => setReactionNote(e.target.value)}
                  placeholder="Người nhận đã rất bất ngờ và mỉm cười..."
                  rows={3}
                  className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setGiftedItem(null)}
                  className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={updatingGiftId === giftedItem.giftId}
                  className="rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 shadow-card cursor-pointer"
                >
                  Xác nhận trao quà 🎉
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EXP-01 Phân hệ 1: Trợ lý Lời chúc Cá nhân hóa */}
      <GreetingStudioModal
        isOpen={greetingModalOpen}
        onClose={() => setGreetingModalOpen(false)}
        eventId={greetingModalData.eventId}
        relativeId={greetingModalData.relativeId}
        relativeName={greetingModalData.relativeName}
        defaultOccasion={greetingModalData.occasion}
        relatives={relatives.map((r) => ({
          relativeId: r.relativeId,
          fullName: r.fullName,
          relationshipGroup: r.relationshipGroup,
          nickname: r.nickname || undefined,
        }))}
      />
    </div>
  );
}
