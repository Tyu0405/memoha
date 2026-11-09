"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from "react";
import { usePathname } from "next/navigation";
import { TOUR_STEPS, type TourStep } from "./tour-steps.ts";
import { resolveTourScope, type TourScope } from "./tour-scope.ts";
import type { OnboardingTourStatus } from "../../features/onboarding-tour/types.ts";

export interface TourContextValue {
  available: boolean;
  active: boolean;
  screenId: string | null;
  screenTitle: string | null;
  mode: "initial" | "replay";
  stepIndex: number; // Global source step index (0-based) for backward compatibility (e.g. 4..6 in Relationships)
  localStepIndex: number; // 0-based index within local screen steps
  totalSteps: number; // Count of steps in current screen
  currentStep: TourStep | null;
  localSteps: TourStep[];
  isTemporarilyHidden: boolean;
  statusMessage: string | null;
  clearStatusMessage: () => void;
  startTour: (mode?: unknown, startStep?: number) => void;
  nextStep: () => void;
  prevStep: () => void;
  goToLocalStep: (index: number) => void;
  skipTour: () => void;
  completeTour: () => void;
  hideTemporarily: () => void;
  resumeTour: () => void;
  // Legacy backward-compatibility stubs:
  isWelcomeOpen: boolean;
  closeWelcomeModal: () => void;
  isLoading: boolean;
  status: OnboardingTourStatus | null;
}

const TourContext = createContext<TourContextValue | null>(null);

interface TourProviderProps {
  actorId?: string;
  actorRole?: "USER" | "CATALOG_ADMIN";
  section?: "user" | "catalog";
  children: React.ReactNode;
}

export function TourProvider({
  actorId,
  actorRole = "USER",
  section = "user",
  children,
}: TourProviderProps) {
  const pathname = usePathname();

  // Role Gate: Only USER role on 'user' section with valid actorId is enabled
  const enabled = section === "user" && actorRole === "USER" && Boolean(actorId);

  // Runtime search string to avoid Suspense de-opt in layout wrapper
  const [searchString, setSearchString] = useState("");
  useEffect(() => {
    if (typeof window !== "undefined") {
      setSearchString(window.location.search);
    }
  }, [pathname]);

  // Clean up legacy global sessionStorage on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const legacyStorageKey = `memoha_tour_${actorId || "anon"}_v1`;
        const legacyDismissKey = `memoha_tour_dismissed_${actorId || "anon"}`;
        sessionStorage.removeItem(legacyStorageKey);
        sessionStorage.removeItem(legacyDismissKey);
      } catch {
        // Storage access may be restricted
      }
    }
  }, [actorId]);

  // Resolve scope for the current route
  const currentScope: TourScope = useMemo(() => {
    if (!enabled) {
      return {
        available: false,
        screenId: null,
        screenTitle: null,
        sourceIndices: [],
        localSteps: [],
        message: "Màn hình này không hỗ trợ hướng dẫn.",
      };
    }
    return resolveTourScope(pathname, searchString);
  }, [enabled, pathname, searchString]);

  // Tour runtime state (Manual-only, pure React state, no auto-popup, no global persistence)
  const [active, setActive] = useState(false);
  const [localStepIndex, setLocalStepIndex] = useState(0);
  const [isTemporarilyHidden, setIsTemporarilyHidden] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Track the route identity where the tour started
  const startedRouteKey = useRef<string | null>(null);
  const currentRouteKey = `${pathname}?${searchString}`;

  // Route Change Cleanup: If the user changes routes or tabs while tour is active, close immediately
  useEffect(() => {
    if (active && startedRouteKey.current && startedRouteKey.current !== currentRouteKey) {
      setActive(false);
      setLocalStepIndex(0);
      setIsTemporarilyHidden(false);
      startedRouteKey.current = null;
    }
  }, [currentRouteKey, active]);

  // Derived current step and compatibility global index
  const currentStep =
    active && currentScope.localSteps.length > 0
      ? currentScope.localSteps[Math.min(localStepIndex, currentScope.localSteps.length - 1)]
      : null;

  // Global stepIndex compatibility (0-based): e.g. Relationships mobile drilldown relies on 4..6
  const stepIndex = currentStep ? currentStep.step - 1 : 0;
  const totalSteps = currentScope.localSteps.length;

  const startTour = useCallback((_mode?: unknown, _startStep?: number) => {
    if (!enabled) return;

    if (!currentScope.available) {
      setStatusMessage(currentScope.message || "Màn hình này chưa có hướng dẫn riêng.");
      return;
    }

    setStatusMessage(null);
    startedRouteKey.current = `${pathname}?${typeof window !== "undefined" ? window.location.search : ""}`;
    setLocalStepIndex(0);
    setIsTemporarilyHidden(false);
    setActive(true);
  }, [enabled, currentScope, pathname]);

  const skipTour = useCallback(() => {
    setActive(false);
    setIsTemporarilyHidden(false);
    setLocalStepIndex(0);
    startedRouteKey.current = null;
  }, []);

  const completeTour = useCallback(() => {
    setActive(false);
    setIsTemporarilyHidden(false);
    setLocalStepIndex(0);
    startedRouteKey.current = null;
  }, []);

  const nextStep = useCallback(() => {
    if (!active) return;
    if (localStepIndex < totalSteps - 1) {
      setLocalStepIndex((prev) => prev + 1);
    } else {
      completeTour();
    }
  }, [active, localStepIndex, totalSteps, completeTour]);

  const prevStep = useCallback(() => {
    if (!active) return;
    if (localStepIndex > 0) {
      setLocalStepIndex((prev) => prev - 1);
    }
  }, [active, localStepIndex]);

  const goToLocalStep = useCallback(
    (index: number) => {
      if (!active) return;
      if (index >= 0 && index < totalSteps) {
        setLocalStepIndex(index);
      }
    },
    [active, totalSteps]
  );

  const hideTemporarily = useCallback(() => {
    setIsTemporarilyHidden(true);
  }, []);

  const resumeTour = useCallback(() => {
    setIsTemporarilyHidden(false);
  }, []);

  const clearStatusMessage = useCallback(() => {
    setStatusMessage(null);
  }, []);

  const value: TourContextValue = {
    available: enabled && currentScope.available,
    active: enabled && active,
    screenId: currentScope.screenId,
    screenTitle: currentScope.screenTitle,
    mode: "replay",
    stepIndex,
    localStepIndex,
    totalSteps,
    currentStep,
    localSteps: currentScope.localSteps,
    isTemporarilyHidden,
    statusMessage,
    clearStatusMessage,
    startTour,
    nextStep,
    prevStep,
    goToLocalStep,
    skipTour,
    completeTour,
    hideTemporarily,
    resumeTour,
    // Stubs for backward compatibility
    isWelcomeOpen: false,
    closeWelcomeModal: () => {},
    isLoading: false,
    status: null,
  };

  return <TourContext.Provider value={value}>{children}</TourContext.Provider>;
}

export function useTour(): TourContextValue {
  const context = useContext(TourContext);
  if (!context) {
    throw new Error("useTour must be used within a TourProvider");
  }
  return context;
}
