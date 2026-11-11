"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ActivityPlaceField, readPlaceHint } from "../../../components/places/activity-place-field.tsx";
import { PlaceAttachDialog, type ActivityTarget } from "../../../components/places/place-attach-dialog.tsx";
import { creationRequest, type PlaceChoice } from "../../../components/places/place-selector.tsx";
import { PageHeader } from "../../../components/common/page-header.tsx";
import { nextOccurrence } from "../../../features/calendar/occurrence.ts";
import {
  Phone,
  Users,
  MessageSquare,
  Utensils,
  MoreHorizontal,
  Coffee,
  Heart,
  Gift,
  Camera,
  Calendar,
  Smile,
  Briefcase,
  Mail,
  MapPin,
  Music,
  Compass,
  Star,
  Award,
  Book,
  Flame,
  Globe,
  Flag,
  Sun,
  ShoppingBag,
  Sparkles,
  Video,
  Send,
  Car,
  Plane,
  Wine,
  Cake,
  Pencil,
  Trash2,
  Plus,
  X,
  Search,
  Settings,
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Clock,
  LayoutGrid,
  List,
  MessageCircleHeart,
  PhoneCall,
  UtensilsCrossed,
} from "lucide-react";
import type {
  InteractionNote,
  InteractionType,
  ListInteractionsResult,
} from "../../../features/interactions/types.ts";
import type { Relative } from "../../../features/relationships/types.ts";
import type { EventModel } from "../../../features/events/types.ts";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Phone,
  Users,
  MessageSquare,
  Utensils,
  MoreHorizontal,
  Coffee,
  Heart,
  Gift,
  Camera,
  Calendar,
  Smile,
  Briefcase,
  Mail,
  MapPin,
  Music,
  Compass,
  Star,
  Award,
  Book,
  Flame,
  Globe,
  Flag,
  Sun,
  ShoppingBag,
  Sparkles,
  Video,
  Send,
  Car,
  Plane,
  Wine,
  Cake,
};

const AVAILABLE_ICONS = Object.keys(ICON_MAP);

function chapterTitle(value: Date | string) {
  const day = new Date(value);
  const today = new Date();
  const key = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  if (key(day) === key(today)) return "Hôm nay";
  today.setDate(today.getDate() - 1);
  if (key(day) === key(today)) return "Hôm qua";
  return `Tháng ${day.getMonth() + 1}, ${day.getFullYear()}`;
}

const typeStyles: Record<string, { icon: React.ComponentType<{ className?: string }>; classes: string }> = {
  Coffee: { icon: Coffee, classes: "bg-amber-100 text-amber-800" },
  Phone: { icon: PhoneCall, classes: "bg-[#FDF2EE] text-[#c2410c]" },
  MessageSquare: { icon: MessageCircleHeart, classes: "bg-orange-50 text-orange-700" },
  Utensils: { icon: UtensilsCrossed, classes: "bg-orange-50 text-orange-700" },
  Sparkles: { icon: Sparkles, classes: "bg-purple-50 text-purple-700" },
};
const legacyTypeIcons: Record<string, string> = {
  "Cà phê": "Coffee",
  "Gọi điện": "Phone",
  "Nhắn tin": "MessageSquare",
  "Gặp mặt": "Utensils",
  "Khác": "MoreHorizontal",
};

function DynamicIcon({ name, className }: { name?: string | null; className?: string }) {
  const Icon = name && ICON_MAP[name] ? ICON_MAP[name] : MessageSquare;
  return <Icon className={className || "w-4 h-4"} />;
}

function IconPickerPopover({
  value,
  onChange,
  label = "Icon",
  optional = true,
  placement = "top",
}: {
  value: string;
  onChange: (iconName: string) => void;
  label?: string;
  optional?: boolean;
  placement?: "top" | "bottom";
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const CurrentIcon = value && ICON_MAP[value] ? ICON_MAP[value] : null;

  return (
    <div className="relative" ref={containerRef}>
      {label && (
        <label className="text-xs font-semibold text-stone-700 block mb-1">
          {label}
          {optional && <span className="text-[11px] font-normal text-stone-400 ml-1">(Tùy chọn)</span>}
        </label>
      )}

      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs rounded-xl border border-stone-200 bg-white hover:border-terracotta/50 focus:outline-none focus:ring-2 focus:ring-terracotta/40 transition-colors text-stone-700 cursor-pointer"
      >
        <div className="flex items-center gap-2">
          {CurrentIcon ? (
            <span className="p-1 rounded-md bg-[#FDF2EE] text-[#c2410c]">
              <CurrentIcon className="w-4 h-4" />
            </span>
          ) : (
            <span className="p-1 rounded-md bg-stone-100 text-stone-400">
              <Sparkles className="w-4 h-4" />
            </span>
          )}
          <span className={CurrentIcon ? "font-medium text-stone-800" : "text-stone-400 italic"}>
            {value || "Chọn icon (mặc định nếu để trống)"}
          </span>
        </div>
        <ChevronDown className={`w-3.5 h-3.5 text-stone-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {/* Popover Panel */}
      {isOpen && (
        <div
          className={`absolute z-50 left-0 right-0 ${
            placement === "top" ? "bottom-full mb-2" : "top-full mt-2"
          } bg-white rounded-2xl shadow-xl border border-stone-200 p-3 animate-in fade-in zoom-in-95`}
        >
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-stone-100">
            <span className="text-xs font-semibold text-stone-700">Lưới chọn biểu tượng</span>
            {value && (
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  setIsOpen(false);
                }}
                className="text-[11px] text-rose-500 hover:text-rose-700 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3 h-3" />
                Bỏ chọn icon
              </button>
            )}
          </div>

          {/* Grid of Icons (small squares, 1-click select) */}
          <div className="grid grid-cols-6 gap-1.5 max-h-48 overflow-y-auto p-1">
            {AVAILABLE_ICONS.map((ic) => {
              const isSelected = value === ic;
              return (
                <button
                  key={ic}
                  type="button"
                  title={ic}
                  onClick={() => {
                    onChange(ic);
                    setIsOpen(false);
                  }}
                  className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                    isSelected
                      ? "bg-terracotta text-white shadow-sm ring-2 ring-terracotta/30"
                      : "bg-stone-50 hover:bg-[#FDF2EE] text-stone-600 hover:text-[#c2410c] border border-stone-100 hover:border-terracotta/30"
                  }`}
                >
                  <DynamicIcon name={ic} className="w-4 h-4" />
                </button>
              );
            })}
          </div>

          <div className="mt-2 pt-2 border-t border-stone-100 flex items-center justify-between text-[11px] text-stone-400">
            <span>Bấm 1 click để chọn</span>
            <span>{AVAILABLE_ICONS.length} icons</span>
          </div>
        </div>
      )}
    </div>
  );
}



