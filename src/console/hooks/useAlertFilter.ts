import { itemOf, type BriefingItem, type SectionKind } from "../lib/briefingModel";
import { useBriefing } from "./useBriefing";

const SECTIONS: readonly SectionKind[] = ["home", "care_center", "rest_home"];

/**
 * The alerts page as a briefing line opens it: `?section=&facility=&code=`. The server says which alerts the line
 * counts; the console sorts nothing into codes itself. `ids === null` while they are not known.
 */
export function useAlertFilter(query: URLSearchParams) {
  const section = SECTIONS.find((item) => item === query.get("section")) ?? null;
  const code = query.get("code");
  const facilityId = query.get("facility");
  const isOn = section !== null && code !== null;
  const briefing = useBriefing(null, isOn, true);
  if (!isOn) return null;
  const data = briefing.data;
  const item: BriefingItem | undefined = data ? itemOf(data, section, facilityId, code) : undefined;
  return {
    section,
    code,
    count: item?.count ?? null,
    facilityName: data?.facilities.find((facility) => facility.facilityId === facilityId)?.name ?? "",
    ids: data ? new Set(item?.alertIds ?? []) : null,
    /* A server without the briefing cannot say which alerts: an unfiltered list must not pass for a filtered one. */
    hasFailed: data === null || (!data && briefing.error !== null),
    isStale: Boolean(data && briefing.error),
    retry: () => void briefing.refetch(),
  };
}

export type AlertFilter = NonNullable<ReturnType<typeof useAlertFilter>>;
