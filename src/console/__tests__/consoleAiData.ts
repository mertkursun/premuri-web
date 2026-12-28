/** Server answers of the console AI contract (CONSOLE-AI-CONTRACT), for tests. */
export const aiState = (over: Record<string, unknown> = {}) => ({
  features: ["briefing", "inspection"], ai: "ok", ai_enabled: true, health: false, demo: false,
  used: 37, limit: 200, daily_used: 2, daily_limit: 60, resets_on: "2027-01-01", ...over,
});

const at = "2026-12-28T05:00:00Z";
const item = (code: string, count: number) => ({ code, count, oldest_at: at });

export const homeBriefing = () => ({
  generated_at: "2026-12-28T05:12:00Z", total: 20,
  home: [item("sos", 1), item("checkin_missed", 3), item("visit_missed", 2), item("dose_late", 4), item("shift_unassigned", 2), item("consent_pending", 3), item("stock_low", 5)],
  facility: [],
});

export const mixedBriefing = () => ({
  generated_at: "2026-12-28T05:12:00Z", total: 17,
  home: [item("sos", 1), item("visit_missed", 2), item("dose_late", 4), item("stock_low", 1)],
  facility: [
    { facility_id: "f1", name: "Çınar", service_type: "care_center", items: [item("incident_open", 2), item("round_late", 1), item("care_plan_due", 3)] },
    { facility_id: "f2", name: "Manolya", service_type: "rest_home", items: [item("care_gap", 2), item("visitor_open", 1)] },
  ],
});

export const summary = (total = 20) => ({
  summary: "Bir açık SOS var. Üç İyiyim gelmedi ve dört doz gecikti.",
  generatedAt: "2026-12-28T05:13:00Z",
  basis: { total, items: [{ section: "home", facilityId: null, code: "sos", count: 1 }, { section: "home", facilityId: null, code: "checkin_missed", count: 3 }] },
  used: 38, limit: 200,
});

const rule = (name: string, status: string, scope: string, count = 0, total = 0, sample: string | null = null, ids: string[] = [], sampleTotal = ids.length) => ({
  rule: name, status, scope, count, total, sample_type: sample, sample_ids: ids, sample_total: sampleTotal,
});

export const inspection = (month: string) => ({
  month, generated_at: "2026-12-28T05:12:00Z",
  sections: [
    { type: "home", facility_id: null, name: null, rules: [
      rule("consent_incomplete", "missing", "now", 2, 18, "patient", ["p-1", "p-2"]),
      rule("visit_missed", "missing", "month", 3, 120, "patient", ["p-1"]),
      rule("visit_auto_closed", "ok", "month", 0, 117),
      rule("visit_no_location", "not_tracked", "month"),
      rule("visit_corrected", "info", "month", 4, 117, "patient", ["p-2"]),
      rule("service_statement", "info", "month"),
    ] },
    { type: "care_center", facility_id: "f1", name: "Çınar", rules: [
      rule("care_plan", "missing", "now", 25, 54, "patient", ["p-1", "p-2"], 25),
      rule("incident_open_7d", "ok", "now", 0, 2),
      rule("staff_ratio", "missing", "month", 3, 60),
      rule("staff_title", "missing", "now", 1, 12, "member", ["m-selin"]),
      rule("training", "not_tracked", "now"),
    ] },
  ],
});

/** One mixed facility: the server sends it once per kind of work, under one id. */
export const mixedFacilityBriefing = () => ({
  generated_at: "2026-12-28T05:12:00Z", total: 5,
  home: [],
  facility: [
    { facility_id: "f1", name: "Çınar", service_type: "care_center", items: [item("incident_open", 2), item("care_plan_due", 1)] },
    { facility_id: "f1", name: "Çınar", service_type: "rest_home", items: [item("care_gap", 2)] },
  ],
});

export const mixedFacilityInspection = (month: string) => ({
  month, generated_at: "2026-12-28T05:12:00Z",
  sections: (["care_center", "rest_home"] as const).map((type) => ({
    type, facility_id: "f1", name: "Çınar", rules: [rule("care_plan", "missing", "now", 1, 10, "patient", ["p-1"])],
  })),
});
