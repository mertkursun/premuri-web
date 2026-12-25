/** Staff load (gap plan G15; `console_staff_load`). Workload from work records, never a rating of a person. */
export const LOAD_LEVELS = ["low", "normal", "high", "over"] as const;
export type LoadLevel = (typeof LOAD_LEVELS)[number];
/** The measures that can be above their "high" threshold. */
export const LOAD_REASONS = ["weekly_hours", "patients", "night_ratio", "rest"] as const;
export type LoadReason = (typeof LOAD_REASONS)[number];

/** The six numbers an owner or a manager may change. */
export interface LoadThresholds {
  weeklyHoursHigh: number;
  weeklyHoursOver: number;
  patientsHigh: number;
  patientsOver: number;
  /** Share of night minutes in all shift minutes, 0.05–1. */
  nightRatioHigh: number;
  minRestHours: number;
}
export interface LoadSettings extends LoadThresholds {
  /** `HH:MM`, fixed by the server. */
  nightFrom: string;
  nightTo: string;
}
export interface LoadAbsence { id: string; startsOn: string; endsOn: string }

export interface LoadRow {
  memberId: string;
  fullName: string | null;
  role: string;
  assignedGroups: number;
  /** Null for an organization that plans no shifts. */
  shiftMinutes: number | null;
  nightMinutes: number | null;
  weekendMinutes: number | null;
  peakWeekMinutes: number | null;
  longestStreakDays: number | null;
  /** Null also for a person with fewer than two shifts. */
  shortestRestHours: number | null;
  visitsCompleted: number;
  visitsMissed: number;
  visitsAutoClosed: number;
  doseRecords: number;
  openAlerts: number;
  level: LoadLevel;
  levelReasons: LoadReason[];
  /** The absence covers today. */
  isUnavailable: boolean;
  /** The range that covers today, otherwise the next one. */
  absence: LoadAbsence | null;
  teamIds: string[];
}

export interface StaffLoad {
  from: string;
  to: string;
  timeZone: string;
  today: string;
  hasShifts: boolean;
  settings: LoadSettings;
  rows: LoadRow[];
  isTruncated: boolean;
}
