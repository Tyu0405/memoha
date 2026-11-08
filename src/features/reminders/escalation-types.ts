export type EscalationStage = "EARLY_14_DAYS" | "MID_7_DAYS" | "LAST_1_DAY";
export type EscalationStageCode = "STAGE_14D" | "STAGE_7D" | "STAGE_1D";
export type EscalationGiftStatus = "NONE" | "IDEA" | "PREPARING" | "PURCHASED" | "DELIVERED";

export interface EscalationCandidateGift {
  id: string;
  catalogItemId: string;
  title: string;
  priceVnd: number | null;
  priceRange: string | null;
  imageUrl: string | null;
  affiliateUrl: string;
  platform: string;
  provider: string | null;
  isOfficial: boolean;
  campaignBadge: {
    campaignId: string;
    title: string;
    occasionCode?: string;
    boostScore?: number;
    boostWeight?: number;
  } | null;
}

export interface EscalationIdeaGift {
  giftId: string;
  itemId?: string;
  title: string;
  status: string;
  source?: string;
}

export interface EscalationBannerEvent {
  stageLogId?: string;
  eventId: string;
  title: string;
  occasion: string;
  eventDate: string; // YYYY-MM-DD
  daysUntil: number;
  daysLeft: number;
  stageCode: EscalationStageCode;
  stage: EscalationStage;
  requiresAction: boolean;
  relative: {
    id: string;
    relativeId: string;
    name: string;
    relationshipType: string;
    avatarUrl?: string;
  };
  giftStatus: EscalationGiftStatus;
  activeGiftTitle: string | null;
  ideaGifts: EscalationIdeaGift[];
  candidateGifts: EscalationCandidateGift[];
  quickGreetingSnippet: string | null;
}

export interface EscalationResponse {
  evaluatedAt: string;
  items: EscalationBannerEvent[];
}
