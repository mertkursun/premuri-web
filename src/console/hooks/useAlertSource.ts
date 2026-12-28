import { useQuery } from "@tanstack/react-query";
import { orThrow } from "../services/call";
import { fetchAlertSource, isSourceAlertKind, type AlertSource } from "../services/alertSource";
import type { OrgError } from "../services/errors";
import type { OrgAlert } from "../types/org";

/** The source of an opened alert, asked only for the kinds that have a record to open. A failure leaves the list link. */
export const useAlertSource = (orgId: string, alert: OrgAlert) =>
  useQuery<AlertSource, OrgError>({
    queryKey: ["pc", "org", orgId, "alert-source", alert.id],
    queryFn: () => orThrow(fetchAlertSource(alert.id)),
    enabled: isSourceAlertKind(alert.kind),
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: Infinity,
  });
