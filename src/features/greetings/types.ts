export type GreetingTone = "WARM" | "FORMAL" | "HUMOROUS";

export type GreetingChipType = "PRONOUN" | "CLOSENESS" | "INTERACTION" | "HOBBY" | "CUSTOM";

export interface GreetingContextChip {
  id: string;
  type: GreetingChipType;
  label: string;
  value: string;
  sourceInteractionId?: string;
  active: boolean;
}

export interface GreetingSuggestion {
  id: string;
  tone: GreetingTone;
  styleLabel: string;
  content: string;
  matchScore: number;
  highlightReason: string;
  savedToInteractions?: boolean;
}

export interface GenerateGreetingRequest {
  relativeId: string;
  occasion?: string;
  eventId?: string;
  tone?: GreetingTone;
  customPronouns?: {
    senderPronoun?: string;
    receiverPronoun?: string;
  };
  customContext?: string;
  disabledChipTypes?: Array<"PRONOUN" | "CLOSENESS" | "INTERACTION" | "HOBBY">;
  saveAsInteraction?: boolean;
  selectedContentToSave?: string;
}

export interface RelativeGreetingProfile {
  relativeId: string;
  fullName: string;
  nickname: string | null;
  relationshipGroup: string;
  closenessScore: number;
  senderPronoun: string;
  receiverPronoun: string;
  preferencesSummary?: string | null;
  privateNote?: string | null;
}

export interface GenerateGreetingResponse {
  relative: {
    relativeId: string;
    fullName: string;
    nickname: string | null;
    relationshipGroup: string;
    closenessScore: number;
    senderPronoun: string;
    receiverPronoun: string;
  };
  occasion: string;
  tone: GreetingTone;
  contextChips: GreetingContextChip[];
  variants: GreetingSuggestion[];
  savedInteraction: {
    interactionId: string;
    relativeId: string;
    eventId: string | null;
    interactionType: string;
    note: string;
    occurredAtUtc: string;
    deduplicated: boolean;
  } | null;
}
