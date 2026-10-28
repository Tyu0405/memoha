export const exportTables = ["settings", "consents", "relatives", "relativeTags", "interactions", "events", "eventParticipants", "eventCompletions", "reminders", "gifts"] as const;
export type ExportTable = typeof exportTables[number];
