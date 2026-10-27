export type DeliveryStatus = "PENDING" | "PROCESSING" | "SENT" | "FAILED" | "UNKNOWN" | "SKIPPED";

export interface ReminderStatus {
  reminderId: string;
  eventId: string;
  occurrenceDate: string;
  offsetDays: number;
  status: DeliveryStatus;
  dueAtUtc: Date;
  sentAtUtc: Date | null;
}
