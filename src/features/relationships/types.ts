export type SystemGroupCode = "FAMILY" | "ROMANTIC" | "CLOSE_FRIEND" | "ACQUAINTANCE";

export const SYSTEM_GROUP_CODES = [
  "FAMILY",
  "ROMANTIC",
  "CLOSE_FRIEND",
  "ACQUAINTANCE",
] as const;

export type RelationshipGroup = string;

export const VALID_RELATIONSHIP_GROUPS: readonly string[] = [
  "Gia đình",
  "Người thương",
  "Bạn thân",
  "Bạn bè",
] as const;

export function isValidRelationshipGroup(group: unknown): group is string {
  return typeof group === "string" && group.trim().length >= 1 && group.trim().length <= 64;
}

export interface RelationshipGroupItem {
  groupId: string;
  name: string;
  systemCode: SystemGroupCode | null;
  isSystemDefault: boolean;
  relativesCount: number;
}

export interface Relative {
  relativeId: string;
  userId: string;
  fullName: string;
  nickname: string | null;
  groupId: string | null;
  relationshipGroup: string;
  systemCode: SystemGroupCode | null;
  privateNote: string | null;
  introducedByNote: string | null;
  birthdayCalendar: "SOLAR" | "LUNAR" | null;
  solarYear: number | null;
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
  groupId?: string | null;
  relationshipGroup?: string;
  privateNote?: string | null;
  introducedByNote?: string | null;
  birthdayCalendar?: "SOLAR" | "LUNAR" | null;
  solarYear?: number | null;
  solarMonth?: number | null;
  solarDay?: number | null;
  lunarDay?: number | null;
  lunarMonth?: number | null;
  lunarIsLeapMonth?: boolean | null;
}
