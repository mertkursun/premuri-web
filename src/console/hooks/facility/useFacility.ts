import { goTo, useConsoleLocation } from "../../routes/location";
import { withQuery } from "../../routes/paths";
import type { Facility } from "../../types/facility";
import { useOrgScope } from "../useOrgScope";
import { useFacilities } from "./queries";

/**
 * The facility the page is about: `?facility=` when the organisation has several, the first open one otherwise.
 * `facility` is null while the list loads, fails or is empty; the page frame says which.
 */
export function useFacility() {
  const { orgId } = useOrgScope();
  const { path, query } = useConsoleLocation();
  const list = useFacilities(orgId);
  const open = list.data?.filter((item) => !item.isClosed) ?? [];
  const facility: Facility | null = open.find((item) => item.id === query.get("facility")) ?? open[0] ?? null;
  const choose = (facilityId: string) => goTo(withQuery(path, { facility: facilityId }), { replace: true });
  return { list, facilities: open, facility, choose };
}

/** A facility address that keeps the chosen facility (only written when there is more than one to tell apart). */
export const facilityHref = (path: string, facility: Facility | null, facilities: readonly Facility[], query: Readonly<Record<string, string | null>> = {}): string =>
  withQuery(path, { facility: facilities.length > 1 ? (facility?.id ?? null) : null, ...query });
