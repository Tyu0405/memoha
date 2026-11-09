import { TOUR_STEPS, type TourStep } from "./tour-steps.ts";

export interface TourScope {
  available: boolean;
  screenId: string | null;
  screenTitle: string | null;
  sourceIndices: number[];
  localSteps: TourStep[];
  message?: string;
}

/**
 * Pure resolver mapping current pathname and query params to a supported local tour scope.
 * Counts:
 * - Home: 2 steps (indices 0..1)
 * - Relationships: 5 steps (indices 2..6)
 * - Interactions: 3 steps (indices 7..9)
 * - Events: 2 steps (indices 10..11)
 * - Gifts-Ideas: 2 steps (indices 12..13)
 * - Gifts-Board: 2 steps (indices 14..15)
 * - Places: 3 steps (indices 16..18)
 * - Settings: 2 steps (indices 19..20)
 */
export function resolveTourScope(
  pathname: string,
  searchParams?: URLSearchParams | string | null
): TourScope {
  // Normalize pathname: remove trailing slash if not root
  const cleanPath = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;

  // Parse search params if string provided
  let params: URLSearchParams | null = null;
  if (typeof searchParams === "string") {
    params = new URLSearchParams(searchParams);
  } else if (searchParams instanceof URLSearchParams) {
    params = searchParams;
  }

  // 1. Dashboard / Home
  if (cleanPath === "/home") {
    const indices = [0, 1];
    return {
      available: true,
      screenId: "home",
      screenTitle: "Dashboard",
      sourceIndices: indices,
      localSteps: indices.map((i) => TOUR_STEPS[i]),
    };
  }

  // 2. Relationships
  if (cleanPath === "/relationships") {
    // If creation form query is open (?new=1), defer tour until form is closed
    if (params && params.get("new") === "1") {
      return {
        available: false,
        screenId: "relationships",
        screenTitle: "Mối quan hệ",
        sourceIndices: [],
        localSteps: [],
        message: "Vui lòng hoàn thành hoặc đóng biểu mẫu thêm mới trước khi mở hướng dẫn.",
      };
    }
    const indices = [2, 3, 4, 5, 6];
    return {
      available: true,
      screenId: "relationships",
      screenTitle: "Mối quan hệ",
      sourceIndices: indices,
      localSteps: indices.map((i) => TOUR_STEPS[i]),
    };
  }

  // 3. Interactions
  if (cleanPath === "/interactions") {
    const indices = [7, 8, 9];
    return {
      available: true,
      screenId: "interactions",
      screenTitle: "Tương tác",
      sourceIndices: indices,
      localSteps: indices.map((i) => TOUR_STEPS[i]),
    };
  }

  // 4. Events (Exact match only; /events/new is excluded)
  if (cleanPath === "/events") {
    const indices = [10, 11];
    return {
      available: true,
      screenId: "events",
      screenTitle: "Sự kiện",
      sourceIndices: indices,
      localSteps: indices.map((i) => TOUR_STEPS[i]),
    };
  }

  // 5 & 6. Gifts Views: Gifts-Board vs Gifts-Ideas
  if (cleanPath === "/gifts/board") {
    const indices = [14, 15];
    return {
      available: true,
      screenId: "gifts-board",
      screenTitle: "Bảng quà tặng",
      sourceIndices: indices,
      localSteps: indices.map((i) => TOUR_STEPS[i]),
    };
  }

  if (cleanPath === "/gifts") {
    const tab = params?.get("tab");
    if (tab === "board" || tab === "status") {
      const indices = [14, 15];
      return {
        available: true,
        screenId: "gifts-board",
        screenTitle: "Bảng quà tặng",
        sourceIndices: indices,
        localSteps: indices.map((i) => TOUR_STEPS[i]),
      };
    }
    // Default tab or tab=ideas or tab=library (redirects to ideas)
    const indices = [12, 13];
    return {
      available: true,
      screenId: "gifts-ideas",
      screenTitle: "Gợi ý quà tặng",
      sourceIndices: indices,
      localSteps: indices.map((i) => TOUR_STEPS[i]),
    };
  }

  // 7. Places
  if (cleanPath === "/places") {
    const indices = [16, 17, 18];
    return {
      available: true,
      screenId: "places",
      screenTitle: "Địa điểm",
      sourceIndices: indices,
      localSteps: indices.map((i) => TOUR_STEPS[i]),
    };
  }

  // 8. Settings (For USER role)
  if (cleanPath === "/settings") {
    const indices = [19, 20];
    return {
      available: true,
      screenId: "settings",
      screenTitle: "Cài đặt",
      sourceIndices: indices,
      localSteps: indices.map((i) => TOUR_STEPS[i]),
    };
  }

  // Explicit unsupported routes
  return {
    available: false,
    screenId: null,
    screenTitle: null,
    sourceIndices: [],
    localSteps: [],
    message: "Màn hình này chưa có hướng dẫn riêng.",
  };
}
