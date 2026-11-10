export const VALID_PLACE_CATEGORIES = [
  "RESTAURANT",
  "CAFE",
  "ROOFTOP",
  "WORKSHOP",
  "EXPERIENCE",
] as const;

export const VALID_PRICE_BANDS = [
  "UNDER_300K",
  "FROM_300K_TO_1M",
  "OVER_1M",
  "FLEXIBLE",
] as const;

export type PlaceCategory = (typeof VALID_PLACE_CATEGORIES)[number];
export type PlacePriceBand = (typeof VALID_PRICE_BANDS)[number];
export type ShareStatus = "PRIVATE" | "PENDING_REVIEW" | "PUBLISHED" | "REJECTED";

export interface PublicPlace {
  placeId: string;
  title: string;
  category: PlaceCategory;
  city: string;
  district: string | null;
  address: string | null;
  priceBand: PlacePriceBand;
  avgPriceVnd: number | null;
  priceNote: string | null;
  vibeTags: string[];
  tabooTags: string[];
  summary: string | null;
  storyMarkdown: string | null;
  dishesToTry: string | null;
  imageUrl: string | null;
  mapUrl: string | null;
  bookingUrl: string | null;
  affiliateBookingUrl?: string | null;
  authorDisplayName: string | null;
  isFeatured: boolean;
  isActive?: boolean;
  updatedAt: string;
  version: string;
  rowVersionHex?: string;
}

export interface UserPlace {
  userPlaceId: string;
  title: string;
  category: PlaceCategory;
  city: string;
  district: string | null;
  address: string | null;
  priceBand: PlacePriceBand;
  avgPriceVnd: number | null;
  favoriteDishes: string | null;
  vibeTags: string[];
  tabooTags: string[];
  privateNotes: string | null;
  publicStoryMarkdown: string | null;
  authorAlias: string | null;
  imageUrl: string | null;
  mapUrl: string | null;
  shareStatus: ShareStatus;
  publishedCatalogPlaceId: string | null;
  thirdPartyConsentAttested: boolean;
  reviewReason: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  version: string;
  rowVersionHex?: string;
}

export interface SubmissionDTO {
  userPlaceId: string;
  moderationStatus?: string;
  submittedAt?: string;
  rowVersionHex?: string;
  shareStoryTitle?: string;
  shareReviewMarkdown?: string;
  title: string;
  category: PlaceCategory;
  city: string;
  district: string | null;
  address: string | null;
  priceBand: PlacePriceBand;
  avgPriceVnd: number | null;
  favoriteDishes: string | null;
  vibeTags: string[];
  tabooTags: string[];
  publicStoryMarkdown: string;
  authorAlias: string;
  imageUrl: string | null;
  mapUrl: string | null;
  thirdPartyConsentAttested: boolean;
  createdAt: string;
  updatedAt: string;
  version: string;
}

export interface CreateUserPlaceInput {
  title: string;
  category: PlaceCategory;
  city: string;
  district?: string | null;
  address?: string | null;
  priceBand?: PlacePriceBand;
  avgPriceVnd?: number | null;
  favoriteDishes?: string | null;
  vibeTags?: string[];
  tabooTags?: string[];
  privateNotes?: string | null;
  publicStoryMarkdown?: string | null;
  authorAlias?: string | null;
  imageUrl?: string | null;
  mapUrl?: string | null;
}

export interface UpdateUserPlaceInput {
  title?: string;
  category?: PlaceCategory;
  city?: string;
  district?: string | null;
  address?: string | null;
  priceBand?: PlacePriceBand;
  avgPriceVnd?: number | null;
  favoriteDishes?: string | null;
  vibeTags?: string[];
  tabooTags?: string[];
  privateNotes?: string | null;
  publicStoryMarkdown?: string | null;
  authorAlias?: string | null;
  imageUrl?: string | null;
  mapUrl?: string | null;
}

export interface SubmitPlaceInput {
  publicStoryMarkdown?: string;
  authorAlias?: string;
  thirdPartyConsentAttested: boolean;
  storyTitle?: string;
  reviewMarkdown?: string;
  tips?: string;
}

export interface PlaceRecommendationFilter {
  city?: string;
  lifestyle?: string;
  budgetRange?: string;
  tabooTags?: string[];
  relativeId?: string;
}

export interface RecommendedPlaceItem extends PublicPlace {
  matchScore: number;
  matchReason: string;
}

export interface PlaceRecommendationsResponse {
  items: RecommendedPlaceItem[];
  warnings: string[];
}
