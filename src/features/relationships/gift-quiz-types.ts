export type QuizAgeGroup =
  | "UNDER_18"
  | "AGE_18_25"
  | "AGE_26_35"
  | "AGE_36_50"
  | "OVER_50";

export type QuizLifestyle =
  | "TECH_MODERN"
  | "WELLNESS_ORGANIC"
  | "FASHION_BEAUTY"
  | "HOME_DECOR"
  | "BOOK_ART"
  | "MINIMAL_PRACTICAL"
  | "ACTIVE_SPORT";

export type QuizBudgetRange =
  | "UNDER_300K"
  | "FROM_300K_TO_1M"
  | "OVER_1M"
  | "FLEXIBLE";

export type QuizNearestOccasion =
  | "BIRTHDAY"
  | "ANNIVERSARY"
  | "WOMEN_DAY"
  | "VALENTINE"
  | "TET_HOLIDAY"
  | "THANK_YOU"
  | "SURPRISE";

export interface QuizInput {
  ageGroup: QuizAgeGroup;
  lifestyle: QuizLifestyle;
  budgetRange: QuizBudgetRange;
  nearestOccasion: QuizNearestOccasion;
}

export interface QuizRecommendationItem {
  catalogItemId: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  platform: string;
  provider: string | null;
  priceEstimateVnd: number | null;
  priceRange: string | null;
  matchScore: number;
  matchReason: string;
  affiliateUrl?: string | null;
  outboundUrl?: string | null;
}

export interface QuizResultResponse {
  relativeId: string;
  preferencesSummary: string;
  addedTags: string[];
  recommendations: QuizRecommendationItem[];
}

export interface CreateWishlistLinkInput {
  candidateItemIds: string[];
  occasionLabel?: string;
  expiresInDays?: number;
  senderName?: string | null;
}

export interface CreateWishlistLinkResponse {
  wishlistId: string;
  token: string;
  shareUrl: string;
  expiresAt: string;
}

export interface PublicWishlistGiftItem {
  catalogItemId: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
}

export interface PublicWishlistResponse {
  wishlistId: string;
  senderDisplayName: string;
  recipientDisplayName: string;
  occasionLabel: string | null;
  status: string;
  expiresAt: string;
  selectedItemIds: string[];
  guestNote: string | null;
  items: PublicWishlistGiftItem[];
}

export interface SubmitPublicWishlistInput {
  selectedItemIds: string[];
  guestNote?: string | null;
  guestConsentAccepted?: boolean;
  policyVersion?: string;
}

export interface SubmitPublicWishlistResponse {
  status: string;
  selectedCount: number;
  respondedAt: string;
  message: string;
}
