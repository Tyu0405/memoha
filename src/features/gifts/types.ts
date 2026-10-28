export type GiftStatus = "IDEA" | "ORDERED" | "READY" | "GIVEN";

export interface GiftInput {
  relativeId: string;
  giftName?: string;
  catalogItemId?: string | null;
  targetOccasion?: string | null;
  directProductUrl?: string | null;
}

export interface UserGift {
  giftId: string;
  userId: string;
  relativeId: string;
  relativeName: string;
  catalogItemId: string | null;
  giftNameSnapshot: string;
  status: GiftStatus;
  targetOccasion: string | null;
  directProductUrl: string | null;
  givenAt: string | null;
  reactionNote: string | null;
  createdAt: Date;
  updatedAt: Date;
}
