import { FACILITY_PATHS } from "../routes/facilityPaths";
import { withQuery } from "../routes/paths";
import type { AlertSource } from "../services/alertSource";
import type { OrgAlertKind } from "../types/org";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const uuid = (value: string | null | undefined): string | null => (value && UUID.test(value) ? value : null);

export interface AlertRecordLink { href: string; labelKey: string }

/**
 * Where "open the record" of an alert goes. With the alert's source it is the record itself (the incident; the care
 * day of that unit); without it, or with a source that does not read as expected, the list the alert belongs to.
 * Null for a kind without such a page.
 */
export function alertRecordLink(kind: OrgAlertKind, source: AlertSource | null): AlertRecordLink | null {
  if (kind === "incident_open" || kind === "incident_family_pending") {
    const id = uuid(source?.sourceId);
    return id ? { href: withQuery(FACILITY_PATHS.incidents, { id }), labelKey: "alerts.openIncident" } : { href: withQuery(FACILITY_PATHS.incidents, { status: "open" }), labelKey: "alerts.openIncidents" };
  }
  if (kind === "care_gap") {
    const [unit, day] = (source?.sourceId ?? "").split(":");
    const isExact = uuid(unit) !== null && DAY.test(day ?? "");
    return { href: withQuery(FACILITY_PATHS.care, isExact ? { unit, day, gaps: "1" } : { gaps: "1" }), labelKey: "facility.g2b.alerts.openCare" };
  }
  if (kind === "care_plan_due") return { href: withQuery(FACILITY_PATHS.care, { unit: uuid(source?.unitId) }), labelKey: "facility.g2b.alerts.openCare" };
  return null;
}
