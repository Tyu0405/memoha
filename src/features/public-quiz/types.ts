import {
  QuizAgeGroup,
  QuizLifestyle,
  QuizBudgetRange,
  QuizNearestOccasion,
  QuizRecommendationItem,
} from "../relationships/gift-quiz-types.ts";
import { TrafficSource, BrowserHandoff } from "../traffic/traffic-source.ts";
import { RecommendedPlaceItem } from "../places/types.ts";

export type {
  QuizAgeGroup,
  QuizLifestyle,
  QuizBudgetRange,
  QuizNearestOccasion,
  QuizRecommendationItem,
};

export interface PublicQuizAnswers {
  ageGroup: QuizAgeGroup;
  lifestyle: QuizLifestyle;
  budgetRange: QuizBudgetRange;
  nearestOccasion: QuizNearestOccasion;
  tabooTags: string[];
  city?: string;
  recipient?: {
    displayName?: string;
    thirdPartyDataAttested?: boolean;
    birthday?: { calendar: "SOLAR" | "LUNAR"; month: number; day: number };
  };
  anniversary?: { calendar: "SOLAR" | "LUNAR"; month: number; day: number };
}

export interface PublicQuizInput {
  ageGroup: QuizAgeGroup;
  lifestyle: QuizLifestyle;
  budgetRange: QuizBudgetRange;
  nearestOccasion: QuizNearestOccasion;
  tabooTags?: string[];
  city?: string;
  trafficSource?: TrafficSource;
  processingConsentAccepted: boolean;
  isAtLeast16: boolean;
  policyVersion: string;
  recipient?: {
    displayName?: string;
    thirdPartyDataAttested?: boolean;
    birthday?: { calendar: "SOLAR" | "LUNAR"; month: number; day: number };
  };
  anniversary?: { calendar: "SOLAR" | "LUNAR"; month: number; day: number };
}

export interface SealedDraftPayload {
  v: 1;
  draftId: string;
  issuedAt: number;
  expiresAt: number;
  answers: PublicQuizAnswers;
  trafficSource: TrafficSource;
  processingConsent: {
    accepted: boolean;
    policyVersion: string;
    acceptedAt: string;
  };
}

export interface PublicQuizResponse {
  gifts: QuizRecommendationItem[];
  places: RecommendedPlaceItem[];
  encodedDraft: string;
  expiresAt: string;
  trafficSource: TrafficSource;
  warnings: string[];
  browserHandoff: BrowserHandoff;
}

export interface QuizClaimInput {
  draft: string;
  ctaMode: "REMINDERS_ONLY" | "REMINDERS_AND_AFFILIATE";
  consents: {
    serviceReminders: boolean;
    affiliateEmail?: boolean;
    affiliatePersonalization?: boolean;
    policyVersion: string;
    isAtLeast16: boolean;
    termsAccepted: boolean;
    privacyAccepted: boolean;
  };
  ageAttestation?: string;
  recipient?: {
    displayName?: string;
    thirdPartyDataAttested?: boolean;
    birthday?: { calendar: "SOLAR" | "LUNAR"; month: number; day: number };
  };
  anniversary?: { calendar: "SOLAR" | "LUNAR"; month: number; day: number };
}

export interface QuizClaimResponse {
  relativeId: string;
  eventIds: string[];
  accountStatus: "ACTIVE";
  idempotent: boolean;
  appliedChoices: {
    serviceReminders: boolean;
    affiliateEmail: boolean;
    affiliatePersonalization: boolean;
  };
  reminderDeliveryStatus: "ACTIVE" | "PAUSED";
  nextPath: string;
}
