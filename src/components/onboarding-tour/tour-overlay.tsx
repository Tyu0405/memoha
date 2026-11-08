"use client";

import React, { useEffect, useState, useRef, useCallback } from "react";
import { useTour } from "./tour-context.tsx";
import { TOUR_STEPS } from "./tour-steps.ts";
import { Sprout, ChevronLeft, ChevronRight, X, Sparkles, Sliders } from "lucide-react";

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function TourOverlay() {
  const {
    active,
    stepIndex,
    currentStep,
    nextStep,
    prevStep,
    skipTour,
    isTemporarilyHidden,
    resumeTour,
    hideTemporarily,
  } = useTour();

  const [targetRect, setTargetRect] = useState<Rect | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [popoverPos, setPopoverPos] = useState<{ top?: number; left?: number; bottom?: number; right?: number } | null>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Detect mobile width (threshold 768px)
  useEffect(() => {
    function checkMobile() {
      setIsMobile(window.innerWidth < 768);
    }
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // Update target rect with polling & observers
  const updateRect = useCallback(() => {
    if (!active || isTemporarilyHidden || !currentStep) {
      setTargetRect(null);
      return;
    }

    const anchorName = currentStep.anchor;
    const el = document.querySelector(`[data-tour="${anchorName}"]`) as HTMLElement | null;

    if (el) {
      const b = el.getBoundingClientRect();
      if (b.width > 0 && b.height > 0) {
        // Pad by 8px around element
        const pad = 8;
        const x = Math.max(0, b.left - pad);
        const y = Math.max(0, b.top - pad);
        const width = b.width + pad * 2;
        const height = b.height + pad * 2;

        setTargetRect({ x, y, width, height });

        // Calculate desktop popover position
        if (window.innerWidth >= 768) {
          const popoverWidth = 420;
          const popoverHeight = 240;
          const spaceBelow = window.innerHeight - (y + height);
          const spaceAbove = y;

          let top: number | undefined;
          let left = Math.max(20, Math.min(x + (width - popoverWidth) / 2, window.innerWidth - popoverWidth - 20));

          if (spaceBelow >= popoverHeight + 16 || spaceBelow >= spaceAbove) {
            top = Math.min(window.innerHeight - popoverHeight - 20, y + height + 14);
          } else {
            top = Math.max(20, y - popoverHeight - 14);
          }

          setPopoverPos({ top, left });
        }
        return true;
      }
    }
    return false;
  }, [active, isTemporarilyHidden, currentStep]);

  useEffect(() => {
    if (!active || isTemporarilyHidden || !currentStep) {
      setTargetRect(null);
      return;
    }

    let retries = 0;
    const maxRetries = 20; // 2 seconds total (100ms * 20)
    let timer: NodeJS.Timeout;

    // Smooth scroll into view on anchor change
    function attemptLocate() {
      const el = document.querySelector(`[data-tour="${currentStep.anchor}"]`) as HTMLElement | null;
      if (el) {
        try {
          el.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
        } catch {
          // ignore scroll errors
        }
        updateRect();
      } else if (retries < maxRetries) {
        retries++;
        timer = setTimeout(attemptLocate, 100);
      } else {
        // Anchor not found within 2s fallback to center modal
        setTargetRect(null);
        setPopoverPos(null);
      }
    }

    attemptLocate();

    // Listen to scroll and resize
    const handleScrollResize = () => {
      updateRect();
    };

    window.addEventListener("scroll", handleScrollResize, true);
    window.addEventListener("resize", handleScrollResize);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", handleScrollResize, true);
      window.removeEventListener("resize", handleScrollResize);
    };
  }, [active, isTemporarilyHidden, currentStep, updateRect]);

  if (!active) return null;

  // Render temporary resume pill if user minimized overlay to test controls
  if (isTemporarilyHidden) {
    return (
      <aside
        aria-label="Tạm dừng hướng dẫn"
        className="fixed bottom-6 right-6 z-[10000] flex items-center gap-3 rounded-2xl border border-primary/30 bg-[#FAF6F0] px-5 py-3 text-sm font-medium text-[#231F1D] shadow-2xl animate-in fade-in"
      >
        <span className="flex items-center gap-1.5 text-xs text-[#6E6259]">
          <Sliders className="h-3.5 w-3.5 text-primary" />
          Đang tạm dừng để bạn thao tác cài đặt.
        </span>
        <button
          type="button"
          onClick={resumeTour}
          className="rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:opacity-90 transition-opacity"
        >
          Tiếp tục hướng dẫn →
        </button>
      </aside>
    );
  }

  // Render markdown helper for bold, bullet points
  function formatDescription(desc: string) {
    // Strip leading/trailing quotation marks if any
    let cleaned = desc.trim();
    if (cleaned.startsWith('*"') && cleaned.endsWith('"*')) {
      cleaned = cleaned.slice(2, -2);
    } else if (cleaned.startsWith('"') && cleaned.endsWith('"')) {
      cleaned = cleaned.slice(1, -1);
    }

    const lines = cleaned.split("\n");
    return (
      <div className="space-y-1.5 text-xs sm:text-sm text-[#231F1D]/85 leading-relaxed font-sans">
        {lines.map((line, idx) => {
          if (!line.trim()) return <div key={idx} className="h-1" />;
          // Replace **text** with <strong>
          const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
          return (
            <p key={idx} className={line.trim().startsWith("•") || line.trim().match(/^\d+\./) ? "pl-2" : ""}>
              {parts.map((p, pIdx) => {
                if (p.startsWith("**") && p.endsWith("**")) {
                  return (
                    <strong key={pIdx} className="font-semibold text-[#231F1D]">
                      {p.slice(2, -2)}
                    </strong>
                  );
                }
                if (p.startsWith("*") && p.endsWith("*")) {
                  return (
                    <em key={pIdx} className="italic text-[#2A4034]">
                      {p.slice(1, -1)}
                    </em>
                  );
                }
                if (p.startsWith("`") && p.endsWith("`")) {
                  return (
                    <code key={pIdx} className="rounded bg-black/5 px-1 py-0.5 font-mono text-[11px] text-primary">
                      {p.slice(1, -1)}
                    </code>
                  );
                }
                return p;
              })}
            </p>
          );
        })}
      </div>
    );
  }

  const isLastStep = stepIndex === TOUR_STEPS.length - 1;
  const isSettingsStep = currentStep.anchor === "settings-privacy-cards" || currentStep.anchor === "settings-gmail-offsets";

  return (
    <div className="onboarding-tour-root fixed inset-0 z-[9990] overflow-hidden" role="dialog" aria-modal="true" aria-label="Hướng dẫn sử dụng Memoha">
      {/* 1. WARM SPOTLIGHT SVG MASK OVERLAY */}
      <svg
        className="fixed inset-0 h-full w-full pointer-events-auto z-[9991]"
        style={{ width: "100vw", height: "100vh" }}
      >
        <defs>
          <mask id="tour-spotlight-mask">
            <rect width="100%" height="100%" fill="white" />
            {targetRect && (
              <rect
                x={targetRect.x}
                y={targetRect.y}
                width={targetRect.width}
                height={targetRect.height}
                rx={12}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          width="100%"
          height="100%"
          fill="rgba(28, 20, 16, 0.72)"
          mask="url(#tour-spotlight-mask)"
        />
      </svg>

      {/* 2. TARGET OUTLINE HIGHLIGHT */}
      {targetRect && (
        <div
          className="fixed pointer-events-none z-[9992] rounded-xl border-2 border-primary shadow-[0_0_0_4px_rgba(250,124,72,0.3)] transition-all duration-300"
          style={{
            top: targetRect.y,
            left: targetRect.x,
            width: targetRect.width,
            height: targetRect.height,
          }}
        />
      )}

      {/* 3. FLOATING POPOVER (DESKTOP) OR BOTTOM SHEET (MOBILE) */}
      <div
        ref={popoverRef}
        className={
          isMobile
            ? "fixed inset-x-0 bottom-0 z-[9999] max-h-[82vh] overflow-y-auto rounded-t-3xl border-t border-[#E8DFD8] bg-[#FAF6F0] p-5 shadow-2xl"
            : targetRect && popoverPos
            ? "fixed z-[9999] w-[420px] rounded-2xl border border-[#E8DFD8] bg-[#FAF6F0] p-5 shadow-2xl transition-all duration-200"
            : "fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-[9999] w-[90vw] max-w-[440px] rounded-2xl border border-[#E8DFD8] bg-[#FAF6F0] p-6 shadow-2xl"
        }
        style={!isMobile && targetRect && popoverPos ? { top: popoverPos.top, left: popoverPos.left } : undefined}
      >
        {/* Mobile handle indicator */}
        {isMobile && <div className="mx-auto mb-3 h-1 w-12 rounded-full bg-stone-300" />}

        {/* Card Header: Step counter + close */}
        <div className="flex items-center justify-between border-b border-[#E8DFD8]/80 pb-3">
          <div className="flex items-center gap-2">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-primary/10 text-primary">
              <Sprout className="h-3.5 w-3.5" />
            </span>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#2A4034]">
              Bước {stepIndex + 1}/{TOUR_STEPS.length}
            </span>
          </div>

          <button
            type="button"
            onClick={skipTour}
            className="rounded-full p-1 text-[#6E6259] hover:bg-black/5 hover:text-[#231F1D] transition-colors"
            aria-label="Đóng hoặc bỏ qua hướng dẫn"
            title="Bỏ qua hướng dẫn (Esc)"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Title & Description */}
        <div className="mt-3.5 space-y-2">
          <h2 className="font-heading text-base sm:text-lg font-bold text-[#231F1D] leading-snug">
            {currentStep.title}
          </h2>
          {formatDescription(currentStep.description)}
        </div>

        {/* Steps 20-21 Legal Opt-in Notice & Self-tune button */}
        {isSettingsStep && (
          <div className="mt-3 rounded-xl border border-amber-300/60 bg-amber-50/70 p-2.5">
            <p className="text-[11px] text-amber-900 leading-tight">
              ⚖️ <em>Quy tắc pháp lý VN:</em> Tùy chọn quyền riêng tư &amp; email mặc định <strong>TẮT</strong>. Bạn hoàn toàn làm chủ việc bật hay tắt.
            </p>
            <button
              type="button"
              onClick={hideTemporarily}
              className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-primary underline hover:opacity-80"
            >
              <Sliders className="h-3 w-3" />
              Tự chỉnh cài đặt (tạm thu gọn hướng dẫn)
            </button>
          </div>
        )}

        {/* Footer actions */}
        <div className="mt-5 flex items-center justify-between pt-3 border-t border-[#E8DFD8]/80">
          <button
            type="button"
            onClick={skipTour}
            className="text-xs font-medium text-[#6E6259] hover:text-[#231F1D] hover:underline transition-colors"
          >
            Bỏ qua hướng dẫn
          </button>

          <div className="flex items-center gap-2">
            {stepIndex > 0 && (
              <button
                type="button"
                onClick={prevStep}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-white px-3.5 py-1.5 text-xs font-medium text-[#231F1D] hover:bg-stone-50 transition-colors shadow-xs"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Quay lại
              </button>
            )}

            <button
              type="button"
              onClick={nextStep}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-white hover:opacity-90 transition-opacity shadow-sm"
            >
              {isLastStep ? (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  Hoàn tất hướng dẫn ✨
                </>
              ) : (
                <>
                  Tiếp theo
                  <ChevronRight className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
