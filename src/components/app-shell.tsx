"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { BrandMark } from "./brand/brand-mark.tsx";
import {
  Sprout,
  MapPin,
  MessageSquare,
  MessageCircleHeart,
  Users,
  Gift,
  Eye,
  EyeOff,
  CalendarDays,
  User,
  LogOut,
  ChevronUp,
  Compass,
} from "lucide-react";
import { FeedbackModal } from "./feedback/feedback-modal.tsx";
import { TourProvider, useTour, TourOverlay } from "./onboarding-tour/index.ts";

interface AppShellProps {
  children: React.ReactNode;
  section: "user" | "catalog";
  actorId?: string;
  actorRole?: "USER" | "CATALOG_ADMIN";
  quickBlurred?: boolean;
  userName?: string;
}

export function AppShell(props: AppShellProps) {
  return (
    <TourProvider
      actorId={props.actorId}
      actorRole={props.actorRole}
      section={props.section}
    >
      <AppShellContent {...props} />
      <TourOverlay />
    </TourProvider>
  );
}

function AppShellContent({
  children,
  section,
  actorRole,
  quickBlurred = false,
  userName = "",
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    startTour,
    available: tourAvailable,
    statusMessage: tourStatusMessage,
    clearStatusMessage,
  } = useTour();
  const [tourToast, setTourToast] = useState<string | null>(null);

  useEffect(() => {
    if (tourStatusMessage) {
      setTourToast(tourStatusMessage);
      const timer = window.setTimeout(() => {
        setTourToast(null);
        clearStatusMessage();
      }, 3500);
      return () => window.clearTimeout(timer);
    }
  }, [tourStatusMessage, clearStatusMessage]);
  const [blurred, setBlurred] = useState(quickBlurred);
  const [profileOpen, setProfileOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackToast, setFeedbackToast] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setBlurred(document.cookie.includes("memoha.quick-blur=1"));
  }, []);

  useEffect(() => {
    if (!feedbackToast) return;
    const timer = window.setTimeout(() => setFeedbackToast(false), 4000);
    return () => window.clearTimeout(timer);
  }, [feedbackToast]);

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  const userInitial = (userName || "U").trim().charAt(0).toUpperCase() || "U";

  async function handleLogout() {
    try {
      await fetch("/api/auth/sign-out", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
    } catch {
      // Best-effort: server clears the session cookie; local redirect follows.
    }
    window.location.assign("/login");
  }

  function togglePrivacyShield() {
    const next = !blurred;
    document.cookie = `memoha.quick-blur=${next ? "1" : "0"}; Path=/; SameSite=Lax`;
    setBlurred(next);
  }

  const userNavItems = [
    { href: "/home", label: "Dashboard", icon: Sprout },
    { href: "/relationships", label: "Mối quan hệ", icon: Users },
    { href: "/interactions", label: "Tương tác", icon: MessageSquare },
    { href: "/events", label: "Sự kiện/dịp lễ", icon: CalendarDays },
    { href: "/gifts", label: "Quà Tặng", icon: Gift },
    { href: "/places", label: "Địa điểm", icon: MapPin },
  ];
  const catalogNavItems = [
    { href: "/catalog", label: "Danh mục quà tặng", icon: Gift },
    { href: "/admin/places", label: "Địa điểm & Duyệt bài", icon: MapPin },
    { href: "/admin/users", label: "Người dùng", icon: Users },
    { href: "/admin/feedbacks", label: "Góp ý", icon: MessageSquare },
  ];

  const isUserSurface = section === "user" && actorRole !== "CATALOG_ADMIN";
  const navItems = section === "catalog" ? catalogNavItems : userNavItems;

  return (
    <div
      className={`app-shell min-h-screen bg-cream text-espresso flex ${
        blurred ? "privacy-shield-active" : ""
      }`}
      data-quick-blur={blurred ? "true" : "false"}
      data-privacy-shield={blurred ? "true" : "false"}
      data-actor-role={actorRole}
    >
      <a className="app-skip-link" href="#app-content">
        Đến nội dung chính
      </a>

      {/* 1. DESKTOP EDITORIAL SIDEBAR */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-espresso p-6 text-gray-300 md:flex">
        {/* Brand */}
        <Link
          href={section === "catalog" ? "/catalog" : "/home"}
          className="mb-10 flex items-center gap-2.5 transition-transform hover:scale-[1.02]"
          aria-label="Memoha"
        >
          <BrandMark size={36} decorative />
          <span className="font-heading text-xl font-bold tracking-tight text-white">
            Memoha
          </span>
        </Link>

        {/* Navigation */}
        <nav className="flex flex-col gap-1.5" aria-label="Điều hướng chính">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/home"
                ? pathname === "/home" || pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex items-center gap-3 rounded-full px-4 py-2.5 text-sm transition-all duration-200 ${
                  isActive
                    ? "font-semibold text-white"
                    : "text-gray-300 hover:bg-white/10 hover:text-white"
                }`}
                aria-current={isActive ? "page" : undefined}
              >
                {isActive && (
                  <motion.span
                    layoutId="sidebarActivePill"
                    className="absolute inset-0 rounded-full bg-terracotta shadow-[0_6px_16px_-4px_rgba(250,124,72,0.5)]"
                    transition={{ type: "spring", stiffness: 350, damping: 30 }}
                  />
                )}
                <Icon
                  className={`relative h-[18px] w-[18px] transition-colors ${
                    isActive ? "text-white" : "text-gray-400"
                  }`}
                />
                <span className="relative">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Bottom Sidebar: User Profile & Quick Guides */}
        <div ref={profileRef} className="relative mt-auto pt-4 border-t border-white/10">

          <button
            type="button"
            onClick={() => setFeedbackOpen(true)}
            className="mb-2 flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-gray-300 transition-colors hover:bg-white/10 hover:text-white"
          >
            <MessageCircleHeart className="h-[18px] w-[18px]" aria-hidden="true" />
            <span>Góp ý &amp; Báo lỗi</span>
          </button>

          <button
            type="button"
            data-tour="account-menu"
            onClick={() => setProfileOpen((open) => !open)}
            aria-haspopup="menu"
            aria-expanded={profileOpen}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-white transition-all duration-200 hover:bg-white/10"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-orange-200 text-espresso font-heading font-semibold text-sm">
              {userInitial}
            </span>
            <span className="min-w-0 flex-1 truncate text-left font-medium">
              {userName || "Người dùng"}
            </span>
            <ChevronUp
              className={`h-4 w-4 shrink-0 text-gray-400 transition-transform duration-200 ${
                profileOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {profileOpen && (
            <div
              role="menu"
              aria-label="Tài khoản"
              className="absolute bottom-full left-0 right-0 z-50 mb-2 overflow-hidden rounded-xl border border-stone-200 bg-white shadow-lg transition-all duration-200"
            >
              <button
                type="button"
                data-tour="account-settings"
                role="menuitem"
                onClick={() => {
                  setProfileOpen(false);
                  router.push("/settings");
                }}
                className="flex w-full items-center gap-3 px-3 py-2.5 text-sm text-foreground hover:bg-stone-100 transition-colors"
              >
                <User className="h-4 w-4 text-muted-foreground" />
                <span>Thông tin tài khoản</span>
              </button>
              <div className="my-1 border-t border-stone-200" />
              <button
                type="button"
                role="menuitem"
                onClick={handleLogout}
                className="flex w-full items-center gap-3 px-3 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors"
              >
                <LogOut className="h-4 w-4" />
                <span>Đăng xuất</span>
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* 2. MAIN CONTENT AREA */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top bar with Privacy Shield & User Guide */}
        <header className="app-header sticky top-0 z-30 flex h-16 items-center justify-between px-4 sm:px-6 backdrop-blur-md bg-cream/80 border-b border-orange-900/5">
          {/* Mobile brand indicator */}
          <Link
            href={section === "catalog" ? "/catalog" : "/home"}
            className="flex items-center gap-2 md:hidden"
            aria-label="Memoha"
          >
            <BrandMark size={32} decorative />
            <span className="font-heading text-lg font-bold">Memoha</span>
          </Link>

          <div className="hidden md:block" />

          {/* Action buttons: User Guide Tour Replay & Privacy Shield */}
          <div className="flex items-center gap-2">
            {isUserSurface && (
              <button
                type="button"
                onClick={() => startTour()}
                title={tourAvailable ? "Xem lại hướng dẫn màn hình này" : "Màn hình này chưa có hướng dẫn riêng"}
                aria-label="Hướng dẫn màn hình này"
                className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full border border-orange-900/10 bg-white px-2.5 sm:px-4 py-1.5 sm:py-2 text-[11px] sm:text-xs font-medium text-espresso shadow-sm transition-all hover:bg-orange-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary shrink-0"
              >
                <Compass className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden="true" />
                <span>Hướng dẫn màn hình này</span>
              </button>
            )}

            <span id="memoha-quick-blur-description" className="sr-only">
              Chế độ này chỉ làm mờ giao diện
            </span>
            <button
              type="button"
              onClick={togglePrivacyShield}
              aria-label={
                blurred
                  ? "Tắt Privacy Shield / Tắt che thông tin riêng tư"
                  : "Bật Privacy Shield / Bật che thông tin riêng tư"
              }
              aria-describedby="memoha-quick-blur-description"
              aria-pressed={blurred}
              title="Làm mờ thông tin nhạy cảm trên màn hình."
              className={`memoha-quick-blur-button inline-flex items-center gap-1.5 sm:gap-2 rounded-full border px-2.5 sm:px-4 py-1.5 sm:py-2 text-[11px] sm:text-xs font-medium transition-all shadow-sm shrink-0 ${
                blurred
                  ? "border-primary bg-primary-soft text-primary"
                  : "border-orange-900/10 bg-white text-espresso hover:bg-orange-50"
              }`}
            >
              {blurred ? (
                <EyeOff className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <Eye className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>Privacy Shield</span>
              {blurred && (
                <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse shrink-0" />
              )}
            </button>
          </div>
        </header>

        {/* Page children */}
        <main
          id="app-content"
          className="flex-1 px-4 pt-4 pb-8 md:px-12 md:pt-6 md:pb-10 max-w-7xl w-full mx-auto"
        >
          {children}
        </main>
        <footer className="mx-auto w-full max-w-7xl border-t border-orange-900/5 px-4 pt-4 pb-28 text-xs text-muted-foreground md:px-12 md:pb-6">
          <nav aria-label="Pháp lý và quyền riêng tư" className="flex flex-wrap items-center gap-x-6 gap-y-1">
            <Link href="/terms" className="inline-flex min-h-11 items-center underline underline-offset-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              Điều khoản dịch vụ
            </Link>
            <Link href="/privacy" className="inline-flex min-h-11 items-center underline underline-offset-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              Chính sách bảo vệ dữ liệu cá nhân
            </Link>
          </nav>
        </footer>
      </div>

      {/* 3. MOBILE FLOATING GLASS DOCK */}
      <nav
        className="glass mobile-navigation-dock fixed inset-x-3 bottom-3 z-40 flex justify-around rounded-full border border-border/60 p-1.5 shadow-lift md:hidden"
        aria-label="Điều hướng di động"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === "/home"
              ? pathname === "/home" || pathname === "/"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-1 flex-col items-center rounded-full py-1.5 text-[10px] transition-all ${
                isActive
                  ? "bg-primary text-primary-foreground font-medium shadow-sm"
                  : "text-muted-foreground"
              }`}
              aria-current={isActive ? "page" : undefined}
            >
              <Icon className="h-4 w-4 mb-0.5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setFeedbackOpen(true)}
          className="flex min-h-12 flex-1 flex-col items-center justify-center rounded-full py-1.5 text-[10px] text-muted-foreground"
          aria-label="Góp ý và báo lỗi"
        >
          <MessageCircleHeart className="mb-0.5 h-4 w-4" aria-hidden="true" />
          <span>Góp ý</span>
        </button>
      </nav>
      {feedbackOpen && (
        <FeedbackModal
          onClose={() => setFeedbackOpen(false)}
          onSuccess={() => {
            setFeedbackOpen(false);
            setFeedbackToast(true);
          }}
        />
      )}
      {feedbackToast && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-[80] w-[min(92vw,34rem)] -translate-x-1/2 rounded-2xl border border-orange-200 bg-orange-50 px-5 py-4 text-center text-sm font-medium text-orange-900 shadow-lg md:bottom-6"
        >
          Cảm ơn bạn đã góp ý! Ý kiến của bạn giúp Memoha ngày càng hoàn thiện hơn.
        </div>
      )}
      {tourToast && (
        <div
          role="status"
          className="fixed top-20 right-6 z-[80] rounded-xl border border-orange-200 bg-orange-50 px-4 py-2.5 text-xs font-medium text-orange-900 shadow-md transition-all"
        >
          {tourToast}
        </div>
      )}
    </div>
  );
}
