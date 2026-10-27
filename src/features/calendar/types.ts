export type RecurrenceType = "ONE_TIME" | "SOLAR_ANNUAL" | "LUNAR_ANNUAL";

export interface EventDateOneTime {
  recurrenceType: "ONE_TIME";
  solarDate: string; // ISO date e.g. "2025-06-15"
}

export interface EventDateSolarAnnual {
  recurrenceType: "SOLAR_ANNUAL";
  solarMonth: number; // 1-12
  solarDay: number;   // 1-31
}

export interface EventDateLunarAnnual {
  recurrenceType: "LUNAR_ANNUAL";
  lunarMonth: number;       // 1-12
  lunarDay: number;         // 1-30
  lunarIsLeapMonth: boolean;
}

export type EventDate = EventDateOneTime | EventDateSolarAnnual | EventDateLunarAnnual;

export interface OccurrenceResult {
  date: string; // ISO date in VN timezone (e.g. "2026-02-17")
  fallback: "NONE" | "LUNAR_DAY_30" | "LUNAR_LEAP_MONTH" | "SOLAR_FEB_29";
}
