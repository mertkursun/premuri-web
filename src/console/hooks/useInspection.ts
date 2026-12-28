import { useQuery } from "@tanstack/react-query";
import type { Inspection } from "../lib/inspection/model";
import { orThrow } from "../services/call";
import type { OrgError } from "../services/errors";
import { fetchInspection } from "../services/inspection";
import { keys } from "./queryKeys";
import { usePatients, useStaff } from "./orgQueries";
import { useOrgScope } from "./useOrgScope";

export const useInspection = (orgId: string, month: string) =>
  useQuery<Inspection, OrgError>({ queryKey: [...keys.org(orgId), "inspection", month], queryFn: () => orThrow(fetchInspection(orgId, month)) });

export interface Named { name: string; href: string | null }

/** The server returns ids only: the names are the ones the console already reads for its own lists. */
export function useInspectionNames(patientBase: string, staffBase: string | null) {
  const { orgId } = useOrgScope();
  const patients = usePatients(orgId);
  const staff = useStaff(orgId);
  const nameOf = (type: "patient" | "member", id: string): Named | null => {
    if (type === "member") {
      const member = staff.data?.find((item) => item.memberId === id);
      return member?.name ? { name: member.name, href: staffBase ? `${staffBase}/${member.memberId}` : null } : null;
    }
    const patient = patients.data?.find((item) => item.id === id);
    return patient ? { name: patient.displayName, href: patient.groupId ? `${patientBase}/${patient.groupId}` : null } : null;
  };
  /* Paper and file wait for the names: an unread list would print as "cannot be read". */
  return { nameOf, isNaming: patients.isLoading || staff.isLoading };
}
