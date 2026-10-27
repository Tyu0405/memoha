export type RelationshipGroup = "Gia đình" | "Người thương" | "Bạn thân" | "Bạn bè";

export const VALID_RELATIONSHIP_GROUPS: readonly RelationshipGroup[] = [
  "Gia đình",
  "Người thương",
  "Bạn thân",
  "Bạn bè",
] as const;

export function isValidRelationshipGroup(group: unknown): group is RelationshipGroup {
  return typeof group === "string" && VALID_RELATIONSHIP_GROUPS.includes(group as RelationshipGroup);
}

export interface Relative {
  relativeId: string;
  userId: string;
  fullName: string;
  nickname: string | null;
  relationshipGroup: RelationshipGroup;
  privateNote: string | null;
  introducedByNote: string | null;
  birthdayCalendar: "SOLAR" | "LUNAR" | null;
  solarMonth: number | null;
  solarDay: number | null;
  lunarDay: number | null;
  lunarMonth: number | null;
  lunarIsLeapMonth: boolean | null;
  lastContactAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface RelativeInput {
  fullName: string;
  nickname?: string | null;
  relationshipGroup: RelationshipGroup;
  privateNote?: string | null;
  introducedByNote?: string | null;
  birthdayCalendar?: "SOLAR" | "LUNAR" | null;
  solarMonth?: number | null;
  solarDay?: number | null;
  lunarDay?: number | null;
  lunarMonth?: number | null;
  lunarIsLeapMonth?: boolean | null;
}
