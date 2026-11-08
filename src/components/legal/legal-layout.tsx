"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp, ArrowLeft, ShieldCheck, FileText, Settings, UserPlus } from "lucide-react";

export interface LegalTocItem {
  id: string;
  label: string;
}

interface LegalLayoutProps {
  activePage: "privacy" | "terms";
  badgeText: string;
  effectiveDate: string;
  title: string;
  subtitle: string;
  tocItems: LegalTocItem[];
  highlightCard?: ReactNode;
  children: ReactNode;
}

function LeafMark() {
  return (
    <svg viewBox="0 0 40 40" width="28" height="28" fill="none" aria-hidden="true">
      <path
        d="M20 34V19M20 24C10 24 7 16 9 7c8 0 13 6 11 17ZM20 19c0-8 6-12 14-12 0 8-4 14-14 12Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="20" cy="34" r="2" fill="currentColor" />
    </svg>
  );
}

export function LegalLayout({
  activePage,
  badgeText,
  effectiveDate,
  title,
  subtitle,
  tocItems,
  highlightCard,
  children,
}: LegalLayoutProps) {
  const [mobileTocOpen, setMobileTocOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#FDF8F4] text-[#291E19] selection:bg-[#FA7C48]/20">
      {/* Top Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-[#291E19]/10 bg-[#FDF8F4]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-2 font-serif text-lg font-bold tracking-tight text-[#291E19] hover:text-[#FA7C48] transition-colors"
              aria-label="Memoha — Về Trang chủ"
            >
              <span className="text-[#2D4A3E]">
                <LeafMark />
              </span>
              <span>memoha</span>
            </Link>
            <span className="hidden sm:inline-block h-4 w-px bg-[#291E19]/15" aria-hidden="true" />
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#2D4A3E]/10 px-3 py-1 text-xs font-semibold text-[#2D4A3E]">
              <ShieldCheck className="size-3.5" />
              <span> Trung tâm Pháp lý & Quyền riêng tư</span>
            </span>
          </div>

          <nav aria-label="Điều hướng pháp lý" className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm">
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 font-medium text-[#6B5A50] hover:bg-[#291E19]/5 hover:text-[#291E19] transition-colors"
            >
              <ArrowLeft className="size-3.5" />
              <span className="hidden sm:inline">Trang chủ</span>
            </Link>
            <Link
              href="/privacy"
              aria-current={activePage === "privacy" ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-semibold transition-colors ${
                activePage === "privacy"
                  ? "bg-[#2D4A3E] text-white shadow-2xs"
                  : "text-[#6B5A50] hover:bg-[#291E19]/5 hover:text-[#291E19]"
              }`}
            >
              <ShieldCheck className="size-3.5" />
              <span>Bảo vệ dữ liệu</span>
            </Link>
            <Link
              href="/terms"
              aria-current={activePage === "terms" ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-semibold transition-colors ${
                activePage === "terms"
                  ? "bg-[#2D4A3E] text-white shadow-2xs"
                  : "text-[#6B5A50] hover:bg-[#291E19]/5 hover:text-[#291E19]"
              }`}
            >
              <FileText className="size-3.5" />
              <span>Điều khoản</span>
            </Link>
            <Link
              href="/signup"
              className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-[#FA7C48] px-4 py-1.5 font-semibold text-white shadow-2xs hover:bg-[#E56935] transition-colors"
            >
              <UserPlus className="size-3.5" />
              <span>Đăng ký</span>
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero Title Banner */}
      <section className="border-b border-[#291E19]/8 bg-gradient-to-b from-[#F5EFE6]/70 to-[#FDF8F4] py-10 sm:py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2D4A3E]/25 bg-[#2D4A3E]/10 px-3 py-1 text-[#2D4A3E]">
              Mã phiên bản: <code className="font-mono font-bold">{badgeText}</code>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#291E19]/15 bg-white/80 px-3 py-1 text-[#6B5A50]">
              Ngày cập nhật & có hiệu lực: <strong className="text-[#291E19]">{effectiveDate}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C86D51]/25 bg-[#FDF2EE] px-3 py-1 text-[#C86D51]">
              🇻🇳 Tuân thủ Pháp luật Việt Nam 2025–2026
            </span>
          </div>

          <h1 className="mt-4 font-serif text-2xl sm:text-4xl font-bold tracking-tight text-[#291E19] leading-tight">
            {title}
          </h1>
          <p className="mt-3 max-w-3xl text-sm sm:text-base text-[#6B5A50] leading-relaxed">
            {subtitle}
          </p>
        </div>
      </section>

      {/* Main 2-Column Editorial Container */}
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        {/* Mobile Accordion TOC */}
        <div className="mb-6 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileTocOpen((prev) => !prev)}
            className="flex w-full items-center justify-between rounded-2xl border border-[#291E19]/12 bg-white px-4 py-3 text-left text-sm font-semibold text-[#291E19] shadow-2xs"
            aria-expanded={mobileTocOpen}
          >
            <span>📑 Mục lục văn bản ({tocItems.length} điều khoản)</span>
            {mobileTocOpen ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
          </button>
          {mobileTocOpen && (
            <nav
              aria-label="Mục lục trên di động"
              className="mt-2 rounded-2xl border border-[#291E19]/10 bg-white p-3 shadow-sm space-y-1"
            >
              {tocItems.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={() => setMobileTocOpen(false)}
                  className="block rounded-xl px-3 py-2 text-xs font-medium text-[#6B5A50] hover:bg-[#F5EFE6] hover:text-[#291E19]"
                >
                  {item.label}
                </a>
              ))}
            </nav>
          )}
        </div>

        <div className="lg:grid lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-10 items-start">
          {/* Desktop Sticky Sidebar TOC */}
          <aside className="hidden lg:block sticky top-24 space-y-5">
            <div className="rounded-2xl border border-[#291E19]/10 bg-white/90 p-5 shadow-2xs">
              <p className="text-xs font-bold uppercase tracking-wider text-[#2D4A3E] mb-3">
                Mục lục tra cứu nhanh
              </p>
              <nav aria-label="Mục lục văn bản" className="space-y-1">
                {tocItems.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    className="block rounded-xl px-3 py-2 text-xs font-medium text-[#6B5A50] hover:bg-[#F5EFE6] hover:text-[#291E19] transition-colors leading-snug"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
            </div>

            <div className="rounded-2xl border border-[#291E19]/10 bg-[#F5EFE6]/70 p-4 text-xs text-[#6B5A50] space-y-2.5">
              <p className="font-bold text-[#291E19]">Liên kết nhanh</p>
              <div className="flex flex-col gap-1.5">
                <Link href="/" className="hover:text-[#FA7C48] underline underline-offset-2">
                  ← Về Trang chủ Memoha
                </Link>
                <Link href="/signup" className="hover:text-[#FA7C48] underline underline-offset-2">
                  Đăng ký tài khoản mới (/signup)
                </Link>
                <Link href="/login" className="hover:text-[#FA7C48] underline underline-offset-2">
                  Đăng nhập (/login)
                </Link>
                <Link href="/settings" className="inline-flex items-center gap-1 hover:text-[#FA7C48] underline underline-offset-2">
                  <Settings className="size-3" />
                  <span>Cài đặt & Quản trị dữ liệu (/settings)</span>
                </Link>
              </div>
              <div className="pt-2 border-t border-[#291E19]/10">
                <p className="text-[11px]">
                  Liên hệ quyền riêng tư:{" "}
                  <a href="mailto:privacy@memoha.vn" className="font-semibold text-[#291E19] underline">
                    privacy@memoha.vn
                  </a>
                </p>
                <p className="text-[11px] mt-0.5">
                  Hỗ trợ & Khiếu nại:{" "}
                  <a href="mailto:support@memoha.vn" className="font-semibold text-[#291E19] underline">
                    support@memoha.vn
                  </a>
                </p>
              </div>
            </div>
          </aside>

          {/* Main Reading Content */}
          <main className="min-w-0 max-w-3xl">
            {highlightCard}
            <div className="rounded-3xl border border-[#291E19]/10 bg-white p-6 sm:p-10 shadow-2xs space-y-8 text-[15px] text-stone-800 leading-relaxed">
              {children}
            </div>
          </main>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-[#291E19]/10 bg-[#F5EFE6]/80 py-8 text-xs text-[#6B5A50]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-semibold text-[#291E19]">
              © 2026 Memoha · Một chút nhớ, một mối thân · Phiên bản chính sách:{" "}
              <code className="font-mono">{badgeText}</code> (Hiệu lực: {effectiveDate})
            </p>
            <p>
              Dành cho người dùng từ đủ 16 tuổi trở lên · Liên hệ:{" "}
              <a href="mailto:privacy@memoha.vn" className="underline hover:text-[#291E19]">
                privacy@memoha.vn
              </a>{" "}
              |{" "}
              <a href="mailto:support@memoha.vn" className="underline hover:text-[#291E19]">
                support@memoha.vn
              </a>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-semibold text-[#291E19]">
            <Link href="/" className="hover:text-[#FA7C48]">
              Trang chủ
            </Link>
            <Link href="/privacy" className="hover:text-[#FA7C48]">
              Chính sách bảo vệ dữ liệu
            </Link>
            <Link href="/terms" className="hover:text-[#FA7C48]">
              Điều khoản dịch vụ
            </Link>
            <Link href="/signup" className="hover:text-[#FA7C48]">
              Đăng ký
            </Link>
            <Link href="/settings" className="hover:text-[#FA7C48]">
              Cài đặt dữ liệu
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
