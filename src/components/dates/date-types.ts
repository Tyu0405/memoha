export type JourneyTheme = "GOLDEN_SUN" | "NEBULA_PURPLE" | "AMBER_GLOW" | "EMERALD_AURORA";
export type JourneyStatus = "PLANNED" | "ONGOING" | "COMPLETED" | "CANCELLED";
export type TimeSlot = "MORNING" | "NOON" | "AFTERNOON" | "EVENING" | "LATE_NIGHT" | "CUSTOM";

export interface JourneyStopSummary {
  stopId: string;
  orderIndex: number;
  timeSlot: TimeSlot;
  specificTime: string | null;
  locationName: string;
  participantNames: string[];
  mediaCount: number;
  thumbnailUrl: string | null;
}

export interface JourneySummary {
  journeyId: string;
  title: string;
  journeyDate: string;
  status: JourneyStatus;
  theme: JourneyTheme;
  canvasPosition: { x: number | null; y: number | null };
  totals: Array<{ currency: string; amount: number }>;
  stops: JourneyStopSummary[];
  updatedAt: string;
}

export interface JourneyParticipant {
  relativeId: string | null;
  nameSnapshot: string;
  role: "MAIN" | "COMPANION";
  isHidden: boolean;
}

export interface JourneyGift {
  deliveryId: string;
  giftNameSnapshot: string;
  relativeNameSnapshot: string;
  status: "IDEA" | "PREPARING" | "ORDERED" | "GIFTED" | "CANCELLED";
  givenAt: string | null;
  reaction: "LOVED" | "NEUTRAL" | "UNUSED" | null;
}

export interface JourneyMedia {
  mediaId: string;
  kind: "IMAGE" | "VIDEO";
  mimeType: string;
  sizeBytes: number;
  durationSeconds: number | null;
  caption: string | null;
  sortOrder: number;
  contentUrl: string;
  thumbnailUrl: string;
}

export type JourneyPayer =
  | { type: "USER" | "SPLIT" }
  | { type: "PARTICIPANT"; relativeId: string | null; nameSnapshot: string }
  | { type: "OTHER"; label: string };

export interface JourneyStopDetail extends JourneyStopSummary {
  locationAddress: string | null;
  expenseAmount: number;
  expenseCurrency: string;
  payer: JourneyPayer;
  expenseNote: string | null;
  stopNotes: string | null;
  participants: JourneyParticipant[];
  gifts: JourneyGift[];
  media: JourneyMedia[];
}

export interface JourneyDetail extends Omit<JourneySummary, "stops"> {
  takeawayNotes: string | null;
  stops: JourneyStopDetail[];
}

export interface StagedMedia {
  mediaId: string;
  kind: "IMAGE";
  mimeType: string;
  sizeBytes: number;
  durationSeconds: null;
  caption: null;
  state: "STAGED";
  expiresAt: string;
  thumbnailUrl: string;
}

export interface RelativeOption {
  relativeId: string;
  fullName: string;
  nickname: string | null;
  relationshipGroup?: string;
}

export interface GiftOption {
  giftId: string;
  relativeId: string;
  relativeName: string;
  giftNameSnapshot: string;
  status: "IDEA" | "ORDERED" | "READY" | "GIVEN";
  imageUrl?: string | null;
}

export function apiMessage(value: unknown, fallback: string) {
  if (!value || typeof value !== "object") return fallback;
  const root = value as { error?: { message?: unknown }; message?: unknown };
  if (typeof root.error?.message === "string") return root.error.message;
  if (typeof root.message === "string") return root.message;
  return fallback;
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat("vi-VN", { day: "numeric", month: "long", year: "numeric" })
    .format(new Date(`${value}T12:00:00`));
}

export function formatMoney(amount: number, currency: string) {
  try { return new Intl.NumberFormat("vi-VN", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount); }
  catch { return `${new Intl.NumberFormat("vi-VN").format(amount)} ${currency}`; }
}

export const statusLabel: Record<JourneyStatus, string> = {
  PLANNED: "Sắp tới", ONGOING: "Đang diễn ra", COMPLETED: "Đã hoàn thành", CANCELLED: "Đã hủy",
};

export const timeSlotLabel: Record<TimeSlot, string> = {
  MORNING: "Buổi sáng", NOON: "Buổi trưa", AFTERNOON: "Buổi chiều", EVENING: "Buổi tối", LATE_NIGHT: "Đêm muộn", CUSTOM: "Giờ riêng",
};

export const themeColors: Record<JourneyTheme, { node: string; glow: string; label: string }> = {
  GOLDEN_SUN: { node: "#fde047", glow: "rgba(253,224,71,.5)", label: "Nắng vàng" },
  NEBULA_PURPLE: { node: "#c4b5fd", glow: "rgba(196,181,253,.5)", label: "Tinh vân tím" },
  AMBER_GLOW: { node: "#fdba74", glow: "rgba(253,186,116,.5)", label: "Ánh hổ phách" },
  EMERALD_AURORA: { node: "#ee8f67", glow: "rgba(110,231,183,.5)", label: "Cực quang lục" },
};
