import { useQuery } from "@tanstack/react-query";
import { orThrow } from "../services/call";
import { fetchEmergencyLines } from "../services/contacts";
import type { OrgError } from "../services/errors";
import { fetchWorkPhones } from "../services/workPhones";
import type { EmergencyLine, WorkPhone } from "../types/org";
import { keys } from "./queryKeys";

/** The organization's emergency lines (the three console roles read). */
export const useEmergencyLines = (orgId: string) =>
  useQuery<EmergencyLine[], OrgError>({ queryKey: keys.emergencyLines(orgId), queryFn: () => orThrow(fetchEmergencyLines(orgId)), retry: false });

/** Work phones, for owner and manager only: `isAllowed` false never sends the request. */
export const useWorkPhones = (orgId: string, isAllowed: boolean) =>
  useQuery<WorkPhone[], OrgError>({ queryKey: keys.workPhones(orgId), queryFn: () => orThrow(fetchWorkPhones(orgId)), enabled: isAllowed, retry: false });
