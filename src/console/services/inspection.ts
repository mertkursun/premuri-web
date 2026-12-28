import { inOrder, type Inspection, type InspectionRow, type InspectionSection } from "../lib/inspection/model";
import { INSPECTION_RULES, RULE_STATUSES } from "../lib/inspection/rules";
import { isRow, list, num, oneOf, run, str } from "./call";
import { getSupabase } from "./supabase";

/** A rule this console does not know has no name to show: it is left out. */
function parseRow(row: Record<string, unknown>): InspectionRow | null {
  const rule = oneOf(INSPECTION_RULES, row.rule);
  const status = oneOf(RULE_STATUSES, row.status);
  if (!rule || !status) return null;
  const sampleIds = Array.isArray(row.sample_ids) ? row.sample_ids.filter((id): id is string => typeof id === "string") : [];
  return {
    rule, status,
    scope: row.scope === "month" ? "month" : "now",
    count: num(row.count) ?? 0,
    total: num(row.total) ?? 0,
    sampleType: oneOf(["patient", "member"] as const, row.sample_type),
    sampleIds,
    sampleTotal: num(row.sample_total) ?? sampleIds.length,
  };
}

function parseSection(row: Record<string, unknown>): InspectionSection | null {
  const type = oneOf(["home", "care_center", "rest_home"] as const, row.type);
  if (!type) return null;
  return { type, facilityId: str(row.facility_id), name: str(row.name) ?? "", rows: inOrder(list(row.rules, parseRow)) };
}

function parseInspection(data: unknown): Inspection | null {
  if (!isRow(data) || !Array.isArray(data.sections)) return null;
  const month = str(data.month);
  const generatedAt = str(data.generated_at);
  return month && generatedAt ? { month, generatedAt, sections: list(data.sections, parseSection) } : null;
}

/** `month` is `yyyy-mm`. All facilities are read at once; the page's chooser narrows what it shows. */
export const fetchInspection = (orgId: string, month: string) =>
  run(() => getSupabase().rpc("console_inspection", { p_org_id: orgId, p_month: `${month}-01`, p_facility_id: null }), parseInspection);
