import { useQuery } from "@tanstack/react-query";
import { orThrow } from "../services/call";
import type { OrgError } from "../services/errors";
import { fetchStepStatus } from "../services/staffStep";
import type { StepStatus } from "../types/step";
import { keys } from "./queryKeys";

/** Someone may be waiting at a patient's door, so an open page asks again by itself, also in a tab in the background. */
const POLL_MS = 30_000;

export const useStepStatus = (orgId: string) =>
  useQuery<StepStatus[] | null, OrgError>({
    queryKey: keys.steps(orgId),
    queryFn: () => orThrow(fetchStepStatus(orgId)),
    staleTime: POLL_MS / 2,
    refetchInterval: ({ state }) => (state.data === null ? false : POLL_MS),
    refetchIntervalInBackground: true,
  });