function formatEventDateLabel(d?: any): string {
  if (!d) return "Sự kiện";
  if (d.recurrenceType === "ONE_TIME" && d.solarDate) return d.solarDate;
  if (d.recurrenceType === "SOLAR_ANNUAL" && d.solarDay && d.solarMonth) return `${d.solarDay}/${d.solarMonth} (hàng năm)`;
  if (d.recurrenceType === "LUNAR_ANNUAL" && d.lunarDay && d.lunarMonth) return `${d.lunarDay}/${d.lunarMonth} (Âm lịch)`;
  return "Sự kiện";
}

function formatDateDisplay(d: Date | string) {
  const date = new Date(d);
  if (isNaN(date.getTime())) return "";
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes} · ${day}/${month}/${year}`;
}

function toLocalDatetimeInput(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

export default function InteractionsPage() {
  // Data state
  const [interactions, setInteractions] = useState<InteractionNote[]>([]);
  const [types, setTypes] = useState<InteractionType[]>([]);
  const [relatives, setRelatives] = useState<Relative[]>([]);
  const [events, setEvents] = useState<EventModel[]>([]);

  // Loading & pagination
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Filters
  const [search, setSearch] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedRelativeFilter, setSelectedRelativeFilter] = useState("");
  const [selectedTypeFilter, setSelectedTypeFilter] = useState("");
  const [dateFilter, setDateFilter] = useState<"ALL" | "TODAY" | "WEEK" | "MONTH">("ALL");
  const [viewMode, setViewMode] = useState<"timeline" | "grid">("timeline");
  const [expandedNote, setExpandedNote] = useState<string | null>(null);

  useEffect(() => {
    if (localStorage.getItem("memoha_interaction_view_mode") === "grid") setViewMode("grid");
  }, []);

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  function changeView(mode: "timeline" | "grid") {
    setViewMode(mode);
    localStorage.setItem("memoha_interaction_view_mode", mode);
  }

  // Drawer / Add/Edit Modal state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formRelativeIds, setFormRelativeIds] = useState<string[]>([]);
  const [relSearch, setRelSearch] = useState("");
  const [relDropdownOpen, setRelDropdownOpen] = useState(false);
  const [formOccurredAt, setFormOccurredAt] = useState("");
  const [formContextMode, setFormContextMode] = useState<"CUSTOM" | "EVENT">("CUSTOM");
  const [formTypeId, setFormTypeId] = useState<string>("");
  const [formEventId, setFormEventId] = useState<string>("");
  const [formNote, setFormNote] = useState("");
  const [placeChoice, setPlaceChoice] = useState<PlaceChoice | null | undefined>(undefined);
  const [placeReady, setPlaceReady] = useState(false);
  const [placeTarget, setPlaceTarget] = useState<ActivityTarget | null>(null);
  const [editingVersion, setEditingVersion] = useState<string | undefined>();
  const createRequest = useRef<{ body: string; key: string } | null>(null);
  const saveLock = useRef(false);
  const hintOpened = useRef(false);
  const [placeMetaLoaded, setPlaceMetaLoaded] = useState(false);
  const previewAfter = useRef(new Date());
  const sourceEvent = useMemo(() => {
    const event = events.find(e => e.eventId === formEventId);
    try { const occurrenceDate = event ? nextOccurrence(event.date, previewAfter.current)?.date : undefined; return event && occurrenceDate ? { eventId: event.eventId, occurrenceDate } : undefined; }
    catch { return undefined; }
  }, [events, formEventId]);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Type Management Modal state
  const [typesModalOpen, setTypesModalOpen] = useState(false);
  const [newTypeName, setNewTypeName] = useState("");
  const [newTypeIcon, setNewTypeIcon] = useState("");
  const [editingTypeId, setEditingTypeId] = useState<string | null>(null);
  const [editTypeName, setEditTypeName] = useState("");
  const [editTypeIcon, setEditTypeIcon] = useState("MessageSquare");
  const [typeModalError, setTypeModalError] = useState("");
  const [typeModalLoading, setTypeModalLoading] = useState(false);

  // Delete interaction confirmation
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Toast
  const [toast, setToast] = useState("");
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  };

  // Search debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Load initial dropdown data (relatives, types, events)
  useEffect(() => {
    async function loadMeta() {
      try {
        const [relRes, typeRes, evtRes] = await Promise.all([
          fetch("/api/relatives"),
          fetch("/api/interaction-types"),
          fetch("/api/events"),
        ]);

        if (relRes.ok) {
          const rData = await relRes.json();
          setRelatives(rData.items || []);
        }
        if (typeRes.ok) {
          const tData = await typeRes.json();
          setTypes(tData.items || []);
          if (tData.items && tData.items.length > 0) {
            setFormTypeId(tData.items[0].typeId);
          }
        }
        if (evtRes.ok) {
          const eData = await evtRes.json();
          const list = Array.isArray(eData) ? eData : (eData.events ?? eData.items ?? []);
          setEvents(list);
        }
      } catch (err) {
        console.error("Failed to load metadata", err);
      } finally { setPlaceMetaLoaded(true); }
    }
    void loadMeta();
  }, []);

  // Compute date range from filter
  const dateRange = useMemo(() => {
    if (dateFilter === "ALL") return { fromUtc: undefined, toUtc: undefined };
    const now = new Date();
    const toUtc = now.toISOString();

    if (dateFilter === "TODAY") {
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      return { fromUtc: startOfDay.toISOString(), toUtc };
    }
    if (dateFilter === "WEEK") {
      const startOfWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      return { fromUtc: startOfWeek.toISOString(), toUtc };
    }
    if (dateFilter === "MONTH") {
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      return { fromUtc: startOfMonth.toISOString(), toUtc };
    }
    return { fromUtc: undefined, toUtc: undefined };
  }, [dateFilter]);

  // Fetch interactions
  const fetchInteractions = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("pageSize", String(pageSize));
      if (debouncedSearch.trim()) params.set("q", debouncedSearch.trim());
      if (selectedRelativeFilter) params.set("relativeId", selectedRelativeFilter);
      if (selectedTypeFilter) params.set("typeId", selectedTypeFilter);
      if (dateRange.fromUtc) params.set("fromUtc", dateRange.fromUtc);
      if (dateRange.toUtc) params.set("toUtc", dateRange.toUtc);

      const res = await fetch(`/api/interactions?${params.toString()}`);
      if (!res.ok) throw new Error("Không thể tải danh sách tương tác");
      const data: ListInteractionsResult = await res.json();
      setInteractions(data.items || []);
      setTotal(data.total || 0);
    } catch (err: any) {
      console.error(err);
      showToast(err.message || "Lỗi tải dữ liệu");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchInteractions();
  }, [page, debouncedSearch, selectedRelativeFilter, selectedTypeFilter, dateFilter]);

  // Open Drawer for creating new interaction
  const openCreateDrawer = () => {
    setEditingId(null);
    setPlaceChoice(undefined); setPlaceReady(false); setEditingVersion(undefined); createRequest.current = null;
    setFormRelativeIds(relatives.length > 0 ? [relatives[0].relativeId] : []);
    setRelSearch("");
    setRelDropdownOpen(false);
    setFormOccurredAt(toLocalDatetimeInput(new Date()));
    setFormContextMode("CUSTOM");
    setFormTypeId(types.length > 0 ? types[0].typeId : "");
    setFormEventId(events.length > 0 ? events[0].eventId : "");
    setFormNote("");
    setFormError("");
    setDrawerOpen(true);
  };

  // Open Drawer for editing existing interaction
  const openEditDrawer = (item: InteractionNote) => {
    setEditingId(item.interactionId);
    setEditingVersion(item.version); setPlaceChoice(undefined); setPlaceReady(true);
    setFormRelativeIds(item.relativeIds || (item.relativeId ? [item.relativeId] : []));
    setRelSearch("");
    setRelDropdownOpen(false);
    setFormOccurredAt(toLocalDatetimeInput(new Date(item.occurredAtUtc)));
    if (item.eventId) {
      setFormContextMode("EVENT");
      setFormEventId(item.eventId);
    } else {
      setFormContextMode("CUSTOM");
      setFormTypeId(item.interactionTypeId || (types[0]?.typeId ?? ""));
    }
    setFormNote(item.note);
    setFormError("");
    setDrawerOpen(true);
  };

  useEffect(() => {
    if (!hintOpened.current && placeMetaLoaded && readPlaceHint()) {
      hintOpened.current = true;
      openCreateDrawer();
    }
  }, [placeMetaLoaded, relatives, types]);

  // Submit Add / Edit Form
  const handleSubmitInteraction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saveLock.current || (!editingId && !placeReady)) return;
    if (editingId && !editingVersion) { setFormError("Chưa đọc được phiên bản tương tác. Đóng biểu mẫu và tải lại để kiểm tra trước khi lưu."); return; }
    setFormError("");

    if (formRelativeIds.length === 0) {
      setFormError("Vui lòng chọn ít nhất một người thân liên quan.");
      return;
    }
    const trimmedNote = formNote.trim();
    if (trimmedNote.length < 2 || trimmedNote.length > 2000) {
      setFormError("Nội dung ghi chú tương tác phải từ 2 đến 2000 ký tự.");
      return;
    }
    if (!formOccurredAt) {
      setFormError("Vui lòng chọn thời gian tương tác.");
      return;
    }
    const occurredDate = new Date(formOccurredAt);
    if (isNaN(occurredDate.getTime())) {
      setFormError("Thời gian tương tác không hợp lệ.");
      return;
    }
    if (occurredDate.getTime() > Date.now() + 60 * 1000) {
      setFormError("Thời điểm tương tác không thể ở tương lai.");
      return;
    }

    saveLock.current = true;
    setSubmitting(true);
    try {
      const payload: any = {
        relativeIds: formRelativeIds,
        contextMode: formContextMode,
        occurredAtUtc: occurredDate.toISOString(),
        note: trimmedNote,
      };

      if (formContextMode === "EVENT") {
        if (!formEventId) {
          setFormError("Vui lòng chọn sự kiện liên kết.");
          setSubmitting(false);
          saveLock.current = false;
          return;
        }
        payload.eventId = formEventId;
      } else {
        payload.interactionTypeId = formTypeId || undefined;
      }

      if (!editingId && placeChoice !== undefined) payload.place = placeChoice?.selection || null;
      const url = editingId ? `/api/interactions/${editingId}` : "/api/interactions";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        ...(editingId ? { headers: { "Content-Type": "application/json", ...(editingVersion ? { "If-Match": `"${editingVersion}"` } : {}) }, body: JSON.stringify(payload) } : creationRequest(createRequest, payload)),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Không thể lưu tương tác.");
      }

      setDrawerOpen(false);
      showToast(editingId ? "Đã cập nhật tương tác thành công!" : "Đã thêm tương tác thành công!");
      void fetchInteractions();
    } catch (err: any) {
      setFormError(err.message || "Lỗi lưu tương tác.");
    } finally {
      setSubmitting(false);
      saveLock.current = false;
    }
  };

  // Delete Interaction
  const confirmDeleteInteraction = async () => {
    if (!deleteTargetId) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/interactions/${deleteTargetId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Không thể xóa tương tác.");
      }
      setDeleteTargetId(null);
      showToast("Đã xóa tương tác thành công.");
      void fetchInteractions();
    } catch (err: any) {
      showToast(err.message || "Lỗi xóa tương tác.");
    } finally {
      setDeleting(false);
    }
  };

  // Type Management: Add new type
  const handleAddType = async (e: React.FormEvent) => {
    e.preventDefault();
    setTypeModalError("");
    const trimmed = newTypeName.trim();
    if (trimmed.length < 1 || trimmed.length > 50) {
      setTypeModalError("Tên kiểu tương tác phải từ 1 đến 50 ký tự.");
      return;
    }

    setTypeModalLoading(true);
    try {
      const res = await fetch("/api/interaction-types", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed, icon: newTypeIcon || "MessageSquare" }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Không thể tạo kiểu tương tác.");
      }
      const created = await res.json();
      setTypes((prev) => [...prev, created]);
      setNewTypeName("");
      showToast("Đã thêm kiểu tương tác mới!");
    } catch (err: any) {
      setTypeModalError(err.message || "Lỗi thêm kiểu tương tác.");
    } finally {
      setTypeModalLoading(false);
    }
  };

  // Type Management: Update type
  const handleUpdateType = async (typeId: string) => {
    setTypeModalError("");
    const trimmed = editTypeName.trim();
    if (trimmed.length < 1 || trimmed.length > 50) {
      setTypeModalError("Tên kiểu tương tác phải từ 1 đến 50 ký tự.");
      return;
    }

    setTypeModalLoading(true);
    try {
      const res = await fetch(`/api/interaction-types/${typeId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed, icon: editTypeIcon || "MessageSquare" }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Không thể cập nhật kiểu tương tác.");
      }
      const updated = await res.json();
      setTypes((prev) => prev.map((t) => (t.typeId === typeId ? updated : t)));
      setEditingTypeId(null);
      showToast("Đã cập nhật kiểu tương tác!");
    } catch (err: any) {
      setTypeModalError(err.message || "Lỗi cập nhật kiểu tương tác.");
    } finally {
      setTypeModalLoading(false);
    }
  };

  // Type Management: Delete type
  const handleDeleteType = async (typeId: string) => {
    setTypeModalError("");
    setTypeModalLoading(true);
    try {
      const res = await fetch(`/api/interaction-types/${typeId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        if (data.code === "TYPE_IN_USE") {
          throw new Error(
            `Không thể xóa: Kiểu tương tác đang được sử dụng trong ${data.usedInteractionsCount} ghi chú tương tác.`
          );
        }
        throw new Error(data.message || "Không thể xóa kiểu tương tác.");
      }
      setTypes((prev) => prev.filter((t) => t.typeId !== typeId));
      showToast("Đã xóa kiểu tương tác!");
    } catch (err: any) {
      setTypeModalError(err.message || "Lỗi xóa kiểu tương tác.");
    } finally {
      setTypeModalLoading(false);
    }
  };

  // Relative Combobox filtered list
  const filteredRelatives = useMemo(() => {
    const q = relSearch.toLowerCase().trim();
    return relatives.filter((r) => {
      const name = r.fullName?.toLowerCase() || "";
      const nick = r.nickname?.toLowerCase() || "";
      return name.includes(q) || nick.includes(q);
    });
  }, [relatives, relSearch]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-full bg-stone-900 text-white px-5 py-2.5 text-xs font-medium shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2"
        >
          <span>{toast}</span>
        </div>
      )}

      {/* HEADER SECTION */}
      <PageHeader
        icon={<MessageSquare className="w-5 h-5" />}
        title="Nhật ký tương tác"
        description="Ghi lại những khoảnh khắc, cuộc trò chuyện và sự quan tâm thường nhật cùng người thương."
        actions={
          <>
            <button
              type="button"
              data-tour="int-types-btn"
              onClick={() => setTypesModalOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium text-stone-700 bg-white border border-stone-200/80 hover:bg-stone-50 transition shadow-2xs"
              title="Quản lý kiểu tương tác"
            >
              <Settings className="w-4 h-4 text-stone-500" />
              <span className="hidden sm:inline">Kiểu tương tác</span>
            </button>
            <button
              type="button"
              data-tour="int-add-btn"
              onClick={openCreateDrawer}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white bg-terracotta hover:bg-[#ea6a30] transition shadow-2xs"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm tương tác</span>
            </button>
          </>
        }
      />

      {/* FILTER & SEARCH BAR */}
      <div className="flex flex-col gap-3 bg-white p-3.5 rounded-2xl border border-stone-200/80 shadow-2xs">
        {/* Row 1: Search & Date Filter Tabs */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              ref={searchRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo nội dung, tên..."
              className="w-full pl-9 pr-14 py-2 text-xs md:text-sm rounded-xl border border-stone-200/80 bg-white focus:outline-none focus:ring-2 focus:ring-terracotta/20 focus:border-terracotta"
            />
            {!search && (
              <kbd className="hidden md:inline-flex absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-stone-500 border border-stone-200 rounded px-1">
                Ctrl K
              </kbd>
            )}
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Date Filter Tabs */}
          <div className="flex rounded-xl bg-stone-100 p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setDateFilter("ALL");
                setPage(1);
              }}
              className={`flex-1 py-1 text-center rounded-lg transition-all ${
                dateFilter === "ALL" ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-900"
              }`}
            >
              Tất cả
            </button>
            <button
              type="button"
              onClick={() => {
                setDateFilter("TODAY");
                setPage(1);
              }}
              className={`flex-1 py-1 text-center rounded-lg transition-all ${
                dateFilter === "TODAY" ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-900"
              }`}
            >
              Hôm nay
            </button>
            <button
              type="button"
              onClick={() => {
                setDateFilter("WEEK");
                setPage(1);
              }}
              className={`flex-1 py-1 text-center rounded-lg transition-all ${
                dateFilter === "WEEK" ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-900"
              }`}
            >
              7 ngày
            </button>
            <button
              type="button"
              onClick={() => {
                setDateFilter("MONTH");
                setPage(1);
              }}
              className={`flex-1 py-1 text-center rounded-lg transition-all ${
                dateFilter === "MONTH" ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-900"
              }`}
            >
              Tháng này
            </button>
          </div>
        </div>

        {/* Row 2: 2 Select Filters in 1 row 2 cols */}
        <div className="grid grid-cols-2 gap-2.5">
          {/* Relative Filter */}
          <div>
            <select
              value={selectedRelativeFilter}
              onChange={(e) => {
                setSelectedRelativeFilter(e.target.value);
                setPage(1);
              }}
              className="w-full py-2 px-3 text-xs sm:text-sm rounded-xl border border-stone-200/80 bg-white focus:outline-none focus:ring-2 focus:ring-terracotta/40 text-stone-700 truncate pr-7"
            >
              <option value="">Tất cả người thân</option>
              {relatives.map((r) => (
                <option key={r.relativeId} value={r.relativeId}>
                  {r.fullName} {r.nickname ? `(${r.nickname})` : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Type Filter */}
          <div>
            <select
              value={selectedTypeFilter}
              onChange={(e) => {
                setSelectedTypeFilter(e.target.value);
                setPage(1);
              }}
              className="w-full py-2 px-3 text-xs sm:text-sm rounded-xl border border-stone-200/80 bg-white focus:outline-none focus:ring-2 focus:ring-terracotta/40 text-stone-700 truncate pr-7"
            >
              <option value="">Tất cả kiểu tương tác</option>
              {types.map((t) => (
                <option key={t.typeId} value={t.typeId}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* MAIN CONTENT AREA */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3 text-stone-400">
          <div className="w-8 h-8 border-2 border-terracotta border-t-transparent rounded-full animate-spin" />
          <p className="text-xs">Đang tải nhật ký tương tác...</p>
        </div>
      ) : interactions.length === 0 ? (
        /* EMPTY STATE */
        <div className="py-16 px-6 text-center bg-white rounded-3xl border border-stone-200/80 shadow-sm flex flex-col items-center max-w-lg mx-auto">
          <div className="w-16 h-16 rounded-full bg-[#FDF2EE] text-[#c2410c] flex items-center justify-center mb-4">
            <MessageSquare className="w-8 h-8" />
          </div>
          <h3 className="font-serif font-bold text-lg text-stone-900 mb-1">
            {debouncedSearch || selectedRelativeFilter || selectedTypeFilter || dateFilter !== "ALL"
              ? "Không có tương tác nào khớp bộ lọc"
              : "Chưa có tương tác nào được ghi lại"}
          </h3>
          <p className="text-xs md:text-sm text-stone-500 mb-6 leading-relaxed">
            {debouncedSearch || selectedRelativeFilter || selectedTypeFilter || dateFilter !== "ALL"
              ? "Hãy thử tìm kiếm với từ khóa khác hoặc điều chỉnh các tiêu chí bộ lọc."
              : "Hãy bắt đầu ghi nhớ những lần trò chuyện, gọi điện hay gặp gỡ để khu vườn kỷ niệm thêm ấm áp."}
          </p>
          {debouncedSearch || selectedRelativeFilter || selectedTypeFilter || dateFilter !== "ALL" ? (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setSelectedRelativeFilter("");
                setSelectedTypeFilter("");
                setDateFilter("ALL");
              }}
              className="px-4 py-2 rounded-xl text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 transition-all"
            >
              Đặt lại bộ lọc
            </button>
          ) : (
            <button
              type="button"
              onClick={openCreateDrawer}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs md:text-sm font-medium text-white bg-terracotta hover:bg-[#ea6a30] transition-all shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Thêm tương tác đầu tiên
            </button>
          )}
        </div>
      ) : (
        /* TIMELINE / CARDS GRID */
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-stone-500 px-1">
            <span>Đã lưu giữ <strong className="text-stone-800">{total} khoảnh khắc</strong> cùng người thương</span>
            <div className="flex rounded-xl bg-stone-100 p-1" aria-label="Chế độ xem">
              <button type="button" onClick={() => changeView("timeline")} aria-label="Xem dòng thời gian" aria-pressed={viewMode === "timeline"} className={`rounded-lg p-2 ${viewMode === "timeline" ? "bg-white text-[#c2410c] shadow-sm" : "text-stone-600"}`}><List className="h-4 w-4" /></button>
              <button type="button" onClick={() => changeView("grid")} aria-label="Xem dạng lưới" aria-pressed={viewMode === "grid"} className={`rounded-lg p-2 ${viewMode === "grid" ? "bg-white text-[#c2410c] shadow-sm" : "text-stone-600"}`}><LayoutGrid className="h-4 w-4" /></button>
            </div>
          </div>

          <div className={viewMode === "grid" ? "grid grid-cols-1 lg:grid-cols-2 gap-4 items-start" : "space-y-4 border-l border-stone-200 ml-3 pl-6"}>
            {interactions.map((item, index) => {
              const participants = item.participants?.length
                ? item.participants
                : relatives.filter((relative) => relative.relativeId.toLowerCase() === item.relativeId?.toLowerCase());
              const iconName = item.typeIcon || legacyTypeIcons[item.interactionType];
              const signature = typeStyles[iconName];
              const TypeIcon = signature?.icon;
              return (
              <Fragment key={item.interactionId}>
              {(index === 0 || chapterTitle(item.occurredAtUtc) !== chapterTitle(interactions[index - 1].occurredAtUtc)) && <h2 className="col-span-full font-serif text-base font-semibold text-stone-800 pt-2">{chapterTitle(item.occurredAtUtc)}</h2>}
              <div
                className="group relative bg-white rounded-2xl p-5 border border-[#EFECE6] shadow-[0_4px_20px_-4px_rgba(194,94,62,0.06)] hover:-translate-y-0.5 hover:shadow-[0_8px_30px_rgba(194,94,62,0.09)] transition-[transform,box-shadow] duration-200 motion-reduce:transform-none motion-reduce:transition-none"
              >
                {viewMode === "timeline" && <span aria-hidden="true" className="absolute -left-[31px] top-7 h-3 w-3 rounded-full bg-terracotta ring-4 ring-cream" />}
                <div>
                  {/* Card Header: Type Badge & Timestamp */}
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Type Badge */}
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${signature?.classes || "bg-stone-100 text-stone-700"}`}>
                        {TypeIcon ? <TypeIcon className="w-3.5 h-3.5" /> : <DynamicIcon name={iconName} className="w-3.5 h-3.5" />}
                        {item.interactionType}
                      </span>

                      {/* Event Badge if linked */}
                      {item.eventTitle && (
                        <Link
                          href="/events"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-100 transition-colors"
                          title="Sự kiện liên kết"
                        >
                          <CalendarDays className="w-3 h-3" />
                          <span className="max-w-[140px] truncate">{item.eventTitle}</span>
                        </Link>
                      )}
                    </div>

                    {/* Timestamp */}
                    <div className="text-[11px] font-medium text-stone-400 whitespace-nowrap flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatDateDisplay(item.occurredAtUtc)}
                    </div>
                  </div>

                  {/* Participants List */}
                  <div className="flex items-center gap-2 flex-wrap mb-2.5">
                    {participants.length > 0 ? (
                      participants.map((p) => (
                        <Link
                          key={p.relativeId}
                          href="/relationships"
                          className="inline-flex items-center gap-2 text-xs font-semibold text-stone-800 hover:bg-stone-100 px-1 py-0.5 rounded-lg transition-colors"
                        >
                          <span aria-hidden="true" className="h-9 w-9 rounded-full bg-gradient-to-br from-orange-100 to-amber-100 text-stone-700 ring-2 ring-white shadow-sm flex items-center justify-center font-semibold">{p.fullName.trim().charAt(0).toLocaleUpperCase("vi")}</span>
                          <span>{p.fullName}<span className="ml-1 rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-normal text-stone-600">{p.relationshipGroup || "Người thân"}</span></span>
                        </Link>
                      ))
                    ) : (
                      <span className="inline-flex items-center gap-2 text-xs text-stone-600"><span aria-hidden="true" className="h-9 w-9 rounded-full bg-orange-100 flex items-center justify-center font-semibold">N</span>Người thân</span>
                    )}
                  </div>

                  {item.place && <p className="mb-2 text-sm [overflow-wrap:anywhere]">Địa điểm · {item.place.snapshot.name} · {[item.place.snapshot.address, item.place.snapshot.city].filter(Boolean).join(", ")} <span className="text-xs text-muted-foreground">(Bản sao đã lưu)</span></p>}
                  {/* Note Content */}
                  <p className={`text-sm text-stone-800 leading-relaxed whitespace-pre-line ${expandedNote === item.interactionId ? "" : "line-clamp-4"}`}>
                    {item.note}
                  </p>
                  {item.note.length > 220 && <button type="button" onClick={() => setExpandedNote(expandedNote === item.interactionId ? null : item.interactionId)} className="mt-1 text-xs font-medium text-[#c2410c] hover:underline">{expandedNote === item.interactionId ? "Thu gọn" : "Xem thêm"}</button>}
                </div>

                <button
                  type="button"
                  onClick={() => setPlaceTarget({ kind: "interactions", id: item.interactionId, label: item.note.slice(0, 100) })}
                  className="text-xs px-2.5 py-1 rounded-lg bg-stone-50 border border-stone-200 text-stone-600 inline-flex items-center gap-1 hover:bg-stone-100 transition self-start"
                >
                  <MapPin className="w-3.5 h-3.5 text-stone-500" />
                  <span>Gắn / gỡ địa điểm</span>
                </button>
                {/* Card Footer: Action Buttons */}
                <div className="flex items-center justify-end gap-2 mt-4 pt-3 border-t border-stone-100 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 transition-opacity motion-reduce:transition-none">
                  <button
                    type="button"
                    onClick={() => openEditDrawer(item)}
                    className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
                    title="Chỉnh sửa"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTargetId(item.interactionId)}
                    className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    title="Xóa tương tác"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              </Fragment>
              );
            })}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-4">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-2 rounded-xl border border-stone-200 text-stone-600 hover:bg-stone-50 disabled:opacity-30 disabled:pointer-events-none transition-all"
                aria-label="Trang trước"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-medium text-stone-600 px-3 py-1">
                Trang {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-2 rounded-xl border border-stone-200 text-stone-600 hover:bg-stone-50 disabled:opacity-30 disabled:pointer-events-none transition-all"
                aria-label="Trang sau"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* DRAWER / MODAL: THÊM & SỬA TƯƠNG TÁC */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-8 bg-black/40 backdrop-blur-sm animate-in fade-in overflow-y-auto">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="interaction-drawer-title"
            className="w-full max-w-lg bg-white rounded-3xl p-6 border border-stone-200 shadow-2xl relative max-h-[90vh] overflow-y-auto"
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <h2 id="interaction-drawer-title" className="font-serif font-bold uppercase tracking-wide text-lg text-stone-900">
                {editingId ? "Chỉnh sửa tương tác" : "Thêm tương tác mới"}
              </h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-1 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitInteraction} className="mt-4 space-y-4">
              {formError && (
                <div role="alert" className="p-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl">
                  {formError}
                </div>
              )}

              {/* 1. NGƯỜI LIÊN QUAN (MULTI-SELECT COMBOBOX) */}
              <div>
                <label className="text-xs font-semibold text-stone-700 block mb-1.5">
                  Người thân liên quan *
                </label>
                <div className="relative">
                  {/* Selected Chips Box */}
                  <div
                    onClick={() => setRelDropdownOpen(true)}
                    className="min-h-[42px] p-2 rounded-xl border border-stone-200 bg-stone-50/50 flex flex-wrap items-center gap-1.5 cursor-text focus-within:ring-2 focus-within:ring-terracotta/40 focus-within:bg-white focus-within:border-transparent transition-all"
                  >
                    {formRelativeIds.map((id) => {
                      const rel = relatives.find((r) => r.relativeId === id);
                      return (
                        <span
                          key={id}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-[#FDF2EE] text-[#c2410c] border border-terracotta/20"
                        >
                          {rel?.fullName || "Người thân"}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setFormRelativeIds((prev) => prev.filter((item) => item !== id));
                            }}
                            className="hover:text-rose-600 rounded-full"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      );
                    })}

                    <input
                      type="text"
                      value={relSearch}
                      onChange={(e) => {
                        setRelSearch(e.target.value);
                        setRelDropdownOpen(true);
                      }}
                      onFocus={() => setRelDropdownOpen(true)}
                      placeholder={formRelativeIds.length === 0 ? "Tìm & chọn người thân..." : ""}
                      className="flex-1 min-w-[120px] bg-transparent text-xs text-stone-800 placeholder-stone-400 focus:outline-none"
                    />
                  </div>

                  {/* Dropdown with max-h-40 overflow-y-auto to prevent clipping */}
                  {relDropdownOpen && (
                    <div className="absolute z-50 top-full mt-1.5 w-full bg-white rounded-xl shadow-xl border border-stone-200 max-h-40 overflow-y-auto p-1 animate-in fade-in">
                      {filteredRelatives.length === 0 ? (
                        <div className="p-2 text-xs text-stone-400 text-center">Không tìm thấy người thân</div>
                      ) : (
                        filteredRelatives.map((r) => {
                          const isSelected = formRelativeIds.includes(r.relativeId);
                          return (
                            <button
                              key={r.relativeId}
                              type="button"
                              onClick={() => {
                                if (isSelected) {
                                  setFormRelativeIds((prev) => prev.filter((id) => id !== r.relativeId));
                                } else {
                                  setFormRelativeIds((prev) => [...prev, r.relativeId]);
                                }
                                setRelSearch("");
                              }}
                              className={`w-full text-left px-3 py-2 text-xs rounded-lg flex items-center justify-between transition-colors ${
                                isSelected ? "bg-[#FDF2EE] text-[#c2410c] font-medium" : "text-stone-700 hover:bg-stone-50"
                              }`}
                            >
                              <span>
                                {r.fullName} {r.nickname ? `(${r.nickname})` : ""}
                              </span>
                              {isSelected && <span className="text-[10px] text-[#c2410c]">✓ Đã chọn</span>}
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* 2. THỜI GIAN TƯƠNG TÁC */}
              <div>
                <label className="text-xs font-semibold text-stone-700 block mb-1.5">
                  Thời gian tương tác *
                </label>
                <input
                  type="datetime-local"
                  value={formOccurredAt}
                  onChange={(e) => setFormOccurredAt(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-stone-200 bg-white focus:outline-none focus:ring-2 focus:ring-terracotta/40 text-stone-800"
                />
              </div>

              {/* 3. TABS CO GIÃN: TỰ DO vs GẮN VỚI SỰ KIỆN */}
              <div>
                <div className="flex rounded-xl bg-stone-100 p-1 text-xs font-medium mb-3">
                  <button
                    type="button"
                    onClick={() => setFormContextMode("CUSTOM")}
                    className={`flex-1 py-1.5 text-center rounded-lg transition-all ${
                      formContextMode === "CUSTOM"
                        ? "bg-white text-stone-900 shadow-sm font-semibold"
                        : "text-stone-500 hover:text-stone-900"
                    }`}
                  >
                    Tương tác tự do
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormContextMode("EVENT")}
                    className={`flex-1 py-1.5 text-center rounded-lg transition-all ${
                      formContextMode === "EVENT"
                        ? "bg-white text-stone-900 shadow-sm font-semibold"
                        : "text-stone-500 hover:text-stone-900"
                    }`}
                  >
                    Gắn với Sự kiện/Dịp lễ
                  </button>
                </div>

                {/* Smooth transition container */}
                <div className="transition-[height] duration-300 overflow-hidden">
                  {formContextMode === "CUSTOM" ? (
                    <div>
                      <label className="text-xs font-semibold text-stone-700 block mb-1.5">
                        Chọn kiểu tương tác
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {types.map((t) => {
                          const active = formTypeId === t.typeId;
                          return (
                            <button
                              key={t.typeId}
                              type="button"
                              onClick={() => setFormTypeId(t.typeId)}
                              className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 transition-all ${
                                active
                                  ? "border-terracotta bg-[#FDF2EE] text-[#c2410c] font-medium shadow-sm"
                                  : "border-stone-200 bg-white text-stone-700 hover:border-stone-300"
                              }`}
                            >
                              <DynamicIcon name={t.icon} className="w-4 h-4 shrink-0" />
                              <span className="truncate">{t.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="text-xs font-semibold text-stone-700 block mb-1.5">
                        Chọn sự kiện / dịp lễ *
                      </label>
                      {events.length === 0 ? (
                        <p className="text-xs text-stone-400 italic">Chưa có sự kiện nào trong tài khoản.</p>
                      ) : (
                        <select
                          value={formEventId}
                          onChange={(e) => setFormEventId(e.target.value)}
                          className="w-full px-3 py-2 text-xs rounded-xl border border-stone-200 bg-white focus:outline-none focus:ring-2 focus:ring-terracotta/40 text-stone-800"
                        >
                          {events.map((ev) => (
                            <option key={ev.eventId} value={ev.eventId}>
                              {ev.title} ({formatEventDateLabel(ev.date)})
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* 4. GHI CHÚ TƯƠNG TÁC */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-stone-700">
                    Nội dung ghi chú *
                  </label>
                  <span
                    className={`text-[10px] ${
                      formNote.length > 2000 ? "text-rose-600 font-bold" : "text-stone-400"
                    }`}
                  >
                    {formNote.length} / 2000
                  </span>
                </div>
                <textarea
                  rows={4}
                  value={formNote}
                  onChange={(e) => setFormNote(e.target.value)}
                  placeholder="Ghi lại chi tiết cuộc trò chuyện, địa điểm, cảm xúc hoặc những điều cần lưu ý..."
                  className="w-full p-3 text-xs md:text-sm rounded-xl border border-stone-200 bg-white focus:outline-none focus:ring-2 focus:ring-terracotta/40 text-stone-800 placeholder-stone-400 leading-relaxed"
                />
              </div>

              {!editingId && <ActivityPlaceField value={placeChoice} onChange={setPlaceChoice} disabled={submitting} prefill onReady={setPlaceReady} eventSource={formContextMode === "EVENT" ? sourceEvent : undefined} />}
              {editingId && <p className="text-xs">Địa điểm đã lưu được giữ nguyên. Dùng nút Gắn / gỡ địa điểm trên thẻ tương tác để thay đổi riêng địa điểm.</p>}
              {/* Form Actions */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-stone-600 hover:text-stone-900 transition-colors"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={submitting || (!editingId && !placeReady)}
                  className="px-5 py-2.5 rounded-xl text-xs font-medium text-white bg-terracotta hover:bg-[#ea6a30] transition-all shadow-sm disabled:opacity-50"
                >
                  {submitting ? "Đang lưu..." : editingId ? "Cập nhật" : "Lưu tương tác"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: QUẢN LÝ KIỂU TƯƠNG TÁC */}
      {typesModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="type-modal-title"
            className="w-full max-w-lg bg-white rounded-3xl p-6 border border-stone-200 shadow-2xl relative max-h-[85vh] overflow-y-auto"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <h2 id="type-modal-title" className="font-serif font-bold uppercase tracking-wide text-lg text-stone-900 flex items-center gap-2">
                <Settings className="w-5 h-5 text-stone-500" />
                Quản lý kiểu tương tác
              </h2>
              <button
                type="button"
                onClick={() => setTypesModalOpen(false)}
                className="p-1 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {typeModalError && (
              <div role="alert" className="mt-3 p-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl">
                {typeModalError}
              </div>
            )}

            {/* List Current Types */}
            <div className="mt-4 space-y-2">
              <label className="text-xs font-semibold text-stone-700 block">
                Danh sách kiểu hiện tại ({types.length})
              </label>
              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {types.map((t) => {
                  const isEditingThis = editingTypeId === t.typeId;
                  if (isEditingThis) {
                    return (
                      <div
                        key={t.typeId}
                        className="p-2.5 rounded-xl border border-terracotta/40 bg-[#FDF2EE]/40 flex flex-col gap-2"
                      >
                        <div className="space-y-2 w-full">
                          <input
                            type="text"
                            value={editTypeName}
                            onChange={(e) => setEditTypeName(e.target.value)}
                            placeholder="Tên kiểu tương tác"
                            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-stone-200 bg-white focus:outline-none focus:ring-2 focus:ring-terracotta/40"
                          />
                          <IconPickerPopover
                            label="Icon"
                            optional={true}
                            value={editTypeIcon}
                            onChange={(ic) => setEditTypeIcon(ic)}
                            placement="bottom"
                          />
                        </div>
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingTypeId(null)}
                            className="px-2.5 py-1 text-xs text-stone-500 hover:text-stone-800"
                          >
                            Hủy
                          </button>
                          <button
                            type="button"
                            disabled={typeModalLoading}
                            onClick={() => handleUpdateType(t.typeId)}
                            className="px-3 py-1 text-xs bg-terracotta text-white rounded-lg hover:bg-[#ea6a30]"
                          >
                            Lưu
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={t.typeId}
                      className="p-2.5 rounded-xl border border-stone-200/70 bg-stone-50/50 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5 truncate">
                        <span className="p-1.5 rounded-lg bg-white border border-stone-200 text-[#c2410c]">
                          <DynamicIcon name={t.icon} className="w-3.5 h-3.5" />
                        </span>
                        <span className="font-medium text-stone-800 truncate">{t.name}</span>
                        {t.isSystem && (
                          <span className="text-[10px] text-stone-400 bg-stone-200/60 px-1.5 py-0.5 rounded">
                            Mặc định
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTypeId(t.typeId);
                            setEditTypeName(t.name);
                            setEditTypeIcon(t.icon);
                          }}
                          className="p-1 text-stone-400 hover:text-stone-700"
                          title="Sửa"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={typeModalLoading}
                          onClick={() => handleDeleteType(t.typeId)}
                          className="p-1 text-stone-400 hover:text-rose-600"
                          title="Xóa"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Form Add New Type */}
            <form onSubmit={handleAddType} className="mt-5 pt-4 border-t border-stone-100 space-y-3">
              <label className="text-xs font-bold uppercase tracking-wide text-stone-800 block">Thêm kiểu tương tác mới</label>
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-stone-700 block mb-1">
                    Tên kiểu tương tác <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newTypeName}
                    onChange={(e) => setNewTypeName(e.target.value)}
                    placeholder="Tên kiểu (VD: Xem phim, Chạy bộ...)"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-stone-200 bg-white focus:outline-none focus:ring-2 focus:ring-terracotta/40 text-stone-800"
                  />
                </div>

                <IconPickerPopover
                  label="Icon"
                  optional={true}
                  value={newTypeIcon}
                  onChange={(ic) => setNewTypeIcon(ic)}
                  placement="top"
                />

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={typeModalLoading}
                    className="px-4 py-2 text-xs font-medium text-white bg-terracotta hover:bg-[#ea6a30] rounded-xl transition-all shrink-0 disabled:opacity-50 shadow-sm"
                  >
                    Thêm kiểu tương tác
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE INTERACTION MODAL */}
      {deleteTargetId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-delete-title"
            className="w-full max-w-sm bg-white rounded-3xl p-6 border border-stone-200 shadow-2xl relative text-center"
          >
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-3">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 id="confirm-delete-title" className="font-serif font-bold uppercase tracking-wide text-base text-stone-900 mb-1">
              Xóa ghi chú tương tác?
            </h3>
            <p className="text-xs text-stone-500 mb-5 leading-relaxed">
              Hành động này không thể hoàn tác. Ghi chú tương tác sẽ bị xóa vĩnh viễn khỏi dòng thời gian.
            </p>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setDeleteTargetId(null)}
                className="px-4 py-2 text-xs font-medium text-stone-600 hover:text-stone-900 transition-colors"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDeleteInteraction}
                className="px-5 py-2.5 rounded-xl text-xs font-medium text-white bg-rose-600 hover:bg-rose-700 transition-all shadow-sm disabled:opacity-50"
              >
                {deleting ? "Đang xóa..." : "Xác nhận xóa"}
              </button>
            </div>
          </div>
        </div>
      )}
      {placeTarget && <PlaceAttachDialog target={placeTarget} onClose={() => setPlaceTarget(null)} onSaved={() => { void fetchInteractions(); }} />}
    </div>
  );
}
