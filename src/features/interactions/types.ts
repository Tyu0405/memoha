export interface InteractionNote {
  interactionId: string;
  userId: string;
  relativeId: string;
  eventId: string | null;
  interactionType: string;
  occurredAtUtc: Date;
  note: string;
  createdAt: Date;
}

export interface RecordInteractionInput {
  relativeId: string;
  type: string;
  occurredAtUtc: Date | string;
  note: string;
  eventId?: string | null;
}
