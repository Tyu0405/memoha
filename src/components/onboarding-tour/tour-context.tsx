"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import { useRouter, usePathname } from "next/navigation";
import { TOUR_STEPS, type TourStep } from "./tour-steps.ts";
import type { OnboardingTourStatus } from "../../features/onboarding-tour/types.ts";

export interface TourContextValue {
  active: boolean;
  mode: "initial" | "replay";
  stepIndex: number;
  currentStep: TourStep;
  status: OnboardingTourStatus | null;
  isWelcomeOpen: boolean;
  isTemporarilyHidden: boolean;
  isLoading: boolean;
  startTour: (mode?: "initial" | "replay", startStep?: number) => void;
  nextStep: () => void;
  prevStep: () => void;
  goToStep: (index: number) => void;
  skipTour: () => void;
  completeTour: () => void;
  hideTemporarily: () => void;
  resumeTour: () => void;
  closeWelcomeModal: () => void;
}

const TourContext = createContext<TourContextValue | null>(null);

const STORAGE_PREFIX = "memoha_tour_";
const STORAGE_VERSION = "_v1";

interface TourStorageState {
  active: boolean;
  mode: "initial" | "replay";
  stepIndex: number;
}

export function TourProvider({
  actorId,
  children,
}: {
  actorId?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();

  const [status, setStatus] = useState<OnboardingTourStatus | null>(null);
  const [active, setActive] = useState(false);
  const [mode, setMode] = useState<"initial" | "replay">("initial");
  const [stepIndex, setStepIndex] = useState(0);
  const [isWelcomeOpen, setIsWelcomeOpen] = useState(false);
  const [isTemporarilyHidden, setIsTemporarilyHidden] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const storageKey = `${STORAGE_PREFIX}${actorId || "anon"}${STORAGE_VERSION}`;
  const dismissKey = `memoha_tour_dismissed_${actorId || "anon"}`;

  // 1. Fetch tour status on mount
  useEffect(() => {
    let mounted = true;
    async function fetchTourStatus() {
      try {
        const res = await fetch("/api/settings/onboarding-tour", { cache: "no-store" });
        if (!res.ok) {
          if (mounted) setIsLoading(false);
          return;
        }
        const data = await res.json();
        if (!mounted) return;
        setStatus(data.status);

        // Check if there is an in-flight tour in sessionStorage
        const saved = sessionStorage.getItem(storageKey);
        if (saved) {
          try {
            const parsed: TourStorageState = JSON.parse(saved);
            if (parsed.active && typeof parsed.stepIndex === "number") {
              setActive(true);
              setMode(parsed.mode || "initial");
              setStepIndex(Math.min(Math.max(0, parsed.stepIndex), TOUR_STEPS.length - 1));
              setIsLoading(false);
              return;
            }
          } catch {
            // invalid session storage
          }
        }

        // If NOT_STARTED and not dismissed in this session, open Welcome modal on /home
        if (data.status === "NOT_STARTED") {
          const dismissed = sessionStorage.getItem(dismissKey);
          if (!dismissed) {
            setIsWelcomeOpen(true);
          }
        }
      } catch (err) {
        console.error("Failed to fetch tour status:", err);
      } finally {
        if (mounted) setIsLoading(false);
      }
    }

    void fetchTourStatus();
    return () => {
      mounted = false;
    };
  }, [storageKey, dismissKey]);

  // Persist tour progress to sessionStorage
  const persistState = useCallback(
    (nextActive: boolean, nextMode: "initial" | "replay", nextIndex: number) => {
      if (nextActive) {
        const state: TourStorageState = {
          active: nextActive,
          mode: nextMode,
          stepIndex: nextIndex,
        };
        sessionStorage.setItem(storageKey, JSON.stringify(state));
      } else {
        sessionStorage.removeItem(storageKey);
      }
    },
    [storageKey]
  );

  const startTour = useCallback(
    (tourMode: "initial" | "replay" = "initial", startStep = 0) => {
      setIsWelcomeOpen(false);
      setIsTemporarilyHidden(false);
      setActive(true);
      setMode(tourMode);
      const safeIndex = Math.min(Math.max(0, startStep), TOUR_STEPS.length - 1);
      setStepIndex(safeIndex);
      persistState(true, tourMode, safeIndex);

      const targetRoute = TOUR_STEPS[safeIndex].route;
      if (pathname !== targetRoute) {
        router.push(targetRoute);
      }
    },
    [pathname, router, persistState]
  );

  const goToStep = useCallback(
    (index: number) => {
      const safeIndex = Math.min(Math.max(0, index), TOUR_STEPS.length - 1);
      setStepIndex(safeIndex);
      setIsTemporarilyHidden(false);
      persistState(true, mode, safeIndex);

      const targetRoute = TOUR_STEPS[safeIndex].route;
      if (pathname !== targetRoute) {
        router.push(targetRoute);
      }
    },
    [mode, pathname, router, persistState]
  );

  const nextStep = useCallback(() => {
    if (stepIndex < TOUR_STEPS.length - 1) {
      goToStep(stepIndex + 1);
    } else {
      completeTour();
    }
  }, [stepIndex, goToStep]);

  const prevStep = useCallback(() => {
    if (stepIndex > 0) {
      goToStep(stepIndex - 1);
    }
  }, [stepIndex, goToStep]);

  const skipTour = useCallback(async () => {
    setActive(false);
    setIsWelcomeOpen(false);
    setIsTemporarilyHidden(false);
    sessionStorage.removeItem(storageKey);
    sessionStorage.setItem(dismissKey, "true");

    // Only patch DB to SKIPPED if initial tour and not already COMPLETED
    if (mode === "initial" && status !== "COMPLETED") {
      try {
        await fetch("/api/settings/onboarding-tour", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "SKIPPED" }),
        });
        setStatus("SKIPPED");
      } catch (err) {
        console.error("Failed to patch tour status to SKIPPED:", err);
      }
    }
  }, [mode, status, storageKey, dismissKey]);

  const completeTour = useCallback(async () => {
    setActive(false);
    setIsTemporarilyHidden(false);
    sessionStorage.removeItem(storageKey);

    // Call celebration confetti if dynamically imported or window confetti
    try {
      const confetti = (await import("canvas-confetti")).default;
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
        colors: ["#FA7C48", "#2A4034", "#FFD166", "#06D6A0", "#118AB2"],
      });
    } catch {
      // Confetti optional
    }

    try {
      await fetch("/api/settings/onboarding-tour", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "COMPLETED" }),
      });
      setStatus("COMPLETED");
    } catch (err) {
      console.error("Failed to patch tour status to COMPLETED:", err);
    }
  }, [storageKey]);

  const hideTemporarily = useCallback(() => {
    setIsTemporarilyHidden(true);
  }, []);

  const resumeTour = useCallback(() => {
    setIsTemporarilyHidden(false);
  }, []);

  const closeWelcomeModal = useCallback(() => {
    setIsWelcomeOpen(false);
    sessionStorage.setItem(dismissKey, "true");
  }, [dismissKey]);

  // Keyboard navigation
  useEffect(() => {
    if (!active || isTemporarilyHidden) return;

    function handleKeyDown(e: KeyboardEvent) {
      // Don't trigger if user is typing in an input, textarea, or select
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
      } else if (e.key === "Escape") {
        e.preventDefault();
        void skipTour();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [active, isTemporarilyHidden, nextStep, prevStep, skipTour]);

  const currentStep = TOUR_STEPS[stepIndex] || TOUR_STEPS[0];

  const value: TourContextValue = {
    active,
    mode,
    stepIndex,
    currentStep,
    status,
    isWelcomeOpen,
    isTemporarilyHidden,
    isLoading,
    startTour,
    nextStep,
    prevStep,
    goToStep,
    skipTour,
    completeTour,
    hideTemporarily,
    resumeTour,
    closeWelcomeModal,
  };

  return <TourContext.Provider value={value}>{children}</TourContext.Provider>;
}

export function useTour() {
  const ctx = useContext(TourContext);
  if (!ctx) {
    throw new Error("useTour must be used within a TourProvider");
  }
  return ctx;
}
