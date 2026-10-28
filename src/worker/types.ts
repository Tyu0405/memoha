export type SendResult = "SENT" | "FAILED" | "UNKNOWN" | "SKIPPED";

export interface ReminderJob {
  reminderId: string;
  userId: string;
  userEmail: string;
  userName: string;
  eventId: string;
  eventTitle: string;
  occurrenceDate: string;
  offsetDays: number;
  attemptCount: number;
}
