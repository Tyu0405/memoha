import type { EventDate } from "../calendar/types.ts";

export type EventType = "BIRTHDAY" | "ANNIVERSARY" | "MEETING" | "HOLIDAY" | "OTHER";

export interface EventParticipant {
  relativeId: string;
  fullName: string;
  nickname?: string | null;
}

export interface EventInput {
  title: string;
  eventType?: string;
  date: EventDate;
  location?: string | null;
  participantRelativeIds?: string[];
}

export interface EventModel {
  eventId: string;
  userId: string;
  title: string;
  eventType: string;
  date: EventDate;
  location: string | null;
  isActive: boolean;
  participants: EventParticipant[];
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
