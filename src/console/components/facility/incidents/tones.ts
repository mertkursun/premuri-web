import type { IncidentSeverity } from "../../../types/facilityGaps2";
import type { TagTone } from "../../ui/Tag";

/** The tag colour of an incident's severity. */
export const SEVERITY_TONES: Record<IncidentSeverity, TagTone> = { minor: "neutral", moderate: "warning", severe: "danger" };
