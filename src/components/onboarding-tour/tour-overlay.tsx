"use client";

import React, { useEffect, useState, useRef, useCallback } from "react";
import { useTour } from "./tour-context.tsx";
import { Sprout, ChevronLeft, ChevronRight, X, RotateCcw } from "lucide-react";

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function TourOverlay() {
  const {
    active,
    screenTitle,
    localStepIndex,
    totalSteps,
    currentStep,
    nextStep,
    prevStep,
    skipTour,
    completeTour,
    isTemporarilyHidden,
  } = useTour();

  const [targetRect, setTargetRect] = useState<Rect | null>(null);
  const [targetFound, setTargetFound] = useState<boolean>(true);
  const [isMobile, setIsMobile] = useState(false);
  const [popoverPos, setPopoverPos] = useState<{ top?: number; left?: number } | null>(null);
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

  // Update target rect with visibility check
  const updateRect = useCallback(() => {
    if (!active || isTemporarilyHidden || !currentStep) {
      setTargetRect(null);
      setTargetFound(false);
      return;
    }

    const anchorName = currentStep.anchor;
    const candidates = Array.from(document.querySelectorAll(`[data-tour="${anchorName}"]`)) as HTMLElement[];

    // Find the first visible and connected candidate
    const el = candidates.find((node) => {
      if (!node.isConnected) return false;
      const style = window.getComputedStyle(node);
      if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
        return false;
      }
      const b = node.getBoundingClientRect();
      return b.width > 0 && b.height > 0;
    });

    if (el) {
      const initialB = el.getBoundingClientRect();
      const isOutOfView =
        initialB.top < 70 ||
        initialB.bottom > window.innerHeight - 70 ||
        initialB.left < 0 ||
        initialB.right > window.innerWidth;

      if (isOutOfView) {
        try {
          const blockAlign = currentStep.placement === "top" ? "end" : "center";
          el.scrollIntoView({ behavior: "instant", block: blockAlign, inline: "nearest" });
        } catch {
          // ignore
        }
      }

      const b = el.getBoundingClientRect();
      const pad = 8;
      const x = Math.max(0, b.left - pad);
      const y = Math.max(0, b.top - pad);
      const width = b.width + pad * 2;
      const height = b.height + pad * 2;

      setTargetRect({ x, y, width, height });
      setTargetFound(true);

      // Calculate desktop popover position
      if (window.innerWidth >= 768) {
        const measuredHeight = popoverRef.current ? popoverRef.current.offsetHeight : 0;
        const popoverWidth = 420;
        const popoverHeight = Math.max(measuredHeight, 380);
        const spaceBelow = window.innerHeight - (y + height);
        const spaceAbove = y;

        let top: number;
        const left = Math.max(20, Math.min(x + (width - popoverWidth) / 2, window.innerWidth - popoverWidth - 20));

        const preferTop = currentStep.placement === "top";
        if (preferTop) {
          if (spaceAbove >= popoverHeight + 16 || spaceAbove >= spaceBelow) {
            top = y - popoverHeight - 14;
          } else {
            top = y + height + 14;
          }
        } else {
          if (spaceBelow >= popoverHeight + 16 || spaceBelow >= spaceAbove) {
            top = y + height + 14;
          } else {
            top = y - popoverHeight - 14;
          }
        }

        // Strictly clamp within viewport
        const maxTop = Math.max(20, window.innerHeight - popoverHeight - 20);
        top = Math.max(20, Math.min(top, maxTop));

        setPopoverPos({ top, left });
      }
    } else {
      // Bounded fallback: Element not visible or missing on current screen
      setTargetRect(null);
      setTargetFound(false);
      setPopoverPos(null);
    }
  }, [active, isTemporarilyHidden, currentStep]);

  useEffect(() => {
    updateRect();
    const interval = setInterval(updateRect, 300);
    window.addEventListener("scroll", updateRect, { passive: true });
    window.addEventListener("resize", updateRect);

    return () => {
      clearInterval(interval);
      window.removeEventListener("scroll", updateRect);
      window.removeEventListener("resize", updateRect);
    };
  }, [updateRect]);

  // Keyboard navigation: Escape always skips, Arrow keys navigate local steps
  useEffect(() => {
    if (!active || isTemporarilyHidden) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        skipTour();
        return;
      }

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === "ArrowRight") {
        e.preventDefault();
        nextStep();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        prevStep();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [active, isTemporarilyHidden, skipTour, nextStep, prevStep]);

  // Trap focus inside popover when active
  useEffect(() => {
    if (!active || isTemporarilyHidden || !popoverRef.current) return;
    const focusable = popoverRef.current.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    if (focusable.length > 0) {
      focusable[0].focus();
    }
  }, [active, currentStep, isTemporarilyHidden]);

  if (!active || isTemporarilyHidden || !currentStep) {
    return null;
  }

  const isLastStep = localStepIndex >= totalSteps - 1;
  const isFirstStep = localStepIndex === 0;

  // Render markdown bold/italic helper
  function renderDescription(text: string) {
    return (
      <div className="space-y-2 text-sm leading-relaxed text-[#5C4D44]">
        {text.split("\n\n").map((paragraph, pIdx) => {
          const parts = paragraph.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
          return (
            <p key={pIdx}>
              {parts.map((part, idx) => {
                if (part.startsWith("**") && part.endsWith("**")) {
                  return <strong key={idx} className="font-semibold text-[#1C1410]">{part.slice(2, -2)}</strong>;
                }
                if (part.startsWith("*") && part.endsWith("*")) {
                  return <em key={idx} className="italic text-[#3C2D24]">{part.slice(1, -1)}</em>;
                }
                if (part.startsWith("`") && part.endsWith("`")) {
                  return (
                    <code key={idx} className="rounded bg-orange-100/70 px-1.5 py-0.5 font-mono text-xs text-primary">
                      {part.slice(1, -1)}
                    </code>
                  );
                }
                return part;
              })}
            </p>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className="onboarding-tour-root fixed inset-0 z-[9990] overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={`Hướng dẫn ${screenTitle || "màn hình"}`}
    >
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
            ? "fixed z-[9999] w-[420px] max-h-[calc(100vh-40px)] overflow-y-auto rounded-2xl border border-[#E8DFD8] bg-[#FAF6F0] p-5 shadow-2xl transition-all duration-200"
            : "fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-[9999] w-[90vw] max-w-[440px] rounded-2xl border border-[#E8DFD8] bg-[#FAF6F0] p-6 shadow-2xl"
        }
        style={!isMobile && targetRect && popoverPos ? { top: popoverPos.top, left: popoverPos.left } : undefined}
      >
        {isMobile && <div className="mx-auto mb-3 h-1 w-12 rounded-full bg-stone-300" />}

        {/* Card Header: Local Step counter + Screen Title + close */}
        <div className="flex items-center justify-between border-b border-[#E8DFD8]/80 pb-3">
          <div className="flex items-center gap-2">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-primary/10 text-primary">
              <Sprout className="h-3.5 w-3.5" />
            </span>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#2A4034]">
              Bước {localStepIndex + 1}/{totalSteps}
            </span>
            {screenTitle && (
              <span className="rounded-full bg-stone-200/60 px-2 py-0.5 text-[10px] font-medium text-stone-700">
                {screenTitle}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={skipTour}
            className="grid h-7 w-7 place-items-center rounded-full text-stone-400 transition-colors hover:bg-stone-200 hover:text-stone-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            aria-label="Đóng hướng dẫn"
            title="Đóng hướng dẫn (Esc)"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Card Body */}
        <div className="py-4 space-y-3">
          {!targetFound && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              <p className="font-semibold">Nội dung hướng dẫn này chưa sẵn sàng trên màn hình này.</p>
              <p className="mt-0.5 text-amber-700">Bạn có thể thử lại, bấm tiếp tục hoặc đóng hướng dẫn.</p>
            </div>
          )}
          <h3 className="font-heading text-base font-bold text-[#1C1410] leading-snug">
            {currentStep.title}
          </h3>
          {renderDescription(currentStep.description)}
        </div>

        {/* Card Footer: Navigation buttons */}
        <div className="flex items-center justify-between border-t border-[#E8DFD8]/80 pt-3.5">
          <div>
            {!targetFound ? (
              <button
                type="button"
                onClick={updateRect}
                className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Thử lại</span>
              </button>
            ) : !isFirstStep ? (
              <button
                type="button"
                onClick={prevStep}
                className="inline-flex items-center gap-1 rounded-full border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Quay lại</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={skipTour}
                className="text-xs text-stone-500 hover:text-stone-800 transition-colors"
              >
                Bỏ qua
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!isFirstStep && (
              <button
                type="button"
                onClick={skipTour}
                className="text-xs text-stone-500 hover:text-stone-800 transition-colors mr-1"
              >
                Bỏ qua
              </button>
            )}

            <button
              type="button"
              onClick={isLastStep ? completeTour : nextStep}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              <span>{isLastStep ? "Hoàn tất" : "Tiếp tục"}</span>
              {!isLastStep && <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
