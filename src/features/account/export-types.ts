export const exportTables = ["settings", "consents", "relationshipGroups", "relatives", "relativeTags", "interactions", "eventTypes", "events", "eventParticipants", "eventCompletions", "reminders", "gifts", "giftItems", "giftDeliveries", "giftDeliveryEvents", "giftFollowups"] as const;
export type ExportTable = typeof exportTables[number];
