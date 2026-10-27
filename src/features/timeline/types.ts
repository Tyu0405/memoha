export interface TimelineItem {
  id: string;
  relativeId: string;
  relativeName: string;
  type: string;
  occurredAtUtc: Date;
  note: string;
  source: "INTERACTION" | "EVENT";
}

export interface TimelineCursor {
  at: Date;
  id: string;
}

export interface GetTimelineInput {
  relativeId?: string;
  before?: TimelineCursor;
  limit?: number;
}

export interface TimelineResult {
  items: TimelineItem[];
  nextCursor: string | null;
}
