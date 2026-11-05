export type GiftStatus = "IDEA" | "ORDERED" | "READY" | "GIVEN";

export interface GiftInput {
  relativeId: string;
  giftName?: string;
  catalogItemId?: string | null;
  targetOccasion?: string | null;
  directProductUrl?: string | null;
  notes?: string | null;
  imageUrl?: string | null;
  eventId?: string | null;
}

export interface UserGift {
  giftId: string;
  itemId?: string;
  userId: string;
  relativeId: string;
  eventId: string | null;
  eventIds?: string[];
  relativeName: string;
  catalogItemId: string | null;
  isCustom?: boolean;
  giftNameSnapshot: string;
  status: GiftStatus;
  targetOccasion: string | null;
  directProductUrl: string | null;
  notes?: string | null;
  imageUrl?: string | null;
  archivedAt?: string | null;
  reaction?: "LOVED" | "NEUTRAL" | "UNUSED" | null;
  givenAt: string | null;
  reactionNote: string | null;
  createdAt: Date;
  updatedAt: Date;
}
