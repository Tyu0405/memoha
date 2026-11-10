import type { PlaceSelection, SavedActivityPlace } from "../places/activity-types.ts";

export interface InteractionType {
  typeId: string;
  userId: string;
  name: string;
  icon: string;
  isSystem: boolean;
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface InteractionParticipant {
  relativeId: string;
  fullName: string;
  nickname?: string | null;
  relationshipGroup?: string;
}

export interface InteractionNote {
  interactionId: string;
  userId: string;
  relativeId: string | null;
  relativeIds: string[];
  participants: InteractionParticipant[];
  eventId: string | null;
  eventTitle?: string | null;
  interactionType: string;
  interactionTypeId: string | null;
  typeIcon?: string | null;
  contextMode?: "EVENT" | "CUSTOM";
  occurredAtUtc: Date;
  note: string;
  createdAt: Date;
  place?: SavedActivityPlace | null;
  version?: string;
}

export interface RecordInteractionInput {
  relativeId?: string;
  relativeIds?: string[];
  type?: string;
  interactionTypeId?: string | null;
  contextMode?: "EVENT" | "CUSTOM";
  eventId?: string | null;
  occurredAtUtc: Date | string;
  note: string;
  place?: PlaceSelection | null;
}

export interface ListInteractionsQuery {
  relativeId?: string;
  eventId?: string;
  typeId?: string;
  fromUtc?: string;
  toUtc?: string;
  q?: string;
  page?: number;
  pageSize?: number;
}

export interface ListInteractionsResult {
  items: InteractionNote[];
  total: number;
  page: number;
  pageSize: number;
}

export const ALLOWED_INTERACTION_ICONS = [
  "Phone",
  "Users",
  "MessageSquare",
  "Utensils",
  "MoreHorizontal",
  "Coffee",
  "Heart",
  "Gift",
  "Camera",
  "Calendar",
  "Smile",
  "Briefcase",
  "Mail",
  "MapPin",
  "Music",
  "Compass",
  "Star",
  "Award",
  "Book",
  "Flame",
  "Globe",
  "Flag",
  "Sun",
  "ShoppingBag",
  "Sparkles",
  "Video",
  "Send",
  "Car",
  "Plane",
  "Wine",
  "Cake",
] as const;

export type AllowedInteractionIcon = typeof ALLOWED_INTERACTION_ICONS[number];
