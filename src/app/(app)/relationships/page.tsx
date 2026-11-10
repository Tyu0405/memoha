"use client";

import { useTour, TourSampleProfile } from "../../../components/onboarding-tour/index.ts";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, useMemo, type FormEvent } from "react";
import {
  Heart,
  Users,
  Search,
  Plus,
  X,
  Pencil,
  Trash2,
  ChevronRight,
  ArrowLeft,
  FileText,
  Coffee,
  Sparkles,
  Calendar,
  AlertTriangle,
  Check,
} from "lucide-react";
import type { Relative, RelativeInput, RelationshipGroupItem } from "../../../features/relationships/types.ts";
import type { RelativeTag, TagType } from "../../../features/relationships/tags.ts";
import { getInitials } from "../../../features/dashboard/home-helpers.ts";
import { getSolarMonthDays, toVnDateString } from "../../../features/calendar/occurrence.ts";
import { GreetingStudioModal } from "../../../components/greetings/greeting-studio-modal.tsx";
import { GiftFinderQuizModal } from "../../../components/relationships/gift-finder-quiz-modal.tsx";

function removeVietnameseTones(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

type BirthdayError = { field: "birthdayDate"; message: string };

function validateSolarBirthday(day: string, month: string, year: string): BirthdayError | null {
  if (!day) return { field: "birthdayDate", message: "Vui lòng nhập đủ ngày/tháng/năm (dd/mm/yyyy)." };
  if (!month) return { field: "birthdayDate", message: "Vui lòng nhập đủ ngày/tháng/năm (dd/mm/yyyy)." };
  if (!year) return { field: "birthdayDate", message: "Vui lòng nhập năm sinh để đủ ngày, tháng, năm." };
  const y = Number(year), m = Number(month), d = Number(day);
  if (!/^\d{1,4}$/.test(year) || !Number.isInteger(y) || y < 1 || y > 9999) {
    return { field: "birthdayDate", message: "Năm sinh phải là số nguyên từ 1 đến 9999." };
  }
  if (!/^\d{1,2}$/.test(month) || !Number.isInteger(m) || m < 1 || m > 12) {
    return { field: "birthdayDate", message: "Tháng sinh phải từ 1 đến 12." };
  }
  if (!/^\d{1,2}$/.test(day) || !Number.isInteger(d) || d < 1 || d > getSolarMonthDays(y, m)) {
    return { field: "birthdayDate", message: "Ngày sinh không hợp lệ với tháng và năm đã chọn." };
  }
  const birthday = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  if (birthday > toVnDateString(new Date())) {
    return { field: "birthdayDate", message: "Ngày sinh không được sau hôm nay theo giờ Việt Nam." };
  }
  return null;
}

function RelationshipsPageContent() {
  const searchParams = useSearchParams();
  const queryRelativeId = searchParams.get("id") || "";
  const queryNew = searchParams.get("new") || "";

  const [relatives, setRelatives] = useState<Relative[]>([]);
  const [groups, setGroups] = useState<RelationshipGroupItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGroupName, setSelectedGroupName] = useState<string>("");
  const [activeRelativeId, setActiveRelativeId] = useState<string | null>(null);

  // EXP-01: Greeting Studio & Gift Finder Quiz modals
  const [greetingModalOpen, setGreetingModalOpen] = useState(false);
  const [greetingTargetRelative, setGreetingTargetRelative] = useState<{ id: string; fullName: string; nickname?: string } | null>(null);
  const [quizModalOpen, setQuizModalOpen] = useState(false);
  const [quizTargetRelative, setQuizTargetRelative] = useState<{ id: string; fullName: string } | null>(null);

  // Tags for active relative
  const [activeTags, setActiveTags] = useState<RelativeTag[]>([]);
  const [tagsLoading, setTagsLoading] = useState(false);

  // Mobile navigation drilldown
  const [mobileView, setMobileView] = useState<"list" | "detail">("list");
  const { active: isTourActive, stepIndex: tourStepIndex } = useTour();
  const isDetailViewMobile = (isTourActive && tourStepIndex >= 4 && tourStepIndex <= 6) || mobileView === "detail";

  // Modals
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingRelative, setEditingRelative] = useState<Relative | null>(null);

  // Group modal management states
  const [newGroupName, setNewGroupName] = useState("");
  const [groupError, setGroupError] = useState("");
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [editingGroupName, setEditingGroupName] = useState("");
  const [deleteBlockedMessage, setDeleteBlockedMessage] = useState<string | null>(null);
  const [deleteConfirmGroup, setDeleteConfirmGroup] = useState<RelationshipGroupItem | null>(null);

  // Relative form states
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  // Tag creation in detail pane
  const [showTagForm, setShowTagForm] = useState(false);
  const [tagType, setTagType] = useState<TagType>("LIKE");
  const [tagText, setTagText] = useState("");
  const [tagSubmitting, setTagSubmitting] = useState(false);

  // Modal: birthday + tags (optional fields)
  type ModalTag = { tagId?: string; tagType: TagType; tagText: string };
  const [birthEnabled, setBirthEnabled] = useState(false);
  const [birthdayDirty, setBirthdayDirty] = useState(false);
  const [birthText, setBirthText] = useState("");
  const [birthdayError, setBirthdayError] = useState<BirthdayError | null>(null);
  const [modalTags, setModalTags] = useState<ModalTag[]>([]);
  const [originalTags, setOriginalTags] = useState<RelativeTag[]>([]);
  const [modalTagType, setModalTagType] = useState<TagType>("LIKE");
  const [modalTagText, setModalTagText] = useState("");

  function addModalTag() {
    const text = modalTagText.trim();
    if (!text) return;
    const key = text.toLowerCase().replace(/\s+/g, " ");
    const dup = modalTags.some(
      t => t.tagType === modalTagType && t.tagText.toLowerCase().replace(/\s+/g, " ") === key
    );
    if (!dup) setModalTags(prev => [...prev, { tagType: modalTagType, tagText: text }]);
    setModalTagText("");
  }

  async function loadActiveTags(relativeId: string) {
    try {
      const res = await fetch(`/api/relatives/${relativeId}/tags`);
      const data = res.ok ? await res.json() : { items: [] };
      setActiveTags(data.items || []);
    } catch {
      // ignore
    }
  }

  // Prefill modal fields whenever it opens
  useEffect(() => {
    if (!showAddModal) return;
    setModalTagType("LIKE");
    setModalTagText("");
    setOriginalTags([]);
    setModalTags([]);
    const r = editingRelative;
    resetBirthday();
    if (!r) return;
    let cancelled = false;
    fetch(`/api/relatives/${r.relativeId}/tags`)
      .then(res => (res.ok ? res.json() : { items: [] }))
      .then(data => {
        if (cancelled) return;
        const items: RelativeTag[] = data.items || [];
        setOriginalTags(items);
        setModalTags(items.map(t => ({ tagId: t.tagId, tagType: t.tagType, tagText: t.tagText })));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showAddModal, editingRelative]);

  function resetBirthday() {
    const r = editingRelative;
    const solar = r?.birthdayCalendar === "SOLAR";
    setBirthEnabled(solar);
    setBirthText(solar && r.solarDay && r.solarMonth
      ? `${String(r.solarDay).padStart(2, "0")}/${String(r.solarMonth).padStart(2, "0")}/${r.solarYear ? String(r.solarYear).padStart(4, "0") : ""}`
      : "");
    setBirthdayDirty(false);
    setBirthdayError(null);
  }

  useEffect(() => {
    if (birthdayError) document.getElementById(birthdayError.field)?.focus();
  }, [birthdayError]);

  const preservedLunarBirthday = editingRelative?.birthdayCalendar === "LUNAR" && !birthdayDirty;

  // Toast notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  function showToast(msg: string) {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(prev => (prev === msg ? null : prev));
    }, 3000);
  }

  // Load groups
  async function loadGroups() {
    try {
      const res = await fetch("/api/relationship-groups");
      if (res.ok) {
        const data = await res.json();
        setGroups(data.items || []);
      }
    } catch {
      // ignore
    }
  }

  // Load relatives
  async function loadRelatives() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/relatives");
      if (res.ok) {
        const data = await res.json();
        const items: Relative[] = data.items || [];
        setRelatives(items);
        if (items.length > 0) {
          setActiveRelativeId(prev => prev ?? items[0].relativeId);
        }
      } else {
        setError("Không thể tải danh sách người thân. Vui lòng kiểm tra kết nối.");
      }
    } catch {
      setError("Không thể tải danh sách người thân. Vui lòng kiểm tra kết nối.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadGroups();
    void loadRelatives();
  }, []);

  useEffect(() => {
    if (queryNew === "1") {
      setEditingRelative(null);
      setFormError("");
      setShowAddModal(true);
    }
  }, [queryNew]);

  useEffect(() => {
    if (queryRelativeId && relatives.some(r => r.relativeId === queryRelativeId)) {
      setActiveRelativeId(queryRelativeId);
      setMobileView("detail");
    }
  }, [queryRelativeId, relatives]);

  // Filtered relatives: by selected group and search query
  const filteredRelatives = useMemo(() => {
    return relatives.filter(r => {
      // Group filter
      if (selectedGroupName && r.relationshipGroup !== selectedGroupName) {
        return false;
      }
      // Search filter (accent-insensitive)
      if (searchQuery.trim()) {
        const q = removeVietnameseTones(searchQuery.trim());
        const nameMatch = removeVietnameseTones(r.fullName).includes(q);
        const nickMatch = r.nickname ? removeVietnameseTones(r.nickname).includes(q) : false;
        if (!nameMatch && !nickMatch) return false;
      }
      return true;
    });
  }, [relatives, selectedGroupName, searchQuery]);

  // Keep activeRelative updated
  const activeRelative = useMemo(() => {
    if (filteredRelatives.length === 0) return null;
    if (activeRelativeId) {
      const match = filteredRelatives.find(r => r.relativeId === activeRelativeId);
      if (match) return match;
    }
    return filteredRelatives[0] || null;
  }, [filteredRelatives, activeRelativeId]);

  // Load tags for active relative
  useEffect(() => {
    if (!activeRelative?.relativeId) {
      setActiveTags([]);
      return;
    }
    let cancelled = false;
    setTagsLoading(true);
    fetch(`/api/relatives/${activeRelative.relativeId}/tags`)
      .then(res => (res.ok ? res.json() : { items: [] }))
      .then(data => {
        if (!cancelled) setActiveTags(data.items || []);
      })
      .catch(() => {
        if (!cancelled) setActiveTags([]);
      })
      .finally(() => {
        if (!cancelled) setTagsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeRelative?.relativeId]);

  // Handle Relative Create/Edit
  async function handleSaveRelative(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormSubmitting(true);
    setFormError("");

    const form = e.currentTarget;
    const formData = new FormData(form);
    const fullName = String(formData.get("fullName") || "").trim();
    const nickname = String(formData.get("nickname") || "").trim() || null;
    const relationshipGroup = String(formData.get("relationshipGroup") || "");
    const privateNote = String(formData.get("privateNote") || "").trim() || null;

    if (!fullName) {
      setFormError("Tên người thân không được để trống.");
      setFormSubmitting(false);
      return;
    }

    if (!relationshipGroup) {
      setFormError("Vui lòng chọn nhóm quan hệ.");
      setFormSubmitting(false);
      return;
    }

    const payload: RelativeInput = {
      fullName,
      nickname,
      relationshipGroup,
      privateNote,
    };

    // Omit untouched birthdays so legacy SOLAR/LUNAR data stays unchanged.
    if (!editingRelative || birthdayDirty) {
      if (!birthEnabled) {
        Object.assign(payload, {
          birthdayCalendar: null,
          solarYear: null,
          solarDay: null,
          solarMonth: null,
          lunarDay: null,
          lunarMonth: null,
          lunarIsLeapMonth: null,
        });
      } else {
        const [birthDay = "", birthMonth = "", birthYear = ""] = birthText.trim().split("/");
        const validationError = /^\d{2}\/\d{2}\/\d{4}$/.test(birthText.trim())
          ? validateSolarBirthday(birthDay, birthMonth, birthYear)
          : { field: "birthdayDate" as const, message: "Vui lòng nhập đủ ngày/tháng/năm (dd/mm/yyyy)." };
        if (validationError) {
          setBirthdayError(validationError);
          setFormSubmitting(false);
          return;
        }
        Object.assign(payload, {
          birthdayCalendar: "SOLAR",
          solarYear: Number(birthYear),
          solarDay: Number(birthDay),
          solarMonth: Number(birthMonth),
          lunarDay: null,
          lunarMonth: null,
          lunarIsLeapMonth: null,
        });
      }
    }

    try {
      const url = editingRelative ? `/api/relatives/${editingRelative.relativeId}` : "/api/relatives";
      const method = editingRelative ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json();
        const message = data.message || "Không thể lưu hồ sơ.";
        setFormError(message);
        if (res.status === 400 && birthEnabled && /ngày sinh|năm sinh|dương lịch|birthday/i.test(message)) {
          setBirthdayError({ field: "birthdayDate", message });
        }
        return;
      }

      const saved: Relative = await res.json();

      // Đồng bộ thẻ Sở thích / Kiêng kỵ
      let tagFailed = false;
      const keptIds = new Set(modalTags.filter(t => t.tagId).map(t => t.tagId as string));
      for (const orig of originalTags) {
        if (keptIds.has(orig.tagId)) continue;
        try {
          const r = await fetch(`/api/relatives/${saved.relativeId}/tags/${orig.tagId}`, { method: "DELETE" });
          if (!r.ok) tagFailed = true;
        } catch {
          tagFailed = true;
        }
      }
      for (const t of modalTags) {
        if (t.tagId) continue;
        try {
          const r = await fetch(`/api/relatives/${saved.relativeId}/tags`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ type: t.tagType, text: t.tagText }),
          });
          if (!r.ok) tagFailed = true;
        } catch {
          tagFailed = true;
        }
      }

      setShowAddModal(false);
      setEditingRelative(null);
      form.reset();
      showToast(
        tagFailed
          ? "Đã lưu hồ sơ, nhưng một số thẻ chưa lưu được. Bạn có thể thử lại ở nút Chỉnh sửa."
          : editingRelative
          ? "Đã cập nhật hồ sơ thành công."
          : "Đã thêm mối quan hệ vào khu vườn."
      );
      await loadRelatives();
      await loadGroups();
      setActiveRelativeId(saved.relativeId);
      await loadActiveTags(saved.relativeId);
    } catch {
      setFormError("Lỗi kết nối máy chủ khi lưu hồ sơ.");
    } finally {
      setFormSubmitting(false);
    }
  }

  // Handle Relative Delete
  async function handleDeleteRelative(relativeId: string) {
    if (!confirm("Bạn có chắc chắn muốn xóa hồ sơ này? Hành động này không thể hoàn tác.")) {
      return;
    }
    try {
      const res = await fetch(`/api/relatives/${relativeId}`, { method: "DELETE" });
      if (res.ok) {
        showToast("Đã xóa hồ sơ người thân.");
        if (activeRelativeId === relativeId) {
          setActiveRelativeId(null);
        }
        setMobileView("list");
        await loadRelatives();
        await loadGroups();
      } else {
        const data = await res.json();
        alert(data.message || "Không thể xóa hồ sơ.");
      }
    } catch {
      alert("Lỗi kết nối khi xóa hồ sơ.");
    }
  }

  // Handle Tag Add
  async function handleAddTag(e: FormEvent) {
    e.preventDefault();
    if (!tagText.trim() || !activeRelative) return;
    setTagSubmitting(true);
    try {
      const res = await fetch(`/api/relatives/${activeRelative.relativeId}/tags`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type: tagType, text: tagText.trim() }),
      });
      if (res.ok) {
        const created: RelativeTag = await res.json();
        setActiveTags(prev => [...prev, created]);
        setTagText("");
        setShowTagForm(false);
      } else {
        const data = await res.json();
        alert(data.message || "Không thể thêm thẻ.");
      }
    } catch {
      alert("Lỗi kết nối khi thêm thẻ.");
    } finally {
      setTagSubmitting(false);
    }
  }

  // Handle Tag Remove
  async function handleRemoveTag(tagId: string) {
    try {
      const res = await fetch(`/api/relatives/${activeRelative?.relativeId}/tags/${tagId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setActiveTags(prev => prev.filter(t => t.tagId !== tagId));
      }
    } catch {
      // ignore
    }
  }

  // Group Modal: Add Group
  async function handleCreateGroup(e: FormEvent) {
    e.preventDefault();
    const trimmed = newGroupName.trim();
    if (!trimmed) {
      setGroupError("Tên nhóm không được để trống.");
      return;
    }
    setGroupError("");

    try {
      const res = await fetch("/api/relationship-groups", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });

      if (!res.ok) {
        const data = await res.json();
        setGroupError(data.message || "Không thể tạo nhóm.");
        return;
      }

      setNewGroupName("");
      showToast(`Đã tạo nhóm '${trimmed}'.`);
      await loadGroups();
    } catch {
      setGroupError("Lỗi kết nối máy chủ khi tạo nhóm.");
    }
  }

  // Group Modal: Rename Group
  async function handleUpdateGroup(groupId: string) {
    const trimmed = editingGroupName.trim();
    if (!trimmed) {
      setGroupError("Tên nhóm không được để trống.");
      return;
    }
    setGroupError("");

    try {
      const res = await fetch(`/api/relationship-groups/${groupId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });

      if (!res.ok) {
        const data = await res.json();
        setGroupError(data.message || "Không thể cập nhật tên nhóm.");
        return;
      }

      setEditingGroupId(null);
      setEditingGroupName("");
      showToast(`Đã đổi tên nhóm thành '${trimmed}'.`);
      await loadGroups();
      await loadRelatives();
    } catch {
      setGroupError("Lỗi kết nối khi đổi tên nhóm.");
    }
  }

  // Group Modal: Delete Group Click
  function requestDeleteGroup(group: RelationshipGroupItem) {
    setGroupError("");
    if (group.relativesCount > 0) {
      // GRP-DECISION-01: Block deleting group with relatives
      setDeleteBlockedMessage(`Không thể xóa nhóm đang có ${group.relativesCount} người thân. Vui lòng chuyển những người này sang nhóm khác trước khi xóa.`);
    } else {
      // GRP-DECISION-02: Confirm deleting empty group
      setDeleteConfirmGroup(group);
    }
  }

  // Confirm delete empty group
  async function confirmDeleteGroup() {
    if (!deleteConfirmGroup) return;
    const target = deleteConfirmGroup;
    setDeleteConfirmGroup(null);
    try {
      const res = await fetch(`/api/relationship-groups/${target.groupId}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json();
        setGroupError(data.message || "Không thể xóa nhóm.");
        return;
      }

      showToast(`Đã xóa nhóm '${target.name}'.`);
      if (selectedGroupName === target.name) {
        setSelectedGroupName("");
      }
      await loadGroups();
      await loadRelatives();
    } catch {
      setGroupError("Lỗi kết nối khi xóa nhóm.");
    }
  }

  const likeTags = activeTags.filter(t => t.tagType === "LIKE");
  const tabooTags = activeTags.filter(t => t.tagType === "TABOO");

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 rounded-2xl bg-foreground text-background px-4 py-3 shadow-lg text-sm flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
          <Check className="h-4 w-4 text-primary" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Heart className="h-6 w-6 text-primary" aria-hidden="true" />
            <h1 className="text-2xl md:text-3xl font-heading font-semibold text-foreground">
              Mối quan hệ <span className="text-sm font-normal text-muted-foreground ml-1">· Những mối thân thương</span>
            </h1>
            <span
              className="inline-flex items-center justify-center rounded-full bg-primary-soft text-primary px-2.5 py-0.5 text-xs font-semibold"
              aria-label={`${relatives.length} người thân`}
            >
              {relatives.length}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Lưu giữ những điều quý giá về những người bạn thương yêu.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Nhóm quan hệ Button */}
          <button
            type="button"
            data-tour="rel-groups-manage"
            onClick={() => {
              setGroupError("");
              setDeleteBlockedMessage(null);
              setDeleteConfirmGroup(null);
              setShowGroupModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-background hover:bg-card px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors shadow-xs"
          >
            <Users className="h-3.5 w-3.5 text-primary" />
            Nhóm quan hệ
          </button>

          {/* Thêm mối quan hệ Button */}
          <button
            type="button"
            data-tour="rel-add-btn"
            onClick={() => {
              setEditingRelative(null);
              setFormError("");
              setShowAddModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-1.5 text-xs font-medium transition-colors shadow-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            Thêm mối quan hệ
          </button>
        </div>
      </header>

      {/* Group Filters Navigation */}
      <nav aria-label="Bộ lọc nhóm" className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        <button
          type="button"
          onClick={() => setSelectedGroupName("")}
          aria-pressed={selectedGroupName === "" ? "true" : "false"}
          className={`rounded-full px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
            selectedGroupName === ""
              ? "bg-primary text-primary-foreground"
              : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
          }`}
        >
          Tất cả
        </button>
        {groups.map(g => (
          <button
            key={g.groupId}
            type="button"
            onClick={() => setSelectedGroupName(g.name)}
            aria-pressed={selectedGroupName === g.name ? "true" : "false"}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
              selectedGroupName === g.name
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
            }`}
          >
            {g.name}
          </button>
        ))}
      </nav>

      {/* Error state */}
      {error && (
        <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-6 text-center">
          <AlertTriangle className="h-8 w-8 text-destructive mx-auto mb-2" />
          <p className="text-sm font-medium text-destructive mb-3">{error}</p>
          <button
            type="button"
            onClick={() => {
              void loadRelatives();
              void loadGroups();
            }}
            className="rounded-full bg-primary text-primary-foreground px-4 py-1.5 text-xs font-medium"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* Master-Detail Layout */}
      {!error && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column (Master List) */}
          <div
            className={`lg:col-span-5 space-y-3 ${
              mobileView === "detail" ? "hidden lg:block" : "block"
            }`}
          >
            {/* Search Box */}
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Tìm mối quan hệ..."
                className="w-full rounded-2xl bg-background border border-border/70 pl-9 pr-4 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-primary/30"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Loading Skeleton */}
            {loading && (
              <div className="space-y-2">
                {[1, 2, 3, 4].map(i => (
                  <div
                    key={i}
                    className="h-16 rounded-2xl bg-card/60 border border-border/40 animate-pulse p-3 flex items-center gap-3"
                  >
                    <div className="h-10 w-10 rounded-full bg-muted" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3.5 w-28 bg-muted rounded-md" />
                      <div className="h-2.5 w-20 bg-muted rounded-md" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Empty search result */}
            {!loading && searchQuery.trim() && filteredRelatives.length === 0 && (
              <div className="rounded-2xl border border-dashed border-border p-6 text-center text-muted-foreground text-sm">
                Không tìm thấy người thân phù hợp với &apos;{searchQuery}&apos;.
              </div>
            )}

            {/* Empty relatives list */}
            {!loading && relatives.length === 0 && (
              <div className="rounded-3xl border border-dashed border-border p-8 text-center space-y-3">
                <p className="text-sm text-muted-foreground">
                  Chưa có mối quan hệ nào trong khu vườn của bạn.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingRelative(null);
                    setShowAddModal(true);
                  }}
                  className="rounded-full bg-primary text-primary-foreground px-4 py-2 text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                  + Thêm mối quan hệ đầu tiên
                </button>
              </div>
            )}

            {/* Relatives List */}
            {!loading && filteredRelatives.length > 0 && (
              <div className="space-y-2">
                {filteredRelatives.map(r => {
                  const isActive = activeRelative?.relativeId === r.relativeId;
                  const initials = getInitials(r.fullName);
                  return (
                    <div
                      key={r.relativeId}
                      onClick={() => {
                        setActiveRelativeId(r.relativeId);
                        setMobileView("detail");
                      }}
                      className={`rounded-2xl p-3 transition-all cursor-pointer border flex items-center justify-between gap-3 ${
                        isActive
                          ? "bg-primary-soft border-primary/30 shadow-xs"
                          : "bg-background hover:bg-card border-border/40"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Avatar */}
                        <div
                          className={`h-10 w-10 shrink-0 rounded-full flex items-center justify-center font-bold text-xs select-none ${
                            isActive
                              ? "bg-primary text-primary-foreground ring-2 ring-primary/20"
                              : "bg-primary-soft text-primary"
                          }`}
                        >
                          <span className="sensitive-content memoha-sensitive">{initials}</span>
                        </div>

                        {/* Name & Subtitle */}
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveRelativeId(r.relativeId);
                              setMobileView("detail");
                            }}
                            className="text-left text-sm font-semibold text-foreground truncate block sensitive-content memoha-sensitive hover:text-primary transition-colors cursor-pointer"
                          >
                            {r.fullName}
                          </button>
                          <p className="text-xs text-muted-foreground truncate">
                            <span className="font-medium text-foreground/80">{r.relationshipGroup}</span>
                            {r.nickname ? (
                              <span>
                                {" "}· <span className="sensitive-content memoha-sensitive">{r.nickname}</span>
                              </span>
                            ) : null}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setGreetingTargetRelative({
                              id: r.relativeId,
                              fullName: r.fullName,
                              nickname: r.nickname || undefined,
                            });
                            setGreetingModalOpen(true);
                          }}
                          title="Viết lời chúc AI"
                          aria-label={`Viết lời chúc cho ${r.fullName}`}
                          className="p-1 rounded-full text-terracotta/80 hover:text-terracotta hover:bg-soft-orange/40 transition-colors"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                        </button>
                        <ChevronRight
                          className={`h-4 w-4 ${
                            isActive ? "text-primary" : "text-muted-foreground"
                          }`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Column (Detail Pane) */}
          <div
            className={`lg:col-span-7 ${
              !isDetailViewMobile ? "hidden lg:block" : "block"
            }`}
          >
            {/* Mobile Back Button */}
            <div className="lg:hidden mb-3">
              <button
                type="button"
                onClick={() => setMobileView("list")}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                ← Danh sách người thân
              </button>
            </div>

            {/* When no relative is selected / empty list */}
            {loading ? (
              <div className="rounded-3xl bg-card border border-border/50 p-6 md:p-8 space-y-6 shadow-soft animate-pulse">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="h-14 w-14 rounded-full bg-muted" />
                    <div className="space-y-2">
                      <div className="h-6 w-32 rounded bg-muted" />
                      <div className="h-4 w-20 rounded bg-muted" />
                    </div>
                  </div>
                </div>
                <div className="space-y-3 pt-4 border-t border-border/40">
                  <div className="h-4 w-40 rounded bg-muted" />
                  <div className="h-4 w-60 rounded bg-muted" />
                </div>
              </div>
            ) : !activeRelative ? (
              isTourActive ? (
                <TourSampleProfile />
              ) : (
                <div className="rounded-3xl bg-card/60 border border-border/50 p-10 text-center space-y-3">
                  <Heart className="h-10 w-10 text-muted-foreground/40 mx-auto" />
                  <p className="text-sm text-muted-foreground">
                    {searchQuery.trim()
                      ? "Chọn một người thân để xem chi tiết."
                      : "Chọn hoặc thêm người bạn thương để lưu giữ những điều quý giá."}
                  </p>
                </div>
              )
            ) : (
              <div className="rounded-3xl bg-card border border-border/50 p-6 md:p-8 space-y-6 shadow-soft">
                {/* Profile Header */}
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="h-14 w-14 shrink-0 rounded-full bg-primary-soft text-primary font-bold text-xl flex items-center justify-center select-none shadow-xs">
                      <span className="sensitive-content memoha-sensitive">
                        {getInitials(activeRelative.fullName)}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-xl md:text-2xl font-heading font-bold text-foreground sensitive-content memoha-sensitive">
                          {activeRelative.fullName}
                          {activeRelative.nickname && (
                            <span className="text-muted-foreground font-normal ml-1.5 text-base md:text-lg">
                              ({activeRelative.nickname})
                            </span>
                          )}
                        </h2>
                      </div>
                      <span className="inline-block mt-1 rounded-full bg-primary-soft text-primary px-3 py-0.5 text-xs font-medium">
                        {activeRelative.relationshipGroup}
                      </span>
                    </div>
                  </div>

                  {/* EXP-01: Viết lời chúc AI, Quiz 1 phút, Chỉnh sửa */}
                  <div data-tour="rel-greeting-quiz-actions" className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        setGreetingTargetRelative({
                          id: activeRelative.relativeId,
                          fullName: activeRelative.fullName,
                          nickname: activeRelative.nickname || undefined,
                        });
                        setGreetingModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-terracotta/40 bg-soft-orange/30 hover:bg-soft-orange/60 px-3 py-1.5 text-xs font-semibold text-terracotta transition-colors shadow-2xs cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-terracotta" />
                      Viết lời chúc AI
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setQuizTargetRelative({
                          id: activeRelative.relativeId,
                          fullName: activeRelative.fullName,
                        });
                        setQuizModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary-soft hover:bg-primary/20 px-3 py-1.5 text-xs font-semibold text-primary transition-colors shadow-2xs cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Trắc nghiệm 1 phút
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRelative(activeRelative);
                        setFormError("");
                        setShowAddModal(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-background hover:bg-card px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors shrink-0 shadow-xs cursor-pointer"
                    >
                      <Pencil className="h-3 w-3 text-muted-foreground" />
                      Chỉnh sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteRelative(activeRelative.relativeId)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-terracotta/30 bg-background hover:bg-terracotta/10 px-3.5 py-1.5 text-xs font-medium text-terracotta hover:text-destructive transition-colors shrink-0 shadow-xs cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Xóa hồ sơ
                    </button>
                  </div>
                </div>

                {/* STEP 5: Ngày sinh & Ghi chú riêng tư */}
                <div data-tour="rel-birthday-notes" className="space-y-4 rounded-2xl bg-stone-50/50 p-3.5 border border-border/40">
                {/* Ghi chú riêng tư */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-heading font-semibold text-foreground">
                    <FileText className="h-3.5 w-3.5 text-primary" />
                    Ghi chú riêng tư
                  </div>
                  <p className="text-sm text-foreground/80 leading-relaxed sensitive-content memoha-sensitive whitespace-pre-wrap">
                    {activeRelative.privateNote || "Chưa có ghi chú riêng tư."}
                  </p>
                </div>

                {/* Ngày sinh */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-heading font-semibold text-foreground">
                    <Calendar className="h-3.5 w-3.5 text-primary" />
                    Ngày sinh
                  </div>
                  <p className="text-sm text-foreground/80 sensitive-content memoha-sensitive">
                    {activeRelative.birthdayCalendar === "SOLAR" && activeRelative.solarDay && activeRelative.solarMonth
                      ? activeRelative.solarYear
                        ? `${String(activeRelative.solarDay).padStart(2, "0")}/${String(activeRelative.solarMonth).padStart(2, "0")}/${String(activeRelative.solarYear).padStart(4, "0")} (Dương lịch)`
                        : `Ngày ${activeRelative.solarDay} tháng ${activeRelative.solarMonth} (Dương lịch — chưa có năm)`
                      : activeRelative.lunarDay && activeRelative.lunarMonth
                      ? `Ngày ${activeRelative.lunarDay} tháng ${activeRelative.lunarMonth} (Âm lịch${
                          activeRelative.lunarIsLeapMonth ? " - Nhuận" : ""
                        })`
                      : "Chưa cập nhật ngày sinh."}
                  </p>
                </div>

                </div>

                {/* STEP 6: Sở thích & Kiêng kỵ */}
                <div data-tour="rel-likes-taboos" className="space-y-4 rounded-2xl bg-stone-50/50 p-3.5 border border-border/40">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-heading font-semibold text-foreground">
                      Sở thích & Kiêng kỵ
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowTagForm(prev => !prev)}
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      {showTagForm ? "Đóng form" : "+ Thêm mới"}
                    </button>
                  </div>

                  {/* Inline Tag Form */}
                  {showTagForm && (
                    <form onSubmit={handleAddTag} className="rounded-2xl bg-muted/50 p-3 space-y-2 border border-border/40">
                      <div className="flex gap-2">
                        <select
                          value={tagType}
                          onChange={e => setTagType(e.target.value as TagType)}
                          aria-label="Loại thẻ"
                          className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs text-foreground"
                        >
                          <option value="LIKE">Sở thích</option>
                          <option value="TABOO">Điều kiêng kỵ</option>
                        </select>
                        <input
                          type="text"
                          value={tagText}
                          onChange={e => setTagText(e.target.value)}
                          placeholder="Nội dung thẻ..."
                          aria-label="Nội dung thẻ"
                          className="flex-1 rounded-xl border border-border bg-background px-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-hidden"
                        />
                        <button
                          type="submit"
                          disabled={tagSubmitting || !tagText.trim()}
                          className="rounded-xl bg-primary text-primary-foreground px-3 py-1.5 text-xs font-medium disabled:opacity-50"
                        >
                          + Thêm thẻ
                        </button>
                      </div>
                    </form>
                  )}

                  {/* EXP-01 Phân hệ 3: Gợi ý trắc nghiệm nếu chưa có sở thích */}
                  {tabooTags.length === 0 && likeTags.length === 0 && (
                    <div className="rounded-2xl border border-dashed border-amber-300 bg-amber-50/70 p-3.5 text-xs text-amber-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-espresso">Hồ sơ chưa có sở thích rõ ràng</p>
                        <p className="text-[11px] text-stone-600 mt-0.5">
                          Khảo sát nhanh 1 phút để AI xác định gu và gợi ý món quà tinh tế nhất.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setQuizTargetRelative({
                            id: activeRelative.relativeId,
                            fullName: activeRelative.fullName,
                          });
                          setQuizModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-terracotta text-white px-3 py-1.5 font-bold hover:bg-terracotta/90 transition shadow-2xs whitespace-nowrap cursor-pointer text-xs"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Trắc nghiệm chọn quà 1 phút
                      </button>
                    </div>
                  )}

                  {/* Điều kiêng kỵ */}
                  <div role="region" aria-label="Điều kiêng kỵ (TABOO)" className="space-y-1.5">
                    <span className="text-xs font-semibold text-terracotta">
                      Điều kiêng kỵ
                    </span>
                    {tabooTags.length === 0 ? (
                      <p className="text-xs text-muted-foreground italic">
                        Chưa có điều kiêng kỵ nào.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {tabooTags.map(t => (
                          <span
                            key={t.tagId}
                            className="inline-flex items-center gap-1 rounded-full bg-terracotta-soft text-terracotta text-xs px-3 py-1 font-medium"
                          >
                            <span className="sensitive-content memoha-sensitive">{t.tagText}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveTag(t.tagId)}
                              aria-label={`Xóa thẻ ${t.tagText}`}
                              className="text-terracotta/70 hover:text-terracotta p-0.5"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Sở thích */}
                  <div role="region" aria-label="Sở thích (LIKE)" className="space-y-1.5">
                    <span id="like-heading" className="text-xs font-semibold text-primary flex items-center gap-1">
                      <Coffee className="h-3 w-3" />
                      Sở thích
                    </span>
                    {likeTags.length === 0 ? (
                      <p className="text-xs text-muted-foreground italic">
                        Chưa có sở thích nào.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {likeTags.map(t => (
                          <span
                            key={t.tagId}
                            className="inline-flex items-center gap-1 rounded-full bg-primary-soft text-primary text-xs px-3 py-1 font-medium"
                          >
                            <span className="sensitive-content memoha-sensitive">{t.tagText}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveTag(t.tagId)}
                              aria-label={`Xóa thẻ ${t.tagText}`}
                              className="text-primary/70 hover:text-primary p-0.5"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Hairline Divider */}
                <hr className="border-border/60" />

                {/* Footer of Detail Card */}
                <div className="flex items-center justify-between text-xs pt-1">
                  <div className="text-muted-foreground">
                    Lần tương tác gần nhất:{" "}
                    <span className="font-medium text-foreground">
                      {activeRelative.lastContactAt
                        ? new Intl.DateTimeFormat("vi-VN").format(new Date(activeRelative.lastContactAt))
                        : "Chưa có tương tác gần đây"}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <Link
                      href={`/gift-ideas?relativeId=${activeRelative.relativeId}`}
                      className="text-xs text-primary font-medium hover:underline inline-flex items-center"
                    >
                      Xem ý tưởng quà →
                    </Link>
                    <Link href={`/events?participantId=${activeRelative.relativeId}`} className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-card">
                      Sự kiện của người thân →
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDeleteRelative(activeRelative.relativeId)}
                      className="inline-flex items-center gap-1 text-terracotta hover:text-destructive font-medium transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Xóa hồ sơ
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal: Quản lý nhóm quan hệ */}
      {showGroupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-3xl bg-background border border-border shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" />
                <h3 className="text-lg font-heading font-bold uppercase tracking-wide text-foreground">
                  Quản lý nhóm quan hệ
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGroupModal(false)}
                className="text-muted-foreground hover:text-foreground rounded-full p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Group Error alert */}
            {groupError && (
              <div className="rounded-xl border border-destructive/20 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {groupError}
              </div>
            )}

            {/* Blocked delete message (GRP-DECISION-01) */}
            {deleteBlockedMessage && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                <div className="font-semibold flex items-center gap-1">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                  Không thể xóa nhóm
                </div>
                <p>{deleteBlockedMessage}</p>
                <button
                  type="button"
                  onClick={() => setDeleteBlockedMessage(null)}
                  className="mt-1 text-xs text-primary font-medium hover:underline block"
                >
                  Đã hiểu
                </button>
              </div>
            )}

            {/* Confirm delete empty group modal dialog (GRP-DECISION-02) */}
            {deleteConfirmGroup && (
              <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
                <p className="text-sm text-foreground">
                  Bạn có chắc muốn xóa nhóm &apos;{deleteConfirmGroup.name}&apos;?
                </p>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setDeleteConfirmGroup(null)}
                    className="rounded-full border border-border px-3 py-1 text-xs font-medium text-foreground hover:bg-muted"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={confirmDeleteGroup}
                    className="rounded-full bg-destructive text-destructive-foreground px-3 py-1 text-xs font-medium hover:bg-destructive/90"
                  >
                    Xác nhận xóa
                  </button>
                </div>
              </div>
            )}

            {/* Groups List */}
            <div className="max-h-60 overflow-y-auto space-y-1.5 divide-y divide-border/40">
              {groups.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-4">
                  Chưa có nhóm nào. Vui lòng tạo nhóm mới dưới đây.
                </p>
              ) : (
                groups.map(g => (
                  <div key={g.groupId} className="pt-2 first:pt-0 flex items-center justify-between gap-2 text-xs">
                    {editingGroupId === g.groupId ? (
                      <div className="flex items-center gap-1.5 flex-1">
                        <input
                          type="text"
                          value={editingGroupName}
                          maxLength={64}
                          onChange={e => setEditingGroupName(e.target.value)}
                          className="flex-1 rounded-xl border border-border bg-background px-2.5 py-1 text-xs text-foreground focus:outline-hidden"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => handleUpdateGroup(g.groupId)}
                          className="rounded-lg bg-primary text-primary-foreground px-2.5 py-1 text-xs font-medium"
                        >
                          Lưu
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingGroupId(null);
                            setEditingGroupName("");
                          }}
                          className="rounded-lg border border-border px-2 py-1 text-xs text-muted-foreground"
                        >
                          Hủy
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-medium text-foreground truncate">{g.name}</span>
                          <span className="text-muted-foreground">({g.relativesCount} người)</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingGroupId(g.groupId);
                              setEditingGroupName(g.name);
                              setGroupError("");
                            }}
                            aria-label={`Chỉnh sửa nhóm ${g.name}`}
                            className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => requestDeleteGroup(g)}
                            aria-label={`Xóa nhóm ${g.name}`}
                            className="p-1 rounded-lg text-terracotta hover:text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Bottom Form: + Thêm nhóm mới */}
            <form onSubmit={handleCreateGroup} className="pt-3 border-t border-border space-y-2">
              <span className="text-xs font-heading font-bold uppercase tracking-wide text-foreground block">
                + Thêm nhóm mới
              </span>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newGroupName}
                  maxLength={64}
                  onChange={e => setNewGroupName(e.target.value)}
                  placeholder="Tên nhóm mới..."
                  className="flex-1 rounded-2xl border border-border bg-background px-3.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary/40"
                />
                <button
                  type="submit"
                  className="rounded-2xl bg-primary text-primary-foreground px-4 py-1.5 text-xs font-medium hover:bg-primary/90 transition-colors"
                >
                  Thêm nhóm
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Thêm / Sửa người thân */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-background border border-border shadow-2xl p-6 md:p-8 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-heading font-bold uppercase tracking-wide text-foreground">
                {editingRelative ? "Chỉnh sửa hồ sơ" : "Thêm mối quan hệ mới"}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowAddModal(false);
                  setEditingRelative(null);
                }}
                className="text-muted-foreground hover:text-foreground rounded-full p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div role="alert" className="rounded-xl border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveRelative} className="space-y-4">
              <div>
                <label htmlFor="fullName" className="block text-xs font-semibold text-foreground mb-1">
                  Tên gọi chính *
                </label>
                <input
                  type="text"
                  id="fullName"
                  name="fullName"
                  defaultValue={editingRelative?.fullName || ""}
                  required
                  placeholder="Ví dụ: Ba, Mẹ, Trần Thị Mai..."
                  className="w-full rounded-2xl border border-border bg-background px-3.5 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div>
                <label htmlFor="nickname" className="block text-xs font-semibold text-foreground mb-1">
                  Biệt danh thân mật
                </label>
                <input
                  type="text"
                  id="nickname"
                  name="nickname"
                  defaultValue={editingRelative?.nickname || ""}
                  placeholder="Ví dụ: Cún Bông, Anh Hai..."
                  className="w-full rounded-2xl border border-border bg-background px-3.5 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div>
                <label htmlFor="relationshipGroup" className="block text-xs font-semibold text-foreground mb-1">
                  Nhóm quan hệ *
                </label>
                {groups.length === 0 ? (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-800">
                    Bạn chưa có nhóm quan hệ nào. Vui lòng tạo ít nhất một nhóm trước.
                  </div>
                ) : (
                  <select
                    id="relationshipGroup"
                    name="relationshipGroup"
                    defaultValue={editingRelative?.relationshipGroup || groups[0]?.name || ""}
                    required
                    className="w-full rounded-2xl border border-border bg-background px-3.5 py-2 text-sm text-foreground focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                  >
                    {groups.map(g => (
                      <option key={g.groupId} value={g.name}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label htmlFor="privateNote" className="block text-xs font-semibold text-foreground mb-1">
                  Ghi chú riêng tư
                </label>
                <textarea
                  id="privateNote"
                  name="privateNote"
                  rows={3}
                  defaultValue={editingRelative?.privateNote || ""}
                  placeholder="Lưu ý về sở thích, tính cách hay những điều đặc biệt..."
                  className="w-full rounded-2xl border border-border bg-background px-3.5 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <p className="text-[11px] leading-relaxed text-muted-foreground border-t border-border pt-3">
                Không bắt buộc — bạn có thể nhập ngay hoặc bổ sung sau bất cứ lúc nào ở nút Chỉnh sửa.
              </p>

              {/* Ngày sinh nhật (tùy chọn) */}
              <fieldset className="space-y-3" aria-describedby="birthday-help">
                <legend className="text-xs font-semibold text-foreground">Ngày sinh nhật (tùy chọn)</legend>
                <p id="birthday-help" className="text-xs leading-relaxed text-muted-foreground">
                  Dùng để ghi nhớ sinh nhật. Nhập ngày Dương lịch theo dd/mm/yyyy; có thể để trống khi tạo hồ sơ. Khi sửa, dùng nút xóa để xóa ngày đã lưu.
                </p>
                {preservedLunarBirthday && (
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Ngày sinh Âm lịch đã lưu: ngày {editingRelative.lunarDay}, tháng {editingRelative.lunarMonth}
                    {editingRelative.lunarIsLeapMonth ? " nhuận" : ""}. Giữ nguyên nếu không thay đổi. Không tự chuyển sang Dương lịch.
                  </p>
                )}
                {editingRelative?.birthdayCalendar === "SOLAR" && !editingRelative.solarYear && !birthdayDirty && (
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Ngày sinh cũ chưa có năm. Bạn vẫn có thể lưu thông tin khác mà không bổ sung ngày sinh.
                  </p>
                )}
                <label htmlFor="birthdayDate" className="sr-only">Ngày sinh Dương lịch (dd/mm/yyyy)</label>
                <input
                  id="birthdayDate"
                  type="text"
                  inputMode="numeric"
                  placeholder="dd/mm/yyyy"
                  maxLength={10}
                  value={birthText}
                  disabled={formSubmitting}
                  aria-invalid={Boolean(birthdayError)}
                  aria-describedby={birthdayError ? "birthday-help birthday-validation" : "birthday-help"}
                  onChange={e => {
                    setBirthText(e.target.value);
                    // Clearing text while editing must not silently delete a saved birthday.
                    setBirthEnabled(Boolean(e.target.value.trim()) || Boolean(editingRelative?.birthdayCalendar));
                    setBirthdayDirty(true);
                    setBirthdayError(null);
                  }}
                  className="w-full min-w-0 rounded-2xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                />
                {birthdayError && (
                  <p id="birthday-validation" role="alert" className="text-xs text-destructive">{birthdayError.message}</p>
                )}
                {editingRelative?.birthdayCalendar && (
                  <button type="button" disabled={formSubmitting} onClick={() => {
                    setBirthEnabled(false);
                    setBirthText("");
                    setBirthdayDirty(true);
                    setBirthdayError(null);
                  }} className="min-h-11 text-xs text-destructive underline underline-offset-2">
                    Xóa ngày sinh đã lưu
                  </button>
                )}
                {editingRelative && birthdayDirty && (
                  <button type="button" disabled={formSubmitting} onClick={resetBirthday} className="min-h-11 text-xs text-muted-foreground underline underline-offset-2">
                    Giữ ngày sinh đã lưu
                  </button>
                )}
              </fieldset>

              {/* Sở thích & Điều kiêng kỵ (tùy chọn) */}
              <div>
                <label htmlFor="modalTagText" className="block text-xs font-semibold text-foreground mb-1">
                  Sở thích (LIKE) &amp; Điều kiêng kỵ (TABOO) (tùy chọn)
                </label>
                {modalTags.length > 0 && (
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {modalTags.map((t, idx) => (
                      <span
                        key={t.tagId ?? `draft-${idx}`}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
                          t.tagType === "LIKE"
                            ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                            : "bg-rose-50 text-rose-800 border border-rose-200"
                        }`}
                      >
                        {t.tagType === "LIKE" ? "Thích" : "Kiêng"}: {t.tagText}
                        <button
                          type="button"
                          aria-label={`Gỡ thẻ ${t.tagText}`}
                          onClick={() => setModalTags(prev => prev.filter((_, i) => i !== idx))}
                          className="rounded-full hover:bg-black/10 p-0.5"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex gap-2">
                  <select
                    aria-label="Loại thẻ"
                    value={modalTagType}
                    onChange={e => setModalTagType(e.target.value as TagType)}
                    className="rounded-2xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                  >
                    <option value="LIKE">Sở thích</option>
                    <option value="TABOO">Điều kiêng kỵ</option>
                  </select>
                  <input
                    type="text"
                    id="modalTagText"
                    value={modalTagText}
                    maxLength={128}
                    onChange={e => setModalTagText(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addModalTag();
                      }
                    }}
                    placeholder="Ví dụ: Trà sen, Hải sản..."
                    className="min-w-0 flex-1 rounded-2xl border border-border bg-background px-3.5 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                  />
                  <button
                    type="button"
                    onClick={addModalTag}
                    className="rounded-full border border-border px-3.5 py-2 text-xs font-medium text-foreground hover:bg-card"
                  >
                    + Thêm
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setEditingRelative(null);
                  }}
                  className="rounded-full border border-border px-4 py-2 text-xs font-medium text-foreground hover:bg-card"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={formSubmitting || groups.length === 0}
                  className="rounded-full bg-primary text-primary-foreground px-5 py-2 text-xs font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
                >
                  {formSubmitting
                    ? "Đang lưu..."
                    : editingRelative
                    ? "Cập nhật hồ sơ"
                    : "Lưu vào vườn quan hệ"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EXP-01 Phân hệ 1: Trợ lý Lời chúc Cá nhân hóa */}
      {greetingTargetRelative && (
        <GreetingStudioModal
          isOpen={greetingModalOpen}
          onClose={() => {
            setGreetingModalOpen(false);
            setGreetingTargetRelative(null);
          }}
          relativeId={greetingTargetRelative.id}
          relativeName={greetingTargetRelative.fullName}
          relatives={relatives.map((r) => ({
            relativeId: r.relativeId,
            fullName: r.fullName,
            relationshipGroup: r.relationshipGroup,
            nickname: r.nickname || undefined,
          }))}
        />
      )}

      {/* EXP-01 Phân hệ 3: Khảo sát Nhanh Sở thích 1 Phút */}
      {quizTargetRelative && (
        <GiftFinderQuizModal
          isOpen={quizModalOpen}
          onClose={() => {
            setQuizModalOpen(false);
            setQuizTargetRelative(null);
          }}
          relativeId={quizTargetRelative.id}
          relativeName={quizTargetRelative.fullName}
          onQuizCompleted={() => {
            if (activeRelativeId) {
              fetch(`/api/relatives/${activeRelativeId}/tags`)
                .then((r) => (r.ok ? r.json() : { tags: [] }))
                .then((data) => setActiveTags(data.tags || []))
                .catch(() => {});
            }
          }}
        />
      )}
    </div>
  );
}


export default function RelationshipsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-muted-foreground">Đang tải...</div>}>
      <RelationshipsPageContent />
    </Suspense>
  );
}
