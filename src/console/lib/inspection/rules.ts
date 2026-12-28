/** The "Premuri checklist" (CONSOLE-AI-CONTRACT §3): which checks there are and in which order they are listed. */
export const RULESET_VERSION = 1;

export const INSPECTION_RULES = [
  "consent_incomplete", "visit_missed", "visit_auto_closed", "visit_no_location", "visit_corrected", "service_statement",
  "care_plan", "order_unverified", "assessment_overdue", "incident_open_7d", "count_mismatch", "occupancy", "visitor_open",
  "staff_ratio", "staff_title", "training",
] as const;
export type InspectionRule = (typeof INSPECTION_RULES)[number];

export const RULE_STATUSES = ["missing", "ok", "info", "not_tracked", "no_data"] as const;
export type RuleStatus = (typeof RULE_STATUSES)[number];
export type SectionType = "home" | "care_center" | "rest_home";

/** Internal thresholds of the staff ratio, shown with the check's name. */
export const STAFF_RATIO: Readonly<Partial<Record<SectionType, string>>> = { care_center: "1:10", rest_home: "1:15" };
