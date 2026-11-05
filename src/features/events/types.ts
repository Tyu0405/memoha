import type { EventDate } from "../calendar/types.ts";

export type EventType = "BIRTHDAY" | "ANNIVERSARY" | "MEETING" | "HOLIDAY" | "OTHER";

export interface EventParticipant {
  relativeId: string;
  fullName: string;
  nickname?: string | null;
  isSpecial?: boolean;
}

export interface EventInput {
  title: string;
  eventType?: string;
  eventTypeId?: string;
  date: EventDate;
  location?: string | null;
  participantRelativeIds?: string[];
  specialPersonRelativeIds?: string[];
}

export interface EventModel {
  eventId: string;
  userId: string;
  title: string;
  eventType: string;
  eventTypeId?: string | null;
  date: EventDate;
  location: string | null;
  isActive: boolean;
  participants: EventParticipant[];
  specialPersons?: EventParticipant[];
  gifts?: Array<Pick<import("../gifts/types.ts").UserGift, "giftId" | "relativeId" | "relativeName" | "giftNameSnapshot" | "targetOccasion" | "status" | "givenAt" | "eventId">>;
  createdAt: Date;
  updatedAt: Date;
}

export interface EventCompletion {
  completionId: string;
  userId: string;
  eventId: string;
  occurrenceDate: string;
  completedAtUtc: Date;
}
